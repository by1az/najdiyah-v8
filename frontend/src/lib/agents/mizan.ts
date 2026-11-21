/**
 * AGENT 4: مِيزان | MIZAN
 * Damage Severity Analysis & Architectural Zoning
 * Evaluates spatial geometry, metric scale, multi-hazard overlap, and preliminary severity priority.
 */

import { DetectionRegion } from './baseerah';

export interface AnalyzedDetection extends DetectionRegion {
  region_id: string;
  preliminary_severity: 'Critical / Urgent Review Required' | 'High' | 'Moderate' | 'Low';
  preliminary_severity_ar: string;
  estimated_crack_length_cm?: number;
  analytical_zone: {
    id: 'upper' | 'mid' | 'lower';
    name_ar: string;
    name_en: string;
    normalized_y: number;
  };
  compound_hazard_overlap: boolean;
}

export interface MizanResult {
  analyzed_detections: AnalyzedDetection[];
  aggregate_metrics: {
    total_affected_area_percentage: number;
    high_critical_priorities: number;
    uncertain_cases_requiring_specialist: boolean;
  };
}

export function analyzeSeverityAndZoning(
  detections: DetectionRegion[],
  frameHeight: number = 800
): MizanResult {
  const hasMoisture = detections.some(d => d.damage_class === 'Visible Moisture Indicator');
  const hasCracks = detections.some(d => d.damage_class === 'Cracks');
  const hasMaterialLoss = detections.some(d => d.damage_class === 'Loss of Earthen Material');

  const analyzed: AnalyzedDetection[] = [];

  for (let idx = 0; idx < detections.length; idx++) {
    const d = detections[idx];
    const bbox = d.bbox || [0, 0, 100, 100];
    const yCenter = bbox[1] + bbox[3] / 2.0;
    const normY = Math.min(1.0, Math.max(0.0, yCenter / Math.max(frameHeight, 1)));

    let zone_id: 'upper' | 'mid' | 'lower' = 'mid';
    let zone_ar = 'الجزء الأوسط (بدن الجدار الطيني والأعتاب)';
    let zone_en = 'Middle Zone (Main Mudbrick Wall Body & Openings)';

    if (normY < 0.33) {
      zone_id = 'upper';
      zone_ar = 'الجزء العلوي (تتويج الجدار والشرفات ومرازيب الأثل)';
      zone_en = 'Upper Zone (Wall Parapet, Crenellations & Spouts)';
    } else if (normY > 0.66) {
      zone_id = 'lower';
      zone_ar = 'الجزء السفلي (منسوب القواعد الحجرية والرطوبة الصاعدة)';
      zone_en = 'Lower Zone (Stone Foundation & Capillary Level)';
    }

    let estimated_crack_length: number | undefined;
    if (d.damage_class === 'Cracks') {
      const diag = Math.sqrt(bbox[2] * bbox[2] + bbox[3] * bbox[3]);
      estimated_crack_length = Math.round(diag * 0.25 * 10) / 10;
    }

    let severity: 'Critical / Urgent Review Required' | 'High' | 'Moderate' | 'Low' = 'Moderate';
    let severity_ar = 'متوسط';

    const area_pct = d.affected_area_percentage || 1.0;

    if (d.damage_class === 'Loss of Earthen Material') {
      if (area_pct > 3.0 || hasMoisture) {
        severity = 'Critical / Urgent Review Required';
        severity_ar = 'حرج / يتطلب تدخلاً عاجلاً';
      } else {
        severity = 'High';
        severity_ar = 'مرتفع';
      }
    } else if (d.damage_class === 'Cracks') {
      if (estimated_crack_length && estimated_crack_length > 100.0) {
        severity = 'High';
        severity_ar = 'مرتفع';
      } else if (hasMoisture) {
        severity = 'High';
        severity_ar = 'مرتفع';
      } else if (area_pct < 0.5) {
        severity = 'Low';
        severity_ar = 'منخفض';
      } else {
        severity = 'Moderate';
        severity_ar = 'متوسط';
      }
    } else if (d.damage_class === 'Visible Moisture Indicator') {
      if (area_pct > 5.0 || hasCracks || hasMaterialLoss) {
        severity = 'High';
        severity_ar = 'مرتفع';
      } else if (area_pct > 10.0) {
        severity = 'Critical / Urgent Review Required';
        severity_ar = 'حرج / يتطلب تدخلاً عاجلاً';
      } else {
        severity = 'Moderate';
        severity_ar = 'متوسط';
      }
    } else if (d.damage_class === 'Erosion') {
      if (area_pct > 8.0) {
        severity = 'High';
        severity_ar = 'مرتفع';
      } else if (area_pct > 2.0) {
        severity = 'Moderate';
        severity_ar = 'متوسط';
      } else {
        severity = 'Low';
        severity_ar = 'منخفض';
      }
    } else if (d.damage_class === 'Surface Coating Deterioration') {
      severity = area_pct < 4.0 ? 'Low' : 'Moderate';
      severity_ar = area_pct < 4.0 ? 'منخفض' : 'متوسط';
    }

    analyzed.push({
      ...d,
      region_id: `D-${idx + 1 < 10 ? '0' : ''}${idx + 1}`,
      preliminary_severity: severity,
      preliminary_severity_ar: severity_ar,
      estimated_crack_length_cm: estimated_crack_length,
      analytical_zone: {
        id: zone_id,
        name_ar: zone_ar,
        name_en: zone_en,
        normalized_y: Math.round(normY * 100) / 100
      },
      compound_hazard_overlap: hasMoisture && (hasCracks || hasMaterialLoss)
    });
  }

  const totalAreaPct = analyzed.reduce((acc, curr) => acc + curr.affected_area_percentage, 0);
  const highCritical = analyzed.filter(d => d.preliminary_severity === 'High' || d.preliminary_severity === 'Critical / Urgent Review Required').length;

  return {
    analyzed_detections: analyzed,
    aggregate_metrics: {
      total_affected_area_percentage: Math.round(Math.min(100.0, totalAreaPct) * 100) / 100,
      high_critical_priorities: highCritical,
      uncertain_cases_requiring_specialist: highCritical > 0
    }
  };
}
