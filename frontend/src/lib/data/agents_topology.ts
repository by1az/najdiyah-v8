/** Najdiyah Core and the four specialized AI agents (shared by the UI and /api/agents). */
export interface AgentStep {
  n: number;
  ar: string;
  en: string;
  kind: 'in' | 'act' | 'out';
}

export interface AgentCapability {
  key: string;
  name_en: string;
  name_ar: string;
  description: string;
}

export interface AgentNode {
  id: number;
  key: string;
  full_identity: string;
  arabic_name: string;
  english_name: string;
  technical_role: string;
  arabic_role: string;
  description: string;
  description_ar: string;
  icon_name: string;
  avatar: string;
  face: string;
  color: string;
  execution_status: string;
  steps: AgentStep[];
  capabilities?: AgentCapability[];
}

export const AGENTS_TOPOLOGY = {
  network_name: "NAJDIYAH Intelligence Network | منظومة نَجْدِيّة الذكية",
  orchestrator: {
    full_identity: "نَواة نجديّة | NAJDIYAH CORE",
    arabic_name: "نَواة نجديّة",
    english_name: "NAJDIYAH CORE",
    technical_role: "Master Orchestrator",
    arabic_role: "المنسق الرئيسي للوكلاء",
    avatar: "/agents/core.webp",
    face: "/agents/core_face.webp",
    color: "#4C7A5C",
    description:
      "Receives the wall photo and its location, opens the inspection record, calls the four agents in order, then issues the report and the damage map.",
    description_ar:
      "يستقبل صورة الجدار وموقعها، ويفتح سجل الفحص، ويستدعي الوكلاء الأربعة بالترتيب، ثم يصدر التقرير وخريطة الأضرار.",
    steps: [
      { n: 1, ar: "صورة الجدار وموقعها", en: "Wall photo and location", kind: "in" as const },
      { n: 2, ar: "فتح سجل الفحص", en: "Open the inspection record", kind: "act" as const },
      { n: 15, ar: "تقرير وخريطة أضرار", en: "Report and damage map", kind: "out" as const }
    ],
    capabilities: [
      {
        key: "record",
        name_en: "Inspection Record",
        name_ar: "سجل الفحص",
        description: "Opens the inspection record and coordinates the agents in sequence."
      },
      {
        key: "mapping",
        name_en: "Heritage Mapping (GeoJSON)",
        name_ar: "خريطة الأضرار",
        description: "Transforms approved detections into standard GeoJSON layers and 2D facade elevation maps."
      },
      {
        key: "report",
        name_en: "Unified Conservation Report (PDF)",
        name_ar: "التقرير الموحد",
        description:
          "Compiles quality, privacy, detections, severity and approved conservation protocols into one PDF report."
      }
    ],
    execution_status: "Operational",
    total_pipelines_executed: 0,
    last_pipeline_run: null as string | null,
    pending_specialist_reviews: 0
  },
  agents_count: 4,
  agents: [
    {
      id: 1,
      key: "rasd",
      full_identity: "رَصْد | RASD",
      arabic_name: "رَصْد",
      english_name: "RASD",
      technical_role: "Image Preparation & Privacy Agent",
      arabic_role: "وكيل تجهيز الصور وحماية الخصوصية",
      description:
        "Prepares every photo for analysis: checks sharpness, exposure, contrast and resolution, then detects people and blurs faces before any analysis or storage.",
      description_ar:
        "يجهز الصور للتحليل: يفحص وضوحها وإضاءتها ودقتها، ثم يكتشف الأشخاص ويطمس الوجوه قبل أي تحليل أو حفظ.",
      icon_name: "Camera",
      avatar: "/agents/rasd.webp",
      face: "/agents/rasd_face.webp",
      color: "#C0533A",
      execution_status: "Operational",
      steps: [
        { n: 3, ar: "تجهيز الصور", en: "Prepare the images", kind: "in" as const },
        { n: 4, ar: "حماية الخصوصية", en: "Protect privacy", kind: "act" as const },
        { n: 5, ar: "صور محمية", en: "Protected images", kind: "out" as const }
      ],
      capabilities: [
        {
          key: "quality",
          name_en: "Image Quality Gate",
          name_ar: "بوابة جودة الصور",
          description:
            "Evaluates image sharpness, illumination, exposure extremes, and geometric clarity before AI inference."
        },
        {
          key: "privacy",
          name_en: "Privacy Protection",
          name_ar: "حماية الخصوصية",
          description: "Detects people and blurs faces in the browser before any analysis or storage (PDPL)."
        }
      ]
    },
    {
      id: 2,
      key: "baseerah",
      full_identity: "بَصيرة | BASEERAH",
      arabic_name: "بَصيرة",
      english_name: "BASEERAH",
      technical_role: "Damage Detection & Localisation Agent",
      arabic_role: "وكيل كشف التلف وتحديد مواقعه",
      description:
        "Detects cracks, moisture, erosion, material loss and delamination, distinguishes them from natural joints and shadows, and locates each defect on the wall.",
      description_ar:
        "يكتشف التشققات والرطوبة والتآكل وفقد المادة وتقشر الطبقات، ويميزها عن الفواصل الطبيعية والظلال، ويحدد موقع كل ضرر على الجدار.",
      icon_name: "ScanEye",
      avatar: "/agents/baseerah.webp",
      face: "/agents/baseerah_face.webp",
      color: "#2E7D74",
      execution_status: "Operational",
      steps: [
        { n: 6, ar: "صور للتحليل", en: "Images for analysis", kind: "in" as const },
        { n: 7, ar: "كشف التلف وتحديد مواقعه", en: "Detect and locate damage", kind: "act" as const },
        { n: 8, ar: "مواقع التلف", en: "Damage locations", kind: "out" as const }
      ]
    },
    {
      id: 3,
      key: "riwaq",
      full_identity: "رِواق | RIWAQ",
      arabic_name: "رِواق",
      english_name: "RIWAQ",
      technical_role: "Severity & Treatment Agent",
      arabic_role: "وكيل تقدير الخطورة واقتراح المعالجة",
      description:
        "Measures damage extent and crack length, assigns a preliminary severity, compares the wall with its previous inspection, and retrieves traceable UNESCO and Saudi Heritage Commission treatment guidance with materials and precautions.",
      description_ar:
        "يقيس امتداد الضرر وطول التشقق ويقدّر الخطورة، ويقارن الجدار بفحصه السابق، ويقترح المعالجة من مراجع اليونسكو وهيئة التراث مع المواد والاحتياطات.",
      icon_name: "BookOpen",
      avatar: "/agents/riwaq.webp",
      face: "/agents/riwaq_face.webp",
      color: "#B5832F",
      execution_status: "Operational",
      steps: [
        { n: 9, ar: "طلب التقييم", en: "Assessment request", kind: "in" as const },
        { n: 10, ar: "تقدير الخطورة واقتراح المعالجة", en: "Estimate severity and suggest treatment", kind: "act" as const },
        { n: 11, ar: "تقييم ومعالجة", en: "Assessment and treatment", kind: "out" as const }
      ],
      capabilities: [
        {
          key: "severity",
          name_en: "Severity Estimation",
          name_ar: "تقدير الخطورة",
          description: "Evaluates spatial geometry, metric scale, multi-hazard overlap, and preliminary severity priority."
        },
        {
          key: "temporal",
          name_en: "Change Over Time",
          name_ar: "المقارنة الزمنية",
          description: "Compares the wall with its previous inspection to measure how damage evolves."
        },
        {
          key: "guidance",
          name_en: "Treatment Guidance",
          name_ar: "اقتراح المعالجة",
          description: "Retrieves conservation protocols with traditional materials and precautions."
        }
      ]
    },
    {
      id: 4,
      key: "itqan",
      full_identity: "إتْقان | ITQAN",
      arabic_name: "إتْقان",
      english_name: "ITQAN",
      technical_role: "Specialist Review & Approval Agent",
      arabic_role: "وكيل مراجعة المختص والاعتماد",
      description:
        "Routes every result to specialist verification, classification overrides and approval, with an audit trail. Nothing is issued before approval.",
      description_ar:
        "يحيل كل نتيجة إلى المختص للتحقق وتعديل التصنيف والاعتماد مع سجل تدقيق، ولا يصدر شيء قبل الاعتماد.",
      icon_name: "CheckSquare",
      avatar: "/agents/itqan.webp",
      face: "/agents/itqan_face.webp",
      color: "#8A6A45",
      execution_status: "Requires specialist review",
      steps: [
        { n: 12, ar: "طلب الاعتماد", en: "Approval request", kind: "in" as const },
        { n: 13, ar: "مراجعة واعتماد", en: "Review and approve", kind: "act" as const },
        { n: 14, ar: "الاعتماد", en: "Approval", kind: "out" as const }
      ]
    }
  ] as AgentNode[]
};
