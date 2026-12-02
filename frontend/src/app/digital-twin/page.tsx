'use client';

import React, { useEffect, useState, useRef, Suspense } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { api } from '../../lib/api';
import { Building, Inspection, DamageDetection } from '../../types';
import { useLanguage } from '../../lib/LanguageContext';
import { BuildingComponentMeta, NAJDI_COMPONENTS_META } from '../../components/twin/NajdiBuildingGeometry';
import { TwinVisualizationMode } from '../../components/twin/twinTypes';
import { TwinControlsOverlay } from '../../components/twin/TwinControlsOverlay';
import { DigitalTwinErrorBoundary } from '../../components/twin/DigitalTwinErrorBoundary';
import { Box, ArrowRight, ArrowLeft, Info } from 'lucide-react';
import { useSearchParams, useRouter } from 'next/navigation';
import { liveQuery } from 'dexie';
import { db } from '../../lib/storage/db';
import { DamageTwinPanel } from '../../components/damage-twin/DamageTwinPanel';

// Dynamically import 3D Three.js canvas component with SSR disabled
const NajdiTwinScene = dynamic(
  () => import('../../components/twin/NajdiTwinScene').then((mod) => mod.NajdiTwinScene),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full bg-stone-950 flex flex-col items-center justify-center text-amber-400 gap-3">
        <div className="w-10 h-10 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
        <span className="text-xs font-mono tracking-widest text-stone-300">
          جاري تحميل التوأم الرقمي (Three.js WebGL Engine)...
        </span>
      </div>
    )
  }
);

