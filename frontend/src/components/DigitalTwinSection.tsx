'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  Box,
  Layers,
  Image as ImageIcon,
  Columns,
  Info,
  Calendar,
  Hash,
  UserCheck,
  ShieldAlert,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  X,
  FileCheck,
  CheckCircle2,
  Clock,
  FlaskConical
} from 'lucide-react';
import { Inspection, DamageDetection } from '../types';
import { Unified2DDamageMap, getSeverityColor } from './Unified2DDamageMap';
import { SyntheticBenchmarkSandbox } from './SyntheticBenchmarkSandbox';

// Dynamic import of Three.js component with SSR disabled for optimal bundle & loading speed
const HeritageDigitalTwin3D = dynamic(
  () => import('./HeritageDigitalTwin3D').then((mod) => mod.HeritageDigitalTwin3D),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-[480px] bg-stone-950 flex flex-col items-center justify-center text-stone-400 gap-3 border border-stone-800 rounded-xl">
        <div className="w-8 h-8 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
        <span className="text-xs">جاري تهيئة محرك العرض ثلاثي الأبعاد (Three.js WebGL)...</span>
      </div>
    )
  }
);

export interface DigitalTwinSectionProps {
  inspection: Inspection;
  imageSrc: string;
  maskSrc?: string;
  isRTL?: boolean;
  onUpdateDetection?: (detection: DamageDetection) => void;
  className?: string;
}

