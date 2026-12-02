/**
 * بَصيرة | BASEERAH — thermal imaging module (part of agent 3, not a separate agent)
 *
 * Turns a thermal source into a scalar field and finds areas of abnormal thermal contrast:
 *  - radiometric : a real temperature matrix (CSV exported from the camera software) → °C
 *  - scaled      : a false-colour thermal image + the min/max °C shown on the camera's scale bar
 *                  (values are an estimate interpolated from the palette, labelled as such)
 *  - relative    : a thermal image without a scale → relative contrast only, no temperatures
 *  - simulated   : DEMO pseudo-thermal derived from a visible photo when no thermal camera or
 *                  thermal image exists. It is NOT a temperature reading and never raises alerts.
 *
 * Findings are SUSPICION AREAS. A cold spot is never reported as confirmed moisture: RIWAQ turns
 * each one into an indicator with the verification it still needs (riwaqThermal.ts).
 */

export type ThermalSource = 'radiometric' | 'scaled' | 'relative' | 'simulated';
export type PaletteName = 'iron' | 'rainbow' | 'gray';

export interface ThermalField {
  w: number;
  h: number;
  values: Float32Array; // °C for radiometric/scaled, 0..1 otherwise
  unit: 'C' | 'relative';
  source: ThermalSource;
  palette?: PaletteName;
}

export interface ThermalAnomaly {
  id: string;
  kind: 'cold' | 'hot';
  bbox: [number, number, number, number]; // normalized x, y, w, h
  area_pct: number;
  delta: number; // mean difference from the local background (unit of the field)
  mean: number;
  peak_z: number;
  pattern: 'spot' | 'basal_band' | 'vertical_streak' | 'upper_band';
}

export interface ThermalAnalysis {
  source: ThermalSource;
  unit: 'C' | 'relative';
  is_simulated: boolean;
  stats: { min: number; max: number; median: number; spread: number; grid: [number, number] };
  anomalies: ThermalAnomaly[];
  method_ar: string;
}

// ───────────── palettes ─────────────

function lerp(a: number[], b: number[], t: number) {
  return a.map((v, i) => Math.round(v + (b[i] - v) * t));
}
function ramp(stops: number[][], n = 256): number[][] {
  const out: number[][] = [];
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * (stops.length - 1);
    const k = Math.min(stops.length - 2, Math.floor(x));
    out.push(lerp(stops[k], stops[k + 1], x - k));
  }
  return out;
}
export const PALETTES: Record<PaletteName, number[][]> = {
  iron: ramp([[0, 0, 0], [32, 0, 96], [120, 0, 140], [200, 40, 80], [240, 110, 0], [255, 190, 20], [255, 255, 220]]),
  rainbow: ramp([[0, 0, 128], [0, 0, 255], [0, 200, 255], [0, 220, 80], [255, 255, 0], [255, 120, 0], [255, 0, 0]]),
  gray: ramp([[0, 0, 0], [255, 255, 255]])
};

function nearestIndex(pal: number[][], r: number, g: number, b: number): [number, number] {
  let best = 0, bd = Infinity;
  for (let i = 0; i < pal.length; i += 2) {
    const p = pal[i];
    const d = (p[0] - r) ** 2 + (p[1] - g) ** 2 + (p[2] - b) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  return [best / (pal.length - 1), bd];
}

function detectPalette(data: Uint8ClampedArray): PaletteName {
  let sat = 0, n = 0;
  const score: Record<'iron' | 'rainbow', number> = { iron: 0, rainbow: 0 };
  for (let i = 0; i < data.length; i += 4 * 97) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    sat += Math.max(r, g, b) - Math.min(r, g, b);
    score.iron += nearestIndex(PALETTES.iron, r, g, b)[1];
    score.rainbow += nearestIndex(PALETTES.rainbow, r, g, b)[1];
    n++;
  }
  if (n && sat / n < 18) return 'gray';
  return score.iron <= score.rainbow ? 'iron' : 'rainbow';
}

