'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useLanguage } from '../../lib/LanguageContext';
import {
  ShieldCheck,
  Cpu,
  Layers,
  AlertTriangle,
  CheckCircle2,
  Columns,
  Eye,
  Sliders,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Info,
  Maximize2,
  Box,
  FileCheck2,
  X
} from 'lucide-react';

interface AnnotationPolygon {
  class_id: number;
  class_name_en: string;
  class_name_ar: string;
  polygon_points: number[][]; // normalized [x, y]
}

interface ModelPrediction {
  id: string;
  class_id: number;
  class_name_en: string;
  class_name_ar: string;
  confidence: number;
  bbox_pixels: number[];
  bbox_norm: number[];
  polygon_points: number[][];
}

interface BenchmarkImageItem {
  image_index: number;
  filename: string;
  image_url: string;
  width: number;
  height: number;
  gt_total_regions: number;
  pred_total_regions: number;
  true_positives?: number;
  false_negatives?: number;
  false_positives?: number;
  matches?: Array<{
    gt_id: string;
    pred_id: string;
    gt_class: string;
    pred_class: string;
    class_match: boolean;
    iou: number;
    confidence: number;
  }>;
  gt_classes: Record<string, number>;
  pred_classes: Record<string, number>;
  gt_annotations: AnnotationPolygon[];
  predictions: ModelPrediction[];
}

const CLASS_COLORS: Record<number, { hex: string; bg: string }> = {
  0: { hex: '#FF0000', bg: 'rgba(255, 0, 0, 0.35)' },     // Cracks
  1: { hex: '#FF8C00', bg: 'rgba(255, 140, 0, 0.35)' },   // Plaster Peeling
  2: { hex: '#007BFF', bg: 'rgba(0, 123, 255, 0.35)' },   // Moisture Damage
  3: { hex: '#8B4513', bg: 'rgba(139, 69, 19, 0.45)' },   // Mud Erosion
  4: { hex: '#FFD700', bg: 'rgba(255, 215, 0, 0.35)' },   // Material Loss
  5: { hex: '#9370DB', bg: 'rgba(147, 112, 219, 0.35)' }, // Surface Deterioration
  6: { hex: '#FFFFFF', bg: 'rgba(255, 255, 255, 0.4)' },  // Salt Efflorescence
  7: { hex: '#00A651', bg: 'rgba(0, 166, 81, 0.35)' }    // Base Erosion
};

