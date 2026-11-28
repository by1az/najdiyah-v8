/**
 * AGENT 2: سِتْر | SITR
 * Privacy Protection Agent (runs entirely in the browser, before any analysis or storage)
 *
 * 1. Locates people with a real detector: YOLOv8n (COCO "person" class, /models/yolov8n-seg.onnx).
 * 2. Adds faces from the browser's native FaceDetector API when the browser provides it.
 * 3. Pixelates and blurs the head region of every person and every detected face.
 * If the detector cannot run, the result says so (verification_passed = false) instead of
 * claiming the photo was checked.
 */

import { runYolo, iou } from '../ai/onnx-infer';

const PERSON_MODEL = { url: '/models/yolov8n-seg.onnx', imgsz: 640, nc: 80, personClass: 0, minScore: 0.35 };

export interface PrivacyRegion {
  bbox: [number, number, number, number];
  source: 'person_detector' | 'face_detector';
  confidence?: number;
}

export interface PrivacyResult {
  faces_detected_count: number;   // people / faces anonymised
  regions: PrivacyRegion[];
  anonymized_data_url: string;
  verification_passed: boolean;   // false when no detector could run
  method: string;
  method_ar: string;
}

/** Head region of a person box: top ~22% (more for close-ups), slightly widened. */
function headRegion(b: [number, number, number, number], W: number, H: number): [number, number, number, number] {
  const [x, y, w, h] = b;
  const closeUp = h > H * 0.6;
  const hh = h * (closeUp ? 0.4 : 0.22);
  const hw = Math.min(w, Math.max(hh * 0.9, w * 0.6));
  const cx = x + w / 2;
  const nx = Math.max(0, cx - hw / 2 - hw * 0.1);
  const ny = Math.max(0, y - hh * 0.05);
  return [nx, ny, Math.min(W - nx, hw * 1.2), Math.min(H - ny, hh * 1.1)];
}

function pixelate(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, r: [number, number, number, number]) {
  const [x, y, w, h] = r.map(Math.round) as [number, number, number, number];
  if (w < 2 || h < 2) return;
  const cells = Math.max(4, Math.min(12, Math.round(Math.min(w, h) / 6)));
  const tmp = document.createElement('canvas');
  tmp.width = cells;
  tmp.height = cells;
  const t = tmp.getContext('2d');
  if (!t) return;
  t.drawImage(canvas, x, y, w, h, 0, 0, cells, cells);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.filter = 'blur(2px)';
  ctx.drawImage(tmp, 0, 0, cells, cells, x, y, w, h);
  ctx.restore();
}

export async function anonymizeCanvas(
  sourceCanvas: HTMLCanvasElement,
  targetCanvas: HTMLCanvasElement
): Promise<PrivacyResult> {
  const W = sourceCanvas.width;
  const H = sourceCanvas.height;
  targetCanvas.width = W;
  targetCanvas.height = H;
  const ctx = targetCanvas.getContext('2d');
  if (!ctx) throw new Error('Target canvas context not available');
  ctx.drawImage(sourceCanvas, 0, 0);

  const regions: PrivacyRegion[] = [];
  const methods: string[] = [];
  let anyDetectorRan = false;

  // 1) People (YOLOv8n COCO)
  try {
    const people = await runYolo(
      sourceCanvas, PERSON_MODEL.url, PERSON_MODEL.imgsz, PERSON_MODEL.nc,
      () => PERSON_MODEL.minScore,
      (c) => c === PERSON_MODEL.personClass
    );
    anyDetectorRan = true;
    methods.push('YOLOv8n person detection');
    for (const p of people) {
      regions.push({ bbox: headRegion(p.bbox, W, H), source: 'person_detector', confidence: Math.round(p.score * 100) / 100 });
    }
  } catch (err) {
    console.warn('SITR person detector unavailable:', err);
  }

  // 2) Faces (native Shape Detection API, when the browser supports it)
  const FD = (window as any).FaceDetector;
  if (FD) {
    try {
      const faces = await new FD({ fastMode: false, maxDetectedFaces: 50 }).detect(sourceCanvas);
      anyDetectorRan = true;
      methods.push('Browser FaceDetector');
      for (const f of faces) {
        const b = f.boundingBox;
        const pad = Math.max(b.width, b.height) * 0.25;
        const r: [number, number, number, number] = [
          Math.max(0, b.x - pad), Math.max(0, b.y - pad),
          Math.min(W, b.width + 2 * pad), Math.min(H, b.height + 2 * pad)
        ];
        if (!regions.some((g) => iou(g.bbox, r) > 0.3)) regions.push({ bbox: r, source: 'face_detector' });
      }
    } catch (err) {
      console.warn('FaceDetector failed:', err);
    }
  }

  for (const r of regions) pixelate(ctx, targetCanvas, r.bbox);

  return {
    faces_detected_count: regions.length,
    regions,
    anonymized_data_url: targetCanvas.toDataURL('image/jpeg', 0.88),
    verification_passed: anyDetectorRan,
    method: anyDetectorRan ? methods.join(' + ') + ' + pixelation' : 'Detector unavailable - photo NOT verified',
    method_ar: anyDetectorRan
      ? 'كشف الأشخاص بنموذج YOLOv8n وطمس منطقة الرأس'
      : 'تعذر تشغيل كاشف الأشخاص، ولم يتم التحقق من خصوصية الصورة'
  };
}
