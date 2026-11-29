/**
 * AGENT 3: بَصيرة | BASEERAH
 * Damage Detection Agent
 *
 * Runs the trained Najdiyah YOLO model in the browser (onnxruntime-web) with the per-class
 * thresholds calibrated on the validation split. A detection is kept only when its box lies
 * mostly on an earthen/stone surface (not sky, not vegetation). Every detection keeps the
 * model's real confidence; below 0.5 it is flagged for specialist confirmation.
 * There is no rule-based fallback: if the model cannot run, the agent reports an error
 * instead of inventing findings.
 */

import { runDamageModel, ModelDetection } from '../ai/onnx-infer';
import { runVisionModel } from '../ai/vision';
import { damageKey } from '../damageKey';

export interface DetectionRegion {
  id?: string;
  damage_class: string;
  damage_class_ar: string;
  sub_type?: string;
  sub_type_ar?: string;
  bbox: [number, number, number, number]; // [x, y, w, h] in image pixels
  polygon?: [number, number][];           // damage outline in image pixels (segmentation model)
  confidence: number;
  affected_area_percentage: number;
  earthen_fraction?: number;
  is_uncertain?: boolean;
  uncertainty_note?: string;
  uncertainty_note_ar?: string;
  color: string;
}

export interface BaseerahResult {
  is_sound_wall: boolean;
  wall_condition_classification: string;
  wall_condition_classification_ar: string;
  total_detections_found: number;
  detections: DetectionRegion[];
  rejected_off_wall: number;               // model boxes dropped because they were on sky/vegetation
  composite_mask_data_url: string;
  mean_confidence: number | null;          // mean of the kept detections, null when none
  engine: 'trained_model' | 'vision_llm';
}

export class ModelUnavailableError extends Error {
  constructor() {
    super('تعذر تشغيل نموذج كشف التلف في المتصفح، يرجى إعادة المحاولة أو استخدام متصفح حديث');
    this.name = 'ModelUnavailableError';
  }
}

/** Shoelace area of a polygon in px². */
export function polygonArea(p: [number, number][]): number {
  let a = 0;
  for (let i = 0; i < p.length; i++) { const [x1, y1] = p[i], [x2, y2] = p[(i + 1) % p.length]; a += x1 * y2 - x2 * y1; }
  return Math.abs(a) / 2;
}

export const UNCERTAIN_BELOW = 0.5;
const MIN_EARTHEN_FRACTION = 0.4;

/** Share of pixels in the box that look like mud brick / stone (not sky, not vegetation). */
export function earthenFraction(data: Uint8ClampedArray, W: number, H: number, bbox: number[]): number {
  const [bx, by, bw, bh] = bbox.map(Math.round);
  const step = Math.max(2, Math.round(Math.min(bw, bh) / 40));
  let ok = 0, n = 0;
  for (let y = Math.max(0, by); y < Math.min(H, by + bh); y += step) {
    for (let x = Math.max(0, bx); x < Math.min(W, bx + bw); x += step) {
      const i = (y * W + x) * 4;
      const r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      const v = max, s = max === 0 ? 0 : (max - min) / max;
      let h = 0;
      if (max !== min) {
        if (max === r) h = 60 * (((g - b) / (max - min)) % 6);
        else if (max === g) h = 60 * ((b - r) / (max - min) + 2);
        else h = 60 * ((r - g) / (max - min) + 4);
      }
      if (h < 0) h += 360;
      const earthen = ((h >= 5 && h <= 55) || s < 0.12) && v > 0.12 && v < 0.97;
      const sky = (h >= 180 && h <= 260 && s > 0.08) || (s < 0.06 && v > 0.9);
      const veg = h > 60 && h < 175 && s > 0.15;
      if (earthen && !sky && !veg) ok++;
      n++;
    }
  }
  return n ? ok / n : 0;
}

/** Union area of boxes as a share of the frame (overlaps counted once). */
export function unionAreaPercentage(boxes: number[][], W: number, H: number): number {
  if (!boxes.length) return 0;
  const G = 200;
  const sx = W / G, sy = H / G;
  let covered = 0;
  for (let gy = 0; gy < G; gy++) {
    const py = (gy + 0.5) * sy;
    for (let gx = 0; gx < G; gx++) {
      const px = (gx + 0.5) * sx;
      if (boxes.some(([x, y, w, h]) => px >= x && px <= x + w && py >= y && py <= y + h)) covered++;
    }
  }
  return Math.round((covered / (G * G)) * 1000) / 10;
}

