/**
 * IoT structural-health sensors — integration layer.
 * RASD validates incoming readings (sensor known, timestamp, numeric, physically plausible),
 * DALEEL stores them per building / sensor location, flags abnormal readings and alerts the
 * specialist. Readings arrive by file import (CSV / JSON) or by polling a gateway URL the user
 * configures (HTTP GET returning JSON). DEMO readings are labelled and never raise alerts.
 */
import { db, SensorRecord, SensorReadingRecord } from './storage/db';
import { raiseAlert } from './agents/daleel';

export const SENSOR_TYPES: Record<SensorRecord['type'], { ar: string; en: string; unit: string; range: [number, number] }> = {
  moisture: { ar: 'رطوبة المادة / الجو', en: 'Moisture', unit: '%', range: [0, 100] },
  temperature: { ar: 'درجة الحرارة', en: 'Temperature', unit: '°C', range: [-30, 80] },
  crack_width: { ar: 'اتساع الشق', en: 'Crack width', unit: 'mm', range: [0, 100] },
  tilt: { ar: 'ميلان الجدار', en: 'Wall tilt', unit: '°', range: [-30, 30] },
  vibration: { ar: 'الاهتزاز (سرعة الجسيمات)', en: 'Vibration (PPV)', unit: 'mm/s', range: [0, 200] }
};

export interface IncomingReading { sensor_code: string; ts: string; value: number }

export function parseReadings(text: string): IncomingReading[] {
  const t = text.trim();
  if (t.startsWith('[') || t.startsWith('{')) {
    const j = JSON.parse(t);
    const arr = Array.isArray(j) ? j : j.readings || [];
    return arr.map((r: any) => ({ sensor_code: String(r.sensor_code ?? r.code ?? r.sensor), ts: String(r.ts ?? r.timestamp ?? r.time), value: Number(r.value) }));
  }
  return t.split(/\r?\n/).map((l) => l.split(/[,;\t]/).map((x) => x.trim())).filter((c) => c.length >= 3 && !isNaN(Number(c[2])))
    .map((c) => ({ sensor_code: c[0], ts: c[1], value: Number(c[2]) }));
}

export interface IngestReport { accepted: number; rejected: { row: IncomingReading; reason: string }[]; alerts: number }

/** RASD validation + storage + DALEEL threshold / spike evaluation. */
export async function ingestReadings(rows: IncomingReading[]): Promise<IngestReport> {
  const sensors = await db.sensors.toArray();
  const byCode = new Map(sensors.map((s) => [s.code, s]));
  const rep: IngestReport = { accepted: 0, rejected: [], alerts: 0 };
  const toAdd: SensorReadingRecord[] = [];
  for (const r of rows) {
    const s = byCode.get(r.sensor_code);
    const d = new Date(r.ts);
    if (!s) { rep.rejected.push({ row: r, reason: 'مستشعر غير مسجل' }); continue; }
    if (isNaN(d.getTime())) { rep.rejected.push({ row: r, reason: 'طابع زمني غير صالح' }); continue; }
    if (d.getTime() > Date.now() + 5 * 60000) { rep.rejected.push({ row: r, reason: 'طابع زمني في المستقبل' }); continue; }
    const [lo, hi] = SENSOR_TYPES[s.type].range;
    if (!Number.isFinite(r.value) || r.value < lo || r.value > hi) { rep.rejected.push({ row: r, reason: `قيمة خارج النطاق الفيزيائي (${lo}..${hi} ${s.unit})` }); continue; }
    toAdd.push({ sensor_id: s.id!, ts: d.toISOString(), value: r.value, is_demo: s.is_demo });
  }
  if (toAdd.length) await db.sensorReadings.bulkAdd(toAdd);
  rep.accepted = toAdd.length;
  for (const s of sensors) {
    if (s.is_demo || !toAdd.some((r) => r.sensor_id === s.id)) continue;
    const latest = toAdd.filter((r) => r.sensor_id === s.id).sort((a, b) => b.ts.localeCompare(a.ts))[0];
    const st = evaluate(s, latest.value);
    if (st !== 'normal') {
      const id = await raiseAlert({
        building_id: s.building_id, origin: 'sensor', level: st === 'alarm' ? 'critical' : 'warning',
        title_ar: `قراءة ${SENSOR_TYPES[s.type].ar} (${s.code}) = ${latest.value} ${s.unit} تتجاوز الحد المحدد`,
        title_en: `${SENSOR_TYPES[s.type].en} ${s.code} = ${latest.value} ${s.unit} beyond threshold`,
        detail_ar: `الموقع: ${s.location_ar}. تستدعي القراءة مراجعة المختص والتحقق من سلامة المستشعر.`,
        ref: { type: 'sensor', id: s.id! }
      });
      if (id) rep.alerts++;
    }
  }
  return rep;
}

