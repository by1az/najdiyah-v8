let ortInstance: any = null;
let sessionInstance: any = null;
let modelConfig: ModelConfig | null = null;
let isModelLoading = false;

/** Describes the damage model served from /public/models (see model_config.json). */
export interface ModelClass {
  en: string;          // label used by the rest of the pipeline (e.g. 'Cracks')
  ar: string;          // Arabic label shown to users
  is_damage: boolean;  // architectural elements (doors, crenels...) are not damage
  threshold: number;   // per-class confidence threshold calibrated on the validation split
}
export interface ModelConfig {
  url: string;
  imgsz: number;
  classes: ModelClass[];
}
export interface ModelDetection {
  cls: number;
  label: ModelClass;
  confidence: number;
  bbox: [number, number, number, number]; // x, y, w, h in source-image pixels
}

export async function getOrt(): Promise<any> {
  if (typeof window === 'undefined') return null;
  if ((window as any).ort) return (window as any).ort;
  if (ortInstance) return ortInstance;

  return new Promise((resolve) => {
    const done = () => {
      ortInstance = (window as any).ort || null;
      if (ortInstance?.env?.wasm) {
        ortInstance.env.wasm.wasmPaths = '/wasm/';
        ortInstance.env.wasm.numThreads = 1;
      }
      resolve(ortInstance);
    };
    const existing = document.querySelector('script[src="/wasm/ort.min.js"]');
    if (existing) {
      if ((window as any).ort) return done();
      existing.addEventListener('load', done);
      return;
    }
    const script = document.createElement('script');
    script.src = '/wasm/ort.min.js';
    script.async = true;
    script.onload = done;
    script.onerror = () => {
      console.warn('Could not load /wasm/ort.min.js');
      resolve(null);
    };
    document.head.appendChild(script);
  });
}

async function loadConfig(): Promise<ModelConfig | null> {
  if (modelConfig) return modelConfig;
  try {
    const res = await fetch('/models/model_config.json', { cache: 'no-store' });
    if (!res.ok) return null;
    modelConfig = (await res.json()) as ModelConfig;
    return modelConfig;
  } catch {
    return null;
  }
}

/** Loads the trained Najdiyah damage model. Returns null when unavailable. */
export async function loadYoloModel(onProgress?: (msg: string) => void): Promise<any> {
  if (typeof window === 'undefined') return null;
  if (sessionInstance) return sessionInstance;
  if (isModelLoading) {
    while (isModelLoading) await new Promise((r) => setTimeout(r, 100));
    return sessionInstance;
  }
  isModelLoading = true;
  try {
    const [ort, cfg] = await Promise.all([getOrt(), loadConfig()]);
    if (!ort || !cfg) return null;
    if (onProgress) onProgress('جاري تحميل نموذج نجديّة لاكتشاف الأضرار...');
    sessionInstance = await ort.InferenceSession.create(cfg.url, {
      executionProviders: ['wasm'],
      graphOptimizationLevel: 'all'
    });
    if (onProgress) onProgress('تم تحميل النموذج.');
    return sessionInstance;
  } catch (err) {
    console.warn('ONNX model unavailable:', err);
    return null;
  } finally {
    isModelLoading = false;
  }
}

function iou(a: number[], b: number[]): number {
  const x1 = Math.max(a[0], b[0]), y1 = Math.max(a[1], b[1]);
  const x2 = Math.min(a[0] + a[2], b[0] + b[2]), y2 = Math.min(a[1] + a[3], b[1] + b[3]);
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  const union = a[2] * a[3] + b[2] * b[3] - inter;
  return union > 0 ? inter / union : 0;
}

/**
 * Runs the YOLOv8(-seg) model on a canvas and returns real detections.
 * Uses letterbox resizing and per-class thresholds + NMS, mirroring ultralytics post-processing.
 */
export async function runDamageModel(source: HTMLCanvasElement): Promise<ModelDetection[] | null> {
  const session = await loadYoloModel();
  const cfg = modelConfig;
  const ort = ortInstance || (window as any).ort;
  if (!session || !cfg || !ort) return null;

  const S = cfg.imgsz;
  const scale = Math.min(S / source.width, S / source.height);
  const nw = Math.round(source.width * scale), nh = Math.round(source.height * scale);
  const padX = Math.floor((S - nw) / 2), padY = Math.floor((S - nh) / 2);

  const lb = document.createElement('canvas');
  lb.width = S; lb.height = S;
  const lctx = lb.getContext('2d');
  if (!lctx) return null;
  lctx.fillStyle = 'rgb(114,114,114)';
  lctx.fillRect(0, 0, S, S);
  lctx.drawImage(source, padX, padY, nw, nh);

  const input = new ort.Tensor('float32', preprocessImageToFloat32Tensor(lctx, S, S), [1, 3, S, S]);
  const outputs = await session.run({ [session.inputNames[0]]: input });
  const out = outputs[session.outputNames[0]];
  const [, channels, anchors] = out.dims as number[];
  const nc = cfg.classes.length;
  const d = out.data as Float32Array;

  const raw: ModelDetection[] = [];
  for (let i = 0; i < anchors; i++) {
    let best = -1, bestScore = 0;
    for (let c = 0; c < nc && 4 + c < channels; c++) {
      const sc = d[(4 + c) * anchors + i];
      if (sc > bestScore) { bestScore = sc; best = c; }
    }
    if (best < 0) continue;
    const label = cfg.classes[best];
    if (!label.is_damage || bestScore < label.threshold) continue;
    const cx = d[i], cy = d[anchors + i], w = d[2 * anchors + i], h = d[3 * anchors + i];
    const x = (cx - w / 2 - padX) / scale, y = (cy - h / 2 - padY) / scale;
    raw.push({
      cls: best, label, confidence: bestScore,
      bbox: [Math.max(0, x), Math.max(0, y), Math.min(source.width, w / scale), Math.min(source.height, h / scale)]
    });
  }

  raw.sort((a, b) => b.confidence - a.confidence);
  const kept: ModelDetection[] = [];
  for (const r of raw) {
    if (kept.every((k) => k.cls !== r.cls || iou(k.bbox, r.bbox) < 0.5)) kept.push(r);
    if (kept.length >= 30) break;
  }
  return kept;
}

export function preprocessImageToFloat32Tensor(
  ctx: CanvasRenderingContext2D,
  width: number = 640,
  height: number = 640
): Float32Array {
  const { data } = ctx.getImageData(0, 0, width, height);
  const floatData = new Float32Array(3 * width * height);
  const channelSize = width * height;
  for (let i = 0; i < channelSize; i++) {
    floatData[i] = data[i * 4] / 255.0;
    floatData[channelSize + i] = data[i * 4 + 1] / 255.0;
    floatData[channelSize * 2 + i] = data[i * 4 + 2] / 255.0;
  }
  return floatData;
}
