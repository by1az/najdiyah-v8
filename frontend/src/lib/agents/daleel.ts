/**
 * AGENT 5: دَليل | DALEEL — Geo-linking, Digital Twin, Timeline & Alerts
 * NAJDIYAH Intelligence Network | منظومة نَجْدِيّة الذكية
 *
 * Stage 5 of the NAWA pipeline (replaces the former ITQAN stage: its consistency checks now run
 * inside RIWAQ and the hand-off to the specialist is assembled by NAWA).
 *
 *  - linkInspection(): ties a new inspection to its building location (GPS or the registry point),
 *    to the façade of the building's digital twin, and compares it with the building's previous
 *    inspection (new / increased / unchanged / decreased / not observed).
 *  - buildTimeline(): the per-building time record used by the temporal monitoring page —
 *    damage tracks across inspections, a condition index, its trend and (with ≥ 3 inspections)
 *    an ANALYTICAL projection that is always labelled as a forecast, never as an observation.
 *  - raiseAlert(): DALEEL is the only agent that issues alerts to the specialist.
 *
 * Comparisons between photos are indicative: two photos may frame different parts of a wall,
 * so every comparison result carries that caveat and nothing is approved automatically.
 */
import type { InspectionRecord, AlertRecord } from '../storage/db';
import { db } from '../storage/db';
import {
  placeInspectionDamages,
  compareInspections,
  severityRank,
  facadeKeyFrom,
  FACADE_BY_KEY,
  PlacedDamage,
  effectiveAreaPct
} from '../twin/damageTwin';
import { getDamageClass } from '../damageColors';

export type TrackStatus = 'new' | 'increased' | 'unchanged' | 'decreased' | 'not_observed';

export const TRACK_LABELS: Record<TrackStatus, { ar: string; en: string; color: string }> = {
  new: { ar: 'ضرر جديد', en: 'New', color: '#DC2626' },
  increased: { ar: 'ازدادت شدته أو مساحته', en: 'Increased', color: '#EA580C' },
  unchanged: { ar: 'دون تغير ملحوظ', en: 'Unchanged', color: '#C69214' },
  decreased: { ar: 'انخفض (قد يكون بعد معالجة أو اختلاف تأطير)', en: 'Decreased', color: '#2A9D8F' },
  not_observed: { ar: 'لم يُرصد في الفحص الأحدث', en: 'Not observed in latest', color: '#64748B' }
};

/** Area increase (percentage points) above which a persisting damage counts as "increased". */
const AREA_INCREASE_PP = 1;
const AREA_INCREASE_REL = 0.25;

function asPlaceable(r: InspectionRecord): any {
  return {
    ...r,
    id: r.id,
    inspection_code: r.code,
    detections: (r.detections || []).map((d: any, idx: number) => ({
      ...d,
      id: typeof d.id === 'number' ? d.id : (r.id as number) * 1000 + idx + 1,
      affected_area_percentage: effectiveAreaPct(d)
    }))
  };
}

export function placeRecord(r: InspectionRecord): PlacedDamage[] {
  return placeInspectionDamages(asPlaceable(r));
}

function classifyChange(cur: PlacedDamage, prev: PlacedDamage): TrackStatus {
  const a1 = Number(cur.detection.affected_area_percentage ?? 0);
  const a0 = Number(prev.detection.affected_area_percentage ?? 0);
  const s1 = severityRank(cur.detection.preliminary_severity);
  const s0 = severityRank(prev.detection.preliminary_severity);
  if (s1 > s0 || (a1 - a0 >= AREA_INCREASE_PP && (a0 === 0 || (a1 - a0) / a0 >= AREA_INCREASE_REL))) return 'increased';
  if (s1 < s0 || (a0 - a1 >= AREA_INCREASE_PP && (a1 === 0 || (a0 - a1) / Math.max(a1, 0.01) >= AREA_INCREASE_REL))) return 'decreased';
  return 'unchanged';
}

export interface DaleelComparison {
  previous_inspection_id: number;
  previous_code: string;
  previous_date: string;
  counts: Record<TrackStatus, number>;
  items: { key: string; status: TrackStatus; class_en: string; class_ar: string; zone: string; area_delta_pp?: number }[];
  caveat_ar: string;
}

