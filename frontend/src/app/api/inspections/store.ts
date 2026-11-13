export interface StoredDetection {
  id: number;
  inspection_id: number;
  damage_class: string;
  damage_class_ar: string;
  confidence: number;
  affected_area_percentage: number;
  estimated_crack_length_cm: number | null;
  preliminary_severity: string;
  is_uncertain: boolean;
  mask_path?: string;
  bbox?: number[];
}

export interface StoredRecommendation {
  id: number;
  inspection_id: number;
  damage_class: string;
  damage_class_ar: string;
  title: string;
  title_ar: string;
  reference_source: string;
  reference_section: string;
  damage_description: string;
  damage_description_ar: string;
  recommended_approach: string;
  recommended_approach_ar: string;
  materials_required: string;
  tools_required: string;
  precautions: string;
  precautions_ar: string;
  specialist_intervention_condition: string;
  specialist_intervention_condition_ar: string;
  confidence: number;
  approved_by_specialist: boolean;
}

export interface StoredInspection {
  id: number;
  inspection_code: string;
  building_id: number;
  building_name_en?: string;
  building_name_ar?: string;
  facade_id?: number;
  facade_name?: string;
  inspector_id?: number;
  status: string;
  quality_score?: number;
  quality_classification?: string;
  faces_detected_count?: number;
  original_image_path?: string;
  privacy_image_path?: string;
  created_at: string;
  reviewed_at?: string | null;
  specialist_review_notes?: string;
  detections?: StoredDetection[];
  recommendations?: StoredRecommendation[];
}

