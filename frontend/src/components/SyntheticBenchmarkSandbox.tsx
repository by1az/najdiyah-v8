'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  FlaskConical,
  Sparkles,
  Sliders,
  Download,
  Layers,
  Activity,
  FileCode,
  CheckCircle2,
  AlertTriangle,
  RotateCcw
} from 'lucide-react';

export interface SyntheticBenchmarkSandboxProps {
  isRTL?: boolean;
  className?: string;
}

export const SyntheticBenchmarkSandbox: React.FC<SyntheticBenchmarkSandboxProps> = ({
  isRTL = true,
  className = ''
}) => {
  // Synthesis generation parameters
  const [crackCount, setCrackCount] = useState<number>(3);
  const [tortuosity, setTortuosity] = useState<number>(0.65);
  const [crackWidth, setCrackWidth] = useState<number>(4);
  const [plasterErosion, setPlasterErosion] = useState<number>(0.4);
  const [depthIntensity, setDepthIntensity] = useState<number>(0.8);
  const [activeTab, setActiveTab] = useState<'rgb' | 'depth' | 'mask' | 'side-by-side'>('rgb');

  const rgbCanvasRef = useRef<HTMLCanvasElement>(null);
  const depthCanvasRef = useRef<HTMLCanvasElement>(null);
  const maskCanvasRef = useRef<HTMLCanvasElement>(null);

  const [metrics, setMetrics] = useState<{
    totalPixelsAffected: number;
    areaPercentage: number;
    meanSimulatedDepthMm: number;
    fractureBranchCount: number;
  }>({
    totalPixelsAffected: 0,
    areaPercentage: 0,
    meanSimulatedDepthMm: 0,
    fractureBranchCount: 0
  });

  // Procedural Generator (Inspired by Groningen Earthen & Masonry Simulation Framework)
  const generateSyntheticSample = () => {
    const W = 512;
    const H = 512;

    const rgbCanvas = rgbCanvasRef.current;
    const depthCanvas = depthCanvasRef.current;
    const maskCanvas = maskCanvasRef.current;

    if (!rgbCanvas || !depthCanvas || !maskCanvas) return;

    rgbCanvas.width = W;
    rgbCanvas.height = H;
    depthCanvas.width = W;
    depthCanvas.height = H;
    maskCanvas.width = W;
    maskCanvas.height = H;

    const rCtx = rgbCanvas.getContext('2d');
    const dCtx = depthCanvas.getContext('2d');
    const mCtx = maskCanvas.getContext('2d');

    if (!rCtx || !dCtx || !mCtx) return;

    // 1. Render Base Earthen Adobe Mudbrick Texture
    const baseGrad = rCtx.createLinearGradient(0, 0, 0, H);
    baseGrad.addColorStop(0, '#A36846');
    baseGrad.addColorStop(0.5, '#8D5636');
    baseGrad.addColorStop(1, '#7C4728');
    rCtx.fillStyle = baseGrad;
    rCtx.fillRect(0, 0, W, H);

    // Earthen courses (المداميك)
    const courses = 8;
    for (let c = 1; c < courses; c++) {
      const cy = (c * H) / courses;
      rCtx.strokeStyle = 'rgba(50, 25, 12, 0.4)';
      rCtx.lineWidth = 3;
      rCtx.beginPath();
      rCtx.moveTo(0, cy);
      for (let x = 20; x <= W; x += 20) {
        rCtx.lineTo(x, cy + (Math.random() - 0.5) * 4);
      }
      rCtx.stroke();
    }

    // Straw / Tibn fibers
    rCtx.fillStyle = 'rgba(230, 200, 140, 0.4)';
    for (let i = 0; i < 500; i++) {
      const sx = Math.random() * W;
      const sy = Math.random() * H;
      const sl = 4 + Math.random() * 8;
      const sa = Math.random() * Math.PI;
      rCtx.beginPath();
      rCtx.moveTo(sx, sy);
      rCtx.lineTo(sx + Math.cos(sa) * sl, sy + Math.sin(sa) * sl);
      rCtx.lineWidth = 1;
      rCtx.stroke();
    }

    // 2. Initialize Depth Canvas (Base planar wall surface = mid-gray ~128)
    dCtx.fillStyle = '#808080';
    dCtx.fillRect(0, 0, W, H);

    // 3. Initialize Binary Segmentation Mask (0 = Background)
    mCtx.fillStyle = '#000000';
    mCtx.fillRect(0, 0, W, H);

    // 4. Procedural Crack Random Walk (Random Walk with Tortuosity & Branching)
    let totalAffectedPixels = 0;
    let branchTotal = 0;

    for (let k = 0; k < crackCount; k++) {
      let curX = 60 + Math.random() * (W - 120);
      let curY = 40 + Math.random() * (H - 80);
      let angle = (Math.PI / 2) + (Math.random() - 0.5) * 0.8; // Generally downwards
      const steps = 60 + Math.floor(Math.random() * 70);

      const path: [number, number][] = [[curX, curY]];

      for (let s = 0; s < steps; s++) {
        // Random walk step with tortuosity factor
        angle += (Math.random() - 0.5) * tortuosity * 1.4;
        const stepLen = 2.5 + Math.random() * 3.5;
        curX += Math.cos(angle) * stepLen;
        curY += Math.sin(angle) * stepLen;

        if (curX < 10 || curX > W - 10 || curY < 10 || curY > H - 10) break;
        path.push([curX, curY]);

        // Occasional secondary micro-branching
        if (Math.random() < 0.08) {
          branchTotal++;
          let bX = curX;
          let bY = curY;
          let bAngle = angle + (Math.random() > 0.5 ? 0.7 : -0.7);
          const bSteps = 15 + Math.floor(Math.random() * 20);

          rCtx.strokeStyle = '#221109';
          rCtx.lineWidth = Math.max(1, crackWidth * 0.5);
          rCtx.beginPath();
          rCtx.moveTo(bX, bY);

          mCtx.strokeStyle = '#FFFFFF';
          mCtx.lineWidth = Math.max(1, crackWidth * 0.5);
          mCtx.beginPath();
          mCtx.moveTo(bX, bY);

          dCtx.strokeStyle = '#101010'; // Deep void in depth map
          dCtx.lineWidth = Math.max(1, crackWidth * 0.5);
          dCtx.beginPath();
          dCtx.moveTo(bX, bY);

          for (let bs = 0; bs < bSteps; bs++) {
            bX += Math.cos(bAngle) * 2;
            bY += Math.sin(bAngle) * 2;
            rCtx.lineTo(bX, bY);
            mCtx.lineTo(bX, bY);
            dCtx.lineTo(bX, bY);
          }
          rCtx.stroke();
          mCtx.stroke();
          dCtx.stroke();
        }
      }

      // Draw Main Crack on RGB, Depth, and Mask
      // RGB
      rCtx.strokeStyle = '#1f0d06';
      rCtx.lineWidth = crackWidth;
      rCtx.lineCap = 'round';
      rCtx.lineJoin = 'round';
      rCtx.beginPath();
      rCtx.moveTo(path[0][0], path[0][1]);
      path.forEach(([px, py]) => rCtx.lineTo(px, py));
      rCtx.stroke();

      // Mask (White on Black)
      mCtx.strokeStyle = '#FFFFFF';
      mCtx.lineWidth = crackWidth;
      mCtx.lineCap = 'round';
      mCtx.lineJoin = 'round';
      mCtx.beginPath();
      mCtx.moveTo(path[0][0], path[0][1]);
      path.forEach(([px, py]) => mCtx.lineTo(px, py));
      mCtx.stroke();

      // Depth Map (Darker = Deeper Void into wall)
      const depthVal = Math.max(0, Math.round(128 - depthIntensity * 115));
      const depthHex = `#${depthVal.toString(16).padStart(2, '0').repeat(3)}`;
      dCtx.strokeStyle = depthHex;
      dCtx.lineWidth = crackWidth;
      dCtx.lineCap = 'round';
      dCtx.lineJoin = 'round';
      dCtx.beginPath();
      dCtx.moveTo(path[0][0], path[0][1]);
      path.forEach(([px, py]) => dCtx.lineTo(px, py));
      dCtx.stroke();

      totalAffectedPixels += path.length * crackWidth;
    }

    const areaPct = Math.round(((totalAffectedPixels) / (W * H)) * 1000) / 10;
    setMetrics({
      totalPixelsAffected: totalAffectedPixels,
      areaPercentage: areaPct,
      meanSimulatedDepthMm: Math.round(depthIntensity * 18 * 10) / 10,
      fractureBranchCount: branchTotal + crackCount
    });
  };

  useEffect(() => {
    generateSyntheticSample();
  }, [crackCount, tortuosity, crackWidth, plasterErosion, depthIntensity]);

  // Export generated sample assets
  const handleExportSample = () => {
    if (!rgbCanvasRef.current || !depthCanvasRef.current || !maskCanvasRef.current) return;
    const jsonAnnotation = {
      generator: 'Najdiyah Procedural Earthen Crack Benchmark (Groningen Framework Alignment)',
      type: 'SYNTHETIC_LABORATORY_ONLY',
      is_real_field_data: false,
      timestamp: new Date().toISOString(),
      parameters: {
        crack_count: crackCount,
        tortuosity,
        crack_width_px: crackWidth,
        plaster_erosion: plasterErosion,
        simulated_depth_intensity: depthIntensity
      },
      metrics
    };

    const blob = new Blob([JSON.stringify(jsonAnnotation, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `najdiyah_synthetic_benchmark_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className={`bg-stone-900 border border-stone-800 rounded-xl overflow-hidden shadow-xl text-stone-100 ${className}`}>
      {/* Strict Scientific Demarcation Header */}
      <div className="bg-gradient-to-r from-blue-950/80 via-stone-950 to-blue-950/80 border-b border-blue-900/50 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-lg bg-blue-900/40 text-blue-400 border border-blue-700/50">
              <FlaskConical className="w-5 h-5" />
            </span>
            <div>
              <h3 className="font-bold text-white text-base">
                {isRTL
                  ? 'المختبر العلمي التخليقي للشروخ ثلاثية الأبعاد (Synthetic Benchmark)'
                  : '3D Synthetic Crack Benchmark Sandbox'}
              </h3>
              <p className="text-xs text-blue-300">
                {isRTL
                  ? 'منهجية محاكاة الشروخ والخرائط العمقية والأقنعة التخليقية للجدران الطينية'
                  : 'Procedural crack synthesis, depth maps & masks for earthen masonry'}
              </p>
            </div>
          </div>

          {/* Strict Separation Warning Badge */}
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-950 border border-amber-600/70 text-amber-200 text-xs font-semibold">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
            <span>
              {isRTL
                ? 'بيئة معملية تجريبية – مفصولة تماماً عن الفحوص الميدانية'
                : 'Scientific Sandbox – Strictly Separated from Field Data'}
            </span>
          </span>
        </div>
      </div>

      {/* Main Grid: Parameters on one side, Visual outputs on the other */}
      <div className="p-4 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Controls Column (4 cols) */}
        <div className="lg:col-span-4 bg-stone-950/70 p-4 rounded-xl border border-stone-800 space-y-4">
          <div className="flex items-center justify-between border-b border-stone-800 pb-2">
            <span className="font-bold text-sm text-stone-200 flex items-center gap-1.5">
              <Sliders className="w-4 h-4 text-amber-500" />
              <span>{isRTL ? 'معايير التوليد الإجرائي' : 'Procedural Parameters'}</span>
            </span>
            <button
              onClick={generateSyntheticSample}
              className="text-xs text-amber-400 hover:text-amber-300 flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{isRTL ? 'توليد جديد' : 'Regenerate'}</span>
            </button>
          </div>

          {/* Crack Count */}
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-stone-300">{isRTL ? 'عدد مسارات الشروخ' : 'Crack Paths'}</span>
              <span className="font-mono text-amber-400 font-bold">{crackCount}</span>
            </div>
            <input
              type="range"
              min={1}
              max={6}
              value={crackCount}
              onChange={(e) => setCrackCount(Number(e.target.value))}
              className="w-full accent-amber-600"
            />
          </div>

          {/* Tortuosity (التعرج المورفولوجي) */}
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-stone-300">{isRTL ? 'معامل التعرج (Tortuosity)' : 'Tortuosity Factor'}</span>
              <span className="font-mono text-amber-400 font-bold">{tortuosity}</span>
            </div>
            <input
              type="range"
              min={0.2}
              max={1.0}
              step={0.05}
              value={tortuosity}
              onChange={(e) => setTortuosity(Number(e.target.value))}
              className="w-full accent-amber-600"
            />
          </div>

          {/* Width */}
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-stone-300">{isRTL ? 'عرض الشرخ (بكسل)' : 'Crack Width (px)'}</span>
              <span className="font-mono text-amber-400 font-bold">{crackWidth} px</span>
            </div>
            <input
              type="range"
              min={2}
              max={10}
              value={crackWidth}
              onChange={(e) => setCrackWidth(Number(e.target.value))}
              className="w-full accent-amber-600"
            />
          </div>

          {/* Depth Intensity (محاكاة العمق) */}
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-stone-300">{isRTL ? 'شدة العمق الثلاثي (Depth Void)' : 'Simulated Depth Void'}</span>
              <span className="font-mono text-amber-400 font-bold">{Math.round(depthIntensity * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.3}
              max={1.0}
              step={0.05}
              value={depthIntensity}
              onChange={(e) => setDepthIntensity(Number(e.target.value))}
              className="w-full accent-amber-600"
            />
          </div>

          {/* Live Metrics Box */}
          <div className="bg-stone-900 border border-stone-800 rounded-lg p-3 text-xs space-y-1.5 font-mono">
            <div className="text-[11px] text-stone-400 font-sans font-bold uppercase mb-1">
              {isRTL ? 'المقاييس التقديرية المتولدة' : 'Synthesized Metrics'}
            </div>
            <div className="flex justify-between">
              <span className="text-stone-400">{isRTL ? 'نسبة مساحة الإطار:' : 'Frame Area %:'}</span>
              <span className="text-amber-300 font-bold">{metrics.areaPercentage}%</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-400">{isRTL ? 'تفرعات الكسور:' : 'Fracture Branches:'}</span>
              <span className="text-stone-200">{metrics.fractureBranchCount}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-400">{isRTL ? 'عمق الشق التقديري:' : 'Simulated Depth:'}</span>
              <span className="text-stone-200">~{metrics.meanSimulatedDepthMm} mm</span>
            </div>
          </div>

          {/* Export JSON Button */}
          <button
            onClick={handleExportSample}
            className="w-full py-2 px-3 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-200 text-xs font-semibold flex items-center justify-center gap-2 border border-stone-700 transition"
          >
            <Download className="w-3.5 h-3.5 text-amber-400" />
            <span>{isRTL ? 'تصدير مواصفات العينة (JSON)' : 'Export Sample Spec'}</span>
          </button>
        </div>

        {/* Viewport Column (8 cols) */}
        <div className="lg:col-span-8 flex flex-col">
          {/* Tab selector */}
          <div className="flex items-center gap-2 mb-3 bg-stone-950 p-1.5 rounded-lg border border-stone-800 text-xs">
            <button
              onClick={() => setActiveTab('rgb')}
              className={`px-3 py-1.5 rounded-md transition font-medium ${
                activeTab === 'rgb' ? 'bg-amber-600 text-white' : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              {isRTL ? 'الصورة التخليقية (RGB)' : 'Synthetic RGB'}
            </button>
            <button
              onClick={() => setActiveTab('depth')}
              className={`px-3 py-1.5 rounded-md transition font-medium ${
                activeTab === 'depth' ? 'bg-amber-600 text-white' : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              {isRTL ? 'خريطة العمق (Depth Map)' : 'Depth Map'}
            </button>
            <button
              onClick={() => setActiveTab('mask')}
              className={`px-3 py-1.5 rounded-md transition font-medium ${
                activeTab === 'mask' ? 'bg-amber-600 text-white' : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              {isRTL ? 'قناع التجزئة (Segmentation Mask)' : 'Binary Mask'}
            </button>
            <button
              onClick={() => setActiveTab('side-by-side')}
              className={`px-3 py-1.5 rounded-md transition font-medium ${
                activeTab === 'side-by-side' ? 'bg-amber-600 text-white' : 'text-stone-400 hover:text-stone-200'
              }`}
            >
              {isRTL ? 'مقارنة ثلاثية' : 'Tri-View Comparison'}
            </button>
          </div>

          {/* Canvases Viewport Container */}
          <div className="flex-1 bg-stone-950 rounded-xl border border-stone-800 p-4 flex items-center justify-center min-h-[380px]">
            {activeTab === 'side-by-side' ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 w-full">
                <div className="flex flex-col items-center">
                  <span className="text-[11px] text-stone-400 mb-1.5 font-bold">1. Synthetic RGB</span>
                  <canvas ref={rgbCanvasRef} className="w-full h-auto max-w-[220px] rounded border border-stone-800 shadow" />
                </div>
                <div className="flex flex-col items-center">
                  <span className="text-[11px] text-stone-400 mb-1.5 font-bold">2. Depth Map</span>
                  <canvas ref={depthCanvasRef} className="w-full h-auto max-w-[220px] rounded border border-stone-800 shadow" />
                </div>
                <div className="flex flex-col items-center">
                  <span className="text-[11px] text-stone-400 mb-1.5 font-bold">3. Binary Mask</span>
                  <canvas ref={maskCanvasRef} className="w-full h-auto max-w-[220px] rounded border border-stone-800 shadow" />
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center">
                <canvas
                  ref={rgbCanvasRef}
                  style={{ display: activeTab === 'rgb' ? 'block' : 'none' }}
                  className="max-h-[360px] w-auto rounded border border-stone-800 shadow-lg"
                />
                <canvas
                  ref={depthCanvasRef}
                  style={{ display: activeTab === 'depth' ? 'block' : 'none' }}
                  className="max-h-[360px] w-auto rounded border border-stone-800 shadow-lg"
                />
                <canvas
                  ref={maskCanvasRef}
                  style={{ display: activeTab === 'mask' ? 'block' : 'none' }}
                  className="max-h-[360px] w-auto rounded border border-stone-800 shadow-lg"
                />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
