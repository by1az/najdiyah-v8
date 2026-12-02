'use client';

/**
 * IoT structural-health sensors — integration layer (humidity, temperature, crack width, tilt,
 * vibration). Readings are imported (CSV / JSON) or polled from a gateway URL; RASD validates them,
 * DALEEL stores them with timestamps per building and sensor location, flags abnormal readings and
 * alerts the specialist. No reading is shown unless it was imported — DEMO data is labelled.
 */
import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { liveQuery } from 'dexie';
import { Activity, Upload, Plus, Bell, Link2, AlertTriangle, CheckCircle2, Info, RefreshCw, Trash2 } from 'lucide-react';
import { useLanguage } from '../../lib/LanguageContext';
import { api } from '../../lib/api';
import type { Building } from '../../types';
import { db, SensorRecord, SensorReadingRecord, AlertRecord } from '../../lib/storage/db';
import { SENSOR_TYPES, parseReadings, ingestReadings, pollGateway, loadDemoSensors, evaluate, spikes } from '../../lib/sensors';
import { FACADES } from '../../lib/twin/damageTwin';

function Chart({ readings, sensor, isRTL }: { readings: SensorReadingRecord[]; sensor: SensorRecord; isRTL: boolean }) {
  const W = 520, H = 150, P = 28;
  if (readings.length < 2) return <p className="text-[11px] text-najdi-muted">{isRTL ? 'لا توجد قراءات كافية للرسم.' : 'Not enough readings to plot.'}</p>;
  const xs = readings.map((r) => new Date(r.ts).getTime());
  const vals = readings.map((r) => r.value);
  const lines = [sensor.warn_above, sensor.alarm_above, sensor.warn_below].filter((v): v is number => typeof v === 'number');
  const lo = Math.min(...vals, ...lines), hi = Math.max(...vals, ...lines);
  const x = (t: number) => P + ((t - xs[0]) / (xs[xs.length - 1] - xs[0] || 1)) * (W - 2 * P);
  const y = (v: number) => H - P / 2 - ((v - lo) / (hi - lo || 1)) * (H - P);
  const sp = spikes(readings);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={sensor.code}>
      <rect x="0" y="0" width={W} height={H} fill="#FAF7F2" rx="8" />
      {sensor.warn_above !== undefined && <line x1={P} x2={W - P} y1={y(sensor.warn_above)} y2={y(sensor.warn_above)} stroke="#F97316" strokeDasharray="4 3" />}
      {sensor.alarm_above !== undefined && <line x1={P} x2={W - P} y1={y(sensor.alarm_above)} y2={y(sensor.alarm_above)} stroke="#DC2626" strokeDasharray="4 3" />}
      <polyline fill="none" stroke="#1B4332" strokeWidth="2" points={readings.map((r) => `${x(new Date(r.ts).getTime())},${y(r.value)}`).join(' ')} />
      {readings.map((r) => {
        const st = evaluate(sensor, r.value);
        if (st === 'normal' && !sp.has(r.id!)) return null;
        return <circle key={r.id} cx={x(new Date(r.ts).getTime())} cy={y(r.value)} r="3.5" fill={st === 'alarm' ? '#DC2626' : st === 'warning' ? '#F97316' : '#7C3AED'} />;
      })}
      <text x={P} y={12} fontSize="10" fill="#6C757D">{hi.toFixed(2)} {sensor.unit}</text>
      <text x={P} y={H - 2} fontSize="10" fill="#6C757D">{lo.toFixed(2)}</text>
    </svg>
  );
}

