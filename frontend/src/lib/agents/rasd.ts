/**
 * AGENT 2: رصد | RASD
 * Field Inspection & Privacy Agent | وكيل الفحص الميداني وحماية الخصوصية
 *
 * Responsibilities:
 * 1. Image Quality Gating: Evaluates photographic sharpness, illumination, contrast, and exposure extremes directly via HTML5 Canvas.
 * 2. Privacy Protection (merged from former SITR): Locates people with YOLOv8n and native FaceDetector API,
 *    irreversibly pixelating/blurring faces while preserving masonry textures and defects.
 */

import { runYolo, iou } from '../ai/onnx-infer';

// ---------------------------------------------------------------- Quality Analysis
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

  // 1. Resolution Check
  if (natW < 640 || natH < 480) {
    score -= 30.0;
    detected_problems.push(`Low resolution: ${natW}x${natH} (minimum required: 640x480)`);
  } else if (natW < 1024 || natH < 768) {
    score -= 10.0;
    detected_problems.push(`Sub-optimal resolution: ${natW}x${natH} (recommended: >= 1024x768)`);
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
    const gray = 0.299 * r + 0.587 * g + 0.114 * b;
    grays[i] = gray;
    sumLuminance += gray;

    if (gray < 15) shadowClipped++;
    if (gray > 240) highlightClipped++;
  }

  const mean_brightness = sumLuminance / totalPixels;

  let sumSquareDiff = 0;
  for (let i = 0; i < totalPixels; i++) {
    const diff = grays[i] - mean_brightness;
    sumSquareDiff += diff * diff;
  }
  const contrast_std = Math.sqrt(sumSquareDiff / totalPixels);

  // 3. Discrete 3x3 Laplacian Variance for Blur
  let sumLap = 0;
  let sumLapSq = 0;
  let lapCount = 0;
  const step = Math.max(1, Math.floor(Math.sqrt(totalPixels / 150000)));

  for (let y = 1; y < height - 1; y += step) {
    const rowOffset = y * width;
    for (let x = 1; x < width - 1; x += step) {
      const idx = rowOffset + x;
      const lap =
        grays[idx - width] +
        grays[idx + width] +
        grays[idx - 1] +
        grays[idx + 1] -
        4 * grays[idx];

      sumLap += lap;
      sumLapSq += lap * lap;
      lapCount++;
    }
  }

  const meanLap = sumLap / lapCount;
  const sharpness_laplacian_var = Math.max(0, sumLapSq / lapCount - meanLap * meanLap);

  if (sharpness_laplacian_var < 50.0) {
    score -= 45.0;
    detected_problems.push('Severe motion blur or camera defocus detected');
  } else if (sharpness_laplacian_var < 100.0) {
    score -= 20.0;
    detected_problems.push('Moderate blurriness; finer cracks may be missed');
  }

  if (mean_brightness < 40.0) {
    score -= 35.0;
    detected_problems.push('Severe underexposure; architectural textures obscured');
  } else if (mean_brightness < 60.0) {
    score -= 15.0;
    detected_problems.push('Low illumination; shadows may impede detection');
  } else if (mean_brightness > 215.0) {
    score -= 35.0;
    detected_problems.push('Severe glare / overexposure; surface details washed out');
  } else if (mean_brightness > 190.0) {
    score -= 15.0;
    detected_problems.push('High exposure; highlights are borderline clipped');
  }

  if (contrast_std < 22.0) {
    score -= 20.0;
    detected_problems.push('Very low dynamic range / flat image');
  }

  const shadow_clipped_pct = (shadowClipped / totalPixels) * 100;
  const highlight_clipped_pct = (highlightClipped / totalPixels) * 100;

  if (shadow_clipped_pct > 15.0) {
    score -= 15.0;
    detected_problems.push(`Deep shadows cover ${shadow_clipped_pct.toFixed(1)}% of the frame`);
  }
  if (highlight_clipped_pct > 15.0) {
    score -= 15.0;
    detected_problems.push(`Harsh glare covers ${highlight_clipped_pct.toFixed(1)}% of the frame`);
  }

  score = Math.max(0, Math.min(100, Math.round(score)));

  let classification: 'Excellent' | 'Acceptable' | 'Poor' | 'Unusable';
  let suitable_for_inference: boolean;
  let recommendation: string;

  if (score >= 80) {
    classification = 'Excellent';
    suitable_for_inference = true;
    recommendation = 'Photo is sharp and well-exposed; ideal for heritage defect segmentation.';
  } else if (score >= 60) {
    classification = 'Acceptable';
    suitable_for_inference = true;
    recommendation = 'Quality is acceptable for analysis, though higher resolution or softer lighting would improve accuracy.';
  } else if (score >= 40) {
    classification = 'Poor';
    suitable_for_inference = false;
    recommendation = 'Image quality is degraded; retake under better diffuse lighting with steady camera support.';
  } else {
    classification = 'Unusable';
    suitable_for_inference = false;
    recommendation = 'Image is unsuitable for institutional conservation analysis; retake is required.';
  }

  return {
    score,
    classification,
    suitable_for_inference,
    metrics: {
      sharpness_laplacian_var: Math.round(sharpness_laplacian_var * 10) / 10,
      mean_brightness: Math.round(mean_brightness * 10) / 10,
      contrast_std: Math.round(contrast_std * 10) / 10,
      resolution: `${natW}x${natH}`,
      clipped_shadow_percentage: Math.round(shadow_clipped_pct * 10) / 10,
      clipped_highlight_percentage: Math.round(highlight_clipped_pct * 10) / 10,
    },
    detected_problems,
    recommendation,
  };
}


