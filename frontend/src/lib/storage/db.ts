/**
 * Browser storage for Najdiyah (IndexedDB via Dexie). The site needs no backend:
 * buildings, inspections, specialist reviews and the audit trail live here.
 *
 * Seed inspections (inspections_seed.json) are REAL outputs of the V5 model on the
 * At-Turaif photos shipped with the site (scripts/build_frontend_seed.py). They are
 * marked as awaiting specialist review because model detections are candidates.
 */
import Dexie, { Table } from 'dexie';
import { damageKey } from '../damageKey';
import buildingsSeed from '../data/buildings_seed.json';
import inspectionsSeed from '../data/inspections_seed.json';
import { assessDamageAndRecommend } from '../agents/riwaq';
import { drawDetections } from '../agents/baseerah';

export interface BuildingRecord {
  id: number;
  code: string;
  name_ar: string;
  name_en: string;
  district_ar: string;
  district_en: string;
  lat: number;
  lng: number;
  architectural_description?: string;
  current_condition?: string;
  responsible_specialist?: string;
  created_at?: string;
  significance_ar?: string;
  significance_en?: string;
  historical_period_ar?: string;
  construction_technique_ar?: string;
}

export interface InspectionRecord {
  id?: number;
  code: string;
  building_id: number;
  inspector_name?: string;
  created_at: string;
  updated_at?: string;
  status: string;
  damage_level?: string;
  damage_level_ar?: string;
  affected_area_percentage?: number;
  image_data_url?: string;     // anonymised photo (data URL) for user inspections
  image_url?: string;          // static photo URL for seed inspections
  mask_data_url?: string;
  image_width?: number;
  image_height?: number;
  detections?: any[];
  quality_metrics?: any;
  quality?: any;
  privacy?: { faces_detected_count: number; verification_passed: boolean; method_ar: string };
  scale?: any;
  engine?: string;
  mean_confidence?: number | null;
  recommendations?: any[];
  specialist_review?: { action: string; notes: string; reviewer: string; at: string };
  intake?: any;                // رَصْد | RASD intake completeness
  qa?: any;                    // رِواق | RIWAQ consistency check (stored by the former ITQAN stage before the DALEEL change)
  daleel?: any;                // دَليل | DALEEL geo/twin link, comparison with the previous inspection, alerts
  source?: 'upload' | 'vision' | 'drone' | 'offline_sync'; // how the photo reached RASD
  stages?: any[];              // نَواة | NAWA stage states of the run that produced this record
  gps_lat?: number;
  gps_lng?: number;
  facade_id?: number;          // building.id * 10 + 1..4 (N/E/S/W) — façade photographed
  facade_orientation?: string; // 'North' | 'East' | 'South' | 'West'
  is_seed?: boolean;
  notes?: string;
}

export interface AuditLogRecord {
  id?: number;
  entity_type: string;
  entity_id: number;
  action: string;
  performed_by: string;
  previous_state?: string;
  new_state?: string;
  remarks?: string;
  timestamp: string;
}

const SEED_VERSION = 'v5-real-model-2026-11-29-key';

/** Thermal scan analysed by BASEERAH (thermal module) and interpreted by RIWAQ. */
export interface ThermalScanRecord {
  id?: number;
  building_id: number;
  inspection_id?: number;
  facade_id?: number;
  created_at: string;
  /** radiometric = real temperature matrix; scaled = thermal image + scale entered from the camera;
   *  relative = thermal image without temperatures; simulated = DEMO pseudo-thermal (not a reading) */
  source: 'radiometric' | 'scaled' | 'relative' | 'simulated';
  captured_via: 'vision' | 'upload';
  file_name?: string;
  image_data_url: string;         // false-colour rendering shown in the UI
  width: number;
  height: number;
  palette?: string;
  scale_c?: { min: number; max: number } | null;
  stats: any;
  anomalies: any[];
  interpretation?: any;           // RIWAQ
  is_demo: boolean;
  notes?: string;
}

export interface SensorRecord {
  id?: number;
  building_id: number;
  code: string;
  type: 'moisture' | 'temperature' | 'crack_width' | 'tilt' | 'vibration';
  unit: string;
  location_ar: string;
  facade_id?: number;
  mounting: 'surface_removable' | 'non_contact' | 'embedded_with_approval';
  approval_ref?: string;
  warn_above?: number;
  alarm_above?: number;
  warn_below?: number;
  connection: 'file_import' | 'http_ingest' | 'demo';
  is_demo: boolean;
  created_at: string;
}