function SensorsContent() {
  const { isRTL } = useLanguage();
  const t = (ar: string, en: string) => (isRTL ? ar : en);
  const params = useSearchParams();
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [buildingId, setBuildingId] = useState<number>(Number(params.get('building')) || 1);
  const [sensors, setSensors] = useState<SensorRecord[]>([]);
  const [readings, setReadings] = useState<Record<number, SensorReadingRecord[]>>({});
  const [alerts, setAlerts] = useState<AlertRecord[]>([]);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [gateway, setGateway] = useState('');
  const [form, setForm] = useState<{ code: string; type: SensorRecord['type']; location: string; facade: number; mounting: SensorRecord['mounting']; approval: string; warn: string; alarm: string }>({ code: '', type: 'moisture', location: '', facade: 0, mounting: 'surface_removable', approval: '', warn: '', alarm: '' });

  useEffect(() => { api.getBuildings().then(setBuildings).catch(() => {}); db.meta.get('iot_gateway_url').then((m) => m && setGateway(m.value)); }, []);
  useEffect(() => {
    const sub = liveQuery(async () => {
      const s = await db.sensors.where('building_id').equals(buildingId).toArray();
      const r: Record<number, SensorReadingRecord[]> = {};
      for (const x of s) r[x.id!] = (await db.sensorReadings.where('sensor_id').equals(x.id!).sortBy('ts')).slice(-500);
      const a = await db.alerts.where('building_id').equals(buildingId).reverse().sortBy('created_at');
      return { s, r, a };
    }).subscribe({ next: ({ s, r, a }) => { setSensors(s); setReadings(r); setAlerts(a); }, error: () => {} });
    return () => sub.unsubscribe();
  }, [buildingId]);

  const run = async (fn: () => Promise<string>) => {
    setMsg(null);
    try { setMsg({ ok: true, text: await fn() }); } catch (e: any) { setMsg({ ok: false, text: e?.message || String(e) }); }
  };

  const register = () => run(async () => {
    if (!form.code.trim() || !form.location.trim()) throw new Error(t('الرمز والموقع مطلوبان', 'Code and location are required'));
    if (form.mounting === 'embedded_with_approval' && !form.approval.trim()) throw new Error(t('التثبيت داخل الجدار يتطلب مرجع موافقة المختص والجهة المالكة', 'Embedded mounting requires an approval reference'));
    if (await db.sensors.where('code').equals(form.code.trim()).count()) throw new Error(t('الرمز مستخدم', 'Code already used'));
    await db.sensors.add({
      building_id: buildingId, code: form.code.trim(), type: form.type, unit: SENSOR_TYPES[form.type].unit, location_ar: form.location.trim(),
      facade_id: form.facade ? buildingId * 10 + form.facade : undefined, mounting: form.mounting, approval_ref: form.approval.trim() || undefined,
      warn_above: form.warn !== '' ? Number(form.warn) : undefined, alarm_above: form.alarm !== '' ? Number(form.alarm) : undefined,
      connection: 'file_import', is_demo: false, created_at: new Date().toISOString()
    });
    setForm((f) => ({ ...f, code: '', location: '', approval: '' }));
    return t('سُجّل المستشعر. استورد قراءاته أو اربط بوابة.', 'Sensor registered. Import its readings or connect a gateway.');
  });

  const importFile = (f?: File) => f && run(async () => {
    const rep = await ingestReadings(parseReadings(await f.text()));
    return t(`قُبلت ${rep.accepted} قراءة، ورُفضت ${rep.rejected.length}${rep.rejected[0] ? ` (مثال: ${rep.rejected[0].reason})` : ''}، تنبيهات جديدة ${rep.alerts}.`, `${rep.accepted} accepted, ${rep.rejected.length} rejected, ${rep.alerts} new alerts.`);
  });

  const poll = () => run(async () => {
    if (!/^https?:\/\//.test(gateway)) throw new Error(t('أدخل رابط بوابة يبدأ بـ http(s)://', 'Enter a gateway URL starting with http(s)://'));
    await db.meta.put({ key: 'iot_gateway_url', value: gateway });
    const rep = await pollGateway(gateway);
    return t(`البوابة: قُبلت ${rep.accepted} قراءة، رُفضت ${rep.rejected.length}.`, `Gateway: ${rep.accepted} accepted, ${rep.rejected.length} rejected.`);
  });

  const removeDemo = () => run(async () => {
    const demo = await db.sensors.where('building_id').equals(buildingId).filter((s) => s.is_demo).toArray();
    for (const s of demo) { await db.sensorReadings.where('sensor_id').equals(s.id!).delete(); await db.sensors.delete(s.id!); }
    return t('أُزيلت بيانات العرض التوضيحي (DEMO) فقط.', 'Only DEMO data was removed.');
  });

  const ack = async (a: AlertRecord) => {
    let who = 'المختص التراثي';
    try { const r = await fetch('/api/auth/me'); if (r.ok) { const d = await r.json(); who = d.user?.full_name || who; } } catch { /* offline */ }
    await db.alerts.update(a.id!, { status: 'acknowledged', acknowledged_by: who, acknowledged_at: new Date().toISOString() });
  };

  const hasDemo = sensors.some((s) => s.is_demo);
  const openAlerts = alerts.filter((a) => a.status === 'open');
  const sample = useMemo(() => 'sensor_code,ts,value\nMST-01,2026-12-01T08:00:00Z,48.2\nMST-01,2026-12-01T10:00:00Z,49.0', []);

  return (
    <div className="space-y-4" dir={isRTL ? 'rtl' : 'ltr'} data-nj-keep="">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 bg-white p-4 rounded-xl border border-najdi-border shadow-sm">
        <div>
          <div className="flex items-center gap-2"><Activity className="w-5 h-5 text-najdi-green" /><h1 className="text-xl font-bold text-najdi-dark">{t('مستشعرات إنترنت الأشياء', 'IoT sensors')}</h1></div>
          <p className="text-[11px] text-najdi-muted mt-1">{t('بنية تكامل لاستقبال قراءات الرطوبة والحرارة واتساع الشقوق والميلان والاهتزاز، وتخزينها بتاريخها ووقتها، وتمييز غير الطبيعي منها، وتنبيه المختص.', 'Receives humidity, temperature, crack-width, tilt and vibration readings, stores them with timestamps, flags abnormal values and alerts the specialist.')}</p>
        </div>
        <select value={buildingId} onChange={(e) => setBuildingId(Number(e.target.value))} className="p-2 bg-najdi-cream rounded-lg border border-najdi-border text-xs font-semibold" aria-label={t('المبنى', 'Building')}>
          {buildings.map((b) => <option key={b.id} value={b.id}>{isRTL ? b.name_ar : b.name_en}</option>)}
        </select>
      </div>

      <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-700">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        {t('لا توجد شبكة مستشعرات ميدانية متصلة حالياً. تظهر القراءات فقط بعد استيرادها أو سحبها من بوابة يحددها المختص. لا يُفترض تثبيت مستشعرات داخل الجدران الأثرية دون موافقة؛ الأولوية للتثبيت السطحي القابل للإزالة أو القياس غير التلامسي.',
          'No field sensor network is connected. Readings appear only after import or gateway polling. Nothing is assumed to be fixed inside historic walls without approval; surface-mounted removable or non-contact sensors come first.')}
      </div>

      {msg && <div className={`p-2.5 rounded-lg text-xs flex items-center gap-2 border ${msg.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-red-50 border-red-200 text-red-700'}`}>{msg.ok ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}{msg.text}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-najdi-border p-4 space-y-2 text-xs">
          <div className="font-bold text-najdi-dark flex items-center gap-1.5"><Plus className="w-4 h-4" />{t('تسجيل مستشعر', 'Register a sensor')}</div>
          <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder={t('رمز المستشعر (كما يرسله الجهاز)', 'Sensor code (as sent by the device)')} className="w-full p-2 rounded border border-najdi-border" />
          <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as any })} className="w-full p-2 rounded border border-najdi-border">
            {Object.entries(SENSOR_TYPES).map(([k, v]) => <option key={k} value={k}>{isRTL ? v.ar : v.en} ({v.unit})</option>)}
          </select>
          <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} placeholder={t('موقع المستشعر على المبنى', 'Location on the building')} className="w-full p-2 rounded border border-najdi-border" />
          <select value={form.facade} onChange={(e) => setForm({ ...form, facade: Number(e.target.value) })} className="w-full p-2 rounded border border-najdi-border">
            <option value={0}>{t('الواجهة غير محددة', 'Façade not set')}</option>
            {FACADES.map((f) => <option key={f.key} value={f.index}>{isRTL ? f.nameAr : f.nameEn}</option>)}
          </select>
          <select value={form.mounting} onChange={(e) => setForm({ ...form, mounting: e.target.value as any })} className="w-full p-2 rounded border border-najdi-border">
            <option value="surface_removable">{t('تثبيت سطحي قابل للإزالة', 'Surface, removable')}</option>
            <option value="non_contact">{t('قياس غير تلامسي', 'Non-contact')}</option>
            <option value="embedded_with_approval">{t('داخل الجدار — بموافقة موثقة فقط', 'Embedded — documented approval only')}</option>
          </select>
          {form.mounting === 'embedded_with_approval' && <input value={form.approval} onChange={(e) => setForm({ ...form, approval: e.target.value })} placeholder={t('مرجع موافقة المختص والجهة المالكة', 'Approval reference')} className="w-full p-2 rounded border border-amber-300" />}
          <div className="flex gap-2">
            <input value={form.warn} onChange={(e) => setForm({ ...form, warn: e.target.value })} placeholder={t('حد التحذير', 'Warn ≥')} className="w-1/2 p-2 rounded border border-najdi-border" inputMode="decimal" />
            <input value={form.alarm} onChange={(e) => setForm({ ...form, alarm: e.target.value })} placeholder={t('حد الإنذار', 'Alarm ≥')} className="w-1/2 p-2 rounded border border-najdi-border" inputMode="decimal" />
          </div>
          <p className="text-[10px] text-najdi-muted">{t('الحدود يحددها المختص لكل موقع؛ لا تضع المنصة حدوداً افتراضية للقراءات الحقيقية.', 'Thresholds are set by the specialist per location; the platform sets none for real readings.')}</p>
          <button onClick={register} className="w-full py-2 rounded-lg bg-najdi-green text-white font-semibold">{t('تسجيل', 'Register')}</button>
        </div>

        <div className="bg-white rounded-xl border border-najdi-border p-4 space-y-2 text-xs">
          <div className="font-bold text-najdi-dark flex items-center gap-1.5"><Upload className="w-4 h-4" />{t('استقبال القراءات', 'Receive readings')}</div>
          <label className="flex items-center justify-center gap-1 py-2 rounded-lg bg-najdi-green text-white font-semibold cursor-pointer"><Upload className="w-3.5 h-3.5" />{t('استيراد CSV / JSON', 'Import CSV / JSON')}
            <input type="file" accept=".csv,.json,.txt" className="hidden" onChange={(e) => importFile(e.target.files?.[0])} />
          </label>
          <pre className="bg-najdi-cream rounded p-2 text-[10px] font-mono overflow-x-auto" dir="ltr">{sample}</pre>
          <div className="font-semibold mt-2 flex items-center gap-1"><Link2 className="w-3.5 h-3.5" />{t('بوابة المستشعرات (HTTP GET → JSON)', 'Sensor gateway (HTTP GET → JSON)')}</div>
          <input value={gateway} onChange={(e) => setGateway(e.target.value)} placeholder="https://gateway.example/readings" className="w-full p-2 rounded border border-najdi-border font-mono" dir="ltr" />
          <button onClick={poll} className="w-full py-2 rounded-lg border border-najdi-green text-najdi-green font-semibold inline-flex items-center justify-center gap-1"><RefreshCw className="w-3.5 h-3.5" />{t('سحب القراءات الآن', 'Poll now')}</button>
          <p className="text-[10px] text-najdi-muted">{t('رَصْد يتحقق من كل قراءة: مستشعر مسجل، طابع زمني صالح، قيمة ضمن النطاق الفيزيائي.', 'RASD checks each reading: registered sensor, valid timestamp, physically plausible value.')}</p>
          <div className="border-t border-najdi-border pt-2 flex flex-wrap gap-2">
            <button onClick={() => run(async () => { await loadDemoSensors(buildingId); return t('حُمّلت بيانات DEMO موسومة (لا تولد تنبيهات).', 'Labelled DEMO data loaded (no alerts).'); })} className="px-2 py-1.5 rounded border border-fuchsia-300 text-fuchsia-800 bg-fuchsia-50 font-semibold">{t('تحميل بيانات تجريبية DEMO', 'Load DEMO data')}</button>
            {hasDemo && <button onClick={removeDemo} className="px-2 py-1.5 rounded border border-najdi-border inline-flex items-center gap-1"><Trash2 className="w-3 h-3" />{t('إزالة DEMO', 'Remove DEMO')}</button>}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-najdi-border p-4 space-y-2 text-xs">
          <div className="font-bold text-najdi-dark flex items-center gap-1.5"><Bell className="w-4 h-4 text-red-600" />{t('تنبيهات دَليل للمختص', 'DALEEL alerts')} <span className="text-najdi-muted font-normal">({openAlerts.length} {t('مفتوح', 'open')})</span></div>
          {alerts.length === 0 ? <p className="text-najdi-muted">{t('لا توجد تنبيهات لهذا المبنى.', 'No alerts for this building.')}</p> : (
            <ul className="space-y-1.5 max-h-80 overflow-y-auto">
              {alerts.slice(0, 30).map((a) => (
                <li key={a.id} className={`border rounded p-2 ${a.status === 'open' ? (a.level === 'critical' ? 'border-red-300 bg-red-50' : 'border-orange-200 bg-orange-50') : 'border-najdi-border opacity-70'}`}>
                  <div className="font-semibold">{isRTL ? a.title_ar : a.title_en}</div>
                  <div className="text-[10px] text-najdi-muted">{new Date(a.created_at).toLocaleString(isRTL ? 'ar-SA' : 'en-GB')} · {a.origin}</div>
                  {a.status === 'open' ? <button onClick={() => ack(a)} className="mt-1 text-najdi-green font-bold underline">{t('تأكيد الاطلاع', 'Acknowledge')}</button> : <div className="text-[10px]">{t('اطلع عليه: ', 'Acknowledged by: ')}{a.acknowledged_by}</div>}
                </li>
              ))}
            </ul>
          )}
          <Link href={`/monitoring?building=${buildingId}`} className="text-najdi-green underline font-bold">{t('السجل الزمني للمبنى', 'Building time record')}</Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {sensors.length === 0 && <div className="lg:col-span-2 text-center text-xs text-najdi-muted bg-white rounded-xl border border-najdi-border p-6">{t('لا توجد مستشعرات مسجلة لهذا المبنى.', 'No sensors registered for this building.')}</div>}
        {sensors.map((s) => {
          const rs = readings[s.id!] || [];
          const last = rs[rs.length - 1];
          const st = last ? evaluate(s, last.value) : 'normal';
          return (
            <div key={s.id} className="bg-white rounded-xl border border-najdi-border p-4 space-y-2 text-xs">
              <div className="flex flex-wrap justify-between gap-2">
                <div>
                  <div className="font-bold text-najdi-dark"><span className="font-mono">{s.code}</span> · {isRTL ? SENSOR_TYPES[s.type].ar : SENSOR_TYPES[s.type].en}</div>
                  <div className="text-najdi-muted">{s.location_ar}</div>
                </div>
                <div className="text-end">
                  {s.is_demo && <span className="inline-block px-1.5 py-0.5 rounded bg-fuchsia-600 text-white text-[10px] font-bold">DEMO / SIMULATED</span>}
                  {last && <div className={`font-bold text-sm ${st === 'alarm' ? 'text-red-600' : st === 'warning' ? 'text-orange-600' : 'text-najdi-green'}`}>{last.value} {s.unit}</div>}
                  {last && <div className="text-[10px] text-najdi-muted">{new Date(last.ts).toLocaleString(isRTL ? 'ar-SA' : 'en-GB')}</div>}
                </div>
              </div>
              <Chart readings={rs} sensor={s} isRTL={isRTL} />
              <div className="text-[10px] text-najdi-muted">{rs.length} {t('قراءة', 'readings')} · {t('نقاط برتقالية/حمراء: تجاوز الحدود، بنفسجية: تغير مفاجئ', 'orange/red: thresholds, purple: abrupt change')} · {s.mounting === 'embedded_with_approval' ? `${t('موافقة', 'approval')}: ${s.approval_ref}` : s.mounting === 'non_contact' ? t('غير تلامسي', 'non-contact') : t('سطحي قابل للإزالة', 'surface, removable')}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function SensorsPage() {
  return (
    <Suspense fallback={<div className="h-40" />}>
      <SensorsContent />
    </Suspense>
  );
}