export interface DaleelResult {
  geo: { lat: number; lng: number; source: 'gps' | 'building_registry' };
  twin: { facade: string | null; facade_recorded: boolean; placed: number; note_ar: string };
  comparison: DaleelComparison | null;
  alerts: { level: AlertRecord['level']; title_ar: string; title_en: string; detail_ar?: string }[];
  timeline_position: number; // 1-based index of this inspection in the building's time record
}

/** Compare two inspection records of the same building (current newer than previous). */
export function compareRecords(current: InspectionRecord, previous: InspectionRecord): DaleelComparison {
  const cur = placeRecord(current);
  const prev = placeRecord(previous);
  const cmp = compareInspections(cur, prev);
  const counts: Record<TrackStatus, number> = { new: 0, increased: 0, unchanged: 0, decreased: 0, not_observed: 0 };
  const items = cmp.map((c) => {
    const status: TrackStatus =
      c.status === 'new' ? 'new' : c.status === 'not_observed' ? 'not_observed' : classifyChange(c.placed, c.counterpart!);
    counts[status]++;
    const cls = getDamageClass(c.placed.detection.damage_class);
    return {
      key: c.placed.key,
      status,
      class_en: cls.nameEn,
      class_ar: cls.nameAr,
      zone: c.placed.zoneCode,
      area_delta_pp: c.areaDelta
    };
  });
  return {
    previous_inspection_id: previous.id as number,
    previous_code: previous.code,
    previous_date: previous.created_at,
    counts,
    items,
    caveat_ar:
      'مقارنة تقريبية حسب الواجهة والنوع والموضع في الصورة؛ قد يختلف تأطير الصورتين، لذا تستدعي النتائج تحقق المختص.'
  };
}

/** DALEEL stage of the pipeline. Reads the building's earlier inspections from IndexedDB. */
export async function linkInspection(
  record: InspectionRecord,
  building?: { lat: number; lng: number } | null
): Promise<DaleelResult> {
  const geo =
    typeof record.gps_lat === 'number' && typeof record.gps_lng === 'number'
      ? { lat: record.gps_lat, lng: record.gps_lng, source: 'gps' as const }
      : { lat: building?.lat ?? 0, lng: building?.lng ?? 0, source: 'building_registry' as const };

  const facadeKey = facadeKeyFrom(record.facade_id ?? null, record.facade_orientation ?? null);
  const placed = placeRecord({ ...record, id: record.id ?? -1 });

  const earlier = (await db.inspections.where('building_id').equals(record.building_id).toArray())
    .filter((r) => r.id !== record.id && (r.created_at || '') < record.created_at)
    .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
  // prefer the latest earlier inspection of the same façade, else the latest of the building
  const prev =
    (facadeKey && earlier.find((r) => facadeKeyFrom(r.facade_id ?? null, r.facade_orientation ?? null) === facadeKey)) ||
    earlier[0];
  const comparison = prev ? compareRecords({ ...record, id: record.id ?? -1 }, prev) : null;

  const alerts: DaleelResult['alerts'] = [];
  const urgent = placed.filter((p) => severityRank(p.detection.preliminary_severity) >= 2);
  if (comparison) {
    const newUrgent = comparison.items.filter(
      (i) => i.status === 'new' && urgent.some((u) => u.key === i.key)
    ).length;
    if (newUrgent > 0)
      alerts.push({
        level: 'critical',
        title_ar: `${newUrgent} ضرر جديد بشدة مرتفعة أو حرجة منذ الفحص ${comparison.previous_code}`,
        title_en: `${newUrgent} new high/critical damage since ${comparison.previous_code}`,
        detail_ar: comparison.caveat_ar
      });
    if (comparison.counts.increased > 0)
      alerts.push({
        level: 'warning',
        title_ar: `${comparison.counts.increased} ضرر ازدادت شدته أو مساحته مقارنة بالفحص السابق`,
        title_en: `${comparison.counts.increased} damage increased since the previous inspection`,
        detail_ar: comparison.caveat_ar
      });
  } else if (urgent.length > 0) {
    alerts.push({
      level: 'warning',
      title_ar: `${urgent.length} ضرر بشدة مرتفعة أو حرجة في أول فحص مسجل لهذا المبنى`,
      title_en: `${urgent.length} high/critical damage in the building's first recorded inspection`
    });
  }

  return {
    geo,
    twin: {
      facade: facadeKey,
      facade_recorded: !!facadeKey,
      placed: placed.length,
      note_ar: facadeKey
        ? `أُسقطت الأضرار على ${FACADE_BY_KEY[facadeKey].nameAr} في التوأم الرقمي`
        : 'لم تُحدد الواجهة؛ تظهر الأضرار على الواجهة الأمامية كموضع تقديري'
    },
    comparison,
    alerts,
    timeline_position: earlier.length + 1
  };
}