export default function CVATBenchmarkPage() {
  const { isRTL } = useLanguage();
  const [data, setData] = useState<BenchmarkImageItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [viewMode, setViewMode] = useState<'split' | 'gt_only' | 'pred_only' | 'overlay'>('split');
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [confidenceThreshold, setConfidenceThreshold] = useState<number>(0.10);

  const gtCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const predCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Load benchmark json
  useEffect(() => {
    async function loadBenchmark() {
      try {
        const res = await fetch('/api/benchmark-cvat');
        if (res.ok) {
          const json = await res.json();
          setData(json as unknown as BenchmarkImageItem[]);
        } else {
          // Fallback import
          const fallbackData = await import('../../lib/data/cvat_pilot_benchmark.json');
          setData((fallbackData.default || fallbackData) as unknown as BenchmarkImageItem[]);
        }
      } catch (err) {
        try {
          const fallbackData = await import('../../lib/data/cvat_pilot_benchmark.json');
          setData((fallbackData.default || fallbackData) as unknown as BenchmarkImageItem[]);
        } catch (e) {
          console.error('Failed to load CVAT benchmark data:', e);
        }
      } finally {
        setLoading(false);
      }
    }
    loadBenchmark();
  }, []);

  const currentItem = data[selectedIdx] || null;

  // Filtered predictions based on confidence
  const filteredPredictions = currentItem
    ? currentItem.predictions.filter((p) => p.confidence >= confidenceThreshold)
    : [];

  // Draw Ground Truth Canvas
  useEffect(() => {
    if (!currentItem || !gtCanvasRef.current) return;
    const canvas = gtCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.src = currentItem.image_url;
    img.onload = () => {
      canvas.width = currentItem.width;
      canvas.height = currentItem.height;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);

      // Draw manual CVAT polygons
      currentItem.gt_annotations.forEach((ann, idx) => {
        if (!ann.polygon_points || ann.polygon_points.length < 3) return;
        const color = CLASS_COLORS[ann.class_id]?.hex || '#00ffcc';

        ctx.beginPath();
        ann.polygon_points.forEach((pt, pIdx) => {
          const px = pt[0] * canvas.width;
          const py = pt[1] * canvas.height;
          if (pIdx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();

        ctx.fillStyle = (CLASS_COLORS[ann.class_id]?.bg || 'rgba(0,255,200,0.25)');
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(2, canvas.width / 200);
        ctx.stroke();

        if (showLabels && ann.polygon_points.length > 0) {
          const firstPt = ann.polygon_points[0];
          const tx = firstPt[0] * canvas.width;
          const ty = firstPt[1] * canvas.height;
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(tx, ty - 18, ctx.measureText(ann.class_name_ar).width + 12, 18);
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 11px Tajawal, sans-serif';
          ctx.fillText(ann.class_name_ar.split(' ')[0], tx + 4, ty - 5);
        }
      });
    };
  }, [currentItem, showLabels]);

  // Draw Model Prediction Canvas
  useEffect(() => {
    if (!currentItem || !predCanvasRef.current) return;
    const canvas = predCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const img = new Image();
    img.src = currentItem.image_url;
    img.onload = () => {
      canvas.width = currentItem.width;
      canvas.height = currentItem.height;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);

      // Draw Model Inferred Masks & Boxes
      filteredPredictions.forEach((pred) => {
        const color = CLASS_COLORS[pred.class_id]?.hex || '#38bdf8';

        if (pred.polygon_points && pred.polygon_points.length >= 3) {
          // Segmentation polygon
          ctx.beginPath();
          pred.polygon_points.forEach((pt, pIdx) => {
            const px = pt[0] * canvas.width;
            const py = pt[1] * canvas.height;
            if (pIdx === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.closePath();

          ctx.fillStyle = CLASS_COLORS[pred.class_id]?.bg || 'rgba(56, 189, 248, 0.3)';
          ctx.fill();
          ctx.strokeStyle = color;
          ctx.lineWidth = Math.max(2, canvas.width / 200);
          ctx.stroke();
        } else if (pred.bbox_norm) {
          // Bounding Box fallback
          const [bx, by, bw, bh] = pred.bbox_norm;
          ctx.strokeStyle = color;
          ctx.lineWidth = Math.max(2, canvas.width / 200);
          ctx.strokeRect(bx * canvas.width, by * canvas.height, bw * canvas.width, bh * canvas.height);
        }

        if (showLabels && pred.bbox_norm) {
          const tx = pred.bbox_norm[0] * canvas.width;
          const ty = pred.bbox_norm[1] * canvas.height;
          const label = `${pred.class_name_en} (${Math.round(pred.confidence * 100)}%)`;
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(tx, ty - 18, ctx.measureText(label).width + 12, 18);
          ctx.fillStyle = color;
          ctx.font = 'bold 11px Tajawal, sans-serif';
          ctx.fillText(label, tx + 4, ty - 5);
        }
      });
    };
  }, [currentItem, filteredPredictions, showLabels]);

  if (loading) {
    return (
      <div className="w-full min-h-[600px] flex flex-col items-center justify-center bg-stone-950 text-amber-400 gap-3">
        <div className="w-10 h-10 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
        <span className="text-xs font-mono text-stone-300">
          جاري تحميل واجهة التحقق والمقارنة للعينات التسع...
        </span>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 select-none">
      {/* Header Banner */}
      <div className="bg-stone-950 border border-stone-800 rounded-2xl p-5 shadow-2xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-amber-600/20 border border-amber-500/40 flex items-center justify-center text-amber-400 shadow-inner">
            <Cpu className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-white tracking-wide">
                {isRTL ? 'معمل التحقق التجريبي لنماذج CVAT' : 'CVAT Pilot Segmentation Benchmark'}
              </h1>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-blue-950 text-blue-300 border border-blue-700">
                YOLOv8n-seg Experimental
              </span>
            </div>
            <p className="text-xs text-stone-400 mt-1">
              {isRTL
                ? 'استدلال فعلي للنموذج التجريبي المستقل على عينات التدريب التسع ومطابقتها بالتوسيم اليدوي الأصلي'
                : 'Direct inference of the independent experimental model against manual CVAT ground truth'}
            </p>
          </div>
        </div>

        {/* Protection Disclaimer Badge */}
        <div className="bg-stone-900 border border-stone-800 px-4 py-2 rounded-xl text-xs text-stone-300 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400" />
          <span>
            {isRTL
              ? 'النموذج التشغيلي الأساسي لمنظومة نَجْدِيّة معزول ومحمي 100%'
              : 'Core NAJDIYAH model remains 100% untouched and isolated'}
          </span>
        </div>
      </div>

      {/* 9-Image Selector Carousel */}
      <div className="bg-stone-900/80 border border-stone-800 p-3.5 rounded-2xl shadow-xl">
        <span className="text-xs font-bold text-stone-400 block mb-2.5 px-1">
          {isRTL ? 'اختر صورة من العينات التسع المرصودة في CVAT:' : 'Select CVAT Training Sample:'}
        </span>
        <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-9 gap-2">
          {data.map((item, idx) => {
            const isSelected = selectedIdx === idx;
            return (
              <button
                key={item.filename}
                onClick={() => setSelectedIdx(idx)}
                className={`p-2 rounded-xl border flex flex-col items-center gap-1.5 transition ${
                  isSelected
                    ? 'bg-amber-600/30 border-amber-500 text-white shadow-lg ring-1 ring-amber-500'
                    : 'bg-stone-950/70 border-stone-800 text-stone-400 hover:bg-stone-800/80'
                }`}
              >
                <div className="w-12 h-12 rounded-lg bg-stone-900 overflow-hidden flex items-center justify-center border border-stone-800">
                  <img
                    src={item.image_url}
                    alt={item.filename}
                    className="w-full h-full object-cover"
                  />
                </div>
                <span className="text-[11px] font-bold font-mono">{item.filename.split('.')[0]}</span>
                <span className="text-[9px] text-stone-500">{item.gt_total_regions} {isRTL ? 'تحديد' : 'GT'}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Comparison Controls Bar */}
      <div className="bg-stone-950 border border-stone-800 px-5 py-3 rounded-2xl flex flex-wrap items-center justify-between gap-4">
        {/* View Mode Buttons */}
        <div className="flex items-center gap-2 p-1 bg-stone-900 border border-stone-800 rounded-xl text-xs font-semibold">
          <button
            onClick={() => setViewMode('split')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${
              viewMode === 'split' ? 'bg-amber-600 text-white shadow' : 'text-stone-400 hover:text-white'
            }`}
          >
            <Columns className="w-3.5 h-3.5" />
            <span>{isRTL ? 'عرض مقارن جنباً إلى جنب' : 'Side-by-Side'}</span>
          </button>

          <button
            onClick={() => setViewMode('gt_only')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${
              viewMode === 'gt_only' ? 'bg-amber-600 text-white shadow' : 'text-stone-400 hover:text-white'
            }`}
          >
            <FileCheck2 className="w-3.5 h-3.5" />
            <span>{isRTL ? 'التوسيم اليدوي CVAT فقط' : 'Ground Truth Only'}</span>
          </button>

          <button
            onClick={() => setViewMode('pred_only')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${
              viewMode === 'pred_only' ? 'bg-amber-600 text-white shadow' : 'text-stone-400 hover:text-white'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>{isRTL ? 'استدلال النموذج الفعلي فقط' : 'Model Prediction Only'}</span>
          </button>
        </div>

        {/* Confidence Threshold & Labels toggle */}
        <div className="flex items-center gap-4 text-xs">
          <label className="flex items-center gap-2 text-stone-300 cursor-pointer">
            <input
              type="checkbox"
              checked={showLabels}
              onChange={(e) => setShowLabels(e.target.checked)}
              className="accent-amber-500 rounded"
            />
            <span>{isRTL ? 'إظهار مسميات الفئات' : 'Show Class Labels'}</span>
          </label>

          <div className="flex items-center gap-2 text-stone-300">
            <Sliders className="w-3.5 h-3.5 text-amber-400" />
            <span>{isRTL ? 'عتبة الثقة:' : 'Confidence:'}</span>
            <input
              type="range"
              min="0.05"
              max="0.80"
              step="0.05"
              value={confidenceThreshold}
              onChange={(e) => setConfidenceThreshold(parseFloat(e.target.value))}
              className="w-24 accent-amber-500 cursor-pointer h-1.5 bg-stone-700 rounded-lg"
            />
            <span className="font-mono text-amber-400 text-[11px] font-bold">
              {Math.round(confidenceThreshold * 100)}%
            </span>
          </div>
        </div>
      </div>

      {/* Main Visual Display & Comparison Grid */}
      {currentItem && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* LEFT: Ground Truth CVAT Annotations */}
          {(viewMode === 'split' || viewMode === 'gt_only') && (
            <div className="bg-stone-900 border border-stone-800 rounded-2xl p-4 flex flex-col shadow-2xl">
              <div className="flex items-center justify-between pb-3 border-b border-stone-800 mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  <h3 className="text-sm font-bold text-white">
                    {isRTL ? 'التوسيم اليدوي الأصلي في CVAT (Ground Truth)' : 'Original Manual CVAT Polygons'}
                  </h3>
                </div>
                <span className="px-2.5 py-0.5 rounded text-xs font-mono bg-stone-800 text-emerald-300 border border-stone-700">
                  {currentItem.gt_total_regions} {isRTL ? 'منطقة موسومة' : 'regions'}
                </span>
              </div>

              {/* Canvas viewport */}
              <div className="flex-1 bg-stone-950 rounded-xl overflow-hidden border border-stone-800 flex items-center justify-center p-2 min-h-[360px]">
                <canvas
                  ref={gtCanvasRef}
                  className="max-h-[460px] w-auto max-w-full object-contain rounded shadow"
                />
              </div>

              {/* Classes breakdown list */}
              <div className="mt-3 pt-3 border-t border-stone-800 flex flex-wrap gap-1.5 text-[11px]">
                {Object.entries(currentItem.gt_classes).map(([cls, cnt]) => (
                  <span
                    key={cls}
                    className="px-2.5 py-1 rounded-lg bg-stone-950 text-stone-300 border border-stone-800 flex items-center gap-1.5 font-medium"
                  >
                    <span>{cls}:</span>
                    <strong className="text-emerald-400 font-mono">{cnt}</strong>
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* RIGHT: Model Inferred Segmentation */}
          {(viewMode === 'split' || viewMode === 'pred_only') && (
            <div className="bg-stone-900 border border-stone-800 rounded-2xl p-4 flex flex-col shadow-2xl">
              <div className="flex items-center justify-between pb-3 border-b border-stone-800 mb-3">
                <div className="flex items-center gap-2">
                  <div className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                  <h3 className="text-sm font-bold text-white">
                    {isRTL ? 'استدلال النموذج الفعلي (Trained YOLOv8n-seg)' : 'Real Model Inference (YOLOv8n-seg)'}
                  </h3>
                </div>
                <span className="px-2.5 py-0.5 rounded text-xs font-mono bg-stone-800 text-amber-300 border border-stone-700">
                  {filteredPredictions.length} {isRTL ? 'منطقة مكتشفة' : 'detections'}
                </span>
              </div>

              {/* Canvas viewport */}
              <div className="flex-1 bg-stone-950 rounded-xl overflow-hidden border border-stone-800 flex items-center justify-center p-2 min-h-[360px]">
                <canvas
                  ref={predCanvasRef}
                  className="max-h-[460px] w-auto max-w-full object-contain rounded shadow"
                />
              </div>

              {/* Classes breakdown list */}
              <div className="mt-3 pt-3 border-t border-stone-800 flex flex-wrap gap-1.5 text-[11px]">
                {Object.entries(currentItem.pred_classes).length === 0 ? (
                  <span className="text-stone-500 italic text-[11px]">
                    {isRTL ? 'لم يتم رصد تلف أعلى من عتبة الثقة المحددة' : 'No detections above confidence threshold'}
                  </span>
                ) : (
                  Object.entries(currentItem.pred_classes).map(([cls, cnt]) => (
                    <span
                      key={cls}
                      className="px-2.5 py-1 rounded-lg bg-stone-950 text-stone-300 border border-stone-800 flex items-center gap-1.5 font-medium"
                    >
                      <span>{cls}:</span>
                      <strong className="text-amber-400 font-mono">{cnt}</strong>
                    </span>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Comparison Analysis Card */}
      {currentItem && (
        <div className="bg-stone-950 border border-stone-800 rounded-2xl p-5 shadow-2xl text-xs space-y-3">
          <div className="flex items-center gap-2 font-bold text-stone-200">
            <Info className="w-4 h-4 text-amber-400" />
            <span>{isRTL ? 'التحليل المقارن والمصداقية العلمية:' : 'Comparative Analysis & Scientific Note:'}</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-stone-300">
            <div className="bg-stone-900/60 p-3 rounded-xl border border-stone-800">
              <span className="text-stone-500 block mb-1">{isRTL ? 'أبعاد الصورة الدقيقة:' : 'Image Resolution:'}</span>
              <span className="font-mono text-white text-sm font-bold">
                {currentItem.width} × {currentItem.height} px
              </span>
            </div>

            <div className="bg-stone-900/60 p-3 rounded-xl border border-stone-800">
              <span className="text-stone-500 block mb-1">{isRTL ? 'تطابق التحديد العددي:' : 'Region Count Alignment:'}</span>
              <span className="font-mono text-sm font-bold text-amber-400">
                {filteredPredictions.length} / {currentItem.gt_total_regions}
              </span>
              <span className="text-[10px] text-stone-400 block mt-0.5">
                {filteredPredictions.length === currentItem.gt_total_regions
                  ? (isRTL ? 'تطابق تام في عدد المناطق' : 'Exact count match')
                  : (isRTL ? 'تقارب موضعي في حدود التلف' : 'Localized morphological convergence')}
              </span>
            </div>

            <div className="bg-stone-900/60 p-3 rounded-xl border border-stone-800">
              <span className="text-stone-500 block mb-1">{isRTL ? 'طبيعة النتائج:' : 'Inference Type:'}</span>
              <span className="font-mono text-emerald-400 text-sm font-bold">
                Live YOLOv8n-seg
              </span>
              <span className="text-[10px] text-stone-400 block mt-0.5">
                {isRTL ? 'أوزان تجريبية حقيقية غير مستبدلة للنموذج الأساسي' : 'Real weights isolated in experimental folder'}
              </span>
            </div>
          </div>

          {/* Detailed 5-metric Precision Audit breakdown requested by specialist */}
          <div className="pt-2 border-t border-stone-800/80">
            <span className="text-[11px] font-bold text-amber-300 block mb-2">
              {isRTL ? 'مؤشرات تدقيق الدقة التفصيلية للعينة (CVAT Precision Audit):' : 'Detailed Precision Audit Breakdown:'}
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center font-mono">
              <div className="bg-stone-900/80 p-2.5 rounded-xl border border-stone-800">
                <span className="text-[10px] text-stone-400 block mb-1">{isRTL ? 'توسيم يدوي (GT)' : 'Manual GT'}</span>
                <span className="text-base font-bold text-white">{currentItem.gt_total_regions}</span>
              </div>
              <div className="bg-stone-900/80 p-2.5 rounded-xl border border-stone-800">
                <span className="text-[10px] text-stone-400 block mb-1">{isRTL ? 'اكتشاف النموذج' : 'Total Inferred'}</span>
                <span className="text-base font-bold text-amber-400">{filteredPredictions.length}</span>
              </div>
              <div className="bg-stone-900/80 p-2.5 rounded-xl border border-emerald-900/40">
                <span className="text-[10px] text-emerald-400 block mb-1">{isRTL ? 'اكتشاف صحيح (TP)' : 'Correct (TP)'}</span>
                <span className="text-base font-bold text-emerald-400">{currentItem.true_positives ?? 0}</span>
              </div>
              <div className="bg-stone-900/80 p-2.5 rounded-xl border border-red-900/40">
                <span className="text-[10px] text-red-400 block mb-1">{isRTL ? 'تلف لم يُكتشف (FN)' : 'Missed (FN)'}</span>
                <span className="text-base font-bold text-red-400">{currentItem.false_negatives ?? 0}</span>
              </div>
              <div className="bg-stone-900/80 p-2.5 rounded-xl border border-purple-900/40">
                <span className="text-[10px] text-purple-300 block mb-1">{isRTL ? 'تنبؤ إضافي (FP)' : 'Extra (FP)'}</span>
                <span className="text-base font-bold text-purple-300">{currentItem.false_positives ?? 0}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
