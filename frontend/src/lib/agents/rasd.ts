/**
 * AGENT 2: رَصْد | RASD
 * Field Inspection & Privacy Agent | وكيل الرصد الميداني وحماية الخصوصية
 *
 * Stage 2 of the NAWA pipeline. Everything here runs in the browser:
 *  - Field intake: checks that the basic inspection data is complete (photo, building, GPS).
 *  - Quality gate: sharpness, illumination, contrast and exposure via HTML5 Canvas; an unusable
 *    photo stops the pipeline and asks for a retake.
 *  - Privacy (formerly the separate SITR agent): people are located with YOLOv8n (COCO "person",
 *    /models/yolov8n-seg.onnx), faces with the browser FaceDetector when available, and only the
 *    head / face regions are pixelated. Wall areas, cracks and damage are not touched. If no
 *    detector can run, the result says so (verification_passed = false) instead of claiming the
 *    photo was checked. The anonymised copy is the only image that reaches analysis and storage.
 */

import { runYolo, iou } from '../ai/onnx-infer';

// ------------------------------------------------------------------ field intake
export interface IntakeCompleteness {
  complete: boolean;
  missing_fields: Array<'image' | 'building' | 'gps'>;
  note_ar: string;
  note_en: string;
}

export function checkIntakeCompleteness(input: {
  hasImage: boolean;
  buildingId?: number | null;
  gps?: { lat: number; lng: number } | null;
}): IntakeCompleteness {
  const missing: IntakeCompleteness['missing_fields'] = [];
  if (!input.hasImage) missing.push('image');
  if (input.buildingId == null) missing.push('building');
  if (!input.gps) missing.push('gps');
  const ar: Record<string, string> = { image: 'الصورة', building: 'المبنى', gps: 'الإحداثيات' };
  return {
    // GPS is optional in the field; photo and building are required
    complete: !missing.some(m => m !== 'gps'),
    missing_fields: missing,
    note_ar: missing.length ? `حقول ناقصة: ${missing.map(m => ar[m]).join('، ')}` : 'بيانات الفحص الأساسية مكتملة',
    note_en: missing.length ? `Missing: ${missing.join(', ')}` : 'Basic inspection data complete'
  };
}

// ------------------------------------------------------------------ quality gate
export interface QualityAnalysisResult {
  score: number;
  classification: 'Excellent' | 'Acceptable' | 'Poor' | 'Unusable';
  suitable_for_inference: boolean;
  metrics: {
    sharpness_laplacian_var: number;
    mean_brightness: number;
    contrast_std: number;
    resolution: string;
    clipped_shadow_percentage: number;
    clipped_highlight_percentage: number;
  };
  detected_problems: string[];
  recommendation: string;
}

const MAX_SIDE = 2048;

