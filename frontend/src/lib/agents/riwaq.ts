/**
 * AGENT 4: رِواق | RIWAQ
 * Damage Assessment & Restoration Knowledge Agent | وكيل القياس والمعرفة والترميم
 *
 * Stage 4 of the NAWA pipeline. Receives BASEERAH's detections and turns them into a measured,
 * graded assessment linked to conservation guidance that specialists can review.
 *
 * Measurement and severity (formerly the separate MIZAN agent):
 *  - Without a scale reference, lengths are given in pixels and as a share of the frame
 *    (no centimetres are invented).
 *  - With a reference (the real width in metres of the wall portion visible in the photo),
 *    lengths are converted to centimetres and labelled as approximate.
 *  - Crack length is approximated from the detection box diagonal (the crack runs inside it).
 *  - Severity uses the visible extent, compound hazards and the model confidence: a low-confidence
 *    candidate can never be rated above "Moderate" until a specialist confirms it.
 *
 * Conservation knowledge:
 *  - Guidance per damage class from the At-Turaif knowledge base (UNESCO / Saudi Heritage
 *    Commission references), with traditional breathable materials. Portland cement and
 *    impermeable sealers / epoxy are never recommended.
 *  - Each recommendation is linked to the damage class it answers and the severity of its regions.
 *
 * The damage locations are drawn on the unified 2D map and the digital twin with the fixed
 * colour legend in lib/damageColors.ts.
 */

import { DetectionRegion, UNCERTAIN_BELOW, unionAreaPercentage } from './baseerah';
import { canonicalDamageClass, isDamageClass } from '../damageKey';
import knowledgeEntries from '../data/at_turaif_data.json';

// ------------------------------------------------------------------ measurement & severity (formerly MIZAN)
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

export interface SeverityResult {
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
): SeverityResult {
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


// ------------------------------------------------------------------ conservation knowledge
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

/** Model / pipeline class names that differ from the knowledge-base entry names. */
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

/** Finds the knowledge-base entry for a damage class (exact, alias, then partial match). */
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
      damage_class_ar: found.damage_class_ar || found.damage_class,
      ref_id: found.id || found.ref_id || 'REF-UNESCO-01',
      title: found.title || '',
      title_ar: found.title_ar || '',
      damage_category: found.typology || found.damage_category || '',
      damage_category_ar: found.typology || found.damage_category_ar || '',
      visual_symptom: found.visual_symptom || '',
      visual_symptom_ar: found.visual_symptom_ar || '',
      treatment_rationale: found.treatment_rationale || found.recommended_approach || '',
      treatment_rationale_ar: found.treatment_rationale_ar || found.recommended_approach_ar || '',
      treatment_steps: found.treatment_steps || [],
      treatment_steps_ar: found.treatment_steps_ar || [],
      materials_detailed: found.materials_detailed || [],
      tools_detailed: found.tools_detailed || [],
      strict_precautions: found.strict_precautions || 'Never use Portland cement on historic earthen fabric.',
      strict_precautions_ar: found.strict_precautions_ar || 'يحظر تماماً استخدام الأسمنت البورتلاندي أو العوازل غير المنفذة على النسيج التراثي الطيني.',
      reference_source: found.reference_source || 'UNESCO & Saudi Heritage Commission',
      reference_source_ar: found.reference_source_ar || 'منظمة اليونسكو وهيئة التراث السعودية',
      method_confidence_level_ar: found.method_confidence_level_ar || 'طريقة موثقة ومعتمدة',
      // fields used by the AI lab and reports
      title_en: found.title || '',
      recommended_approach_ar: found.recommended_approach_ar || '',
      recommended_approach_en: found.recommended_approach || '',
      materials_required_ar: found.materials_required_ar || [],
      materials_required_en: found.materials_required || [],
      tools_required_ar: found.tools_required_ar || [],
      tools_required_en: found.tools_required || [],
      precautions_ar: found.precautions_ar || found.strict_precautions_ar || '',
      precautions_en: found.precautions || found.strict_precautions || '',
      reference_section: found.reference_section_ar || found.reference_section || ''
    };
  }

  // Fallback safe guidance
  return {
    damage_class: damageClass,
    damage_class_ar: damageClass,
    ref_id: 'REF-GEN-01',
    title: `Conservation protocol for ${damageClass}`,
    title_ar: `بروتوكول حفظ ومعالجة: ${damageClass}`,
    damage_category: 'Earthen Architecture',
    damage_category_ar: 'عمارة طينية نجدية',
    visual_symptom: 'Observed surface defect',
    visual_symptom_ar: 'مظهر تدهور سطحي مرصود في الواجهة التراثية',
    treatment_rationale: 'Execute non-destructive diagnostic tests prior to physical intervention.',
    treatment_rationale_ar: 'إجراء الفحوصات التشخيصية غير التدميرية وتأكيد رطوبة النسيج قبل أي معالجة.',
    treatment_steps: ['تنظيف الموقع برفق', 'معاينة مهندس الترميم المختص', 'تطبيق مونة الطين والتبن التراثية'],
    treatment_steps_ar: ['تنظيف الموقع برفق', 'معاينة مهندس الترميم المختص', 'تطبيق مونة الطين والتبن التراثية'],
    strict_precautions: 'Strict prohibition of Portland cement, acrylic coatings, and impermeable sealers.',
    strict_precautions_ar: 'حظر قطعي لاستخدام الأسمنت البورتلاندي أو الدهانات البلاستيكية أو العوازل الكتيمة.',
    reference_source: 'Saudi Heritage Commission Vernacular Earthen Guidelines',
    reference_source_ar: 'دليل هيئة التراث لترميم المباني الطينية التراثية',
    method_confidence_level_ar: 'تتطلب اعتماد مختص'
  };
}

