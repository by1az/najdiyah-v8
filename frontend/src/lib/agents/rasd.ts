/**
 * AGENT 1: رَصْد | RASD
 * Field Intelligence & Image Quality Gate
 * Evaluates photographic sharpness, illumination, contrast, and exposure extremes directly via HTML5 Canvas.
 */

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

  if (final_score >= 80.0) {
    classification = 'Excellent';
    recommendation = 'Image is optimal for automated computer vision damage inspection.';
    suitable = true;
  } else if (final_score >= 60.0) {
    classification = 'Acceptable';
    recommendation = 'Image is suitable for preliminary inspection, though micro-cracks may require specialist review.';
    suitable = true;
  } else if (final_score >= 40.0) {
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
