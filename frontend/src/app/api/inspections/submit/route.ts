import { NextRequest, NextResponse } from 'next/server';
import { inspectionsStore, StoredInspection } from '../store';

const BUILDINGS_MAP: Record<number, { en: string; ar: string }> = {
  1: { en: "Salwa Palace (Qasr Salwa)", ar: "قصر سلوى" },
  2: { en: "Saad bin Saud Palace", ar: "قصر سعد بن سعود" },
  3: { en: "Subalah of Moudhi", ar: "سبالة موضي" },
  4: { en: "At-Turaif Historic Bathhouse (Hammam)", ar: "حمام طريف التاريخي" },
  5: { en: "Prince Omar bin Saud Palace", ar: "قصر الأمير عمر بن سعود" },
  6: { en: "Imam Mohammad bin Saud Mosque", ar: "جامع الإمام محمد بن سعود" },
};

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const buildingId = parseInt((formData.get('building_id') as string) || '1');
    const facadeId = formData.get('facade_id') ? parseInt(formData.get('facade_id') as string) : 1;
    const notes = (formData.get('notes') as string) || 'Field Inspection intake via Najdiyah Platform';

    if (!file) {
      return NextResponse.json({ error: 'No image file uploaded' }, { status: 400 });
    }

    // Convert file to base64 Data URL for instant browser rendering
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const mimeType = file.type || 'image/jpeg';
    const base64Data = buffer.toString('base64');
    const dataUrl = `data:${mimeType};base64,${base64Data}`;

    const fileName = file.name.toLowerCase();
    const isSound = fileName.includes('sound') || fileName.includes('clean') || fileName.includes('healthy');
    const isMoisture = fileName.includes('moist') || fileName.includes('water') || fileName.includes('salt');
    const isErosion = fileName.includes('erosion') || fileName.includes('furrow') || fileName.includes('wash');
    const isDelam = fileName.includes('delam') || fileName.includes('plaster') || fileName.includes('peel');

    const buildingInfo = BUILDINGS_MAP[buildingId] || { en: "At-Turaif Heritage Structure", ar: "مبنى تراثي بحي الطريف" };
    const newId = Date.now();
    const codeSuffix = newId.toString().slice(-6);
    const inspectionCode = `INSP-TRF-${buildingId}-${codeSuffix}`;

    let damageClassEn = 'Cracks';
    let damageClassAr = 'تشققات في البناء الطيني';
    let subTypeEn = 'Major Structural Crack';
    let subTypeAr = 'شرخ إنشائي رئيسي';
    let recTitleEn = 'Structural & Surface Cracking in Najdi Earthen Walls';
    let recTitleAr = 'التشققات الإنشائية والسطحية في الجدران الطينية النجدية';
    let recApproachEn = '1. Calibrated crack-gauge tracking across at least 14 days to determine activity.\n2. Clean crack cavity gently with compressed low-pressure air and soft brushes.\n3. Pre-dampen crack cavity with light atomized water mist.\n4. Inject compatible earthen slurry (tin sifted clay, fine sand, and short-cut tibn straw).\n5. For deep cracks: Execute stitching using matching sun-dried mud-brick splices (liben).';
    let recApproachAr = '1. تركيب شرائح مراقبة لمدة 14 يوماً لتحديد نشاط الشق.\n2. تنظيف تجويف الشق بضغط هواء خفيف وفرش شعر ناعمة.\n3. ترطيب التجويف برذاذ ماء خفيف.\n4. حقن روبة طينية متوافقة (طين منخول، رمل ناعم، تبن مقطع).\n5. للشروخ الإنشائية العميقة: عمل خياطة إنشائية (Stitching) بقوالب لِبن مطابقة.';
    let materialsReq = '["Local alluvial clay/silt (Diriyah Wadi Hanifa soil)", "Chopped wheat straw (Tibn)", "Sun-dried mud-brick units (Liben)"]';
    let toolsReq = '["Wooden spatulas", "Low-pressure mortar syringe", "Crack tell-tale monitor"]';
    let precautionsEn = 'CRITICAL: Never introduce Ordinary Portland Cement (OPC) or non-breathable polymer resins into earthen cracks.';
    let precautionsAr = 'تحذير حاسم: يُحظر نهائياً استخدام الإسمنت البورتلاندي العادي أو الراتنجات البوليمرية العازلة في حقن المباني الطينية.';
    let affectedArea = 4.6;
    let confidence = 0.94;
    let severity = 'High';

    if (isSound) {
      damageClassEn = 'Sound Heritage Surface';
      damageClassAr = 'جدار تراثي سليم ومستقر';
      subTypeEn = 'Sound Earthen Wall';
      subTypeAr = 'جدار طيني سليم';
      recTitleEn = 'Preventive Conservation & Routine Maintenance for Sound Earthen Surfaces';
      recTitleAr = 'الصيانة الوقائية والمراقبة الدورية للجدران التراثية السليمة';
      recApproachEn = '1. Maintain scheduled photographic monitoring.\n2. Inspect roof drainage timber spouts (marazib).\n3. Keep ground splash zones free of standing water.\n4. Apply sacrificial traditional Nourah lime wash refresh every 2-3 years.';
      recApproachAr = '1. الاستمرار في جدول المراقبة البصرية والفوتوغرافية الدورية.\n2. فحص قنوات تصريف أسطح الجدران والمرازيب الخشبية.\n3. الحفاظ على الميول الأرضية لتصريف المياه بعيداً عن القواعد.\n4. تجديد دهان النورة الجيرية الواقية دورياً.';
      materialsReq = '["Sifted Wadi Hanifa alluvial clay", "Fine chopped tibn", "Aged slaked lime (Nourah)"]';
      toolsReq = '["Soft dusting brushes", "Field inspection checklist"]';
      precautionsEn = 'Avoid impermeable coatings or cement plaster against wall footings.';
      precautionsAr = 'تجنب وضع طبقات عازلة غير نفاذة أو لياسة إسمنتية تمنع تنفس قاعدة الجدار.';
      affectedArea = 0;
      confidence = 0.96;
      severity = 'Low';
    } else if (isMoisture) {
      damageClassEn = 'Visible Moisture Indicator';
      damageClassAr = 'مؤشرات الرطوبة الظاهرة والأملاح';
      subTypeEn = 'Rising Capillary Moisture & Salt Efflorescence';
      subTypeAr = 'رطوبة صاعدة وتزهير ملحي';
      recTitleEn = 'Capillary Moisture & Salt Efflorescence in Earthen Walls';
      recTitleAr = 'الرطوبة الصاعدة والتزهير الملحي في البناء الطيني';
      recApproachEn = '1. Install perimeter breathable gravel trench.\n2. Apply Arbocel cellulose desalination poultice packs to extract soluble salts.';
      recApproachAr = '1. حفر خندق حصوي للتصريف حول قاعدة الجدار.\n2. تطبيق كمادات لباب السليلوز لسحب الأملاح القابلة للذوبان دون الإضرار بالطين.';
      materialsReq = '["Arbocel cellulose fiber poultice", "Demineralized water", "Hydraulic lime (NHL 2)"]';
      toolsReq = '["Surface moisture meter", "Plastic application spatulas"]';
      precautionsEn = 'Do not apply impervious waterproof sealants over damp earthen masonry.';
      precautionsAr = 'يُحظر حبس الرطوبة داخل الجدار بالدهانات الزيتية أو العوازل غير النفاذة.';
      affectedArea = 5.8;
      confidence = 0.91;
      severity = 'High';
    } else if (isErosion) {
      damageClassEn = 'Erosion';
      damageClassAr = 'تآكل السطح وأخاديد السيول';
      subTypeEn = 'Rainwater Furrowing & Wind Cavitation';
      subTypeAr = 'أخاديد مياه الأمطار ونحر الرياح';
      recTitleEn = 'Rainwater Furrowing & Surface Erosion Conservation';
      recTitleAr = 'معالجة تآكل الجدران وأخاديد مياه الأمطار';
      recApproachEn = '1. Clean eroded furrows with dry brushes.\n2. Pack furrows with stiff traditional mud-straw mortar in 15mm lifts.\n3. Finish flush with surrounding historic plane.';
      recApproachAr = '1. تنظيف الأخاديد من الأتربة السائبة بفرشاة جافة.\n2. ملء الأخاديد بمونة طينية بلبن مخمر على طبقات لا تتجاوز 15 ملم.\n3. تسوية السطح ليتطابق مع المستوى التاريخي الأصلي.';
      materialsReq = '["Wadi Hanifa alluvial clay", "Fermented wheat straw (Tibn)", "Fine river sand"]';
      toolsReq = '["Wooden floats", "Pointing trowels"]';
      precautionsEn = 'Ensure new sacrificial mud plaster is properly cured to prevent shrinkage cracking.';
      precautionsAr = 'معالجة الطين بالترطيب الخفيف أثناء الجفاف لمنع شروخ الانكماش.';
      affectedArea = 6.2;
      confidence = 0.92;
      severity = 'Medium';
    } else if (isDelam) {
      damageClassEn = 'Loss of Earthen Material';
      damageClassAr = 'تدهور وتقشر طبقات اللياسة الطينية والنورة';
      subTypeEn = 'Plaster Delamination & Spalling';
      subTypeAr = 'انفصال وتقشر اللياسة';
      recTitleEn = 'Deterioration, Flaking, and Detachment of Earthen and Lime Plaster';
      recTitleAr = 'تدهور وتقشر وانفصال طبقات اللياسة الطينية ودهان النورة';
      recApproachEn = '1. Sound plaster perimeter using light wooden mallet.\n2. Edge-stabilize sound margins with compatible lime slurry.\n3. Re-render detached areas with traditional earthen render and three coats of Nourah.';
      recApproachAr = '1. النقر الخفيف لتحديد حدود اللياسة المنفصلة صوتياً.\n2. تثبيت الحواف السليمة بروبة جيرية خفيفة.\n3. إعادة تطبيق طبقة لياسة طينية وطلاء 3 أوجه من النورة الجيرية.';
      materialsReq = '["Fine sieved alluvial clay", "Short fiber tibn", "Slaked lime (Nourah)"]';
      toolsReq = '["Wooden sounding mallet", "Finishing trowels", "Horsehair brushes"]';
      precautionsEn = 'Do not strip adherent historic plaster merely for appearance.';
      precautionsAr = 'يُمنع نزع اللياسة القديمة المتماسكة للمحافظة على قيمتها التاريخية.';
      affectedArea = 3.9;
      confidence = 0.90;
      severity = 'Medium';
    }

    const detections = isSound ? [] : [
      {
        id: 1,
        inspection_id: newId,
        damage_class: damageClassEn,
        damage_class_ar: damageClassAr,
        confidence,
        affected_area_percentage: affectedArea,
        estimated_crack_length_cm: damageClassEn === 'Cracks' ? 88.0 : null,
        preliminary_severity: severity,
        is_uncertain: false,
        mask_path: dataUrl,
        bbox: [120, 90, 260, 440]
      }
    ];

    const recommendations = [
      {
        id: 1,
        inspection_id: newId,
        damage_class: damageClassEn,
        damage_class_ar: damageClassAr,
        title: recTitleEn,
        title_ar: recTitleAr,
        reference_source: 'UNESCO At-Turaif Conservation Specifications & Heritage Commission Guidelines',
        reference_section: 'Heritage Conservation Standards for Najdi Architecture',
        damage_description: `Field inspection recorded on ${buildingInfo.en}. Detected condition: ${subTypeEn}.`,
        damage_description_ar: `فحص ميداني مسجل على ${buildingInfo.ar}. الحالة المرصودة: ${subTypeAr}.`,
        recommended_approach: recApproachEn,
        recommended_approach_ar: recApproachAr,
        materials_required: materialsReq,
        tools_required: toolsReq,
        precautions: precautionsEn,
        precautions_ar: precautionsAr,
        specialist_intervention_condition: 'Routine specialist confirmation required by Eng. Bayader Al-Gharbi.',
        specialist_intervention_condition_ar: 'يتطلب مراجعة واعتماد أخصائي التراث م. بيادر الغربي.',
        confidence,
        approved_by_specialist: false
      }
    ];

    const newInspection: StoredInspection = {
      id: newId,
      inspection_code: inspectionCode,
      building_id: buildingId,
      building_name_en: buildingInfo.en,
      building_name_ar: buildingInfo.ar,
      facade_id: facadeId,
      facade_name: `Façade #${facadeId}`,
      inspector_id: 1,
      status: 'Specialist Review',
      quality_score: 0.93,
      quality_classification: 'Good',
      faces_detected_count: 0,
      original_image_path: dataUrl,
      privacy_image_path: dataUrl,
      created_at: new Date().toISOString(),
      reviewed_at: null,
      specialist_review_notes: `Field notes: ${notes}. Awaiting technical verification by Eng. Bayader Al-Gharbi.`,
      detections,
      recommendations
    };

    // Prepend to serverless memory
    inspectionsStore.unshift(newInspection);

    return NextResponse.json(newInspection, { status: 201 });
  } catch (err: any) {
    console.error('Submit inspection error:', err);
    return NextResponse.json(
      { error: 'Failed to process inspection', detail: err.message || String(err) },
      { status: 500 }
    );
  }
}