/** Stores DALEEL alerts (skips identical open alerts for the same reference). */
export async function raiseAlert(a: Omit<AlertRecord, 'id' | 'status' | 'created_at' | 'agent'>): Promise<number | null> {
  try {
    if (a.ref) {
      const dup = await db.alerts
        .where('building_id')
        .equals(a.building_id)
        .filter((x) => x.status === 'open' && x.ref?.type === a.ref!.type && x.ref?.id === a.ref!.id && x.title_ar === a.title_ar)
        .count();
      if (dup) return null;
    }
    return Number(await db.alerts.add({ ...a, agent: 'DALEEL', status: 'open', created_at: new Date().toISOString() }));
  } catch (e) {
    console.warn('DALEEL alert not stored', e);
    return null;
  }
}

// ───────────────────────────── Timeline (temporal monitoring) ─────────────────────────────

export interface TrackPoint {
  inspection_id: number;
  code: string;
  date: string;
  area_pct: number;
  severity: string;
  key: string;
}

export interface DamageTrack {
  id: string;
  class_en: string;
  class_ar: string;
  color: string;
  facade: string;
  zone: string;
  points: TrackPoint[];
  status: TrackStatus; // status at the latest inspection
}

export interface ConditionPoint {
  inspection_id: number;
  code: string;
  date: string;
  index: number; // 0..100, higher = worse (observed)
  damages: number;
}

export interface Forecast {
  available: boolean;
  reason_ar?: string;
  slope_per_month?: number;
  r2?: number;
  /** fit quality of the linear trend: weak (R² < 0.5), moderate (< 0.8) or good */
  reliability?: 'weak' | 'moderate' | 'good';
  projections?: { months: number; index: number }[];
  disclaimer_ar: string;
}

export interface BuildingTimeline {
  inspections: InspectionRecord[];
  tracks: DamageTrack[];
  condition: ConditionPoint[];
  trend: { direction: 'worsening' | 'improving' | 'stable' | 'insufficient'; delta?: number };
  forecast: Forecast;
  counts: Record<TrackStatus, number>;
}

const SEV_WEIGHT = [1, 2, 3, 4];

/** Observed condition index of one inspection: severity-weighted damage share, capped to 100. */
export function conditionIndex(r: InspectionRecord): number {
  const ds = (r.detections || []).filter((d: any) => d.review_status !== 'rejected');
  const raw = ds.reduce(
    (s: number, d: any) => s + SEV_WEIGHT[severityRank(d.preliminary_severity)] * Math.max(0.5, effectiveAreaPct(d)),
    0
  );
  return Math.min(100, Math.round(raw * 10) / 10);
}

