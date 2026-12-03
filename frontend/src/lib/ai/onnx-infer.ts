/**
 * In-browser YOLO inference with onnxruntime-web (no server involved).
 * Used by BASEERAH (Najdiyah damage model) and RASD (person detector for privacy).
 */

let ortInstance: any = null;
let modelConfig: ModelConfig | null = null;
const sessions = new Map<string, Promise<any>>();
let inferLock: Promise<any> = Promise.resolve();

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
  task?: 'detect' | 'segment';  // 'segment' models also return an outline polygon per detection
  classes: ModelClass[];
}
export interface ModelDetection {
  cls: number;
  label: ModelClass;
  confidence: number;
  bbox: [number, number, number, number]; // x, y, w, h in source-image pixels
  polygon?: [number, number][];            // outline in source-image pixels (segment models)
}
export interface RawBox {
  cls: number;
  score: number;
  bbox: [number, number, number, number];
  coeffs?: Float32Array;                   // mask coefficients (segment models)
}

export async function getOrt(): Promise<any> {
  if (typeof window === 'undefined') return null;
  if (ortInstance) return ortInstance;
  const configure = (o: any) => {
    if (o?.env?.wasm) {
      o.env.wasm.wasmPaths = '/wasm/';
      o.env.wasm.numThreads = 1;
      // run inference in a Web Worker so the page never freezes while models load or run
      o.env.wasm.proxy = true;
    }
    ortInstance = o || null;
    return ortInstance;
  };
  if ((window as any).ort) return configure((window as any).ort);

  return new Promise((resolve) => {
    const done = () => resolve(configure((window as any).ort));
    const existing = document.querySelector('script[src="/wasm/ort.wasm.min.js"]');
    if (existing) {
      existing.addEventListener('load', done);
      return;
    }
    const script = document.createElement('script');
    script.src = '/wasm/ort.wasm.min.js';
    script.async = true;
    script.onload = done;
    script.onerror = () => {
      console.warn('Could not load /wasm/ort.wasm.min.js');
      resolve(null);
    };
    document.head.appendChild(script);
  });
}

