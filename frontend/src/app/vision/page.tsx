'use client';

/**
 * NAJDIYAH VISION — smart-glasses inspection, simulated in the browser (no glasses hardware).
 * Every finding comes from the real engine: RASD anonymises the frame, BASEERAH runs the trained
 * model, RIWAQ grades severity; "capture" runs the full five-agent NAWA pipeline and saves the
 * inspection to the building record (source: vision). Thermal mode uses a real thermal image or
 * radiometric matrix when provided; otherwise a DEMO / SIMULATED view clearly labelled as such.
 */
import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { liveQuery } from 'dexie';
import {
  Glasses, Camera, Upload, Video, ScanLine, Save, Volume2, VolumeX, Thermometer, Eye, Layers,
  MapPin, Wifi, WifiOff, Cpu, AlertTriangle, X, Box, History, Square, Pause, Play
} from 'lucide-react';
import { useLanguage } from '../../lib/LanguageContext';
import { api } from '../../lib/api';
import type { Building } from '../../types';
import { db, VisionSessionRecord, ThermalScanRecord } from '../../lib/storage/db';
import { anonymizeCanvas } from '../../lib/agents/rasd';
import { detectHeritageDamages } from '../../lib/agents/baseerah';
import { assessDamageAndRecommend, AnalyzedDetection } from '../../lib/agents/riwaq';
import {
  analyzeThermalField, fieldFromRadiometricCsv, fieldFromThermalImage, renderField, simulateFieldFromVisible,
  ThermalAnalysis, ThermalAnomaly, ThermalField
} from '../../lib/agents/baseerahThermal';
import { describeAnomaly } from '../../lib/agents/riwaqThermal';
import { runThermalScan, THERMAL_SOURCE_LABEL } from '../../lib/thermalService';
import { getDamageClass, getSeverityColor } from '../../lib/damageColors';
import { FACADES } from '../../lib/twin/damageTwin';
import { SEVERITY_AR } from '../../lib/twin/damageTwin';

type Source = 'none' | 'camera' | 'image' | 'video';
type ViewMode = 'normal' | 'thermal' | 'combined';
const MAX_SIDE = 1280;
const BANDS = 10;

interface LiveResult {
  w: number;
  h: number;
  snapshot: string; // anonymised frame
  detections: AnalyzedDetection[];
  overall: string;
  overall_ar: string;
}

function beep(urgent: boolean) {
  try {
    const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
    const ctx = new AC();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.value = urgent ? 880 : 620;
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + (urgent ? 0.5 : 0.25));
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.55);
    if (urgent) {
      const o2 = ctx.createOscillator();
      o2.frequency.value = 1040;
      o2.connect(g);
      o2.start(ctx.currentTime + 0.18);
      o2.stop(ctx.currentTime + 0.5);
    }
    setTimeout(() => ctx.close(), 900);
  } catch { /* audio unavailable */ }
  try { navigator.vibrate?.(urgent ? [120, 60, 120] : 80); } catch { /* no vibration */ }
}