export const DigitalTwinSection: React.FC<DigitalTwinSectionProps> = ({
  inspection,
  imageSrc,
  maskSrc,
  isRTL = true,
  onUpdateDetection,
  className = ''
}) => {
  // Active view modes: 'original' | 'map2d' | 'twin3d' | 'compare' | 'sandbox'
  const [viewMode, setViewMode] = useState<'original' | 'map2d' | 'twin3d' | 'compare' | 'sandbox'>('map2d');
  const [selectedDetection, setSelectedDetection] = useState<DamageDetection | null>(
    inspection.detections && inspection.detections.length > 0 ? inspection.detections[0] : null
  );

  const detections = inspection.detections || [];
  const isSoundWall = detections.length === 0;

  return (
    <div className={`bg-stone-900 border border-najdi-border/60 rounded-2xl shadow-2xl overflow-hidden ${className}`}>
      {/* Header Bar */}
      <div className="bg-stone-950 border-b border-stone-800 px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-600/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shadow-inner">
            <Box className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-white tracking-wide">
                {isRTL ? 'التوأم الرقمي وخريطة التلف' : 'Heritage Digital Twin & Damage Map'}
              </h2>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-stone-800 text-stone-300 border border-stone-700">
                v8.2-3D
              </span>
            </div>
            <p className="text-xs text-stone-400">
              {isRTL
                ? 'نظام التمثيل البصري الموحد لنتائج رصد ومعايرة الجدران الطينية في حي الطريف التاريخي'
                : 'Unified visual system correlating AI inspection findings with 2D/3D representations'}
            </p>
          </div>
        </div>

        {/* Inspection Metadata Badges */}
        <div className="flex items-center gap-2.5 flex-wrap text-xs">
          <div className="flex items-center gap-1.5 bg-stone-900 border border-stone-800 px-3 py-1.5 rounded-lg text-stone-300 font-mono">
            <Hash className="w-3.5 h-3.5 text-amber-400" />
            <span>{inspection.inspection_code || `INSP-#${inspection.id}`}</span>
          </div>

          <div className="flex items-center gap-1.5 bg-stone-900 border border-stone-800 px-3 py-1.5 rounded-lg text-stone-300">
            <Calendar className="w-3.5 h-3.5 text-amber-400" />
            <span>{new Date(inspection.created_at || Date.now()).toLocaleDateString(isRTL ? 'ar-SA' : 'en-US')}</span>
          </div>

          <div className="flex items-center gap-1.5 bg-stone-900 border border-stone-800 px-3 py-1.5 rounded-lg">
            <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
            <span className="text-stone-300">
              {inspection.reviewed_by ? (isRTL ? 'معتمد' : 'Audited') : (isRTL ? 'بانتظار المختص' : 'Pending Review')}
            </span>
          </div>

          <Link
            href={`/digital-twin?building=${inspection.building_id}&inspection=${inspection.id}`}
            className="flex items-center gap-1.5 bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-stone-950 font-bold px-3 py-1.5 rounded-lg text-xs shadow-md transition active:scale-95"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isRTL ? 'فتح هذا الفحص في التوأم الرقمي' : 'Open this inspection in the digital twin'}</span>
          </Link>
        </div>
      </div>

      {/* View Switcher Tabs (أزرار التبديل الأربعة + المختبر العلمي) */}
      <div className="bg-stone-950/60 border-b border-stone-800/80 px-5 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 p-1 bg-stone-900 border border-stone-800 rounded-xl">
          {/* 1. Original Image */}
          <button
            onClick={() => setViewMode('original')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
              viewMode === 'original'
                ? 'bg-amber-600 text-white shadow'
                : 'text-stone-400 hover:text-stone-200 hover:bg-stone-800'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>{isRTL ? 'الصورة الأصلية' : 'Original Photo'}</span>
          </button>

          {/* 2. Unified 2D Damage Map */}
          <button
            onClick={() => setViewMode('map2d')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
              viewMode === 'map2d'
                ? 'bg-amber-600 text-white shadow'
                : 'text-stone-400 hover:text-stone-200 hover:bg-stone-800'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{isRTL ? 'خريطة التلف 2D' : 'Damage Map 2D'}</span>
          </button>

          {/* 3. 3D Digital Twin */}
          <button
            onClick={() => setViewMode('twin3d')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
              viewMode === 'twin3d'
                ? 'bg-amber-600 text-white shadow'
                : 'text-stone-400 hover:text-stone-200 hover:bg-stone-800'
            }`}
          >
            <Box className="w-3.5 h-3.5" />
            <span>{isRTL ? 'النموذج ثلاثي الأبعاد 3D' : '3D Digital Twin'}</span>
          </button>

          {/* 4. Comparative View */}
          <button
            onClick={() => setViewMode('compare')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
              viewMode === 'compare'
                ? 'bg-amber-600 text-white shadow'
                : 'text-stone-400 hover:text-stone-200 hover:bg-stone-800'
            }`}
          >
            <Columns className="w-3.5 h-3.5" />
            <span>{isRTL ? 'العرض المقارن' : 'Comparative View'}</span>
          </button>
        </div>

        {/* 5. Scientific Benchmark Sandbox Tab */}
        <button
          onClick={() => setViewMode('sandbox')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold border transition ${
            viewMode === 'sandbox'
              ? 'bg-blue-600 text-white border-blue-500 shadow'
              : 'bg-stone-900 text-blue-400 border-blue-900/60 hover:bg-stone-800'
          }`}
        >
          <FlaskConical className="w-3.5 h-3.5" />
          <span>{isRTL ? 'المختبر التخليقي 3D' : 'Synthetic Sandbox'}</span>
        </button>
      </div>

      {/* Main View Area with Side Details Drawer */}
      <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left/Main Column: Visual Display (8 cols) */}
        <div className="lg:col-span-8 flex flex-col">
          {/* Mode 1: Original Image */}
          {viewMode === 'original' && (
            <div className="bg-stone-950 rounded-xl overflow-hidden border border-stone-800 p-2 flex items-center justify-center min-h-[460px]">
              <img
                src={imageSrc}
                alt="Original Heritage Wall"
                className="max-h-[520px] w-auto max-w-full object-contain rounded"
              />
            </div>
          )}

          {/* Mode 2: Unified 2D Damage Map */}
          {viewMode === 'map2d' && (
            <Unified2DDamageMap
              imageSrc={imageSrc}
              maskSrc={maskSrc}
              detections={detections}
              selectedRegionId={selectedDetection?.id || selectedDetection?.region_id}
              onSelectRegion={(det) => setSelectedDetection(det)}
              isSoundWall={isSoundWall}
              wallConditionStatus={isSoundWall ? 'sound' : 'damaged'}
              isRTL={isRTL}
            />
          )}

          {/* Mode 3: 3D Heritage Digital Twin */}
          {viewMode === 'twin3d' && (
            <HeritageDigitalTwin3D
              imageSrc={imageSrc}
              detections={detections}
              selectedRegionId={selectedDetection?.id || selectedDetection?.region_id}
              onSelectRegion={(det) => setSelectedDetection(det)}
              isGeometricallyCalibrated={Boolean(inspection.twin_metadata?.is_geometrically_calibrated)}
              calibrationNotes={inspection.twin_metadata?.geometric_notes}
              isRTL={isRTL}
            />
          )}

          {/* Mode 4: Comparative View (Side-by-Side: Original vs 2D Map) */}
          {viewMode === 'compare' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-stone-950 p-4 rounded-xl border border-stone-800">
              <div className="flex flex-col">
                <div className="text-xs font-bold text-stone-400 mb-2 flex items-center gap-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-stone-400" />
                  <span>{isRTL ? 'الصورة الأصلية للجدار' : 'Original Photo'}</span>
                </div>
                <div className="flex-1 bg-stone-900 rounded-lg overflow-hidden border border-stone-800 flex items-center justify-center min-h-[360px] p-2">
                  <img src={imageSrc} alt="Original" className="max-h-[340px] w-auto object-contain rounded" />
                </div>
              </div>

              <div className="flex flex-col">
                <div className="text-xs font-bold text-amber-400 mb-2 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-amber-400" />
                  <span>{isRTL ? 'خريطة التلف الموحدة' : 'Damage Overlay Map'}</span>
                </div>
                <div className="flex-1 bg-stone-900 rounded-lg overflow-hidden border border-stone-800 flex items-center justify-center min-h-[360px]">
                  <Unified2DDamageMap
                    imageSrc={imageSrc}
                    maskSrc={maskSrc}
                    detections={detections}
                    selectedRegionId={selectedDetection?.id || selectedDetection?.region_id}
                    onSelectRegion={(det) => setSelectedDetection(det)}
                    isSoundWall={isSoundWall}
                    wallConditionStatus={isSoundWall ? 'sound' : 'damaged'}
                    isRTL={isRTL}
                    showControls={false}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Mode 5: Scientific Benchmark Sandbox */}
          {viewMode === 'sandbox' && <SyntheticBenchmarkSandbox isRTL={isRTL} />}
        </div>

        {/* Right/Secondary Column: Selected Region Details & Defects List (4 cols) */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          {/* Active Defect Detail Card */}
          {selectedDetection ? (
            <div className="bg-stone-950 p-4 rounded-xl border border-stone-800 text-xs space-y-3">
              <div className="flex items-center justify-between border-b border-stone-800 pb-2">
                <div className="flex items-center gap-2">
                  <span
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: getSeverityColor(selectedDetection.preliminary_severity).hex }}
                  />
                  <span className="font-mono font-bold text-sm text-white">
                    {selectedDetection.region_id || `D-#${selectedDetection.id}`}
                  </span>
                </div>
                <span className="text-[11px] text-stone-400 bg-stone-900 px-2 py-0.5 rounded border border-stone-800">
                  {selectedDetection.source_agent || 'BASEERAH'}
                </span>
              </div>

              {/* Classification & Confidence */}
              <div className="space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-stone-400">{isRTL ? 'نوع التلف:' : 'Damage Type:'}</span>
                  <span className="font-semibold text-white">{selectedDetection.damage_class}</span>
                </div>

                <div className="flex justify-between">
                  <span className="text-stone-400">{isRTL ? 'مستوى الثقة:' : 'Confidence:'}</span>
                  <span className="font-mono font-bold text-amber-400">
                    {Math.round(selectedDetection.confidence * 100)}%
                  </span>
                </div>

                <div className="flex justify-between">
                  <span className="text-stone-400">{isRTL ? 'الشدة التقديرية:' : 'Preliminary Severity:'}</span>
                  <span
                    className="font-bold"
                    style={{ color: getSeverityColor(selectedDetection.preliminary_severity).hex }}
                  >
                    {selectedDetection.preliminary_severity}
                  </span>
                </div>

                <div className="flex justify-between">
                  <span className="text-stone-400">{isRTL ? 'نسبة كادر الصورة:' : 'Frame Area Ratio:'}</span>
                  <span className="text-stone-200 font-mono">
                    {selectedDetection.affected_area_percentage}%
                  </span>
                </div>

                {selectedDetection.estimated_crack_length_cm && (
                  <div className="flex justify-between">
                    <span className="text-stone-400">{isRTL ? 'البعد التقديري:' : 'Estimated Dimension:'}</span>
                    <span className="text-stone-200 font-mono">
                      ~{selectedDetection.estimated_crack_length_cm} cm
                    </span>
                  </div>
                )}
              </div>

              {/* Specialist Review Status */}
              <div className="bg-stone-900/80 p-2.5 rounded-lg border border-stone-800 space-y-1">
                <div className="text-[11px] font-bold text-stone-300 flex items-center justify-between">
                  <span>{isRTL ? 'حالة اعتماد المختص:' : 'Review Status:'}</span>
                  <span className="font-mono uppercase text-emerald-400">
                    {selectedDetection.review_status || 'Pending'}
                  </span>
                </div>
                {selectedDetection.specialist_notes && (
                  <p className="text-[11px] text-stone-400 italic">
                    "{selectedDetection.specialist_notes}"
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-stone-950 p-6 rounded-xl border border-stone-800 text-center text-xs text-stone-400">
              <Info className="w-6 h-6 text-stone-500 mx-auto mb-2" />
              <p>{isRTL ? 'اضغط على أي موضع تلف في الخريطة أو النموذج لعرض تفاصيله' : 'Click on any defect to inspect details'}</p>
            </div>
          )}

          {/* Detections List Overview */}
          <div className="bg-stone-950 p-4 rounded-xl border border-stone-800 flex-1 flex flex-col">
            <h4 className="font-bold text-xs text-stone-300 uppercase tracking-wider mb-2 flex items-center justify-between">
              <span>{isRTL ? 'سجل مواضع التلف المرصودة' : 'Detected Damage Ledger'}</span>
              <span className="font-mono text-amber-400">({detections.length})</span>
            </h4>

            {detections.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center p-4 text-center text-xs text-emerald-400">
                <CheckCircle2 className="w-8 h-8 mb-2" />
                <p className="font-semibold">{isRTL ? 'لا توجد تلفيات مرصودة' : 'No Damage Detected'}</p>
                <p className="text-[10px] text-stone-500 mt-1">
                  {isRTL ? 'تم تدقيق الجدار واجتاز معايير السلامة التراثية' : 'Wall inspected and verified sound'}
                </p>
              </div>
            ) : (
              <div className="space-y-1.5 overflow-y-auto max-h-[320px] pr-1">
                {detections.map((d, i) => {
                  const regId = d.region_id || `D-#${d.id || i + 1}`;
                  const isSelected = selectedDetection?.id === d.id || selectedDetection?.region_id === d.region_id;
                  const color = getSeverityColor(d.preliminary_severity);

                  return (
                    <div
                      key={d.id || i}
                      onClick={() => setSelectedDetection(d)}
                      className={`p-2 rounded-lg border text-xs cursor-pointer flex items-center justify-between transition ${
                        isSelected
                          ? 'bg-amber-950/60 border-amber-500/80 text-white shadow-sm'
                          : 'bg-stone-900/60 border-stone-800/80 text-stone-300 hover:bg-stone-900'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                          style={{ backgroundColor: color.hex }}
                        />
                        <span className="font-mono font-bold text-xs">{regId}</span>
                        <span className="truncate max-w-[120px] text-stone-300">{d.damage_class}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] text-stone-400">
                          {Math.round(d.confidence * 100)}%
                        </span>
                        <ChevronLeft className={`w-3.5 h-3.5 text-stone-500 ${isRTL ? '' : 'rotate-180'}`} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