/** Former full-screen studio, kept as an illustrative architectural view (secondary tab). */
function DigitalTwinContent() {
  const { isRTL } = useLanguage();
  const containerRef = useRef<HTMLDivElement>(null);

  // Data State
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [currentBuilding, setCurrentBuilding] = useState<Building | null>(null);
  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [currentInspection, setCurrentInspection] = useState<Inspection | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  // Digital Twin Interactive State
  const [mode, setMode] = useState<TwinVisualizationMode>('heritage');
  const [selectedComponent, setSelectedComponent] = useState<BuildingComponentMeta | null>(null);
  const [selectedDetection, setSelectedDetection] = useState<DamageDetection | null>(null);
  const [explodedFactor, setExplodedFactor] = useState<number>(0);
  const [isIsolated, setIsIsolated] = useState<boolean>(false);
  const [sectionCutaway, setSectionCutaway] = useState<boolean>(false);
  const [restorationProgress, setRestorationProgress] = useState<number>(1.0);
  const [timeOfDay, setTimeOfDay] = useState<'morning' | 'noon' | 'sunset' | 'night'>('sunset');
  const [autoRotate, setAutoRotate] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [activeCameraPreset, setActiveCameraPreset] = useState<string>('isometric');

  // Load Data
  useEffect(() => {
    async function loadData() {
      try {
        const [bList, iList] = await Promise.all([
          api.getBuildings().catch(() => []),
          api.getInspections().catch(() => [])
        ]);

        const safeBList = Array.isArray(bList) ? bList : [];
        setBuildings(safeBList);
        const defaultB =
          safeBList.find((b) => b?.code && b.code.includes('SALWA')) ||
          safeBList[0] ||
          ({
            id: 1,
            code: 'TURAIF-SALWA-01',
            name_ar: 'قصر سلوى التاريخي',
            name_en: 'Salwa Palace',
            period: 'Najdi Heritage',
            status: 'Active',
            inspections_count: 1
          } as unknown as Building);
        setCurrentBuilding(defaultB);

        const safeIList = Array.isArray(iList) ? iList : [];
        setInspections(safeIList);
        // Find inspection related to this building or take first with detections
        const defaultInsp =
          safeIList.find((i) => i.building_id === defaultB?.id && i.detections?.length > 0) ||
          safeIList.find((i) => i.detections && i.detections.length > 0) ||
          safeIList[0] ||
          null;
        setCurrentInspection(defaultInsp);

        if (defaultInsp && defaultInsp.detections && defaultInsp.detections.length > 0) {
          setSelectedDetection(defaultInsp.detections[0]);
        }
      } catch (err) {
        console.error('Failed to load twin data:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  // Update inspection when building changes
  const handleSelectBuilding = (building: Building) => {
    setCurrentBuilding(building);
    const related = inspections.find((i) => i.building_id === building.id && i.detections?.length > 0);
    if (related) {
      setCurrentInspection(related);
      if (related.detections && related.detections.length > 0) {
        setSelectedDetection(related.detections[0]);
      } else {
        setSelectedDetection(null);
      }
    }
  };

  // Fullscreen Handler
  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  if (loading || !currentBuilding) {
    return (
      <div className="w-full h-[60vh] rounded-xl bg-stone-950 flex flex-col items-center justify-center text-amber-400 gap-4">
        <div className="w-12 h-12 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
        <h3 className="text-sm font-mono text-stone-300">
          {isRTL ? 'تهيئة استوديو التوأم الرقمي لمنظومة نَجْدِيّة...' : 'Initializing NAJDIYAH 3D Studio...'}
        </h3>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative w-full h-[80vh] min-h-[560px] rounded-xl bg-stone-950 overflow-hidden font-sans select-none"
    >
      <div className="absolute top-2 inset-x-0 z-30 flex justify-center pointer-events-none">
        <span className="bg-amber-500/90 text-stone-950 text-[11px] font-bold px-3 py-1 rounded-full shadow">
          {isRTL ? 'عرض معماري توضيحي — مواضع الأضرار فيه غير مرتبطة بموقعها الفعلي على المبنى' : 'Illustrative architectural view — damage positions here are not their real locations'}
        </span>
      </div>
      {/* 3D WebGL Canvas Layer (occupies 100% of background, ~70% visible center) */}
      <div className="absolute inset-0 z-0">
        <NajdiTwinScene
          mode={mode}
          detections={currentInspection?.detections || []}
          selectedDetectionId={selectedDetection?.id || selectedDetection?.region_id}
          onSelectDetection={(det) => {
            setSelectedDetection(det);
            // Switch to damage mode if clicked
            if (det && mode !== 'damage') setMode('damage');
          }}
          selectedComponentId={selectedComponent?.id || null}
          onSelectComponent={(comp) => {
            setSelectedComponent(comp);
          }}
          explodedFactor={explodedFactor}
          isIsolated={isIsolated}
          sectionCutaway={sectionCutaway}
          restorationProgress={restorationProgress}
          timeOfDay={timeOfDay}
          autoRotate={autoRotate}
          activeCameraPreset={activeCameraPreset}
          className="w-full h-full"
        />
      </div>

      {/* Floating Museum & Engineering UI Overlay */}
      <TwinControlsOverlay
        mode={mode}
        onSetMode={setMode}
        buildings={buildings}
        currentBuilding={currentBuilding}
        onSelectBuilding={handleSelectBuilding}
        inspections={inspections}
        currentInspection={currentInspection}
        onSelectInspection={setCurrentInspection}
        selectedComponent={selectedComponent}
        onSelectComponent={setSelectedComponent}
        selectedDetection={selectedDetection}
        onSelectDetection={setSelectedDetection}
        explodedFactor={explodedFactor}
        onSetExplodedFactor={setExplodedFactor}
        isIsolated={isIsolated}
        onToggleIsolated={() => setIsIsolated(!isIsolated)}
        sectionCutaway={sectionCutaway}
        onToggleSectionCutaway={() => setSectionCutaway(!sectionCutaway)}
        restorationProgress={restorationProgress}
        onSetRestorationProgress={setRestorationProgress}
        timeOfDay={timeOfDay}
        onSetTimeOfDay={setTimeOfDay}
        autoRotate={autoRotate}
        onToggleAutoRotate={() => setAutoRotate(!autoRotate)}
        onResetCamera={() => {
          setIsIsolated(false);
          setSectionCutaway(false);
          setExplodedFactor(0);
          setSelectedComponent(null);
          setSelectedDetection(null);
          setActiveCameraPreset('isometric');
        }}
        onSelectCameraPreset={(key) => setActiveCameraPreset(key)}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        isRTL={isRTL}
      />
    </div>
  );
}

/** Inspection-linked twin: the engineer's original photo is the primary reference. */
function LinkedTwin() {
  const { isRTL } = useLanguage();
  const params = useSearchParams();
  const router = useRouter();
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [version, setVersion] = useState(0);
  const [tab, setTab] = useState<'linked' | 'studio'>(params.get('view') === 'studio' ? 'studio' : 'linked');
  const qInspection = Number(params.get('inspection')) || null;
  const [buildingId, setBuildingId] = useState<number | null>(Number(params.get('building')) || null);

  useEffect(() => {
    Promise.all([api.getBuildings().catch(() => []), api.getInspections().catch(() => [])]).then(([b, i]) => {
      setBuildings(b as Building[]);
      setInspections(i as Inspection[]);
      if (!buildingId && qInspection) {
        const hit = (i as Inspection[]).find((x) => x.id === qInspection);
        if (hit) setBuildingId(hit.building_id);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);

  // live: new inspections / reviews / VISION captures refresh the twin
  useEffect(() => {
    let first = true;
    const sub = liveQuery(() => db.inspections.count().then((n) => db.inspections.toCollection().last().then((l) => `${n}:${l?.updated_at || l?.created_at}`))).subscribe({
      next: () => { if (first) { first = false; return; } setVersion((v) => v + 1); },
      error: () => {}
    });
    return () => sub.unsubscribe();
  }, []);

  const syncUrl = (b: number | null, i: number | null) => {
    const q = new URLSearchParams();
    if (b) q.set('building', String(b));
    if (i) q.set('inspection', String(i));
    router.replace(`/digital-twin${q.toString() ? `?${q}` : ''}`, { scroll: false });
  };

  return (
    <div className="space-y-4" dir={isRTL ? 'rtl' : 'ltr'} data-nj-keep="">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-white p-4 rounded-xl border border-najdi-border shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <Box className="w-5 h-5 text-najdi-gold" />
            <h1 className="text-xl font-bold text-najdi-dark">{isRTL ? 'التوأم الرقمي' : 'Digital Twin'}</h1>
          </div>
          <p className="text-[11px] text-najdi-muted mt-1">
            {isRTL ? 'أداة فحص مرتبطة بصور المهندس ونتائج الوكلاء الخمسة، وليست مجسماً للعرض فقط.' : 'An inspection tool linked to the engineer’s photos and the five agents — not a display model.'}
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-najdi-border overflow-hidden text-xs font-semibold">
          <button onClick={() => setTab('linked')} className={`px-3 py-2 ${tab === 'linked' ? 'bg-najdi-green text-white' : 'bg-white text-najdi-dark hover:bg-najdi-cream'}`}>
            {isRTL ? 'التوأم المرتبط بالفحص' : 'Inspection-linked twin'}
          </button>
          <button onClick={() => setTab('studio')} className={`px-3 py-2 ${tab === 'studio' ? 'bg-najdi-green text-white' : 'bg-white text-najdi-dark hover:bg-najdi-cream'}`}>
            {isRTL ? 'الاستوديو المعماري (توضيحي)' : 'Architectural studio (illustrative)'}
          </button>
        </div>
      </div>

      {tab === 'linked' ? (
        <DamageTwinPanel
          variant="full"
          buildings={buildings}
          inspections={inspections}
          buildingId={buildingId}
          focusKey={null}
          initialInspectionId={qInspection}
          onInspectionChange={(i) => syncUrl(buildingId, i)}
          onBuildingChange={(id) => { setBuildingId(id); syncUrl(id, null); }}
          isRTL={isRTL}
        />
      ) : (
        <>
          <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900">
            <Info className="w-4 h-4 shrink-0 mt-0.5" />
            {isRTL
              ? 'الاستوديو نموذج إجرائي عام للطراز النجدي لأغراض الشرح المعماري (المكونات، المقطع، الإضاءة). لفحص مبنى فعلي استخدم «التوأم المرتبط بالفحص».'
              : 'The studio is a generic procedural Najdi model for architectural explanation. Use the inspection-linked twin to inspect a real building.'}
          </div>
          <DigitalTwinContent />
        </>
      )}
    </div>
  );
}

export default function DigitalTwinPage() {
  return (
    <DigitalTwinErrorBoundary>
      <Suspense
        fallback={
          <div className="w-full h-[60vh] bg-stone-950 rounded-xl flex items-center justify-center text-amber-400">
            <div className="w-10 h-10 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
          </div>
        }
      >
        <LinkedTwin />
      </Suspense>
    </DigitalTwinErrorBoundary>
  );
}
