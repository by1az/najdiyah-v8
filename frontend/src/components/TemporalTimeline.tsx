'use client';

/**
 * دَليل | DALEEL — building time record: every inspection of the building, damage tracks across
 * inspections (new / increased / unchanged / decreased / not observed), observed condition index,
 * trend, photo comparison, alerts, and an ANALYTICAL forecast that is visually separated from
 * observations and never presented as fact.
 */
import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { liveQuery } from 'dexie';
import { TrendingUp, TrendingDown, Minus, Bell, AlertTriangle, GitCompare, Box } from 'lucide-react';
import { db, InspectionRecord, AlertRecord } from '../lib/storage/db';
import { buildTimeline, compareRecords, TRACK_LABELS, TrackStatus } from '../lib/agents/daleel';
import { SEVERITY_AR } from '../lib/twin/damageTwin';

export const TemporalTimeline: React.FC<{ buildingId: number; isRTL: boolean }> = ({ buildingId, isRTL }) => {
  const t = (ar: string, en: string) => (isRTL ? ar : en);
  const [records, setRecords] = useState<InspectionRecord[]>([]);
  const [alerts, setAlerts] = useState<AlertRecord[]>([]);
  const [pair, setPair] = useState<{ a?: number; b?: number }>({});

  useEffect(() => {
    const sub = liveQuery(async () => ({
      r: await db.inspections.where('building_id').equals(buildingId).toArray(),
      a: await db.alerts.where('building_id').equals(buildingId).reverse().sortBy('created_at')
    })).subscribe({ next: ({ r, a }) => { setRecords(r); setAlerts(a); }, error: () => {} });
    return () => sub.unsubscribe();
  }, [buildingId]);

  const tl = useMemo(() => buildTimeline(records), [records]);
  useEffect(() => {
    const ins = tl.inspections;
    if (ins.length >= 2) setPair({ a: ins[ins.length - 1].id, b: ins[ins.length - 2].id });
    else setPair({});
  }, [tl.inspections.length, buildingId]); // eslint-disable-line react-hooks/exhaustive-deps

  const recA = records.find((r) => r.id === pair.a), recB = records.find((r) => r.id === pair.b);
  const cmp = useMemo(() => {
    if (!recA || !recB) return null;
    const [cur, prev] = (recA.created_at || '') >= (recB.created_at || '') ? [recA, recB] : [recB, recA];
    return { cur, prev, res: compareRecords(cur, prev) };
  }, [recA, recB]);

  const fmt = (s: string) => new Date(s).toLocaleDateString(isRTL ? 'ar-SA' : 'en-GB', { year: 'numeric', month: 'short', day: 'numeric' });

  // condition chart (observed solid, forecast dashed)
  const W = 640, H = 190, P = 34;
  const pts = tl.condition;
  const f = tl.forecast;
  const t0 = pts.length ? new Date(pts[0].date).getTime() : 0;
  const tLast = pts.length ? new Date(pts[pts.length - 1].date).getTime() : 0;
  const tEnd = f.available ? tLast + 12 * 30.44 * 86400000 : tLast;
  const maxY = Math.max(10, ...pts.map((p) => p.index), ...(f.projections || []).map((p) => p.index));
  const X = (tt: number) => P + ((tt - t0) / (tEnd - t0 || 1)) * (W - 2 * P);
  const Y = (v: number) => H - P - (v / maxY) * (H - 2 * P);

  const trendIcon = tl.trend.direction === 'worsening' ? <TrendingUp className="w-4 h-4 text-red-600" /> : tl.trend.direction === 'improving' ? <TrendingDown className="w-4 h-4 text-emerald-600" /> : <Minus className="w-4 h-4 text-najdi-muted" />;
  const trendText = {
    worsening: t('اتجاه نحو التدهور (مرصود)', 'Worsening (observed)'),
    improving: t('اتجاه نحو التحسن (مرصود)', 'Improving (observed)'),
    stable: t('مستقر نسبياً (مرصود)', 'Relatively stable (observed)'),
    insufficient: t('بيانات غير كافية لتحديد الاتجاه', 'Not enough data for a trend')
  }[tl.trend.direction];

  const imgOf = (r: InspectionRecord) => r.image_data_url || r.image_url;
  const open = alerts.filter((a) => a.status === 'open');

  return (
    <section className="bg-white rounded-xl border border-najdi-border shadow-sm p-4 space-y-4" dir={isRTL ? 'rtl' : 'ltr'} data-nj-keep="">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-najdi-dark">{t('السجل الزمني للمبنى — دَليل', 'Building time record — DALEEL')}</h2>
        <Link href={`/digital-twin?building=${buildingId}`} className="inline-flex items-center gap-1 text-xs font-bold text-najdi-green underline"><Box className="w-3.5 h-3.5" />{t('التغيرات على التوأم الرقمي', 'Changes on the twin')}</Link>
      </div>

      {/* KPI row */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs">
        <div className="rounded-lg border border-najdi-border p-2"><div className="text-najdi-muted">{t('الفحوصات', 'Inspections')}</div><b className="text-lg">{tl.inspections.length}</b></div>
        {(['new', 'increased', 'unchanged', 'not_observed'] as TrackStatus[]).map((s) => (
          <div key={s} className="rounded-lg border border-najdi-border p-2">
            <div className="flex items-center gap-1 text-najdi-muted"><span className="w-2 h-2 rounded-full" style={{ background: TRACK_LABELS[s].color }} />{isRTL ? TRACK_LABELS[s].ar : TRACK_LABELS[s].en}</div>
            <b className="text-lg">{tl.counts[s]}</b>
          </div>
        ))}
        <div className="rounded-lg border border-najdi-border p-2"><div className="text-najdi-muted">{t('اتجاه الحالة', 'Condition trend')}</div><div className="flex items-center gap-1 font-bold">{trendIcon}<span className="text-[11px]">{trendText}</span></div></div>
      </div>

      {/* condition index chart */}
      {pts.length > 0 && (
        <div>
          <div className="text-xs font-bold text-najdi-dark mb-1">{t('مؤشر الحالة المرصود عبر الفحوصات', 'Observed condition index over inspections')}</div>
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={t('مؤشر الحالة', 'Condition index')}>
            <rect width={W} height={H} rx="8" fill="#FAF7F2" />
            {f.available && <rect x={X(tLast)} y={P / 2} width={W - P - X(tLast)} height={H - P * 1.5} fill="#EDE9FE" opacity="0.6" />}
            {f.available && <text x={X(tLast) + 6} y={P / 2 + 12} fontSize="10" fill="#6D28D9">{t('توقع تحليلي — ليس رصداً', 'Analytical forecast — not observed')}</text>}
            <polyline fill="none" stroke="#1B4332" strokeWidth="2.5" points={pts.map((p) => `${X(new Date(p.date).getTime())},${Y(p.index)}`).join(' ')} />
            {pts.map((p) => (
              <g key={p.inspection_id}>
                <circle cx={X(new Date(p.date).getTime())} cy={Y(p.index)} r="4" fill="#C69214" />
                <title>{`${p.code} · ${p.index}`}</title>
              </g>
            ))}
            {f.available && f.projections && (
              <polyline fill="none" stroke="#7C3AED" strokeWidth="2" strokeDasharray="6 4"
                points={[`${X(tLast)},${Y(pts[pts.length - 1].index)}`, ...f.projections.map((p) => `${X(tLast + p.months * 30.44 * 86400000)},${Y(p.index)}`)].join(' ')} />
            )}
            <text x={P} y={H - 8} fontSize="10" fill="#6C757D">{pts.length ? fmt(pts[0].date) : ''}</text>
            <text x={W - P} y={H - 8} fontSize="10" fill="#6C757D" textAnchor="end">{f.available ? t('+12 شهراً', '+12 months') : pts.length ? fmt(pts[pts.length - 1].date) : ''}</text>
          </svg>
          <p className="text-[10.5px] text-najdi-muted mt-1">
            {t('المؤشر = مجموع نسب مساحات الأضرار مرجحة بشدتها (0–100) لكل فحص؛ قد يتأثر باختلاف تأطير الصور.', 'Index = severity-weighted damage share per inspection (0–100); affected by photo framing.')}
          </p>
          <div className={`mt-2 text-[11px] rounded-lg border p-2 ${f.available ? 'border-violet-200 bg-violet-50 text-violet-900' : 'border-najdi-border bg-najdi-cream/50 text-najdi-muted'}`}>
            <b>{t('التحليل الاستشرافي للمخاطر: ', 'Forward-looking risk analysis: ')}</b>
            {f.available
              ? `${t('ميل', 'slope')} ${f.slope_per_month}/${t('شهر', 'month')} · R² ${f.r2} · ${f.projections!.map((p) => `${t('بعد', 'in')} ${p.months} ${t('أشهر', 'months')}: ${p.index}`).join(' · ')}`
              : t(f.reason_ar || '', 'At least three inspections spanning a month or more are needed for a forward-looking analysis.')}
            {f.available && f.reliability === 'weak' && (
              <div className="mt-1.5 flex items-start gap-1.5 rounded border border-amber-300 bg-amber-50 text-amber-900 p-1.5 font-semibold" role="alert">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                {t(`موثوقية التوقع ضعيفة (R² = ${f.r2}${tl.condition.length < 4 ? `، ${tl.condition.length} فحوصات فقط` : ''}): الاتجاه الخطي لا يفسر تغير الحالة جيداً، فلا يُعتمد على هذه الأرقام في اتخاذ قرار.`,
                   `Weak forecast reliability (R² = ${f.r2}${tl.condition.length < 4 ? `, only ${tl.condition.length} inspections` : ''}): the linear trend does not explain the change well — do not base decisions on these numbers.`)}
              </div>
            )}
            {f.available && f.reliability === 'moderate' && (
              <div className="mt-1.5 text-amber-800">{t(`موثوقية متوسطة (R² = ${f.r2}) — تُقرأ الأرقام كاتجاه عام فقط.`, `Moderate reliability (R² = ${f.r2}) — read as a general direction only.`)}</div>
            )}
            <div className="mt-1">{t(f.disclaimer_ar, 'Analytical projection from the linear trend of the observed condition index — not a confirmed fact; it ignores rain, treatments and photo framing and needs the specialist’s assessment.')}</div>
          </div>
        </div>
      )}

      {/* damage tracks */}
      <div>
        <div className="text-xs font-bold text-najdi-dark mb-1">{t('تطور كل ضرر عبر الزمن', 'Each damage over time')}</div>
        {tl.tracks.length === 0 ? <p className="text-[11px] text-najdi-muted">{t('لا توجد أضرار مسجلة.', 'No recorded damage.')}</p> : (
          <div className="overflow-x-auto">
            <table className="w-full text-[11px] min-w-[560px]">
              <thead>
                <tr className="text-najdi-muted border-b border-najdi-border">
                  <th className="text-start py-1">{t('الضرر', 'Damage')}</th>
                  {tl.inspections.map((r) => <th key={r.id} className="py-1 font-normal">{fmt(r.created_at)}</th>)}
                  <th className="py-1">{t('الحالة', 'Status')}</th>
                </tr>
              </thead>
              <tbody>
                {tl.tracks.slice(0, 40).map((tr) => (
                  <tr key={tr.id} className="border-b border-najdi-border/60">
                    <td className="py-1"><span className="inline-block w-2.5 h-2.5 rounded-sm me-1 align-middle" style={{ background: tr.color }} />{isRTL ? tr.class_ar : tr.class_en} <span className="font-mono text-najdi-muted">{tr.zone}</span></td>
                    {tl.inspections.map((r) => {
                      const p = tr.points.find((x) => x.inspection_id === r.id);
                      return <td key={r.id} className="text-center py-1">{p ? <span title={isRTL ? SEVERITY_AR[p.severity] || p.severity : p.severity} className="inline-block rounded px-1 bg-najdi-cream">{p.area_pct}%</span> : <span className="text-najdi-muted">·</span>}</td>;
                    })}
                    <td className="text-center py-1"><span className="px-1.5 py-0.5 rounded-full text-white text-[10px] font-bold" style={{ background: TRACK_LABELS[tr.status].color }}>{isRTL ? TRACK_LABELS[tr.status].ar : TRACK_LABELS[tr.status].en}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* photo & result comparison */}
      {tl.inspections.length >= 2 && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <GitCompare className="w-4 h-4 text-najdi-brown" /><b>{t('مقارنة الصور والنتائج بين فحصين', 'Compare photos and results of two inspections')}</b>
            {(['a', 'b'] as const).map((k) => (
              <select key={k} value={pair[k] ?? ''} onChange={(e) => setPair((p) => ({ ...p, [k]: Number(e.target.value) }))} className="p-1.5 rounded border border-najdi-border">
                {tl.inspections.map((r) => <option key={r.id} value={r.id}>{fmt(r.created_at)} · {(r.detections || []).length}</option>)}
              </select>
            ))}
          </div>
          {cmp && (
            <>
              <div className="grid grid-cols-2 gap-2">
                {[cmp.prev, cmp.cur].map((r, i) => (
                  <div key={r.id} className="rounded-lg border border-najdi-border overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {imgOf(r) ? <img src={imgOf(r)} alt="" className="w-full h-40 object-cover" /> : <div className="h-40 bg-najdi-cream" />}
                    <div className="p-1.5 text-[10.5px]"><b>{i === 0 ? t('السابق', 'Earlier') : t('الأحدث', 'Later')}</b> · <span className="font-mono">{r.code}</span> · {fmt(r.created_at)} · {t('مساحة', 'area')} {r.affected_area_percentage ?? 0}%</div>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {(Object.keys(cmp.res.counts) as TrackStatus[]).map((s) => (
                  <span key={s} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-najdi-border"><span className="w-2 h-2 rounded-full" style={{ background: TRACK_LABELS[s].color }} />{isRTL ? TRACK_LABELS[s].ar : TRACK_LABELS[s].en}: <b>{cmp.res.counts[s]}</b></span>
                ))}
              </div>
              <p className="text-[10.5px] text-najdi-muted">{t(cmp.res.caveat_ar, 'Approximate comparison by façade, class and position in the photo; the two photos may be framed differently, so results need specialist verification.')}</p>
            </>
          )}
        </div>
      )}

      {/* alerts */}
      <div>
        <div className="flex items-center gap-1.5 text-xs font-bold text-najdi-dark mb-1"><Bell className="w-4 h-4 text-red-600" />{t('تنبيهات تستدعي مراجعة المختص', 'Alerts for specialist review')} ({open.length})</div>
        {open.length === 0 ? <p className="text-[11px] text-najdi-muted">{t('لا توجد تنبيهات مفتوحة.', 'No open alerts.')}</p> : (
          <ul className="space-y-1">
            {open.slice(0, 10).map((a) => (
              <li key={a.id} className={`text-[11px] rounded border p-1.5 flex items-start gap-1.5 ${a.level === 'critical' ? 'border-red-300 bg-red-50' : 'border-orange-200 bg-orange-50'}`}>
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span className="flex-1">{isRTL ? a.title_ar : a.title_en}<span className="block text-[10px] text-najdi-muted">{new Date(a.created_at).toLocaleString(isRTL ? 'ar-SA' : 'en-GB')}</span></span>
                <button onClick={() => db.alerts.update(a.id!, { status: 'acknowledged', acknowledged_at: new Date().toISOString(), acknowledged_by: 'المختص التراثي' })} className="text-najdi-green font-bold underline shrink-0">{t('تأكيد الاطلاع', 'Acknowledge')}</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
};
