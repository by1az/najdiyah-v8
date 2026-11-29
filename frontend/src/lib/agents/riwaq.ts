/**
 * AGENT 5: رِواق | RIWAQ
 * Conservation Knowledge Agent
 * RAG Knowledge Base indexing verified UNESCO At-Turaif and Saudi Heritage Commission manuals.
 * Strictly enforces traditional breathable materials and prohibits modern Portland cement.
 */

import knowledgeEntries from '../data/at_turaif_data.json';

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
