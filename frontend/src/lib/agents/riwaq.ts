/**
 * AGENT 4: رواق | RIWAQ
 * Damage Assessment & Restoration Knowledge Agent | وكيل القياس والمعرفة والترميم
 *
 * Merges damage quantification, severity rating, and scale-honest measurement (formerly MIZAN)
 * with authentic UNESCO At-Turaif and Saudi Heritage Commission conservation protocols.
 *
 * Measurements are honest about scale:
 *  - Without a scale reference, lengths are given in pixels and as a share of the frame (no fake cm).
 *  - With a reference (the real width in metres of the wall portion visible in the photo),
 *    lengths are converted to approximate centimetres.
 *
 * Conservation protocols:
 *  - Strictly enforce traditional breathable materials (tin wa tibn, slaked hydraulic lime Nourah).
 *  - Prohibit destructive modern cement (OPC) and impermeable resins.
 */

import { DetectionRegion, UNCERTAIN_BELOW, unionAreaPercentage } from './baseerah';
import { canonicalDamageClass, isDamageClass } from '../damageKey';
import knowledgeEntries from '../data/at_turaif_data.json';

// ---------------------------------------------------------------- Damage Assessment & Severity
export type Severity = 'Critical / Urgent Review Required' | 'High' | 'Moderate' | 'Low';

export const SEVERITY_AR: Record<Severity, string> = {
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

// Alias for full assessment result
export type AssessmentResult = MizanResult;
export type RiwaqAssessmentResult = MizanResult;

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


// ---------------------------------------------------------------- Conservation Knowledge & RAG
export interface ConservationGuidance {
  damage_class: string;
  damage_class_ar: string;
  ref_id: string;
  title: string;
  title_ar: string;
  damage_category: string;
  damage_category_ar: string;
  visual_symptom: string;
  visual_symptom_ar: string;
  treatment_rationale: string;
  treatment_rationale_ar: string;
  treatment_steps: string[];
  treatment_steps_ar: string[];
  materials_detailed?: any[];
  tools_detailed?: any[];
  strict_precautions: string;
  strict_precautions_ar: string;
  reference_source: string;
  reference_source_ar: string;
  method_confidence_level_ar: string;
}

const CLASS_ALIASES: Record<string, string> = {
  'cracks': 'Structural Through-Crack',
  'structural_crack': 'Structural Through-Crack',
  'structural crack': 'Structural Through-Crack',
  'hairline crack': 'Superficial Render Crack',
  'visible moisture indicator': 'Potential Moisture Indicator',
  'moisture': 'Potential Moisture Indicator',
  'erosion': 'Erosion & Material Loss',
  'loss of earthen material': 'Erosion & Material Loss',
  'sound heritage surface': 'Sound Heritage Surface',
  'moisture damage': 'Potential Moisture Indicator',
  'salt efflorescence': 'Salt Efflorescence',
  'mud erosion': 'Erosion & Material Loss',
  'base erosion': 'Erosion & Material Loss',
  'material loss': 'Erosion & Material Loss',
  'surface deterioration': 'Erosion & Material Loss',
  'plaster peeling': 'Surface Coating Deterioration'
};

export function findKnowledgeEntry(damageClass: string): any | undefined {
  const normalized = (damageClass || '').toLowerCase().trim();
  const target = (CLASS_ALIASES[normalized] || damageClass || '').toLowerCase();
  const entries = knowledgeEntries as any[];
  return entries.find(e => (e.damage_class || '').toLowerCase() === target)
    || entries.find(e => {
      const entryClass = (e.damage_class || '').toLowerCase();
      const entryAr = (e.damage_class_ar || '').toLowerCase();
      return entryClass.includes(normalized) || normalized.includes(entryClass) || entryAr.includes(normalized);
    });
}

export function retrieveConservationGuidance(damageClass: string): ConservationGuidance & Record<string, any> {
  const found = findKnowledgeEntry(damageClass);

  if (found) {
    return {
      damage_class: found.damage_class,
      damage_class_ar: found.damage_class_ar,
      ref_id: found.id || found.ref_id,
      title: found.title,
      title_ar: found.title_ar,
      damage_category: found.typology,
      damage_category_ar: found.typology_ar || found.typology,
      visual_symptom: found.visual_symptom,
      visual_symptom_ar: found.visual_symptom_ar,
      treatment_rationale: found.treatment_rationale,
      treatment_rationale_ar: found.treatment_rationale_ar,
      treatment_steps: found.treatment_steps || [],
      treatment_steps_ar: found.treatment_steps_ar || [],
      materials_detailed: found.materials_detailed || [],
      tools_detailed: found.tools_detailed || [],
      strict_precautions: found.strict_precautions,
      strict_precautions_ar: found.strict_precautions_ar,
      reference_source: found.reference_source,
      reference_source_ar: found.reference_source_ar || found.reference_source,
      method_confidence_level_ar: found.method_confidence_level_ar,
      ...found
    };
  }

  return {
    damage_class: damageClass,
    damage_class_ar: damageClass,
    ref_id: 'REF-GENERAL-EARTHEN',
    title: `General Conservation Guidance: ${damageClass}`,
    title_ar: `إرشادات الحفظ العامة: ${damageClass}`,
    damage_category: 'General Earthen Architecture Deterioration',
    damage_category_ar: 'تلفيات العمارة الطينية العامة',
    visual_symptom: 'Observed surface anomaly on heritage mudbrick fabric.',
    visual_symptom_ar: 'مظهر تدهور سطحي على النسيج الطيني التراثي.',
    treatment_rationale: 'Compatibility with original historic earthen fabric is mandatory.',
    treatment_rationale_ar: 'التوافق الفيزيائي والميكانيكي مع المادة الطينية الأصلية إلزامي.',
    treatment_steps: [
      'Document visual extent and inspect adjacent masonry.',
      'Apply traditional earthen-straw mortar test patch.'
    ],
    treatment_steps_ar: [
      'توثيق الامتداد البصري ومعاينة عناصر الجدار المجاورة.',
      'تطبيق عينة اختبارية بمونة الطين والتبن ومراقبة التوافق.'
    ],
    strict_precautions: 'Never introduce modern Portland cement or impermeable resins into historic adobe structures.',
    strict_precautions_ar: 'يُحظر تماماً استخدام الأسمنت البورتلاندي الحديث أو العوازل غير المنفذة على المباني الطينية التاريخية.',
    reference_source: 'UNESCO At-Turaif Conservation Manual & Saudi Heritage Commission earthen guidelines',
    reference_source_ar: 'دليل حفظ حي الطريف (اليونسكو) والضوابط الفنية لهيئة التراث',
    method_confidence_level_ar: 'تتطلب اعتماد مختص'
  };
}
