/**
 * AGENT 1: نَواة | NAWA — Main Coordinator | المنسق الرئيسي
 * NAJDIYAH Intelligence Network | منظومة نَجْدِيّة الذكية
 *
 * Runs the five-stage pipeline entirely in the browser. No request is sent to any server;
 * results are stored in the browser (IndexedDB). NAWA receives the request, routes it to each
 * specialist in order, passes every agent's output to the next one, tracks the state of each
 * stage and assembles the unified result. It does not do the specialists' work itself.
 *
 * 1. نَواة   (NAWA)      receive the request, open the stages
 * 2. رَصْد   (RASD)      intake completeness, quality gate (an unusable photo stops the pipeline),
 *                        person/face blurring before any analysis or storage
 * 3. بَصيرة  (BASEERAH)  trained Najdiyah YOLO model (onnxruntime-web) on the anonymised photo
 * 4. رِواق   (RIWAQ)     interpretation: measurement (with or without a scale reference), severity,
 *                        conservation guidance linked to each class/severity, and the consistency
 *                        check of all results (formerly the ITQAN stage)
 * 5. دَليل   (DALEEL)    geo-link, façade of the digital twin, comparison with the building's
 *                        previous inspection, time record and alerts to the specialist
 * NAWA then assembles the unified record and hands it to the specialist: no restoration decision
 * is approved without a person. Final results are returned only after stage 5 has run.
 */

import { FACADES } from './twin/damageTwin';
import { analyzeImageQuality, QualityAnalysisResult, anonymizeCanvas, PrivacyResult, checkIntakeCompleteness, IntakeCompleteness } from './agents/rasd';
import { detectHeritageDamages, BaseerahResult } from './agents/baseerah';
import { assessDamageAndRecommend, SeverityResult, ScaleReference, LinkedGuidance } from './agents/riwaq';
import { runQualityAssurance, QAResult } from './agents/itqan';
import { linkInspection, raiseAlert, DaleelResult } from './agents/daleel';
import { db, InspectionRecord, addAuditLog } from './storage/db';
import { PipelineStage, StageStatus, AgentKey, initialStages } from './pipelineStages';

const MAX_WORK_SIDE = 2048;

export type { StageStatus, AgentKey, PipelineStage } from './pipelineStages';
export { PIPELINE_STAGES, initialStages } from './pipelineStages';

export class RetakeRequiredError extends Error {
  quality: QualityAnalysisResult;
  stages: PipelineStage[];
  constructor(quality: QualityAnalysisResult, stages: PipelineStage[] = []) {
    super('رَصْد: الصورة غير صالحة للتحليل، يرجى إعادة التصوير. ' + (quality.detected_problems || []).join(' | '));
    this.name = 'RetakeRequiredError';
    this.quality = quality;
    this.stages = stages;
  }
}

export interface PipelineOptions {
  buildingId?: number;
  inspectorName?: string;
  notes?: string;
  gps?: { lat: number; lng: number } | null;
  scale?: ScaleReference | null;
  persist?: boolean;
  /** façade photographed (building.id * 10 + 1..4) — used to place damage on the 3D twin */
  facadeId?: number;
  /** how the photo reached RASD (field upload, NAJDIYAH VISION capture, drone image …) */
  source?: InspectionRecord['source'];
  /** Called with a copy of all five stages every time one changes state. */
  onStages?: (stages: PipelineStage[]) => void;
}

export interface FullInspectionResult {
  inspection_code: string;
  inspection_id: number;
  timestamp: string;
  building_id: number;
  inspector_name: string;
  intake: IntakeCompleteness;
  quality: QualityAnalysisResult;
  privacy: PrivacyResult;
  detection: BaseerahResult;
  severity: SeverityResult;
  recommendations: LinkedGuidance[];
  qa: QAResult;
  daleel: DaleelResult | null;
  stages: PipelineStage[];
  summary: {
    status: string;
    damage_level: string;
    damage_level_ar: string;
    affected_area_percentage: number;
    high_critical_defects: number;
    requires_specialist_action: boolean;
    mean_confidence: number | null;
    qa_status: QAResult['qa_status'];
    result_state: QAResult['result_state'];
  };
  persisted_record: InspectionRecord;
}

/** lets the browser paint the progress message before the next heavy step */
const nextFrame = () => new Promise<void>((r) => setTimeout(r, 0));

