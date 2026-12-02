'use client';

/**
 * Non-destructive testing & remote sensing hub — integration interfaces.
 * Najdiyah does not drive any thermal camera, LiDAR, GPR or ultrasonic device: specialist
 * equipment exports files, RASD validates them, BASEERAH / RIWAQ summarise and interpret them,
 * and DALEEL links them to the building, its digital twin and its time record.
 */
import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { liveQuery } from 'dexie';
import {
  Thermometer, ScanLine, Radar, Waves, Satellite, Plane, Activity, Upload, Info, Box, AlertTriangle, CheckCircle2, Plug
} from 'lucide-react';
import { useLanguage } from '../../lib/LanguageContext';
import { api } from '../../lib/api';
import type { Building } from '../../types';
import { db, NdtRecord, ThermalScanRecord } from '../../lib/storage/db';
import { fieldFromRadiometricCsv, fieldFromThermalImage, compareThermal } from '../../lib/agents/baseerahThermal';
import { runThermalScan, THERMAL_SOURCE_LABEL } from '../../lib/thermalService';
import { parsePointCloud, wallDeviations, compareClouds, parseGprCsv, renderMatrix, parseUpvCsv, parseInsarCsv, normalizedDifference, PointCloud } from '../../lib/ndt';
import { raiseAlert } from '../../lib/agents/daleel';
import { FACADES } from '../../lib/twin/damageTwin';

type Tab = 'thermal' | 'lidar' | 'gpr' | 'ut' | 'remote';

const Card: React.FC<{ title: string; icon: React.ReactNode; children: React.ReactNode; status?: string }> = ({ title, icon, children, status }) => (
  <div className="bg-white rounded-xl border border-najdi-border shadow-sm p-4 space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2 font-bold text-najdi-dark text-sm">{icon}{title}</div>
      {status && <span className="text-[10.5px] px-2 py-0.5 rounded-full border border-slate-300 bg-slate-50 text-slate-700 inline-flex items-center gap-1"><Plug className="w-3 h-3" />{status}</span>}
    </div>
    {children}
  </div>
);