export function buildTimeline(records: InspectionRecord[]): BuildingTimeline {
  const ins = [...records].sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''));
  const tracks: DamageTrack[] = [];
  let open: { track: DamageTrack; last: PlacedDamage }[] = [];
  let n = 0;

  for (const r of ins) {
    const placed = placeRecord(r);
    const prevPlaced = open.map((o) => o.last);
    const cmp = compareInspections(placed, prevPlaced);
    const nextOpen: typeof open = [];
    for (const c of cmp) {
      if (c.status === 'not_observed') {
        const o = open.find((x) => x.last.key === c.placed.key);
        if (o) o.track.status = 'not_observed';
        continue;
      }
      const pt: TrackPoint = {
        inspection_id: r.id as number,
        code: r.code,
        date: r.created_at,
        area_pct: Number(c.placed.detection.affected_area_percentage ?? 0),
        severity: c.placed.detection.preliminary_severity,
        key: c.placed.key
      };
      if (c.status === 'persisting' && c.counterpart) {
        const o = open.find((x) => x.last.key === c.counterpart!.key)!;
        o.track.points.push(pt);
        o.track.status = classifyChange(c.placed, c.counterpart);
        nextOpen.push({ track: o.track, last: c.placed });
      } else {
        const cls = getDamageClass(c.placed.detection.damage_class);
        const t: DamageTrack = {
          id: `T${++n}`,
          class_en: cls.nameEn,
          class_ar: cls.nameAr,
          color: cls.hex,
          facade: c.placed.facade,
          zone: c.placed.zoneCode,
          points: [pt],
          status: 'new'
        };
        tracks.push(t);
        nextOpen.push({ track: t, last: c.placed });
      }
    }
    // tracks not matched this time stay "not observed" but keep their last position for later matching
    for (const o of open) if (!nextOpen.some((x) => x.track === o.track)) nextOpen.push(o);
    open = nextOpen;
  }

  // tracks first seen before the latest inspection and never re-observed afterwards
  const latestId = ins[ins.length - 1]?.id;
  for (const t of tracks) {
    const lastPt = t.points[t.points.length - 1];
    if (lastPt.inspection_id !== latestId) t.status = 'not_observed';
    else if (t.points.length === 1 && ins.length > 1) t.status = 'new';
  }

  const condition: ConditionPoint[] = ins.map((r) => ({
    inspection_id: r.id as number,
    code: r.code,
    date: r.created_at,
    index: conditionIndex(r),
    damages: (r.detections || []).filter((d: any) => d.review_status !== 'rejected').length
  }));

  let trend: BuildingTimeline['trend'] = { direction: 'insufficient' };
  if (condition.length >= 2) {
    const d = condition[condition.length - 1].index - condition[0].index;
    trend = { direction: d > 2 ? 'worsening' : d < -2 ? 'improving' : 'stable', delta: Math.round(d * 10) / 10 };
  }

  const counts: Record<TrackStatus, number> = { new: 0, increased: 0, unchanged: 0, decreased: 0, not_observed: 0 };
  tracks.forEach((t) => counts[t.status]++);

  return { inspections: ins, tracks, condition, trend, forecast: forecastCondition(condition), counts };
}

const DISCLAIMER =
  'توقع تحليلي مبني على اتجاه خطي لمؤشر الحالة المرصود، وليس حقيقة مؤكدة؛ لا يأخذ في الحسبان الأمطار أو المعالجات أو اختلاف تأطير الصور، ويستدعي تقييم المختص.';

/** Linear least-squares projection of the condition index — only with ≥ 3 inspections over ≥ 30 days. */
export function forecastCondition(points: ConditionPoint[]): Forecast {
  if (points.length < 3)
    return { available: false, reason_ar: 'يلزم ثلاثة فحوصات على الأقل لهذا المبنى لإجراء تحليل استشرافي.', disclaimer_ar: DISCLAIMER };
  const t0 = new Date(points[0].date).getTime();
  const xs = points.map((p) => (new Date(p.date).getTime() - t0) / (30.44 * 86400000));
  const ys = points.map((p) => p.index);
  const span = xs[xs.length - 1] - xs[0];
  if (span < 1)
    return { available: false, reason_ar: 'الفحوصات المتاحة متقاربة زمنياً (أقل من شهر)، ولا تكفي لاستشراف الاتجاه.', disclaimer_ar: DISCLAIMER };
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) {
    sxy += (xs[i] - mx) * (ys[i] - my);
    sxx += (xs[i] - mx) ** 2;
    syy += (ys[i] - my) ** 2;
  }
  const slope = sxx ? sxy / sxx : 0;
  const icpt = my - slope * mx;
  const r2 = sxx && syy ? (sxy * sxy) / (sxx * syy) : 0;
  const last = xs[n - 1];
  const projections = [6, 12].map((m) => ({ months: m, index: Math.max(0, Math.min(100, Math.round((icpt + slope * (last + m)) * 10) / 10)) }));
  const reliability: Forecast['reliability'] = r2 < 0.5 || n < 4 ? 'weak' : r2 < 0.8 ? 'moderate' : 'good';
  return { available: true, slope_per_month: Math.round(slope * 100) / 100, r2: Math.round(r2 * 100) / 100, reliability, projections, disclaimer_ar: DISCLAIMER };
}