const MAX_GRID = 160;

function gridSize(W: number, H: number): [number, number] {
  const k = Math.min(1, MAX_GRID / Math.max(W, H));
  return [Math.max(8, Math.round(W * k)), Math.max(8, Math.round(H * k))];
}

/** False-colour thermal image → field (palette inverted). With a scale, values are estimated °C. */
export function fieldFromThermalImage(
  img: CanvasImageSource & { width: number; height: number },
  palette: PaletteName | 'auto' = 'auto',
  scale?: { min: number; max: number } | null
): ThermalField {
  const W = (img as any).naturalWidth || (img as any).videoWidth || img.width;
  const H = (img as any).naturalHeight || (img as any).videoHeight || img.height;
  const [gw, gh] = gridSize(W, H);
  const c = document.createElement('canvas');
  c.width = gw; c.height = gh;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0, gw, gh);
  const data = ctx.getImageData(0, 0, gw, gh).data;
  const pal = palette === 'auto' ? detectPalette(data) : palette;
  const values = new Float32Array(gw * gh);
  const cache = new Map<number, number>();
  for (let i = 0, p = 0; i < data.length; i += 4, p++) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    let t: number;
    if (pal === 'gray') t = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    else {
      const key = ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2);
      const hit = cache.get(key);
      if (hit !== undefined) t = hit;
      else { t = nearestIndex(PALETTES[pal], r, g, b)[0]; cache.set(key, t); }
    }
    values[p] = scale ? scale.min + t * (scale.max - scale.min) : t;
  }
  return { w: gw, h: gh, values, unit: scale ? 'C' : 'relative', source: scale ? 'scaled' : 'relative', palette: pal };
}

/** Radiometric CSV (rows of temperatures, comma / semicolon / tab separated) → °C field. */
export function fieldFromRadiometricCsv(text: string): ThermalField {
  const rows = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => l.split(/[,;\t ]+/).map(Number))
    .filter((r) => r.length > 2 && r.every((v) => Number.isFinite(v)));
  if (rows.length < 8) throw new Error('ملف المصفوفة الحرارية غير صالح: يلزم 8 صفوف رقمية على الأقل');
  const w0 = Math.min(...rows.map((r) => r.length));
  const h0 = rows.length;
  const flat = rows.flatMap((r) => r.slice(0, w0));
  const min = Math.min(...flat), max = Math.max(...flat);
  if (min < -60 || max > 200) throw new Error('قيم الحرارة خارج النطاق المتوقع (-60 إلى 200 °C)؛ تحقق من وحدة الملف');
  const [gw, gh] = gridSize(w0, h0);
  const values = new Float32Array(gw * gh);
  for (let y = 0; y < gh; y++)
    for (let x = 0; x < gw; x++) {
      const sx = Math.min(w0 - 1, Math.floor((x / gw) * w0));
      const sy = Math.min(h0 - 1, Math.floor((y / gh) * h0));
      values[y * gw + x] = rows[sy][sx];
    }
  return { w: gw, h: gh, values, unit: 'C', source: 'radiometric' };
}

/** DEMO only: pseudo-thermal from a visible photo (luminance + blur). Not a temperature reading. */
export function simulateFieldFromVisible(img: CanvasImageSource & { width: number; height: number }): ThermalField {
  const W = (img as any).naturalWidth || (img as any).videoWidth || img.width;
  const H = (img as any).naturalHeight || (img as any).videoHeight || img.height;
  const [gw, gh] = gridSize(W, H);
  const c = document.createElement('canvas');
  c.width = gw; c.height = gh;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.filter = 'blur(2px)';
  ctx.drawImage(img, 0, 0, gw, gh);
  const d = ctx.getImageData(0, 0, gw, gh).data;
  const values = new Float32Array(gw * gh);
  for (let i = 0, p = 0; i < d.length; i += 4, p++) values[p] = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
  return { w: gw, h: gh, values, unit: 'relative', source: 'simulated', palette: 'iron' };
}

