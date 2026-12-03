'use client';

/**
 * DamageTwinPanel — the building's digital twin as an inspection tool.
 * The inspection's ORIGINAL PHOTO is the primary reference: it is projected on the façade it was
 * taken of, the detections line up with it, and it is shown next to the model with its boxes.
 * Layers: damage · severity · measurements · thermal indicators · temporal change.
 * Used full-size on /digital-twin and embedded in the Damage Map.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { liveQuery } from 'dexie';
import {
  Box, Info, Grid3x3, RotateCw, ZoomIn, ZoomOut, Home, Layers, Camera, Image as ImageIcon,
  Thermometer, Ruler, Gauge, History, ScanLine, ExternalLink, Glasses, AlertTriangle
} from 'lucide-react';
import type { Building, Inspection } from '../../types';
import { getDamageClass, getSeverityColor } from '../../lib/damageColors';
import {
  CHANGE_LABELS, ComparedDamage, FACADES, FacadeKey, PlacedDamage, SEVERITY_AR,
  compareInspections, massingFor, placeInspectionDamages, severityRank, facadeKeyFrom, normalizedBox
} from '../../lib/twin/damageTwin';
import { db, ThermalScanRecord, NdtRecord } from '../../lib/storage/db';
import { THERMAL_SOURCE_LABEL } from '../../lib/thermalService';
import { photoSource } from '../../lib/photoSources';
import type { ViewerCommand, ViewerDamage, TwinLayers, ThermalDrape } from './DamageTwinViewer';
import { DamageDetailCard } from './DamageDetailCard';
import { DigitalTwinErrorBoundary } from '../twin/DigitalTwinErrorBoundary';

const DamageTwinViewer = dynamic(() => import('./DamageTwinViewer').then((m) => m.DamageTwinViewer), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full bg-stone-950 flex items-center justify-center text-amber-400 text-xs gap-2">
      <span className="w-6 h-6 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
      <span>جاري تحميل النموذج الرقمي…</span>
    </div>
  )
});

interface Props {
  buildings: Building[];
  inspections: Inspection[];
  buildingId: number | null;
  /** `${inspectionId}:${detectionId}` chosen on the map */
  focusKey: string | null;
  onBuildingChange: (id: number) => void;
  isRTL: boolean;
  initialInspectionId?: number | null;
  onInspectionChange?: (id: number | null) => void;
  variant?: 'embedded' | 'full';
}

type CommandInput = ViewerCommand extends infer T ? (T extends { n: number } ? Omit<T, 'n'> : never) : never;

const byDateDesc = (a: Inspection, b: Inspection) => (b.created_at || '').localeCompare(a.created_at || '');

function measurementLabel(det: any, isRTL: boolean): string {
  if (det.measurement_basis === 'scale_reference' && typeof det.estimated_crack_length_cm === 'number')
    return isRTL ? `≈ ${det.estimated_crack_length_cm} سم` : `≈ ${det.estimated_crack_length_cm} cm`;
  if (typeof det.crack_extent_pct === 'number') return isRTL ? `${det.crack_extent_pct}% من قطر الإطار` : `${det.crack_extent_pct}% of frame diag.`;
  return isRTL ? `${det.affected_area_percentage ?? 0}% من الإطار` : `${det.affected_area_percentage ?? 0}% of frame`;
}