export interface SensorReadingRecord {
  id?: number;
  sensor_id: number;
  ts: string;
  value: number;
  is_demo: boolean;
}

/** Imported non-destructive-testing / remote-sensing data (LiDAR, GPR, UT, drone, multispectral, InSAR). */
export interface NdtRecord {
  id?: number;
  building_id: number;
  kind: 'lidar' | 'gpr' | 'ultrasonic' | 'multispectral' | 'insar';
  created_at: string;
  captured_at?: string;
  file_name: string;
  operator?: string;
  device?: string;
  summary: any;
  data?: any;                     // parsed, size-bounded payload (e.g. Float32Array of points)
  is_demo: boolean;
  notes?: string;
}

export interface AlertRecord {
  id?: number;
  building_id: number;
  created_at: string;
  agent: 'DALEEL';
  origin: 'inspection' | 'thermal' | 'sensor' | 'lidar' | 'temporal';
  level: 'info' | 'warning' | 'critical';
  title_ar: string;
  title_en: string;
  detail_ar?: string;
  ref?: { type: string; id: number };
  status: 'open' | 'acknowledged';
  acknowledged_by?: string;
  acknowledged_at?: string;
  is_demo?: boolean;
}

export interface VisionSessionRecord {
  id?: number;
  building_id: number;
  started_at: string;
  ended_at?: string;
  source: 'camera' | 'image' | 'video';
  inspection_ids: number[];
  thermal_ids: number[];
  scans: number;
  alerts: number;
  gps?: { lat: number; lng: number } | null;
}

class NajdiyahDatabase extends Dexie {
  thermalScans!: Table<ThermalScanRecord, number>;
  sensors!: Table<SensorRecord, number>;
  sensorReadings!: Table<SensorReadingRecord, number>;
  ndt!: Table<NdtRecord, number>;
  alerts!: Table<AlertRecord, number>;
  visionSessions!: Table<VisionSessionRecord, number>;
  buildings!: Table<BuildingRecord, number>;
  inspections!: Table<InspectionRecord, number>;
  auditLogs!: Table<AuditLogRecord, number>;
  meta!: Table<{ key: string; value: string }, string>;

  constructor() {
    super('NajdiyahHeritageDB');
    this.version(1).stores({
      buildings: '++id, code, name_ar, district_ar',
      inspections: '++id, code, building_id, created_at, status, damage_level'
    });
    this.version(2).stores({
      buildings: '++id, code, name_ar, district_ar',
      inspections: '++id, code, building_id, created_at, status, damage_level',
      auditLogs: '++id, entity_type, entity_id, timestamp',
      meta: 'key'
    });
    // v3: thermal imaging, IoT sensors, imported NDT data, DALEEL alerts, NAJDIYAH VISION sessions
    this.version(3).stores({
      buildings: '++id, code, name_ar, district_ar',
      inspections: '++id, code, building_id, created_at, status, damage_level',
      auditLogs: '++id, entity_type, entity_id, timestamp',
      meta: 'key',
      thermalScans: '++id, building_id, inspection_id, created_at',
      sensors: '++id, building_id, code, type',
      sensorReadings: '++id, sensor_id, ts, [sensor_id+ts]',
      ndt: '++id, building_id, kind, created_at',
      alerts: '++id, building_id, created_at, status, origin',
      visionSessions: '++id, building_id, started_at'
    });
  }
}

export const db = new NajdiyahDatabase();

