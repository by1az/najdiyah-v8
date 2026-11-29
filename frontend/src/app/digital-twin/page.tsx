'use client';

import React, { useEffect, useState, useRef, Suspense } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { api } from '../../lib/api';
import { Building, Inspection, DamageDetection } from '../../types';
import { useLanguage } from '../../lib/LanguageContext';
import { BuildingComponentMeta, NAJDI_COMPONENTS_META } from '../../components/twin/NajdiBuildingGeometry';
import { TwinVisualizationMode } from '../../components/twin/NajdiTwinScene';
import { TwinControlsOverlay } from '../../components/twin/TwinControlsOverlay';
import { Box, ArrowRight, ArrowLeft } from 'lucide-react';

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
          api.getBuildings(),
          api.getInspections()
        ]);

        setBuildings(bList);
        const defaultB = bList.find((b) => b.code.includes('SALWA')) || bList[0] || null;
        setCurrentBuilding(defaultB);

        setInspections(iList);
        // Find inspection related to this building or take first with detections
        const defaultInsp =
          iList.find((i) => i.building_id === defaultB?.id && i.detections?.length > 0) ||
          iList.find((i) => i.detections && i.detections.length > 0) ||
          iList[0] ||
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
      <div className="w-full h-screen bg-stone-950 flex flex-col items-center justify-center text-amber-400 gap-4">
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
      className="relative w-full h-screen bg-stone-950 overflow-hidden font-sans select-none"
    >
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

export default function DigitalTwinPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full h-screen bg-stone-950 flex items-center justify-center text-amber-400">
          <div className="w-10 h-10 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <DigitalTwinContent />
    </Suspense>
  );
}
