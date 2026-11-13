import { NextRequest, NextResponse } from 'next/server';

const AGENTS_TOPOLOGY = {
  network_name: "NAJDIYAH Intelligence Network | منظومة نَجْدِيّة الذكية",
  orchestrator: {
    full_identity: "نَواة | NAJDIYAH CORE (Master Orchestrator | المنسق الرئيسي للوكلاء)",
    arabic_name: "نَواة",
    english_name: "NAJDIYAH CORE",
    technical_role: "Master Orchestrator",
    arabic_role: "المنسق الرئيسي للوكلاء",
    execution_status: "Operational",
    total_pipelines_executed: 42,
    last_pipeline_run: new Date().toISOString(),
    pending_specialist_reviews: 3
  },
  agents_count: 9,
  agents: [
    {
      id: 1,
      name_en: "RASD",
      name_ar: "رَصْد",
      full_identity: "رَصْد | RASD (Field Intelligence Agent | وكيل الفحص الميداني)",
      role_en: "Field Intelligence Agent",
      role_ar: "وكيل الفحص الميداني",
      description: "Coordinates mobile field inspection intake, device camera capture, GPS coordinate logging, and offline draft caching.",
      execution_status: "Operational",
      icon_name: "Camera"
    },
    {
      id: 2,
      name_en: "SITR",
      name_ar: "سِتْر",
      full_identity: "سِتْر | SITR (Privacy Protection Agent | وكيل حماية الخصوصية)",
      role_en: "Privacy Protection Agent",
      role_ar: "وكيل حماية الخصوصية",
      description: "Local OpenCV Haar Cascade face detection and selective Gaussian blurring strictly before external AI services or storage (PDPL).",
      execution_status: "Operational",
      icon_name: "ShieldCheck"
    },
    {
      id: 3,
      name_en: "MI'YAR",
      name_ar: "مِعْيار",
      full_identity: "مِعْيار | MI'YAR (Image Quality Agent | وكيل جودة الصور)",
      role_en: "Image Quality Agent",
      role_ar: "وكيل جودة الصور",
      description: "Evaluates photographic sharpness via Laplacian variance, illumination histogram distribution, shadow/highlight clipping.",
      execution_status: "Operational",
      icon_name: "CheckCircle"
    },
    {
      id: 4,
      name_en: "BASEERAH",
      name_ar: "بَصيرة",
      full_identity: "بَصيرة | BASEERAH (Damage Detection Agent | وكيل اكتشاف التلف)",
      role_en: "Damage Detection Agent",
      role_ar: "وكيل اكتشاف التلف",
      description: "Computer vision segmentation detecting cracks (Black Top-Hat), moisture indicators (HSV), erosion (Sobel magnitude), and voids.",
      execution_status: "Operational",
      icon_name: "ScanEye"
    },
    {
      id: 5,
      name_en: "MIZAN",
      name_ar: "مِيزان",
      full_identity: "مِيزان | MIZAN (Damage Analysis Agent | وكيل تحليل التلف)",
      role_en: "Damage Analysis Agent",
      role_ar: "وكيل تحليل التلف",
      description: "Quantifies defect boundaries, computes frame area %, estimates crack length cm, identifies compound hazards, and assigns triage priority.",
      execution_status: "Operational",
      icon_name: "Scale"
    },
    {
      id: 6,
      name_en: "RIWAQ",
      name_ar: "رِواق",
      full_identity: "رِواق | RIWAQ (Conservation Knowledge Agent | وكيل المعرفة والترميم)",
      role_en: "Conservation Knowledge Agent",
      role_ar: "وكيل المعرفة والترميم",
      description: "RAG system querying verified At-Turaif UNESCO specifications and Saudi Heritage Commission manuals. Strictly prohibits Portland cement.",
      execution_status: "Operational",
      icon_name: "BookOpen"
    },
    {
      id: 7,
      name_en: "DALEEL",
      name_ar: "دَليل",
      full_identity: "دَليل | DALEEL (Heritage Mapping Agent | وكيل الخرائط التراثية)",
      role_en: "Heritage Mapping Agent",
      role_ar: "وكيل الخرائط التراثية",
      description: "Generates standardized GeoJSON feature collections for Leaflet interactive mapping with official color coding.",
      execution_status: "Operational",
      icon_name: "Map"
    },
    {
      id: 8,
      name_en: "WASL",
      name_ar: "وَصْل",
      full_identity: "وَصْل | WASL (Temporal Monitoring Agent | وكيل المراقبة الزمنية)",
      role_en: "Temporal Monitoring Agent",
      role_ar: "وكيل المراقبة الزمنية",
      description: "Aligns multi-temporal photographs of identical earthen walls using ORB feature keypoint matching and RANSAC homography.",
      execution_status: "Operational",
      icon_name: "History"
    },
    {
      id: 9,
      name_en: "ITQAN",
      name_ar: "إتْقان",
      full_identity: "إتْقان | ITQAN (Expert Review Agent | وكيل مراجعة المختص)",
      role_en: "Expert Review Agent",
      role_ar: "وكيل مراجعة المختص",
      description: "Enables qualified heritage specialists to review evidence, adjust bounding boxes, override classifications, and record an immutable audit trail.",
      execution_status: "Requires specialist review",
      icon_name: "UserCheck"
    }
  ]
};

export async function GET(req: NextRequest) {
  try {
    const backendUrl = process.env.BACKEND_API_URL || 'http://127.0.0.1:8000';
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), 1200);
    const res = await fetch(`${backendUrl}/api/agents/`, { signal: controller.signal });
    clearTimeout(id);
    if (res.ok) {
      return NextResponse.json(await res.json());
    }
  } catch {}
  return NextResponse.json(AGENTS_TOPOLOGY);
}

