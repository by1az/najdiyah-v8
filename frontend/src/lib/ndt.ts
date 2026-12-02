/**
 * Non-destructive testing & remote-sensing DATA INTERFACES (no device is driven by the platform).
 * Najdiyah imports files exported by specialist equipment, validates them (RASD), summarises them
 * (BASEERAH/RIWAQ) and links them to the building and its digital twin (DALEEL).
 *
 *  - LiDAR / 3D laser scan : .ply (ascii / binary little-endian), .xyz / .pts / .txt / .csv
 *  - GPR                   : B-scan matrix CSV (rows = time samples, columns = traces)
 *  - Ultrasonic (UPV)      : CSV  point, path_length_m, transit_time_us
 *  - InSAR                 : CSV  point, date, displacement_mm (line of sight)
 *  - Multispectral         : two co-registered band images → normalised difference index
 * Nothing here claims to perform GPR, ultrasonic or LiDAR measurements by itself.
 */

// ───────────────────────────── LiDAR ─────────────────────────────

export interface PointCloud {
  points: Float32Array; // x, y, z (metres, Y-up after axis conversion)
  count: number;
  original_count: number;
  bbox: { min: [number, number, number]; max: [number, number, number] };
  dims: { width: number; depth: number; height: number };
}

const MAX_POINTS = 150_000;

function finalize(raw: number[] | Float32Array, upAxis: 'z' | 'y', originalCount: number): PointCloud {
  const n = Math.floor(raw.length / 3);
  if (n < 50) throw new Error('عدد النقاط غير كافٍ (أقل من 50 نقطة)');
  const stride = Math.max(1, Math.ceil(n / MAX_POINTS));
  const m = Math.floor(n / stride);
  const pts = new Float32Array(m * 3);
  const min = [Infinity, Infinity, Infinity] as [number, number, number];
  const max = [-Infinity, -Infinity, -Infinity] as [number, number, number];
  for (let i = 0, j = 0; j < m; i += stride, j++) {
    const x = raw[i * 3], y = raw[i * 3 + 1], z = raw[i * 3 + 2];
    // convert to Y-up: Z-up scans (most terrestrial scanners) become (x, z, -y)
    const X = x, Y = upAxis === 'z' ? z : y, Z = upAxis === 'z' ? -y : z;
    pts[j * 3] = X; pts[j * 3 + 1] = Y; pts[j * 3 + 2] = Z;
    if (X < min[0]) min[0] = X; if (Y < min[1]) min[1] = Y; if (Z < min[2]) min[2] = Z;
    if (X > max[0]) max[0] = X; if (Y > max[1]) max[1] = Y; if (Z > max[2]) max[2] = Z;
  }
  if (![...min, ...max].every(Number.isFinite)) throw new Error('إحداثيات غير صالحة في ملف المسح');
  const r = (v: number) => Math.round(v * 1000) / 1000;
  return {
    points: pts,
    count: m,
    original_count: originalCount,
    bbox: { min, max },
    dims: { width: r(max[0] - min[0]), depth: r(max[2] - min[2]), height: r(max[1] - min[1]) }
  };
}

