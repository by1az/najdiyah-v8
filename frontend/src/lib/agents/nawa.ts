/**
 * AGENT 1: نواة | NAWA
 * Main Coordinator | المنسق الرئيسي للنظام
 *
 * Coordinates the multi-agent preservation workflow across the 5 specialized agents:
 * 1. نواة (NAWA): Main Coordinator
 * 2. رصد (RASD): Field Inspection & Privacy Agent
 * 3. بصيرة (BASEERAH): AI Damage Detection Agent
 * 4. رواق (RIWAQ): Damage Assessment & Restoration Knowledge Agent
 * 5. إتقان (ITQAN): Quality Assurance & Expert Review Agent
 */

export interface PipelineStageStatus {
  stageNumber: number;
  agentNameAr: string;
  agentNameEn: string;
  roleAr: string;
  roleEn: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed' | 'requires_review';
  messageAr: string;
  messageEn: string;
  timestamp?: string;
  dataSummary?: Record<string, any>;
}

export interface WorkflowPlan {
  inspectionCode: string;
  buildingId: number;
  totalStages: number;
  stages: PipelineStageStatus[];
  isComplete: boolean;
  hasErrors: boolean;
  requiresSpecialistReview: boolean;
}

export function initializeWorkflow(inspectionCode: string, buildingId: number): WorkflowPlan {
  return {
    inspectionCode,
    buildingId,
    totalStages: 5,
    isComplete: false,
    hasErrors: false,
    requiresSpecialistReview: false,
    stages: [
      {
        stageNumber: 1,
        agentNameAr: 'نواة',
        agentNameEn: 'NAWA',
        roleAr: 'التنسيق الرئيسي',
        roleEn: 'Main Coordinator',
        status: 'completed',
        messageAr: 'تم استقبال الطلب وتجهيز مسار الفحص والتحقق من المدخلات',
        messageEn: 'Request received, workflow path verified, and stages initiated',
        timestamp: new Date().toISOString()
      },
      {
        stageNumber: 2,
        agentNameAr: 'رصد',
        agentNameEn: 'RASD',
        roleAr: 'الفحص الميداني والخصوصية',
        roleEn: 'Field Inspection & Privacy',
        status: 'pending',
        messageAr: 'بانتظار استقبال الصورة وفحص الجودة وحماية الخصوصية',
        messageEn: 'Awaiting image intake, quality gate, and privacy de-identification'
      },
      {
        stageNumber: 3,
        agentNameAr: 'بصيرة',
        agentNameEn: 'BASEERAH',
        roleAr: 'اكتشاف التلف',
        roleEn: 'AI Damage Detection',
        status: 'pending',
        messageAr: 'بانتظار تحليل الرؤية الحاسوبية واكتشاف أنواع التلف',
        messageEn: 'Awaiting computer vision damage detection and segmentation'
      },
      {
        stageNumber: 4,
        agentNameAr: 'رواق',
        agentNameEn: 'RIWAQ',
        roleAr: 'القياس والمعرفة والترميم',
        roleEn: 'Damage Assessment & Restoration Knowledge',
        status: 'pending',
        messageAr: 'بانتظار قياس المساحة والشدة واسترجاع بروتوكولات الترميم',
        messageEn: 'Awaiting damage measurement, severity rating, and conservation RAG'
      },
      {
        stageNumber: 5,
        agentNameAr: 'إتقان',
        agentNameEn: 'ITQAN',
        roleAr: 'المراجعة وضمان الجودة',
        roleEn: 'Quality Assurance & Review',
        status: 'pending',
        messageAr: 'بانتظار التحقق من البيانات وتجهيز التقرير وإحالته للمختص',
        messageEn: 'Awaiting QA verification, mapping, and routing to specialist review'
      }
    ]
  };
}
