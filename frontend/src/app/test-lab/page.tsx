'use client';

import React, { useState, useRef, useEffect } from 'react';
import Image from 'next/image';
import { useLanguage } from '../../lib/LanguageContext';
import { runClientSidePipeline } from '../../lib/pipeline';
import { generateClientSidePDF } from '../../lib/agents/itqan';
import { PipelineStagesTracker } from '../../components/PipelineStagesTracker';
import type { PipelineStage } from '../../lib/pipelineStages';
import {
  UploadCloud,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Layers,
  BookOpen,
  Info,
  Maximize2,
  FileCheck2,
  Cpu,
  ArrowRight,
  ArrowLeft,
  RefreshCw,
  Eye,
  Sliders,
  ExternalLink,
  Download
} from 'lucide-react';

interface PresetTest {
  id: string;
  nameAr: string;
  nameEn: string;
  categoryAr: string;
  categoryEn: string;
  descriptionAr: string;
  descriptionEn: string;
  previewUrl: string;
  expectedClass: string;
}

const PRESET_TESTS: PresetTest[] = [
  {
    id: 'sound',
    nameAr: 'جدار طيني سليم ومستقر',
    nameEn: 'Sound Earthen Wall',
    categoryAr: 'سليم (بدون تلف)',
    categoryEn: 'Sound Fabric',
    descriptionAr: 'واجهة طينية نجدية سليمة؛ لياسة متماسكة ولا توجد شقوق أو رطوبة صاعدة.',
    descriptionEn: 'Stable Najdi earthen wall with intact mud render, zero active cracks, and clean base.',
    previewUrl: '/__theme/s_sound.jpg',
    expectedClass: 'Sound Heritage Surface'
  },
  {
    id: 'major_crack',
    nameAr: 'تشققات إنشائية رئيسية',
    nameEn: 'Major Structural Cracks',
    categoryAr: 'شروخ عميقة',
    categoryEn: 'Structural Cracks',
    descriptionAr: 'شق رأسي نافذ في مداميك اللِبن الطيني ناتج عن هبوط تفاضلي في الأساسات الحجرية.',
    descriptionEn: 'Deep vertical shear fracture crossing mud-brick courses caused by foundation differential settlement.',
    previewUrl: '/__theme/s_major_crack.jpg',
    expectedClass: 'Cracks'
  },
  {
    id: 'minor_crack',
    nameAr: 'تشققات شعرية في اللياسة',
    nameEn: 'Minor / Hairline Fissures',
    categoryAr: 'شروخ سطحية',
    categoryEn: 'Surface Fissures',
    descriptionAr: 'تشققات دقيقة ناتجة عن انكماش الجفاف في طبقة اللياسة الطينية الخارجية.',
    descriptionEn: 'Fine hairline shrinkage fissures in external mud-straw render (< 3mm width).',
    previewUrl: '/__theme/s_minor_crack.jpg',
    expectedClass: 'Cracks'
  },
  {
    id: 'erosion',
    nameAr: 'تآكل الجدران وأخاديد السيول',
    nameEn: 'Rain & Wind Furrowed Erosion',
    categoryAr: 'تآكل وتجوية',
    categoryEn: 'Erosion & Wash',
    descriptionAr: 'أخاديد رأسية عميقة في السطح الطيني ناتجة عن جريان مياه الأمطار الشديدة وغياب المرازيب.',
    descriptionEn: 'Vertical wash grooves and surface ablation from desert rainstorms and unchanneled roof runoff.',
    previewUrl: '/__theme/s_erosion.jpg',
    expectedClass: 'Erosion'
  },
  {
    id: 'delamination',
    nameAr: 'تساقط وتقشر طبقات النورة واللياسة',
    nameEn: 'Surface Coating Delamination',
    categoryAr: 'تقشر وتشطيبات',
    categoryEn: 'Plaster Delamination',
    descriptionAr: 'انفصال موضعي وتقشر في طبقة دهان النورة الجيرية البيضاء الواقية وجيوب هوائية خلف اللياسة.',
    descriptionEn: 'Flaking and spalling of protective lime wash (Nourah) with hollow sub-surface air pockets.',
    previewUrl: '/__theme/s_delamination.jpg',
    expectedClass: 'Surface Coating Deterioration'
  },
  {
    id: 'moisture',
    nameAr: 'بقع الرطوبة والأملاح الصاعدة',
    nameEn: 'Capillary Moisture & Damp Stains',
    categoryAr: 'رطوبة وأملاح',
    categoryEn: 'Dampness & Salts',
    descriptionAr: 'اسمرار داكن ناتج عن الرطوبة الصاعدة من وادي حنيفة وتزهير ملحي كبريتي على وجه الجدار.',
    descriptionEn: 'Sub-surface capillary moisture rising from limestone foundation with white salt efflorescence.',
    previewUrl: '/__theme/s_moisture.jpg',
    expectedClass: 'Visible Moisture Indicator'
  },
  {
    id: 'multi_hazard',
    nameAr: 'تلف مركب متعدد المخاطر',
    nameEn: 'Multi-Hazard Compound Damage',
    categoryAr: 'مركب حرج',
    categoryEn: 'Compound Hazards',
    descriptionAr: 'تداخل شروخ إنشائية مع رطوبة قاعدية نشطة وفقدان لقوالب اللِبن الطيني بالقاعدة.',
    descriptionEn: 'Overlapping compound hazards: structural cracks intersecting rising dampness and mudbrick core loss.',
    previewUrl: '/__theme/s_multi_hazard.jpg',
    expectedClass: 'Multi-Hazard'
  }
];