export async function parsePointCloud(file: File, upAxis: 'z' | 'y' = 'z'): Promise<PointCloud> {
  const buf = await file.arrayBuffer();
  const head = new TextDecoder().decode(buf.slice(0, Math.min(4096, buf.byteLength)));
  if (head.startsWith('ply')) return parsePly(buf, upAxis);
  const text = new TextDecoder().decode(buf);
  const raw: number[] = [];
  let count = 0;
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (!t || /^[#/a-zA-Z]/.test(t)) continue;
    const v = t.split(/[\s,;]+/).map(Number);
    if (v.length >= 3 && Number.isFinite(v[0]) && Number.isFinite(v[1]) && Number.isFinite(v[2])) {
      raw.push(v[0], v[1], v[2]);
      count++;
    }
  }
  return finalize(raw, upAxis, count);
}

function parsePly(buf: ArrayBuffer, upAxis: 'z' | 'y'): PointCloud {
  const bytes = new Uint8Array(buf);
  const endIdx = new TextDecoder().decode(bytes.slice(0, Math.min(65536, bytes.length))).indexOf('end_header');
  if (endIdx < 0) throw new Error('ترويسة PLY غير مكتملة');
  const headerText = new TextDecoder().decode(bytes.slice(0, endIdx + 10));
  const headerLen = new TextEncoder().encode(headerText).length + (bytes[new TextEncoder().encode(headerText).length] === 13 ? 2 : 1);
  const lines = headerText.split(/\r?\n/);
  const format = (lines.find((l) => l.startsWith('format')) || '').split(' ')[1];
  let vertexCount = 0;
  const props: { name: string; type: string }[] = [];
  let inVertex = false;
  for (const l of lines) {
    const p = l.trim().split(/\s+/);
    if (p[0] === 'element') { inVertex = p[1] === 'vertex'; if (inVertex) vertexCount = Number(p[2]); }
    else if (p[0] === 'property' && inVertex && p[1] !== 'list') props.push({ type: p[1], name: p[2] });
  }
  const ix = props.findIndex((p) => p.name === 'x'), iy = props.findIndex((p) => p.name === 'y'), iz = props.findIndex((p) => p.name === 'z');
  if (ix < 0 || iy < 0 || iz < 0) throw new Error('ملف PLY لا يحتوي على إحداثيات x, y, z');
  const raw = new Float32Array(vertexCount * 3);
  if (format === 'ascii') {
    const body = new TextDecoder().decode(bytes.slice(headerLen)).split(/\r?\n/);
    let k = 0;
    for (let i = 0; i < body.length && k < vertexCount; i++) {
      const v = body[i].trim().split(/\s+/).map(Number);
      if (v.length < props.length) continue;
      raw[k * 3] = v[ix]; raw[k * 3 + 1] = v[iy]; raw[k * 3 + 2] = v[iz]; k++;
    }
    return finalize(raw.subarray(0, k * 3), upAxis, k);
  }
  if (format !== 'binary_little_endian') throw new Error('صيغة PLY غير مدعومة (ascii أو binary_little_endian فقط)');
  const size: Record<string, number> = { char: 1, uchar: 1, int8: 1, uint8: 1, short: 2, ushort: 2, int16: 2, uint16: 2, int: 4, uint: 4, int32: 4, uint32: 4, float: 4, float32: 4, double: 8, float64: 8 };
  const offs: number[] = [];
  let stride = 0;
  for (const p of props) { offs.push(stride); stride += size[p.type] || 4; }
  const dv = new DataView(buf, headerLen);
  const rd = (o: number, t: string) => (t === 'double' || t === 'float64' ? dv.getFloat64(o, true) : dv.getFloat32(o, true));
  for (let i = 0; i < vertexCount; i++) {
    const b = i * stride;
    raw[i * 3] = rd(b + offs[ix], props[ix].type);
    raw[i * 3 + 1] = rd(b + offs[iy], props[iy].type);
    raw[i * 3 + 2] = rd(b + offs[iz], props[iz].type);
  }
  return finalize(raw, upAxis, vertexCount);
}

export interface WallDeviation {
  side: 'N' | 'E' | 'S' | 'W';
  points: number;
  rms_mm: number;
  max_out_mm: number; // largest outward deviation from the best-fit plane (possible bulge)
  max_in_mm: number;
  lean_deg: number;   // tilt of the best-fit plane from vertical
}

/**
 * Best-fit plane per wall band (points within 0.4 m of each bounding-box side). Assumes the scan is
 * roughly aligned to the building axes; the UI states this. Values are geometric, from real points.
 */
export function wallDeviations(pc: PointCloud): WallDeviation[] {
  const { min, max } = pc.bbox;
  const sides: { side: WallDeviation['side']; axis: 0 | 2; at: number; sign: number }[] = [
    { side: 'N', axis: 2, at: max[2], sign: 1 },
    { side: 'S', axis: 2, at: min[2], sign: -1 },
    { side: 'E', axis: 0, at: max[0], sign: 1 },
    { side: 'W', axis: 0, at: min[0], sign: -1 }
  ];
  const out: WallDeviation[] = [];
  for (const s of sides) {
    const sel: number[][] = [];
    const ua = s.axis === 2 ? 0 : 2; // axis along the wall
    for (let i = 0; i < pc.count; i++) {
      const p = [pc.points[i * 3], pc.points[i * 3 + 1], pc.points[i * 3 + 2]];
      // skip the 0.6 m corner strips so points of the perpendicular walls do not contaminate the fit
      if (p[ua] < min[ua] + 0.6 || p[ua] > max[ua] - 0.6) continue;
      if (Math.abs(p[s.axis] - s.at) < 0.4) sel.push(p);
    }
    if (sel.length < 200) continue;
    // fit d = a*u + b*y + c, where d is the coordinate normal to the wall, u along the wall
    const u = s.axis === 2 ? 0 : 2;
    let Su = 0, Sy = 0, Sd = 0, Suu = 0, Syy = 0, Suy = 0, Sud = 0, Syd = 0;
    const n = sel.length;
    for (const p of sel) {
      const a = p[u], y = p[1], d = p[s.axis];
      Su += a; Sy += y; Sd += d; Suu += a * a; Syy += y * y; Suy += a * y; Sud += a * d; Syd += y * d;
    }
    // normal equations 3x3
    const M = [[Suu, Suy, Su], [Suy, Syy, Sy], [Su, Sy, n]];
    const V = [Sud, Syd, Sd];
    const det = (m: number[][]) => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    const D = det(M);
    if (!D) continue;
    const solve = (k: number) => det(M.map((row, i) => row.map((v, j) => (j === k ? V[i] : v)))) / D;
    const [ca, cb, cc] = [solve(0), solve(1), solve(2)];
    let sq = 0, mo = 0, mi = 0;
    for (const p of sel) {
      const r = (p[s.axis] - (ca * p[u] + cb * p[1] + cc)) * s.sign;
      sq += r * r; if (r > mo) mo = r; if (r < mi) mi = r;
    }
    out.push({
      side: s.side,
      points: n,
      rms_mm: Math.round(Math.sqrt(sq / n) * 10000) / 10,
      max_out_mm: Math.round(mo * 10000) / 10,
      max_in_mm: Math.round(-mi * 10000) / 10,
      lean_deg: Math.round((Math.atan(Math.abs(cb)) * 180) / Math.PI * 100) / 100
    });
  }
  return out;
}

/** Smallest-eigenvalue eigenvector of a symmetric 3×3 matrix (Jacobi rotations). */
function smallestEigenvector(m: number[][]): [number, number, number] {
  const a = m.map((r) => r.slice());
  const v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let sweep = 0; sweep < 12; sweep++) {
    for (const [p, q] of [[0, 1], [0, 2], [1, 2]]) {
      if (Math.abs(a[p][q]) < 1e-12) continue;
      const th = (a[q][q] - a[p][p]) / (2 * a[p][q]);
      const t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1));
      const c = 1 / Math.sqrt(t * t + 1), sn = t * c;
      for (let k = 0; k < 3; k++) {
        const akp = a[k][p], akq = a[k][q];
        a[k][p] = c * akp - sn * akq; a[k][q] = sn * akp + c * akq;
      }
      for (let k = 0; k < 3; k++) {
        const apk = a[p][k], aqk = a[q][k];
        a[p][k] = c * apk - sn * aqk; a[q][k] = sn * apk + c * aqk;
      }
      for (let k = 0; k < 3; k++) {
        const vkp = v[k][p], vkq = v[k][q];
        v[k][p] = c * vkp - sn * vkq; v[k][q] = sn * vkp + c * vkq;
      }
    }
  }
  const d = [a[0][0], a[1][1], a[2][2]];
  const k = d.indexOf(Math.min(...d));
  return [v[0][k], v[1][k], v[2][k]];
}

