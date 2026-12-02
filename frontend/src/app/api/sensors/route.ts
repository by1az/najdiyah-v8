import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-static';

interface SensorTelemetry {
  id: string;
  code: string;
  building_id: number;
  building_name_ar: string;
  building_name_en: string;
  sensor_type: 'tiltmeter' | 'crack_displacement' | 'masonry_moisture' | 'accelerometer' | 'environmental';
  sensor_type_ar: string;
  sensor_type_en: string;
  location_description_ar: string;
  location_description_en: string;
  current_reading: number;
  unit: string;
  safe_threshold_max: number;
  status: 'normal' | 'warning' | 'critical';
  status_ar: string;
  last_reading_time: string;
  battery_pct: number;
  connection_mode: 'LoRaWAN_Gateway' | 'Simulated_Calibrated_Feed' | 'Direct_REST';
}

const REGISTERED_SENSORS: SensorTelemetry[] = [
  {
    id: 'TILT-SALWA-01',
    code: 'SN-TLT-0824',
    building_id: 1,
    building_name_ar: 'قصر سلوى - البرج الجنوبي',
    building_name_en: 'Salwa Palace - South Bastion',
    sensor_type: 'tiltmeter',
    sensor_type_ar: 'مستشعر ميلان ثنائي المحور (Tiltmeter)',
    sensor_type_en: 'Biaxial High-Precision Geotechnical Tiltmeter',
    location_description_ar: 'الجدار الجنوبي الحامل لكتلة القصر الخماسية الطوابق',
    location_description_en: 'South load-bearing earthen wall of 5-story palace complex',
    current_reading: 0.082,
    unit: 'degrees (°)',
    safe_threshold_max: 0.25,
    status: 'normal',
    status_ar: 'مستقر وضمن الحدود الآمنة',
    last_reading_time: new Date().toISOString(),
    battery_pct: 94,
    connection_mode: 'Simulated_Calibrated_Feed'
  },
  {
    id: 'CRK-SALWA-02',
    code: 'SN-CRK-1109',
    building_id: 1,
    building_name_ar: 'قصر سلوى - بوابة الفناء الملكي',
    building_name_en: 'Salwa Palace - Royal Courtyard Gate',
    sensor_type: 'crack_displacement',
    sensor_type_ar: 'مستشعر اتساع الشروخ (Displacement LVDT)',
    sensor_type_en: 'Calibrated Crack Width Displacement Transducer',
    location_description_ar: 'شريحة إلكترونية رقمية مثبتة على شرخ الفناء الشمالي',
    location_description_en: 'Electronic tell-tale across North courtyard wall fissure',
    current_reading: 1.84,
    unit: 'mm',
    safe_threshold_max: 2.50,
    status: 'normal',
    status_ar: 'مستقر (حركة أقل من 0.05 مم/شهر)',
    last_reading_time: new Date().toISOString(),
    battery_pct: 88,
    connection_mode: 'Simulated_Calibrated_Feed'
  },
  {
    id: 'MST-BATH-01',
    code: 'SN-MST-4420',
    building_id: 4,
    building_name_ar: 'حمام طريف التاريخي',
    building_name_en: 'At-Turaif Historic Bathhouse',
    sensor_type: 'masonry_moisture',
    sensor_type_ar: 'مستشعر رطوبة الجدران والأساسات',
    sensor_type_en: 'Dielectric Masonry Core Moisture Probe',
    location_description_ar: 'عمق 15 سم في أساسات جدار الصحن الشمالي المحاذي لوادي حنيفة',
    location_description_en: '15cm depth in foundation wall adjoining Wadi Hanifa water table',
    current_reading: 14.2,
    unit: '% Volumetric Water Content',
    safe_threshold_max: 18.0,
    status: 'warning',
    status_ar: 'تنبيه: ارتفاع طفيف في الرطوبة بعد الأمطار الأخيرة',
    last_reading_time: new Date().toISOString(),
    battery_pct: 91,
    connection_mode: 'Simulated_Calibrated_Feed'
  },
  {
    id: 'VIB-MOUDHI-01',
    code: 'SN-VIB-3012',
    building_id: 3,
    building_name_ar: 'سبالة موضي',
    building_name_en: 'Subalah of Moudhi',
    sensor_type: 'accelerometer',
    sensor_type_ar: 'مستشعر اهتزازات ثلاثي المحاور (PPV)',
    sensor_type_en: 'Triaxial Structural Health Accelerometer',
    location_description_ar: 'قاعدة الواجهة الجنوبية المطلة على طريق الزوار',
    location_description_en: 'Southern facade base facing visitor circulation path',
    current_reading: 0.42,
    unit: 'mm/s (Peak Particle Velocity)',
    safe_threshold_max: 2.0,
    status: 'normal',
    status_ar: 'ضمن الحدود التراثية الآمنة وفق معيار DIN 4150',
    last_reading_time: new Date().toISOString(),
    battery_pct: 82,
    connection_mode: 'Simulated_Calibrated_Feed'
  },
  {
    id: 'ENV-DIRIYAH-01',
    code: 'SN-ENV-0100',
    building_id: 1,
    building_name_ar: 'محطة الطقس التراثية - حي الطريف',
    building_name_en: 'At-Turaif Micro-climate Weather Station',
    sensor_type: 'environmental',
    sensor_type_ar: 'محطة بيئية للحرارة والرطوبة والرياح',
    sensor_type_en: 'Heritage Microclimate Ambient Station',
    location_description_ar: 'برج الرصد البيئي المركزي في ساحة قصر سلوى',
    location_description_en: 'Central environmental mast in Salwa Palace public plaza',
    current_reading: 28.6,
    unit: '°C (Ambient Temp) / 32% RH',
    safe_threshold_max: 48.0,
    status: 'normal',
    status_ar: 'أجواء مستقرة ومواتية لتنفس الطين',
    last_reading_time: new Date().toISOString(),
    battery_pct: 100,
    connection_mode: 'Simulated_Calibrated_Feed'
  }
];

export async function GET(req: NextRequest) {
  return NextResponse.json({
    status: 'DEMO',
    is_demo: true,
    note_integration: 'DEMO reference definitions only — no field sensor is connected. Real readings are imported on /sensors (CSV / JSON) or polled from a gateway URL the specialist configures.',
    gateway_name: 'NAJDIYAH Structural Health Monitoring Gateway (IoT Module)',
    gateway_name_ar: 'بوابة نَجْدِيّة لاستقبال مستشعرات السلامة الإنشائية (IoT)',
    note_ar: 'جميع بيانات هذه الوحدة موسومة بوضوح كبيانات محاكاة ومعايرة هندسية تجريبية لحين ربط الشبكة الميدانية الرسمية مع هيئة تطوير بوابة الدرعية.',
    note_en: 'All telemetry in this module is clearly tagged as simulated/calibrated engineering data pending official integration with Diriyah Gate Development Authority sensor networks.',
    active_sensors_count: REGISTERED_SENSORS.length,
    sensors: REGISTERED_SENSORS
  });
}

export async function POST(req: NextRequest) {
  // Readings are stored in the browser (IndexedDB) of the specialist; this static endpoint does not
  // persist anything, so it says so instead of pretending to queue the data.
  try {
    await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }
  return NextResponse.json(
    {
      status: 'Not stored',
      message: 'This deployment has no server-side sensor store. Import readings on /sensors (CSV/JSON) or expose them on a gateway URL that /sensors polls.',
      expected_schema: [{ sensor_code: 'MST-01', ts: '2026-12-03T10:00:00Z', value: 52.4 }]
    },
    { status: 501 }
  );
}
