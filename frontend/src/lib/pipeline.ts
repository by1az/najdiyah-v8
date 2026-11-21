/**
 * NAJDIYAH Intelligence Network | منظومة نَجْدِيّة الذكية
 * Client-Side Master Orchestrator (نَواة | CORE)
 * Executes the sequential 6-agent AI inspection pipeline entirely inside the browser:
 * 1. رَصْد (RASD)      -> Quality Gate & Exposure Checks
 * 2. سِتْر (SITR)      -> Privacy Protection & De-identification
 * 3. بَصيرة (BASEERAH)  -> YOLOv8 & Heritage Morphological Damage Detection
 * 4. مِيزان (MIZAN)    -> Spatial Severity & Architectural Zoning
 * 5. رِواق (RIWAQ)     -> Traceable UNESCO Conservation Knowledge Retrieval
 * 6. إتْقان (ITQAN)    -> Specialist Review Formatting, GeoJSON & Institutional PDF
 */

import { analyzeImageQuality, QualityAnalysisResult } from './agents/rasd';
import { anonymizeCanvas, PrivacyResult } from './agents/sitr';
import { detectHeritageDamages, BaseerahResult } from './agents/baseerah';
import { analyzeSeverityAndZoning, MizanResult } from './agents/mizan';
import { retrieveConservationGuidance, ConservationGuidance } from './agents/riwaq';
import { db, InspectionRecord } from './storage/db';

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
  };
  persisted_record: InspectionRecord;
}

export async function runClientSidePipeline(
  img: HTMLImageElement,
  buildingId: number = 1,
  inspectorName: string = 'فاحص هيئة التراث الميداني',
  onProgress?: (agentName: string, message: string) => void
): Promise<FullInspectionResult> {
  const code = `INSP-TUR-${Date.now().toString().slice(-4)}`;
  const timestamp = new Date().toISOString();

  // Create working canvases
  const workCanvas = document.createElement('canvas');
  const privacyCanvas = document.createElement('canvas');

  // STEP 1: Agent 1 (RASD) - Quality Gate
  if (onProgress) onProgress('رَصْد | RASD', 'فحص جودة الصورة والحدة والتعريض الضوئي...');
  const quality = analyzeImageQuality(img, workCanvas);

  // STEP 2: Agent 2 (SITR) - Privacy Protection
  if (onProgress) onProgress('سِتْر | SITR', 'حماية الخصوصية ومطابقة نظام PDPL...');
  const privacy = anonymizeCanvas(workCanvas, privacyCanvas);

  // STEP 3: Agent 3 (BASEERAH) - Damage Detection
  if (onProgress) onProgress('بَصيرة | BASEERAH', 'تشغيل الذكاء الاصطناعي واستخراج أنماط التلف...');
  const detection = await detectHeritageDamages(privacyCanvas, msg => {
    if (onProgress) onProgress('بَصيرة | BASEERAH', msg);
  });

  // STEP 4: Agent 4 (MIZAN) - Severity & Zoning
  if (onProgress) onProgress('مِيزان | MIZAN', 'حساب نسب التلف والتحليل المعماري ثلاثي النطاقات...');
  const severity = analyzeSeverityAndZoning(detection.detections, workCanvas.height);

  // STEP 5: Agent 5 (RIWAQ) - Knowledge Retrieval
  if (onProgress) onProgress('رِواق | RIWAQ', 'استرجاع بروتوكولات اليونسكو وهيئة التراث وحظر الأسمنت...');
  const uniqueClasses = Array.from(new Set(detection.detections.map(d => d.damage_class)));
  const recommendations: ConservationGuidance[] = uniqueClasses.length > 0
    ? uniqueClasses.map(cls => retrieveConservationGuidance(cls))
    : [retrieveConservationGuidance('Sound Heritage Surface')];

  // STEP 6: Agent 6 (ITQAN) - Summary & Persistence
  if (onProgress) onProgress('إتْقان | ITQAN', 'حفظ سجل الفحص وإعداد التقرير التراثي المعتمد...');

  let damage_level = 'Low';
  let damage_level_ar = 'منخفض';
  if (severity.aggregate_metrics.high_critical_priorities > 0) {
    damage_level = 'Critical / Urgent Review Required';
    damage_level_ar = 'حرج / يتطلب تدخلاً عاجلاً';
  } else if (severity.aggregate_metrics.total_affected_area_percentage > 5.0) {
    damage_level = 'Moderate';
    damage_level_ar = 'متوسط';
  }

  const persisted_record: InspectionRecord = {
    id: 0, // auto-increment
    code,
    building_id: buildingId,
    inspector_name: inspectorName,
    created_at: timestamp,
    status: 'Reviewed',
    damage_level,
    damage_level_ar,
    affected_area_percentage: severity.aggregate_metrics.total_affected_area_percentage,
    image_data_url: privacy.anonymized_data_url,
    mask_data_url: detection.composite_mask_data_url,
    detections: severity.analyzed_detections,
    quality_metrics: quality.metrics,
    recommendations,
    notes: `تم الفحص الميداني بواسطة منظومة نَجْدِيّة الذكية - تصنيف الحالة: ${damage_level_ar}`
  };

  try {
    const id = await db.inspections.add(persisted_record);
    persisted_record.id = Number(id);
  } catch (err) {
    console.warn('Could not persist to IndexedDB:', err);
  }

  return {
    inspection_code: code,
    inspection_id: persisted_record.id || 1,
    timestamp,
    building_id: buildingId,
    inspector_name: inspectorName,
    quality,
    privacy,
    detection,
    severity,
    recommendations,
    summary: {
      status: 'Success',
      damage_level,
      damage_level_ar,
      affected_area_percentage: severity.aggregate_metrics.total_affected_area_percentage,
      high_critical_defects: severity.aggregate_metrics.high_critical_priorities,
      requires_specialist_action: severity.aggregate_metrics.uncertain_cases_requiring_specialist
    },
    persisted_record
  };
}
