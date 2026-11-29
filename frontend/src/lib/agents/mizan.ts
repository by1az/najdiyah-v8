/**
 * AGENT 4: مِيزان | MIZAN
 * Damage measurement, zoning and preliminary severity.
 *
 * Measurements are honest about scale:
 *  - Without a scale reference, lengths are given in pixels and as a share of the frame
 *    (no centimetres are invented).
 *  - With a reference (the real width in metres of the wall portion visible in the photo),
 *    lengths are converted to centimetres and labelled as approximate.
 * Crack length is approximated from the detection box diagonal (the crack runs inside it).
 * Severity uses the visible extent, compound hazards and the model confidence: a low-confidence
 * candidate can never be rated above "Moderate" until a specialist confirms it.
 */

import { DetectionRegion, UNCERTAIN_BELOW, unionAreaPercentage } from './baseerah';
import { canonicalDamageClass, isDamageClass } from '../damageKey';

export type Severity = 'Critical / Urgent Review Required' | 'High' | 'Moderate' | 'Low';

const SEVERITY_AR: Record<Severity, string> = {
  'Critical / Urgent Review Required': 'حرج / يتطلب تدخلاً عاجلاً',
  High: 'مرتفع',
  Moderate: 'متوسط',
  Low: 'منخفض'
};
const ORDER: Severity[] = ['Low', 'Moderate', 'High', 'Critical / Urgent Review Required'];
const raise = (s: Severity): Severity => ORDER[Math.min(ORDER.length - 1, ORDER.indexOf(s) + 1)];

export interface ScaleReference {
  /** real width (metres) of the wall portion visible across the full photo width */
  visible_width_m: number;
}

export interface AnalyzedDetection extends DetectionRegion {
  region_id: string;
  preliminary_severity: Severity;
  preliminary_severity_ar: string;
  severity_basis_ar: string;
  crack_length_px?: number;
  crack_extent_pct?: number;           // crack length as % of the frame diagonal
  estimated_crack_length_cm?: number;  // only when a scale reference was given
  measurement_basis: 'scale_reference' | 'relative_to_frame';
  analytical_zone: {
    id: 'upper' | 'mid' | 'lower';
    name_ar: string;
    name_en: string;
    normalized_y: number;
  };
  compound_hazard_overlap: boolean;
  review_status: 'pending';
}

export interface MizanResult {
  analyzed_detections: AnalyzedDetection[];
  overall_severity: Severity | 'None';
  overall_severity_ar: string;
  scale: { available: boolean; pixels_per_cm?: number; basis_ar: string };
  aggregate_metrics: {
    total_affected_area_percentage: number;   // union of boxes, overlaps counted once
    high_critical_priorities: number;
    uncertain_count: number;
    uncertain_cases_requiring_specialist: boolean;
  };
}