function newCode(): string {
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  return `INSP-${ymd}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
}

export async function runClientSidePipeline(
  img: HTMLImageElement,
  buildingIdOrOptions: number | PipelineOptions = 1,
  inspectorName: string = 'فاحص هيئة التراث الميداني',
  onProgress?: (agentName: string, message: string) => void
): Promise<FullInspectionResult> {
  const opts: PipelineOptions = typeof buildingIdOrOptions === 'number'
    ? { buildingId: buildingIdOrOptions, inspectorName }
    : { inspectorName, ...buildingIdOrOptions };
  const buildingId = opts.buildingId ?? 1;
  const inspector = opts.inspectorName || inspectorName;
  const code = newCode();
  const timestamp = new Date().toISOString();

  // ---- NAWA stage tracking
  const stages = initialStages();
  const setStage = (agent: AgentKey, status: StageStatus, message?: string) => {
    const st = stages.find(s => s.agent === agent)!;
    const now = new Date().toISOString();
    if (status === 'running') st.started_at = now; else st.finished_at = now;
    st.status = status;
    if (message !== undefined) st.message = message;
    if (message && status === 'running') onProgress?.(`${st.name_ar} | ${st.agent}`, message);
    opts.onStages?.(stages.map(s => ({ ...s })));
  };

  // 1) NAWA - receive the request and open the stages
  setStage('NAWA', 'running', 'استقبال طلب الفحص وتوزيع المهام على الوكلاء...');
  setStage('NAWA', 'completed', `رقم الفحص ${code}`);

  // 2) RASD - intake completeness, quality gate on the original photo, then privacy
  setStage('RASD', 'running', 'التحقق من بيانات الفحص وجودة الصورة...');
  await nextFrame();
  const intake = checkIntakeCompleteness({ hasImage: !!img, buildingId, gps: opts.gps });
  const fullCanvas = document.createElement('canvas');
  const quality = analyzeImageQuality(img, fullCanvas);
  if (!quality.suitable_for_inference) {
    setStage('RASD', 'stopped', 'الصورة غير صالحة للتحليل، يلزم إعادة التصوير');
    throw new RetakeRequiredError(quality, stages.map(s => ({ ...s })));
  }

  // Working copy (bounded size keeps memory and storage reasonable)
  const k = Math.min(1, MAX_WORK_SIDE / Math.max(fullCanvas.width, fullCanvas.height));
  const workCanvas = document.createElement('canvas');
  workCanvas.width = Math.round(fullCanvas.width * k);
  workCanvas.height = Math.round(fullCanvas.height * k);
  workCanvas.getContext('2d')!.drawImage(fullCanvas, 0, 0, workCanvas.width, workCanvas.height);

  setStage('RASD', 'running', 'كشف الأشخاص وطمس الوجوه قبل التحليل...');
  await nextFrame();
  const privacyCanvas = document.createElement('canvas');
  const privacy = await anonymizeCanvas(workCanvas, privacyCanvas);
  setStage('RASD', privacy.verification_passed ? 'completed' : 'needs_review',
    privacy.verification_passed
      ? `جودة ${quality.score}/100، تم طمس ${privacy.faces_detected_count} منطقة`
      : 'تعذر التحقق الآلي من الخصوصية، ويلزم تحقق بشري');

  // 3) BASEERAH - trained model on the anonymised image
  setStage('BASEERAH', 'running', 'تشغيل نموذج نجديّة المدرّب...');
  await nextFrame();
  let detection: BaseerahResult;
  try {
    detection = await detectHeritageDamages(privacyCanvas, msg => onProgress?.('بَصيرة | BASEERAH', msg));
  } catch (err) {
    setStage('BASEERAH', 'stopped', 'تعذر تشغيل نموذج كشف التلف');
    throw err;
  }
  setStage('BASEERAH', 'completed', `${detection.detections.length} موضع تلف مرشح`);

  // 4) RIWAQ - measurement, severity and linked conservation guidance
  setStage('RIWAQ', 'running', 'قياس الامتداد وتقدير الخطورة واسترجاع إرشادات الترميم...');
  await nextFrame();
  const { severity, recommendations } = assessDamageAndRecommend(
    detection.detections, privacyCanvas.width, privacyCanvas.height, opts.scale);
  // RIWAQ also checks the completeness and consistency of all results before they move on
  setStage('RIWAQ', 'running', 'التحقق من اكتمال النتائج واتساقها...');
  const qa = runQualityAssurance({
    quality, privacy, analyzed_detections: severity.analyzed_detections,
    recommendations, scale_available: severity.scale.available
  });
  const damage_level = severity.overall_severity === 'None' ? 'Low' : severity.overall_severity;
  const damage_level_ar = severity.overall_severity_ar;
  // Any detected damage (and therefore any restoration guidance) waits for the specialist
  const status = qa.requires_human_review || severity.analyzed_detections.length > 0 ? 'Specialist Review' : 'Reviewed';
  setStage('RIWAQ', qa.requires_human_review ? 'needs_review' : 'completed',
    `الخطورة: ${severity.overall_severity_ar}، ${recommendations.length} توصية` +
    (qa.issues.length ? ` — ${qa.issues.length} ملاحظة اتساق للمختص` : ' — بانتظار اعتماد المختص'));

  const persisted_record: InspectionRecord = {
    code,
    building_id: buildingId,
    inspector_name: inspector,
    created_at: timestamp,
    status,
    damage_level,
    damage_level_ar,
    affected_area_percentage: severity.aggregate_metrics.total_affected_area_percentage,
    image_data_url: privacy.anonymized_data_url,
    mask_data_url: detection.composite_mask_data_url,
    image_width: privacyCanvas.width,
    image_height: privacyCanvas.height,
    detections: severity.analyzed_detections,
    quality_metrics: quality.metrics,
    quality,
    privacy: { faces_detected_count: privacy.faces_detected_count, verification_passed: privacy.verification_passed, method_ar: privacy.method_ar },
    scale: severity.scale,
    engine: detection.engine,
    mean_confidence: detection.mean_confidence,
    recommendations,
    intake,
    qa,
    stages: stages.map(s => ({ ...s })),
    gps_lat: opts.gps?.lat,
    gps_lng: opts.gps?.lng,
    source: opts.source || 'upload',
    facade_id: opts.facadeId,
    facade_orientation: opts.facadeId ? FACADES.find((f) => f.index === opts.facadeId! % 10)?.orientation : undefined,
    notes: opts.notes || ''
  } as InspectionRecord;

  // 5) DALEEL - geo-link, digital-twin façade, comparison with the previous inspection, alerts
  setStage('DALEEL', 'running', 'الربط بالموقع والتوأم الرقمي ومقارنة الفحص السابق...');
  let daleel: DaleelResult | null = null;
  try {
    const bRec = await db.buildings.get(buildingId);
    daleel = await linkInspection(persisted_record, bRec ? { lat: bRec.lat, lng: bRec.lng } : null);
    persisted_record.daleel = daleel;
    const cmp = daleel.comparison;
    setStage('DALEEL', daleel.alerts.length ? 'needs_review' : 'completed',
      `${daleel.twin.note_ar}` +
      (cmp ? `؛ مقارنة بالفحص ${cmp.previous_code}: جديد ${cmp.counts.new}، ازداد ${cmp.counts.increased}، دون تغير ${cmp.counts.unchanged}` : '؛ أول فحص مسجل لهذا المبنى') +
      (daleel.alerts.length ? `؛ ${daleel.alerts.length} تنبيه للمختص` : ''));
  } catch (err) {
    console.warn('DALEEL linking failed:', err);
    setStage('DALEEL', 'needs_review', 'تعذر ربط الفحص بالسجل الزمني؛ يمكن المتابعة يدوياً');
  }
  persisted_record.stages = stages.map(s => ({ ...s }));

  if (opts.persist !== false) {
    try {
      const id = await db.inspections.add(persisted_record);
      persisted_record.id = Number(id);
      await addAuditLog('Inspection', persisted_record.id, 'CREATED', inspector,
        `نَواة | NAWA: تم إنشاء الفحص ${code} وتحليله في المتصفح عبر رَصْد ← بَصيرة ← رِواق ← دَليل؛ حالة الاتساق: ${qa.qa_status}؛ بانتظار اعتماد المختص`);
      for (const a of daleel?.alerts || []) {
        await raiseAlert({ building_id: buildingId, origin: 'inspection', level: a.level, title_ar: a.title_ar, title_en: a.title_en,
          detail_ar: a.detail_ar, ref: { type: 'inspection', id: persisted_record.id } });
      }
    } catch (err) {
      console.warn('Could not persist to IndexedDB:', err);
    }
  }

  return {
    inspection_code: code,
    inspection_id: persisted_record.id || 0,
    timestamp,
    building_id: buildingId,
    inspector_name: inspector,
    intake,
    quality,
    privacy,
    detection,
    severity,
    recommendations,
    qa,
    daleel,
    stages: stages.map(s => ({ ...s })),
    summary: {
      status,
      damage_level,
      damage_level_ar,
      affected_area_percentage: severity.aggregate_metrics.total_affected_area_percentage,
      high_critical_defects: severity.aggregate_metrics.high_critical_priorities,
      requires_specialist_action: severity.aggregate_metrics.uncertain_cases_requiring_specialist,
      mean_confidence: detection.mean_confidence,
      qa_status: qa.qa_status,
      result_state: qa.result_state
    },
    persisted_record
  };
}