/**
 * Cloud-to-surface distance (A → B): for each sampled point of A, a plane is fitted to B's points
 * within 0.25 m and the distance to that local surface is measured (robust to different point
 * densities). Scans are assumed registered in the same coordinate system.
 */
export function compareClouds(a: PointCloud, b: PointCloud) {
  const cell = 0.25;
  const ck = (x: number, y: number, z: number) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
  const grid = new Map<string, number[]>();
  for (let i = 0; i < b.count; i++) {
    const k = ck(b.points[i * 3], b.points[i * 3 + 1], b.points[i * 3 + 2]);
    (grid.get(k) || grid.set(k, []).get(k)!).push(i);
  }
  const step = Math.max(1, Math.floor(a.count / 8000));
  const ds: number[] = [];
  let sampled = 0;
  for (let i = 0; i < a.count; i += step) {
    sampled++;
    const x = a.points[i * 3], y = a.points[i * 3 + 1], z = a.points[i * 3 + 2];
    const cx = Math.floor(x / cell), cy = Math.floor(y / cell), cz = Math.floor(z / cell);
    const nb: number[] = [];
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
      const arr = grid.get(`${cx + dx},${cy + dy},${cz + dz}`);
      if (arr) for (const j of arr) if (Math.hypot(b.points[j * 3] - x, b.points[j * 3 + 1] - y, b.points[j * 3 + 2] - z) <= cell) nb.push(j);
    }
    if (nb.length < 6) continue;
    let mx = 0, my = 0, mz = 0;
    for (const j of nb) { mx += b.points[j * 3]; my += b.points[j * 3 + 1]; mz += b.points[j * 3 + 2]; }
    mx /= nb.length; my /= nb.length; mz /= nb.length;
    const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (const j of nb) {
      const d = [b.points[j * 3] - mx, b.points[j * 3 + 1] - my, b.points[j * 3 + 2] - mz];
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) C[r][c] += d[r] * d[c];
    }
    const n = smallestEigenvector(C);
    ds.push(Math.abs((x - mx) * n[0] + (y - my) * n[1] + (z - mz) * n[2]));
  }
  ds.sort((p, q) => p - q);
  const mm = (v: number) => Math.round(v * 10000) / 10;
  return {
    sampled,
    matched_pct: Math.round((ds.length / Math.max(1, sampled)) * 1000) / 10,
    mean_mm: ds.length ? mm(ds.reduce((s2, v) => s2 + v, 0) / ds.length) : null,
    p95_mm: ds.length ? mm(ds[Math.floor(ds.length * 0.95)]) : null,
    over_20mm_pct: ds.length ? Math.round((ds.filter((d) => d > 0.02).length / ds.length) * 1000) / 10 : null
  };
}