export const INITIAL_INSPECTIONS: StoredInspection[] = [
  {
    id: 1,
    inspection_code: "INSP-SALWA-01-20261112-F8F398",
    building_id: 1,
    building_name_en: "Salwa Palace (Qasr Salwa)",
    building_name_ar: "قصر سلوى",
    facade_id: 1,
    facade_name: "North Royal Courtyard Wall",
    inspector_id: 1,
    status: "Specialist Review",
    quality_score: 0.94,
    quality_classification: "Excellent",
    faces_detected_count: 0,
    original_image_path: "https://images.unsplash.com/photo-1590076215667-875d4ef2d7ee?auto=format&fit=crop&w=1000&q=80",
    privacy_image_path: "https://images.unsplash.com/photo-1590076215667-875d4ef2d7ee?auto=format&fit=crop&w=1000&q=80",
    created_at: "2026-11-12T20:53:37.330279",
    reviewed_at: null,
    specialist_review_notes: "Routed by Master Orchestrator for crack injection sign-off by Eng. Bayader Al-Gharbi.",
    detections: [
      {
        id: 1,
        inspection_id: 1,
        damage_class: "Cracks",
        damage_class_ar: "تشققات في البناء الطيني",
        confidence: 0.94,
        affected_area_percentage: 4.8,
        estimated_crack_length_cm: 112.5,
        preliminary_severity: "High",
        is_uncertain: false,
        mask_path: "https://images.unsplash.com/photo-1590076215667-875d4ef2d7ee?auto=format&fit=crop&w=1000&q=80",
        bbox: [120, 80, 240, 480]
      }
    ],
    recommendations: [
      {
        id: 1,
        inspection_id: 1,
        damage_class: "Cracks",
        damage_class_ar: "تشققات في البناء الطيني",
        title: "Structural & Surface Cracking in Najdi Earthen Walls",
        title_ar: "التشققات الإنشائية والسطحية في الجدران الطينية النجدية",
        reference_source: "UNESCO At-Turaif Conservation Specifications & Heritage Commission Guidelines",
        reference_section: "Section 4.3: Earthen Substrate Structural Stabilization",
        damage_description: "Fractures or separations in the sun-dried mud-brick (liben) masonry or external earthen plaster layer.",
        damage_description_ar: "شروخ أو فواصل انفصال في مداميك اللِبن (الطوب الطيني المجفف بالشمس) أو في طبقة اللياسة الطينية الخارجية.",
        recommended_approach: "1. Calibrated crack-gauge tracking across at least 14 days.\n2. Clean crack cavity gently with compressed low-pressure air.\n3. Pre-dampen crack cavity with light atomized water mist.\n4. Inject compatible earthen slurry (tin sifted clay, fine sand, and short-cut tibn straw).\n5. Execute stitching using matching sun-dried mud-brick splices (liben).",
        recommended_approach_ar: "1. تركيب شرائح مراقبة لمدة 14 يوماً.\n2. تنظيف تجويف الشق بضغط هواء خفيف وفرش شعر ناعمة.\n3. ترطيب التجويف برذاذ ماء خفيف.\n4. حقن روبة طينية متوافقة (طين منخول، رمل ناعم، تبن مقطع).\n5. عمل خياطة إنشائية (Stitching) بقوالب لِبن مطابقة معبأة بمونة الطين والتبن المخمر.",
        materials_required: "[\"Diriyah Wadi Hanifa soil\", \"Chopped wheat straw (Tibn)\", \"Sun-dried mud bricks (Liben)\"]",
        tools_required: "[\"Wooden spatulas\", \"Low-pressure mortar syringe\", \"Crack tell-tale monitor\"]",
        precautions: "Never introduce Ordinary Portland Cement (OPC) or non-breathable polymer resins into earthen cracks.",
        precautions_ar: "تحذير حاسم: يُحظر نهائياً استخدام الإسمنت البورتلاندي العادي أو الراتنجات البوليمرية العازلة في حقن المباني الطينية.",
        specialist_intervention_condition: "Cracks exceeding 15mm width require immediate structural engineer assessment.",
        specialist_intervention_condition_ar: "الشروخ التي يتجاوز اتساعها 15 ملم تتطلب فحصاً هندسياً إنشائياً عاجلاً.",
        confidence: 0.95,
        approved_by_specialist: false
      }
    ]
  },
  {
    id: 2,
    inspection_code: "INSP-BATH-04-20261113-AAA875",
    building_id: 4,
    building_name_en: "At-Turaif Historic Bathhouse (Hammam)",
    building_name_ar: "حمام طريف التاريخي",
    facade_id: 8,
    facade_name: "Main Caldarium Enclosure Wall",
    inspector_id: 2,
    status: "Approved",
    quality_score: 0.91,
    quality_classification: "Good",
    faces_detected_count: 0,
    original_image_path: "https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=1000&q=80",
    privacy_image_path: "https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=1000&q=80",
    created_at: "2026-11-13T08:12:00.000000",
    reviewed_at: "2026-11-13T10:00:00.000000",
    specialist_review_notes: "Approved by Eng. Bayader Al-Gharbi for moisture poultice desalination as per Chapter 6 specifications.",
    detections: [
      {
        id: 2,
        inspection_id: 2,
        damage_class: "Visible Moisture Indicator",
        damage_class_ar: "مؤشرات الرطوبة الظاهرة والأملاح",
        confidence: 0.89,
        affected_area_percentage: 6.7,
        estimated_crack_length_cm: null,
        preliminary_severity: "High",
        is_uncertain: false,
        mask_path: "https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=1000&q=80",
        bbox: [100, 150, 300, 400]
      }
    ],
    recommendations: [
      {
        id: 2,
        inspection_id: 2,
        damage_class: "Visible Moisture Indicator",
        damage_class_ar: "مؤشرات الرطوبة الظاهرة والأملاح",
        title: "Capillary Moisture & Salt Efflorescence in Earthen Walls",
        title_ar: "الرطوبة الصاعدة والتزهير الملحي في البناء الطيني",
        reference_source: "UNESCO At-Turaif Conservation Specifications & Heritage Commission Guidelines",
        reference_section: "Section 6.1: Subsurface Moisture Control",
        damage_description: "Damp staining, rising damp, capillary crystallization of salts, and efflorescence causing decay.",
        damage_description_ar: "بقع رطوبة صاعدة أو ارتشاح موضعي يؤدي لتفكك الروابط الطينية وتبلور الأملاح السطحية.",
        recommended_approach: "1. Install breathable lime-pozzolan sacrificial base plinth.\n2. Ensure gravel capillary break around perimeter.",
        recommended_approach_ar: "1. عمل حزام تصريف حصوي حول الجدار.\n2. تطبيق كمادات لباب السليلوز لسحب الأملاح القابلة للذوبان.",
        materials_required: "[\"Arbocel cellulose poultice\", \"Demineralized water\", \"Hydraulic lime (NHL 2)\"]",
        tools_required: "[\"Surface pinless moisture meter\", \"Plastic spatulas\"]",
        precautions: "Do not seal wet walls with epoxy or impervious coatings.",
        precautions_ar: "يُمنع منعاً باتاً عزل الجدران الرطبة بالدهانات الإيبوكسية.",
        specialist_intervention_condition: "Moisture levels exceeding 18% require drainage interventions.",
        specialist_intervention_condition_ar: "نسب الرطوبة المرتفعة تتطلب فحص مسارات تصريف مياه الأمطار.",
        confidence: 0.91,
        approved_by_specialist: true
      }
    ]
  }
];

// Global in-memory cache across serverless warm invocations
declare global {
  // eslint-disable-next-line no-var
  var __NAJDIYAH_INSPECTIONS__: StoredInspection[] | undefined;
}

if (!global.__NAJDIYAH_INSPECTIONS__) {
  global.__NAJDIYAH_INSPECTIONS__ = [...INITIAL_INSPECTIONS];
}

export const inspectionsStore = global.__NAJDIYAH_INSPECTIONS__;

