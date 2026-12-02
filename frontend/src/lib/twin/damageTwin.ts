/**
 * NAJDIYAH — Damage Map Digital Twin data layer
 *
 * Pure (framework-free) helpers that link saved inspection results to a building's
 * 3D twin inside the Damage Map:
 *   - standard façade definitions (N / E / S / W) and their 3×3 analytical zones
 *   - a REPRESENTATIVE massing profile per building (clearly labelled: no field survey
 *     or photogrammetry data exists in the platform, so dimensions are indicative)
 *   - projection of each detection's bounding box from the inspection photo onto the façade
 *   - comparison of two inspections of the same building (new / persisting / not observed)
 */
import type { Building, DamageDetection, Inspection } from '../../types';
import { getDamageClass } from '../damageColors';

// ───────────────────────────── Façades ─────────────────────────────

export type FacadeKey = 'N' | 'E' | 'S' | 'W';

export interface FacadeDef {
  key: FacadeKey;
  index: number; // 1..4 (used in façade ids: building.id * 10 + index)
  nameAr: string;
  nameEn: string;
  orientation: 'North' | 'East' | 'South' | 'West';
}

export const FACADES: FacadeDef[] = [
  { key: 'N', index: 1, nameAr: 'الواجهة الشمالية — الأمامية', nameEn: 'North (front) façade', orientation: 'North' },
  { key: 'E', index: 2, nameAr: 'الواجهة الشرقية', nameEn: 'East façade', orientation: 'East' },
  { key: 'S', index: 3, nameAr: 'الواجهة الجنوبية', nameEn: 'South façade', orientation: 'South' },
  { key: 'W', index: 4, nameAr: 'الواجهة الغربية', nameEn: 'West façade', orientation: 'West' }
];

export const FACADE_BY_KEY: Record<FacadeKey, FacadeDef> = FACADES.reduce(
  (acc, f) => ({ ...acc, [f.key]: f }),
  {} as Record<FacadeKey, FacadeDef>
);

/** Standard façade records for a building, as consumed by the inspection form. */
export function standardFacadesFor(buildingId: number) {
  return FACADES.map((f) => ({
    id: buildingId * 10 + f.index,
    building_id: buildingId,
    name: f.nameAr,
    orientation: f.orientation,
    material_type: 'Earthen mud-brick'
  }));
}

/** Resolves a façade id (building.id*10 + 1..4) or orientation text to a façade key. */
export function facadeKeyFrom(facadeId?: number | null, orientation?: string | null): FacadeKey | null {
  if (typeof facadeId === 'number' && Number.isFinite(facadeId)) {
    const idx = facadeId % 10;
    const f = FACADES.find((x) => x.index === idx);
    if (f) return f.key;
  }
  const o = (orientation || '').toLowerCase();
  if (!o) return null;
  if (o.startsWith('n') || o.includes('شمال')) return 'N';
  if (o.startsWith('e') || o.includes('شرق')) return 'E';
  if (o.startsWith('s') || o.includes('جنوب')) return 'S';
  if (o.startsWith('w') || o.includes('غرب')) return 'W';
  return null;
}

// 3×3 analytical zones per façade — rows from the ground up, columns left→right as seen
export const ZONE_ROWS = [
  { ar: 'القاعدة', en: 'Base' },
  { ar: 'المنتصف', en: 'Mid-wall' },
  { ar: 'الجزء العلوي والشرفات', en: 'Upper / parapet' }
];
export const ZONE_COLS = [
  { ar: 'يسار', en: 'Left' },
  { ar: 'وسط', en: 'Centre' },
  { ar: 'يمين', en: 'Right' }
];

export function zoneLabel(row: number, col: number, isRTL = true): string {
  const r = ZONE_ROWS[row] || ZONE_ROWS[1];
  const c = ZONE_COLS[col] || ZONE_COLS[1];
  return isRTL ? `${r.ar} — ${c.ar}` : `${r.en} — ${c.en}`;
}

// ───────────────────────────── Massing profiles ─────────────────────────────

export type MassingKind = 'palace' | 'mosque' | 'bath' | 'hospice' | 'generic';