/** Renders a field with a palette (data URL), optionally at a larger display size. */
export function renderField(f: ThermalField, palette: PaletteName = 'iron', outW = f.w * 4): string {
  let min = Infinity, max = -Infinity;
  for (let _i = 0; _i < f.values.length; _i++) { const v = f.values[_i]; if (v < min) min = v; if (v > max) max = v; }
  const span = max - min || 1;
  const c = document.createElement('canvas');
  c.width = f.w; c.height = f.h;
  const ctx = c.getContext('2d')!;
  const im = ctx.createImageData(f.w, f.h);
  const pal = PALETTES[palette];
  for (let p = 0; p < f.values.length; p++) {
    const col = pal[Math.round(((f.values[p] - min) / span) * 255)];
    im.data[p * 4] = col[0]; im.data[p * 4 + 1] = col[1]; im.data[p * 4 + 2] = col[2]; im.data[p * 4 + 3] = 255;
  }
  ctx.putImageData(im, 0, 0);
  const out = document.createElement('canvas');
  out.width = outW; out.height = Math.round((outW * f.h) / f.w);
  const o = out.getContext('2d')!;
  o.imageSmoothingEnabled = true;
  o.drawImage(c, 0, 0, out.width, out.height);
  return out.toDataURL('image/jpeg', 0.85);
}

function boxBlur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  const tmp = new Float32Array(src.length), out = new Float32Array(src.length);
  for (let y = 0; y < h; y++) {
    let acc = 0, n = 0;
    for (let x = -r; x < w; x++) {
      if (x + r < w) { acc += src[y * w + x + r]; n++; }
      if (x - r - 1 >= 0) { acc -= src[y * w + x - r - 1]; n--; }
      if (x >= 0) tmp[y * w + x] = acc / n;
    }
  }
  for (let x = 0; x < w; x++) {
    let acc = 0, n = 0;
    for (let y = -r; y < h; y++) {
      if (y + r < h) { acc += tmp[(y + r) * w + x]; n++; }
      if (y - r - 1 >= 0) { acc -= tmp[(y - r - 1) * w + x]; n--; }
      if (y >= 0) out[y * w + x] = acc / n;
    }
  }
  return out;
}

function median(a: Float32Array | number[]): number {
  const s = Array.from(a).sort((x, y) => x - y);
  return s.length ? s[Math.floor(s.length / 2)] : 0;
}

/**
 * Abnormal thermal contrast: residual against a large-scale background (removes sun/sky gradients),
 * robust z-score (median / MAD), |z| ≥ 2.5, connected regions ≥ 0.4 % of the frame.
 */
