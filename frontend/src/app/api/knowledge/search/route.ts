import { NextRequest, NextResponse } from 'next/server';

const KNOWLEDGE_ITEMS = [
  {
    id: "REF-UNESCO-SOUND-00",
    damage_class: "Sound Heritage Surface",
    damage_class_ar: "جدار تراثي سليم ومستقر",
    title: "Preventive Conservation & Routine Maintenance for Sound Earthen Surfaces",
    title_ar: "الصيانة الوقائية والمراقبة الدورية للجدران التراثية السليمة",
    reference_source: "UNESCO At-Turaif Periodic Monitoring Protocol & Saudi Heritage Commission Guidelines",
    reference_section: "Section 2.1: Preventive Maintenance Schedules",
    damage_description: "The inspected earthen/masonry wall is structurally stable and sound. Surface render is well-bonded with no open structural cracks, active capillary dampness, or significant void material loss.",
    damage_description_ar: "الجدار التراثي المفحوص بحالة إنشائية وفيزيائية سليمة ومستقرة؛ طبقة اللياسة الطينية متماسكة ولا توجد شقوق إنشائية مفتوحة أو رطوبة صاعدة نشطة أو تجاويف فقدان للمادة.",
    recommended_approach: "1. Maintain scheduled photographic and seasonal visual monitoring.\n2. Inspect roof drainage marazib (tamarisk wood spouts).\n3. Keep ground splash zones clean; ensure outward sloping grade away from wall base.\n4. Apply periodic light sacrificial mud/lime dusting or Nourah refresh every 2-3 years.",
    recommended_approach_ar: "1. الاستمرار في جدول المراقبة البصرية والفوتوغرافية نصف السنوية.\n2. تنظيف قنوات تصريف أسطح الجدران والمرازيب الخشبية (الأثل).\n3. الحفاظ على الميول الأرضية المحيطة بالقواعد لتصريف المياه بعيداً.\n4. تجديد دهان النورة أو غسيل الطين المخمر الواقي دورياً كل سنتين إلى 3 سنوات.",
    materials_required: ["Traditional sifted Wadi Hanifa clay loam", "Chopped wheat straw (Tibn)", "Aged slaked lime (Nourah)"],
    tools_required: ["Soft bristle dusting brushes", "Measuring tape & inspection logbook"],
    precautions: "Avoid altering surrounding ground levels or adding impermeable pavements against wall footings.",
    specialist_intervention_condition: "Routine confirmation by heritage specialist; no immediate emergency intervention required.",
    confidence: 0.98
  },
  {
    id: "REF-UNESCO-CRACK-01",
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
    materials_required: ["Diriyah Wadi Hanifa soil", "Chopped wheat straw (Tibn)", "Sun-dried mud bricks (Liben)"],
    tools_required: ["Wooden spatulas and brass trowels", "Low-pressure mortar syringe", "Crack tell-tale monitor"],
    precautions: "CRITICAL: Never introduce Ordinary Portland Cement (OPC) or non-breathable polymer resins into earthen cracks.",
    specialist_intervention_condition: "Cracks exceeding 15mm width require immediate structural engineer assessment.",
    confidence: 0.95
  },
  {
    id: "REF-UNESCO-MOISTURE-02",
    damage_class: "Visible Moisture Indicator",
    damage_class_ar: "مؤشرات الرطوبة الظاهرة والأملاح",
    title: "Visible Moisture Staining and Capillary Water Ingress",
    title_ar: "تبقع الرطوبة الظاهرة والرشح الشعري للأملاح",
    reference_source: "Saudi Heritage Commission: Manual for Preservation of Historic Najdi Adobe, Chapter 6",
    reference_section: "Chapter 6.2: Hydrological Management and Capillary Moisture Control",
    damage_description: "Visible dark discoloration, damp patches, salt efflorescence crusts, or damp-induced earthen softening on wall surfaces.",
    damage_description_ar: "تغير لوني داكن في السطح، بقع رطوبة، قشور تزهير ملحي بيضاء، أو ليونة في القوام الطيني بفعل تشبع الرطوبة.",
    recommended_approach: "1. Verify active moisture with pinless dielectric moisture meter.\n2. Trace and eliminate water source immediately.\n3. Allow natural ventilated evaporation; never seal damp earthen wall.\n4. Gently dry-brush surface salt efflorescence using brass or stiff natural bristle brushes.",
    recommended_approach_ar: "1. التحقق بجهاز قياس الرطوبة اللاسلكي.\n2. إيقاف مصدر المياه فوراً.\n3. السماح للجدار بالتبخر والتهوية الطبيعية.\n4. إزالة القشور الملحية الجافة بفرش نحاسية أو شعر ناعم بلطف.",
    materials_required: ["Porous sacrificial clay poultices (sepiolite/bentonite)", "Breathable traditional lime wash (Nourah)"],
    tools_required: ["Non-destructive pinless moisture meter", "Thermo-hygrometer", "Soft brass bristle brushes"],
    precautions: "Do NOT apply waterproof membranes, bitumen, or synthetic acrylic sealers to exterior.",
    specialist_intervention_condition: "Moisture rising above 1.0 meter from wall base requires immediate geotechnical intervention.",
    confidence: 0.92
  }
];

export const dynamic = 'force-static';

export async function GET(req: Request) {
  let q = '';
  let damageClass = '';
  try {
    const url = new URL(req.url);
    q = url.searchParams.get('q')?.toLowerCase() || '';
    damageClass = url.searchParams.get('damage_class')?.toLowerCase() || '';
  } catch {}

  try {
    const backendUrl = process.env.BACKEND_API_URL || 'http://127.0.0.1:8000';
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), 1200);
    const res = await fetch(`${backendUrl}/api/knowledge/search?q=${encodeURIComponent(q)}&damage_class=${encodeURIComponent(damageClass)}`, { signal: controller.signal });
    clearTimeout(id);
    if (res.ok) {
      return NextResponse.json(await res.json());
    }
  } catch {}

  const filtered = KNOWLEDGE_ITEMS.filter((item) => {
    if (damageClass && !item.damage_class.toLowerCase().includes(damageClass) && !item.damage_class_ar.includes(damageClass)) {
      return false;
    }
    if (q) {
      return (
        item.title.toLowerCase().includes(q) ||
        item.title_ar.includes(q) ||
        item.damage_description.toLowerCase().includes(q) ||
        item.damage_description_ar.includes(q)
      );
    }
    return true;
  });

  return NextResponse.json(filtered.length > 0 ? filtered : KNOWLEDGE_ITEMS);
}