export function getAllConservationEntries(): ConservationGuidance[] {
  return (knowledgeEntries as any[]).map(e => retrieveConservationGuidance(e.damage_class));
}


// ------------------------------------------------------------------ stage-4 assessment
export interface LinkedGuidance extends ConservationGuidance {
  detected_damage_class: string;       // class as named by BASEERAH
  linked_region_ids: string[];
  linked_severities: Severity[];
  selection_reason_ar: string;
}

export interface RiwaqAssessment {
  severity: SeverityResult;
  recommendations: LinkedGuidance[];
}

/** Severity for every detection, then guidance linked to each damage class and its severity. */
export function assessDamageAndRecommend(
  detections: DetectionRegion[],
  frameWidth: number,
  frameHeight: number,
  scale?: ScaleReference | null
): RiwaqAssessment {
  const severity = analyzeSeverityAndZoning(detections, frameWidth, frameHeight, scale);
  const byClass = new Map<string, AnalyzedDetection[]>();
  for (const d of severity.analyzed_detections) {
    const list = byClass.get(d.damage_class) || [];
    list.push(d);
    byClass.set(d.damage_class, list);
  }
  const recommendations: LinkedGuidance[] = byClass.size
    ? Array.from(byClass.entries()).map(([cls, regions]) => {
        const g = retrieveConservationGuidance(cls);
        const sevs = Array.from(new Set(regions.map(r => r.preliminary_severity)));
        return {
          ...g,
          detected_damage_class: cls,
          linked_region_ids: regions.map(r => r.region_id),
          linked_severities: sevs,
          selection_reason_ar: `اختيرت هذه المعالجة لأنها البروتوكول الموثق لنوع التلف «${g.damage_class_ar}» `
            + `في ${regions.length} منطقة بخطورة ${sevs.map(s => SEVERITY_AR[s]).join(' / ')}، `
            + `وتعتمد مواد تقليدية منفذة للرطوبة متوافقة مع الطين`
        };
      })
    : [{
        ...retrieveConservationGuidance('Sound Heritage Surface'),
        detected_damage_class: 'Sound Heritage Surface',
        linked_region_ids: [],
        linked_severities: [],
        selection_reason_ar: 'لم يُرصد تلف، فتُعرض إرشادات الصيانة الوقائية للجدار الطيني'
      }];
  return { severity, recommendations };
}