export function analyzeImageQuality(
  img: HTMLImageElement,
  canvas: HTMLCanvasElement
): QualityAnalysisResult {
  // Resolution is judged on the original photo; the pixel statistics are computed on a copy
  // of at most MAX_SIDE px (a 12 MP phone photo would otherwise block the page).
  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;
  const k = Math.min(1, MAX_SIDE / Math.max(natW, natH));
  const width = Math.round(natW * k);
  const height = Math.round(natH * k);
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context not available');
  }

  ctx.drawImage(img, 0, 0, width, height);
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;

  const detected_problems: string[] = [];
  let score = 100.0;

  // 1. Resolution & Macro Detail Check
  const minDim = Math.min(natW, natH);
  const isMacroDetail = minDim >= 64 && (natW < 640 || natH < 480);

  if (minDim < 64) {
    score -= 60.0;
    detected_problems.push(`أبعاد الصورة منخفضة جداً: ${natW}x${natH} (الحد الأدنى 64 بكسل)`);
  } else if (isMacroDetail) {
    score -= 5.0;
    detected_problems.push(`لقطة تفصيلية مقربة (${natW}x${natH}) صالحة للتحليل الموضعي الدقيق`);
  } else if (natW < 1024 || natH < 768) {
    score -= 5.0;
    detected_problems.push(`دقة مقبولة: ${natW}x${natH} (يُفضل >= 1024x768 للواجهات الكاملة)`);
  }

  // 2. Grayscale, Luminance, Contrast & Clipping
  const totalPixels = width * height;
  const grays = new Float32Array(totalPixels);
  let sumLuminance = 0;
  let shadowClipped = 0;
  let highlightClipped = 0;

  for (let i = 0; i < totalPixels; i++) {
    const r = data[i * 4];
    const g = data[i * 4 + 1];
    const b = data[i * 4 + 2];
    // Standard perceptual luminance formula
    const gray = 0.299 * r + 0.587 * g + 0.114 * b;
    grays[i] = gray;
    sumLuminance += gray;

    if (gray < 15) shadowClipped++;
    if (gray > 240) highlightClipped++;
  }

  const mean_brightness = sumLuminance / totalPixels;

  // Standard Deviation (Contrast)
  let sumSquareDiff = 0;
  for (let i = 0; i < totalPixels; i++) {
    const diff = grays[i] - mean_brightness;
    sumSquareDiff += diff * diff;
  }
  const contrast_std = Math.sqrt(sumSquareDiff / totalPixels);

  // 3. Discrete 3x3 Laplacian Variance for Blur
  // Kernel: [0, 1, 0; 1, -4, 1; 0, 1, 0]
  let sumLap = 0;
  let sumLapSq = 0;
  let lapCount = 0;

  // Stride of 2 or 3 for fast calculation across millions of pixels
  const step = Math.max(1, Math.floor(Math.sqrt(totalPixels / 150000)));

  for (let y = 1; y < height - 1; y += step) {
    const rowOffset = y * width;
    for (let x = 1; x < width - 1; x += step) {
      const center = grays[rowOffset + x];
      const up = grays[rowOffset - width + x];
      const down = grays[rowOffset + width + x];
      const left = grays[rowOffset + x - 1];
      const right = grays[rowOffset + x + 1];

      const lap = up + down + left + right - 4 * center;
      sumLap += lap;
      sumLapSq += lap * lap;
      lapCount++;
    }
  }

  const meanLap = sumLap / Math.max(lapCount, 1);
  const laplacian_var = sumLapSq / Math.max(lapCount, 1) - meanLap * meanLap;

  // Blur penalties
  if (laplacian_var < 50.0) {
    score -= 40.0;
    detected_problems.push(`Severe motion or focus blur detected (sharpness: ${laplacian_var.toFixed(1)} < 50.0)`);
  } else if (laplacian_var < 120.0) {
    score -= 20.0;
    detected_problems.push(`Mild blur or soft focus (sharpness: ${laplacian_var.toFixed(1)})`);
  }

  // Exposure penalties
  if (mean_brightness < 45.0) {
    score -= 30.0;
    detected_problems.push(`Severe underexposure / heavy shadows (mean: ${mean_brightness.toFixed(1)}/255)`);
  } else if (mean_brightness < 70.0) {
    score -= 10.0;
    detected_problems.push(`Low lighting / shaded façade (mean: ${mean_brightness.toFixed(1)}/255)`);
  } else if (mean_brightness > 220.0) {
    score -= 35.0;
    detected_problems.push(`Severe desert glare / blown highlights (mean: ${mean_brightness.toFixed(1)}/255)`);
  } else if (mean_brightness > 195.0) {
    score -= 15.0;
    detected_problems.push(`High desert glare / bright sunlight (mean: ${mean_brightness.toFixed(1)}/255)`);
  }

  if (contrast_std < 25.0) {
    score -= 25.0;
    detected_problems.push('Extremely low contrast; earthen texture details washed out');
  }

  const under_ratio = shadowClipped / totalPixels;
  const over_ratio = highlightClipped / totalPixels;

  if (under_ratio > 0.25) {
    score -= 15.0;
    detected_problems.push(`High shadow clipping (${(under_ratio * 100).toFixed(1)}% of frame)`);
  }
  if (over_ratio > 0.25) {
    score -= 15.0;
    detected_problems.push(`High highlight clipping (${(over_ratio * 100).toFixed(1)}% of frame)`);
  }

  const final_score = Math.max(0.0, Math.min(100.0, score));

  let classification: 'Excellent' | 'Acceptable' | 'Poor' | 'Unusable';
  let recommendation: string;
  let suitable: boolean;

  if (final_score >= 75.0) {
    classification = 'Excellent';
    recommendation = isMacroDetail
      ? 'لقطة تفصيلية مقربة ممتازة لكشف التلف الموضعي وتحديد خصائص المادة الطينية.'
      : 'Image is optimal for automated computer vision damage inspection.';
    suitable = true;
  } else if (final_score >= 50.0 || (isMacroDetail && final_score >= 35.0)) {
    classification = 'Acceptable';
    recommendation = isMacroDetail
      ? 'لقطة تفصيلية مقربة صالحة للتحليل الموضعي المباشر.'
      : 'Image is suitable for preliminary inspection, though micro-cracks may require specialist review.';
    suitable = true;
  } else if (final_score >= 30.0) {
    classification = 'Poor';
    recommendation = 'Photograph has significant optical defects. Retaking under diffused daylight is recommended.';
    suitable = false;
  } else {
    classification = 'Unusable';
    recommendation = 'Photograph is unsuitable for reliable structural analysis. Please retake photo with steady framing.';
    suitable = false;
  }

  return {
    score: Math.round(final_score * 10) / 10,
    classification,
    suitable_for_inference: suitable,
    metrics: {
      sharpness_laplacian_var: Math.round(laplacian_var * 10) / 10,
      mean_brightness: Math.round(mean_brightness * 10) / 10,
      contrast_std: Math.round(contrast_std * 10) / 10,
      resolution: `${natW}x${natH}`,
      clipped_shadow_percentage: Math.round(under_ratio * 1000) / 10,
      clipped_highlight_percentage: Math.round(over_ratio * 1000) / 10
    },
    detected_problems,
    recommendation
  };
}


// ------------------------------------------------------------------ privacy (formerly SITR)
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
    console.warn('RASD privacy: person detector unavailable:', err);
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
