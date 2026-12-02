/**
 * نَواة | NAWA routing for thermal scans (used by NAJDIYAH VISION, the NDT hub and the twin):
 *   RASD validates the thermal input → BASEERAH finds abnormal thermal contrast →
 *   RIWAQ interprets the indicators → DALEEL stores the scan on the building's record,
 *   links it to the façade / inspection of the digital twin and raises alerts (real data only).
 */
import { db, ThermalScanRecord } from './storage/db';
import { analyzeThermalField, renderField, ThermalField } from './agents/baseerahThermal';
import { interpretThermal } from './agents/riwaqThermal';
import { raiseAlert } from './agents/daleel';

export interface ThermalScanInput {
  buildingId: number;
  facadeId?: number;
  inspectionId?: number;
  field: ThermalField;
  fileName?: string;
  via: 'vision' | 'upload';
  scale?: { min: number; max: number } | null;
  notes?: string;
  persist?: boolean;
}

/** RASD: sanity checks on a thermal field before analysis. */
export function validateThermalField(f: ThermalField): string[] {
  const issues: string[] = [];
  if (f.w < 8 || f.h < 8) issues.push('دقة المصدر الحراري منخفضة جداً');
  let min = Infinity, max = -Infinity, bad = 0;
  for (let _i = 0; _i < f.values.length; _i++) { const v = f.values[_i];
    if (!Number.isFinite(v)) bad++;
    else { if (v < min) min = v; if (v > max) max = v; }
  }
  if (bad) issues.push(`${bad} قيمة غير صالحة في المصدر`);
  if (max - min < (f.unit === 'C' ? 0.2 : 0.02)) issues.push('لا يوجد تباين حراري كافٍ في الإطار (صورة متجانسة)');
  return issues;
}

export async function runThermalScan(input: ThermalScanInput): Promise<ThermalScanRecord> {
  const issues = validateThermalField(input.field);
  if (issues.some((i) => i.includes('غير صالحة') || i.includes('منخفضة'))) throw new Error('رَصْد: ' + issues.join('، '));
  const analysis = analyzeThermalField(input.field);
  const interpretation = interpretThermal(analysis);
  const rec: ThermalScanRecord = {
    building_id: input.buildingId,
    inspection_id: input.inspectionId,
    facade_id: input.facadeId,
    created_at: new Date().toISOString(),
    source: input.field.source,
    captured_via: input.via,
    file_name: input.fileName,
    image_data_url: renderField(input.field, input.field.palette && input.field.palette !== 'gray' ? input.field.palette : 'iron', 480),
    width: input.field.w,
    height: input.field.h,
    palette: input.field.palette,
    scale_c: input.scale ?? null,
    stats: { ...analysis.stats, unit: analysis.unit, rasd_notes: issues, method_ar: analysis.method_ar },
    anomalies: analysis.anomalies,
    interpretation,
    is_demo: analysis.is_simulated,
    notes: input.notes
  };
  if (input.persist === false) return rec;
  rec.id = Number(await db.thermalScans.add(rec));
  if (!rec.is_demo) {
    const soon = interpretation.indicators.filter((i) => i.priority === 'check_soon').length;
    if (soon > 0)
      await raiseAlert({
        building_id: rec.building_id,
        origin: 'thermal',
        level: 'warning',
        title_ar: `${soon} مؤشر حراري يستدعي التحقق المتخصص (ليس رطوبة مؤكدة)`,
        title_en: `${soon} thermal indicator(s) to verify (not confirmed moisture)`,
        detail_ar: interpretation.disclaimer_ar,
        ref: { type: 'thermal', id: rec.id }
      });
  }
  return rec;
}

export const THERMAL_SOURCE_LABEL: Record<ThermalScanRecord['source'], { ar: string; en: string; cls: string }> = {
  radiometric: { ar: 'قراءة حرارية حقيقية (مصفوفة إشعاعية °C)', en: 'Real radiometric reading (°C)', cls: 'bg-emerald-50 text-emerald-800 border-emerald-300' },
  scaled: { ar: 'صورة حرارية حقيقية + مقياس مُدخل (°C تقديرية)', en: 'Real thermal image + entered scale (estimated °C)', cls: 'bg-teal-50 text-teal-800 border-teal-300' },
  relative: { ar: 'صورة حرارية حقيقية — تباين نسبي دون درجات حرارة', en: 'Real thermal image — relative contrast only', cls: 'bg-sky-50 text-sky-800 border-sky-300' },
  simulated: { ar: 'DEMO / SIMULATED — محاكاة توضيحية وليست قراءة حرارية', en: 'DEMO / SIMULATED — not a thermal reading', cls: 'bg-fuchsia-50 text-fuchsia-800 border-fuchsia-300' }
};