/** The inspection photo with its damage outlines (normalized SVG over the photo's own aspect). */
const PhotoDamageView: React.FC<{
  image: string;
  imgW?: number;
  imgH?: number;
  placed: PlacedDamage[];
  showDamage: boolean;
  colorBy: 'class' | 'severity';
  labels: Record<string, string>;
  showLabels: boolean;
  selectedKey: string | null;
  onSelect: (k: string) => void;
  maxH: number;
  alt: string;
}> = ({ image, imgW, imgH, placed, showDamage, colorBy, labels, showLabels, selectedKey, onSelect, maxH, alt }) => {
  const aspect = imgW && imgH ? imgW / imgH : 4 / 3;
  return (
    <div className="relative mx-auto" style={{ width: `min(100%, ${Math.round(maxH * aspect)}px)`, aspectRatio: `${aspect}` }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={image} alt={alt} className="absolute inset-0 w-full h-full object-fill rounded-md" />
      {showDamage && (
        <svg viewBox="0 0 1 1" preserveAspectRatio="none" className="absolute inset-0 w-full h-full">
          {placed.map((p) => {
            const color = colorBy === 'class' ? p.color : getSeverityColor(p.detection.preliminary_severity).hex;
            const sel = selectedKey === p.key;
            const poly = (p.detection as any).polygon as [number, number][] | undefined;
            const common = {
              fill: `${color}${sel ? '66' : '33'}`,
              stroke: sel ? '#ffffff' : color,
              strokeWidth: sel ? 3 : 2,
              vectorEffect: 'non-scaling-stroke' as const,
              strokeDasharray: p.detection.is_uncertain ? '6 4' : undefined,
              style: { cursor: 'pointer' },
              onClick: () => onSelect(p.key)
            };
            if (poly && poly.length > 2 && imgW && imgH && Math.max(...poly.flat()) > 1.5) {
              return <polygon key={p.key} points={poly.map(([x, y]) => `${x / imgW},${y / imgH}`).join(' ')} {...common} />;
            }
            const b = normalizedBox(p.detection, imgW, imgH);
            if (!b) return null;
            return <rect key={p.key} x={b[0]} y={b[1]} width={b[2]} height={b[3]} {...common} />;
          })}
        </svg>
      )}
      {showDamage && showLabels && placed.map((p) => {
        const b = normalizedBox(p.detection, imgW, imgH);
        if (!b) return null;
        return (
          <span key={p.key} className="absolute pointer-events-none whitespace-nowrap text-[10px] font-bold bg-black/75 text-amber-200 px-1 rounded"
            style={{ left: `${b[0] * 100}%`, top: `calc(${b[1] * 100}% - 18px)` }}>{labels[p.key]}</span>
        );
      })}
    </div>
  );
};

export const DamageTwinPanel: React.FC<Props> = ({
  buildings, inspections, buildingId, focusKey, onBuildingChange, isRTL, initialInspectionId = null, onInspectionChange, variant = 'embedded'
}) => {
  const t = (ar: string, en: string) => (isRTL ? ar : en);
  const full = variant === 'full';
  const building = buildings.find((b) => b.id === buildingId) || null;
  const buildingInspections = useMemo(
    () => inspections.filter((i) => i.building_id === buildingId).sort(byDateDesc),
    [inspections, buildingId]
  );

  const [inspectionId, setInspectionIdRaw] = useState<number | null>(initialInspectionId);
  const setInspectionId = (id: number | null) => {
    setInspectionIdRaw(id);
    onInspectionChange?.(id);
  };
  const [baselineId, setBaselineId] = useState<number | null>(null);
  const [facadeFilter, setFacadeFilter] = useState<FacadeKey | null>(null);
  const [layers, setLayers] = useState<TwinLayers>({ damage: true, severity: false, measurements: false, thermal: false, temporal: false });
  const [photoRef, setPhotoRef] = useState(true);
  const [showZones, setShowZones] = useState(false);
  // the original photo is the primary reference: open on the photo with its damage layer
  const [viewMode, setViewMode] = useState<'damage' | 'photo' | '3d'>('damage');
  const [showScan, setShowScan] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [command, setCommand] = useState<ViewerCommand | null>(null);
  const [thermalScans, setThermalScans] = useState<ThermalScanRecord[]>([]);
  const [lidar, setLidar] = useState<NdtRecord | null>(null);
  const cmdN = useRef(0);
  const cardRef = useRef<HTMLDivElement>(null);
  const send = (c: CommandInput) => setCommand({ ...c, n: ++cmdN.current } as ViewerCommand);
  const compare = layers.temporal;

  // thermal scans and the latest LiDAR scan of this building (live)
  useEffect(() => {
    if (!buildingId) return;
    const sub = liveQuery(async () => ({
      th: await db.thermalScans.where('building_id').equals(buildingId).reverse().sortBy('created_at'),
      li: (await db.ndt.where('building_id').equals(buildingId).filter((r) => r.kind === 'lidar').sortBy('created_at')).pop() || null
    })).subscribe({
      next: ({ th, li }) => { setThermalScans(th); setLidar(li); },
      error: (e) => console.warn('twin live data', e)
    });
    return () => sub.unsubscribe();
  }, [buildingId]);

  useEffect(() => {
    const keep = initialInspectionId && buildingInspections.some((i) => i.id === initialInspectionId);
    const cur = keep ? initialInspectionId : buildingInspections[0]?.id ?? null;
    setInspectionIdRaw(cur);
    setBaselineId(buildingInspections.find((i) => i.id !== cur)?.id ?? null);
    setSelectedKey(null);
    setFacadeFilter(null);
    setShowScan(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buildingId, buildingInspections.length > 0]);

  useEffect(() => {
    if (!buildingInspections.length) return; // data still loading: keep the requested inspection
    const fallback = initialInspectionId && buildingInspections.some((i) => i.id === initialInspectionId) ? initialInspectionId : buildingInspections[0].id;
    if (inspectionId === null || !buildingInspections.some((i) => i.id === inspectionId)) setInspectionIdRaw(fallback);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buildingInspections, inspectionId]);

  useEffect(() => {
    if (!focusKey) return;
    const inspId = Number(focusKey.split(':')[0]);
    if (buildingInspections.some((i) => i.id === inspId)) {
      setInspectionId(inspId);
      if (baselineId === inspId) setLayers((l) => ({ ...l, temporal: false }));
      setSelectedKey(focusKey);
      setFacadeFilter(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusKey, buildingInspections]);

  const current = buildingInspections.find((i) => i.id === inspectionId) || null;
  const baseline = compare ? buildingInspections.find((i) => i.id === baselineId && i.id !== inspectionId) || null : null;
  const lidarDims = lidar?.summary?.dims ? { ...lidar.summary.dims, file: lidar.file_name } : null;
  const profile = useMemo(() => massingFor(building, buildingInspections, lidarDims), [building, buildingInspections, lidarDims?.width, lidarDims?.depth, lidarDims?.height]); // eslint-disable-line react-hooks/exhaustive-deps

  const currentPlaced = useMemo(() => (current ? placeInspectionDamages(current) : []), [current]);
  const compared: ComparedDamage[] | null = useMemo(
    () => (baseline ? compareInspections(currentPlaced, placeInspectionDamages(baseline)) : null),
    [baseline, currentPlaced]
  );

  const viewerDamages: ViewerDamage[] = useMemo(() => {
    const all: ViewerDamage[] = compared ? compared.map((c) => ({ placed: c.placed, status: c.status })) : currentPlaced.map((p) => ({ placed: p }));
    return facadeFilter ? all.filter((d) => d.placed.facade === facadeFilter) : all;
  }, [compared, currentPlaced, facadeFilter]);

  const listItems = useMemo(
    () => [...viewerDamages].sort((a, b) => severityRank(b.placed.detection.preliminary_severity) - severityRank(a.placed.detection.preliminary_severity)),
    [viewerDamages]
  );

  const labels = useMemo(() => {
    const out: Record<string, string> = {};
    viewerDamages.forEach(({ placed }) => (out[placed.key] = measurementLabel(placed.detection, isRTL)));
    return out;
  }, [viewerDamages, isRTL]);

  const currentFacade: FacadeKey = (current && facadeKeyFrom(current.facade_id ?? null, (current as any).facade_orientation)) || 'N';
  const currentImage: string | undefined = current ? (current as any).privacy_image_path || current.original_image_path : undefined;
  const photoDrape = useMemo(() => (photoRef && currentImage ? { facade: currentFacade, url: currentImage } : null), [photoRef, currentImage, currentFacade]);
  const scaleAvailable = !!(current as any)?.scale?.available;

  // thermal: latest scan per façade (real preferred; DEMO only if nothing real exists, and labelled)
  const thermalDrapes: ThermalDrape[] = useMemo(() => {
    const out: ThermalDrape[] = [];
    const facadeOf = (s: ThermalScanRecord): FacadeKey => {
      const k = facadeKeyFrom(s.facade_id ?? null, null);
      if (k) return k;
      const insp = buildingInspections.find((i) => i.id === s.inspection_id);
      return (insp && facadeKeyFrom(insp.facade_id ?? null, (insp as any).facade_orientation)) || 'N';
    };
    for (const f of FACADES) {
      const mine = thermalScans.filter((s) => facadeOf(s) === f.key);
      const pick = mine.find((s) => !s.is_demo) || mine[0];
      if (pick) out.push({ facade: f.key, url: pick.image_data_url, anomalies: pick.anomalies || [], isDemo: pick.is_demo });
    }
    return out;
  }, [thermalScans, buildingInspections]);

  const facadeCounts = FACADES.reduce(
    (acc, f) => ({ ...acc, [f.key]: (compared ? compared.filter((c) => c.status !== 'not_observed').map((c) => c.placed) : currentPlaced).filter((p) => p.facade === f.key).length }),
    {} as Record<FacadeKey, number>
  );
  const unrecorded = current && !facadeKeyFrom(current.facade_id ?? null, (current as any).facade_orientation);

  const selected = selectedKey ? (compared || []).find((c) => c.placed.key === selectedKey) : undefined;
  const selectedPlaced: PlacedDamage | null = selected?.placed || currentPlaced.find((p) => p.key === selectedKey) || null;

  useEffect(() => {
    if (selectedPlaced && cardRef.current && window.innerWidth < 1024) cardRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [selectedPlaced]);

  const selectFacade = (f: FacadeKey | null) => {
    setFacadeFilter(f);
    if (f) send({ type: 'view', view: f });
  };
  const toggleLayer = (k: keyof TwinLayers) => {
    setLayers((l) => ({ ...l, [k]: !l[k] }));
    if (k === 'temporal') setSelectedKey(null);
  };

  const fmtDate = (s?: string) => (s ? new Date(s).toLocaleDateString(isRTL ? 'ar-SA' : 'en-GB', { year: 'numeric', month: 'short', day: 'numeric' }) : '');
  const fmtTime = (s?: string) => (s ? new Date(s).toLocaleTimeString(isRTL ? 'ar-SA' : 'en-GB', { hour: '2-digit', minute: '2-digit' }) : '');
  // In Arabic mode the platform theme strips Latin text from <option>s, so options carry date/time, not codes
  const inspOption = (i: Inspection) => {
    const n = (i.detections || []).filter((d) => d.review_status !== 'rejected').length;
    const via = (i as any).source === 'vision' ? (isRTL ? ' · النظارة' : ' · VISION') : '';
    return isRTL ? `فحص ${fmtDate(i.created_at)} ${fmtTime(i.created_at)} · ${n} ضرر${via}` : `${i.inspection_code} · ${fmtDate(i.created_at)} ${fmtTime(i.created_at)} · ${n} dmg${via}`;
  };
  const changeSummary = compared ? (['new', 'persisting', 'not_observed'] as const).map((s) => ({ s, n: compared.filter((c) => c.status === s).length })) : null;

  const LAYERS: { k: keyof TwinLayers; ar: string; en: string; icon: React.ReactNode; disabled?: boolean; hint?: string }[] = [
    { k: 'damage', ar: 'الأضرار', en: 'Damage', icon: <Layers className="w-3.5 h-3.5" /> },
    { k: 'severity', ar: 'الشدة', en: 'Severity', icon: <Gauge className="w-3.5 h-3.5" /> },
    { k: 'measurements', ar: 'القياسات', en: 'Measurements', icon: <Ruler className="w-3.5 h-3.5" /> },
    { k: 'thermal', ar: 'المؤشرات الحرارية', en: 'Thermal', icon: <Thermometer className="w-3.5 h-3.5" />, disabled: thermalScans.length === 0, hint: t('لا توجد فحوصات حرارية لهذا المبنى — التقطها من النظارة الذكية أو مركز الفحص غير الإتلافي', 'No thermal scans for this building yet') },
    { k: 'temporal', ar: 'التغيرات الزمنية', en: 'Temporal', icon: <History className="w-3.5 h-3.5" />, disabled: buildingInspections.length < 2, hint: t('يلزم فحصان على الأقل', 'Needs two inspections') }
  ];

  return (
    <section id="building-twin" className="bg-white rounded-xl border border-najdi-border shadow-sm p-4 space-y-4 scroll-mt-4" dir={isRTL ? 'rtl' : 'ltr'} data-nj-keep="">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Box className="w-5 h-5 text-najdi-gold shrink-0" />
            <h2 className="text-lg font-bold text-najdi-dark">
              {t('التوأم الرقمي للمبنى', 'Building Digital Twin')}
              <span className="text-najdi-muted font-normal text-xs ms-2">| {t('دَليل · DALEEL', 'DALEEL')}</span>
            </h2>
          </div>
          <p className="text-[11px] text-najdi-muted mt-1">
            {t('مرتبط بفحوصات المبنى ونتائج الوكلاء الخمسة؛ الصورة الأصلية للفحص هي المرجع الأساسي للنموذج.', 'Linked to the building’s inspections and the five agents; the inspection’s original photo is the twin’s primary reference.')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={buildingId ?? ''}
            onChange={(e) => e.target.value && onBuildingChange(Number(e.target.value))}
            className="p-2 bg-najdi-cream rounded-lg border border-najdi-border text-xs font-semibold focus:outline-none min-w-[180px]"
            aria-label={t('اختيار المعلم', 'Select monument')}
          >
            <option value="">{t('— اختر معلماً —', '— Select a monument —')}</option>
            {buildings.map((b) => (
              <option key={b.id} value={b.id}>{isRTL ? `${b.name_ar} · ${b.code}` : `${b.name_en} · ${b.code}`}</option>
            ))}
          </select>
          {!full && building && (
            <Link href={`/digital-twin?building=${building.id}${inspectionId ? `&inspection=${inspectionId}` : ''}`} className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg bg-najdi-green text-white text-xs font-semibold hover:bg-najdi-dark whitespace-nowrap">
              <ExternalLink className="w-3.5 h-3.5" /> {t('صفحة التوأم', 'Twin page')}
            </Link>
          )}
        </div>
      </div>

      {!building ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {buildings.map((b) => {
            const n = inspections.filter((i) => i.building_id === b.id).reduce((s, i) => s + (i.detections || []).filter((d) => d.review_status !== 'rejected').length, 0);
            return (
              <button key={b.id} onClick={() => onBuildingChange(b.id)} className="text-start p-3 rounded-lg border border-najdi-border bg-najdi-cream/60 hover:border-najdi-gold hover:bg-najdi-cream transition">
                <div className="font-bold text-sm text-najdi-dark">{isRTL ? b.name_ar : b.name_en}</div>
                <div className="text-[10px] text-najdi-muted font-mono">{b.code}</div>
                <div className="text-[11px] text-najdi-brown mt-1">{n} {t('ضرر مرصود', 'recorded damages')}</div>
              </button>
            );
          })}
        </div>
      ) : (
        <>
          <div className={`flex items-start gap-2 rounded-lg border p-2.5 text-[11px] ${profile.isMeasured ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-amber-50 border-amber-200 text-amber-900'}`}>
            <Info className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <b>{profile.isMeasured ? t('نموذج بأبعاد مقاسة', 'Measured dimensions') : t('نموذج تقريبي محدود البيانات', 'Approximate, limited-data model')}</b>
              {' — '}
              {isRTL ? profile.sourceNoteAr : profile.sourceNoteEn}
              {' '}
              {t('لا تتوفر صور متعددة الزوايا أو مسح ثلاثي الأبعاد كافٍ لإعادة بناء هندسية، ولا تُخترع تفاصيل معمارية: الواجهة المصوّرة تعرض الصورة الأصلية كما هي.', 'No multi-view photos or sufficient 3D survey exist for a geometric reconstruction; no architectural detail is invented: the photographed façade shows the original photo as is.')}
              {unrecorded && (
                <span className="block mt-0.5">
                  {t('لم تُسجَّل الواجهة في هذا الفحص؛ تظهر صورته وأضراره على الواجهة الأمامية كموضع تقديري.', 'No façade recorded for this inspection; its photo and damage appear on the front façade as an estimated position.')}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1.5">
                <span className="font-bold text-najdi-dark">{t('الفحص:', 'Inspection:')}</span>
                <select
                  value={inspectionId ?? ''}
                  onChange={(e) => { setInspectionId(Number(e.target.value)); setSelectedKey(null); }}
                  className="p-1.5 bg-najdi-cream rounded-lg border border-najdi-border focus:outline-none max-w-[260px]"
                  disabled={!buildingInspections.length}
                >
                  {!buildingInspections.length && <option value="">{t('لا توجد فحوصات', 'No inspections')}</option>}
                  {buildingInspections.map((i) => <option key={i.id} value={i.id}>{inspOption(i)}</option>)}
                </select>
              </label>
              {compare && (
                <select
                  value={baselineId ?? ''}
                  onChange={(e) => { setBaselineId(Number(e.target.value)); setSelectedKey(null); }}
                  className="p-1.5 bg-najdi-cream rounded-lg border border-najdi-border focus:outline-none max-w-[260px]"
                  aria-label={t('الفحص المرجعي', 'Baseline inspection')}
                >
                  {buildingInspections.filter((i) => i.id !== inspectionId).map((i) => (
                    <option key={i.id} value={i.id}>{t('مقابل ', 'vs ')}{inspOption(i)}</option>
                  ))}
                </select>
              )}
              <div className="flex flex-wrap items-center gap-1 ms-auto">
                <button
                  onClick={() => setPhotoRef((v) => !v)}
                  disabled={!currentImage}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-semibold disabled:opacity-40 ${photoRef && currentImage ? 'bg-najdi-gold/15 border-najdi-gold text-najdi-dark' : 'bg-white border-najdi-border hover:bg-najdi-cream'}`}
                >
                  <ImageIcon className="w-3.5 h-3.5 text-najdi-brown" /> {t('الصورة الأصلية على الواجهة', 'Original photo on façade')}
                </button>
                <button onClick={() => setShowZones((z) => !z)} className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-semibold ${showZones ? 'bg-najdi-gold/15 border-najdi-gold text-najdi-dark' : 'bg-white border-najdi-border hover:bg-najdi-cream'}`}>
                  <Grid3x3 className="w-3.5 h-3.5 text-najdi-brown" /> {t('النطاقات', 'Zones')}
                </button>
                {lidar && (
                  <button onClick={() => setShowScan((v) => !v)} className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-semibold ${showScan ? 'bg-emerald-100 border-emerald-400 text-emerald-900' : 'bg-white border-najdi-border hover:bg-najdi-cream'}`}>
                    <ScanLine className="w-3.5 h-3.5" /> {t('طبقة المسح الليزري', 'Laser-scan layer')}
                  </button>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('طبقات العرض', 'Display layers')}>
              <span className="font-bold text-najdi-dark me-1">{t('الطبقات:', 'Layers:')}</span>
              {LAYERS.map((L) => (
                <button
                  key={L.k}
                  onClick={() => toggleLayer(L.k)}
                  disabled={L.disabled}
                  title={L.disabled ? L.hint : ''}
                  aria-pressed={layers[L.k]}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed ${layers[L.k] ? 'bg-najdi-green text-white border-najdi-green' : 'bg-white border-najdi-border text-najdi-dark hover:bg-najdi-cream'}`}
                >
                  {L.icon}{isRTL ? L.ar : L.en}
                </button>
              ))}
            </div>
            {layers.measurements && (
              <p className="text-[10.5px] text-najdi-muted">
                {scaleAvailable
                  ? t('القياسات بالسنتيمتر مبنية على مرجع القياس المسجل في هذا الفحص.', 'Centimetre values use the scale reference recorded with this inspection.')
                  : t('لا يوجد مرجع قياس لهذا الفحص: القيم نسبية من إطار الصورة فقط ولا تُعرض بالسنتيمتر.', 'No scale reference for this inspection: values are relative to the photo frame, never in cm.')}
              </p>
            )}
          </div>

          {changeSummary && baseline && (
            <div className="flex flex-wrap items-center gap-2 text-[11px] bg-najdi-cream/70 border border-najdi-border rounded-lg p-2">
              <span className="font-bold text-najdi-dark">
                <span className="font-mono">{current?.inspection_code}</span> {t('مقابل', 'vs')} <span className="font-mono">{baseline.inspection_code}</span>:
              </span>
              {changeSummary.map(({ s, n }) => (
                <span key={s} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-najdi-border">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: CHANGE_LABELS[s].color }} />
                  {isRTL ? CHANGE_LABELS[s].ar : CHANGE_LABELS[s].en}: <b>{n}</b>
                </span>
              ))}
              <span className="text-najdi-muted">{t('مطابقة تقريبية حسب الواجهة والنوع والموضع.', 'Approximate matching by façade, class and position.')}</span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex max-w-full overflow-x-auto rounded-lg border border-najdi-border text-xs font-semibold" role="tablist">
                  {([
                    ['damage', t('طبقات التلف على الصورة', 'Damage on photo')],
                    ['photo', t('الصورة الأصلية', 'Original photo')],
                    ['3d', t('العرض ثلاثي الأبعاد', '3D view')]
                  ] as const).map(([k, label]) => (
                    <button key={k} role="tab" aria-selected={viewMode === k} onClick={() => setViewMode(k)}
                      className={`px-2.5 sm:px-3 py-1.5 whitespace-nowrap text-[11px] sm:text-xs transition-colors ${viewMode === k ? 'bg-najdi-green text-white' : 'bg-white text-najdi-dark hover:bg-najdi-cream'}`}>
                      {label}
                    </button>
                  ))}
                </div>
                {current && (
                  <span className="text-[10.5px] text-najdi-muted">
                    <span className="font-mono">{current.inspection_code}</span> · {fmtDate(current.created_at)} · <Link href={`/analysis?id=${current.id}`} className="text-najdi-green font-bold underline">{t('التحليل', 'Analysis')}</Link>
                  </span>
                )}
              </div>

              <div className={`relative ${full ? 'h-[62vh] max-h-[680px]' : 'h-[58vh] max-h-[620px]'} min-h-[340px] rounded-xl overflow-hidden border border-stone-800 bg-stone-950`}>
                {viewMode !== '3d' && (
                  <div className="absolute inset-0 z-10 bg-stone-950 flex items-center justify-center p-2">
                    {currentImage ? (
                      <PhotoDamageView
                        image={currentImage}
                        imgW={(current as any)?.image_width}
                        imgH={(current as any)?.image_height}
                        placed={currentPlaced.filter((p) => !facadeFilter || p.facade === facadeFilter)}
                        showDamage={viewMode === 'damage'}
                        colorBy={layers.damage ? 'class' : 'severity'}
                        labels={labels}
                        showLabels={layers.measurements}
                        selectedKey={selectedKey}
                        onSelect={setSelectedKey}
                        maxH={full ? 640 : 580}
                        alt={t('الصورة الأصلية للفحص', 'Original inspection photo')}
                      />
                    ) : (
                      <p className="text-xs text-stone-400">{t('لا توجد صورة محفوظة لهذا الفحص.', 'No photo stored for this inspection.')}</p>
                    )}
                    <span className="absolute bottom-2 start-2 bg-black/60 text-white text-[10px] px-2 py-0.5 rounded">
                      {viewMode === 'damage'
                        ? t('مواضع التلف كما أخرجها التحليل على هذه الصورة نفسها (بعد طمس الوجوه)', 'Damage exactly as the analysis output it on this photo (faces anonymised)')
                        : t('الصورة الأصلية للفحص بعد طمس الوجوه (رَصْد)', 'Original inspection photo, faces anonymised (RASD)')}
                    </span>
                  </div>
                )}
                <DigitalTwinErrorBoundary>
                  <DamageTwinViewer
                    profile={profile}
                    damages={viewerDamages}
                    selectedKey={selectedKey}
                    onSelectDamage={setSelectedKey}
                    selectedFacade={facadeFilter}
                    onSelectFacade={(f) => { setFacadeFilter((cur) => (cur === f ? null : f)); setSelectedKey(null); }}
                    layers={layers}
                    labels={labels}
                    photoDrape={photoDrape}
                    thermalDrapes={thermalDrapes}
                    pointCloud={showScan && lidar?.data?.points ? { points: lidar.data.points, min: lidar.summary.bbox.min, max: lidar.summary.bbox.max } : null}
                    showMassing={!showScan}
                    showZones={showZones}
                    autoRotate={autoRotate}
                    command={command}
                    className="absolute inset-0"
                  />
                </DigitalTwinErrorBoundary>

                <div className="absolute top-2 start-2 pointer-events-none bg-black/55 backdrop-blur-sm text-white rounded-lg px-2.5 py-1.5 max-w-[70%]">
                  <div className="text-xs font-bold truncate">{isRTL ? building.name_ar : building.name_en}</div>
                  <div className="text-[10px] text-amber-300 font-mono truncate">
                    {building.code} · {profile.isMeasured ? t('أبعاد مقاسة', 'measured') : t('نموذج تقريبي', 'approximate model')}
                  </div>
                  {layers.thermal && thermalDrapes.some((d) => d.isDemo) && (
                    <div className="text-[10px] mt-0.5 font-bold text-fuchsia-300">DEMO / SIMULATED {t('— طبقة حرارية توضيحية', '— illustrative thermal layer')}</div>
                  )}
                </div>

                <div className="absolute top-2 end-2 flex flex-col gap-1">
                  {[
                    { icon: <ZoomIn className="w-4 h-4" />, label: t('تكبير', 'Zoom in'), on: () => send({ type: 'zoom', dir: 1 }) },
                    { icon: <ZoomOut className="w-4 h-4" />, label: t('تصغير', 'Zoom out'), on: () => send({ type: 'zoom', dir: -1 }) },
                    { icon: <Home className="w-4 h-4" />, label: t('إعادة الضبط', 'Reset view'), on: () => { setFacadeFilter(null); setSelectedKey(null); send({ type: 'reset' }); } },
                    { icon: <Layers className="w-4 h-4" />, label: t('مسقط علوي', 'Top view'), on: () => send({ type: 'view', view: 'top' }) },
                    { icon: <RotateCw className="w-4 h-4" />, label: t('دوران تلقائي', 'Auto-rotate'), on: () => setAutoRotate((a) => !a), active: autoRotate }
                  ].map((b, i) => (
                    <button key={i} onClick={b.on} title={b.label} aria-label={b.label}
                      className={`w-9 h-9 flex items-center justify-center rounded-lg border backdrop-blur-sm transition ${(b as any).active ? 'bg-najdi-gold text-stone-900 border-najdi-gold' : 'bg-black/55 text-white border-white/15 hover:bg-black/75'}`}>
                      {b.icon}
                    </button>
                  ))}
                </div>

                <div className="absolute bottom-2 inset-x-2 flex flex-wrap justify-center gap-1">
                  <button onClick={() => { selectFacade(null); send({ type: 'view', view: 'iso' }); }}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border backdrop-blur-sm ${!facadeFilter ? 'bg-najdi-gold text-stone-900 border-najdi-gold' : 'bg-black/55 text-white border-white/15'}`}>
                    {t('كامل المبنى', 'Whole building')}
                  </button>
                  {FACADES.map((f) => (
                    <button key={f.key} onClick={() => selectFacade(f.key)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border backdrop-blur-sm ${facadeFilter === f.key ? 'bg-najdi-gold text-stone-900 border-najdi-gold' : 'bg-black/55 text-white border-white/15'}`}>
                      {isRTL ? f.nameAr.replace(' — الأمامية', '') : f.nameEn.replace(' façade', '').replace(' (front)', '')}
                      <span className="ms-1 opacity-75">({facadeCounts[f.key]})</span>
                    </button>
                  ))}
                </div>
              </div>
              {current && currentImage && (() => {
                const src = photoSource(currentImage);
                if (!src) return (
                  <p className="text-[10.5px] text-najdi-muted">{t('صورة رفعها الفاحص لهذا المبنى.', 'Photo uploaded by the inspector for this building.')}</p>
                );
                return (
                  <p className="text-[10.5px] text-najdi-muted leading-relaxed">
                    {src.source ? (
                      <>
                        {t('مصدر الصورة: ', 'Photo: ')}
                        <a href={src.url} target="_blank" rel="noreferrer" className="underline font-mono">{src.source}</a>
                        {' — '}<span className="font-mono">{src.license}</span>
                        {src.place_ar && <>{t(' · الموقع الموصوف للصورة: ', ' · described location: ')}{src.place_ar}</>}
                      </>
                    ) : t('مصدر هذه الصورة الأرشيفية غير موثق في بيانات المشروع.', 'This archive photo has no documented source in the project data.')}
                    {(current as any).is_seed && (
                      <span className="block text-amber-800">
                        {t('سجل أرشيفي تجريبي: نسبة هذه الصورة إلى هذا المعلم بعينه غير موثقة، ونتائج التحليل عليها حقيقية من النموذج.', 'Archive demo record: attributing this photo to this specific monument is not documented; the analysis results on it are real model output.')}
                      </span>
                    )}
                  </p>
                );
              })()}
              <p className="text-[10px] text-najdi-muted">
                {t('السحب للتدوير · Shift أو الزر الأيمن أو إصبعان للتحريك · العجلة أو القرص بإصبعين للتكبير · اضغط على جدار لتحديد واجهته، وعلى علامة الضرر لعرض بطاقته.',
                  'Drag to orbit · Shift / right-drag / two fingers to pan · wheel or pinch to zoom · tap a wall to select its façade, tap a marker to open its card.')}
              </p>

              {buildingInspections.some((i) => (i as any).privacy_image_path || i.original_image_path) && (
                <div className="rounded-xl border border-najdi-border bg-white p-2.5">
                  <div className="text-[11px] font-bold text-najdi-dark mb-1.5">{t('الصور الحقيقية لهذا المبنى من فحوصاته', 'Real photos of this building from its inspections')}</div>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {buildingInspections.filter((i) => (i as any).privacy_image_path || i.original_image_path).map((i) => (
                      <button key={i.id} onClick={() => { setInspectionId(i.id); setSelectedKey(null); }} title={i.inspection_code}
                        className={`relative shrink-0 w-28 h-20 rounded-md overflow-hidden border-2 transition ${i.id === inspectionId ? 'border-najdi-gold' : 'border-transparent opacity-80 hover:opacity-100'}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={(i as any).privacy_image_path || i.original_image_path} alt="" loading="lazy" className="w-full h-full object-cover" />
                        <span className="absolute bottom-0 inset-x-0 bg-black/60 text-white text-[9px] px-1 truncate">{fmtDate(i.created_at)} · {(i.detections || []).length}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {current && viewMode === '3d' && (
                <div className="rounded-xl border border-najdi-border bg-najdi-cream/40 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-najdi-dark">
                      <ImageIcon className="w-4 h-4 text-najdi-brown" />
                      {t('الصورة الأصلية للفحص — المرجع الأساسي للتوأم', 'Original inspection photo — the twin’s primary reference')}
                    </div>
                    <div className="flex items-center gap-2 text-[10.5px] text-najdi-muted">
                      <span className="font-mono">{current.inspection_code}</span>
                      <span>{fmtDate(current.created_at)} {fmtTime(current.created_at)}</span>
                      <Link href={`/analysis?id=${current.id}`} className="text-najdi-green font-bold underline">{t('التحليل', 'Analysis')}</Link>
                    </div>
                  </div>
                  {currentImage ? (
                    <div className="bg-stone-900 rounded-lg p-1.5">
                      <PhotoDamageView
                        image={currentImage}
                        imgW={(current as any).image_width}
                        imgH={(current as any).image_height}
                        placed={currentPlaced}
                        showDamage
                        colorBy={layers.damage ? 'class' : 'severity'}
                        labels={labels}
                        showLabels={layers.measurements}
                        selectedKey={selectedKey}
                        onSelect={setSelectedKey}
                        maxH={360}
                        alt={t('الصورة الأصلية للفحص', 'Original inspection photo')}
                      />
                    </div>
                  ) : (
                    <p className="text-[11px] text-najdi-muted">{t('لا توجد صورة محفوظة لهذا الفحص.', 'No photo stored for this inspection.')}</p>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-3" ref={cardRef}>
              {selectedPlaced && (
                <DamageDetailCard placed={selectedPlaced} status={selected?.status} counterpart={selected?.counterpart} areaDelta={selected?.areaDelta} isRTL={isRTL} onClose={() => setSelectedKey(null)} />
              )}

              {current && (current as any).daleel?.comparison && !compare && (
                <div className="rounded-xl border border-najdi-border bg-white p-3 text-[11px]">
                  <div className="font-bold text-najdi-dark mb-1">{t('مقارنة دَليل عند إنشاء الفحص', 'DALEEL comparison at inspection time')}</div>
                  <div className="text-najdi-muted">
                    {t('مقابل', 'vs')} <span className="font-mono">{(current as any).daleel.comparison.previous_code}</span>: {t('جديد', 'new')} {(current as any).daleel.comparison.counts.new} · {t('ازداد', 'increased')} {(current as any).daleel.comparison.counts.increased} · {t('دون تغير', 'unchanged')} {(current as any).daleel.comparison.counts.unchanged}
                  </div>
                </div>
              )}

              {layers.thermal && (
                <div className="rounded-xl border border-najdi-border bg-white p-3 text-[11px] space-y-2">
                  <div className="flex items-center gap-1.5 font-bold text-najdi-dark"><Thermometer className="w-4 h-4 text-orange-600" /> {t('المؤشرات الحرارية', 'Thermal indicators')}</div>
                  {thermalScans.slice(0, 4).map((s) => (
                    <div key={s.id} className="border-t border-najdi-border pt-2">
                      <span className={`inline-block px-1.5 py-0.5 rounded border text-[10px] font-bold ${THERMAL_SOURCE_LABEL[s.source].cls}`}>{isRTL ? THERMAL_SOURCE_LABEL[s.source].ar : THERMAL_SOURCE_LABEL[s.source].en}</span>
                      <div className="text-najdi-muted mt-1">{fmtDate(s.created_at)} · {s.anomalies.length} {t('منطقة اشتباه', 'suspicion areas')}</div>
                      {(s.interpretation?.indicators || []).slice(0, 2).map((ind: any) => <div key={ind.anomaly_id} className="mt-0.5">• {isRTL ? ind.label_ar : ind.label_en}</div>)}
                    </div>
                  ))}
                  <p className="text-[10px] text-amber-800 bg-amber-50 border border-amber-200 rounded p-1.5 flex gap-1">
                    <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" />
                    {t('اختلاف الحرارة وحده لا يثبت الرطوبة؛ هذه مؤشرات تستدعي التحقق المتخصص.', 'Temperature difference alone does not prove moisture; these are indicators to verify.')}
                  </p>
                  <Link href={`/ndt?building=${building.id}`} className="text-najdi-green font-bold underline">{t('المقارنة الحرارية بين فحصين', 'Compare thermal scans')}</Link>
                </div>
              )}

              <div className="bg-najdi-cream/50 rounded-xl border border-najdi-border p-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-najdi-dark">
                    {facadeFilter ? FACADES.find((f) => f.key === facadeFilter)![isRTL ? 'nameAr' : 'nameEn'] : t('الأضرار على المبنى', 'Damage on building')}
                  </span>
                  <span className="text-[10px] text-najdi-muted">{listItems.length}</span>
                </div>
                {!current ? (
                  <div className="text-[11px] text-najdi-muted text-center py-6 space-y-2">
                    <p>{t('لا توجد فحوصات محفوظة لهذا المعلم بعد.', 'No saved inspections for this monument yet.')}</p>
                    <div className="flex justify-center gap-3">
                      <Link href={`/inspect?buildingId=${building.id}`} className="inline-flex items-center gap-1 text-najdi-green font-bold underline"><Camera className="w-3.5 h-3.5" /> {t('فحص جديد', 'Inspect')}</Link>
                      <Link href={`/vision?building=${building.id}`} className="inline-flex items-center gap-1 text-najdi-green font-bold underline"><Glasses className="w-3.5 h-3.5" /> {t('النظارة الذكية', 'VISION')}</Link>
                    </div>
                  </div>
                ) : listItems.length === 0 ? (
                  <p className="text-[11px] text-najdi-muted text-center py-6">
                    {facadeFilter ? t('لا توجد أضرار مرصودة على هذه الواجهة في الفحص المختار.', 'No damage recorded on this façade in the selected inspection.') : t('لم يرصد الفحص المختار أضراراً معتمدة.', 'The selected inspection recorded no accepted damage.')}
                  </p>
                ) : (
                  <ul className="space-y-1.5 max-h-[420px] overflow-y-auto pe-1">
                    {listItems.map(({ placed, status }) => {
                      const cls = getDamageClass(placed.detection.damage_class);
                      const sev = getSeverityColor(placed.detection.preliminary_severity);
                      const active = placed.key === selectedKey;
                      return (
                        <li key={placed.key}>
                          <button onClick={() => setSelectedKey(active ? null : placed.key)}
                            className={`w-full text-start flex items-center gap-2 p-2 rounded-lg border transition ${active ? 'bg-white border-najdi-gold shadow-sm' : 'bg-white/70 border-transparent hover:border-najdi-border'} ${status === 'not_observed' ? 'opacity-70' : ''}`}>
                            <span className="w-3 h-3 rounded-sm shrink-0 border border-black/20" style={{ backgroundColor: cls.hex }} />
                            <span className="min-w-0 flex-1">
                              <span className="block text-[11px] font-bold text-najdi-dark truncate">{isRTL ? cls.nameAr : cls.nameEn}</span>
                              <span className="block text-[10px] text-najdi-muted font-mono truncate">
                                {placed.zoneCode} · {placed.inspection.inspection_code}{!placed.facadeRecorded && ` · ${t('تقديري', 'est.')}`}
                              </span>
                            </span>
                            {status && <span className="w-2.5 h-2.5 rounded-full shrink-0" title={isRTL ? CHANGE_LABELS[status].ar : CHANGE_LABELS[status].en} style={{ backgroundColor: CHANGE_LABELS[status].color }} />}
                            <span className="text-[10px] font-bold shrink-0" style={{ color: sev.hex }}>
                              {isRTL ? SEVERITY_AR[placed.detection.preliminary_severity] || placed.detection.preliminary_severity : placed.detection.preliminary_severity}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {full && (
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <Link href={`/vision?building=${building.id}`} className="flex items-center justify-center gap-1 rounded-lg bg-stone-900 text-amber-300 font-semibold py-2 hover:bg-stone-800"><Glasses className="w-3.5 h-3.5" /> {t('فحص بالنظارة', 'Inspect with VISION')}</Link>
                  <Link href={`/monitoring?building=${building.id}`} className="flex items-center justify-center gap-1 rounded-lg bg-najdi-cream border border-najdi-border text-najdi-dark font-semibold py-2 hover:bg-najdi-border"><History className="w-3.5 h-3.5" /> {t('السجل الزمني', 'Time record')}</Link>
                  <Link href={`/ndt?building=${building.id}`} className="flex items-center justify-center gap-1 rounded-lg bg-najdi-cream border border-najdi-border text-najdi-dark font-semibold py-2 hover:bg-najdi-border"><ScanLine className="w-3.5 h-3.5" /> {t('بيانات الفحص غير الإتلافي', 'NDT data')}</Link>
                  <Link href={`/map`} className="flex items-center justify-center gap-1 rounded-lg bg-najdi-cream border border-najdi-border text-najdi-dark font-semibold py-2 hover:bg-najdi-border"><Box className="w-3.5 h-3.5" /> {t('خريطة الأضرار', 'Damage map')}</Link>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
};