function VisionContent() {
  const { isRTL } = useLanguage();
  const t = (ar: string, en: string) => (isRTL ? ar : en);
  const params = useSearchParams();

  const [buildings, setBuildings] = useState<Building[]>([]);
  const [buildingId, setBuildingId] = useState<number>(Number(params.get('building')) || 1);
  const [facadeIdx, setFacadeIdx] = useState<number>(0); // 0 = not specified
  const [source, setSource] = useState<Source>('none');
  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [mediaAspect, setMediaAspect] = useState(4 / 3);
  const [frozen, setFrozen] = useState(false);
  const [view, setView] = useState<ViewMode>('normal');
  const [sound, setSound] = useState(true);
  const [online, setOnline] = useState(true);
  const [gps, setGps] = useState<{ lat: number; lng: number; acc: number } | null>(null);
  const [gpsState, setGpsState] = useState<'off' | 'waiting' | 'ok' | 'denied'>('off');
  const [model, setModel] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LiveResult | null>(null);
  const [scanPos, setScanPos] = useState<number | null>(null); // 0..1 while sweeping
  const [covered, setCovered] = useState<boolean[]>(Array(BANDS).fill(false));
  const [revealY, setRevealY] = useState(1);
  const [selected, setSelected] = useState<AnalyzedDetection | null>(null);
  const [selectedTh, setSelectedTh] = useState<ThermalAnomaly | null>(null);
  const [flash, setFlash] = useState<null | 'warning' | 'critical'>(null);
  const [liveMode, setLiveMode] = useState(false);
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [saved, setSaved] = useState<{ inspectionId: number; code: string; thermalId?: number } | null>(null);
  const [saveDemoThermal, setSaveDemoThermal] = useState(false);

  // thermal
  const [thermalField, setThermalField] = useState<ThermalField | null>(null);
  const [thermalImg, setThermalImg] = useState<string | null>(null);
  const [thermalAn, setThermalAn] = useState<ThermalAnalysis | null>(null);
  const [thermalName, setThermalName] = useState<string>('');
  const [thermalScale, setThermalScale] = useState<{ min: string; max: string }>({ min: '', max: '' });
  const [sessions, setSessions] = useState<VisionSessionRecord[]>([]);
  const [visionThermal, setVisionThermal] = useState<ThermalScanRecord[]>([]);

  const videoRef = useRef<HTMLVideoElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const watchRef = useRef<number | null>(null);
  const busyRef = useRef(false);
  const frozenFrameRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    api.getBuildings().then(setBuildings).catch(() => {});
    setOnline(navigator.onLine);
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);

  useEffect(() => {
    const sub = liveQuery(async () => ({
      s: await db.visionSessions.orderBy('started_at').reverse().limit(20).toArray(),
      th: await db.thermalScans.filter((x) => x.captured_via === 'vision').reverse().sortBy('created_at')
    })).subscribe({ next: ({ s, th }) => { setSessions(s); setVisionThermal(th.slice(0, 20)); }, error: () => {} });
    return () => sub.unsubscribe();
  }, []);

  const building = buildings.find((b) => b.id === buildingId);
  const facadeId = facadeIdx ? buildingId * 10 + facadeIdx : undefined;

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
  };
  useEffect(() => () => { stopCamera(); if (watchRef.current !== null) navigator.geolocation.clearWatch(watchRef.current); }, []);

  const startGps = () => {
    if (!('geolocation' in navigator) || watchRef.current !== null) return;
    setGpsState('waiting');
    watchRef.current = navigator.geolocation.watchPosition(
      (p) => { setGps({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }); setGpsState('ok'); },
      () => setGpsState('denied'),
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 }
    );
  };

  const openSession = async (src: Source) => {
    const id = Number(await db.visionSessions.add({ building_id: buildingId, started_at: new Date().toISOString(), source: src as any, inspection_ids: [], thermal_ids: [], scans: 0, alerts: 0, gps: null }));
    setSessionId(id);
  };

  const resetFindings = () => {
    setResult(null); setSelected(null); setSelectedTh(null); setCovered(Array(BANDS).fill(false)); setFrozen(false); setSaved(null); setError(null);
  };

  const startCamera = async () => {
    resetFindings();
    try {
      stopCamera();
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 } }, audio: false });
      streamRef.current = stream;
      setMediaUrl(null);
      setSource('camera');
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 0);
      startGps();
      await openSession('camera');
    } catch {
      setError(t('تعذر تشغيل الكاميرا: لم يُمنح الإذن أو لا توجد كاميرا. يمكنك رفع صورة أو مقطع بدلاً من ذلك.', 'Camera unavailable or permission denied. You can upload a photo or a video instead.'));
    }
  };

  const onFile = async (f: File | undefined, kind: 'image' | 'video') => {
    if (!f) return;
    resetFindings();
    stopCamera();
    setMediaUrl(URL.createObjectURL(f));
    setSource(kind);
    await openSession(kind);
  };

  // ── frame capture ──
  const grabFrame = useCallback((): HTMLCanvasElement | null => {
    const el: any = source === 'image' ? imgRef.current : videoRef.current;
    if (!el) return null;
    const W = el.naturalWidth || el.videoWidth, H = el.naturalHeight || el.videoHeight;
    if (!W || !H) return null;
    const k = Math.min(1, MAX_SIDE / Math.max(W, H));
    const c = document.createElement('canvas');
    c.width = Math.round(W * k); c.height = Math.round(H * k);
    c.getContext('2d')!.drawImage(el, 0, 0, c.width, c.height);
    return c;
  }, [source]);

  const raiseFor = useCallback(async (dets: AnalyzedDetection[]) => {
    const urgent = dets.filter((d) => d.preliminary_severity === 'High' || d.preliminary_severity === 'Critical / Urgent Review Required');
    if (!urgent.length) return;
    const crit = urgent.some((d) => d.preliminary_severity.startsWith('Critical'));
    setFlash(crit ? 'critical' : 'warning');
    setTimeout(() => setFlash(null), 1600);
    if (sound) beep(crit);
    if (sessionId) {
      const s = await db.visionSessions.get(sessionId);
      if (s) await db.visionSessions.update(sessionId, { alerts: (s.alerts || 0) + 1 });
    }
  }, [sound, sessionId]);

  /** RASD (anonymise) → BASEERAH (trained model) → RIWAQ (severity). Not persisted. */
  const analyzeFrame = useCallback(async (frame: HTMLCanvasElement): Promise<LiveResult> => {
    const priv = document.createElement('canvas');
    await anonymizeCanvas(frame, priv);
    if (model !== 'ready') setModel('loading');
    const det = await detectHeritageDamages(priv);
    setModel('ready');
    const { severity } = assessDamageAndRecommend(det.detections, priv.width, priv.height, null);
    return {
      w: priv.width, h: priv.height, snapshot: priv.toDataURL('image/jpeg', 0.85),
      detections: severity.analyzed_detections, overall: severity.overall_severity, overall_ar: severity.overall_severity_ar
    };
  }, [model]);

  const updateSimThermal = useCallback((frame: HTMLCanvasElement) => {
    if (thermalField && thermalField.source !== 'simulated') return;
    const f = simulateFieldFromVisible(frame);
    setThermalField(f);
    setThermalImg(renderField(f, 'iron', 480));
    setThermalAn(analyzeThermalField(f));
    setThermalName('');
  }, [thermalField]);

  // ── top-to-bottom wall scan ──
  const scan = async () => {
    if (busyRef.current || source === 'none') return;
    const frame = grabFrame();
    if (!frame) { setError(t('لا يوجد إطار جاهز بعد', 'No frame available yet')); return; }
    busyRef.current = true;
    frozenFrameRef.current = frame;
    setBusy(t('مسح الجدار…', 'Scanning wall…'));
    setError(null); setSelected(null); setSaved(null);
    setFrozen(true);
    setCovered(Array(BANDS).fill(false));
    setRevealY(0);
    setMediaAspect(frame.width / frame.height);
    if (view !== 'normal') updateSimThermal(frame);
    const analysis = analyzeFrame(frame);
    // sweep: bands become "inspected" as the line passes
    const t0 = performance.now(), dur = 2600;
    await new Promise<void>((resolve) => {
      const step = () => {
        const p = Math.min(1, (performance.now() - t0) / dur);
        setScanPos(p);
        setCovered((c) => c.map((v, i) => v || (i + 1) / BANDS <= p + 0.001));
        if (p < 1) setTimeout(step, 33); else resolve();
      };
      step();
    });
    try {
      const r = await analysis;
      setResult(r);
      // reveal detections top→bottom quickly once results are in
      const t1 = performance.now();
      await new Promise<void>((resolve) => {
        const step = () => {
          const p = Math.min(1, (performance.now() - t1) / 700);
          setRevealY(p);
          if (p < 1) setTimeout(step, 33); else resolve();
        };
        step();
      });
      await raiseFor(r.detections);
      if (sessionId) {
        const s = await db.visionSessions.get(sessionId);
        if (s) await db.visionSessions.update(sessionId, { scans: (s.scans || 0) + 1, gps: gps ? { lat: gps.lat, lng: gps.lng } : s.gps });
      }
    } catch (e: any) {
      setModel('error');
      setError(e?.message || t('تعذر تحليل الإطار', 'Frame analysis failed'));
    } finally {
      setScanPos(null);
      setBusy(null);
      busyRef.current = false;
    }
  };

  // ── live analysis loop (every ~5 s while enabled) ──
  useEffect(() => {
    if (!liveMode || frozen || (source !== 'camera' && source !== 'video')) return;
    let stop = false;
    const tick = async () => {
      if (stop) return;
      if (!busyRef.current) {
        const f = grabFrame();
        if (f) {
          busyRef.current = true;
          try {
            setMediaAspect(f.width / f.height);
            if (view !== 'normal') updateSimThermal(f);
            const r = await analyzeFrame(f);
            if (!stop) { setResult(r); setRevealY(1); await raiseFor(r.detections); }
          } catch { setModel('error'); } finally { busyRef.current = false; }
        }
      }
      if (!stop) setTimeout(tick, 5000);
    };
    tick();
    return () => { stop = true; };
  }, [liveMode, frozen, source, grabFrame, analyzeFrame, raiseFor, view, updateSimThermal]);

  // ── capture: full NAWA pipeline, saved to the building record ──
  const capture = async () => {
    if (busyRef.current) return;
    // under a freeze, save exactly the frame that was scanned
    const srcCanvas = frozen && frozenFrameRef.current ? frozenFrameRef.current : grabFrame();
    if (!srcCanvas) return;
    busyRef.current = true;
    setBusy(t('حفظ الالتقاط عبر الوكلاء الخمسة…', 'Saving capture through the five agents…'));
    setError(null);
    try {
      const blob: Blob = await new Promise((res) => srcCanvas!.toBlob((b) => res(b!), 'image/jpeg', 0.92));
      const fd = new FormData();
      fd.append('building_id', String(buildingId));
      if (facadeId) fd.append('facade_id', String(facadeId));
      if (gps) { fd.append('gps_lat', String(gps.lat)); fd.append('gps_lng', String(gps.lng)); }
      fd.append('notes', 'NAJDIYAH VISION capture');
      fd.append('source', 'vision');
      fd.append('file', new File([blob], 'vision-capture.jpg', { type: 'image/jpeg' }));
      const insp = await api.submitInspection(fd);
      let thermalId: number | undefined;
      if (thermalField && (thermalField.source !== 'simulated' || saveDemoThermal)) {
        const rec = await runThermalScan({
          buildingId, facadeId, inspectionId: insp.id, field: thermalField, fileName: thermalName || undefined, via: 'vision',
          scale: thermalField.source === 'scaled' ? { min: Number(thermalScale.min), max: Number(thermalScale.max) } : null
        });
        thermalId = rec.id;
      }
      if (sessionId) {
        const s = await db.visionSessions.get(sessionId);
        if (s) await db.visionSessions.update(sessionId, {
          inspection_ids: [...(s.inspection_ids || []), insp.id],
          thermal_ids: thermalId ? [...(s.thermal_ids || []), thermalId] : s.thermal_ids,
          ended_at: new Date().toISOString()
        });
      }
      setSaved({ inspectionId: insp.id, code: insp.inspection_code, thermalId });
    } catch (e: any) {
      setError(e?.message || t('تعذر حفظ الالتقاط', 'Capture could not be saved'));
    } finally {
      setBusy(null);
      busyRef.current = false;
    }
  };

  // ── thermal inputs ──
  const onThermalImage = async (f?: File) => {
    if (!f) return;
    setError(null);
    try {
      if (/\.(csv|txt)$/i.test(f.name)) {
        const field = fieldFromRadiometricCsv(await f.text());
        setThermalField(field);
      } else {
        const img = await new Promise<HTMLImageElement>((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = URL.createObjectURL(f); });
        const mn = Number(thermalScale.min), mx = Number(thermalScale.max);
        const scale = thermalScale.min !== '' && thermalScale.max !== '' && Number.isFinite(mn) && Number.isFinite(mx) && mx > mn ? { min: mn, max: mx } : null;
        setThermalField(fieldFromThermalImage(img, 'auto', scale));
      }
      setThermalName(f.name);
      if (view === 'normal') setView('thermal');
    } catch (e: any) {
      setError(e?.message || t('تعذر قراءة الملف الحراري', 'Thermal file could not be read'));
    }
  };
  useEffect(() => {
    if (!thermalField) return;
    setThermalImg(renderField(thermalField, thermalField.palette && thermalField.palette !== 'gray' ? thermalField.palette : 'iron', 480));
    setThermalAn(analyzeThermalField(thermalField));
  }, [thermalField]);

  // when switching to thermal with no real thermal source, build the DEMO view from the current frame
  useEffect(() => {
    if (view === 'normal' || (thermalField && thermalField.source !== 'simulated')) return;
    const f = grabFrame();
    if (f) updateSimThermal(f);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, source]);

  const thermalIsDemo = !thermalField || thermalField.source === 'simulated';
  const counts = useMemo(() => {
    const d = result?.detections || [];
    return {
      total: d.length,
      urgent: d.filter((x) => x.preliminary_severity === 'High' || x.preliminary_severity.startsWith('Critical')).length,
      top: d.slice().sort((a, b) => b.confidence - a.confidence)[0]
    };
  }, [result]);

  const sevLabel = (s: string) => (isRTL ? SEVERITY_AR[s] || s : s);
  const showThermalLayer = view !== 'normal' && thermalImg;
  const thermalOnly = view === 'thermal' && thermalImg && thermalField && thermalField.source !== 'simulated' && source === 'none';

  return (
    <div className="space-y-4" dir={isRTL ? 'rtl' : 'ltr'} data-nj-keep="">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 bg-white p-4 rounded-xl border border-najdi-border shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <Glasses className="w-5 h-5 text-najdi-gold" />
            <h1 className="text-xl font-bold text-najdi-dark">{t('النظارة الذكية', 'NAJDIYAH VISION')} <span className="text-xs font-normal text-najdi-muted">| NAJDIYAH VISION</span></h1>
          </div>
          <p className="text-[11px] text-najdi-muted mt-1">
            {t('محاكاة تفاعلية لنظارة مهندس الترميم داخل المنصة (دون جهاز فعلي). النتائج من محرك التحليل الفعلي: رَصْد ← بَصيرة ← رِواق، والالتقاط يمر بالوكلاء الخمسة ويُحفظ في سجل المبنى.',
              'Interactive simulation of the conservator’s glasses (no hardware). Findings come from the real engine; captures go through the five agents and are saved to the building record.')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select value={buildingId} onChange={(e) => setBuildingId(Number(e.target.value))} className="p-2 bg-najdi-cream rounded-lg border border-najdi-border font-semibold" aria-label={t('المبنى', 'Building')}>
            {buildings.map((b) => <option key={b.id} value={b.id}>{isRTL ? b.name_ar : b.name_en}</option>)}
          </select>
          <select value={facadeIdx} onChange={(e) => setFacadeIdx(Number(e.target.value))} className="p-2 bg-najdi-cream rounded-lg border border-najdi-border" aria-label={t('الواجهة', 'Façade')}>
            <option value={0}>{t('الواجهة غير محددة', 'Façade not specified')}</option>
            {FACADES.map((f) => <option key={f.key} value={f.index}>{isRTL ? f.nameAr : f.nameEn}</option>)}
          </select>
        </div>
      </div>

      {/* Sources */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <button onClick={startCamera} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-najdi-green text-white font-semibold hover:bg-najdi-dark"><Camera className="w-4 h-4 text-najdi-gold" /> {t('تشغيل كاميرا الجهاز', 'Start device camera')}</button>
        <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-najdi-border font-semibold cursor-pointer hover:bg-najdi-cream">
          <Upload className="w-4 h-4 text-najdi-brown" /> {t('رفع صورة', 'Upload photo')}
          <input type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0], 'image')} />
        </label>
        <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-najdi-border font-semibold cursor-pointer hover:bg-najdi-cream">
          <Video className="w-4 h-4 text-najdi-brown" /> {t('رفع مقطع مسجل', 'Upload video')}
          <input type="file" accept="video/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0], 'video')} />
        </label>
        <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-orange-300 font-semibold cursor-pointer hover:bg-orange-50">
          <Thermometer className="w-4 h-4 text-orange-600" /> {t('صورة حرارية حقيقية / مصفوفة CSV', 'Real thermal image / CSV matrix')}
          <input type="file" accept="image/*,.csv,.txt" className="hidden" onChange={(e) => onThermalImage(e.target.files?.[0])} />
        </label>
        <span className="inline-flex items-center gap-1 text-[11px] text-najdi-muted">
          {t('مقياس الكاميرا الحرارية (اختياري):', 'Thermal camera scale (optional):')}
          <input value={thermalScale.min} onChange={(e) => setThermalScale((s) => ({ ...s, min: e.target.value }))} placeholder="min °C" className="w-16 p-1 rounded border border-najdi-border" inputMode="decimal" />
          <input value={thermalScale.max} onChange={(e) => setThermalScale((s) => ({ ...s, max: e.target.value }))} placeholder="max °C" className="w-16 p-1 rounded border border-najdi-border" inputMode="decimal" />
        </span>
      </div>

      {error && (
        <div className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center gap-2"><AlertTriangle className="w-4 h-4" /> {error}</div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        {/* ── The lens ── */}
        <div className="xl:col-span-2">
          <div className={`relative rounded-[38px] p-3 sm:p-4 bg-gradient-to-b from-stone-800 via-stone-900 to-black shadow-2xl border border-stone-700 ${flash === 'critical' ? 'ring-4 ring-red-500' : flash === 'warning' ? 'ring-4 ring-orange-400' : ''}`}>
            <div className="relative rounded-[28px] overflow-hidden bg-black h-[58vh] min-h-[360px] max-h-[640px] flex items-center justify-center">
              {source === 'none' && !thermalOnly ? (
                <div className="text-center text-stone-400 text-xs px-6 space-y-2">
                  <Glasses className="w-10 h-10 mx-auto text-amber-400" />
                  <p>{t('ابدأ بتشغيل الكاميرا أو رفع صورة أو مقطع لجدار طيني.', 'Start the camera or upload a photo or video of an earthen wall.')}</p>
                </div>
              ) : (
                <div className="relative max-w-full max-h-full" style={{ aspectRatio: `${mediaAspect}`, height: '100%' }}>
                  {/* media — kept mounted so a capture can re-read the original frame under a freeze */}
                  {source === 'image' && mediaUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img ref={imgRef} src={mediaUrl} alt="" className="absolute inset-0 w-full h-full object-fill" onLoad={(e) => setMediaAspect(e.currentTarget.naturalWidth / e.currentTarget.naturalHeight)} />
                  )}
                  {(source === 'camera' || source === 'video') && (
                    <video ref={videoRef} src={source === 'video' ? mediaUrl || undefined : undefined} className="absolute inset-0 w-full h-full object-fill" playsInline muted loop autoPlay
                      onLoadedMetadata={(e) => setMediaAspect(e.currentTarget.videoWidth / e.currentTarget.videoHeight || 4 / 3)} />
                  )}
                  {frozen && result && (
                    // anonymised frame analysed by the agents
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={result.snapshot} alt="" className="absolute inset-0 w-full h-full object-fill" />
                  )}

                  {/* thermal layer */}
                  {showThermalLayer && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={thermalImg!} alt="" className="absolute inset-0 w-full h-full object-fill pointer-events-none"
                      style={{ opacity: view === 'thermal' ? 1 : 0.72, mixBlendMode: view === 'combined' ? 'overlay' : 'normal' }} />
                  )}
                  {view !== 'normal' && thermalAn?.anomalies.map((a) => (
                    <button key={a.id} onClick={() => { setSelectedTh(a); setSelected(null); }}
                      className="absolute border-2 border-dashed rounded-sm"
                      style={{ left: `${a.bbox[0] * 100}%`, top: `${a.bbox[1] * 100}%`, width: `${a.bbox[2] * 100}%`, height: `${a.bbox[3] * 100}%`, borderColor: a.kind === 'cold' ? '#22d3ee' : '#fb923c' }}
                      aria-label={a.kind === 'cold' ? t('منطقة أبرد', 'Cooler area') : t('منطقة أدفأ', 'Warmer area')} />
                  ))}

                  {/* damage boxes (revealed top → bottom) */}
                  {view !== 'thermal' && result?.detections.map((d) => {
                    const [x, y, w, h] = d.bbox;
                    if ((y + h / 2) / result.h > revealY) return null;
                    const col = getDamageClass(d.damage_class).hex;
                    const sev = getSeverityColor(d.preliminary_severity).hex;
                    return (
                      <button key={d.region_id || d.id} onClick={() => { setSelected(d); setSelectedTh(null); }}
                        className={`absolute border-2 rounded-sm ${selected === d ? 'ring-2 ring-white' : ''}`}
                        style={{ left: `${(x / result.w) * 100}%`, top: `${(y / result.h) * 100}%`, width: `${(w / result.w) * 100}%`, height: `${(h / result.h) * 100}%`, borderColor: col, boxShadow: `0 0 0 1px ${sev}` }}>
                        <span className="absolute -top-4 start-0 text-[9px] font-bold px-1 rounded whitespace-nowrap" style={{ background: col, color: '#111' }}>
                          {isRTL ? getDamageClass(d.damage_class).nameAr : getDamageClass(d.damage_class).nameEn} {Math.round(d.confidence * 100)}%
                        </span>
                      </button>
                    );
                  })}

                  {/* scan line + coverage */}
                  {scanPos !== null && (
                    <div className="absolute inset-x-0 h-0.5 bg-emerald-400 shadow-[0_0_14px_4px_rgba(52,211,153,0.7)] pointer-events-none" style={{ top: `${scanPos * 100}%` }} />
                  )}
                  {covered.some(Boolean) && (
                    <div className="absolute top-0 bottom-0 end-0 w-1.5 flex flex-col pointer-events-none">
                      {covered.map((c, i) => <div key={i} className="flex-1 border-b border-black/40" style={{ background: c ? '#34d399' : 'rgba(255,255,255,0.15)' }} />)}
                    </div>
                  )}
                  {covered.some(Boolean) && covered.map((c, i) => c ? <div key={i} className="absolute inset-x-0 pointer-events-none border-t border-emerald-400/20" style={{ top: `${(i / BANDS) * 100}%`, height: `${100 / BANDS}%`, background: scanPos !== null ? 'rgba(52,211,153,0.06)' : 'transparent' }} /> : null)}
                </div>
              )}

              {/* ── HUD ── */}
              <div className="pointer-events-none absolute inset-0 text-[10.5px] font-mono text-emerald-200">
                <div className="absolute inset-4 border border-emerald-300/10 rounded-[22px]" />
                {['top-3 start-3 border-t-2 border-s-2', 'top-3 end-3 border-t-2 border-e-2', 'bottom-3 start-3 border-b-2 border-s-2', 'bottom-3 end-3 border-b-2 border-e-2'].map((c) => (
                  <div key={c} className={`absolute w-7 h-7 border-emerald-300/70 rounded-sm ${c}`} />
                ))}
                <div className="absolute top-4 start-5 bg-black/55 rounded-md px-2 py-1 space-y-0.5 max-w-[55%]">
                  <div className="text-amber-300 font-bold font-sans text-[11.5px] truncate">{building ? (isRTL ? building.name_ar : building.name_en) : '—'}</div>
                  <div className="font-sans">{facadeIdx ? (isRTL ? FACADES[facadeIdx - 1].nameAr : FACADES[facadeIdx - 1].nameEn) : t('الواجهة غير محددة', 'Façade not set')}</div>
                  <div className="font-sans">{busy ? busy : frozen ? t('إطار مجمّد للمراجعة', 'Frame frozen for review') : source === 'none' ? t('في وضع الانتظار', 'Standby') : liveMode ? t('تحليل مباشر', 'Live analysis') : t('جاهز للمسح', 'Ready to scan')}</div>
                </div>
                <div className="absolute top-4 end-5 bg-black/55 rounded-md px-2 py-1 space-y-0.5 text-end font-sans">
                  <div className="flex items-center justify-end gap-1">{online ? <Wifi className="w-3 h-3 text-emerald-300" /> : <WifiOff className="w-3 h-3 text-red-400" />}{online ? t('متصل', 'Online') : t('غير متصل — يعمل محلياً', 'Offline — local')}</div>
                  <div className="flex items-center justify-end gap-1"><Cpu className="w-3 h-3" />{model === 'ready' ? t('المحرك جاهز', 'Engine ready') : model === 'loading' ? t('تحميل النموذج…', 'Loading model…') : model === 'error' ? t('تعذر تشغيل النموذج', 'Model error') : t('المحرك بانتظار أول مسح', 'Engine idle')}</div>
                  <div className="flex items-center justify-end gap-1"><MapPin className="w-3 h-3" />{gps ? `${gps.lat.toFixed(5)}, ${gps.lng.toFixed(5)} ±${Math.round(gps.acc)}m` : gpsState === 'denied' ? t('الموقع غير مسموح', 'Location denied') : gpsState === 'waiting' ? t('تحديد الموقع…', 'Locating…') : t('الموقع غير متاح', 'No location')}</div>
                </div>
                {/* reticle */}
                {source !== 'none' && <div className="absolute top-1/2 start-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 border border-emerald-300/50 rounded-full" />}
                <div className="absolute bottom-4 start-5 bg-black/55 rounded-md px-2 py-1 font-sans space-y-0.5">
                  <div>{t('مؤشرات الأضرار: ', 'Damage indicators: ')}<b className="text-white">{counts.total}</b>{counts.urgent > 0 && <span className="text-red-300"> · {t('مرتفعة/حرجة: ', 'high/critical: ')}{counts.urgent}</span>}</div>
                  {counts.top && <div>{t('الأبرز: ', 'Top: ')}{isRTL ? getDamageClass(counts.top.damage_class).nameAr : getDamageClass(counts.top.damage_class).nameEn} · {sevLabel(counts.top.preliminary_severity)}</div>}
                  {result && <div>{t('الحالة العامة: ', 'Overall: ')}{isRTL ? result.overall_ar : result.overall}</div>}
                </div>
                <div className="absolute bottom-4 end-5 bg-black/55 rounded-md px-2 py-1 font-sans text-end">
                  <div className="font-bold">{view === 'normal' ? 'NORMAL' : view === 'thermal' ? 'THERMAL' : 'COMBINED'}</div>
                  {view !== 'normal' && (
                    <div className={thermalIsDemo ? 'text-fuchsia-300 font-bold' : 'text-orange-200'}>
                      {thermalIsDemo ? 'DEMO / SIMULATED' : thermalField?.unit === 'C' ? `${thermalAn?.stats.min}–${thermalAn?.stats.max} °C` : t('تباين نسبي', 'relative')}
                    </div>
                  )}
                </div>
                {flash && (
                  <div className={`absolute top-16 inset-x-0 mx-auto w-fit px-3 py-1.5 rounded-full font-sans font-bold text-[12px] ${flash === 'critical' ? 'bg-red-600 text-white' : 'bg-orange-500 text-stone-950'} animate-pulse`}>
                    <AlertTriangle className="w-3.5 h-3.5 inline me-1" />{flash === 'critical' ? t('ضرر حرج يستدعي الانتباه', 'Critical damage — attention') : t('ضرر مرتفع الشدة', 'High-severity damage')}
                  </div>
                )}
              </div>
            </div>

            {/* controls */}
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-xs">
              <div className="inline-flex rounded-full overflow-hidden border border-stone-600">
                {(['normal', 'thermal', 'combined'] as ViewMode[]).map((m) => (
                  <button key={m} onClick={() => setView(m)} className={`px-3 py-1.5 font-semibold inline-flex items-center gap-1 ${view === m ? 'bg-amber-500 text-stone-950' : 'bg-stone-800 text-stone-200 hover:bg-stone-700'}`}>
                    {m === 'normal' ? <Eye className="w-3.5 h-3.5" /> : m === 'thermal' ? <Thermometer className="w-3.5 h-3.5" /> : <Layers className="w-3.5 h-3.5" />}
                    {m === 'normal' ? t('طبيعي', 'Normal') : m === 'thermal' ? t('حراري', 'Thermal') : t('مدمج', 'Combined')}
                  </button>
                ))}
              </div>
              <button onClick={scan} disabled={source === 'none' || !!busy} className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-emerald-500 text-stone-950 font-bold disabled:opacity-40"><ScanLine className="w-4 h-4" /> {t('مسح الجدار', 'Scan wall')}</button>
              <button onClick={capture} disabled={source === 'none' || !!busy} className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-amber-500 text-stone-950 font-bold disabled:opacity-40"><Save className="w-4 h-4" /> {t('التقاط وحفظ في سجل المبنى', 'Capture & save')}</button>
              {(source === 'camera' || source === 'video') && (
                <button onClick={() => setLiveMode((v) => !v)} className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full font-semibold ${liveMode ? 'bg-emerald-700 text-white' : 'bg-stone-800 text-stone-200'}`}>
                  {liveMode ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}{t('تحليل مباشر كل 5 ث', 'Live every 5 s')}
                </button>
              )}
              {frozen && <button onClick={() => { setFrozen(false); setResult(null); setCovered(Array(BANDS).fill(false)); }} className="px-3 py-1.5 rounded-full bg-stone-800 text-stone-200 font-semibold">{t('متابعة البث', 'Resume view')}</button>}
              {source === 'camera' && <button onClick={() => { stopCamera(); setSource('none'); setLiveMode(false); }} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-stone-800 text-stone-200"><Square className="w-3 h-3" /> {t('إيقاف', 'Stop')}</button>}
              <button onClick={() => setSound((s) => !s)} className="p-1.5 rounded-full bg-stone-800 text-stone-200" aria-label={t('التنبيه الصوتي', 'Sound alerts')}>{sound ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}</button>
            </div>
          </div>
          <p className="text-[10.5px] text-najdi-muted mt-2">
            {t('المسح من الأعلى إلى الأسفل يحلل الإطار كاملاً بالمحرك الفعلي ويعلّم الأشرطة التي تمت معاينتها؛ لا يُحفظ شيء إلا عند «التقاط وحفظ». يُطمس الوجه قبل أي تحليل أو حفظ.',
              'The top-to-bottom scan analyses the whole frame with the real engine and marks the inspected bands; nothing is saved until “Capture & save”. Faces are blurred before any analysis or storage.')}
          </p>
        </div>

        {/* ── Side panel ── */}
        <div className="space-y-3">
          {saved && (
            <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs space-y-1.5">
              <div className="font-bold text-emerald-900">{t('تم الحفظ في سجل المبنى', 'Saved to the building record')} · <span className="font-mono">{saved.code}</span></div>
              <div className="text-emerald-900/80">{t('مرّ الالتقاط بالوكلاء الخمسة وينتظر اعتماد المختص.', 'The capture went through the five agents and awaits specialist approval.')}</div>
              <div className="flex flex-wrap gap-2">
                <Link href={`/analysis?id=${saved.inspectionId}`} className="underline font-bold text-najdi-green">{t('نتائج التحليل', 'Analysis')}</Link>
                <Link href={`/digital-twin?building=${buildingId}&inspection=${saved.inspectionId}`} className="underline font-bold text-najdi-green inline-flex items-center gap-1"><Box className="w-3 h-3" />{t('التوأم الرقمي', 'Digital twin')}</Link>
                <Link href={`/review?id=${saved.inspectionId}`} className="underline font-bold text-najdi-green">{t('مراجعة المختص', 'Review')}</Link>
              </div>
            </div>
          )}

          {selected && (
            <div className="rounded-xl border border-najdi-border bg-white p-3 text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <b className="text-sm" style={{ color: getDamageClass(selected.damage_class).hex === '#FFFFFF' ? '#555' : getDamageClass(selected.damage_class).hex }}>{isRTL ? getDamageClass(selected.damage_class).nameAr : getDamageClass(selected.damage_class).nameEn}</b>
                <button onClick={() => setSelected(null)} aria-label={t('إغلاق', 'Close')}><X className="w-4 h-4 text-najdi-muted" /></button>
              </div>
              <div>{t('الشدة الأولية (رِواق): ', 'Preliminary severity (RIWAQ): ')}<b style={{ color: getSeverityColor(selected.preliminary_severity).hex }}>{sevLabel(selected.preliminary_severity)}</b></div>
              <div>{t('ثقة النموذج (بَصيرة): ', 'Model confidence (BASEERAH): ')}<b>{Math.round(selected.confidence * 100)}%</b>{selected.is_uncertain && <span className="text-amber-700"> · {t('مرشح يحتاج تأكيداً', 'candidate')}</span>}</div>
              <div>{t('الموضع: ', 'Zone: ')}{isRTL ? selected.analytical_zone.name_ar : selected.analytical_zone.name_en}</div>
              <div>{t('نسبة المساحة من الإطار: ', 'Share of frame: ')}{selected.affected_area_percentage}% · {t('لا قياس بالسنتيمتر دون مرجع قياس', 'no cm without a scale reference')}</div>
              <div className="text-najdi-muted">{selected.severity_basis_ar}</div>
            </div>
          )}

          {selectedTh && thermalAn && (() => {
            const ind = describeAnomaly(selectedTh, thermalAn.unit);
            return (
              <div className="rounded-xl border border-orange-200 bg-white p-3 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <b className="text-sm text-orange-700">{selectedTh.kind === 'cold' ? t('منطقة أبرد من محيطها', 'Cooler area') : t('منطقة أدفأ من محيطها', 'Warmer area')}</b>
                  <button onClick={() => setSelectedTh(null)} aria-label={t('إغلاق', 'Close')}><X className="w-4 h-4 text-najdi-muted" /></button>
                </div>
                {thermalIsDemo && <div className="font-bold text-fuchsia-700">DEMO / SIMULATED — {t('ليست قراءة حرارية', 'not a thermal reading')}</div>}
                <div>{t('الفرق عن الخلفية: ', 'Difference from background: ')}<b>{thermalAn.unit === 'C' ? `${selectedTh.delta} °C` : `${Math.round(selectedTh.delta * 100)}% ${t('نسبي', 'relative')}`}</b></div>
                {thermalAn.unit === 'C' && <div>{t('متوسط درجة حرارة المنطقة: ', 'Area mean temperature: ')}<b>{selectedTh.mean} °C</b> {thermalField?.source === 'scaled' && <span className="text-najdi-muted">({t('تقديري من مقياس الكاميرا', 'estimated from camera scale')})</span>}</div>}
                <div>{t('المساحة: ', 'Area: ')}{selectedTh.area_pct}% · {t('النمط: ', 'Pattern: ')}{selectedTh.pattern}</div>
                <div className="font-semibold">{isRTL ? ind.label_ar : ind.label_en}</div>
                <div className="text-najdi-muted">{t('أسباب محتملة (رِواق): ', 'Possible causes (RIWAQ): ')}{ind.possible_causes_ar.join('، ')}</div>
                <div className="text-najdi-muted">{t('التحقق المقترح: ', 'Suggested verification: ')}{ind.verify_ar.join('، ')}</div>
              </div>
            );
          })()}

          {view !== 'normal' && thermalAn && (
            <div className="rounded-xl border border-najdi-border bg-white p-3 text-xs space-y-1.5">
              <div className="flex items-center gap-1.5 font-bold text-najdi-dark"><Thermometer className="w-4 h-4 text-orange-600" /> {t('التصوير الحراري (بَصيرة ← رِواق)', 'Thermal (BASEERAH → RIWAQ)')}</div>
              <span className={`inline-block px-1.5 py-0.5 rounded border text-[10px] font-bold ${THERMAL_SOURCE_LABEL[thermalField?.source || 'simulated'].cls}`}>
                {isRTL ? THERMAL_SOURCE_LABEL[thermalField?.source || 'simulated'].ar : THERMAL_SOURCE_LABEL[thermalField?.source || 'simulated'].en}
              </span>
              {thermalName && <div className="text-najdi-muted font-mono truncate">{thermalName}</div>}
              <div>{thermalAn.anomalies.length} {t('منطقة تباين حراري غير طبيعي', 'areas of abnormal thermal contrast')}</div>
              {!thermalIsDemo && thermalField && source !== 'none' && view === 'combined' && (
                <div className="text-[10px] text-najdi-muted">{t('الدمج يفترض أن الصورة الحرارية والمرئية بنفس الإطار تقريباً.', 'Combined view assumes both images share roughly the same frame.')}</div>
              )}
              <p className="text-[10px] text-amber-800 bg-amber-50 border border-amber-200 rounded p-1.5">
                {t('اختلاف درجات الحرارة وحده لا يثبت وجود رطوبة، والبقع الباردة ليست دليلاً قاطعاً؛ هذه مؤشرات تستدعي التحقق المتخصص.', 'A temperature difference alone does not prove moisture; cold spots are not conclusive. These are indicators to verify.')}
              </p>
              {thermalIsDemo && (
                <label className="flex items-center gap-1.5 text-[10.5px]">
                  <input type="checkbox" checked={saveDemoThermal} onChange={(e) => setSaveDemoThermal(e.target.checked)} />
                  {t('حفظ المحاكاة مع الالتقاط (موسومة DEMO، دون تنبيهات)', 'Save the simulation with the capture (labelled DEMO, no alerts)')}
                </label>
              )}
            </div>
          )}

          {/* Session log */}
          <div className="rounded-xl border border-najdi-border bg-white p-3 text-xs">
            <div className="flex items-center gap-1.5 font-bold text-najdi-dark mb-2"><History className="w-4 h-4 text-najdi-brown" /> {t('سجل عمليات الفحص بالنظارة', 'VISION session log')}</div>
            {sessions.length === 0 ? (
              <p className="text-najdi-muted">{t('لا توجد جلسات بعد.', 'No sessions yet.')}</p>
            ) : (
              <ul className="space-y-1.5 max-h-72 overflow-y-auto">
                {sessions.map((s) => {
                  const b = buildings.find((x) => x.id === s.building_id);
                  return (
                    <li key={s.id} className="border-b border-najdi-border pb-1.5">
                      <div className="flex justify-between gap-2">
                        <b>{b ? (isRTL ? b.name_ar : b.name_en) : s.building_id}</b>
                        <span className="text-najdi-muted">{new Date(s.started_at).toLocaleString(isRTL ? 'ar-SA' : 'en-GB', { dateStyle: 'short', timeStyle: 'short' })}</span>
                      </div>
                      <div className="text-najdi-muted">
                        {s.source === 'camera' ? t('كاميرا', 'camera') : s.source === 'video' ? t('مقطع', 'video') : t('صورة', 'photo')} · {t('مسح', 'scans')} {s.scans} · {t('تنبيهات', 'alerts')} {s.alerts} · {t('التقاطات', 'captures')} {s.inspection_ids.length}{s.thermal_ids.length ? ` · ${t('حراري', 'thermal')} ${s.thermal_ids.length}` : ''}
                      </div>
                      {s.inspection_ids.length > 0 && (
                        <div className="flex flex-wrap gap-2 mt-0.5">
                          {s.inspection_ids.map((id) => (
                            <Link key={id} href={`/digital-twin?building=${s.building_id}&inspection=${id}`} className="text-najdi-green underline">#{id}</Link>
                          ))}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
            {visionThermal.length > 0 && (
              <div className="mt-2 text-[10.5px] text-najdi-muted">
                {t('فحوصات حرارية محفوظة من النظارة: ', 'Thermal scans saved from VISION: ')}{visionThermal.length} · <Link href="/ndt" className="underline text-najdi-green">{t('المقارنة الحرارية', 'Compare')}</Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function VisionPage() {
  return (
    <Suspense fallback={<div className="h-[60vh] rounded-xl bg-stone-950" />}>
      <VisionContent />
    </Suspense>
  );
}
