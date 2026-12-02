'use client';

import React, { useState } from 'react';
import {
  Box,
  Layers,
  Sparkles,
  Maximize2,
  Minimize2,
  RotateCcw,
  Sun,
  Moon,
  Compass,
  AlertTriangle,
  ShieldCheck,
  SplitSquareVertical,
  Scissors,
  CheckCircle2,
  Eye,
  Info,
  ChevronRight,
  ChevronLeft,
  Sliders,
  Flame,
  Wrench,
  Camera,
  Play,
  Volume2,
  VolumeX,
  X
} from 'lucide-react';
import {
  BuildingComponentMeta,
  NAJDI_COMPONENTS_META
} from './NajdiBuildingGeometry';
import { TwinVisualizationMode, CAMERA_PRESETS } from './twinTypes';
import { DamageDetection, Building, Inspection } from '../../types';
import { getDamageClass, getDamageColor, getSeverityColor, NAJDIYAH_DAMAGE_CLASSES } from '../../lib/damageColors';

export interface TwinControlsOverlayProps {
  mode: TwinVisualizationMode;
  onSetMode: (mode: TwinVisualizationMode) => void;
  buildings: Building[];
  currentBuilding: Building;
  onSelectBuilding: (building: Building) => void;
  inspections: Inspection[];
  currentInspection?: Inspection | null;
  onSelectInspection: (inspection: Inspection) => void;
  selectedComponent: BuildingComponentMeta | null;
  onSelectComponent: (meta: BuildingComponentMeta | null) => void;
  selectedDetection: DamageDetection | null;
  onSelectDetection: (det: DamageDetection | null) => void;
  explodedFactor: number;
  onSetExplodedFactor: (val: number) => void;
  isIsolated: boolean;
  onToggleIsolated: () => void;
  sectionCutaway: boolean;
  onToggleSectionCutaway: () => void;
  restorationProgress: number;
  onSetRestorationProgress: (val: number) => void;
  timeOfDay: 'morning' | 'noon' | 'sunset' | 'night';
  onSetTimeOfDay: (time: 'morning' | 'noon' | 'sunset' | 'night') => void;
  autoRotate: boolean;
  onToggleAutoRotate: () => void;
  onResetCamera: () => void;
  onSelectCameraPreset: (presetKey: string) => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  isRTL?: boolean;
}

