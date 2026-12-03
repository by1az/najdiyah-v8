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
  MousePointer,
  Info
} from 'lucide-react';
import { DamageDetection } from '../types';
import {
  getDamageClass,
  getDamageColor,
  getDamageColorRgba,
  getSeverityColor,
  DAMAGE_CLASSES_LIST,
  SEVERITY_COLORS
} from '../lib/damageColors';

export { getSeverityColor, SEVERITY_COLORS as UNIFIED_COLORS };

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
                <Info className="w-3.5 h-3.5 text-amber-400" />
                <span>{isRTL ? 'لم يتم رصد تلف بواسطة النموذج (0 عيوب)' : 'No Defects Detected by Model (0 Detected)'}</span>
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
                const dmgClass = getDamageClass(det.damage_class);
                const strokeColor = dmgClass.hex;
                const fillColor = isSelected ? getDamageColorRgba(det.damage_class, 0.48) : getDamageColorRgba(det.damage_class, 0.22);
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
                    {/* segmentation outlines arrive as `polygon` (pixel pairs) from the 8-class model */}
                    {(() => { const pts = (det.polygon_points && det.polygon_points.length > 2 ? det.polygon_points : (det as any).polygon) as [number, number][] | undefined; return pts && pts.length > 2 && Array.isArray(pts[0]); })() ? (
                      <polygon
                        points={((det.polygon_points && det.polygon_points.length > 2 ? det.polygon_points : (det as any).polygon) as [number, number][]).map(([px, py]) => `${px},${py}`).join(' ')}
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
          <span className="text-amber-400 font-bold">{isRTL ? 'المفتاح اللوني الموحد لتصنيفات التلف (CVAT Standard)' : 'Standardized Heritage Damage Color Legend'}</span>
          <span className="text-stone-400 normal-case font-normal text-[10px]">
            {isRTL
              ? 'ألوان موحدة تطابق نماذج YOLOv8 والتوأم الرقمي 3D'
              : 'Unified Palette Matching YOLOv8 & 3D Twin'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
          {DAMAGE_CLASSES_LIST.map((item) => (
            <div key={item.id} className="flex items-center gap-2 bg-stone-900/80 px-2 py-1.5 rounded border border-stone-800">
              <span
                className="w-3 h-3 rounded-full shadow-sm flex-shrink-0 border border-white/20"
                style={{ backgroundColor: item.hex }}
              />
              <div className="flex flex-col leading-tight truncate">
                <span className="font-semibold text-stone-200 truncate">{isRTL ? item.nameAr : item.nameEn}</span>
                <span className="text-[10px] text-stone-400 font-mono truncate">{item.nameEn}</span>
              </div>
            </div>
          ))}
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