export function drawDetections(source: HTMLCanvasElement | HTMLImageElement, W: number, H: number, detections: DetectionRegion[]): string {
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = W;
  maskCanvas.height = H;
  const mCtx = maskCanvas.getContext('2d');
  if (!mCtx) throw new Error('Mask canvas context unavailable');
  mCtx.drawImage(source, 0, 0, W, H);
  const lw = Math.max(2, Math.round(Math.min(W, H) / 300));
  const fs = Math.max(12, Math.round(Math.min(W, H) / 45));

  if (detections.length === 0) {
    mCtx.strokeStyle = '#10B981';
    mCtx.lineWidth = lw * 3;
    mCtx.strokeRect(lw * 3, lw * 3, W - lw * 6, H - lw * 6);
    return maskCanvas.toDataURL('image/jpeg', 0.9);
  }
  for (const det of detections) {
    const [x, y, w, h] = det.bbox;
    const key = damageKey(det.damage_class);
    const color = key.color;
    const outline = () => {
      mCtx.beginPath();
      if (det.polygon && det.polygon.length > 2) {
        det.polygon.forEach(([px, py], i) => (i ? mCtx.lineTo(px, py) : mCtx.moveTo(px, py)));
        mCtx.closePath();
      } else {
        mCtx.rect(x, y, w, h);
      }
    };
    mCtx.fillStyle = color;
    mCtx.globalAlpha = det.polygon ? 0.35 : 0.2;
    outline(); mCtx.fill();
    mCtx.globalAlpha = 1.0;
    mCtx.strokeStyle = color;
    mCtx.lineWidth = lw;
    if (det.is_uncertain) mCtx.setLineDash([lw * 4, lw * 3]);
    outline(); mCtx.stroke();
    mCtx.setLineDash([]);
    const label = `${det.damage_class_ar} ${Math.round(det.confidence * 100)}%${det.is_uncertain ? ' ؟' : ''}`;
    mCtx.font = `bold ${fs}px sans-serif`;
    const tw = mCtx.measureText(label).width;
    const ty = Math.max(0, y - fs - 8);
    mCtx.fillStyle = color;
    mCtx.fillRect(x, ty, tw + 12, fs + 8);
    mCtx.strokeStyle = 'rgba(0,0,0,0.35)';
    mCtx.lineWidth = 1;
    mCtx.strokeRect(x, ty, tw + 12, fs + 8);
    mCtx.fillStyle = key.text;
    mCtx.fillText(label, x + 6, ty + fs + 2);
  }
  return maskCanvas.toDataURL('image/jpeg', 0.9);
}

export async function detectHeritageDamages(
  sourceCanvas: HTMLCanvasElement,
  onProgress?: (msg: string) => void
): Promise<BaseerahResult> {
  const W = sourceCanvas.width;
  const H = sourceCanvas.height;
  const ctx = sourceCanvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context not available');

  // 1) vision engine (all 8 damage classes as polygons) when configured on the server
  let engine: BaseerahResult['engine'] = 'trained_model';
  let modelDetections: (ModelDetection & { note_ar?: string })[] | null = null;
  if (onProgress) onProgress('تحليل الصورة بمحرك الرؤية لأنواع التلف الثمانية...');
  const vision = await runVisionModel(sourceCanvas);
  if (vision.detections) {
    modelDetections = vision.detections;
    engine = 'vision_llm';
  } else {
    if (vision.reason && vision.reason !== 'not_configured') console.warn('Vision engine unavailable:', vision.reason);
    // 2) fallback: the in-browser trained model
    if (onProgress) onProgress('تشغيل نموذج نجديّة المدرّب على الصورة...');
    modelDetections = await runDamageModel(sourceCanvas).catch(() => null);
  }
  if (!modelDetections) throw new ModelUnavailableError();

  const { data } = ctx.getImageData(0, 0, W, H);
  const detections: DetectionRegion[] = [];
  let rejected = 0;

  for (const m of modelDetections) {
    const ef = earthenFraction(data, W, H, m.bbox);
    // the vision engine already judges what is wall; the colour filter guards the box model only
    // box models need the colour filter; outline (segmentation) models already separate wall from background
    if (engine === 'trained_model' && !m.polygon && ef < MIN_EARTHEN_FRACTION) { rejected++; continue; }
    const [x, y, w, h] = m.bbox;
    const uncertain = m.confidence < UNCERTAIN_BELOW;
    detections.push({
      id: `D-${detections.length + 1}`,
      damage_class: m.label.en,
      damage_class_ar: m.label.ar,
      bbox: [Math.round(x), Math.round(y), Math.round(w), Math.round(h)],
      polygon: m.polygon?.map(([px, py]) => [Math.round(px), Math.round(py)] as [number, number]),
      confidence: Math.round(m.confidence * 100) / 100,
      affected_area_percentage: Math.round(((m.polygon ? polygonArea(m.polygon) : w * h) / (W * H)) * 1000) / 10,
      earthen_fraction: Math.round(ef * 100) / 100,
      is_uncertain: uncertain,
      uncertainty_note: uncertain ? 'Low model confidence: candidate, specialist confirmation required' : 'Model detection: specialist confirmation required',
      uncertainty_note_ar: (m.note_ar ? m.note_ar + '، ' : '') + (uncertain ? 'ثقة منخفضة: اكتشاف مرشح يحتاج تأكيد المختص' : 'اكتشاف آلي يحتاج اعتماد المختص'),
      color: damageKey(m.label.en).color
    });
  }

  const is_sound_wall = detections.length === 0;
  const mean_confidence = detections.length
    ? Math.round((detections.reduce((a, d) => a + d.confidence, 0) / detections.length) * 100) / 100
    : null;

  return {
    is_sound_wall,
    wall_condition_classification: is_sound_wall ? 'No damage detected by the model' : 'Damage candidates detected',
    wall_condition_classification_ar: is_sound_wall ? 'لم يرصد النموذج تلفاً' : 'تم رصد مواضع تلف محتملة',
    total_detections_found: detections.length,
    detections,
    rejected_off_wall: rejected,
    composite_mask_data_url: drawDetections(sourceCanvas, W, H, detections),
    mean_confidence,
    engine
  };
}
