/**
 * NAJDIYAH Intelligence Network | منظومة نَجْدِيّة الذكية
 * Client-side preservation pipeline coordinated across the 5 specialized agents:
 *
 * 1. نواة (NAWA): Main Coordinator — coordinates request, verifies inputs, and tracks stage progress.
 * 2. رصد (RASD): Field Inspection & Privacy Agent — photo quality gate and facial privacy anonymization.
 * 3. بصيرة (BASEERAH): AI Damage Detection Agent — trained Najdiyah YOLO model (onnxruntime-web).
 * 4. رواق (RIWAQ): Damage Assessment & Restoration Knowledge Agent — severity rating, scale measurement, zoning, and conservation RAG.
 * 5. إتقان (ITQAN): Quality Assurance & Expert Review Agent — specialist verification, audit logging, and unified PDF report.
 */

import { analyzeImageQuality, anonymizeCanvas, QualityAnalysisResult, PrivacyResult } from './agents/rasd';
import { detectHeritageDamages, BaseerahResult } from './agents/baseerah';
import { analyzeSeverityAndZoning, retrieveConservationGuidance, AssessmentResult, ScaleReference, ConservationGuidance } from './agents/riwaq';
import { initializeWorkflow, WorkflowPlan } from './agents/nawa';
import { db, InspectionRecord, addAuditLog } from './storage/db';

const MAX_WORK_SIDE = 2048;

export class RetakeRequiredError extends Error {
  quality: QualityAnalysisResult;
  constructor(quality: QualityAnalysisResult) {
    super('رصد: الصورة غير صالحة للتحليل، يرجى إعادة التصوير. ' + (quality.detected_problems || []).join(' | '));
    this.name = 'RetakeRequiredError';
    this.quality = quality;
  }
}

export interface PipelineOptions {
  buildingId?: number;
  inspectorName?: string;
  notes?: string;
  gps?: { lat: number; lng: number } | null;
  scale?: ScaleReference | null;
  persist?: boolean;
}

export interface FullInspectionResult {
  inspection_code: string;
  inspection_id: number;
  timestamp: string;
  building_id: number;
  inspector_name: string;
  workflow: WorkflowPlan;
  quality: QualityAnalysisResult;
  privacy: PrivacyResult;
  detection: BaseerahResult;
  severity: AssessmentResult;
  recommendations: ConservationGuidance[];
  summary: {
    status: string;
    damage_level: string;
    damage_level_ar: string;
    affected_area_percentage: number;
    high_critical_defects: number;
    requires_specialist_action: boolean;
    mean_confidence: number | null;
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

  // ---------------------------------------------------------------- STAGE 1: نواة | NAWA
  onProgress?.('نواة | NAWA', 'بدء تنسيق مسار الفحص والتحقق من صحة المدخلات...');
  await nextFrame();
  const workflow = initializeWorkflow(code, buildingId);

  // ---------------------------------------------------------------- STAGE 2: رصد | RASD
  onProgress?.('رصد | RASD', 'فحص جودة الصورة والحدة ومستوى الإضاءة...');
  await nextFrame();
  const fullCanvas = document.createElement('canvas');
  const quality = analyzeImageQuality(img, fullCanvas);
  if (!quality.suitable_for_inference) throw new RetakeRequiredError(quality);

  // Working copy
  const k = Math.min(1, MAX_WORK_SIDE / Math.max(fullCanvas.width, fullCanvas.height));
  const workCanvas = document.createElement('canvas');
  workCanvas.width = Math.round(fullCanvas.width * k);
  workCanvas.height = Math.round(fullCanvas.height * k);
  workCanvas.getContext('2d')!.drawImage(fullCanvas, 0, 0, workCanvas.width, workCanvas.height);

  // Privacy Protection (face de-identification before analysis)
  onProgress?.('رصد | RASD', 'تطبيق حماية الخصوصية وطمس الوجوه مع الحفاظ على النسيج الطيني...');
  await nextFrame();
  const privacyCanvas = document.createElement('canvas');
  const privacy = await anonymizeCanvas(workCanvas, privacyCanvas);

  // ---------------------------------------------------------------- STAGE 3: بصيرة | BASEERAH
  onProgress?.('بصيرة | BASEERAH', 'تشغيل نموذج الذكاء الاصطناعي لاكتشاف الشروخ والتلف الطيني...');
  await nextFrame();
  const detection = await detectHeritageDamages(privacyCanvas, msg => onProgress?.('بصيرة | BASEERAH', msg));

  // ---------------------------------------------------------------- STAGE 4: رواق | RIWAQ
  onProgress?.('رواق | RIWAQ', 'قياس امتداد التلف وتقدير الشدة واسترجاع أدلة الترميم المعتمدة...');
  await nextFrame();
  const severity = analyzeSeverityAndZoning(detection.detections, privacyCanvas.width, privacyCanvas.height, opts.scale);

  const uniqueClasses = Array.from(new Set(detection.detections.map(d => d.damage_class)));
  const recommendations: ConservationGuidance[] = uniqueClasses.length > 0
    ? uniqueClasses.map(cls => retrieveConservationGuidance(cls))
    : [retrieveConservationGuidance('Sound Heritage Surface')];

  // ---------------------------------------------------------------- STAGE 5: إتقان | ITQAN
  onProgress?.('إتقان | ITQAN', 'التحقق من اكتمال البيانات وحفظ السجل وإحالته لمراجعة المختص...');
  await nextFrame();
  const damage_level = severity.overall_severity === 'None' ? 'Low' : severity.overall_severity;
  const damage_level_ar = severity.overall_severity_ar;
  const status = detection.detections.length ? 'Specialist Review' : 'Reviewed';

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
    gps_lat: opts.gps?.lat,
    gps_lng: opts.gps?.lng,
    notes: opts.notes || ''
  } as InspectionRecord;

  if (opts.persist !== false) {
    try {
      const id = await db.inspections.add(persisted_record);
      persisted_record.id = Number(id);
      await addAuditLog('Inspection', persisted_record.id, 'CREATED', inspector, `تم إنشاء الفحص ${code} وتنسيقه عبر الوكلاء الخمسة`);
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
    workflow,
    quality,
    privacy,
    detection,
    severity,
    recommendations,
    summary: {
      status,
      damage_level,
      damage_level_ar,
      affected_area_percentage: severity.aggregate_metrics.total_affected_area_percentage,
      high_critical_defects: severity.aggregate_metrics.high_critical_priorities,
      requires_specialist_action: severity.aggregate_metrics.uncertain_cases_requiring_specialist,
      mean_confidence: detection.mean_confidence
    },
    persisted_record
  };
}