export interface MassingProfile {
  kind: MassingKind;
  /** metres (indicative) */
  width: number; // along X (N/S façades)
  depth: number; // along Z (E/W façades)
  height: number;
  stories: number;
  hasCornerTower: boolean;
  hasMinaret: boolean;
  /** true only when real dimensions came from a calibrated inspection */
  isMeasured: boolean;
  sourceNoteAr: string;
  sourceNoteEn: string;
}

const KIND_DEFAULTS: Record<MassingKind, Omit<MassingProfile, 'isMeasured' | 'sourceNoteAr' | 'sourceNoteEn'>> = {
  palace: { kind: 'palace', width: 14, depth: 10, height: 9, stories: 3, hasCornerTower: true, hasMinaret: false },
  mosque: { kind: 'mosque', width: 16, depth: 12, height: 5.5, stories: 1, hasCornerTower: false, hasMinaret: true },
  bath: { kind: 'bath', width: 8, depth: 7, height: 4.5, stories: 1, hasCornerTower: false, hasMinaret: false },
  hospice: { kind: 'hospice', width: 10, depth: 8, height: 6.5, stories: 2, hasCornerTower: false, hasMinaret: false },
  generic: { kind: 'generic', width: 10, depth: 8, height: 6, stories: 2, hasCornerTower: false, hasMinaret: false }
};

export function massingKindFor(b?: Pick<Building, 'code' | 'name_en'> | null): MassingKind {
  const s = `${b?.code || ''} ${b?.name_en || ''}`.toLowerCase();
  if (s.includes('mosque')) return 'mosque';
  if (s.includes('bath')) return 'bath';
  if (s.includes('subalah') || s.includes('moudhi') || s.includes('hospice')) return 'hospice';
  if (s.includes('palace') || s.includes('qasr') || s.includes('salwa') || s.includes('saad') || s.includes('omar')) return 'palace';
  return 'generic';
}

/**
 * Representative massing for a building. If any inspection carries calibrated
 * wall dimensions (twin_metadata), width/height use them and the profile is flagged measured.
 */
export function massingFor(
  b?: Building | null,
  inspections: Inspection[] = [],
  lidar?: { width: number; depth: number; height: number; file?: string } | null
): MassingProfile {
  const base = KIND_DEFAULTS[massingKindFor(b)];
  if (lidar && lidar.width > 1 && lidar.depth > 1 && lidar.height > 1) {
    return {
      ...base,
      width: lidar.width,
      depth: lidar.depth,
      height: lidar.height,
      stories: Math.max(1, Math.round(lidar.height / 3.2)),
      isMeasured: true,
      sourceNoteAr: `الأبعاد الخارجية (${lidar.width} × ${lidar.depth} × ${lidar.height} م) من مسح ليزري مستورد${lidar.file ? ` (${lidar.file})` : ''}؛ الكتلة المعروضة مبسطة، والسحابة النقطية في طبقة المسح هي الهندسة الفعلية.`,
      sourceNoteEn: 'Outer dimensions from an imported laser scan; the massing is simplified — the point cloud in the scan layer is the real geometry.'
    };
  }
  const calibrated = inspections.find(
    (i) => i.twin_metadata?.is_geometrically_calibrated && i.twin_metadata.wall_dimensions_m
  )?.twin_metadata?.wall_dimensions_m;
  if (calibrated && calibrated.width > 0 && calibrated.height > 0) {
    return {
      ...base,
      width: calibrated.width,
      height: calibrated.height,
      isMeasured: true,
      sourceNoteAr: 'أبعاد الواجهة مأخوذة من فحص معايَر هندسياً؛ بقية الكتلة تقديرية.',
      sourceNoteEn: 'Façade dimensions from a geometrically calibrated inspection; remaining massing is indicative.'
    };
  }
  return {
    ...base,
    isMeasured: false,
    sourceNoteAr:
      'نموذج تمثيلي إجرائي لطراز المبنى النجدي وليس مسحاً ميدانياً أو تصويراً مساحياً للمبنى الحقيقي؛ الأبعاد والتفاصيل تقديرية، ومواضع الأضرار إسقاط لصور الفحص على الواجهة.',
    sourceNoteEn:
      'Representative procedural model of the Najdi building type — not a field survey or photogrammetric scan of the real building. Dimensions are indicative; damage positions are projections of inspection photos onto the façade.'
  };
}

