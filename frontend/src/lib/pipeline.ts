/**
 * NAJDIYAH Intelligence Network | منظومة نَجْدِيّة الذكية
 * Client-side orchestrator (نَواة | CORE): runs the six agents entirely in the browser.
 * No request is sent to any server; results are stored in the browser (IndexedDB).
 *
 * 1. رَصْد (RASD)       quality gate: an unusable photo stops the pipeline and asks for a retake
 * 2. سِتْر (SITR)       person detection + head blurring before any analysis or storage
 * 3. بَصيرة (BASEERAH)  trained Najdiyah YOLO model (onnxruntime-web)
 * 4. مِيزان (MIZAN)     measurement (with or without a scale reference), zoning, severity
 * 5. رِواق (RIWAQ)      conservation guidance with references
 * 6. إتْقان (ITQAN)     record awaiting specialist review, map layer, PDF report
 */

import { analyzeImageQuality, QualityAnalysisResult } from './agents/rasd';
import { anonymizeCanvas, PrivacyResult } from './agents/sitr';
import { detectHeritageDamages, BaseerahResult } from './agents/baseerah';
import { analyzeSeverityAndZoning, MizanResult, ScaleReference } from './agents/mizan';
import { retrieveConservationGuidance, ConservationGuidance } from './agents/riwaq';
import { db, InspectionRecord, addAuditLog } from './storage/db';

const MAX_WORK_SIDE = 2048;

export class RetakeRequiredError extends Error {
  quality: QualityAnalysisResult;
  constructor(quality: QualityAnalysisResult) {
    super('رَصْد: الصورة غير صالحة للتحليل، يرجى إعادة التصوير. ' + (quality.detected_problems || []).join(' | '));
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
  quality: QualityAnalysisResult;
  privacy: PrivacyResult;
  detection: BaseerahResult;
  severity: MizanResult;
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

  // 1) RASD - quality gate on the original photo
  onProgress?.('رَصْد | RASD', 'فحص جودة الصورة والحدة والتعريض الضوئي...');
  await nextFrame();
  const fullCanvas = document.createElement('canvas');
  const quality = analyzeImageQuality(img, fullCanvas);
  if (!quality.suitable_for_inference) throw new RetakeRequiredError(quality);

  // Working copy (bounded size keeps memory and storage reasonable)
  const k = Math.min(1, MAX_WORK_SIDE / Math.max(fullCanvas.width, fullCanvas.height));
  const workCanvas = document.createElement('canvas');
  workCanvas.width = Math.round(fullCanvas.width * k);
  workCanvas.height = Math.round(fullCanvas.height * k);
  workCanvas.getContext('2d')!.drawImage(fullCanvas, 0, 0, workCanvas.width, workCanvas.height);

  // 2) SITR - privacy before analysis
  onProgress?.('سِتْر | SITR', 'كشف الأشخاص وطمس الوجوه قبل التحليل...');
  await nextFrame();
  const privacyCanvas = document.createElement('canvas');
  const privacy = await anonymizeCanvas(workCanvas, privacyCanvas);

  // 3) BASEERAH - trained model on the anonymised image
  onProgress?.('بَصيرة | BASEERAH', 'تشغيل نموذج نجديّة المدرّب...');
  await nextFrame();
  const detection = await detectHeritageDamages(privacyCanvas, msg => onProgress?.('بَصيرة | BASEERAH', msg));

  // 4) MIZAN - measurement and severity
  onProgress?.('مِيزان | MIZAN', 'قياس الامتداد وتحديد الخطورة الأولية...');
  await nextFrame();
  const severity = analyzeSeverityAndZoning(detection.detections, privacyCanvas.width, privacyCanvas.height, opts.scale);

  // 5) RIWAQ - conservation guidance
  onProgress?.('رِواق | RIWAQ', 'استرجاع إرشادات الترميم الموثقة...');
  await nextFrame();
  const uniqueClasses = Array.from(new Set(detection.detections.map(d => d.damage_class)));
  const recommendations: ConservationGuidance[] = uniqueClasses.length > 0
    ? uniqueClasses.map(cls => retrieveConservationGuidance(cls))
    : [retrieveConservationGuidance('Sound Heritage Surface')];

  // 6) ITQAN - record awaiting specialist review
  onProgress?.('إتْقان | ITQAN', 'حفظ السجل وإحالته لمراجعة المختص...');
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
      await addAuditLog('Inspection', persisted_record.id, 'CREATED', inspector, `تم إنشاء الفحص ${code} وتحليله في المتصفح`);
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