function NdtContent() {
  const { isRTL } = useLanguage();
  const t = (ar: string, en: string) => (isRTL ? ar : en);
  const params = useSearchParams();
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [buildingId, setBuildingId] = useState<number>(Number(params.get('building')) || 1);
  const [tab, setTab] = useState<Tab>((params.get('tab') as Tab) || 'thermal');
  const [records, setRecords] = useState<NdtRecord[]>([]);
  const [thermal, setThermal] = useState<ThermalScanRecord[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // per-tab inputs
  const [facadeIdx, setFacadeIdx] = useState(0);
  const [scale, setScale] = useState({ min: '', max: '' });
  const [upAxis, setUpAxis] = useState<'z' | 'y'>('z');
  const [gprParams, setGprParams] = useState({ dt: '', v: '0.1' });
  const [insarThr, setInsarThr] = useState('5');
  const [bands, setBands] = useState<{ a?: File; b?: File; aName: string; bName: string }>({ aName: 'NIR', bName: 'Red' });
  const [cmpThermal, setCmpThermal] = useState<{ a?: number; b?: number }>({});
  const [cmpLidar, setCmpLidar] = useState<{ a?: number; b?: number; result?: any }>({});
  const [operator, setOperator] = useState('');

  useEffect(() => { api.getBuildings().then(setBuildings).catch(() => {}); }, []);
  useEffect(() => {
    const sub = liveQuery(async () => ({
      r: await db.ndt.where('building_id').equals(buildingId).reverse().sortBy('created_at'),
      th: await db.thermalScans.where('building_id').equals(buildingId).reverse().sortBy('created_at')
    })).subscribe({ next: ({ r, th }) => { setRecords(r); setThermal(th); }, error: () => {} });
    return () => sub.unsubscribe();
  }, [buildingId]);

  const building = buildings.find((b) => b.id === buildingId);
  const facadeId = facadeIdx ? buildingId * 10 + facadeIdx : undefined;
  const ofKind = (k: NdtRecord['kind']) => records.filter((r) => r.kind === k);
  const run = async (fn: () => Promise<string>) => {
    setBusy(true); setMsg(null);
    try { setMsg({ ok: true, text: await fn() }); } catch (e: any) { setMsg({ ok: false, text: e?.message || String(e) }); } finally { setBusy(false); }
  };
  const fmt = (s: string) => new Date(s).toLocaleString(isRTL ? 'ar-SA' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' });
  const save = (kind: NdtRecord['kind'], file: string, summary: any, data?: any) =>
    db.ndt.add({ building_id: buildingId, kind, created_at: new Date().toISOString(), file_name: file, operator: operator || undefined, summary, data, is_demo: false });

  // ── importers ──
  const importThermal = (f?: File) => f && run(async () => {
    let field;
    let sc: { min: number; max: number } | null = null;
    if (/\.(csv|txt)$/i.test(f.name)) field = fieldFromRadiometricCsv(await f.text());
    else {
      const img = await new Promise<HTMLImageElement>((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => rej(new Error('صيغة صورة غير مدعومة')); im.src = URL.createObjectURL(f); });
      const mn = Number(scale.min), mx = Number(scale.max);
      sc = scale.min !== '' && scale.max !== '' && mx > mn ? { min: mn, max: mx } : null;
      field = fieldFromThermalImage(img, 'auto', sc);
    }
    const rec = await runThermalScan({ buildingId, facadeId, field, fileName: f.name, via: 'upload', scale: sc });
    return t(`حُفظ الفحص الحراري (${rec.anomalies.length} منطقة اشتباه) وارتبط بالمبنى والتوأم الرقمي.`, `Thermal scan saved (${rec.anomalies.length} suspicion areas) and linked to the building and twin.`);
  });

  const importLidar = (f?: File) => f && run(async () => {
    const pc = await parsePointCloud(f, upAxis);
    const dev = wallDeviations(pc);
    const summary = { count: pc.count, original_count: pc.original_count, dims: pc.dims, bbox: pc.bbox, walls: dev, up_axis: upAxis };
    const id = Number(await save('lidar', f.name, summary, { points: pc.points }));
    const flagged = dev.filter((d) => d.lean_deg >= 1 || d.max_out_mm >= 30);
    if (flagged.length)
      await raiseAlert({ building_id: buildingId, origin: 'lidar', level: 'warning',
        title_ar: `انحراف هندسي في ${flagged.length} جدار من المسح الليزري (ميل ≥ 1° أو انتفاخ ≥ 30 مم)`, title_en: 'Geometric deviation in laser scan',
        detail_ar: 'قيم مأخوذة من نقاط المسح الفعلية بافتراض محاذاة المسح لمحاور المبنى؛ تستدعي مراجعة المختص.', ref: { type: 'lidar', id } });
    return t(`حُفظ المسح: ${pc.count.toLocaleString()} نقطة، الأبعاد ${pc.dims.width} × ${pc.dims.depth} × ${pc.dims.height} م.`, `Scan saved: ${pc.count} points.`);
  });

  const importGpr = (f?: File) => f && run(async () => {
    const r = parseGprCsv(await f.text(), Number(gprParams.dt) || undefined, Number(gprParams.v) || undefined);
    const k = Math.max(1, Math.ceil(r.traces / 600));
    const img = renderMatrix(r.matrix, r.traces, r.samples);
    await save('gpr', f.name, { traces: r.traces, samples: r.samples, depth_max_m: r.depth_max_m, strong: r.strong_reflections, image: img, dt_ns: Number(gprParams.dt) || null, v_m_ns: Number(gprParams.v) || null, downsample: k });
    return t(`حُفظ مقطع GPR (${r.traces} مسار × ${r.samples} عينة).`, `GPR profile saved.`);
  });

  const importUt = (f?: File) => f && run(async () => {
    const r = parseUpvCsv(await f.text());
    await save('ultrasonic', f.name, { points: r.points, median_ms: r.median_ms, flagged: r.points.filter((p) => p.flag).length });
    return t(`حُفظت ${r.points.length} قراءة موجات فوق صوتية.`, `${r.points.length} UPV readings saved.`);
  });

  const importInsar = (f?: File) => f && run(async () => {
    const thr = Number(insarThr) || 5;
    const series = parseInsarCsv(await f.text(), thr);
    const id = Number(await save('insar', f.name, { series, threshold_mm_yr: thr, flagged: series.filter((s) => s.flag).length }));
    const fl = series.filter((s) => s.flag);
    if (fl.length)
      await raiseAlert({ building_id: buildingId, origin: 'temporal', level: 'warning',
        title_ar: `${fl.length} نقطة InSAR بمعدل إزاحة ≥ ${thr} مم/سنة`, title_en: `${fl.length} InSAR points ≥ ${thr} mm/yr`,
        detail_ar: 'إزاحة على خط النظر من بيانات مستوردة؛ تستدعي تفسير مختص قبل نسبتها لهبوط أرضي.', ref: { type: 'insar', id } });
    return t(`حُفظت سلاسل InSAR لـ ${series.length} نقطة.`, `InSAR series saved for ${series.length} points.`);
  });

  const importBands = () => bands.a && bands.b && run(async () => {
    const r = await normalizedDifference(bands.a!, bands.b!);
    await save('multispectral', `${bands.a!.name} + ${bands.b!.name}`, { ...r, index: `(${bands.aName} − ${bands.bName}) / (${bands.aName} + ${bands.bName})` });
    return t('حُفظت خريطة المؤشر الطيفي.', 'Spectral index map saved.');
  });

  const importDrone = (f?: File) => f && run(async () => {
    const fd = new FormData();
    fd.append('building_id', String(buildingId));
    if (facadeId) fd.append('facade_id', String(facadeId));
    fd.append('source', 'drone');
    fd.append('notes', 'صورة طائرة مسيرة (مستوردة)');
    fd.append('file', f);
    const insp = await api.submitInspection(fd);
    return t(`حُللت صورة الطائرة المسيرة عبر الوكلاء الخمسة: ${insp.detections.length} ضرر — الفحص ${insp.inspection_code}.`, `Drone image analysed: ${insp.detections.length} detections.`);
  });

  const thermalCompare = useMemo(() => {
    const a = thermal.find((x) => x.id === cmpThermal.a), b = thermal.find((x) => x.id === cmpThermal.b);
    if (!a || !b) return null;
    return { a, b, items: compareThermal(a.anomalies, b.anomalies) };
  }, [thermal, cmpThermal]);

  const TABS: { k: Tab; ar: string; en: string; icon: React.ReactNode }[] = [
    { k: 'thermal', ar: 'التصوير الحراري', en: 'Infrared thermography', icon: <Thermometer className="w-4 h-4" /> },
    { k: 'lidar', ar: 'المسح الليزري LiDAR', en: '3D laser scanning', icon: <ScanLine className="w-4 h-4" /> },
    { k: 'gpr', ar: 'الرادار المخترق GPR', en: 'GPR', icon: <Radar className="w-4 h-4" /> },
    { k: 'ut', ar: 'الموجات فوق الصوتية', en: 'Ultrasonic', icon: <Waves className="w-4 h-4" /> },
    { k: 'remote', ar: 'المسيّرات والاستشعار عن بعد', en: 'Drones & remote sensing', icon: <Satellite className="w-4 h-4" /> }
  ];
  const noDevice = t('لا يوجد اتصال بجهاز — استيراد ملفات', 'No device connected — file import');

  return (
    <div className="space-y-4" dir={isRTL ? 'rtl' : 'ltr'} data-nj-keep="">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 bg-white p-4 rounded-xl border border-najdi-border shadow-sm">
        <div>
          <div className="flex items-center gap-2"><ScanLine className="w-5 h-5 text-najdi-green" /><h1 className="text-xl font-bold text-najdi-dark">{t('الفحص غير الإتلافي والاستشعار عن بعد', 'NDT & remote sensing')}</h1></div>
          <p className="text-[11px] text-najdi-muted mt-1">
            {t('واجهات تكامل لاستقبال بيانات الأجهزة المتخصصة وعرضها وربطها بالمبنى والتوأم الرقمي. المنصة لا تنفذ فحص GPR أو الموجات فوق الصوتية أو المسح الليزري بنفسها.',
              'Integration interfaces that receive, display and link specialist-device data to the building and its twin. The platform does not perform GPR, ultrasonic or laser scanning itself.')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select value={buildingId} onChange={(e) => setBuildingId(Number(e.target.value))} className="p-2 bg-najdi-cream rounded-lg border border-najdi-border font-semibold" aria-label={t('المبنى', 'Building')}>
            {buildings.map((b) => <option key={b.id} value={b.id}>{isRTL ? b.name_ar : b.name_en}</option>)}
          </select>
          <input value={operator} onChange={(e) => setOperator(e.target.value)} placeholder={t('اسم المشغل / الجهة (اختياري)', 'Operator (optional)')} className="p-2 rounded-lg border border-najdi-border w-48" />
          <Link href={`/digital-twin?building=${buildingId}`} className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-najdi-green text-white font-semibold"><Box className="w-3.5 h-3.5" />{t('التوأم الرقمي', 'Twin')}</Link>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 text-xs">
        {TABS.map((x) => (
          <button key={x.k} onClick={() => { setTab(x.k); setMsg(null); }} className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border font-semibold ${tab === x.k ? 'bg-najdi-green text-white border-najdi-green' : 'bg-white border-najdi-border text-najdi-dark hover:bg-najdi-cream'}`}>
            {x.icon}{isRTL ? x.ar : x.en}
          </button>
        ))}
        <Link href="/sensors" className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-najdi-border bg-white font-semibold text-najdi-dark hover:bg-najdi-cream"><Activity className="w-4 h-4" />{t('مستشعرات إنترنت الأشياء', 'IoT sensors')}</Link>
      </div>

      {msg && (
        <div className={`p-2.5 rounded-lg text-xs flex items-center gap-2 border ${msg.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-700'}`}>
          {msg.ok ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}{msg.text}
        </div>
      )}
      {busy && <div className="text-xs text-najdi-muted">{t('جارٍ المعالجة…', 'Processing…')}</div>}

      {tab === 'thermal' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card title={t('استيراد صورة حرارية أو مصفوفة إشعاعية', 'Import thermal image or radiometric matrix')} icon={<Upload className="w-4 h-4 text-orange-600" />} status={noDevice}>
            <div className="text-[11px] text-najdi-muted space-y-1">
              <p>{t('• مصفوفة CSV بدرجات الحرارة (تصدير برنامج الكاميرا) = قراءة حقيقية بالدرجة المئوية.', '• CSV temperature matrix (camera software export) = real °C reading.')}</p>
              <p>{t('• صورة حرارية ملونة + قيم مقياس الكاميرا = درجات تقديرية. دون مقياس = تباين نسبي فقط.', '• False-colour image + the camera scale = estimated °C; without a scale = relative contrast only.')}</p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs items-center">
              <select value={facadeIdx} onChange={(e) => setFacadeIdx(Number(e.target.value))} className="p-1.5 rounded border border-najdi-border">
                <option value={0}>{t('الواجهة غير محددة', 'Façade not set')}</option>
                {FACADES.map((f) => <option key={f.key} value={f.index}>{isRTL ? f.nameAr : f.nameEn}</option>)}
              </select>
              <input value={scale.min} onChange={(e) => setScale((s) => ({ ...s, min: e.target.value }))} placeholder="min °C" className="w-20 p-1.5 rounded border border-najdi-border" inputMode="decimal" />
              <input value={scale.max} onChange={(e) => setScale((s) => ({ ...s, max: e.target.value }))} placeholder="max °C" className="w-20 p-1.5 rounded border border-najdi-border" inputMode="decimal" />
              <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-orange-600 text-white font-semibold cursor-pointer"><Upload className="w-3.5 h-3.5" />{t('اختيار ملف', 'Choose file')}
                <input type="file" accept="image/*,.csv,.txt" className="hidden" onChange={(e) => importThermal(e.target.files?.[0])} />
              </label>
            </div>
            <p className="text-[10.5px] text-amber-800 bg-amber-50 border border-amber-200 rounded p-1.5">{t('لا تُستنتج رطوبة مؤكدة من اختلاف الحرارة وحده؛ تُعرض النتائج مؤشرات تستدعي التحقق.', 'Confirmed moisture is never inferred from temperature alone.')}</p>
          </Card>

          <Card title={t('مقارنة صورتين حراريتين عبر الزمن', 'Compare two thermal scans over time')} icon={<Thermometer className="w-4 h-4 text-orange-600" />}>
            <div className="flex flex-wrap gap-2 text-xs">
              {(['a', 'b'] as const).map((k) => (
                <select key={k} value={cmpThermal[k] ?? ''} onChange={(e) => setCmpThermal((c) => ({ ...c, [k]: Number(e.target.value) || undefined }))} className="p-1.5 rounded border border-najdi-border max-w-[240px]">
                  <option value="">{k === 'a' ? t('الفحص الأحدث', 'Current scan') : t('الفحص المرجعي', 'Baseline scan')}</option>
                  {thermal.map((s) => <option key={s.id} value={s.id}>{new Date(s.created_at).toLocaleDateString(isRTL ? 'ar-SA' : 'en-GB')} · {s.is_demo ? 'DEMO' : THERMAL_SOURCE_LABEL[s.source].en.split(' ')[0]} · {s.anomalies.length}</option>)}
                </select>
              ))}
            </div>
            {thermalCompare ? (
              <div className="space-y-2 text-[11px]">
                <div className="grid grid-cols-2 gap-2">
                  {[thermalCompare.a, thermalCompare.b].map((s, i) => (
                    <div key={i} className="relative rounded overflow-hidden border border-najdi-border">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={s.image_data_url} alt="" className="w-full block" />
                      {s.anomalies.map((a: any) => <div key={a.id} className="absolute border border-dashed" style={{ left: `${a.bbox[0] * 100}%`, top: `${a.bbox[1] * 100}%`, width: `${a.bbox[2] * 100}%`, height: `${a.bbox[3] * 100}%`, borderColor: a.kind === 'cold' ? '#22d3ee' : '#fb923c' }} />)}
                      {s.is_demo && <span className="absolute top-1 start-1 text-[9px] font-bold bg-fuchsia-600 text-white px-1 rounded">DEMO</span>}
                    </div>
                  ))}
                </div>
                <ul className="space-y-0.5">
                  {thermalCompare.items.map((it: any, i) => (
                    <li key={i}>• {it.anomaly.kind === 'cold' ? t('أبرد', 'cooler') : t('أدفأ', 'warmer')} — {it.status === 'new' ? t('جديدة', 'new') : it.status === 'persisting' ? `${t('مستمرة', 'persisting')} (${t('تغير المساحة', 'area')} ${it.area_change > 0 ? '+' : ''}${it.area_change}%)` : t('لم تُرصد في الأحدث', 'not observed now')}</li>
                  ))}
                </ul>
                <p className="text-najdi-muted">{t('تفترض المقارنة تأطيراً متقارباً للواجهة نفسها وظروف تصوير مماثلة (الوقت، الطقس).', 'Assumes similar framing of the same façade and similar conditions.')}</p>
              </div>
            ) : <p className="text-[11px] text-najdi-muted">{thermal.length < 2 ? t('يلزم فحصان حراريان لهذا المبنى.', 'Needs two thermal scans for this building.') : t('اختر فحصين للمقارنة.', 'Pick two scans.')}</p>}
          </Card>

          <div className="lg:col-span-2">
            <Card title={t('سجل الفحوصات الحرارية للمبنى', 'Thermal scans of this building')} icon={<Thermometer className="w-4 h-4 text-orange-600" />}>
              {thermal.length === 0 ? <p className="text-[11px] text-najdi-muted">{t('لا توجد فحوصات حرارية بعد.', 'No thermal scans yet.')}</p> : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {thermal.map((s) => (
                    <div key={s.id} className="border border-najdi-border rounded-lg overflow-hidden text-[11px]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={s.image_data_url} alt="" className="w-full h-32 object-cover" />
                      <div className="p-2 space-y-1">
                        <span className={`inline-block px-1.5 py-0.5 rounded border text-[10px] font-bold ${THERMAL_SOURCE_LABEL[s.source].cls}`}>{isRTL ? THERMAL_SOURCE_LABEL[s.source].ar : THERMAL_SOURCE_LABEL[s.source].en}</span>
                        <div className="text-najdi-muted">{fmt(s.created_at)} · {s.captured_via === 'vision' ? t('من النظارة', 'from VISION') : t('مستورد', 'imported')}{s.file_name ? ` · ${s.file_name}` : ''}</div>
                        <div>{isRTL ? s.interpretation?.summary_ar : s.is_demo ? 'DEMO / SIMULATED view derived from a visible photo — not a thermal reading.' : `${s.anomalies.length} area(s) of abnormal thermal contrast to verify (not confirmed moisture).`}</div>
                        {s.stats?.unit === 'C' && <div>{t('المدى: ', 'Range: ')}{s.stats.min}–{s.stats.max} °C</div>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {tab === 'lidar' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <Card title={t('استيراد مسح ليزري / سحابة نقطية', 'Import laser scan / point cloud')} icon={<ScanLine className="w-4 h-4 text-najdi-green" />} status={noDevice}>
            <p className="text-[11px] text-najdi-muted">{t('الصيغ: PLY (نصي أو ثنائي) و XYZ / PTS / CSV بالأمتار. يُخفف العدد إلى 150 ألف نقطة للعرض، وتُحسب الأبعاد والانحرافات من النقاط الفعلية.', 'Formats: PLY (ascii/binary), XYZ/PTS/CSV in metres. Down-sampled to 150k points; dimensions and deviations come from the real points.')}</p>
            <div className="flex flex-wrap gap-2 text-xs items-center">
              <select value={upAxis} onChange={(e) => setUpAxis(e.target.value as any)} className="p-1.5 rounded border border-najdi-border">
                <option value="z">{t('المحور الرأسي Z (أغلب الماسحات)', 'Up axis Z (most scanners)')}</option>
                <option value="y">{t('المحور الرأسي Y', 'Up axis Y')}</option>
              </select>
              <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-najdi-green text-white font-semibold cursor-pointer"><Upload className="w-3.5 h-3.5" />{t('اختيار ملف', 'Choose file')}
                <input type="file" accept=".ply,.xyz,.pts,.txt,.csv" className="hidden" onChange={(e) => importLidar(e.target.files?.[0])} />
              </label>
            </div>
          </Card>
          <Card title={t('مقارنة مسحين دوريين', 'Compare two periodic scans')} icon={<ScanLine className="w-4 h-4 text-najdi-green" />}>
            <div className="flex flex-wrap gap-2 text-xs">
              {(['a', 'b'] as const).map((k) => (
                <select key={k} value={cmpLidar[k] ?? ''} onChange={(e) => setCmpLidar((c) => ({ ...c, [k]: Number(e.target.value) || undefined, result: undefined }))} className="p-1.5 rounded border border-najdi-border">
                  <option value="">{k === 'a' ? t('المسح الأحدث', 'Current') : t('المسح المرجعي', 'Baseline')}</option>
                  {ofKind('lidar').map((r) => <option key={r.id} value={r.id}>{new Date(r.created_at).toLocaleDateString(isRTL ? 'ar-SA' : 'en-GB')} · {r.summary.count}</option>)}
                </select>
              ))}
              <button disabled={!cmpLidar.a || !cmpLidar.b || cmpLidar.a === cmpLidar.b} onClick={() => {
                const A = records.find((r) => r.id === cmpLidar.a), B = records.find((r) => r.id === cmpLidar.b);
                if (A && B) setCmpLidar((c) => ({ ...c, result: compareClouds({ ...A.summary, points: A.data.points } as PointCloud, { ...B.summary, points: B.data.points } as PointCloud) }));
              }} className="px-3 py-1.5 rounded-lg bg-najdi-green text-white font-semibold disabled:opacity-40">{t('قياس الفرق', 'Measure difference')}</button>
            </div>
            {cmpLidar.result && (
              <div className="text-[11px] grid grid-cols-2 gap-1">
                <span>{t('متوسط المسافة', 'Mean distance')}</span><b>{cmpLidar.result.mean_mm ?? '—'} mm</b>
                <span>{t('المئين 95', '95th percentile')}</span><b>{cmpLidar.result.p95_mm ?? '—'} mm</b>
                <span>{t('نقاط تغيرت > 20 مم', 'Points changed > 20 mm')}</span><b>{cmpLidar.result.over_20mm_pct ?? '—'}%</b>
                <span>{t('نقاط متطابقة', 'Matched points')}</span><b>{cmpLidar.result.matched_pct}%</b>
              </div>
            )}
            <p className="text-[10.5px] text-najdi-muted">{t('يفترض أن المسحين مسجلان في نظام إحداثيات واحد؛ الفروق تتضمن ضجيج الجهاز وأخطاء التسجيل.', 'Assumes both scans are registered in one coordinate system; differences include instrument noise and registration error.')}</p>
          </Card>
          <div className="lg:col-span-2">
            <Card title={t('المسوحات المستوردة', 'Imported scans')} icon={<ScanLine className="w-4 h-4 text-najdi-green" />}>
              {ofKind('lidar').length === 0 ? <p className="text-[11px] text-najdi-muted">{t('لا توجد بيانات مسح ليزري فعلية لهذا المبنى؛ التوأم الرقمي يبقى نموذجاً تقريبياً حتى استيراد مسح.', 'No real laser-scan data for this building; the twin stays approximate until a scan is imported.')}</p> : ofKind('lidar').map((r) => (
                <div key={r.id} className="border-t border-najdi-border pt-2 text-[11px] space-y-1">
                  <div className="flex flex-wrap justify-between gap-2"><b className="font-mono">{r.file_name}</b><span className="text-najdi-muted">{fmt(r.created_at)}</span></div>
                  <div>{t('النقاط: ', 'Points: ')}{r.summary.count.toLocaleString()} / {r.summary.original_count.toLocaleString()} · {t('الأبعاد: ', 'Dimensions: ')}{r.summary.dims.width} × {r.summary.dims.depth} × {r.summary.dims.height} {t('م', 'm')}</div>
                  {r.summary.walls?.length > 0 && (
                    <table className="w-full text-[10.5px] mt-1">
                      <thead><tr className="text-najdi-muted"><th className="text-start">{t('الجدار', 'Wall')}</th><th>RMS mm</th><th>{t('انتفاخ للخارج', 'Bulge out')} mm</th><th>{t('ميل', 'Lean')} °</th></tr></thead>
                      <tbody>{r.summary.walls.map((w: any) => <tr key={w.side} className={w.lean_deg >= 1 || w.max_out_mm >= 30 ? 'text-red-700 font-bold' : ''}><td>{w.side}</td><td className="text-center">{w.rms_mm}</td><td className="text-center">{w.max_out_mm}</td><td className="text-center">{w.lean_deg}</td></tr>)}</tbody>
                    </table>
                  )}
                  <Link href={`/digital-twin?building=${buildingId}`} className="text-najdi-green underline font-bold">{t('عرض في التوأم الرقمي (طبقة المسح)', 'View in twin (scan layer)')}</Link>
                </div>
              ))}
            </Card>
          </div>
        </div>
      )}

      {tab === 'gpr' && (
        <Card title={t('الرادار المخترق للجدران والأرض — استيراد نتائج', 'Ground/wall-penetrating radar — import results')} icon={<Radar className="w-4 h-4 text-najdi-green" />} status={noDevice}>
          <p className="text-[11px] text-najdi-muted">{t('صيغة الإدخال: مصفوفة B-scan بصيغة CSV (الصفوف عينات زمنية، الأعمدة مسارات). العمق يُحسب فقط عند إدخال فاصل العينة وسرعة الموجة في المادة.', 'Input: B-scan CSV matrix (rows = time samples, columns = traces). Depth only with sample interval and wave velocity.')}</p>
          <div className="flex flex-wrap gap-2 text-xs items-center">
            <input value={gprParams.dt} onChange={(e) => setGprParams((g) => ({ ...g, dt: e.target.value }))} placeholder={t('فاصل العينة ns', 'Sample interval ns')} className="w-36 p-1.5 rounded border border-najdi-border" />
            <input value={gprParams.v} onChange={(e) => setGprParams((g) => ({ ...g, v: e.target.value }))} placeholder="v m/ns" className="w-24 p-1.5 rounded border border-najdi-border" />
            <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-najdi-green text-white font-semibold cursor-pointer"><Upload className="w-3.5 h-3.5" />{t('اختيار ملف', 'Choose file')}
              <input type="file" accept=".csv,.txt" className="hidden" onChange={(e) => importGpr(e.target.files?.[0])} />
            </label>
          </div>
          {ofKind('gpr').map((r) => (
            <div key={r.id} className="border-t border-najdi-border pt-2 text-[11px] space-y-1">
              <div className="flex justify-between"><b className="font-mono">{r.file_name}</b><span className="text-najdi-muted">{fmt(r.created_at)}</span></div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={r.summary.image} alt="B-scan" className="w-full max-h-64 object-fill rounded border border-najdi-border" style={{ imageRendering: 'pixelated' }} />
              <div>{r.summary.traces} {t('مسار', 'traces')} × {r.summary.samples} {t('عينة', 'samples')}{r.summary.depth_max_m ? ` · ${t('أقصى عمق تقديري', 'max est. depth')} ${r.summary.depth_max_m} م` : ` · ${t('العمق غير محسوب (لا توجد معاملات)', 'depth not computed')}`}</div>
              <div>{t('انعكاسات عالية السعة: ', 'High-amplitude reflections: ')}{r.summary.strong.length}</div>
              <p className="text-najdi-muted">{t('الانعكاسات القوية مؤشرات تحت سطحية تحتاج تفسير مختص في الرادار؛ لا تُعد دليلاً على تجويف دون تحقق.', 'Strong reflections are sub-surface indicators needing a GPR specialist; not proof of a void.')}</p>
            </div>
          ))}
        </Card>
      )}

      {tab === 'ut' && (
        <Card title={t('الموجات فوق الصوتية (سرعة النبضة UPV) — استيراد قياسات', 'Ultrasonic pulse velocity — import measurements')} icon={<Waves className="w-4 h-4 text-najdi-green" />} status={noDevice}>
          <p className="text-[11px] text-najdi-muted">{t('CSV: النقطة، طول المسار (م أو مم)، زمن العبور (ميكروثانية). تُحسب السرعة وتُقارن النقاط نسبياً بوسيط القياسات، لعدم وجود عتبات مطلقة معتمدة للطين.', 'CSV: point, path length (m or mm), transit time (µs). Velocities are compared relative to the median — there are no accepted absolute thresholds for earth.')}</p>
          <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-najdi-green text-white font-semibold cursor-pointer text-xs w-fit"><Upload className="w-3.5 h-3.5" />{t('اختيار ملف', 'Choose file')}
            <input type="file" accept=".csv,.txt" className="hidden" onChange={(e) => importUt(e.target.files?.[0])} />
          </label>
          {ofKind('ultrasonic').map((r) => (
            <div key={r.id} className="border-t border-najdi-border pt-2 text-[11px]">
              <div className="flex justify-between mb-1"><b className="font-mono">{r.file_name}</b><span className="text-najdi-muted">{fmt(r.created_at)} · {t('الوسيط', 'median')} {r.summary.median_ms} m/s</span></div>
              <div className="space-y-0.5">
                {r.summary.points.map((p: any) => (
                  <div key={p.point} className="flex items-center gap-2">
                    <span className="w-16 font-mono">{p.point}</span>
                    <div className="flex-1 h-2 bg-najdi-cream rounded"><div className={`h-2 rounded ${p.flag ? 'bg-red-500' : 'bg-najdi-green'}`} style={{ width: `${Math.min(100, p.relative * 60)}%` }} /></div>
                    <span className="w-20 text-end">{p.velocity_ms} m/s</span>
                  </div>
                ))}
              </div>
              <p className="text-najdi-muted mt-1">{t('النقاط الحمراء أقل من 75% من الوسيط: مؤشر نسبي على ضعف التماسك يستدعي التحقق.', 'Red points are below 75% of the median: a relative indicator of weaker cohesion to verify.')}</p>
            </div>
          ))}
        </Card>
      )}

      {tab === 'remote' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Card title={t('صور الطائرات المسيرة', 'Drone imagery')} icon={<Plane className="w-4 h-4 text-najdi-green" />} status={t('استيراد صور', 'Image import')}>
            <p className="text-[11px] text-najdi-muted">{t('تُحلل صورة المسيرة (للأسطح والأجزاء المرتفعة) عبر الوكلاء الخمسة نفسهم وتُحفظ فحصاً بمصدر «drone».', 'Drone images (roofs, high parts) go through the same five agents and are saved with source “drone”.')}</p>
            <select value={facadeIdx} onChange={(e) => setFacadeIdx(Number(e.target.value))} className="p-1.5 rounded border border-najdi-border text-xs">
              <option value={0}>{t('الواجهة غير محددة', 'Façade not set')}</option>
              {FACADES.map((f) => <option key={f.key} value={f.index}>{isRTL ? f.nameAr : f.nameEn}</option>)}
            </select>
            <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-najdi-green text-white font-semibold cursor-pointer text-xs w-fit"><Upload className="w-3.5 h-3.5" />{t('تحليل صورة', 'Analyse image')}
              <input type="file" accept="image/*" className="hidden" onChange={(e) => importDrone(e.target.files?.[0])} />
            </label>
          </Card>
          <Card title={t('الكاميرات متعددة الأطياف', 'Multispectral')} icon={<Satellite className="w-4 h-4 text-najdi-green" />} status={noDevice}>
            <p className="text-[11px] text-najdi-muted">{t('صورتا نطاقين مسجلتان مكانياً → مؤشر فرق معياري (مثل NIR/Red). يفيد في رصد النمو الحيوي وتباين الأسطح؛ لا يُستنتج منه تلف دون تحقق.', 'Two co-registered band images → normalised difference index. Useful for biological growth and surface contrast; not proof of damage.')}</p>
            <div className="flex flex-wrap gap-2 text-xs">
              <input value={bands.aName} onChange={(e) => setBands((b) => ({ ...b, aName: e.target.value }))} className="w-16 p-1 rounded border border-najdi-border" />
              <input type="file" accept="image/*" onChange={(e) => setBands((b) => ({ ...b, a: e.target.files?.[0] }))} className="text-[10px] max-w-[160px]" />
              <input value={bands.bName} onChange={(e) => setBands((b) => ({ ...b, bName: e.target.value }))} className="w-16 p-1 rounded border border-najdi-border" />
              <input type="file" accept="image/*" onChange={(e) => setBands((b) => ({ ...b, b: e.target.files?.[0] }))} className="text-[10px] max-w-[160px]" />
              <button disabled={!bands.a || !bands.b} onClick={importBands} className="px-3 py-1.5 rounded-lg bg-najdi-green text-white font-semibold disabled:opacity-40">{t('حساب المؤشر', 'Compute')}</button>
            </div>
            {ofKind('multispectral').slice(0, 2).map((r) => (
              <div key={r.id} className="text-[11px] border-t border-najdi-border pt-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={r.summary.image} alt="" className="w-full rounded" />
                <div className="mt-1">{r.summary.index}: {t('المتوسط', 'mean')} {r.summary.mean} · P10 {r.summary.p10} · P90 {r.summary.p90}</div>
              </div>
            ))}
          </Card>
          <Card title={t('بيانات الرادار الفضائي InSAR', 'InSAR')} icon={<Satellite className="w-4 h-4 text-najdi-green" />} status={noDevice}>
            <p className="text-[11px] text-najdi-muted">{t('CSV: النقطة، التاريخ، الإزاحة (مم على خط النظر). يُحسب معدل الإزاحة السنوي بالانحدار الخطي (3 تواريخ على الأقل).', 'CSV: point, date, LOS displacement (mm). Annual rate by linear regression (≥ 3 dates).')}</p>
            <div className="flex gap-2 text-xs items-center">
              <span>{t('عتبة التنبيه مم/سنة', 'Alert mm/yr')}</span>
              <input value={insarThr} onChange={(e) => setInsarThr(e.target.value)} className="w-14 p-1 rounded border border-najdi-border" />
              <label className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-najdi-green text-white font-semibold cursor-pointer"><Upload className="w-3.5 h-3.5" />{t('ملف', 'File')}
                <input type="file" accept=".csv,.txt" className="hidden" onChange={(e) => importInsar(e.target.files?.[0])} />
              </label>
            </div>
            {ofKind('insar').slice(0, 1).map((r) => (
              <ul key={r.id} className="text-[11px] space-y-0.5 border-t border-najdi-border pt-2">
                {r.summary.series.map((s: any) => <li key={s.point} className={s.flag ? 'text-red-700 font-bold' : ''}>{s.point}: {s.velocity_mm_yr ?? '—'} {t('مم/سنة', 'mm/yr')} ({s.series.length} {t('تاريخ', 'dates')})</li>)}
              </ul>
            ))}
          </Card>
        </div>
      )}

      <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-700">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        <span>
          {t('جاهزية التكامل: كل قسم يستقبل ملفات التصدير القياسية للأجهزة اليوم، ويمكن لاحقاً استبدال الاستيراد اليدوي بموصل مباشر للجهاز دون تغيير طريقة التخزين أو الربط بالتوأم. لا يُفترض تثبيت أي مستشعر أو جهاز داخل الجدران الأثرية دون موافقة المختص والجهة المالكة؛ الأولوية للطرق غير التلامسية والقابلة للإزالة.',
            'Integration readiness: each section accepts standard device exports today; a direct device connector can later replace the manual import without changing storage or twin links. No device is assumed to be fixed into historic walls without specialist and owner approval; non-contact, removable methods come first.')}
          {building && <> · {isRTL ? building.name_ar : building.name_en}</>}
        </span>
      </div>
    </div>
  );
}

export default function NdtPage() {
  return (
    <Suspense fallback={<div className="h-40" />}>
      <NdtContent />
    </Suspense>
  );
}