// ───────────────────────────── GPR ─────────────────────────────

export interface GprResult {
  traces: number;
  samples: number;
  matrix: Float32Array; // samples × traces, row-major
  depth_max_m: number | null;
  strong_reflections: { trace: number; sample: number; depth_m: number | null; amplitude: number }[];
}

export function parseGprCsv(text: string, sampleIntervalNs?: number, velocityMPerNs?: number): GprResult {
  const rows = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((l) => l.split(/[,;\t ]+/).map(Number)).filter((r) => r.length > 4 && r.every(Number.isFinite));
  if (rows.length < 10) throw new Error('ملف GPR غير صالح: يلزم مصفوفة B-scan (صفوف العينات الزمنية × أعمدة المسارات)');
  const traces = Math.min(...rows.map((r) => r.length));
  const samples = rows.length;
  const matrix = new Float32Array(samples * traces);
  rows.forEach((r, i) => r.slice(0, traces).forEach((v, j) => (matrix[i * traces + j] = v)));
  const depthOf = (s: number) => (sampleIntervalNs && velocityMPerNs ? Math.round(((s * sampleIntervalNs * velocityMPerNs) / 2) * 100) / 100 : null);
  // strong reflections: |amplitude| above the 99.5th percentile, skipping the direct wave (first 8%)
  const skip = Math.floor(samples * 0.08);
  const abs = Array.from(matrix.subarray(skip * traces), Math.abs).sort((a, b) => a - b);
  const thr = abs[Math.floor(abs.length * 0.995)] || Infinity;
  const strong: GprResult['strong_reflections'] = [];
  for (let s = skip; s < samples && strong.length < 40; s += 2)
    for (let t = 0; t < traces && strong.length < 40; t += 2) {
      const v = matrix[s * traces + t];
      if (Math.abs(v) >= thr) strong.push({ trace: t, sample: s, depth_m: depthOf(s), amplitude: Math.round(v * 100) / 100 });
    }
  return { traces, samples, matrix, depth_max_m: depthOf(samples), strong_reflections: strong };
}

export function renderMatrix(m: Float32Array, cols: number, rows: number): string {
  let max = 0;
  for (let _i = 0; _i < m.length; _i++) { const v = m[_i]; max = Math.max(max, Math.abs(v)); }
  const c = document.createElement('canvas');
  c.width = cols; c.height = rows;
  const ctx = c.getContext('2d')!;
  const im = ctx.createImageData(cols, rows);
  for (let i = 0; i < m.length; i++) {
    const g = Math.round(128 + (m[i] / (max || 1)) * 127);
    im.data[i * 4] = g; im.data[i * 4 + 1] = g; im.data[i * 4 + 2] = g; im.data[i * 4 + 3] = 255;
  }
  ctx.putImageData(im, 0, 0);
  return c.toDataURL('image/png');
}

// ───────────────────────────── Ultrasonic (UPV) ─────────────────────────────

export interface UpvPoint { point: string; path_m: number; time_us: number; velocity_ms: number; relative: number; flag: boolean }