export async function loadModelConfig(): Promise<ModelConfig | null> {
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

async function getSession(url: string): Promise<any> {
  if (!sessions.has(url)) {
    const p = (async () => {
      const ort = await getOrt();
      if (!ort) throw new Error('onnxruntime-web unavailable');
      return ort.InferenceSession.create(url, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
    })();
    // allow a retry if loading failed
    p.catch(() => sessions.delete(url));
    sessions.set(url, p);
  }
  return sessions.get(url)!;
}

/**
 * Starts downloading and compiling both models in the background (e.g. while the inspector
 * fills in the form), so the analysis itself starts immediately. Safe to call many times.
 */
export function warmUpModels(): void {
  if (typeof window === 'undefined') return;
  const start = () => {
    // the damage model is only needed when the server-side vision engine is not configured
    Promise.all([loadModelConfig(), fetch('/api/vision/status').then((r) => r.json()).catch(() => ({ enabled: false }))])
      .then(([cfg, vs]) => Promise.all([cfg && !vs.enabled ? getSession(cfg.url) : null, getSession('/models/yolov8n-seg.onnx')]))
      .catch((err) => console.warn('Model warm-up skipped:', err));
  };
  const ric = (window as any).requestIdleCallback;
  if (ric) ric(start, { timeout: 2000 }); else setTimeout(start, 500);
}

/** Loads the trained Najdiyah damage model. Returns null when unavailable. */
export async function loadYoloModel(onProgress?: (msg: string) => void): Promise<any> {
  if (typeof window === 'undefined') return null;
  const cfg = await loadModelConfig();
  if (!cfg) return null;
  try {
    if (onProgress) onProgress('جاري تحميل نموذج نجديّة لاكتشاف الأضرار...');
    return await getSession(cfg.url);
  } catch (err) {
    console.warn('ONNX model unavailable:', err);
    return null;
  }
}

export function iou(a: number[], b: number[]): number {
  const x1 = Math.max(a[0], b[0]), y1 = Math.max(a[1], b[1]);
  const x2 = Math.min(a[0] + a[2], b[0] + b[2]), y2 = Math.min(a[1] + a[3], b[1] + b[3]);
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  const union = a[2] * a[3] + b[2] * b[3] - inter;
  return union > 0 ? inter / union : 0;
}

/**
 * Runs a YOLOv8 detect/seg ONNX model on a canvas (letterbox like ultralytics) and returns
 * every anchor whose best class score passes `minScore` for the requested classes,
 * in source-image pixels. Output layout: [1, 4 + nc (+32 mask coeffs), anchors].
 */
export async function runYolo(
  source: HTMLCanvasElement,
  url: string,
  imgsz: number,
  nc: number,
  minScore: (cls: number) => number,
  wanted?: (cls: number) => boolean,
  withMasks = false
): Promise<RawBox[]> {
  const prevLock = inferLock;
  let releaseLock: () => void = () => {};
  inferLock = new Promise<void>((resolve) => { releaseLock = resolve; });
  try {
    await prevLock;
  } catch {}

  try {
    const session = await getSession(url);
    const ort = await getOrt();

  const S = imgsz;
  const scale = Math.min(S / source.width, S / source.height);
  const nw = Math.round(source.width * scale), nh = Math.round(source.height * scale);
  const padX = Math.floor((S - nw) / 2), padY = Math.floor((S - nh) / 2);

  const lb = document.createElement('canvas');
  lb.width = S; lb.height = S;
  const lctx = lb.getContext('2d');
  if (!lctx) throw new Error('Canvas 2D context unavailable');
  lctx.fillStyle = 'rgb(114,114,114)';
  lctx.fillRect(0, 0, S, S);
  lctx.drawImage(source, padX, padY, nw, nh);

  const input = new ort.Tensor('float32', preprocessImageToFloat32Tensor(lctx, S, S), [1, 3, S, S]);
  const outputs = await session.run({ [session.inputNames[0]]: input });
  const out = outputs[session.outputNames[0]];
  const [, channels, anchors] = out.dims as number[];
  const d = out.data as Float32Array;
  const nm = withMasks ? channels - 4 - nc : 0;
  if (withMasks && session.outputNames.length > 1) {
    const p = outputs[session.outputNames[1]];
    lastProto = { data: p.data as Float32Array, dims: p.dims as number[], S, scale, padX, padY, W: source.width, H: source.height };
  }

  const boxes: RawBox[] = [];
  for (let i = 0; i < anchors; i++) {
    let best = -1, bestScore = 0;
    for (let c = 0; c < nc && 4 + c < channels; c++) {
      if (wanted && !wanted(c)) continue;
      const sc = d[(4 + c) * anchors + i];
      if (sc > bestScore) { bestScore = sc; best = c; }
    }
    if (best < 0 || bestScore < minScore(best)) continue;
    const cx = d[i], cy = d[anchors + i], w = d[2 * anchors + i], h = d[3 * anchors + i];
    const x = Math.max(0, (cx - w / 2 - padX) / scale);
    const y = Math.max(0, (cy - h / 2 - padY) / scale);
    let coeffs: Float32Array | undefined;
    if (nm > 0) {
      coeffs = new Float32Array(nm);
      for (let k = 0; k < nm; k++) coeffs[k] = d[(4 + nc + k) * anchors + i];
    }
    boxes.push({
      cls: best,
      score: bestScore,
      bbox: [x, y, Math.min(source.width - x, w / scale), Math.min(source.height - y, h / scale)],
      coeffs
    });
  }
  const result = nms(boxes, 0.5, 30);
  return result;
} finally {
  releaseLock();
}
}

interface ProtoInfo { data: Float32Array; dims: number[]; S: number; scale: number; padX: number; padY: number; W: number; H: number }
let lastProto: ProtoInfo | null = null;

/**
 * Builds the outline polygon of one segment-model detection: mask = sigmoid(coeffs x proto),
 * cropped to the box, thresholded at 0.5, then the outer boundary of the largest blob is traced.
 */
export function maskPolygon(box: RawBox, proto: ProtoInfo): [number, number][] | undefined {
  if (!box.coeffs) return undefined;
  const [, nm, mh, mw] = proto.dims;
  const ratio = proto.S / mw; // letterbox px per proto px
  // box in proto space
  const [bx, by, bw, bh] = box.bbox;
  const toP = (vx: number, vy: number) => [(vx * proto.scale + proto.padX) / ratio, (vy * proto.scale + proto.padY) / ratio];
  const [px1, py1] = toP(bx, by);
  const [px2, py2] = toP(bx + bw, by + bh);
  const x1 = Math.max(0, Math.floor(px1)), y1 = Math.max(0, Math.floor(py1));
  const x2 = Math.min(mw - 1, Math.ceil(px2)), y2 = Math.min(mh - 1, Math.ceil(py2));
  const gw = x2 - x1 + 1, gh = y2 - y1 + 1;
  if (gw < 2 || gh < 2) return undefined;
  const grid = new Uint8Array(gw * gh);
  const plane = mw * mh;
  for (let y = y1; y <= y2; y++) {
    for (let x = x1; x <= x2; x++) {
      let v = 0;
      const idx = y * mw + x;
      for (let k = 0; k < nm; k++) v += box.coeffs[k] * proto.data[k * plane + idx];
      grid[(y - y1) * gw + (x - x1)] = v > 0 ? 1 : 0; // sigmoid(v) > 0.5
    }
  }
  // largest 4-connected component
  const lab = new Int32Array(gw * gh);
  let best = 0, bestSize = 0, cur = 0;
  const stack: number[] = [];
  for (let i = 0; i < grid.length; i++) {
    if (!grid[i] || lab[i]) continue;
    cur++; let size = 0; stack.push(i); lab[i] = cur;
    while (stack.length) {
      const j = stack.pop()!; size++;
      const jx = j % gw, jy = (j / gw) | 0;
      const nb = [jx > 0 ? j - 1 : -1, jx < gw - 1 ? j + 1 : -1, jy > 0 ? j - gw : -1, jy < gh - 1 ? j + gw : -1];
      for (const n of nb) if (n >= 0 && grid[n] && !lab[n]) { lab[n] = cur; stack.push(n); }
    }
    if (size > bestSize) { bestSize = size; best = cur; }
  }
  if (bestSize < 3) return undefined;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < gw && y < gh && lab[y * gw + x] === best;
  // Moore-neighbour boundary tracing
  let start = -1;
  for (let i = 0; i < lab.length; i++) if (lab[i] === best) { start = i; break; }
  const sx = start % gw, sy = (start / gw) | 0;
  const dirs = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  const pts: [number, number][] = [[sx, sy]];
  let cx = sx, cy = sy, dir = 7;
  for (let step = 0; step < 4 * gw * gh; step++) {
    let found = false;
    for (let t = 0; t < 8; t++) {
      const nd = (dir + 6 + t) % 8;
      const nx = cx + dirs[nd][0], ny = cy + dirs[nd][1];
      if (inside(nx, ny)) { cx = nx; cy = ny; dir = nd; found = true; break; }
    }
    if (!found || (cx === sx && cy === sy)) break;
    pts.push([cx, cy]);
  }
  // back to source-image pixels, keeping every few points
  const keep = Math.max(1, Math.floor(pts.length / 80));
  return pts.filter((_, i) => i % keep === 0).map(([gx, gy]) => [
    Math.min(proto.W, Math.max(0, ((x1 + gx + 0.5) * ratio - proto.padX) / proto.scale)),
    Math.min(proto.H, Math.max(0, ((y1 + gy + 0.5) * ratio - proto.padY) / proto.scale))
  ]);
}

/** Per-class non-maximum suppression. */
export function nms(boxes: RawBox[], iouTh: number, maxDet: number): RawBox[] {
  const sorted = [...boxes].sort((a, b) => b.score - a.score);
  const kept: RawBox[] = [];
  for (const r of sorted) {
    if (kept.every((k) => k.cls !== r.cls || iou(k.bbox, r.bbox) < iouTh)) kept.push(r);
    if (kept.length >= maxDet) break;
  }
  return kept;
}

/**
 * Runs the Najdiyah damage model and returns real detections for the damage classes,
 * using the per-class thresholds calibrated on the validation split.
 * Returns null when the model cannot be loaded.
 */
export async function runDamageModel(source: HTMLCanvasElement): Promise<ModelDetection[] | null> {
  const cfg = await loadModelConfig();
  if (!cfg) return null;
  try {
    const seg = cfg.task === 'segment';
    const raw = await runYolo(
      source, cfg.url, cfg.imgsz, cfg.classes.length,
      (c) => cfg.classes[c].threshold,
      (c) => cfg.classes[c].is_damage,
      seg
    );
    const proto = seg ? lastProto : null;
    return raw.map((r) => ({
      cls: r.cls, label: cfg.classes[r.cls], confidence: r.score, bbox: r.bbox,
      polygon: proto ? maskPolygon(r, proto) : undefined
    }));
  } catch (err) {
    console.warn('ONNX model unavailable:', err);
    return null;
  }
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