// ───────────────────────────── Detection placement ─────────────────────────────

export interface PlacedDamage {
  key: string; // stable key `${inspectionId}:${detectionId}`
  detection: DamageDetection;
  inspection: Inspection;
  facade: FacadeKey;
  /** façade recorded with the inspection (true) or assumed front façade (false) */
  facadeRecorded: boolean;
  /** normalized façade coordinates, origin bottom-left as seen from outside, 0..1 */
  u: number;
  v: number;
  /** normalized patch size on the façade, 0..1 */
  w: number;
  h: number;
  row: number; // 0..2 (base → upper)
  col: number; // 0..2 (left → right)
  zoneCode: string; // e.g. N-R1C2
  classId: number;
  color: string;
}

/** Parses a detection bbox into a normalized [x, y, w, h] (top-left origin, 0..1). */
export function normalizedBox(det: DamageDetection, imgW?: number, imgH?: number): [number, number, number, number] | null {
  let raw: any = det.bbox;
  if (typeof raw === 'string') {
    try {
      raw = JSON.parse(raw);
    } catch {
      raw = null;
    }
  }
  if (!Array.isArray(raw) || raw.length < 4 || raw.some((n: any) => typeof n !== 'number' || !Number.isFinite(n))) {
    return null;
  }
  const [a, b, c, d] = raw as number[];
  const isNormalized = Math.max(a, b, c, d) <= 1.0001;
  if (isNormalized) {
    // seed records store normalized [x1, y1, x2, y2]
    const x1 = Math.min(a, c);
    const y1 = Math.min(b, d);
    return [x1, y1, Math.max(0.02, Math.abs(c - a)), Math.max(0.02, Math.abs(d - b))];
  }
  // pipeline stores pixel [x, y, w, h]
  const W = imgW && imgW > 0 ? imgW : Math.max(a + c, 1);
  const H = imgH && imgH > 0 ? imgH : Math.max(b + d, 1);
  return [a / W, b / H, Math.max(0.02, c / W), Math.max(0.02, d / H)];
}

/**
 * Affected share of the frame (%). Archive close-up records store normalized [x1, y1, x2, y2] boxes
 * and their stored share was computed as if the box were in pixels (≈ 0 %); derive it from the box.
 */
export function effectiveAreaPct(d: any): number {
  const raw = Array.isArray(d?.bbox) ? d.bbox : null;
  if (!d?.affected_area_percentage && raw && raw.length === 4 && Math.max(...raw) <= 1)
    return Math.round(Math.abs((raw[2] - raw[0]) * (raw[3] - raw[1])) * 1000) / 10;
  return Number(d?.affected_area_percentage ?? 0);
}

/** Stable numeric/string id for a detection within its inspection. */
export function detectionKey(insp: Inspection, det: DamageDetection, idx: number): string {
  const id = det.id ?? det.region_id ?? idx;
  return `${insp.id}:${id}`;
}

const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

/**
 * Places every non-rejected detection of an inspection on its façade.
 * The inspection photo is assumed to frame the central 90 % of the façade — this is a
 * projection, not a measured registration, and the UI says so.
 */
export function placeInspectionDamages(insp: Inspection): PlacedDamage[] {
  const anyInsp = insp as any;
  const recordedKey = facadeKeyFrom(insp.facade_id ?? anyInsp.facade_id, anyInsp.facade_orientation);
  const facade: FacadeKey = recordedKey || 'N';
  const imgW = anyInsp.image_width as number | undefined;
  const imgH = anyInsp.image_height as number | undefined;
  const out: PlacedDamage[] = [];

  (insp.detections || []).forEach((det, idx) => {
    if (det.review_status === 'rejected') return;
    const nb = normalizedBox(det, imgW, imgH);
    // Detections without geometry are placed at the façade centre and remain clickable
    const [bx, by, bw, bh] = nb || [0.45, 0.45, 0.1, 0.1];
    const margin = 0.05;
    const span = 1 - margin * 2;
    const cx = clamp01(margin + (bx + bw / 2) * span);
    const cyTop = clamp01(margin + (by + bh / 2) * span);
    const v = 1 - cyTop; // flip: photo y grows downward, façade v grows upward
    const row = Math.min(2, Math.floor(v * 3));
    const col = Math.min(2, Math.floor(cx * 3));
    const cls = getDamageClass(det.damage_class);
    out.push({
      key: detectionKey(insp, det, idx),
      detection: det,
      inspection: insp,
      facade,
      facadeRecorded: !!recordedKey,
      u: cx,
      v,
      // close-up photos can make one box fill the frame; cap so a single patch never hides the façade
      w: Math.min(0.45, clamp01(bw * span)),
      h: Math.min(0.45, clamp01(bh * span)),
      row,
      col,
      zoneCode: `${facade}-R${row + 1}C${col + 1}`,
      classId: cls.id,
      color: cls.hex
    });
  });
  return out;
}