// ---------------------------------------------------------------- Privacy Protection (PDPL)
const PERSON_MODEL = { url: '/models/yolov8n-seg.onnx', imgsz: 640, nc: 80, personClass: 0, minScore: 0.35 };

export interface PrivacyRegion {
  bbox: [number, number, number, number];
  source: 'person_detector' | 'face_detector';
  confidence?: number;
}

export interface PrivacyResult {
  faces_detected_count: number;
  regions: PrivacyRegion[];
  anonymized_data_url: string;
  verification_passed: boolean;
  method: string;
  method_ar: string;
}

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
    console.warn('RASD person detector unavailable:', err);
  }

  // 2) Faces (native Shape Detection API, when browser supports it)
  const FD = (window as any).FaceDetector;
  if (FD) {
    try {
      const faces = await new FD({ fastMode: false, maxDetectedFaces: 50 }).detect(sourceCanvas);
      anyDetectorRan = true;
      methods.push('Browser FaceDetector');
      for (const f of faces) {
        const b = f.boundingBox;
        const box: [number, number, number, number] = [
          Math.max(0, b.x - b.width * 0.1),
          Math.max(0, b.y - b.height * 0.15),
          Math.min(W, b.width * 1.2),
          Math.min(H, b.height * 1.3)
        ];
        const isDup = regions.some(r => iou(r.bbox, box) > 0.3);
        if (!isDup) regions.push({ bbox: box, source: 'face_detector' });
      }
    } catch (err) {
      console.warn('RASD FaceDetector error:', err);
    }
  }

  // Apply de-identification mosaic to head/face regions
  for (const r of regions) {
    pixelate(ctx, sourceCanvas, r.bbox);
  }

  return {
    faces_detected_count: regions.length,
    regions,
    anonymized_data_url: targetCanvas.toDataURL('image/jpeg', 0.9),
    verification_passed: anyDetectorRan,
    method: methods.join(' + ') || 'None (detector unavailable)',
    method_ar: anyDetectorRan
      ? 'تم الفحص والتعتيم الآلي لمنطقة الرأس والوجه لحماية الخصوصية (نظام حماية البيانات الشخصية)'
      : 'تعذر تشغيل كاشف الأشخاص محلياً'
  };
}
