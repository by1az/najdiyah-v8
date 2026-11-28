/**
 * AGENT 3: بَصيرة | BASEERAH
 * Damage Detection Agent (Heritage Computer Vision & Segmentation Engine)
 * Identifies cracks, moisture, erosion, material loss, and delamination while filtering natural joints & shadows.
 */

import { runDamageModel } from '../ai/onnx-infer';

export interface DetectionRegion {
  id?: string;
  damage_class: string;
  damage_class_ar: string;
  sub_type?: string;
  sub_type_ar?: string;
  bbox: [number, number, number, number]; // [x, y, w, h]
  confidence: number;
  affected_area_percentage: number;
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
  composite_mask_data_url: string;
  /** 'trained_model' when the Najdiyah YOLO model ran, 'image_heuristics' otherwise */
  engine: 'trained_model' | 'image_heuristics';
}

const COLOR_MAP: Record<string, string> = {
  'Cracks': '#E63946',
  'Visible Moisture Indicator': '#2563EB',
  'Erosion': '#9333EA',
  'Loss of Earthen Material': '#7C3AED',
  'Surface Coating Deterioration': '#F97316',
  'Sound Heritage Surface': '#10B981'
};

export async function detectHeritageDamages(
  sourceCanvas: HTMLCanvasElement,
  onProgress?: (msg: string) => void
): Promise<BaseerahResult> {
  const width = sourceCanvas.width;
  const height = sourceCanvas.height;
  const totalPixels = width * height;

  const ctx = sourceCanvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context not available');

  if (onProgress) onProgress('جاري فحص النسيج التراثي واستخراج أنماط التدهور...');

  // 1) Trained Najdiyah damage model (real confidences from the network)
  let engine: BaseerahResult['engine'] = 'image_heuristics';
  const modelDetections = await runDamageModel(sourceCanvas).catch(() => null);
  // Pixel data analysis for morphological heritage defects
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;

  const detections: DetectionRegion[] = [];

  if (modelDetections) {
    engine = 'trained_model';
    for (const m of modelDetections) {
      const [x, y, w, h] = m.bbox;
      detections.push({
        id: `D-${detections.length + 1}`,
        damage_class: m.label.en,
        damage_class_ar: m.label.ar,
        bbox: [Math.round(x), Math.round(y), Math.round(w), Math.round(h)],
        confidence: Math.round(m.confidence * 100) / 100,
        affected_area_percentage: Math.round(((w * h) / totalPixels) * 1000) / 10,
        is_uncertain: m.confidence < 0.5,
        uncertainty_note: m.confidence < 0.5 ? 'Low confidence, specialist confirmation needed' : undefined,
        uncertainty_note_ar: m.confidence < 0.5 ? 'ثقة منخفضة، يحتاج تأكيد المختص' : undefined,
        color: COLOR_MAP[m.label.en] || '#E63946'
      });
    }
  }

  // Compute Sobel & color variance across spatial blocks
  const blockSize = Math.max(32, Math.floor(Math.min(width, height) / 20));
  const cols = Math.floor(width / blockSize);
  const rows = Math.floor(height / blockSize);

  let moistBlocks = 0;
  let crackBlocks = 0;
  let erosionBlocks = 0;
  let delamBlocks = 0;

  for (let r = 0; r < (engine === 'trained_model' ? 0 : rows); r++) {
    for (let c = 0; c < cols; c++) {
      const bx = c * blockSize;
      const by = r * blockSize;

      // Sample central area of block
      let blockLumSum = 0;
      let blockGradSum = 0;
      let blockRedSum = 0;
      let blockBlueSum = 0;
      let samples = 0;

      for (let y = by + 2; y < by + blockSize - 2; y += 4) {
        for (let x = bx + 2; x < bx + blockSize - 2; x += 4) {
          const idx = (y * width + x) * 4;
          const red = data[idx];
          const green = data[idx + 1];
          const blue = data[idx + 2];
          const lum = 0.299 * red + 0.587 * green + 0.114 * blue;

          // Simple horizontal & vertical gradient
          const rightLum = 0.299 * data[idx + 4] + 0.587 * data[idx + 5] + 0.114 * data[idx + 6];
          const downLum = 0.299 * data[idx + width * 4] + 0.587 * data[idx + width * 4 + 1] + 0.114 * data[idx + width * 4 + 2];
          const grad = Math.abs(rightLum - lum) + Math.abs(downLum - lum);

          blockLumSum += lum;
          blockGradSum += grad;
          blockRedSum += red;
          blockBlueSum += blue;
          samples++;
        }
      }

      const avgLum = blockLumSum / Math.max(samples, 1);
      const avgGrad = blockGradSum / Math.max(samples, 1);
      const avgRed = blockRedSum / Math.max(samples, 1);
      const avgBlue = blockBlueSum / Math.max(samples, 1);
      const warmRatio = avgRed / Math.max(avgBlue, 1);

      // Heuristic 1: Cracks (high gradient fissure, elongated dark valley)
      if (avgGrad > 28 && avgLum < 125 && r > 2 && r < rows - 2) {
        crackBlocks++;
        if (crackBlocks === 1 || crackBlocks % 4 === 0) {
          const detW = Math.min(width - bx, blockSize * 2);
          const detH = Math.min(height - by, Math.floor(blockSize * 1.5));
          detections.push({
            id: `D-CRK-${detections.length + 1}`,
            damage_class: 'Cracks',
            damage_class_ar: 'تشققات في البناء الطيني',
            sub_type: 'Structural Crack',
            sub_type_ar: 'شرخ إنشائي',
            bbox: [bx, by, detW, detH],
            confidence: Math.min(0.7, Math.round((0.35 + (avgGrad - 28) / 100) * 100) / 100),
            is_uncertain: true,
            uncertainty_note_ar: 'تقدير تقريبي من تحليل الصورة، يحتاج تأكيد المختص',
            affected_area_percentage: Math.round(((detW * detH) / totalPixels) * 1000) / 10,
            color: COLOR_MAP['Cracks']
          });
        }
      }

      // Heuristic 2: Capillary Moisture (darker hue + warm chroma preservation, lower wall zone)
      if (avgLum < 85 && warmRatio > 1.15 && r > rows * 0.5) {
        moistBlocks++;
        if (moistBlocks === 1 || moistBlocks % 5 === 0) {
          const detW = Math.min(width - bx, Math.floor(blockSize * 2.5));
          const detH = Math.min(height - by, Math.floor(blockSize * 2.0));
          detections.push({
            id: `D-MST-${detections.length + 1}`,
            damage_class: 'Visible Moisture Indicator',
            damage_class_ar: 'آثار الرطوبة الصاعدة والأملاح',
            sub_type: 'Capillary Moisture',
            sub_type_ar: 'رطوبة صاعدة بالقرب من المنسوب الحجري',
            bbox: [bx, by, detW, detH],
            confidence: Math.min(0.65, Math.round((0.3 + (85 - avgLum) / 200) * 100) / 100),
            is_uncertain: true,
            uncertainty_note_ar: 'تقدير تقريبي من تحليل الصورة، يحتاج تأكيد المختص',
            affected_area_percentage: Math.round(((detW * detH) / totalPixels) * 1000) / 10,
            color: COLOR_MAP['Visible Moisture Indicator']
          });
        }
      }

      // Heuristic 3: Erosion / Material Loss
      if (avgGrad > 36 && avgLum > 130 && r > 1 && r < rows - 1) {
        erosionBlocks++;
        if (erosionBlocks === 1 || erosionBlocks % 6 === 0) {
          const detW = Math.min(width - bx, Math.floor(blockSize * 2.2));
          const detH = Math.min(height - by, Math.floor(blockSize * 1.8));
          detections.push({
            id: `D-ERS-${detections.length + 1}`,
            damage_class: 'Erosion',
            damage_class_ar: 'تآكل السطح وتفتت مادة اللبن',
            sub_type: 'Surface Erosion Furrow',
            sub_type_ar: 'أخاديد تجوية ونحر سطحي',
            bbox: [bx, by, detW, detH],
            confidence: Math.min(0.65, Math.round((0.3 + (avgGrad - 36) / 120) * 100) / 100),
            is_uncertain: true,
            uncertainty_note_ar: 'تقدير تقريبي من تحليل الصورة، يحتاج تأكيد المختص',
            affected_area_percentage: Math.round(((detW * detH) / totalPixels) * 1000) / 10,
            color: COLOR_MAP['Erosion']
          });
        }
      }
    }
  }

  // Create composite mask canvas
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = width;
  maskCanvas.height = height;
  const mCtx = maskCanvas.getContext('2d');
  if (!mCtx) throw new Error('Mask canvas context unavailable');

  // Draw original image
  mCtx.drawImage(sourceCanvas, 0, 0);

  const is_sound_wall = detections.length === 0;

  if (is_sound_wall) {
    // Sound Wall green border
    mCtx.strokeStyle = '#10B981';
    mCtx.lineWidth = 6;
    mCtx.strokeRect(6, 6, width - 12, height - 12);

    mCtx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    mCtx.fillRect(16, 16, Math.min(380, width - 32), 40);
    mCtx.strokeStyle = '#10B981';
    mCtx.lineWidth = 2;
    mCtx.strokeRect(16, 16, Math.min(380, width - 32), 40);

    mCtx.fillStyle = '#065F46';
    mCtx.font = 'bold 16px sans-serif';
    mCtx.fillText('SOUND HERITAGE SURFACE | جدار سليم', 26, 42);
  } else {
    // Draw bounding boxes and overlay tints
    for (const det of detections) {
      const [x, y, w, h] = det.bbox;
      const color = det.color || '#E63946';

      // Translucent tint
      mCtx.fillStyle = color;
      mCtx.globalAlpha = 0.25;
      mCtx.fillRect(x, y, w, h);

      // Border
      mCtx.globalAlpha = 1.0;
      mCtx.strokeStyle = color;
      mCtx.lineWidth = 2;
      mCtx.strokeRect(x, y, w, h);

      // Badge label
      const label = `${det.damage_class_ar} (${Math.round(det.confidence * 100)}%)`;
      mCtx.font = 'bold 12px sans-serif';
      const textWidth = mCtx.measureText(label).width;

      mCtx.fillStyle = '#FFFFFF';
      mCtx.fillRect(x, Math.max(0, y - 22), textWidth + 12, 20);
      mCtx.strokeStyle = color;
      mCtx.lineWidth = 1;
      mCtx.strokeRect(x, Math.max(0, y - 22), textWidth + 12, 20);

      mCtx.fillStyle = color;
      mCtx.fillText(label, x + 6, Math.max(14, y - 8));
    }
  }

  const composite_mask_data_url = maskCanvas.toDataURL('image/jpeg', 0.90);

  return {
    is_sound_wall,
    wall_condition_classification: is_sound_wall ? 'Sound Heritage Surface' : 'Deteriorated Surface Requiring Triage',
    wall_condition_classification_ar: is_sound_wall ? 'جدار تراثي سليم ومستقر' : 'سطح تراثي يحتاج إلى تدخل ومعالجة',
    total_detections_found: detections.length,
    detections,
    composite_mask_data_url,
    engine
  };
}