function buildSeedInspections(): InspectionRecord[] {
  return (inspectionsSeed as any[]).map((s) => {
    const W = s.image_width, H = s.image_height;
    const dets = (s.detections || []).map((d: any, i: number) => {
      const [, , w, h] = d.bbox;
      return {
        id: `D-${i + 1}`,
        damage_class: d.damage_class,
        damage_class_ar: d.damage_class_ar,
        bbox: d.bbox,
        confidence: d.confidence,
        affected_area_percentage: Math.round(((w * h) / (W * H)) * 1000) / 10,
        earthen_fraction: d.earthen_fraction,
        is_uncertain: d.confidence < 0.5,
        uncertainty_note_ar: d.confidence < 0.5 ? 'ثقة منخفضة: اكتشاف مرشح يحتاج تأكيد المختص' : 'اكتشاف آلي يحتاج اعتماد المختص',
        color: damageKey('Cracks').color
      };
    });
    const { severity: sev, recommendations } = assessDamageAndRecommend(dets, W, H, null);
    return {
      id: s.id,
      code: s.code,
      building_id: s.building_id,
      inspector_name: 'سجل أرشيفي (صور الموقع)',
      created_at: s.created_at,
      status: dets.length ? 'Specialist Review' : 'Reviewed',
      damage_level: sev.overall_severity === 'None' ? 'Low' : sev.overall_severity,
      damage_level_ar: sev.overall_severity_ar,
      affected_area_percentage: sev.aggregate_metrics.total_affected_area_percentage,
      image_url: s.image_url,
      image_width: W,
      image_height: H,
      detections: sev.analyzed_detections,
      quality: s.quality,
      quality_metrics: s.quality?.metrics,
      privacy: { faces_detected_count: 0, verification_passed: false, method_ar: 'صورة أرشيفية منشورة، لم تمر على خطوة الخصوصية في رَصْد' },
      scale: sev.scale,
      engine: s.engine,
      mean_confidence: dets.length ? Math.round((dets.reduce((a: number, d: any) => a + d.confidence, 0) / dets.length) * 100) / 100 : null,
      recommendations,
      is_seed: true,
      notes: 'نتيجة فعلية لنموذج V5 على صورة أرشيفية من حي الطريف'
    } as InspectionRecord;
  });
}

let seeding: Promise<void> | null = null;

/** Seeds buildings and the model-generated archive inspections once per seed version. */
export function ensureSeeded(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (!seeding) {
    seeding = (async () => {
      const current = await db.meta.get('seed_version');
      if (current?.value === SEED_VERSION) return;
      await db.transaction('rw', db.buildings, db.inspections, db.meta, async () => {
        await db.buildings.clear();
        await db.buildings.bulkAdd((buildingsSeed as any[]).map((b, idx) => ({
          id: b.id || idx + 1,
          code: b.code,
          name_ar: b.name_ar,
          name_en: b.name_en,
          district_ar: 'حي الطريف، الدرعية',
          district_en: b.district || 'At-Turaif District, Diriyah',
          lat: Number(b.lat),
          lng: Number(b.lng),
          architectural_description: b.architectural_description,
          current_condition: b.current_condition,
          responsible_specialist: b.responsible_specialist,
          created_at: b.created_at,
          historical_period_ar: 'الدولة السعودية الأولى (القرن 18)',
          construction_technique_ar: 'مداميك اللبن الطيني وقواعد الحجر الجيري وأسقف الأثل وجريد النخل'
        })));
        // replace old seed records and anything produced by the former rule-based (simulated)
        // engine, which stored no `engine` field; keep the user's inspections analysed by the model
        const old = await db.inspections.filter((i) => !!i.is_seed || !i.engine).primaryKeys();
        await db.inspections.bulkDelete(old as number[]);
        await db.inspections.bulkPut(buildSeedInspections());
        await db.meta.put({ key: 'seed_version', value: SEED_VERSION });
      });
    })().then(() => { generateSeedMasks(); }).catch((err) => {
      seeding = null;
      console.warn('IndexedDB seed failed:', err);
    });
  }
  return seeding;
}

export async function addAuditLog(entity_type: string, entity_id: number, action: string, performed_by: string, remarks?: string, previous_state?: string, new_state?: string) {
  await db.auditLogs.add({ entity_type, entity_id, action, performed_by, remarks, previous_state, new_state, timestamp: new Date().toISOString() });
}

/** Draws the model's detection boxes on each archive photo once, in the background. */
async function generateSeedMasks() {
  const todo = await db.inspections.filter((i) => !!i.is_seed && !i.mask_data_url && (i.detections || []).length > 0).toArray();
  for (const r of todo) {
    try {
      const img = await new Promise<HTMLImageElement>((res, rej) => {
        const im = new Image();
        im.onload = () => res(im);
        im.onerror = rej;
        im.src = r.image_url!;
      });
      const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
      const W = Math.round(img.naturalWidth * k), H = Math.round(img.naturalHeight * k);
      const scaled = (r.detections || []).map((d: any) => ({ ...d, bbox: d.bbox.map((v: number) => v * k) }));
      await db.inspections.update(r.id!, { mask_data_url: drawDetections(img, W, H, scaled) });
    } catch (err) {
      console.warn('seed mask skipped', r.code, err);
    }
  }
}