export function evaluate(s: SensorRecord, v: number): 'normal' | 'warning' | 'alarm' {
  if (s.alarm_above !== undefined && s.alarm_above !== null && v >= s.alarm_above) return 'alarm';
  if (s.warn_above !== undefined && s.warn_above !== null && v >= s.warn_above) return 'warning';
  if (s.warn_below !== undefined && s.warn_below !== null && v <= s.warn_below) return 'warning';
  return 'normal';
}

/** Abrupt changes: robust z-score of successive differences ≥ 4. */
export function spikes(readings: SensorReadingRecord[]): Set<number> {
  const out = new Set<number>();
  if (readings.length < 6) return out;
  const d = readings.slice(1).map((r, i) => r.value - readings[i].value);
  const med = [...d].sort((a, b) => a - b)[Math.floor(d.length / 2)];
  const mad = [...d.map((x) => Math.abs(x - med))].sort((a, b) => a - b)[Math.floor(d.length / 2)] * 1.4826 || 1e-9;
  d.forEach((x, i) => { if (Math.abs((x - med) / mad) >= 4) out.add(readings[i + 1].id!); });
  return out;
}

/** Fetches readings from a gateway URL configured by the user (HTTP GET → JSON array). */
export async function pollGateway(url: string): Promise<IngestReport> {
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`البوابة أعادت ${res.status}`);
  return ingestReadings(parseReadings(await res.text()));
}

/** DEMO dataset: clearly labelled synthetic sensors & readings for trying the interface. */
export async function loadDemoSensors(buildingId: number): Promise<void> {
  const now = Date.now();
  const defs: Omit<SensorRecord, 'id' | 'created_at'>[] = [
    { building_id: buildingId, code: `DEMO-MST-${buildingId}`, type: 'moisture', unit: '%', location_ar: 'DEMO — قاعدة الواجهة الشمالية (مثبت سطحياً)', mounting: 'surface_removable', warn_above: 60, alarm_above: 75, connection: 'demo', is_demo: true },
    { building_id: buildingId, code: `DEMO-CRK-${buildingId}`, type: 'crack_width', unit: 'mm', location_ar: 'DEMO — شق الواجهة الشرقية (مقياس قابل للإزالة)', mounting: 'surface_removable', warn_above: 2, alarm_above: 3, connection: 'demo', is_demo: true },
    { building_id: buildingId, code: `DEMO-TLT-${buildingId}`, type: 'tilt', unit: '°', location_ar: 'DEMO — أعلى الجدار الغربي', mounting: 'surface_removable', warn_above: 0.3, alarm_above: 0.5, connection: 'demo', is_demo: true }
  ];
  for (const d of defs) {
    if (await db.sensors.where('code').equals(d.code).count()) continue;
    const id = Number(await db.sensors.add({ ...d, created_at: new Date().toISOString() }));
    const rows: SensorReadingRecord[] = [];
    for (let h = 72; h >= 0; h -= 2) {
      const t = now - h * 3600000;
      const base = d.type === 'moisture' ? 48 + 6 * Math.sin(h / 8) : d.type === 'crack_width' ? 1.2 + (72 - h) * 0.004 : 0.1 + 0.02 * Math.sin(h / 5);
      rows.push({ sensor_id: id, ts: new Date(t).toISOString(), value: Math.round(base * 100) / 100, is_demo: true });
    }
    await db.sensorReadings.bulkAdd(rows);
  }
}