// ───────────────────────────── Comparison ─────────────────────────────

export type ChangeStatus = 'new' | 'persisting' | 'not_observed';

export interface ComparedDamage {
  placed: PlacedDamage;
  status: ChangeStatus;
  /** for persisting: the matched damage in the other inspection */
  counterpart?: PlacedDamage;
  /** change in affected area percentage points (current - baseline) */
  areaDelta?: number;
}

/**
 * Matches damages of the current inspection against a baseline inspection of the same building:
 * same façade + same class + centres within 0.22 of the façade. Indicative only — two photos may
 * frame different parts of the wall.
 */
export function compareInspections(current: PlacedDamage[], baseline: PlacedDamage[]): ComparedDamage[] {
  const used = new Set<string>();
  const result: ComparedDamage[] = [];
  for (const c of current) {
    let best: PlacedDamage | undefined;
    let bestDist = Infinity;
    for (const b of baseline) {
      if (used.has(b.key) || b.facade !== c.facade || b.classId !== c.classId) continue;
      const d = Math.hypot(b.u - c.u, b.v - c.v);
      if (d < 0.22 && d < bestDist) {
        best = b;
        bestDist = d;
      }
    }
    if (best) {
      used.add(best.key);
      const delta =
        (c.detection.affected_area_percentage ?? 0) - (best.detection.affected_area_percentage ?? 0);
      result.push({ placed: c, status: 'persisting', counterpart: best, areaDelta: Math.round(delta * 10) / 10 });
    } else {
      result.push({ placed: c, status: 'new' });
    }
  }
  for (const b of baseline) {
    if (!used.has(b.key)) result.push({ placed: b, status: 'not_observed' });
  }
  return result;
}

export const CHANGE_LABELS: Record<ChangeStatus, { ar: string; en: string; color: string }> = {
  new: { ar: 'ضرر جديد', en: 'New damage', color: '#DC2626' },
  persisting: { ar: 'ضرر مستمر', en: 'Persisting', color: '#C69214' },
  not_observed: { ar: 'لم يُرصد في الفحص الحالي', en: 'Not observed now', color: '#2A9D8F' }
};

// ───────────────────────────── Labels ─────────────────────────────

export const REVIEW_LABELS: Record<string, { ar: string; en: string; cls: string }> = {
  pending: { ar: 'بانتظار مراجعة المختص', en: 'Awaiting specialist review', cls: 'bg-amber-50 text-amber-800 border-amber-300' },
  accepted: { ar: 'اعتمده المختص', en: 'Accepted by specialist', cls: 'bg-emerald-50 text-emerald-800 border-emerald-300' },
  modified: { ar: 'عدّله المختص', en: 'Modified by specialist', cls: 'bg-blue-50 text-blue-800 border-blue-300' },
  rejected: { ar: 'رفضه المختص', en: 'Rejected by specialist', cls: 'bg-rose-50 text-rose-800 border-rose-300' }
};

export const SEVERITY_AR: Record<string, string> = {
  'Critical / Urgent Review Required': 'حرج — يتطلب مراجعة عاجلة',
  High: 'مرتفع',
  Moderate: 'متوسط',
  Low: 'منخفض'
};

/** Severity rank 0..3 used for sorting and severity-colour mode. */
export function severityRank(s?: string | null): number {
  const v = (s || '').toLowerCase();
  if (v.includes('critical') || v.includes('urgent') || v.includes('حرج')) return 3;
  if (v.includes('high') || v.includes('مرتفع')) return 2;
  if (v.includes('moderate') || v.includes('متوسط')) return 1;
  return 0;
}