export const TwinControlsOverlay: React.FC<TwinControlsOverlayProps> = ({
  mode,
  onSetMode,
  buildings = [],
  currentBuilding,
  onSelectBuilding,
  inspections = [],
  currentInspection,
  onSelectInspection,
  selectedComponent,
  onSelectComponent,
  selectedDetection,
  onSelectDetection,
  explodedFactor,
  onSetExplodedFactor,
  isIsolated,
  onToggleIsolated,
  sectionCutaway,
  onToggleSectionCutaway,
  restorationProgress,
  onSetRestorationProgress,
  timeOfDay,
  onSetTimeOfDay,
  autoRotate,
  onToggleAutoRotate,
  onResetCamera,
  onSelectCameraPreset,
  isFullscreen,
  onToggleFullscreen,
  isRTL = true
}) => {
  const [leftTab, setLeftTab] = useState<'components' | 'materials' | 'settings'>('components');
  const [rightPanelOpen, setRightPanelOpen] = useState<boolean>(true);
  const [leftPanelOpen, setLeftPanelOpen] = useState<boolean>(true);
  const [activeTourStep, setActiveTourStep] = useState<number | null>(null);

  const detections = currentInspection?.detections || [];
  const severeCount = detections.filter(
    (d) =>
      typeof d?.preliminary_severity === 'string' &&
      (d.preliminary_severity.toLowerCase().includes('critical') ||
       d.preliminary_severity.toLowerCase().includes('high'))
  ).length;

  // 8-Step Judging Presentation Flow Tour
  const handleNextTourStep = () => {
    const nextStep = activeTourStep === null ? 1 : activeTourStep >= 8 ? null : activeTourStep + 1;
    setActiveTourStep(nextStep);

    if (nextStep === 1) {
      // Step 1: Reveal complete building in Heritage view
      onSetMode('heritage');
      onSetExplodedFactor(0);
      if (isIsolated) onToggleIsolated();
      if (sectionCutaway) onToggleSectionCutaway();
      onSelectCameraPreset('isometric');
    } else if (nextStep === 2) {
      // Step 2: Rotate structure & view Tower
      onSelectCameraPreset('tower');
    } else if (nextStep === 3) {
      // Step 3: Select North Wall and Isolate
      const north = NAJDI_COMPONENTS_META['wall_north'];
      onSelectComponent(north);
      if (!isIsolated) onToggleIsolated();
      onSelectCameraPreset('north');
    } else if (nextStep === 4) {
      // Step 4: Activate AI Damage View
      onSetMode('damage');
    } else if (nextStep === 5) {
      // Step 5: Select first real detection & zoom
      if (detections.length > 0) {
        onSelectDetection(detections[0]);
      }
    } else if (nextStep === 6) {
      // Step 6: Open inspection drawer to verify segmentation
      setRightPanelOpen(true);
    } else if (nextStep === 7) {
      // Step 7: Activate Engineering Heatmap
      if (isIsolated) onToggleIsolated();
      onSetMode('heatmap');
      onSelectCameraPreset('isometric');
    } else if (nextStep === 8) {
      // Step 8: Show Conceptual Restoration comparison
      onSetMode('restoration');
      onSetRestorationProgress(1.0);
    }
  };

  const TOUR_STEP_TITLES = [
    '',
    'الخطوة 1: استعراض مجسم القصر النجدي المتكامل',
    'الخطوة 2: استكشاف برج المراقبة والتحصينات الزاوية',
    'الخطوة 3: عزل الجدار الحامل لفحصه هندسياً',
    'الخطوة 4: تفعيل طبقة اكتشاف التلف بالذكاء الاصطناعي',
    'الخطوة 5: إسقاط الأقنعة ونتائج بصيرة على السطح',
    'الخطوة 6: مطابقة التلف مع الصورة الأصلية وخطة الترميم',
    'الخطوة 7: استعراض خريطة الإجهاد والتآكل الهندسية',
    'الخطوة 8: محاكاة الترميم التراثي التقديري المعتمد'
  ];

  return (
    <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-3 md:p-5 z-10 overflow-hidden select-none">
      {/* ──────────────────────────────────────────────────────────── */}
      {/* TOP BAR: BRANDING + BUILDING SELECTOR + QUICK ACTIONS       */}
      {/* ──────────────────────────────────────────────────────────── */}
      <header className="pointer-events-auto flex flex-wrap items-center justify-between gap-3 bg-stone-950/85 backdrop-blur-xl border border-stone-800/80 px-4 py-2.5 rounded-2xl shadow-2xl">
        {/* Brand & Building Title */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-600 to-amber-900 border border-amber-400/40 flex items-center justify-center text-amber-200 shadow-lg">
            <Box className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm md:text-base font-bold text-white tracking-wide">
                {isRTL ? 'نَجْدِيّة | التوأم الرقمي التراثي' : 'NAJDIYAH 3D HERITAGE DIGITAL TWIN'}
              </h1>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-amber-950/80 text-amber-300 border border-amber-700/60">
                Diriyah UNESCO #1329
              </span>
            </div>
            <p className="text-[11px] text-stone-400">
              {isRTL
                ? 'استوديو المحاكاة الهندسية والمتحف الرقمي للجدران الطينية'
                : 'Advanced Architectural Engineering Lab & Digital Museum'}
            </p>
          </div>
        </div>

        {/* Building Selector Dropdown */}
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-stone-400 hidden sm:inline">
            {isRTL ? 'المعلم التراثي:' : 'Building:'}
          </span>
          <select
            value={currentBuilding?.id || 1}
            onChange={(e) => {
              const b = buildings.find((x) => x.id === Number(e.target.value));
              if (b) onSelectBuilding(b);
            }}
            className="bg-stone-900 border border-stone-700 text-stone-200 text-xs rounded-xl px-3 py-1.5 focus:outline-none focus:border-amber-500 font-medium"
          >
            {buildings.map((b) => (
              <option key={b.id} value={b.id}>
                {isRTL ? b.name_ar : b.name_en}
              </option>
            ))}
          </select>
        </div>

        {/* Quick Ambient & Display Controls */}
        <div className="flex items-center gap-1.5 bg-stone-900/90 border border-stone-800 p-1 rounded-xl">
          {/* Time of Day */}
          <button
            onClick={() => {
              const nextTime: Record<string, 'morning' | 'noon' | 'sunset' | 'night'> = {
                morning: 'noon',
                noon: 'sunset',
                sunset: 'night',
                night: 'morning'
              };
              onSetTimeOfDay(nextTime[timeOfDay]);
            }}
            title={isRTL ? 'تبديل إضاءة الشمس والوقت' : 'Cycle Lighting'}
            className="p-1.5 rounded-lg text-amber-400 hover:bg-stone-800 transition"
          >
            {timeOfDay === 'night' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>

          {/* Auto Rotate */}
          <button
            onClick={onToggleAutoRotate}
            title={isRTL ? 'تدوير تلقائي' : 'Toggle Auto-Rotate'}
            className={`p-1.5 rounded-lg transition ${
              autoRotate ? 'bg-amber-600/30 text-amber-400' : 'text-stone-400 hover:bg-stone-800'
            }`}
          >
            <Compass className="w-4 h-4" />
          </button>

          {/* Reset Camera */}
          <button
            onClick={onResetCamera}
            title={isRTL ? 'إعادة ضبط الكاميرا' : 'Reset Camera'}
            className="p-1.5 rounded-lg text-stone-400 hover:bg-stone-800 hover:text-white transition"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          {/* Fullscreen Toggle */}
          <button
            onClick={onToggleFullscreen}
            title={isRTL ? 'ملء الشاشة' : 'Fullscreen'}
            className="p-1.5 rounded-lg text-stone-400 hover:bg-stone-800 hover:text-white transition"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>

        {/* Judging Flow Step Button */}
        <button
          onClick={handleNextTourStep}
          className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-stone-950 shadow-lg transition active:scale-95"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>{activeTourStep === null ? (isRTL ? 'جولة التحكيم' : 'Judging Tour') : `${isRTL ? 'الخطوة' : 'Step'} ${activeTourStep}/8`}</span>
        </button>
      </header>

      {/* ──────────────────────────────────────────────────────────── */}
      {/* JUDGING TOUR BANNER (When active)                             */}
      {/* ──────────────────────────────────────────────────────────── */}
      {activeTourStep !== null && (
        <div className="pointer-events-auto self-center mt-2 max-w-xl w-full bg-amber-950/90 border border-amber-600/80 backdrop-blur-xl px-4 py-2.5 rounded-2xl shadow-2xl flex items-center justify-between gap-3 text-xs text-amber-100">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-amber-500 text-stone-950 font-black flex items-center justify-center shrink-0">
              {activeTourStep}
            </span>
            <span className="font-semibold">{TOUR_STEP_TITLES[activeTourStep]}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleNextTourStep}
              className="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold rounded-lg transition"
            >
              {activeTourStep === 8 ? (isRTL ? 'إنهاء' : 'Finish') : (isRTL ? 'التالي ←' : 'Next →')}
            </button>
            <button
              onClick={() => setActiveTourStep(null)}
              className="text-stone-400 hover:text-white p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ──────────────────────────────────────────────────────────── */}
      {/* MIDDLE SECTION: FLOATING LEFT & RIGHT DRAWERS               */}
      {/* ──────────────────────────────────────────────────────────── */}
      <div className="flex-1 flex justify-between items-start gap-4 my-3 pointer-events-none overflow-hidden">
        {/* LEFT PANEL: ARCHITECTURAL EXPLORATION & LAYERS */}
        <div
          className={`pointer-events-auto transition-all duration-300 ${
            leftPanelOpen ? 'w-80' : 'w-10'
          } flex flex-col bg-stone-950/85 backdrop-blur-xl border border-stone-800/80 rounded-2xl shadow-2xl overflow-hidden max-h-[calc(100vh-220px)]`}
        >
          {/* Header Toggle */}
          <div className="px-3.5 py-2.5 bg-stone-900/90 border-b border-stone-800/80 flex items-center justify-between">
            {leftPanelOpen && (
              <div className="flex items-center gap-2 text-xs font-bold text-stone-200">
                <Layers className="w-4 h-4 text-amber-400" />
                <span>{isRTL ? 'الاستكشاف المعماري' : 'Architectural Explorer'}</span>
              </div>
            )}
            <button
              onClick={() => setLeftPanelOpen(!leftPanelOpen)}
              className="p-1 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800"
            >
              {leftPanelOpen ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          </div>

          {leftPanelOpen && (
            <div className="p-3.5 overflow-y-auto space-y-4 text-xs">
              {/* Exploded View Slider */}
              <div className="bg-stone-900/60 p-3 rounded-xl border border-stone-800">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-semibold text-stone-200 flex items-center gap-1.5">
                    <SplitSquareVertical className="w-3.5 h-3.5 text-amber-400" />
                    <span>{isRTL ? 'تفكيك الطبقات المعمارية' : 'Exploded View'}</span>
                  </span>
                  <span className="font-mono text-amber-400 text-[11px] font-bold">
                    {Math.round(explodedFactor * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.02"
                  value={explodedFactor}
                  onChange={(e) => onSetExplodedFactor(parseFloat(e.target.value))}
                  className="w-full accent-amber-500 cursor-pointer h-1.5 bg-stone-700 rounded-lg"
                />
              </div>

              {/* Architectural Toggles: Wall Isolation & Section Cutaway */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={onToggleIsolated}
                  disabled={!selectedComponent}
                  className={`p-2 rounded-xl border flex flex-col items-center gap-1.5 text-center transition ${
                    isIsolated
                      ? 'bg-amber-600/30 text-amber-300 border-amber-500'
                      : selectedComponent
                      ? 'bg-stone-900/80 text-stone-300 border-stone-700 hover:bg-stone-800'
                      : 'bg-stone-900/40 text-stone-600 border-stone-800 cursor-not-allowed'
                  }`}
                >
                  <Eye className="w-4 h-4" />
                  <span className="text-[11px] font-medium">
                    {isIsolated ? (isRTL ? 'إلغاء العزل' : 'Unisolate') : (isRTL ? 'عزل الجدار' : 'Isolate Wall')}
                  </span>
                </button>

                <button
                  onClick={onToggleSectionCutaway}
                  className={`p-2 rounded-xl border flex flex-col items-center gap-1.5 text-center transition ${
                    sectionCutaway
                      ? 'bg-amber-600/30 text-amber-300 border-amber-500'
                      : 'bg-stone-900/80 text-stone-300 border-stone-700 hover:bg-stone-800'
                  }`}
                >
                  <Scissors className="w-4 h-4" />
                  <span className="text-[11px] font-medium">
                    {isRTL ? 'مقطع معماري' : 'Section View'}
                  </span>
                </button>
              </div>

              {/* Building Components List */}
              <div>
                <span className="text-[11px] font-bold text-stone-400 block mb-2 uppercase tracking-wider">
                  {isRTL ? 'العناصر والجدران المعمارية:' : 'Architectural Elements:'}
                </span>
                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {Object.values(NAJDI_COMPONENTS_META).map((comp) => {
                    const isSelected = selectedComponent?.id === comp.id;
                    return (
                      <button
                        key={comp.id}
                        onClick={() => onSelectComponent(comp)}
                        className={`w-full text-right p-2 rounded-xl border flex items-center justify-between text-xs transition ${
                          isSelected
                            ? 'bg-amber-600/30 border-amber-500 text-amber-200'
                            : 'bg-stone-900/60 border-stone-800 text-stone-300 hover:bg-stone-800/80'
                        }`}
                      >
                        <div className="truncate">
                          <p className="font-semibold truncate">{isRTL ? comp.nameAr : comp.nameEn}</p>
                          <p className="text-[10px] text-stone-400">{isRTL ? comp.categoryAr : comp.categoryEn}</p>
                        </div>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-stone-800 text-stone-300 shrink-0">
                          {comp.soundnessScore}%
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Selected Component Detailed Inspector */}
              {selectedComponent && (
                <div className="p-3 bg-stone-900/80 rounded-xl border border-stone-700/80 space-y-2 text-[11px]">
                  <div className="flex items-center justify-between border-b border-stone-800 pb-1.5">
                    <span className="font-bold text-amber-300">
                      {isRTL ? selectedComponent.nameAr : selectedComponent.nameEn}
                    </span>
                    <button
                      onClick={() => onSelectComponent(null)}
                      className="text-stone-400 hover:text-white"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-stone-300">
                    <div>
                      <span className="text-stone-500 block">{isRTL ? 'الارتفاع:' : 'Height:'}</span>
                      <span className="font-mono">{selectedComponent.heightM} m</span>
                    </div>
                    <div>
                      <span className="text-stone-500 block">{isRTL ? 'السماكة:' : 'Thickness:'}</span>
                      <span className="font-mono">{selectedComponent.thicknessCm} cm</span>
                    </div>
                    <div>
                      <span className="text-stone-500 block">{isRTL ? 'المساحة:' : 'Area:'}</span>
                      <span className="font-mono">{selectedComponent.surfaceAreaM2} m²</span>
                    </div>
                    <div>
                      <span className="text-stone-500 block">{isRTL ? 'مؤشر السلامة:' : 'Soundness:'}</span>
                      <span className="font-mono text-emerald-400 font-bold">
                        {selectedComponent.soundnessScore}/100
                      </span>
                    </div>
                  </div>
                  <div className="pt-1 text-stone-400">
                    <span className="text-stone-500 block">{isRTL ? 'المادة التراثية:' : 'Material:'}</span>
                    <span>{isRTL ? selectedComponent.materialAr : selectedComponent.materialEn}</span>
                  </div>
                  <div className="pt-1 text-stone-400">
                    <span className="text-stone-500 block">{isRTL ? 'الدور الإنشائي:' : 'Role:'}</span>
                    <span>{isRTL ? selectedComponent.structuralRoleAr : selectedComponent.structuralRoleEn}</span>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* RIGHT PANEL: AI DAMAGE INSPECTION & DEEP DIAGNOSTICS */}
        <div
          className={`pointer-events-auto transition-all duration-300 ${
            rightPanelOpen ? 'w-84' : 'w-10'
          } flex flex-col bg-stone-950/85 backdrop-blur-xl border border-stone-800/80 rounded-2xl shadow-2xl overflow-hidden max-h-[calc(100vh-220px)]`}
        >
          {/* Header Toggle */}
          <div className="px-3.5 py-2.5 bg-stone-900/90 border-b border-stone-800/80 flex items-center justify-between">
            <button
              onClick={() => setRightPanelOpen(!rightPanelOpen)}
              className="p-1 rounded-lg text-stone-400 hover:text-white hover:bg-stone-800"
            >
              {rightPanelOpen ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>
            {rightPanelOpen && (
              <div className="flex items-center gap-2 text-xs font-bold text-stone-200">
                <AlertTriangle className="w-4 h-4 text-amber-400" />
                <span>{isRTL ? 'رصد ومعايرة التلف (بَصيرة)' : 'AI Damage Diagnostics'}</span>
              </div>
            )}
          </div>

          {rightPanelOpen && (
            <div className="p-3.5 overflow-y-auto space-y-3.5 text-xs">
              {/* Inspection Summary Stats */}
              <div className="grid grid-cols-2 gap-2 bg-stone-900/60 p-2.5 rounded-xl border border-stone-800">
                <div>
                  <span className="text-[10px] text-stone-500 block">{isRTL ? 'إجمالي العيوب:' : 'Total Defects:'}</span>
                  <span className="text-base font-bold font-mono text-white">{detections.length}</span>
                </div>
                <div>
                  <span className="text-[10px] text-stone-500 block">{isRTL ? 'التلف الحرج:' : 'Severe / High:'}</span>
                  <span className="text-base font-bold font-mono text-red-400">{severeCount}</span>
                </div>
              </div>

              {/* Defect Cards List */}
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                {detections.length === 0 ? (
                  <div className="p-4 text-center text-stone-400 bg-stone-900/40 rounded-xl border border-stone-800">
                    <Info className="w-5 h-5 text-amber-400 mx-auto mb-2" />
                    <p className="font-semibold text-stone-200 mb-1">
                      {isRTL ? 'لم يتم رصد تلف بواسطة النموذج' : 'No defects detected by model'}
                    </p>
                    <p className="text-[10px] text-stone-400 leading-relaxed">
                      {isRTL
                        ? 'ملاحظة تراثية: عدم رصد تلف آلياً لا يُعد دليلاً قاطعاً على السلامة الإنشائية الشاملة للجدار.'
                        : 'Heritage note: Absence of automated detection does not confirm complete structural soundness.'}
                    </p>
                  </div>
                ) : (
                  detections.map((det, idx) => {
                    const dmgClass = getDamageClass(det.damage_class);
                    const detId = det.id ?? det.region_id ?? idx + 1;
                    const isSelected = selectedDetection && (
                      (selectedDetection.id !== undefined && selectedDetection.id === det.id) ||
                      (selectedDetection.region_id !== undefined && selectedDetection.region_id === det.region_id)
                    );
                    return (
                      <button
                        key={String(detId)}
                        onClick={() => onSelectDetection(det)}
                        className={`w-full text-right p-2 rounded-xl border flex items-center justify-between text-xs transition ${
                          isSelected
                            ? 'bg-amber-600/30 border-amber-500 text-white'
                            : 'bg-stone-900/60 border-stone-800 text-stone-300 hover:bg-stone-800/80'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0 shadow-sm"
                            style={{ backgroundColor: dmgClass.hex }}
                          />
                          <div className="truncate">
                            <p className="font-semibold truncate">
                              {isRTL ? dmgClass.nameAr : dmgClass.nameEn}
                            </p>
                            <p className="text-[10px] text-stone-400 font-mono">
                              {det.region_id || `DEF-#${detId}`}
                            </p>
                          </div>
                        </div>
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-stone-800 text-stone-300">
                          {Math.round((det.confidence || 0.85) * 100)}%
                        </span>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Selected Defect Detail Card with Segmentation Mask & Image Crop */}
              {selectedDetection && (
                <div className="p-3 bg-stone-900/80 rounded-xl border border-stone-700/80 space-y-2 text-[11px]">
                  <div className="flex items-center justify-between border-b border-stone-800 pb-1.5">
                    <span className="font-bold flex items-center gap-2" style={{ color: getDamageClass(selectedDetection.damage_class).hex }}>
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: getDamageClass(selectedDetection.damage_class).hex }} />
                      <span>{isRTL ? getDamageClass(selectedDetection.damage_class).nameAr : getDamageClass(selectedDetection.damage_class).nameEn}</span>
                    </span>
                    <button
                      onClick={() => onSelectDetection(null)}
                      className="text-stone-400 hover:text-white"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-stone-300">
                    <div>
                      <span className="text-stone-500 block">{isRTL ? 'الخطورة:' : 'Severity:'}</span>
                      <span
                        className="font-bold"
                        style={{ color: getSeverityColor(selectedDetection.preliminary_severity).hex }}
                      >
                        {selectedDetection.preliminary_severity || (isRTL ? 'متوسط' : 'Moderate')}
                      </span>
                    </div>
                    <div>
                      <span className="text-stone-500 block">{isRTL ? 'نسبة الثقة:' : 'Confidence:'}</span>
                      <span className="font-mono text-amber-400">
                        {Math.round((selectedDetection.confidence || 0.85) * 100)}%
                      </span>
                    </div>
                    <div>
                      <span className="text-stone-500 block">{isRTL ? 'المساحة المتأثرة:' : 'Area:'}</span>
                      <span className="font-mono">{selectedDetection.affected_area_percentage || 12}%</span>
                    </div>
                    <div>
                      <span className="text-stone-500 block">{isRTL ? 'الوكيل الراصد:' : 'Agent:'}</span>
                      <span className="font-mono text-stone-300">BASEERAH-YOLO</span>
                    </div>
                  </div>

                  {/* Scientific Disclaimer note */}
                  <div className="bg-stone-950/60 p-2 rounded-lg border border-stone-800 text-[10px] text-stone-400">
                    <span className="text-amber-400 font-semibold block mb-0.5">
                      {isRTL ? 'المعايرة الهندسية (Spatial Projection):' : 'Spatial Projection:'}
                    </span>
                    {isRTL
                      ? 'تم إسقاط قناع التلف بصرياً على السطح ثلاثي الأبعاد باللون المعتمد للفئة طبقاً لتصنيف CVAT.'
                      : 'Damage mask geometrically correlated from 2D coordinates onto the corresponding 3D wall face.'}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ──────────────────────────────────────────────────────────── */}
      {/* BOTTOM BAR: 4 VISUALIZATION MODES + CAMERA PRESETS          */}
      {/* ──────────────────────────────────────────────────────────── */}
      <footer className="pointer-events-auto flex flex-col gap-2.5 max-w-4xl mx-auto w-full">
        {/* Restoration Simulation Slider (Only in Restoration mode) */}
        {mode === 'restoration' && (
          <div className="bg-stone-950/90 backdrop-blur-xl border border-stone-800 px-4 py-2 rounded-2xl flex items-center justify-between gap-4 text-xs shadow-xl">
            <div className="flex items-center gap-2 text-stone-300">
              <Wrench className="w-4 h-4 text-amber-400" />
              <span>{isRTL ? 'مقارنة محاكاة الترميم التراثي (Before / After):' : 'Restoration Simulation Slider:'}</span>
            </div>
            <div className="flex-1 flex items-center gap-3 max-w-xs">
              <span className="text-[10px] text-stone-400">{isRTL ? 'الأصلي' : 'Existing'}</span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={restorationProgress}
                onChange={(e) => onSetRestorationProgress(parseFloat(e.target.value))}
                className="flex-1 accent-amber-500 cursor-pointer h-1.5 bg-stone-700 rounded-lg"
              />
              <span className="text-[10px] text-amber-400 font-bold">{isRTL ? 'المرمم' : 'Restored'}</span>
            </div>
            <span className="text-[10px] text-stone-500 italic hidden md:inline">
              {isRTL ? 'محاكاة هندسية تقديرية وفق ميثاق البندقية' : 'Conceptual simulation based on Venice Charter'}
            </span>
          </div>
        )}

        {/* 4 Interactive Visualization Modes Switcher */}
        <div className="bg-stone-950/85 backdrop-blur-xl border border-stone-800/80 p-1.5 rounded-2xl shadow-2xl flex flex-wrap items-center justify-between gap-2">
          {/* Modes Tabs */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Mode 1: Heritage View */}
            <button
              onClick={() => onSetMode('heritage')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                mode === 'heritage'
                  ? 'bg-amber-600 text-stone-950 shadow-lg'
                  : 'text-stone-300 hover:bg-stone-900 hover:text-white'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              <span>{isRTL ? 'المظهر التراثي الأصيل' : 'Heritage View'}</span>
            </button>

            {/* Mode 2: AI Damage View */}
            <button
              onClick={() => onSetMode('damage')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                mode === 'damage'
                  ? 'bg-red-600 text-white shadow-lg'
                  : 'text-stone-300 hover:bg-stone-900 hover:text-white'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>{isRTL ? 'طبقة أضرار الذكاء الاصطناعي' : 'AI Damage View'}</span>
            </button>

            {/* Mode 3: Engineering Heatmap */}
            <button
              onClick={() => onSetMode('heatmap')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                mode === 'heatmap'
                  ? 'bg-orange-600 text-white shadow-lg'
                  : 'text-stone-300 hover:bg-stone-900 hover:text-white'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>{isRTL ? 'الخريطة الحرارية الهندسية' : 'Engineering Heatmap'}</span>
            </button>

            {/* Mode 4: Restoration Simulation */}
            <button
              onClick={() => onSetMode('restoration')}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                mode === 'restoration'
                  ? 'bg-emerald-600 text-white shadow-lg'
                  : 'text-stone-300 hover:bg-stone-900 hover:text-white'
              }`}
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>{isRTL ? 'محاكاة الترميم التراثي' : 'Restoration Simulation'}</span>
            </button>
          </div>

          {/* Camera Angles Presets */}
          <div className="flex items-center gap-1 bg-stone-900/90 border border-stone-800 p-1 rounded-xl">
            {Object.entries(CAMERA_PRESETS).map(([key, preset]) => (
              <button
                key={key}
                onClick={() => onSelectCameraPreset(key)}
                className="px-2 py-1 rounded-lg text-[11px] font-medium text-stone-400 hover:text-white hover:bg-stone-800 transition"
              >
                {isRTL ? preset.labelAr : preset.labelEn}
              </button>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
};
