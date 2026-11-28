'use client';

import React, { useEffect, useState, useRef, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { api } from '../../lib/api';
import { Inspection, DamageDetection, ConservationRecommendation } from '../../types';
import { Badge } from '../../components/Badge';
import { DamageLegend } from '../../components/DamageLegend';
import { useLanguage } from '../../lib/LanguageContext';
import {
  ScanEye,
  ShieldCheck,
  AlertTriangle,
  FileText,
  CheckCircle2,
  Maximize2,
  Layers,
  ArrowRight,
  Info,
  Download,
  Clock,
  Filter,
  Eye,
  X,
  Wrench,
  Package,
  AlertOctagon,
  Sparkles
} from 'lucide-react';

const CHALLENGE_COLORS: Record<string, { hex: string; nameAr: string; border: string; bg: string }> = {
  'Cracks': { hex: '#E63946', nameAr: 'التشققات والشروخ', border: 'border-red-500', bg: 'bg-red-500/20' },
  'Surface Coating Deterioration': { hex: '#F97316', nameAr: 'تساقط الطلاء أو الطبقات السطحية', border: 'border-orange-500', bg: 'bg-orange-500/20' },
  'Visible Moisture Indicator': { hex: '#2563EB', nameAr: 'آثار الرطوبة على الجدران', border: 'border-blue-500', bg: 'bg-blue-500/20' },
  'Erosion': { hex: '#9333EA', nameAr: 'التآكل أو التفتت السطحي', border: 'border-purple-500', bg: 'bg-purple-500/20' },
  'Loss of Earthen Material': { hex: '#7C3AED', nameAr: 'تدهور وتجويف المادة الطينية', border: 'border-purple-600', bg: 'bg-purple-600/20' },
  'Sound Heritage Surface': { hex: '#10B981', nameAr: 'جدار تراثي سليم ومستقر', border: 'border-emerald-500', bg: 'bg-emerald-500/20' }
};

function AnalysisContent() {
  const searchParams = useSearchParams();
  const { language, isRTL } = useLanguage();

  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [selectedInspection, setSelectedInspection] = useState<Inspection | null>(null);
  const [activeView, setActiveView] = useState<'interactive' | 'mask' | 'original'>('interactive');
  const [loading, setLoading] = useState(true);

  // Layer filters
  const [showCracks, setShowCracks] = useState(true);
  const [showPlaster, setShowPlaster] = useState(true);
  const [showMoisture, setShowMoisture] = useState(true);
  const [showErosion, setShowErosion] = useState(true);
  const [zoneFilter, setZoneFilter] = useState<'all' | 'upper' | 'mid' | 'lower'>('all');

  // Selected detection for detailed inspection drawer
  const [selectedDetection, setSelectedDetection] = useState<DamageDetection | null>(null);

  // Image dimension state for responsive SVG overlay
  const imgRef = useRef<HTMLImageElement>(null);
  const [naturalDims, setNaturalDims] = useState<{ width: number; height: number }>({ width: 1000, height: 750 });

  useEffect(() => {
    async function loadInspections() {
      try {
        setLoading(true);
        let list = await api.getInspections();

        if (typeof window !== 'undefined') {
          try {
            const cached = localStorage.getItem('najdiyah_latest_inspection');
            if (cached) {
              const parsed = JSON.parse(cached);
              if (parsed && parsed.id && !list.some((item) => item.id === parsed.id)) {
                list = [parsed, ...list];
              }
            }
          } catch {}
        }

        setInspections(list);

        const idParam = searchParams.get('id');
        if (idParam) {
          const match = list.find((i) => i.id === parseInt(idParam));
          if (match) setSelectedInspection(match);
          else if (list.length > 0) setSelectedInspection(list[0]);
        } else if (list.length > 0) {
          setSelectedInspection(list[0]);
        }
      } catch (err) {
        console.error('Failed to load inspections:', err);
      } finally {
        setLoading(false);
      }
    }
    loadInspections();
  }, [searchParams]);

  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth, naturalHeight } = e.currentTarget;
    if (naturalWidth && naturalHeight) {
      setNaturalDims({ width: naturalWidth, height: naturalHeight });
    }
  };

  // Filter detections based on layer toggles and zone
  const visibleDetections = (selectedInspection?.detections || []).filter((d) => {
    if (d.damage_class === 'Cracks' && !showCracks) return false;
    if (d.damage_class === 'Surface Coating Deterioration' && !showPlaster) return false;
    if (d.damage_class === 'Visible Moisture Indicator' && !showMoisture) return false;
    if ((d.damage_class === 'Erosion' || d.damage_class === 'Loss of Earthen Material') && !showErosion) return false;

    if (zoneFilter !== 'all') {
      const zoneStr = (d.analytical_zone || '').toLowerCase();
      if (zoneFilter === 'upper' && !zoneStr.includes('علوي') && !zoneStr.includes('upper')) return false;
      if (zoneFilter === 'mid' && !zoneStr.includes('أوسط') && !zoneStr.includes('mid')) return false;
      if (zoneFilter === 'lower' && !zoneStr.includes('سفلي') && !zoneStr.includes('lower') && !zoneStr.includes('قواعد')) return false;
    }

    return true;
  });

  // Calculate count breakdown
  const countCracks = (selectedInspection?.detections || []).filter((d) => d.damage_class === 'Cracks').length;
  const countPlaster = (selectedInspection?.detections || []).filter((d) => d.damage_class === 'Surface Coating Deterioration').length;
  const countMoisture = (selectedInspection?.detections || []).filter((d) => d.damage_class === 'Visible Moisture Indicator').length;
  const countErosion = (selectedInspection?.detections || []).filter((d) => d.damage_class === 'Erosion' || d.damage_class === 'Loss of Earthen Material').length;

  // Find matching recommendation for selected detection
  const matchingRecommendation = selectedDetection && selectedInspection?.recommendations
    ? selectedInspection.recommendations.find((r) => r.damage_class === selectedDetection.damage_class)
    : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 rounded-xl border border-najdi-border shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <ScanEye className="w-5 h-5 text-najdi-green" />
            <h1 className="text-xl font-bold text-najdi-dark">
              {isRTL ? 'الخريطة البصرية الموحدة وتحليل التلف • بَصيرة | BASEERAH' : 'AI Damage Detection & Unified Damage Map • BASEERAH'}
            </h1>
          </div>
          <p className="text-xs text-najdi-muted mt-1">
            {isRTL
              ? 'تحديد مواقع التلف بدقة، الترقيم البصري، التقسيم إلى مناطق تحليلية (علوية، وسطى، سفلية)، وربط كل منطقة بالمعالجة والمواد المعتمدة'
              : 'Precise visual damage overlay, indexed regions (D-01..), analytical zoning (Upper/Mid/Lower), and cited conservation methods'}
          </p>
        </div>

        {selectedInspection && (
          <div className="flex items-center gap-2">
            <a
              href="#"
              onClick={(e) => { e.preventDefault(); api.downloadReport(selectedInspection.id).catch((err) => alert(err.message)); }}
              className="inline-flex items-center gap-1.5 bg-najdi-cream hover:bg-najdi-sand/30 text-najdi-dark border border-najdi-border text-xs font-semibold px-3 py-2 rounded-lg transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-najdi-brown" />
              <span>{isRTL ? 'تحميل التقرير الهيكلي (PDF)' : 'Download PDF Report'}</span>
            </a>

            <Link
              href={`/review?id=${selectedInspection.id}`}
              className="inline-flex items-center gap-1.5 bg-najdi-green hover:bg-najdi-dark text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors shadow-sm"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-najdi-gold" />
              <span>{isRTL ? 'استوديو مراجعة المختص' : 'Specialist Review'}</span>
            </Link>
          </div>
        )}
      </div>

      {/* Main Grid: Inspection Selector & Visual Inspection View */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Inspection Selector List */}
        <div className="lg:col-span-1 space-y-2.5">
          <h2 className="text-xs font-bold text-najdi-muted uppercase tracking-wider px-1">
            {isRTL ? `سجل الفحوصات الميدانية (${inspections.length})` : `Inspection History (${inspections.length})`}
          </h2>

          {loading ? (
            <div className="p-6 text-center text-xs text-najdi-muted">Loading inspections...</div>
          ) : (
            inspections.map((insp) => {
              const isSelected = selectedInspection?.id === insp.id;
              return (
                <div
                  key={insp.id}
                  onClick={() => {
                    setSelectedInspection(insp);
                    setSelectedDetection(null);
                  }}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer text-left ${
                    isSelected
                      ? 'bg-najdi-cream border-najdi-green ring-1 ring-najdi-green shadow-sm'
                      : 'bg-white border-najdi-border hover:bg-najdi-cream/30'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono font-bold text-najdi-dark">
                      {insp.inspection_code}
                    </span>
                    <Badge variant="status" value={insp.status} />
                  </div>

                  <p className="text-xs font-bold text-najdi-dark mt-1">
                    {isRTL ? (insp.building?.name_ar || insp.building?.name_en) : insp.building?.name_en || 'At-Turaif Wall'}
                  </p>
                  <span className="text-[10px] text-najdi-muted block mt-0.5">
                    {insp.created_at?.slice(0, 16)} • {insp.detections?.length || 0} {isRTL ? 'مناطق تلف مرصودة' : 'Detections'}
                  </span>
                </div>
              );
            })
          )}
        </div>

        {/* Visual Damage Analysis Workspace */}
        <div className="lg:col-span-3 space-y-6">
          {selectedInspection ? (
            <>
              {/* Summary Metrics Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="bg-white p-3.5 rounded-xl border border-najdi-border shadow-xs">
                  <span className="text-[10px] text-najdi-muted font-medium block">
                    {isRTL ? 'إجمالي المناطق المكتشفة' : 'Total Defect Areas'}
                  </span>
                  <span className="text-lg font-extrabold text-najdi-dark mt-0.5 block">
                    {selectedInspection.detections?.length || 0}
                  </span>
                </div>

                <div className="bg-red-50/60 p-3.5 rounded-xl border border-red-200 shadow-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-600" />
                    <span className="text-[10px] text-red-900 font-bold">
                      {isRTL ? 'التشققات (أحمر)' : 'Cracks'}
                    </span>
                  </div>
                  <span className="text-lg font-extrabold text-red-900 mt-0.5 block">
                    {countCracks}
                  </span>
                </div>

                <div className="bg-orange-50/60 p-3.5 rounded-xl border border-orange-200 shadow-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-orange-500" />
                    <span className="text-[10px] text-orange-900 font-bold">
                      {isRTL ? 'تساقط اللياسة (برتقالي)' : 'Plaster Flaking'}
                    </span>
                  </div>
                  <span className="text-lg font-extrabold text-orange-900 mt-0.5 block">
                    {countPlaster}
                  </span>
                </div>

                <div className="bg-blue-50/60 p-3.5 rounded-xl border border-blue-200 shadow-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
                    <span className="text-[10px] text-blue-900 font-bold">
                      {isRTL ? 'آثار الرطوبة (أزرق)' : 'Moisture'}
                    </span>
                  </div>
                  <span className="text-lg font-extrabold text-blue-900 mt-0.5 block">
                    {countMoisture}
                  </span>
                </div>

                <div className="bg-purple-50/60 p-3.5 rounded-xl border border-purple-200 shadow-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-purple-600" />
                    <span className="text-[10px] text-purple-900 font-bold">
                      {isRTL ? 'التآكل والتفتت (بنفسجي)' : 'Erosion/Loss'}
                    </span>
                  </div>
                  <span className="text-lg font-extrabold text-purple-900 mt-0.5 block">
                    {countErosion}
                  </span>
                </div>
              </div>

              {/* Layer Controls & View Switcher */}
              <div className="bg-white p-4 rounded-xl border border-najdi-border shadow-xs flex flex-wrap items-center justify-between gap-3 text-xs">
                {/* View Switcher */}
                <div className="flex items-center gap-1.5 bg-najdi-cream p-1 rounded-lg border border-najdi-border">
                  <button
                    onClick={() => setActiveView('interactive')}
                    className={`font-semibold px-3 py-1.5 rounded-md transition-all ${
                      activeView === 'interactive'
                        ? 'bg-najdi-green text-white shadow-xs'
                        : 'text-najdi-dark hover:bg-white'
                    }`}
                  >
                    {isRTL ? 'الخريطة البصرية التفاعلية' : 'Interactive Map Overlay'}
                  </button>
                  <button
                    onClick={() => setActiveView('mask')}
                    className={`font-semibold px-3 py-1.5 rounded-md transition-all ${
                      activeView === 'mask'
                        ? 'bg-najdi-green text-white shadow-xs'
                        : 'text-najdi-dark hover:bg-white'
                    }`}
                  >
                    {isRTL ? 'قناع التقسيم اللوني (CV Mask)' : 'Segmentation Mask'}
                  </button>
                  <button
                    onClick={() => setActiveView('original')}
                    className={`font-semibold px-3 py-1.5 rounded-md transition-all ${
                      activeView === 'original'
                        ? 'bg-najdi-green text-white shadow-xs'
                        : 'text-najdi-dark hover:bg-white'
                    }`}
                  >
                    {isRTL ? 'الصورة الأصلية المحمية' : 'Anonymized Original'}
                  </button>
                </div>

                {/* Layer Visibility Toggles */}
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-bold text-najdi-dark flex items-center gap-1">
                    <Filter className="w-3.5 h-3.5 text-najdi-brown" />
                    <span>{isRTL ? 'طبقات التلف:' : 'Layers:'}</span>
                  </span>

                  <label className="flex items-center gap-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={showCracks}
                      onChange={(e) => setShowCracks(e.target.checked)}
                      className="rounded text-red-600 focus:ring-red-500"
                    />
                    <span className="text-[11px] font-semibold text-red-700">{isRTL ? 'تشققات' : 'Cracks'}</span>
                  </label>

                  <label className="flex items-center gap-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={showPlaster}
                      onChange={(e) => setShowPlaster(e.target.checked)}
                      className="rounded text-orange-500 focus:ring-orange-500"
                    />
                    <span className="text-[11px] font-semibold text-orange-700">{isRTL ? 'تساقط طلاء' : 'Plaster'}</span>
                  </label>

                  <label className="flex items-center gap-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={showMoisture}
                      onChange={(e) => setShowMoisture(e.target.checked)}
                      className="rounded text-blue-600 focus:ring-blue-500"
                    />
                    <span className="text-[11px] font-semibold text-blue-700">{isRTL ? 'رطوبة' : 'Moisture'}</span>
                  </label>

                  <label className="flex items-center gap-1.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={showErosion}
                      onChange={(e) => setShowErosion(e.target.checked)}
                      className="rounded text-purple-600 focus:ring-purple-500"
                    />
                    <span className="text-[11px] font-semibold text-purple-700">{isRTL ? 'تآكل وتفتت' : 'Erosion'}</span>
                  </label>

                  {/* Zone Filter */}
                  <select
                    value={zoneFilter}
                    onChange={(e: any) => setZoneFilter(e.target.value)}
                    className="p-1 bg-najdi-cream border border-najdi-border rounded text-[11px] font-semibold focus:outline-none"
                  >
                    <option value="all">{isRTL ? 'كافة المناطق الهندسية' : 'All Elevation Zones'}</option>
                    <option value="upper">{isRTL ? 'الجزء العلوي (الشرفات)' : 'Upper Zone (Parapet)'}</option>
                    <option value="mid">{isRTL ? 'الجزء الأوسط (بدن الجدار)' : 'Middle Zone (Wall Body)'}</option>
                    <option value="lower">{isRTL ? 'الجزء السفلي (القواعد)' : 'Lower Zone (Base Foundation)'}</option>
                  </select>
                </div>
              </div>

              {/* Visual Map Canvas / Overlay Viewport */}
              <div className="bg-white rounded-xl border border-najdi-border overflow-hidden shadow-sm">
                <div className="relative bg-stone-950 flex items-center justify-center min-h-[440px] select-none">
                  {/* Base Photo */}
                  {selectedInspection.privacy_image_path ? (
                    <div className="relative inline-block max-w-full">
                      <img
                        ref={imgRef}
                        onLoad={handleImageLoad}
                        src={
                          activeView === 'mask' && selectedInspection.detections?.[0]?.mask_path
                            ? (selectedInspection.detections[0].mask_path.startsWith('data:') || selectedInspection.detections[0].mask_path.startsWith('http')
                                ? selectedInspection.detections[0].mask_path
                                : `/storage/${selectedInspection.detections[0].mask_path.split(/[/\\]/).pop()}`)
                            : (selectedInspection.privacy_image_path.startsWith('data:') || selectedInspection.privacy_image_path.startsWith('http')
                                ? selectedInspection.privacy_image_path
                                : `/storage/${selectedInspection.privacy_image_path.split(/[/\\]/).pop()}`)
                        }
                        alt="Heritage Wall Analysis"
                        className="max-h-[580px] w-auto object-contain block mx-auto"
                      />

                      {/* Interactive Bounding Boxes Overlay (only when activeView === 'interactive') */}
                      {activeView === 'interactive' && (
                        <svg
                          className="absolute inset-0 w-full h-full pointer-events-auto"
                          viewBox={`0 0 ${naturalDims.width} ${naturalDims.height}`}
                          preserveAspectRatio="xMidYMid meet"
                        >
                          {visibleDetections.map((det, idx) => {
                            let bbox = [0, 0, 100, 100];
                            try {
                              if (det.bbox) {
                                bbox = typeof det.bbox === 'string' ? JSON.parse(det.bbox) : det.bbox;
                              }
                            } catch {}

                            const [bx, by, bw, bh] = bbox;
                            const isSelected = selectedDetection?.id === det.id;
                            const colorSpec = CHALLENGE_COLORS[det.damage_class] || { hex: '#E63946', nameAr: det.damage_class };
                            const strokeColor = isSelected ? '#FACC15' : colorSpec.hex;
                            const regionLabel = det.region_id || `D-${idx + 1 < 10 ? '0' : ''}${idx + 1}`;

                            return (
                              <g
                                key={det.id}
                                className="cursor-pointer transition-all hover:opacity-100"
                                onClick={() => setSelectedDetection(det)}
                              >
                                {/* Translucent bounding area */}
                                <rect
                                  x={bx}
                                  y={by}
                                  width={bw}
                                  height={bh}
                                  fill={isSelected ? 'rgba(250, 204, 21, 0.35)' : `${colorSpec.hex}25`}
                                  stroke={strokeColor}
                                  strokeWidth={isSelected ? Math.max(4, naturalDims.width / 250) : Math.max(2.5, naturalDims.width / 350)}
                                  rx={4}
                                />

                                {/* Numbered Tag Badge */}
                                <g transform={`translate(${bx}, ${Math.max(20, by - 8)})`}>
                                  <rect
                                    x={0}
                                    y={-18}
                                    width={Math.max(60, bw * 0.4)}
                                    height={20}
                                    rx={4}
                                    fill={strokeColor}
                                  />
                                  <text
                                    x={6}
                                    y={-4}
                                    fill="#FFFFFF"
                                    fontSize={Math.max(12, naturalDims.width / 75)}
                                    fontWeight="bold"
                                    fontFamily="sans-serif"
                                  >
                                    {regionLabel}
                                  </text>
                                </g>
                              </g>
                            );
                          })}
                        </svg>
                      )}
                    </div>
                  ) : (
                    <div className="text-gray-400 text-xs py-20">No photograph available for this inspection.</div>
                  )}

                  {/* Privacy Badge Watermark */}
                  <div className="absolute top-4 left-4 bg-najdi-dark/85 backdrop-blur-sm text-white border border-white/20 text-[10px] font-medium px-3 py-1 rounded-full flex items-center gap-1.5 shadow">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    <span>
                      {(selectedInspection as any).privacy?.verification_passed
                        ? (isRTL
                          ? `سِتْر | تم فحص الصورة وطمس ${selectedInspection.faces_detected_count} منطقة`
                          : `SITR: checked, ${selectedInspection.faces_detected_count} regions anonymised`)
                        : (isRTL ? 'سِتْر | صورة أرشيفية منشورة لم تمر على وكيل الخصوصية' : 'SITR: published archive photo, not processed')}
                    </span>
                  </div>

                  {/* Click Instruction Banner */}
                  {activeView === 'interactive' && (
                    <div className="absolute bottom-3 right-4 bg-black/75 backdrop-blur-sm text-amber-200 text-[11px] px-3 py-1 rounded-lg border border-amber-400/30 flex items-center gap-1.5 pointer-events-none">
                      <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                      <span>{isRTL ? 'اضغط على أي منطقة تلف بالصورة لعرض تفاصيلها والمعالجة المقترحة' : 'Click any damage box on image to view recommended treatment'}</span>
                    </div>
                  )}
                </div>

                {/* Status Footer */}
                <div className="px-5 py-3 border-t border-najdi-border bg-najdi-cream/30 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-4">
                    <span>
                      <b className="text-najdi-dark">{isRTL ? 'مؤشر جودة الصورة (رَصْد):' : 'Quality Score:'}</b>{' '}
                      <span className="text-emerald-700 font-bold">{selectedInspection.quality_score ?? 90}/100</span>
                    </span>
                    <span>
                      <b className="text-najdi-dark">{isRTL ? 'التصنيف الهيكلي:' : 'Condition:'}</b>{' '}
                      <Badge variant="quality" value={selectedInspection.quality_classification || 'Acceptable'} />
                    </span>
                  </div>

                  <span className="text-najdi-muted text-[11px]">
                    {isRTL ? 'حالة دورة العمل:' : 'Workflow Status:'} <b>{selectedInspection.status}</b>
                  </span>
                </div>
              </div>

              {/* Selected Defect Treatment Card (Opens on clicking region) */}
              {selectedDetection && (
                <div className="bg-white rounded-xl border-2 border-najdi-green p-5 shadow-md space-y-4 animate-in fade-in slide-in-from-top-2">
                  <div className="flex items-start justify-between border-b border-najdi-border pb-3">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0 shadow-xs"
                        style={{ backgroundColor: CHALLENGE_COLORS[selectedDetection.damage_class]?.hex || '#E63946' }}
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-xs bg-najdi-dark text-white px-2 py-0.5 rounded">
                            {selectedDetection.region_id || `D-${selectedDetection.id}`}
                          </span>
                          <h3 className="text-base font-extrabold text-najdi-dark">
                            {CHALLENGE_COLORS[selectedDetection.damage_class]?.nameAr || selectedDetection.damage_class}
                          </h3>
                        </div>
                        <span className="text-xs text-najdi-brown font-semibold block mt-0.5">
                          {selectedDetection.analytical_zone || (isRTL ? 'المنطقة التحليلية: بدن الجدار الأوسط' : 'Analytical Zone: Mid Wall Body')}
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={() => setSelectedDetection(null)}
                      className="text-stone-400 hover:text-stone-700 p-1 rounded-lg"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Quantitative Metrics for this region */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-najdi-cream/40 p-3 rounded-lg text-xs">
                    <div>
                      <span className="text-[10px] text-najdi-muted block">{isRTL ? 'مستوى الثقة في الرصد' : 'Confidence'}</span>
                      <span className="font-bold text-najdi-dark">{Math.round(selectedDetection.confidence * 100)}%</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-najdi-muted block" title="نسبة بكسلات ثنائية الأبعاد ضمن إطار الصورة (2D Optical Frame Pixel Ratio) وليست مساحة مساحية بالمتر المربع">
                        {isRTL ? 'نسبة المساحة المتأثرة ضمن الصورة (%)' : 'Image Area Affected (%)'}
                      </span>
                      <span className="font-bold text-najdi-dark">{selectedDetection.affected_area_percentage}%</span>
                      <span className="text-[9px] text-stone-600 block">(2D Pixel Ratio)</span>
                    </div>
                    <div>
                      <span className="text-[10px] text-najdi-muted block">{isRTL ? 'الأبعاد التقديرية' : 'Metric'}</span>
                      <span className="font-bold text-najdi-dark">
                        {selectedDetection.estimated_crack_length_cm ? `≈ ${selectedDetection.estimated_crack_length_cm} سم` : (selectedDetection as any).crack_extent_pct != null ? `${(selectedDetection as any).crack_extent_pct}% من قطر الصورة (دون مرجع قياس)` : (isRTL ? 'مساحة سطحية' : 'Surface Area')}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-najdi-muted block">{isRTL ? 'أولوية الفحص الأولي' : 'Severity'}</span>
                      <Badge variant="severity" value={selectedDetection.preliminary_severity} />
                    </div>
                  </div>

                  {/* Treatment Protocol from Knowledge Base */}
                  {matchingRecommendation ? (
                    <div className="space-y-4 pt-1 text-xs">
                      {/* Step by Step Treatment */}
                      <div className="p-4 rounded-xl bg-emerald-50/60 border border-emerald-200">
                        <h4 className="font-bold text-emerald-900 flex items-center gap-1.5 text-xs mb-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                          <span>{isRTL ? 'المعالجة المقترحة وخطوات التنفيذ بالترتيب:' : 'Recommended Treatment & Ordered Steps:'}</span>
                        </h4>
                        <p className="text-stone-800 leading-relaxed whitespace-pre-line font-medium">
                          {matchingRecommendation.recommended_approach}
                        </p>
                      </div>

                      {/* Materials & Tools Grid */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Materials */}
                        <div className="p-3.5 rounded-xl bg-white border border-najdi-border space-y-2">
                          <h5 className="font-bold text-najdi-dark flex items-center gap-1.5 text-xs">
                            <Package className="w-4 h-4 text-amber-700" />
                            <span>{isRTL ? 'المواد المطلوبة وسبب اختيارها (متوافقة تراثياً):' : 'Required Earthen Materials:'}</span>
                          </h5>
                          <ul className="list-disc list-inside space-y-1 text-stone-700 text-[11.5px] leading-relaxed">
                            {(typeof matchingRecommendation.materials_required === 'string' && matchingRecommendation.materials_required.startsWith('[')
                              ? JSON.parse(matchingRecommendation.materials_required)
                              : [matchingRecommendation.materials_required]
                            ).map((m: string, i: number) => (
                              <li key={i}><span className="font-semibold text-najdi-dark">{m}</span></li>
                            ))}
                          </ul>
                        </div>

                        {/* Tools */}
                        <div className="p-3.5 rounded-xl bg-white border border-najdi-border space-y-2">
                          <h5 className="font-bold text-najdi-dark flex items-center gap-1.5 text-xs">
                            <Wrench className="w-4 h-4 text-najdi-brown" />
                            <span>{isRTL ? 'الأدوات المطلوبة والمرحلة:' : 'Required Tools:'}</span>
                          </h5>
                          <ul className="list-disc list-inside space-y-1 text-stone-700 text-[11.5px] leading-relaxed">
                            {(typeof matchingRecommendation.tools_required === 'string' && matchingRecommendation.tools_required.startsWith('[')
                              ? JSON.parse(matchingRecommendation.tools_required)
                              : [matchingRecommendation.tools_required]
                            ).map((t: string, i: number) => (
                              <li key={i}><span className="font-semibold text-najdi-dark">{t}</span></li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      {/* Strict Warnings & Specialist Intervention Condition */}
                      <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-rose-900 space-y-1.5">
                        <div className="flex items-center gap-1.5 font-bold text-xs">
                          <AlertOctagon className="w-4 h-4 text-rose-700 shrink-0" />
                          <span>{isRTL ? 'التحذيرات والاحتياطات الإلزامية (حظر الأسمنت):' : 'Mandatory Precautions:'}</span>
                        </div>
                        <p className="text-[11.5px] leading-relaxed text-rose-950 font-medium">
                          {matchingRecommendation.precautions}
                        </p>
                        {matchingRecommendation.specialist_intervention_condition && (
                          <p className="text-[11px] text-rose-800 font-semibold border-t border-rose-200/60 pt-1.5 mt-1">
                            {isRTL ? 'الحالات التي تستدعي تدخل مهندس ترميم مختص قبل التنفيذ:' : 'Mandatory Specialist Intervention:'} {matchingRecommendation.specialist_intervention_condition}
                          </p>
                        )}
                      </div>

                      <div className="text-[10.5px] text-najdi-muted flex items-center justify-between pt-1">
                        <span>
                          {isRTL ? 'المرجع التوثيقي المعتمد:' : 'Reference:'} <b>{matchingRecommendation.reference_source}</b> ({matchingRecommendation.reference_section})
                        </span>
                        <span>
                          {matchingRecommendation.approved_by_specialist ? (
                            <span className="text-emerald-700 font-bold">✓ {isRTL ? 'معتمد من المختص' : 'Approved'}</span>
                          ) : (
                            <span className="text-amber-700 font-semibold">{isRTL ? 'بانتظار اعتماد المختص' : 'Pending Review'}</span>
                          )}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 bg-amber-50 rounded-lg border border-amber-200 text-amber-900 text-xs">
                      {isRTL
                        ? 'حالة تلف غير موثقة بالكامل في قاعدة البيانات؛ تتطلب تدخلاً ومعاينة مباشرة من أخصائي الحفظ والترميم قبل إصدار توصية.'
                        : 'Unverified defect pattern; requires direct specialist inspection before issuing treatment instructions.'}
                    </div>
                  )}
                </div>
              )}

              {/* Quantitative Inventory Table */}
              <div className="bg-white rounded-xl border border-najdi-border p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-najdi-dark uppercase tracking-wider flex items-center gap-2">
                    <span>{isRTL ? 'جدول حصر مناطق التلف المكتشفة' : 'Quantitative Damage Inventory'}</span>
                    <span className="text-xs font-normal text-najdi-muted">
                      ({visibleDetections.length} {isRTL ? 'منطقة معروضة' : 'shown'})
                    </span>
                  </h3>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-najdi-cream text-najdi-muted uppercase tracking-wider border-b border-najdi-border">
                      <tr>
                        <th className="py-2.5 px-3">#</th>
                        <th className="py-2.5 px-3">{isRTL ? 'نوع التلف ومسار الرصد' : 'Damage & Modality'}</th>
                        <th className="py-2.5 px-3">{isRTL ? 'المنطقة التحليلية' : 'Analytical Zone'}</th>
                        <th className="py-2.5 px-3">{isRTL ? 'مستوى الثقة' : 'Confidence'}</th>
                        <th className="py-2.5 px-3" title="نسبة بكسلات ثنائية الأبعاد ضمن كادر الصورة (2D Pixel Ratio) وليست مساحة مساحية بالمتر المربع">
                          {isRTL ? 'نسبة المساحة المتأثرة ضمن الصورة (%)' : 'Image Area Affected (%)'}
                        </th>
                        <th className="py-2.5 px-3">{isRTL ? 'أولوية الفحص' : 'Preliminary Severity'}</th>
                        <th className="py-2.5 px-3">{isRTL ? 'الإجراء' : 'Action'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-najdi-border/60">
                      {visibleDetections.map((d, idx) => {
                        const isSelected = selectedDetection?.id === d.id;
                        const regionId = d.region_id || `D-${idx + 1 < 10 ? '0' : ''}${idx + 1}`;
                        const isSupervised = d.is_supervised_ai !== false && (d.damage_class === 'Cracks' || d.damage_class === 'stone_foundation');
                        return (
                          <tr
                            key={d.id}
                            onClick={() => setSelectedDetection(d)}
                            className={`cursor-pointer transition-colors ${
                              isSelected ? 'bg-amber-50/80 font-bold' : 'hover:bg-najdi-cream/30'
                            }`}
                          >
                            <td className="py-3 px-3 font-mono text-najdi-dark">{regionId}</td>
                            <td className="py-3 px-3">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <Badge variant="category" value={d.damage_class} />
                                {isSupervised ? (
                                  <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded font-medium border border-emerald-300">
                                    {isRTL ? 'ذكاء اصطناعي مدرب' : 'Supervised AI'}
                                  </span>
                                ) : (
                                  <span className="text-[10px] bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-medium border border-amber-300">
                                    {isRTL ? 'مرشح بصري خوارزمي' : 'Visual Candidate'}
                                  </span>
                                )}
                              </div>
                              <span className="block text-[11px] text-stone-600 mt-0.5">
                                {CHALLENGE_COLORS[d.damage_class]?.nameAr || d.damage_class}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-najdi-brown text-[11px]">
                              {d.analytical_zone || (isRTL ? 'بدن الجدار الأوسط' : 'Mid Wall Body')}
                            </td>
                            <td className="py-3 px-3 font-semibold text-gray-700">
                              {Math.round(d.confidence * 100)}%
                            </td>
                            <td className="py-3 px-3 text-najdi-dark font-medium">
                              <div>{d.affected_area_percentage}%</div>
                              <div className="text-[9px] text-stone-600 font-normal">{isRTL ? '(نسبة كادر الصورة)' : '(2D Frame Ratio)'}</div>
                            </td>
                            <td className="py-3 px-3">
                              <Badge variant="severity" value={d.preliminary_severity} />
                            </td>
                            <td className="py-3 px-3">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedDetection(d);
                                }}
                                className="px-2.5 py-1 rounded bg-najdi-cream hover:bg-najdi-sand/40 text-najdi-dark text-[11px] font-semibold border border-najdi-border"
                              >
                                {isRTL ? 'عرض المعالجة' : 'View Treatment'}
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          ) : (
            <div className="bg-white rounded-xl border border-najdi-border p-12 text-center text-xs text-najdi-muted">
              Select an inspection to view multi-agent analysis and unified damage maps.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AnalysisPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-najdi-muted">Loading AI Analysis...</div>}>
      <AnalysisContent />
    </Suspense>
  );
}
