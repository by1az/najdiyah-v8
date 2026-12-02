/**
 * The five NAWA pipeline stages (light module: safe to import from any page without loading
 * the models). lib/pipeline.ts drives their state; components/PipelineStagesTracker shows it.
 */
export type StageStatus = 'pending' | 'running' | 'completed' | 'needs_review' | 'stopped';
/** 'ITQAN' only appears in stage lists stored before the DALEEL change (its checks are now in RIWAQ). */
export type AgentKey = 'NAWA' | 'RASD' | 'BASEERAH' | 'RIWAQ' | 'DALEEL' | 'ITQAN';

export interface PipelineStage {
  stage: number;
  agent: AgentKey;
  name_ar: string;
  role_ar: string;
  role_en: string;
  status: StageStatus;
  message?: string;
  started_at?: string;
  finished_at?: string;
}

export const PIPELINE_STAGES: Omit<PipelineStage, 'status'>[] = [
  { stage: 1, agent: 'NAWA', name_ar: 'نَواة', role_ar: 'استقبال الطلب وتنسيق الفحص', role_en: 'Receive and coordinate' },
  { stage: 2, agent: 'RASD', name_ar: 'رَصْد', role_ar: 'تجهيز الصورة وحماية الخصوصية', role_en: 'Field intake and privacy' },
  { stage: 3, agent: 'BASEERAH', name_ar: 'بَصيرة', role_ar: 'اكتشاف التلف وتحديد مواقعه', role_en: 'Damage detection' },
  { stage: 4, agent: 'RIWAQ', name_ar: 'رِواق', role_ar: 'التفسير والقياس وتوصيات الترميم والتحقق من الاتساق', role_en: 'Interpretation, restoration guidance, consistency' },
  { stage: 5, agent: 'DALEEL', name_ar: 'دَليل', role_ar: 'الربط بالموقع والتوأم الرقمي والسجل الزمني والتنبيهات', role_en: 'Geo & twin link, time record, alerts' }
];

export function initialStages(): PipelineStage[] {
  return PIPELINE_STAGES.map(s => ({ ...s, status: 'pending' as StageStatus }));
}
