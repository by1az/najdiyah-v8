'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2,
  Layers,
  Eye,
  EyeOff,
  Filter,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  ShieldCheck,
  MousePointer
} from 'lucide-react';
import { DamageDetection } from '../types';

export interface Unified2DDamageMapProps {
  imageSrc: string;
  maskSrc?: string;
  detections: DamageDetection[];
  selectedRegionId?: string | number | null;
  onSelectRegion?: (detection: DamageDetection | null) => void;
  isSoundWall?: boolean;
  wallConditionStatus?: 'sound' | 'damaged' | 'inconclusive' | 'uninspected';
  qualityNotes?: string;
  isRTL?: boolean;
  className?: string;
  showControls?: boolean;
}

// Unified Color Palette (المفتاح اللوني الموحد)
export const UNIFIED_COLORS = {
  critical: {
    hex: '#DC2626',
    bg: 'rgba(220, 38, 38, 0.25)',
    border: '#DC2626',
    nameAr: 'تلف حرج / شديد',
    nameEn: 'Critical / Severe'
  },
  high: {
    hex: '#EF4444',
    bg: 'rgba(239, 68, 68, 0.25)',
    border: '#EF4444',
    nameAr: 'تلف مرتفع',
    nameEn: 'High Severity'
  },
  moderate: {
    hex: '#EA580C',
    bg: 'rgba(234, 88, 12, 0.25)',
    border: '#EA580C',
    nameAr: 'تلف متوسط',
    nameEn: 'Moderate'
  },
  low: {
    hex: '#CA8A04',
    bg: 'rgba(202, 138, 4, 0.25)',
    border: '#CA8A04',
    nameAr: 'تلف بسيط',
    nameEn: 'Low / Minor'
  },
  sound: {
    hex: '#16A34A',
    bg: 'rgba(22, 163, 74, 0.2)',
    border: '#16A34A',
    nameAr: 'مفحوص وسليم (لا يوجد تلف مرصود)',
    nameEn: 'Sound / No Damage Detected'
  },
  insufficient: {
    hex: '#6B7280',
    bg: 'rgba(107, 114, 128, 0.25)',
    border: '#6B7280',
    nameAr: 'غير مفحوص / بيانات غير كافية',
    nameEn: 'Uninspected / Inconclusive'
  }
};

export function getSeverityColor(severity: string | undefined): { hex: string; bg: string; border: string; nameAr: string; nameEn: string } {
  if (!severity) return UNIFIED_COLORS.moderate;
  const s = severity.toLowerCase();
  if (s.includes('critical') || s.includes('urgent') || s.includes('حرج')) return UNIFIED_COLORS.critical;
  if (s.includes('high') || s.includes('مرتفع')) return UNIFIED_COLORS.high;
  if (s.includes('moderate') || s.includes('متوسط')) return UNIFIED_COLORS.moderate;
  if (s.includes('low') || s.includes('بسيط') || s.includes('منخفض')) return UNIFIED_COLORS.low;
  return UNIFIED_COLORS.moderate;
}

