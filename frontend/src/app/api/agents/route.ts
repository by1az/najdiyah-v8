import { NextRequest, NextResponse } from 'next/server';

const SIX_AGENTS_TOPOLOGY = {
  network_name: "NAJDIYAH Intelligence Network | منظومة نَجْدِيّة الذكية",
  orchestrator: {
    full_identity: "نَواة | NAJDIYAH CORE",
    arabic_name: "نَواة",
    english_name: "NAJDIYAH CORE",
    technical_role: "Master Orchestrator",
    arabic_role: "المنسق الرئيسي للوكلاء",
    execution_status: "Operational",
    total_pipelines_executed: 18,
    last_pipeline_run: new Date().toISOString(),
    pending_specialist_reviews: 3
  },
  agents_count: 6,
  agents: [
    {
      id: 1,
      full_identity: "رَصْد | RASD",
      arabic_name: "رَصْد",
      english_name: "RASD",
      technical_role: "Field Intelligence & Image Quality Agent",
      arabic_role: "وكيل الرصد الميداني وجودة الصور",
      description: "Registers field inspections with GPS and offline sync, then gates every photo on sharpness, exposure, contrast and resolution before AI analysis.",
      icon_name: "Camera",
      execution_status: "Operational",
      capabilities: [
        {
          key: "intake",
          name_en: "Field Intake",
          name_ar: "الاستقبال الميداني",
          description: "Coordinates mobile field inspections, photographic capture, GPS coordinate logging, and offline synchronization."
        },
        {
          key: "quality",
          name_en: "Image Quality Gate",
          name_ar: "بوابة جودة الصور",
          description: "Evaluates image sharpness, illumination, exposure extremes, and geometric clarity before AI inference."
        }
      ]
    },
    {
      id: 2,
      full_identity: "سِتْر | SITR",
      arabic_name: "سِتْر",
      english_name: "SITR",
      technical_role: "Privacy Protection Agent",
      arabic_role: "وكيل حماية الخصوصية",
      description: "Protects individual privacy via multi-angle deep face detection and verified selective anonymization before analysis.",
      icon_name: "ShieldCheck",
      execution_status: "Operational"
    },
    {
      id: 3,
      full_identity: "بَصيرة | BASEERAH",
      arabic_name: "بَصيرة",
      english_name: "BASEERAH",
      technical_role: "Damage Detection Agent",
      arabic_role: "وكيل اكتشاف التلف",
      description: "Performs multi-scale feature segmentation of cracks, moisture, erosion, material loss, and delamination, distinguishing natural joints and shadows.",
      icon_name: "ScanEye",
      execution_status: "Operational"
    },
    {
      id: 4,
      full_identity: "مِيزان | MIZAN",
      arabic_name: "مِيزان",
      english_name: "MIZAN",
      technical_role: "Damage Analysis & Temporal Monitoring Agent",
      arabic_role: "وكيل تحليل التلف ورصد التغير الزمني",
      description: "Measures damage extent, crack length, zone and preliminary severity, and compares each facade with its previous inspection to track deterioration over time.",
      icon_name: "Scale",
      execution_status: "Operational",
      capabilities: [
        {
          key: "severity",
          name_en: "Damage Severity Analysis",
          name_ar: "تحليل التلف وتقدير الشدة",
          description: "Evaluates spatial geometry, metric scale, multi-hazard overlap, and preliminary severity priority."
        },
        {
          key: "temporal",
          name_en: "Temporal Change Monitoring",
          name_ar: "رصد التغير الزمني",
          description: "Aligns multi-temporal facade photographs via keypoint homography and calculates deterioration evolution rate."
        }
      ]
    },
    {
      id: 5,
      full_identity: "رِواق | RIWAQ",
      arabic_name: "رِواق",
      english_name: "RIWAQ",
      technical_role: "Conservation Knowledge Agent",
      arabic_role: "وكيل المعرفة والترميم",
      description: "Retrieves traceable UNESCO and Saudi Heritage Commission conservation protocols with required materials and precautions in Arabic and English.",
      icon_name: "BookOpen",
      execution_status: "Operational"
    },
    {
      id: 6,
      full_identity: "إتْقان | ITQAN",
      arabic_name: "إتْقان",
      english_name: "ITQAN",
      technical_role: "Specialist Review, Mapping & Reporting Agent",
      arabic_role: "وكيل مراجعة المختص والخرائط والتقرير الموحد",
      description: "Routes every result to specialist verification and audit, publishes approved findings as GeoJSON heritage maps and facade schematics, and issues the unified conservation report.",
      icon_name: "CheckSquare",
      execution_status: "Requires specialist review",
      capabilities: [
        {
          key: "review",
          name_en: "Specialist Review",
          name_ar: "مراجعة المختص",
          description: "Facilitates specialist verification, classification overrides, recommendation approval, and audit trails."
        },
        {
          key: "mapping",
          name_en: "Heritage Mapping (GeoJSON)",
          name_ar: "الخرائط التراثية",
          description: "Transforms architectural deterioration detections into standard GeoJSON layers and 2D facade elevation maps."
        },
        {
          key: "report",
          name_en: "Unified Conservation Report (PDF)",
          name_ar: "التقرير الموحد",
          description: "Compiles quality, privacy, detections, severity and approved conservation protocols into one PDF report."
        }
      ]
    }
  ]
};

export async function GET(req: NextRequest) {
  const backendUrl = process.env.BACKEND_API_URL;
  if (backendUrl) {
    try {
      const controller = new AbortController();
      const id = setTimeout(() => controller.abort(), 1500);
      const res = await fetch(`${backendUrl}/api/agents/`, { signal: controller.signal });
      clearTimeout(id);
      if (res.ok) {
        return NextResponse.json(await res.json());
      }
    } catch {}
  }
  return NextResponse.json(SIX_AGENTS_TOPOLOGY);
}