export function analyzeSeverityAndZoning(
  detections: DetectionRegion[],
  frameWidth: number,
  frameHeight: number,
  scale?: ScaleReference | null
): MizanResult {
  const W = Math.max(1, frameWidth);
  const H = Math.max(1, frameHeight);
  const diagFrame = Math.hypot(W, H);
  const pxPerCm = scale && scale.visible_width_m > 0 ? W / (scale.visible_width_m * 100) : undefined;

  const hasMoisture = detections.some(d => isDamageClass(d.damage_class, 'Moisture Damage'));
  const hasCracks = detections.some(d => isDamageClass(d.damage_class, 'Cracks'));
  const hasMaterialLoss = detections.some(d => isDamageClass(d.damage_class, 'Material Loss'));
  const compound = hasMoisture && (hasCracks || hasMaterialLoss);

  const analyzed: AnalyzedDetection[] = detections.map((d, idx) => {
    const [, by, bw, bh] = d.bbox;
    const normY = Math.min(1, Math.max(0, (by + bh / 2) / H));

    let zone: AnalyzedDetection['analytical_zone'] = {
      id: 'mid', name_ar: 'الثلث الأوسط من الصورة (بدن الجدار)', name_en: 'Middle third of the photo (wall body)', normalized_y: 0
    };
    if (normY < 1 / 3) zone = { id: 'upper', name_ar: 'الثلث العلوي من الصورة (تتويج الجدار والشرفات)', name_en: 'Upper third of the photo (parapet)', normalized_y: 0 };
    else if (normY > 2 / 3) zone = { id: 'lower', name_ar: 'الثلث السفلي من الصورة (منطقة القاعدة)', name_en: 'Lower third of the photo (base zone)', normalized_y: 0 };
    zone.normalized_y = Math.round(normY * 100) / 100;

    const areaPct = d.affected_area_percentage || 0;
    let severity: Severity = 'Low';
    let basis = '';
    let crack_length_px: number | undefined;
    let crack_extent_pct: number | undefined;
    let estimated_crack_length_cm: number | undefined;

    const cls = canonicalDamageClass(d.damage_class);
    if (cls === 'Cracks') {
      crack_length_px = Math.round(Math.hypot(bw, bh));
      crack_extent_pct = Math.round((crack_length_px / diagFrame) * 1000) / 10;
      if (pxPerCm) estimated_crack_length_cm = Math.round((crack_length_px / pxPerCm) * 10) / 10;

      if (estimated_crack_length_cm !== undefined) {
        severity = estimated_crack_length_cm > 150 ? 'High' : estimated_crack_length_cm > 50 ? 'Moderate' : 'Low';
        basis = `طول تقريبي ${estimated_crack_length_cm} سم حسب مرجع القياس`;
      } else {
        severity = crack_extent_pct > 35 ? 'High' : crack_extent_pct > 15 ? 'Moderate' : 'Low';
        basis = `امتداد الشق ${crack_extent_pct}% من قطر الصورة (لا يوجد مرجع قياس)`;
      }
      if (hasMoisture) { severity = raise(severity); basis += '، مع وجود رطوبة'; }
    } else if (cls === 'Material Loss') {
      severity = areaPct > 3 ? 'High' : 'Moderate';
      basis = `مساحة ${areaPct}% من الصورة`;
      if (hasMoisture) { severity = raise(severity); basis += '، مع وجود رطوبة'; }
    } else if (cls === 'Moisture Damage' || cls === 'Salt Efflorescence') {
      severity = areaPct > 10 ? 'High' : areaPct > 3 ? 'Moderate' : 'Low';
      basis = `مساحة ${areaPct}% من الصورة`;
      if (hasCracks || hasMaterialLoss) { severity = raise(severity); basis += '، مع تشققات أو فقد مادة'; }
    } else if (cls === 'Mud Erosion' || cls === 'Base Erosion' || cls === 'Surface Deterioration') {
      severity = areaPct > 8 ? 'High' : areaPct > 2 ? 'Moderate' : 'Low';
      basis = `مساحة ${areaPct}% من الصورة`;
    } else {
      severity = areaPct > 4 ? 'Moderate' : 'Low';
      basis = `مساحة ${areaPct}% من الصورة`;
    }

    // Low-confidence candidates are capped until a specialist confirms them
    if (d.confidence < UNCERTAIN_BELOW && ORDER.indexOf(severity) > ORDER.indexOf('Moderate')) {
      severity = 'Moderate';
      basis += '، وتم تحديد الخطورة بمستوى متوسط لانخفاض ثقة النموذج';
    }

    return {
      ...d,
      region_id: `D-${String(idx + 1).padStart(2, '0')}`,
      preliminary_severity: severity,
      preliminary_severity_ar: SEVERITY_AR[severity],
      severity_basis_ar: basis,
      crack_length_px,
      crack_extent_pct,
      estimated_crack_length_cm,
      measurement_basis: pxPerCm ? 'scale_reference' : 'relative_to_frame',
      analytical_zone: zone,
      compound_hazard_overlap: compound,
      review_status: 'pending'
    };
  });

  const highCritical = analyzed.filter(d => d.preliminary_severity === 'High' || d.preliminary_severity === 'Critical / Urgent Review Required').length;
  const uncertain = analyzed.filter(d => d.is_uncertain).length;
  const overall: Severity | 'None' = analyzed.length
    ? analyzed.reduce<Severity>((m, d) => (ORDER.indexOf(d.preliminary_severity) > ORDER.indexOf(m) ? d.preliminary_severity : m), 'Low')
    : 'None';

  return {
    analyzed_detections: analyzed,
    overall_severity: overall,
    overall_severity_ar: overall === 'None' ? 'لا يوجد تلف مرصود' : SEVERITY_AR[overall],
    scale: pxPerCm
      ? { available: true, pixels_per_cm: Math.round(pxPerCm * 100) / 100, basis_ar: `مرجع القياس: عرض الجدار الظاهر ${scale!.visible_width_m} م` }
      : { available: false, basis_ar: 'لا يوجد مرجع قياس، والأطوال نسبية إلى أبعاد الصورة' },
    aggregate_metrics: {
      total_affected_area_percentage: unionAreaPercentage(analyzed.map(d => d.bbox), W, H),
      high_critical_priorities: highCritical,
      uncertain_count: uncertain,
      uncertain_cases_requiring_specialist: analyzed.length > 0
    }
  };
}