export const Unified2DDamageMap: React.FC<Unified2DDamageMapProps> = ({
  imageSrc,
  maskSrc,
  detections = [],
  selectedRegionId,
  onSelectRegion,
  isSoundWall = false,
  wallConditionStatus = 'damaged',
  qualityNotes,
  isRTL = true,
  className = '',
  showControls = true
}) => {
  // Zoom & Pan state
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Layer toggles
  const [showOverlay, setShowOverlay] = useState<boolean>(true);
  const [showMaskLayer, setShowMaskLayer] = useState<boolean>(true);
  const [showBoxes, setShowBoxes] = useState<boolean>(true);
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [selectedSeverityFilter, setSelectedSeverityFilter] = useState<string>('all');
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>('all');

  // Natural dimensions
  const [imageSize, setImageSize] = useState<{ width: number; height: number }>({ width: 0, height: 0 });
  const containerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  const handleImageLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    setImageSize({ width: img.naturalWidth, height: img.naturalHeight });
  };

  // Zoom controls
  const handleZoomIn = () => setZoom((z) => Math.min(z + 0.25, 4));
  const handleZoomOut = () => setZoom((z) => Math.max(z - 0.25, 0.75));
  const handleResetZoom = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  // Pan interaction
  const handleMouseDown = (e: React.MouseEvent) => {
    if (zoom <= 1) return;
    setIsPanning(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isPanning) return;
    setPan({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y
    });
  };

  const handleMouseUp = () => setIsPanning(false);

  // Parse detection bbox helper
  const parsedDetections = useMemo(() => {
    return detections.map((d, index) => {
      let x = 0, y = 0, w = 0, h = 0;
      const rawBbox = d.bbox as unknown;
      if (typeof rawBbox === 'string') {
        try {
          const parsed = JSON.parse(rawBbox);
          if (Array.isArray(parsed) && parsed.length >= 4) {
            [x, y, w, h] = parsed;
          }
        } catch {
          // fallback bbox calculation if string is malformed
        }
      } else if (Array.isArray(rawBbox) && rawBbox.length >= 4) {
        [x, y, w, h] = rawBbox as number[];
      }

      const regionKey = d.region_id || `D-${String(index + 1).padStart(2, '0')}`;
      const colorInfo = getSeverityColor(d.preliminary_severity);

      return {
        ...d,
        parsedBbox: [x, y, w, h] as [number, number, number, number],
        calculatedRegionId: regionKey,
        colorInfo
      };
    });
  }, [detections]);

  // Filtered detections
  const visibleDetections = useMemo(() => {
    return parsedDetections.filter((d) => {
      if (selectedSeverityFilter !== 'all' && d.preliminary_severity !== selectedSeverityFilter) {
        return false;
      }
      if (selectedClassFilter !== 'all' && d.damage_class !== selectedClassFilter) {
        return false;
      }
      return true;
    });
  }, [parsedDetections, selectedSeverityFilter, selectedClassFilter]);

  // Available damage classes for filter
  const damageClasses = useMemo(() => {
    return Array.from(new Set(parsedDetections.map((d) => d.damage_class)));
  }, [parsedDetections]);

  return (
    <div className={`flex flex-col bg-stone-900 rounded-xl overflow-hidden border border-najdi-border/40 shadow-lg text-slate-100 ${className}`}>
      {/* Top Action Bar / Controls */}
      {showControls && (
        <div className="bg-stone-950/90 border-b border-stone-800 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          {/* Status Badge */}
          <div className="flex items-center gap-2">
            {isSoundWall || wallConditionStatus === 'sound' ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-950 border border-emerald-600/60 text-emerald-300 font-medium">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>{isRTL ? 'جدار مفحوص وسليم (0 تلفيات)' : 'Sound Wall (0 Defects)'}</span>
              </span>
            ) : wallConditionStatus === 'inconclusive' ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-stone-800 border border-stone-600 text-stone-300 font-medium">
                <HelpCircle className="w-3.5 h-3.5 text-stone-400" />
                <span>{isRTL ? 'فحص غير حاسم / جودة غير كافية' : 'Inconclusive Inspection'}</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-950 border border-amber-600/60 text-amber-300 font-medium">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                <span>
                  {isRTL
                    ? `مواقع التلف المرصودة: ${visibleDetections.length}`
                    : `Active Damage Regions: ${visibleDetections.length}`}
                </span>
              </span>
            )}

            {imageSize.width > 0 && (
              <span className="text-stone-400 font-mono text-[11px] hidden sm:inline">
                {imageSize.width} × {imageSize.height} px
              </span>
            )}
          </div>

          {/* Layer and View Toggles */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Show/Hide Overlays */}
            <button
              onClick={() => setShowOverlay(!showOverlay)}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded transition border ${
                showOverlay
                  ? 'bg-amber-600 text-white border-amber-500'
                  : 'bg-stone-800 text-stone-300 border-stone-700 hover:bg-stone-700'
              }`}
              title={isRTL ? 'إظهار/إخفاء طبقة التلف' : 'Toggle Damage Overlay'}
            >
              {showOverlay ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              <span>{isRTL ? 'طبقة التلف' : 'Damage Layer'}</span>
            </button>

            {/* Labels toggle */}
            {showOverlay && (
              <button
                onClick={() => setShowLabels(!showLabels)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded border text-[11px] ${
                  showLabels
                    ? 'bg-stone-800 text-amber-400 border-amber-500/40'
                    : 'bg-stone-900 text-stone-400 border-stone-800'
                }`}
              >
                <span>{isRTL ? 'المسميات' : 'Labels'}</span>
              </button>
            )}

            {/* Severity Filter */}
            <select
              value={selectedSeverityFilter}
              onChange={(e) => setSelectedSeverityFilter(e.target.value)}
              className="bg-stone-800 text-stone-200 border border-stone-700 rounded px-2 py-1 text-xs focus:ring-1 focus:ring-amber-500"
            >
              <option value="all">{isRTL ? 'كافة الشدات' : 'All Severities'}</option>
              <option value="Critical / Urgent Review Required">{isRTL ? 'حرج / تدخل عاجل' : 'Critical / Urgent'}</option>
              <option value="High">{isRTL ? 'مرتفع' : 'High'}</option>
              <option value="Moderate">{isRTL ? 'متوسط' : 'Moderate'}</option>
              <option value="Low">{isRTL ? 'بسيط' : 'Low'}</option>
            </select>

            {/* Zoom Buttons */}
            <div className="flex items-center bg-stone-800 border border-stone-700 rounded overflow-hidden">
              <button
                onClick={handleZoomIn}
                className="p-1.5 hover:bg-stone-700 text-stone-300"
                title={isRTL ? 'تكبير' : 'Zoom In'}
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <span className="px-1.5 font-mono text-[10px] text-stone-400 min-w-[32px] text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                onClick={handleZoomOut}
                className="p-1.5 hover:bg-stone-700 text-stone-300"
                title={isRTL ? 'تصغير' : 'Zoom Out'}
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={handleResetZoom}
                className="p-1.5 hover:bg-stone-700 text-stone-300 border-l border-stone-700"
                title={isRTL ? 'إعادة التعيين' : 'Reset View'}
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Interactive Map Canvas / Container */}
      <div
        ref={containerRef}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        className="relative w-full overflow-hidden bg-stone-950 flex items-center justify-center select-none min-h-[420px] max-h-[640px]"
        style={{ cursor: zoom > 1 ? (isPanning ? 'grabbing' : 'grab') : 'default' }}
      >
        <div
          className="relative inline-block transition-transform duration-75 origin-center"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`
          }}
        >
          {/* Base Image */}
          <img
            ref={imgRef}
            src={imageSrc}
            alt="Original Mudbrick Wall Inspection"
            onLoad={handleImageLoad}
            className="block max-h-[580px] w-auto max-w-full object-contain pointer-events-none rounded"
          />

          {/* Optional Segmentation Composite Mask Layer */}
          {maskSrc && showMaskLayer && showOverlay && (
            <img
              src={maskSrc}
              alt="Damage Segmentation Mask"
              className="absolute inset-0 w-full h-full object-contain pointer-events-none mix-blend-screen opacity-70"
            />
          )}

          {/* Interactive SVG Overlay for Exact Coordinates and Boundaries */}
          {imageSize.width > 0 && showOverlay && (
            <svg
              viewBox={`0 0 ${imageSize.width} ${imageSize.height}`}
              className="absolute inset-0 w-full h-full pointer-events-auto"
            >
              {visibleDetections.map((det) => {
                const [x, y, w, h] = det.parsedBbox;
                const isSelected = selectedRegionId === det.id || selectedRegionId === det.calculatedRegionId;
                const strokeColor = det.colorInfo.border;
                const fillColor = isSelected ? 'rgba(255, 255, 255, 0.35)' : det.colorInfo.bg;
                const strokeWidth = isSelected ? Math.max(3, imageSize.width / 250) : Math.max(2, imageSize.width / 400);

                return (
                  <g
                    key={det.id || det.calculatedRegionId}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (onSelectRegion) onSelectRegion(det);
                    }}
                    className="cursor-pointer transition-opacity hover:opacity-90"
                  >
                    {/* If polygon coordinates are provided */}
                    {det.polygon_points && det.polygon_points.length > 2 ? (
                      <polygon
                        points={det.polygon_points.map(([px, py]) => `${px},${py}`).join(' ')}
                        fill={fillColor}
                        stroke={strokeColor}
                        strokeWidth={strokeWidth}
                        strokeDasharray={det.is_uncertain ? '6 4' : 'none'}
                        className="transition-all duration-150"
                      />
                    ) : (
                      /* Fallback to Bounding Box */
                      showBoxes && (
                        <rect
                          x={x}
                          y={y}
                          width={w}
                          height={h}
                          fill={fillColor}
                          stroke={strokeColor}
                          strokeWidth={strokeWidth}
                          strokeDasharray={det.is_uncertain ? '8 5' : 'none'}
                          rx={Math.max(2, imageSize.width / 600)}
                          className="transition-all duration-150"
                        />
                      )
                    )}

                    {/* Region Label Tag */}
                    {showLabels && w > 0 && h > 0 && (
                      <g transform={`translate(${x}, ${Math.max(16, y - 6)})`}>
                        <rect
                          x="0"
                          y="-16"
                          width={Math.max(60, det.calculatedRegionId.length * 10 + 20)}
                          height="18"
                          fill="#09090b"
                          stroke={strokeColor}
                          strokeWidth="1"
                          rx="3"
                          opacity="0.9"
                        />
                        <text
                          x="5"
                          y="-3"
                          fill="#FFFFFF"
                          fontSize={Math.max(10, Math.min(14, imageSize.width / 80))}
                          fontFamily="sans-serif"
                          fontWeight="bold"
                        >
                          {det.calculatedRegionId} ({Math.round(det.confidence * 100)}%)
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>
          )}
        </div>
      </div>

      {/* Unified Color Key & Legend Bar (مفتاح الألوان الموحد) */}
      <div className="bg-stone-950 border-t border-stone-800 px-4 py-3">
        <div className="text-[11px] font-bold text-stone-400 uppercase tracking-wider mb-2 flex items-center justify-between">
          <span>{isRTL ? 'المفتاح اللوني الموحد لتقييم السلامة الإنشائية' : 'Unified Heritage Color Key'}</span>
          <span className="text-stone-400 normal-case font-normal">
            {isRTL
              ? 'ملاحظة: غياب الرصد لا يعني بالضرورة سلامة الهيكل'
              : 'Absence of detection does not confirm structural soundess'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5 text-xs">
          {/* Red: Critical */}
          <div className="flex items-center gap-2 bg-stone-900/80 px-2.5 py-1.5 rounded border border-red-900/40">
            <span className="w-3.5 h-3.5 rounded-full bg-red-600 border border-red-400 shadow-sm flex-shrink-0" />
            <div className="flex flex-col leading-tight">
              <span className="font-semibold text-red-300">{isRTL ? 'أحمر: تلف حرج / شديد' : 'Red: Critical / Severe'}</span>
              <span className="text-[10px] text-stone-400">{isRTL ? 'تدخل عاجل مطلوب' : 'Urgent review'}</span>
            </div>
          </div>

          {/* Orange: Moderate */}
          <div className="flex items-center gap-2 bg-stone-900/80 px-2.5 py-1.5 rounded border border-orange-900/40">
            <span className="w-3.5 h-3.5 rounded-full bg-orange-500 border border-orange-300 shadow-sm flex-shrink-0" />
            <div className="flex flex-col leading-tight">
              <span className="font-semibold text-orange-300">{isRTL ? 'برتقالي: تلف متوسط' : 'Orange: Moderate'}</span>
              <span className="text-[10px] text-stone-400">{isRTL ? 'مراقبة ومداواة' : 'Monitoring required'}</span>
            </div>
          </div>

          {/* Yellow: Minor */}
          <div className="flex items-center gap-2 bg-stone-900/80 px-2.5 py-1.5 rounded border border-yellow-900/40">
            <span className="w-3.5 h-3.5 rounded-full bg-yellow-500 border border-yellow-300 shadow-sm flex-shrink-0" />
            <div className="flex flex-col leading-tight">
              <span className="font-semibold text-yellow-300">{isRTL ? 'أصفر: تلف بسيط' : 'Yellow: Minor'}</span>
              <span className="text-[10px] text-stone-400">{isRTL ? 'صيانة دورية' : 'Periodic maintenance'}</span>
            </div>
          </div>

          {/* Green: Inspected & Sound */}
          <div className="flex items-center gap-2 bg-stone-900/80 px-2.5 py-1.5 rounded border border-emerald-900/40">
            <span className="w-3.5 h-3.5 rounded-full bg-emerald-600 border border-emerald-400 shadow-sm flex-shrink-0" />
            <div className="flex flex-col leading-tight">
              <span className="font-semibold text-emerald-300">{isRTL ? 'أخضر: سليم بعد الفحص' : 'Green: Sound Wall'}</span>
              <span className="text-[10px] text-stone-400">{isRTL ? 'لا تلف مرصود' : 'No defects detected'}</span>
            </div>
          </div>

          {/* Gray: Uninspected / Inconclusive */}
          <div className="flex items-center gap-2 bg-stone-900/80 px-2.5 py-1.5 rounded border border-stone-800">
            <span className="w-3.5 h-3.5 rounded-full bg-stone-500 border border-stone-400 shadow-sm flex-shrink-0" />
            <div className="flex flex-col leading-tight">
              <span className="font-semibold text-stone-300">{isRTL ? 'رمادي: غير مفحوص' : 'Gray: Inconclusive'}</span>
              <span className="text-[10px] text-stone-400">{isRTL ? 'بيانات غير كافية' : 'Insufficient data'}</span>
            </div>
          </div>
        </div>

        {qualityNotes && (
          <div className="mt-2 text-[11px] text-stone-400 flex items-center gap-1.5">
            <HelpCircle className="w-3.5 h-3.5 text-stone-400 flex-shrink-0" />
            <span>{qualityNotes}</span>
          </div>
        )}
      </div>
    </div>
  );
};
