/**
 * Client for the BASEERAH vision engine (/api/vision/analyze): all 8 damage classes as polygons.
 * Falls back silently (returns null) when the engine is not configured or the user is not signed in,
 * so the in-browser model can take over.
 */
import { damageKey } from '../damageKey';
import type { ModelDetection } from './onnx-infer';

let statusPromise: Promise<boolean> | null = null;

/** True when the server has the vision engine configured. Cached for the page session. */
export function visionEnabled(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (!statusPromise) {
    statusPromise = fetch('/api/vision/status', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { enabled: false }))
      .then((j) => !!j.enabled)
      .catch(() => false);
  }
  return statusPromise;
}

export interface VisionOutcome {
  detections: ModelDetection[] | null;  // null: engine unavailable for this request
  reason?: string;                       // why it was unavailable (shown in the console only)
  wall_visible?: boolean;
}

/** Sends the (already anonymised) canvas to the vision engine; polygons come back in canvas pixels. */
export async function runVisionModel(source: HTMLCanvasElement): Promise<VisionOutcome> {
  if (!(await visionEnabled())) return { detections: null, reason: 'not_configured' };

  const MAX = 1568; // longest side the model reads without downscaling
  const k = Math.min(1, MAX / Math.max(source.width, source.height));
  const c = document.createElement('canvas');
  c.width = Math.round(source.width * k);
  c.height = Math.round(source.height * k);
  c.getContext('2d')!.drawImage(source, 0, 0, c.width, c.height);
  const image = c.toDataURL('image/jpeg', 0.85);

  try {
    const res = await fetch('/api/vision/analyze', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ image })
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return { detections: null, reason: j.code || String(res.status) };
    const W = source.width, H = source.height;
    const detections: ModelDetection[] = (j.detections || []).map((d: any, i: number) => {
      const polygon = (d.polygon as [number, number][]).map(([x, y]) => [x * W, y * H] as [number, number]);
      const xs = polygon.map((p) => p[0]), ys = polygon.map((p) => p[1]);
      const x0 = Math.min(...xs), y0 = Math.min(...ys);
      const key = damageKey(d.damage_class);
      return {
        cls: i,
        label: { en: key.id, ar: key.nameAr, is_damage: true, threshold: 0 },
        confidence: d.confidence,
        bbox: [x0, y0, Math.max(...xs) - x0, Math.max(...ys) - y0] as [number, number, number, number],
        polygon,
        note_ar: d.note_ar
      } as ModelDetection & { note_ar?: string };
    });
    return { detections, wall_visible: j.wall_visible };
  } catch {
    return { detections: null, reason: 'network' };
  }
}