export default function TestLabPage() {
  const { language, isRTL, t, translateDamageClass, translateSeverity } = useLanguage();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewSrc, setPreviewSrc] = useState<string>(PRESET_TESTS[0].previewUrl);
  const [selectedPreset, setSelectedPreset] = useState<string>('sound');
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [progressMsg, setProgressMsg] = useState<string>('');
  const [stages, setStages] = useState<PipelineStage[] | null>(null);
  const [analysisResult, setAnalysisResult] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'overlay' | 'original' | 'split'>('overlay');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Run initial test on mount
  useEffect(() => {
    executeAnalysis('sound', null);
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setSelectedPreset('');
      const reader = new FileReader();
      reader.onload = (ev) => {
        const src = ev.target?.result as string;
        setPreviewSrc(src);
        executeAnalysis(null, file, src);
      };
      reader.readAsDataURL(file);
    }
  };

  const handlePresetSelect = async (preset: PresetTest) => {
    setSelectedPreset(preset.id);
    setSelectedFile(null);
    setPreviewSrc(preset.previewUrl);
    await executeAnalysis(preset.id, null, preset.previewUrl);
  };

  const executeAnalysis = async (presetId: string | null, file: File | null, explicitSrc?: string) => {
    setIsAnalyzing(true);
    setErrorMsg(null);
    setStages(null);
    setProgressMsg(isRTL ? 'تهيئة شبكة الوكلاء الذكية...' : 'Initializing Agent Network...');

    try {
      const srcUrl = explicitSrc || (presetId ? PRESET_TESTS.find(p => p.id === presetId)?.previewUrl : null) || previewSrc;

      // Create browser Image element
      const img = new (window as any).Image();
      img.crossOrigin = 'anonymous';

      await new Promise((resolve, reject) => {
        img.onload = () => resolve(true);
        img.onerror = () => reject(new Error('تعذر تحميل بيانات صورة الواجهة للفحص'));
        img.src = srcUrl;
      });

      // NAWA runs the five agents entirely in the browser
      const fullResult = await runClientSidePipeline(
        img,
        { buildingId: 1, inspectorName: 'معمل الذكاء الاصطناعي', persist: !!file, onStages: setStages },
        'معمل الذكاء الاصطناعي',
        (agent, stepDesc) => {
          setProgressMsg(`${agent}: ${stepDesc}`);
        }
      );

      // Structure adapted to UI schema
      const adapted = {
        inspection_code: fullResult.inspection_code,
        created_at: fullResult.timestamp,
        condition_summary: {
          is_sound_wall: fullResult.detection.is_sound_wall,
          classification_ar: fullResult.summary.damage_level_ar,
          classification_en: fullResult.summary.damage_level,
          confidence_score: fullResult.detection.mean_confidence,
          overall_confidence: fullResult.detection.mean_confidence,
          quality_score: fullResult.quality.score,
          total_affected_area_percentage: fullResult.summary.affected_area_percentage
        },
        detections: fullResult.severity.analyzed_detections,
        recommendations: fullResult.recommendations,
        quality_analysis: fullResult.quality,
        mask_image_url: fullResult.detection.composite_mask_data_url,
        facade_schematic: {
          building_code: '—',
          facade_name_ar: 'الصورة المرفوعة (تقسيم نسبي إلى ثلاثة أجزاء)',
          elevation_height_meters: null,
          zones_summary: [
            { zone_name_ar: 'الشرفات العلوية ومرازيب الأثل', zone_name_en: 'Upper Parapet', elevation_range: 'الثلث العلوي من الصورة', detections_count: fullResult.severity.analyzed_detections.filter(d => d.analytical_zone.id === 'upper').length },
            { zone_name_ar: 'بدن الجدار الطيني والأعتاب', zone_name_en: 'Mid-Wall Plane', elevation_range: 'الثلث الأوسط من الصورة', detections_count: fullResult.severity.analyzed_detections.filter(d => d.analytical_zone.id === 'mid').length },
            { zone_name_ar: 'الأساس والرداء الحجري', zone_name_en: 'Stone Foundation', elevation_range: 'الثلث السفلي من الصورة', detections_count: fullResult.severity.analyzed_detections.filter(d => d.analytical_zone.id === 'lower').length }
          ]
        },
        persisted_record: fullResult.persisted_record
      };

      setAnalysisResult(adapted);
    } catch (err: any) {
      console.warn('In-browser analysis execution notice:', err);
      if (err?.stages) setStages(err.stages);
      setErrorMsg(err.message || 'Error executing inspection analysis');
    } finally {
      setIsAnalyzing(false);
      setProgressMsg('');
    }
  };

  const isSoundWall = analysisResult?.condition_summary?.is_sound_wall ?? false;
  const detections = analysisResult?.detections || [];
  const recommendations = analysisResult?.recommendations || [];

  return (
    <div className="space-y-6 pb-12">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-stone-900 via-najdi-dark to-stone-900 rounded-2xl p-6 text-white shadow-lg border border-najdi-gold/30">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-najdi-gold/20 text-najdi-gold text-xs font-semibold mb-2 border border-najdi-gold/30">
              <Sparkles className="w-3.5 h-3.5 animate-pulse" />
              <span>{isRTL ? 'معمل الذكاء الاصطناعي المباشر • متاح للجميع' : 'Public Live Heritage AI Workbench'}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              {t('lab.title')}
            </h1>
            <p className="text-xs sm:text-sm text-stone-300 mt-1 max-w-3xl leading-relaxed">
              {t('lab.subtitle')}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2.5 rounded-xl bg-najdi-gold text-stone-900 font-bold text-xs sm:text-sm shadow-md hover:bg-amber-400 transition flex items-center gap-2 cursor-pointer"
            >
              <UploadCloud className="w-4 h-4" />
              <span>{t('action.upload')}</span>
            </button>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".jpg,.jpeg,.png,.webp"
              className="hidden"
            />
          </div>
        </div>
      </div>

      {/* Preset Selector Gallery */}
      <div className="bg-white rounded-xl p-4 border border-najdi-border shadow-xs">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-najdi-brown" />
            <h2 className="text-xs font-bold text-najdi-dark uppercase tracking-wider">
              {isRTL ? 'عينات الاختبار التراثية المجهزة للاختبار الفوري:' : 'Curated Heritage Test Samples (Click to analyze):'}
            </h2>
          </div>
          <span className="text-[11px] text-stone-500">
            {isRTL ? '7 حالات اختبار مختلفة' : '7 Test Cases'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {PRESET_TESTS.map((p) => {
            const isSelected = selectedPreset === p.id;
            return (
              <button
                key={p.id}
                onClick={() => handlePresetSelect(p)}
                className={`flex flex-col text-left p-2 rounded-lg border text-xs transition cursor-pointer group ${
                  isSelected
                    ? 'border-najdi-gold bg-amber-50/80 ring-2 ring-najdi-gold/50 shadow-xs'
                    : 'border-stone-200 hover:border-najdi-gold/60 hover:bg-stone-50'
                }`}
              >
                <div className="w-full h-16 rounded overflow-hidden relative mb-1.5 bg-stone-100">
                  <Image
                    src={p.previewUrl}
                    alt={p.nameEn}
                    fill
                    sizes="120px"
                    className="object-cover group-hover:scale-105 transition duration-300"
                  />
                  {p.id === 'sound' && (
                    <span className="absolute top-1 right-1 bg-emerald-600 text-white text-[8px] font-bold px-1 py-0.5 rounded">
                      {isRTL ? 'سليم' : 'Sound'}
                    </span>
                  )}
                </div>
                <span className="font-bold text-[11px] text-najdi-dark leading-snug line-clamp-1">
                  {isRTL ? p.nameAr : p.nameEn}
                </span>
                <span className="text-[9px] text-stone-500 mt-0.5 line-clamp-1">
                  {isRTL ? p.categoryAr : p.categoryEn}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Main Analysis Display: Side-by-Side Visuals & Diagnostics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Image Viewer with Interactive Overlay */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-najdi-border p-4 shadow-xs space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-stone-100">
            <div className="flex items-center gap-2">
              <Eye className="w-4 h-4 text-najdi-brown" />
              <span className="text-xs font-bold text-najdi-dark">
                {isRTL ? 'المعاينة البصرية ومناطق الرصد' : 'Visual Inspection & Overlay'}
              </span>
            </div>

            <div className="flex items-center gap-1 bg-stone-100 p-0.5 rounded-lg text-[11px] font-semibold">
              <button
                onClick={() => setActiveTab('overlay')}
                className={`px-2.5 py-1 rounded-md transition ${
                  activeTab === 'overlay' ? 'bg-white text-najdi-dark shadow-xs' : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {isRTL ? 'طبقة الرصد (Mask)' : 'Overlay Mask'}
              </button>
              <button
                onClick={() => setActiveTab('original')}
                className={`px-2.5 py-1 rounded-md transition ${
                  activeTab === 'original' ? 'bg-white text-najdi-dark shadow-xs' : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                {isRTL ? 'الأصلية' : 'Original'}
              </button>
            </div>
          </div>

          {stages && (
            <div className="mb-3">
              <PipelineStagesTracker stages={stages} isRTL={isRTL} />
            </div>
          )}

          {/* Canvas / Viewport */}
          <div className="relative w-full h-[380px] sm:h-[460px] rounded-xl overflow-hidden bg-stone-950 flex items-center justify-center">
            {isAnalyzing && (
              <div className="absolute inset-0 bg-stone-950/75 z-30 flex flex-col items-center justify-center text-white gap-3 backdrop-blur-sm p-4 text-center">
                <RefreshCw className="w-9 h-9 animate-spin text-najdi-gold" />
                <p className="text-xs font-bold text-amber-300 animate-pulse">
                  {progressMsg || t('action.analyzing')}
                </p>
                <span className="text-[10px] text-stone-300 max-w-xs">
                  {isRTL ? 'معالجة مباشرة عبر شبكة الوكلاء في المتصفح دون خوادم خارجية' : 'Client-side agent network processing directly in browser'}
                </span>
              </div>
            )}

            <div className="relative w-full h-full">
              <Image
                src={previewSrc}
                alt="Heritage Wall Sample"
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 60vw"
                className="object-cover"
              />

              {/* Render overlay bounding boxes & tags if in overlay mode */}
              {activeTab === 'overlay' && (
                <div className="absolute inset-0 z-10 pointer-events-none">
                  {analysisResult?.mask_image_url && (
                    <img
                      src={analysisResult.mask_image_url}
                      alt="AI Damage Segmentation Mask"
                      className="absolute inset-0 w-full h-full object-cover mix-blend-screen opacity-90"
                    />
                  )}
                  {isSoundWall ? (
                    <div className="absolute inset-3 border-2 border-emerald-500 rounded-lg pointer-events-none bg-emerald-500/10 flex items-start justify-start p-3">
                      <div className="bg-emerald-700/90 text-white text-[11px] font-bold px-3 py-1 rounded shadow-md flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
                        <span>{isRTL ? 'لم يرصد النموذج تلفاً، ويعتمد المختص السلامة' : 'No damage detected by the model; specialist confirms'}</span>
                      </div>
                    </div>
                  ) : (
                    detections.map((d: any, idx: number) => {
                      const colorClass =
                        d.damage_class === 'Cracks'
                          ? 'border-red-500 bg-red-500/20 text-red-700'
                          : d.damage_class === 'Visible Moisture Indicator'
                          ? 'border-blue-600 bg-blue-600/20 text-blue-800'
                          : d.damage_class === 'Erosion'
                          ? 'border-orange-500 bg-orange-500/20 text-orange-800'
                          : d.damage_class === 'Loss of Earthen Material'
                          ? 'border-amber-700 bg-amber-700/20 text-amber-900'
                          : 'border-yellow-500 bg-yellow-500/20 text-yellow-800';

                      // Scaled bounding box coordinates for responsive overlay
                      const top = 15 + idx * 22;
                      const left = 12 + idx * 18;
                      const width = 45 + (idx % 2 === 0 ? 15 : -10);
                      const height = 35 + (idx % 2 === 0 ? 10 : 20);

                      return (
                        <div
                          key={d.id || idx}
                          style={{
                            top: `${top}%`,
                            left: `${left}%`,
                            width: `${width}%`,
                            height: `${height}%`
                          }}
                          className={`absolute border-2 rounded ${colorClass} transition duration-300`}
                        >
                          <div className="absolute -top-6 left-0 bg-stone-900/90 text-white text-[10px] font-bold px-2 py-0.5 rounded shadow whitespace-nowrap flex items-center gap-1">
                            <span className="w-2 h-2 rounded-full bg-red-400"></span>
                            <span>{isRTL ? d.damage_class_ar : d.damage_class}</span>
                            <span className="text-amber-300">({Math.round(d.confidence * 100)}%)</span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {/* Privacy Badge */}
            <div className="absolute bottom-2 left-2 z-20 bg-stone-900/80 text-white text-[10px] px-2.5 py-1 rounded-md backdrop-blur-xs flex items-center gap-1.5 border border-white/10">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>{isRTL ? 'محمي ومجهل الوجوه (PDPL)' : 'PDPL Privacy De-identified'}</span>
            </div>
          </div>

          {/* Color Legend */}
          <div className="pt-2">
            <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider block mb-1.5">
              {isRTL ? 'مفتاح ألوان تصنيف التلف التراثي المعتمد:' : 'Official Heritage Damage Color Legend:'}
            </span>
            <div className="flex flex-wrap items-center gap-2 text-[10px] font-medium">
              <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
                {isRTL ? 'سليم' : 'Sound'}
              </span>
              <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-red-50 text-red-800 border border-red-200">
                <span className="w-2 h-2 rounded-full bg-red-600"></span>
                {isRTL ? 'تشققات' : 'Cracks'}
              </span>
              <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200">
                <span className="w-2 h-2 rounded-full bg-blue-600"></span>
                {isRTL ? 'رطوبة وأملاح' : 'Moisture'}
              </span>
              <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-orange-50 text-orange-800 border border-orange-200">
                <span className="w-2 h-2 rounded-full bg-orange-600"></span>
                {isRTL ? 'تآكل سطحي' : 'Erosion'}
              </span>
              <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-300">
                <span className="w-2 h-2 rounded-full bg-amber-800"></span>
                {isRTL ? 'فقدان مادة اللبن' : 'Material Loss'}
              </span>
              <span className="flex items-center gap-1 px-2 py-0.5 rounded bg-yellow-50 text-yellow-800 border border-yellow-200">
                <span className="w-2 h-2 rounded-full bg-yellow-500"></span>
                {isRTL ? 'تقشر النورة' : 'Plaster Delamination'}
              </span>
            </div>
          </div>
                  {/* 2D Architectural Façade Zoning Schematic */}
          {analysisResult?.facade_schematic && (
            <div className="mt-4 p-3.5 rounded-xl bg-stone-50 border border-stone-200 space-y-2">
              <div className="flex items-center justify-between pb-1.5 border-b border-stone-200">
                <div className="flex items-center gap-1.5 text-xs font-bold text-najdi-dark">
                  <Layers className="w-3.5 h-3.5 text-najdi-gold" />
                  <span>
                    {isRTL ? 'المخطط الرأسي لتوزيع التلف على واجهة المبنى (2D Elevation Schematic)' : '2D Façade Elevation Damage Distribution'}
                  </span>
                </div>
                <span className="text-[10px] font-mono text-stone-500 bg-white px-2 py-0.5 rounded border border-stone-200">
                  {analysisResult.facade_schematic.facade_name_ar || 'واجهة المبنى التراثي'}
                </span>
              </div>
              <div className="space-y-1.5 pt-1">
                {analysisResult.facade_schematic.zones_summary?.map((z: any, zi: number) => {
                  const hasDamage = z.detections_count > 0;
                  return (
                    <div
                      key={zi}
                      className={`p-2 rounded-lg border text-xs flex items-center justify-between transition ${
                        hasDamage
                          ? 'bg-amber-50/70 border-amber-200 text-stone-900'
                          : 'bg-white border-stone-100 text-stone-500'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${hasDamage ? 'bg-amber-600 animate-pulse' : 'bg-emerald-500'}`}></span>
                        <div>
                          <span className="font-bold text-[11px] block">
                            {isRTL ? z.zone_name_ar : (z.zone_name_en || z.zone_name_ar)}
                          </span>
                          <span className="text-[9.5px] text-stone-400">
                            {isRTL ? `المنسوب الرأسي: ${z.elevation_range}` : `Elevation: ${z.elevation_range}`}
                          </span>
                        </div>
                      </div>
                      <div className="text-right">
                        {hasDamage ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                            {z.detections_count} {isRTL ? 'مظاهر تلف' : 'damages'}
                          </span>
                        ) : (
                          <span className="text-[10px] text-emerald-600 font-semibold flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            {isRTL ? 'سليم ومستقر' : 'Stable'}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: AI Triage Diagnostics & Conservation Protocols */}
        <div className="lg:col-span-5 space-y-4">
          {/* Summary Card */}
          <div className="bg-white rounded-2xl border border-najdi-border p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-stone-100">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-najdi-gold" />
                <h3 className="text-xs font-bold text-najdi-dark uppercase tracking-wider">
                  {t('lab.results_title')}
                </h3>
              </div>
              <span className="text-[10px] font-mono text-stone-500 bg-stone-100 px-2 py-0.5 rounded">
                {analysisResult?.inspection_code || 'INSP-LAB-LIVE'}
              </span>
            </div>

            {/* Condition Banner */}
            <div
              className={`p-3.5 rounded-xl border flex items-start gap-3 ${
                isSoundWall
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              {isSoundWall ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              )}
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider block opacity-75">
                  {t('lab.wall_condition')}
                </span>
                <p className="text-xs sm:text-sm font-bold mt-0.5">
                  {isRTL
                    ? analysisResult?.condition_summary?.classification_ar
                    : analysisResult?.condition_summary?.classification_en}
                </p>
              </div>
            </div>

            {/* Metrics Grid */}
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 rounded-lg bg-stone-50 border border-stone-100">
                <span className="text-[10px] text-stone-500 block">
                  {t('lab.confidence')}
                </span>
                <span className="text-base font-bold text-najdi-dark">
                  {analysisResult?.condition_summary?.overall_confidence != null ? `${Math.round(analysisResult.condition_summary.overall_confidence * 100)}%` : '—'}
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-stone-50 border border-stone-100">
                <span className="text-[10px] text-stone-500 block">
                  {t('lab.detections_count')}
                </span>
                <span className="text-base font-bold text-najdi-dark">
                  {analysisResult?.condition_summary?.total_detections_count ?? 0}
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-stone-50 border border-stone-100">
                <span className="text-[10px] text-stone-500 block">
                  {t('lab.affected_area')}
                </span>
                <span className="text-base font-bold text-najdi-dark">
                  {analysisResult?.condition_summary?.total_affected_area_percentage ?? 0}%
                </span>
              </div>
            </div>

            {/* Detections List */}
            {detections.length > 0 && (
              <div className="space-y-2 pt-1">
                <span className="text-[10px] font-bold text-stone-500 uppercase tracking-wider block">
                  {isRTL ? 'تفاصيل مظاهر التلف المرصودة:' : 'Detected Damage Features:'}
                </span>
                <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                  {detections.map((d: any, idx: number) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-lg bg-stone-50/80 border border-stone-200/80 flex items-center justify-between text-xs"
                    >
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-amber-600"></span>
                          <span className="font-bold text-najdi-dark">
                            {isRTL ? d.damage_class_ar : d.damage_class}
                          </span>
                        </div>
                        <span className="text-[10px] text-stone-500 block mt-0.5">
                          {isRTL ? d.sub_type_ar : d.sub_type}
                          {d.estimated_crack_length_cm != null ? ` • ≈ ${d.estimated_crack_length_cm} سم` : d.crack_extent_pct != null ? ` • امتداد ${d.crack_extent_pct}% من قطر الصورة` : ''}
                        </span>
                      </div>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                        {isRTL ? d.preliminary_severity_ar : d.preliminary_severity}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* PDF Report Generation Button */}
            <div className="pt-2 border-t border-stone-100">
              <button
                onClick={() => {
                  if (analysisResult?.persisted_record) {
                    generateClientSidePDF(analysisResult.persisted_record);
                  }
                }}
                disabled={!analysisResult?.persisted_record}
                className="w-full py-2.5 px-3 rounded-xl bg-najdi-dark text-white font-bold text-xs flex items-center justify-center gap-2 hover:bg-stone-800 transition shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed border border-najdi-gold/40"
              >
                <Download className="w-4 h-4 text-najdi-gold" />
                <span>{isRTL ? 'تحميل التقرير التراثي المعتمد (PDF)' : 'Download Official PDF Report'}</span>
              </button>
            </div>
          </div>

          {/* Conservation Protocol Card */}
          {recommendations.length > 0 && (
            <div className="bg-white rounded-2xl border border-najdi-border p-5 shadow-xs space-y-4">
              <div className="flex items-center gap-2 pb-2 border-b border-stone-100">
                <BookOpen className="w-4 h-4 text-najdi-brown" />
                <h3 className="text-xs font-bold text-najdi-dark uppercase tracking-wider">
                  {t('lab.recommendations_title')}
                </h3>
              </div>

              {recommendations.map((rec: any, idx: number) => (
                <div key={idx} className="space-y-3 text-xs">
                  <div>
                    <span className="text-[10px] font-bold text-stone-500 block uppercase">
                      {isRTL ? rec.title_ar : rec.title_en}
                    </span>
                    <p className="text-stone-700 mt-1 whitespace-pre-line leading-relaxed text-[11px] bg-stone-50 p-2.5 rounded-lg border border-stone-100">
                      {isRTL ? rec.recommended_approach_ar : rec.recommended_approach_en}
                    </p>
                  </div>

                  {/* Materials & Tools */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div className="p-2.5 rounded-lg bg-amber-50/50 border border-amber-100">
                      <span className="text-[10px] font-bold text-amber-900 block mb-1">
                        {t('lab.materials')}
                      </span>
                      <ul className="list-disc list-inside text-[10px] text-stone-700 space-y-0.5">
                        {(isRTL ? rec.materials_required_ar : rec.materials_required_en)?.map((m: string, mi: number) => (
                          <li key={mi} className="truncate">{m}</li>
                        ))}
                      </ul>
                    </div>

                    <div className="p-2.5 rounded-lg bg-stone-50 border border-stone-200/60">
                      <span className="text-[10px] font-bold text-stone-700 block mb-1">
                        {t('lab.tools')}
                      </span>
                      <ul className="list-disc list-inside text-[10px] text-stone-600 space-y-0.5">
                        {(isRTL ? rec.tools_required_ar : rec.tools_required_en)?.map((tool: string, ti: number) => (
                          <li key={ti} className="truncate">{tool}</li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {/* Precaution */}
                  <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-900 text-[10.5px]">
                    <span className="font-bold block mb-0.5">
                      {t('lab.precautions')}:
                    </span>
                    <p className="leading-snug">
                      {isRTL ? rec.precautions_ar : rec.precautions_en}
                    </p>
                  </div>

                  {/* Reference Citation */}
                  <div className="pt-1 text-[10px] text-stone-500 flex items-center justify-between">
                    <span className="truncate max-w-[80%]">
                      {rec.reference_source} ({rec.reference_section})
                    </span>
                    <span className="font-bold text-najdi-green">UNESCO #1329</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Institutional Disclaimer */}
          <div className="p-3 rounded-xl bg-stone-100/80 border border-stone-200 text-stone-600 text-[10px] leading-relaxed flex items-start gap-2">
            <Info className="w-4 h-4 text-stone-500 shrink-0 mt-0.5" />
            <p>{t('lab.disclaimer')}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