export function parseUpvCsv(text: string): { points: UpvPoint[]; median_ms: number } {
  const pts: UpvPoint[] = [];
  for (const line of text.split(/\r?\n/)) {
    const c = line.split(/[,;\t]/).map((x) => x.trim());
    if (c.length < 3) continue;
    let path = Number(c[1]);
    const time = Number(c[2]);
    if (!Number.isFinite(path) || !Number.isFinite(time) || time <= 0) continue;
    if (path > 20) path = path / 1000; // given in mm
    pts.push({ point: c[0], path_m: path, time_us: time, velocity_ms: Math.round(path / (time * 1e-6)), relative: 0, flag: false });
  }
  if (pts.length < 2) throw new Error('ملف الموجات فوق الصوتية غير صالح: الأعمدة المطلوبة نقطة، طول المسار (م أو مم)، زمن العبور (µs)');
  const sorted = pts.map((p) => p.velocity_ms).sort((a, b) => a - b);
  const med = sorted[Math.floor(sorted.length / 2)];
  for (const p of pts) {
    p.relative = Math.round((p.velocity_ms / med) * 100) / 100;
    p.flag = p.relative < 0.75;
  }
  return { points: pts, median_ms: med };
}

// ───────────────────────────── InSAR ─────────────────────────────

export interface InsarSeries { point: string; series: { date: string; mm: number }[]; velocity_mm_yr: number | null; flag: boolean }

export function parseInsarCsv(text: string, thresholdMmYr = 5): InsarSeries[] {
  const byPt = new Map<string, { date: string; mm: number }[]>();
  for (const line of text.split(/\r?\n/)) {
    const c = line.split(/[,;\t]/).map((x) => x.trim());
    if (c.length < 3) continue;
    const d = new Date(c[1]);
    const mm = Number(c[2]);
    if (isNaN(d.getTime()) || !Number.isFinite(mm)) continue;
    (byPt.get(c[0]) || byPt.set(c[0], []).get(c[0])!).push({ date: d.toISOString().slice(0, 10), mm });
  }
  if (!byPt.size) throw new Error('ملف InSAR غير صالح: الأعمدة المطلوبة نقطة، تاريخ، إزاحة (مم)');
  return Array.from(byPt.entries()).map(([point, s]) => {
    s.sort((a, b) => a.date.localeCompare(b.date));
    let v: number | null = null;
    if (s.length >= 3) {
      const t0 = new Date(s[0].date).getTime();
      const xs = s.map((p) => (new Date(p.date).getTime() - t0) / (365.25 * 86400000));
      const mx = xs.reduce((a, b) => a + b, 0) / xs.length, my = s.reduce((a, p) => a + p.mm, 0) / s.length;
      let num = 0, den = 0;
      xs.forEach((x, i) => { num += (x - mx) * (s[i].mm - my); den += (x - mx) ** 2; });
      v = den ? Math.round((num / den) * 10) / 10 : null;
    }
    return { point, series: s, velocity_mm_yr: v, flag: v !== null && Math.abs(v) >= thresholdMmYr };
  });
}

// ───────────────────────────── Multispectral ─────────────────────────────

/** Normalised difference (A − B) / (A + B) of two co-registered single-band images. */
export async function normalizedDifference(a: File, b: File): Promise<{ image: string; mean: number; p10: number; p90: number; w: number; h: number }> {
  const load = (f: File) => new Promise<HTMLImageElement>((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = URL.createObjectURL(f); });
  const [ia, ib] = await Promise.all([load(a), load(b)]);
  if (ia.naturalWidth !== ib.naturalWidth || ia.naturalHeight !== ib.naturalHeight) throw new Error('صورتا النطاقين بأبعاد مختلفة؛ يلزم أن تكونا مسجلتين مكانياً وبنفس الأبعاد');
  const k = Math.min(1, 800 / Math.max(ia.naturalWidth, ia.naturalHeight));
  const w = Math.round(ia.naturalWidth * k), h = Math.round(ia.naturalHeight * k);
  const px = (im: HTMLImageElement) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d')!; x.drawImage(im, 0, 0, w, h); return x.getImageData(0, 0, w, h).data; };
  const da = px(ia), db = px(ib);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d')!;
  const out = ctx.createImageData(w, h);
  const vals: number[] = [];
  for (let i = 0; i < da.length; i += 4) {
    const A = da[i], B = db[i];
    const v = A + B ? (A - B) / (A + B) : 0;
    vals.push(v);
    const t = (v + 1) / 2;
    out.data[i] = Math.round(255 * (1 - t)); out.data[i + 1] = Math.round(255 * t); out.data[i + 2] = 60; out.data[i + 3] = 255;
  }
  ctx.putImageData(out, 0, 0);
  vals.sort((p, q) => p - q);
  const r = (v: number) => Math.round(v * 1000) / 1000;
  return { image: c.toDataURL('image/png'), mean: r(vals.reduce((s, v) => s + v, 0) / vals.length), p10: r(vals[Math.floor(vals.length * 0.1)]), p90: r(vals[Math.floor(vals.length * 0.9)]), w, h };
}