export function analyzeThermalField(f: ThermalField): ThermalAnalysis {
  const { w, h, values } = f;
  const fine = boxBlur(values, w, h, 1);
  const bg = boxBlur(values, w, h, Math.max(4, Math.round(Math.max(w, h) / 7)));
  const res = new Float32Array(values.length);
  for (let i = 0; i < res.length; i++) res[i] = fine[i] - bg[i];
  const med = median(res);
  const mad = median(Array.from(res, (v) => Math.abs(v - med))) * 1.4826 || 1e-6;
  const z = Array.from(res, (v) => (v - med) / mad);

  const anomalies: ThermalAnomaly[] = [];
  const seen = new Uint8Array(values.length);
  const minArea = Math.max(6, Math.round(values.length * 0.004));
  let k = 0;
  for (const kind of ['cold', 'hot'] as const) {
    const on = (i: number) => (kind === 'cold' ? z[i] <= -2.5 : z[i] >= 2.5);
    for (let i = 0; i < values.length; i++) {
      if (seen[i] || !on(i)) continue;
      const stack = [i];
      seen[i] = 1;
      let x0 = w, y0 = h, x1 = 0, y1 = 0, n = 0, sumD = 0, sumV = 0, peak = 0;
      while (stack.length) {
        const p = stack.pop()!;
        const x = p % w, y = (p - x) / w;
        n++; sumD += res[p]; sumV += values[p]; peak = Math.max(peak, Math.abs(z[p]));
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (const q of [p - 1, p + 1, p - w, p + w]) {
          if (q < 0 || q >= values.length || seen[q]) continue;
          if ((q === p - 1 && x === 0) || (q === p + 1 && x === w - 1)) continue;
          if (on(q)) { seen[q] = 1; stack.push(q); }
        }
      }
      if (n < minArea) continue;
      const bx = x0 / w, by = y0 / h, bw = (x1 - x0 + 1) / w, bh = (y1 - y0 + 1) / h;
      const pattern: ThermalAnomaly['pattern'] =
        kind === 'cold' && by + bh > 0.78 && bw > 0.3 ? 'basal_band'
        : by < 0.2 && bw > 0.3 ? 'upper_band'
        : bh > bw * 2.2 ? 'vertical_streak' : 'spot';
      anomalies.push({
        id: `TH${++k}`,
        kind,
        bbox: [bx, by, bw, bh],
        area_pct: Math.round((n / values.length) * 1000) / 10,
        delta: Math.round((sumD / n) * (f.unit === 'C' ? 10 : 1000)) / (f.unit === 'C' ? 10 : 1000),
        mean: Math.round((sumV / n) * 10) / 10,
        peak_z: Math.round(peak * 10) / 10,
        pattern
      });
    }
  }
  anomalies.sort((a, b) => Math.abs(b.delta) * b.area_pct - Math.abs(a.delta) * a.area_pct);

  let min = Infinity, max = -Infinity;
  for (let _i = 0; _i < values.length; _i++) { const v = values[_i]; if (v < min) min = v; if (v > max) max = v; }
  const r1 = (v: number) => Math.round(v * 10) / 10;
  return {
    source: f.source,
    unit: f.unit,
    is_simulated: f.source === 'simulated',
    stats: { min: r1(min), max: r1(max), median: r1(median(values)), spread: r1(max - min), grid: [w, h] },
    anomalies: anomalies.slice(0, 12),
    method_ar:
      'فرق كل نقطة عن الخلفية الحرارية المحيطة بعد إزالة التدرج العام (أثر الشمس والسماء)، ثم معيار انحراف متين (الوسيط والانحراف المطلق) بعتبة 2.5، ومناطق متصلة لا تقل عن 0.4% من الإطار.'
  };
}

/** Matches anomalies of two scans (same façade, similar framing assumed) by box overlap. */
export function compareThermal(current: ThermalAnomaly[], baseline: ThermalAnomaly[]) {
  const iou = (a: number[], b: number[]) => {
    const x0 = Math.max(a[0], b[0]), y0 = Math.max(a[1], b[1]);
    const x1 = Math.min(a[0] + a[2], b[0] + b[2]), y1 = Math.min(a[1] + a[3], b[1] + b[3]);
    const i = Math.max(0, x1 - x0) * Math.max(0, y1 - y0);
    return i / (a[2] * a[3] + b[2] * b[3] - i || 1);
  };
  const used = new Set<string>();
  const items = current.map((c) => {
    const m = baseline.filter((b) => b.kind === c.kind && !used.has(b.id)).map((b) => ({ b, s: iou(c.bbox, b.bbox) })).sort((x, y) => y.s - x.s)[0];
    if (m && m.s > 0.15) {
      used.add(m.b.id);
      return { anomaly: c, status: 'persisting' as const, area_change: Math.round((c.area_pct - m.b.area_pct) * 10) / 10, delta_change: Math.round((c.delta - m.b.delta) * 100) / 100, baseline: m.b };
    }
    return { anomaly: c, status: 'new' as const };
  });
  const gone = baseline.filter((b) => !used.has(b.id)).map((b) => ({ anomaly: b, status: 'not_observed' as const }));
  return [...items, ...gone];
}
