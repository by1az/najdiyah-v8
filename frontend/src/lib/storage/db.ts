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
import { analyzeSeverityAndZoning } from '../agents/mizan';
import { retrieveConservationGuidance } from '../agents/riwaq';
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
  gps_lat?: number;
  gps_lng?: number;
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

class NajdiyahDatabase extends Dexie {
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
    const sev = analyzeSeverityAndZoning(dets, W, H, null);
    const classes = Array.from(new Set(dets.map((d: any) => d.damage_class))) as string[];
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
      privacy: { faces_detected_count: 0, verification_passed: false, method_ar: 'صورة أرشيفية منشورة، لم تمر على وكيل ستر' },
      scale: sev.scale,
      engine: s.engine,
      mean_confidence: dets.length ? Math.round((dets.reduce((a: number, d: any) => a + d.confidence, 0) / dets.length) * 100) / 100 : null,
      recommendations: (classes.length ? classes : ['Sound Heritage Surface']).map((c) => retrieveConservationGuidance(c)),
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
