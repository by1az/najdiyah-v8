/**
 * The five Najdiyah agents (shared by the UI and /api/agents).
 * نَواة | NAWA is agent 1 and coordinates the other four in pipeline order.
 * Migration note: SITR (privacy) is now part of RASD and MIZAN (measurement, severity) part of
 * RIWAQ. The former ITQAN stage was redistributed: its consistency checks run inside RIWAQ, the
 * hand-off to the specialist and the PDF report are assembled by NAWA, and stage 5 is now
 * DALEEL (geo-link, digital twin, time record, comparisons and alerts).
 */
export const AGENTS_TOPOLOGY = {
  network_name: "NAJDIYAH Intelligence Network | منظومة نَجْدِيّة الذكية",
  orchestrator: {
    full_identity: "نَواة | NAWA",
    arabic_name: "نَواة",
    english_name: "NAWA",
    technical_role: "Main Coordinator",
    arabic_role: "المنسق الرئيسي",
    execution_status: "Operational",
    total_pipelines_executed: 0,
    last_pipeline_run: null as string | null,
    pending_specialist_reviews: 0
  },
  agents_count: 5,
  pipeline_order: ["NAWA", "RASD", "BASEERAH", "RIWAQ", "DALEEL"],
  agents: [
    {
      id: 1,
      full_identity: "نَواة | NAWA",
      arabic_name: "نَواة",
      english_name: "NAWA",
      technical_role: "Main Coordinator",
      arabic_role: "المنسق الرئيسي للنظام",
      description: "Receives each inspection request, routes it to the four specialist agents in order, passes every agent's output to the next, tracks the state of each stage and assembles the unified result before anything is shown.",
      description_ar: "يستقبل طلب الفحص ويوزع المهام على الوكلاء المتخصصين بالترتيب، ويمرر نتائج كل وكيل إلى التالي، ويتابع حالة كل مرحلة، ويجمع النتيجة الموحدة بعد اكتمال جميع المراحل.",
      icon_name: "Cpu",
      execution_status: "Operational",
      is_orchestrator: true,
      capabilities: [
        { key: "routing", name_en: "Request Routing", name_ar: "استقبال الطلب وتوجيهه", description: "Receives data from every source (field photos, NAJDIYAH VISION captures, thermal images, sensor feeds and imported NDT files), assigns the inspection a code and routes it through RASD, BASEERAH, RIWAQ and DALEEL." },
        { key: "stages", name_en: "Stage Tracking", name_ar: "متابعة مراحل التنفيذ", description: "Shows each stage as pending, running, completed, stopped or needing review." },
        { key: "assembly", name_en: "Unified Result & Specialist Hand-off", name_ar: "تجميع النتيجة وإحالتها للمختص", description: "Assembles quality, privacy, detections, severity, guidance, consistency checks and DALEEL links into one record that waits for the specialist; no restoration decision is approved automatically." },
        { key: "report", name_en: "Final Report (PDF)", name_ar: "التقرير النهائي (PDF)", description: "Quality, privacy, detections, severity, consistency findings, guidance and the specialist decision in one PDF." }
      ]
    },
    {
      id: 2,
      full_identity: "رَصْد | RASD",
      arabic_name: "رَصْد",
      english_name: "RASD",
      technical_role: "Field Inspection & Privacy Agent",
      arabic_role: "الفحص الميداني والخصوصية",
      description: "Receives field photos with GPS when available, checks that the inspection data and photo quality are sufficient, and blurs the faces of visitors and workers before any analysis, leaving wall surfaces, cracks and damage untouched.",
      description_ar: "يستقبل صور الجدران مع الإحداثيات عند توفرها، ويتحقق من اكتمال بيانات الفحص وجودة الصورة، ويطمس وجوه الزوار والعاملين قبل التحليل دون المساس بتفاصيل الجدار أو التشققات.",
      icon_name: "Camera",
      execution_status: "Operational",
      capabilities: [
        { key: "intake", name_en: "Field Intake", name_ar: "الاستقبال الميداني", description: "Inspection code, building, GPS coordinates, offline storage in the browser and completeness check." },
        { key: "quality", name_en: "Image Quality Gate", name_ar: "بوابة جودة الصور", description: "Sharpness, illumination, contrast and exposure; an unusable photo stops the pipeline and asks for a retake." },
        { key: "inputs", name_en: "Sensor & Camera Input Validation", name_ar: "التحقق من مدخلات الكاميرات والمستشعرات", description: "Validates NAJDIYAH VISION frames, thermal images and matrices, IoT readings and imported NDT files (format, ranges, timestamps) before analysis." },
        { key: "privacy", name_en: "Privacy Protection", name_ar: "حماية الخصوصية وطمس الوجوه", description: "YOLOv8n person detection plus the browser face detector; only head and face regions are pixelated. If no detector runs, the photo is marked as not verified." }
      ]
    },
    {
      id: 3,
      full_identity: "بَصيرة | BASEERAH",
      arabic_name: "بَصيرة",
      english_name: "BASEERAH",
      technical_role: "AI Damage Detection Agent",
      arabic_role: "اكتشاف التلف",
      description: "Runs the trained Najdiyah YOLO model on the anonymised photo to locate cracks, coating and plaster loss, erosion, material loss and moisture traces, with the model's real confidence. No rule-based fallback invents findings.",
      description_ar: "يشغّل نموذج نجديّة المدرّب على الصورة بعد طمس الوجوه لتحديد مواقع التشققات وتقشر الطبقات والتآكل وفقد المادة الطينية وآثار الرطوبة، مع درجة الثقة الفعلية للنموذج ودون نتائج وهمية.",
      icon_name: "ScanEye",
      execution_status: "Operational",
      capabilities: [
        { key: "detection", name_en: "Damage Detection", name_ar: "اكتشاف التلف وتحديد مواقعه", description: "Bounding boxes and mask overlay for every detection; below 50% confidence a detection is flagged for specialist confirmation." },
        { key: "thermal", name_en: "Thermal Image Analysis", name_ar: "تحليل الصور الحرارية", description: "Finds areas of abnormal thermal contrast in real thermal images (relative, or in degrees C when a radiometric matrix or the camera's scale is given) and marks them as suspicion areas linked to their evidence. A cold spot is never reported as confirmed moisture." }
      ]
    },
    {
      id: 4,
      full_identity: "رِواق | RIWAQ",
      arabic_name: "رِواق",
      english_name: "RIWAQ",
      technical_role: "Damage Assessment & Restoration Knowledge Agent",
      arabic_role: "القياس والمعرفة والترميم",
      description: "Measures the extent and share of each damage region found by BASEERAH, grades its severity, shows it on the unified damage map and digital twin, and links it to traceable conservation guidance with traditional materials, never Portland cement or impermeable epoxy.",
      description_ar: "يقيس امتداد ونسبة كل منطقة تلف اكتشفها بَصيرة ويقدّر شدتها ويعرضها على الخريطة الموحدة والتوأم الرقمي، ويربطها بتوصيات ترميم موثقة بمواد تقليدية، دون الأسمنت البورتلاندي أو الإيبوكسي غير المنفذ للرطوبة.",
      icon_name: "BookOpen",
      execution_status: "Operational",
      capabilities: [
        { key: "severity", name_en: "Measurement & Severity", name_ar: "قياس التلف وتقدير الشدة", description: "Affected share of the photo, crack extent, zone and Low / Moderate / High / Critical severity. Centimetres only with a scale reference." },
        { key: "interpretation", name_en: "Evidence Interpretation", name_ar: "تفسير الأدلة ودمج القياسات", description: "Combines visual detections, thermal indicators, sensor readings and imported NDT measurements into one interpretation with the verification steps each indicator still needs." },
        { key: "qa", name_en: "Consistency Check", name_ar: "التحقق من اكتمال النتائج واتساقها", description: "Missing data, low confidence, severity / confidence conflicts, unscaled measurements, missing or unsuitable guidance (formerly the ITQAN stage)." },
        { key: "knowledge", name_en: "Conservation Knowledge", name_ar: "المعرفة وإرشادات الترميم", description: "Treatment steps, materials, tools, precautions and references per damage class, linked to the severity of its regions and with the reason for the choice." }
      ]
    },
    {
      id: 5,
      full_identity: "دَليل | DALEEL",
      arabic_name: "دَليل",
      english_name: "DALEEL",
      technical_role: "Geo-linking, Digital Twin & Temporal Record Agent",
      arabic_role: "الربط الجغرافي والتوأم الرقمي والسجل الزمني",
      description: "Links every result to its location and to the facade of the building's digital twin, keeps each building's time record, compares inspections (new, increased, unchanged, not observed), shows how the building's condition evolves and issues alerts to the specialist. Forecasts are labelled as analytical projections, never as observations.",
      description_ar: "يربط النتائج بالموقع الجغرافي وبواجهة المبنى في التوأم الرقمي، ويدير السجل الزمني لكل مبنى، ويقارن الفحوصات (جديد، ازداد، دون تغير، لم يُرصد)، ويعرض تطور حالة المبنى، ويصدر التنبيهات للمختص. التوقعات تُعرض كتحليل استشرافي لا كحقائق مرصودة.",
      icon_name: "MapPin",
      execution_status: "Operational",
      capabilities: [
        { key: "geo", name_en: "Geo-link & Damage Map", name_ar: "الربط الجغرافي وخريطة التلف", description: "GPS of the inspection or the monument's registry point, on the unified 2D damage map." },
        { key: "twin", name_en: "Digital Twin Link", name_ar: "الربط بالتوأم الرقمي", description: "Places each damage on the photographed facade of the building's twin; positions without a recorded facade are labelled as estimated." },
        { key: "temporal", name_en: "Time Record & Comparison", name_ar: "السجل الزمني ومقارنة الفحوصات", description: "Tracks each damage across inspections, the condition index and its trend, with an analytical forecast only when at least three inspections exist." },
        { key: "alerts", name_en: "Specialist Alerts", name_ar: "تنبيهات المختص", description: "New high/critical damage, damage that grew, thermal suspicion areas and sensor readings beyond their thresholds." }
      ]
    }
  ]
};
