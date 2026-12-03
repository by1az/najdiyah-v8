'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { api, offlineStorage, OfflineDraft } from '../../lib/api';
import { Building, Facade, Inspection } from '../../types';
import { useLanguage } from '../../lib/LanguageContext';
import { PipelineStagesTracker } from '../../components/PipelineStagesTracker';
import type { PipelineStage } from '../../lib/pipelineStages';
import { warmUpModels } from '../../lib/ai/onnx-infer';
import {
  Camera,
  Upload,
  MapPin,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  WifiOff,
  Trash2,
  ArrowRight,
  ShieldCheck,
  Sparkles,
  FileText,
  Plus,
  Image as ImageIcon,
  Compass,
  Layers,
  BookOpen
} from 'lucide-react';

interface QueuedPhoto {
  id: string;
  file: File;
  previewUrl: string;
  facadeOrientation: string;
  architecturalElement: string;
  notes: string;
}

const ARCHITECTURAL_ELEMENTS = [
  { id: 'full_facade', nameAr: 'واجهة رئيسية كاملة (Full Elevation)', nameEn: 'Full Facade' },
  { id: 'stone_base', nameAr: 'أساس ورداء حجري سفلي (Stone Plinth / Base)', nameEn: 'Stone Base' },
  { id: 'mid_wall', nameAr: 'بدن جدار طيني وشروخ (Mid Mudbrick Wall)', nameEn: 'Mid Wall' },
  { id: 'parapet', nameAr: 'شرفات وتتويج الجدار (Parapet & Crenellations)', nameEn: 'Parapet' },
  { id: 'openings', nameAr: 'فتحات ونوافذ مثلثة (Triangular Openings / Windows)', nameEn: 'Openings' },
  { id: 'doors', nameAr: 'بوابات وأعتاب خشبية من الأثل (Portals & Lintels)', nameEn: 'Portals' },
  { id: 'drainage', nameAr: 'مرازيب أثل ومصارف مياه (Roof Spouts / Marazib)', nameEn: 'Roof Spouts' },
  { id: 'plaster_detail', nameAr: 'تفاصيل لياسة ونورة مقربة (Plaster Close-up)', nameEn: 'Plaster Detail' },
];

function InspectContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { language, isRTL } = useLanguage();

  const [buildings, setBuildings] = useState<Building[]>([]);
  const [selectedBuildingId, setSelectedBuildingId] = useState<number | ''>('');
  const [facades, setFacades] = useState<Facade[]>([]);
  const [selectedFacadeId, setSelectedFacadeId] = useState<number | ''>('');
  const [notes, setNotes] = useState('');
  const [visibleWidthM, setVisibleWidthM] = useState('');
  const [gps, setGps] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);

  // Multi-photo queue state for Diriyah field visit
  const [photoQueue, setPhotoQueue] = useState<QueuedPhoto[]>([]);
  const [activePhotoIndex, setActivePhotoIndex] = useState<number>(0);

  // Pipeline execution & submission state
  const [submitting, setSubmitting] = useState(false);
  const [pipelineStep, setPipelineStep] = useState<string>('');
  const [stages, setStages] = useState<PipelineStage[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Offline queue state
  const [offlineDrafts, setOfflineDrafts] = useState<OfflineDraft[]>([]);
  const [syncingOffline, setSyncingOffline] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // download and prepare the models in the background while the form is being filled
  useEffect(() => { warmUpModels(); }, []);

  useEffect(() => {
    async function loadData() {
      try {
        const bList = await api.getBuildings();
        setBuildings(bList);

        const bParam = searchParams.get('buildingId');
        if (bParam) {
          const bId = parseInt(bParam);
          setSelectedBuildingId(bId);
          const found = bList.find((b) => b.id === bId);
          if (found && found.facades) {
            setFacades(found.facades);
            const fParam = searchParams.get('facadeId');
            if (fParam) setSelectedFacadeId(parseInt(fParam));
          }
        } else if (bList.length > 0) {
          setSelectedBuildingId(bList[0].id);
          setFacades(bList[0].facades || []);
        }
      } catch (err) {
        console.error('Failed to load buildings:', err);
      }

      setOfflineDrafts(offlineStorage.getDrafts());
    }
    loadData();
  }, [searchParams]);

  // Handle building change
  const handleBuildingChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value ? parseInt(e.target.value) : '';
    setSelectedBuildingId(val);
    if (val) {
      const found = buildings.find((b) => b.id === val);
      setFacades(found?.facades || []);
      setSelectedFacadeId('');
      if (found) {
        setGps({ lat: found.lat, lng: found.lng });
      }
    } else {
      setFacades([]);
      setSelectedFacadeId('');
    }
  };

  // Acquire device GPS
  const handleAcquireGps = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by this browser.');
      return;
    }
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGps({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setGpsLoading(false);
      },
      (err) => {
        console.warn('GPS denied or timed out; using site defaults:', err);
        if (selectedBuildingId) {
          const b = buildings.find((b) => b.id === selectedBuildingId);
          if (b) setGps({ lat: b.lat, lng: b.lng });
        }
        setGpsLoading(false);
      },
      { timeout: 8000 }
    );
  };

  // Handle file additions (supports multiple files)
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = e.target.files;
    if (selectedFiles && selectedFiles.length > 0) {
      const newItems: QueuedPhoto[] = Array.from(selectedFiles).map((f) => ({
        id: `p_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        file: f,
        previewUrl: URL.createObjectURL(f),
        facadeOrientation: 'North (شمالية)',
        architecturalElement: 'full_facade',
        notes: '',
      }));
      setPhotoQueue((prev) => [...prev, ...newItems]);
      setError(null);
    }
  };

  const removePhotoFromQueue = (index: number) => {
    setPhotoQueue((prev) => prev.filter((_, i) => i !== index));
    if (activePhotoIndex >= photoQueue.length - 1) {
      setActivePhotoIndex(Math.max(0, photoQueue.length - 2));
    }
  };

  // Save as offline draft
  const handleSaveOfflineDraft = () => {
    if (!selectedBuildingId || photoQueue.length === 0) {
      alert('Please select a building and capture at least one photograph first.');
      return;
    }

    const b = buildings.find((b) => b.id === selectedBuildingId);
    const primary = photoQueue[activePhotoIndex] || photoQueue[0];

    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = reader.result as string;
      const draft: OfflineDraft = {
        id: `draft_${Date.now()}`,
        buildingId: Number(selectedBuildingId),
        buildingName: b?.name_en || 'At-Turaif Wall',
        facadeId: selectedFacadeId ? Number(selectedFacadeId) : undefined,
        notes: `${notes} [Element: ${primary.architecturalElement}]`,
        gpsLat: gps?.lat,
        gpsLng: gps?.lng,
        imagePreview: primary.previewUrl,
        fileBase64: base64,
        fileName: primary.file.name,
        fileType: primary.file.type,
        timestamp: new Date().toISOString(),
      };
      offlineStorage.saveDraft(draft);
      setOfflineDrafts(offlineStorage.getDrafts());
      alert(isRTL ? 'تم حفظ الفحص في طابور المسودات غير المتصلة!' : 'Inspection saved to offline draft queue!');
    };
    reader.readAsDataURL(primary.file);
  };

  // Synchronize offline drafts
  const handleSyncDrafts = async () => {
    if (offlineDrafts.length === 0) return;
    setSyncingOffline(true);
    let successCount = 0;

    for (const draft of offlineDrafts) {
      try {
        const res = await fetch(draft.fileBase64);
        const blob = await res.blob();
        const synFile = new File([blob], draft.fileName, { type: draft.fileType });

        const formData = new FormData();
        formData.append('building_id', draft.buildingId.toString());
        if (draft.facadeId) formData.append('facade_id', draft.facadeId.toString());
        if (draft.notes) formData.append('notes', draft.notes);
        if (draft.gpsLat) formData.append('gps_lat', draft.gpsLat.toString());
        if (draft.gpsLng) formData.append('gps_lng', draft.gpsLng.toString());
        formData.append('is_offline_sync', 'true');
        formData.append('file', synFile);

        await api.submitInspection(formData);
        offlineStorage.removeDraft(draft.id);
        successCount++;
      } catch (e) {
        console.error('Failed to sync draft:', draft.id, e);
      }
    }

    setOfflineDrafts(offlineStorage.getDrafts());
    setSyncingOffline(false);
    alert(`Successfully synchronized ${successCount} offline inspections!`);
  };

  // Submit Inspection directly to Master Orchestrator
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBuildingId) {
      setError(isRTL ? 'يرجى اختيار المبنى التراثي أولاً.' : 'Please select a heritage building.');
      return;
    }
    if (photoQueue.length === 0) {
      setError(isRTL ? 'يرجى التقاط أو رفع صورة واحدة على الأقل للجدار.' : 'Please take or upload at least one photograph.');
      return;
    }

    const currentPhoto = photoQueue[activePhotoIndex] || photoQueue[0];

    try {
      setSubmitting(true);
      setError(null);
      setStages(null);
      setPipelineStep('نَواة | NAWA: استقبال طلب الفحص وتجهيز البيانات...');

      const formData = new FormData();
      formData.append('building_id', selectedBuildingId.toString());
      if (selectedFacadeId) formData.append('facade_id', selectedFacadeId.toString());
      
      const enrichedNotes = `${notes || ''} [العنصر: ${currentPhoto.architecturalElement} | الواجهة: ${currentPhoto.facadeOrientation}]`.trim();
      formData.append('notes', enrichedNotes);

      if (gps?.lat) formData.append('gps_lat', gps.lat.toString());
      if (gps?.lng) formData.append('gps_lng', gps.lng.toString());
      formData.append('file', currentPhoto.file);
      if (visibleWidthM && Number(visibleWidthM) > 0) formData.append('visible_width_m', visibleWidthM);

      setPipelineStep('نَواة | NAWA يشغّل الوكلاء في المتصفح: رَصْد ← بَصيرة ← رِواق ← دَليل');
      const result = await api.submitInspection(formData, setStages);

      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('najdiyah_latest_inspection', JSON.stringify(result));
        } catch {}
      }

      setPipelineStep('اكتملت المراحل الخمس، والنتيجة بانتظار مراجعة المختص. جاري فتح الخريطة البصرية...');

      setTimeout(() => {
        router.push(`/analysis?id=${result.id}`);
      }, 1000);
    } catch (err: any) {
      console.error('Submission error:', err);
      if (err?.stages) setStages(err.stages);
      setError(err.message || 'Failed to submit inspection.');
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Title */}
      <div className="bg-white p-5 rounded-xl border border-najdi-border shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Camera className="w-5 h-5 text-najdi-green" />
            <h1 className="text-xl font-bold text-najdi-dark">
              {isRTL
                ? 'استقبال الفحص الميداني والتصوير • رَصْد | RASD (حي الطريف بالدرعية)'
                : 'Field Inspection Intake • RASD (At-Turaif District)'}
            </h1>
          </div>
          <p className="text-xs text-najdi-muted mt-1">
            {isRTL
              ? 'جاهزية كاملة لزيارة حي الطريف الميدانية: دعم عدة صور للمبنى الواحد، وتصنيف حسب الواجهة والعنصر المعماري'
              : 'Multi-image capture, facade orientation, architectural element categorization, and pre-analysis preview'}
          </p>
        </div>

        {/* Quick Link to Diriyah Field Guide */}
        <div className="inline-flex items-center gap-1.5 bg-amber-50 border border-amber-300 text-amber-900 px-3 py-1.5 rounded-lg text-xs font-semibold">
          <BookOpen className="w-4 h-4 text-amber-700" />
          <span>{isRTL ? 'دليل التصوير الميداني جاهز' : 'Field Guide Ready'}</span>
        </div>
      </div>

      {/* Offline Queue Bar */}
      {offlineDrafts.length > 0 && (
        <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-amber-900">
            <WifiOff className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              <b>{offlineDrafts.length} inspection(s)</b> stored locally in offline queue.
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleSyncDrafts}
              disabled={syncingOffline}
              className="bg-amber-700 hover:bg-amber-800 text-white font-bold text-xs px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-colors shadow-sm"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncingOffline ? 'animate-spin' : ''}`} />
              <span>{syncingOffline ? 'Syncing...' : 'Sync Queue Now'}</span>
            </button>
            <button
              onClick={() => {
                if (confirm('Clear all offline drafts?')) {
                  offlineStorage.clear();
                  setOfflineDrafts([]);
                }
              }}
              className="text-xs text-amber-800 hover:text-red-700 p-1.5"
              title="Clear drafts"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Main Inspection Form */}
      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-najdi-border p-6 shadow-sm space-y-6">
        {error && (
          <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* 1. Target Building Selection */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-najdi-dark uppercase tracking-wider mb-1.5">
              {isRTL ? '1. اختيار المبنى أو المعلم التراثي في الطريف *' : '1. Select Heritage Building *'}
            </label>
            <select
              value={selectedBuildingId}
              onChange={handleBuildingChange}
              required
              className="w-full text-xs p-2.5 bg-najdi-cream rounded-lg border border-najdi-border focus:ring-1 focus:ring-najdi-green focus:outline-none"
            >
              <option value="">{isRTL ? '-- اختر معلماً مسجلاً في حي الطريف --' : '-- Choose a registered monument in At-Turaif --'}</option>
              {buildings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name_en} ({b.name_ar}) - {b.code}
                </option>
              ))}
            </select>
          </div>

          {/* 2. Specific Façade / Wall */}
          <div>
            <label className="block text-xs font-bold text-najdi-dark uppercase tracking-wider mb-1.5">
              {isRTL ? '2. تحديد الواجهة أو الجدار' : '2. Façade or Wall'}
            </label>
            <select
              value={selectedFacadeId}
              onChange={(e) => setSelectedFacadeId(e.target.value ? parseInt(e.target.value) : '')}
              className="w-full text-xs p-2.5 bg-najdi-cream rounded-lg border border-najdi-border focus:ring-1 focus:ring-najdi-green focus:outline-none"
            >
              <option value="">{isRTL ? '-- واجهة عامة أو جدار محدد --' : '-- General Elevation / Unspecified Wall --'}</option>
              {facades.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.orientation})
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 3. Multi-Photo Intake Gallery */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-najdi-dark uppercase tracking-wider">
              {isRTL ? '3. صور المبنى والتفاصيل المعمارية (دعم صور متعددة) *' : '3. Building Photographs & Architecture Details *'}
            </label>
            <span className="text-[11px] text-najdi-muted font-medium">
              {photoQueue.length} {isRTL ? 'صور مجهزة' : 'photos queued'}
            </span>
          </div>

          <input
            type="file"
            accept="image/*"
            capture="environment"
            ref={cameraInputRef}
            onChange={handleFileChange}
            className="hidden"
          />
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            ref={fileInputRef}
            onChange={handleFileChange}
            className="hidden"
          />

          {/* Capture Action Buttons */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              className="flex items-center justify-center gap-2 p-3.5 border-2 border-dashed border-najdi-green/40 hover:border-najdi-green bg-najdi-green/5 hover:bg-najdi-green/10 rounded-xl transition-all cursor-pointer"
            >
              <Camera className="w-5 h-5 text-najdi-green" />
              <div className="text-left">
                <span className="text-xs font-bold text-najdi-dark block">{isRTL ? 'التقاط بالكاميرا الميدانية' : 'Capture via Camera'}</span>
                <span className="text-[10px] text-najdi-muted block">{isRTL ? 'كاميرا الجهاز المباشرة' : 'Device Rear Camera'}</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center justify-center gap-2 p-3.5 border-2 border-dashed border-najdi-border hover:border-najdi-brown bg-najdi-cream/30 hover:bg-najdi-cream/70 rounded-xl transition-all cursor-pointer"
            >
              <Upload className="w-5 h-5 text-najdi-brown" />
              <div className="text-left">
                <span className="text-xs font-bold text-najdi-dark block">{isRTL ? 'رفع صور أو ألبوم (متعدد)' : 'Upload Multiple Photos'}</span>
                <span className="text-[10px] text-najdi-muted block">{isRTL ? 'JPG, PNG, WebP' : 'Batch Photo Selection'}</span>
              </div>
            </button>
          </div>

          {/* Pre-Analysis Preview Gallery & Categorization */}
          {photoQueue.length > 0 && (
            <div className="space-y-3 pt-2">
              <span className="text-[11px] font-bold text-stone-700 block">
                {isRTL ? 'معاينة الصور قبل التحليل وتصنيف العناصر:' : 'Pre-Analysis Preview & Architectural Tagging:'}
              </span>

              {/* Thumbnails Strip */}
              <div className="flex gap-2.5 overflow-x-auto pb-2">
                {photoQueue.map((item, idx) => {
                  const isActive = idx === activePhotoIndex;
                  return (
                    <div
                      key={item.id}
                      onClick={() => setActivePhotoIndex(idx)}
                      className={`relative shrink-0 w-24 h-24 rounded-lg overflow-hidden border-2 cursor-pointer transition-all ${
                        isActive ? 'border-najdi-green ring-2 ring-najdi-green/30' : 'border-stone-200 opacity-80 hover:opacity-100'
                      }`}
                    >
                      <img src={item.previewUrl} alt="Thumbnail" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removePhotoFromQueue(idx);
                        }}
                        className="absolute top-1 right-1 bg-black/70 hover:bg-red-700 text-white rounded-full p-1"
                        title="Remove"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                      <span className="absolute bottom-0 inset-x-0 bg-black/60 text-white text-[9px] text-center py-0.5 font-mono">
                        #{idx + 1}
                      </span>
                    </div>
                  );
                })}
              </div>

              {/* Active Photo Inspector & Architectural Element Tagging */}
              {photoQueue[activePhotoIndex] && (
                <div className="p-4 bg-najdi-cream/50 rounded-xl border border-najdi-border grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
                  <div className="h-44 bg-stone-900 rounded-lg overflow-hidden flex items-center justify-center">
                    <img
                      src={photoQueue[activePhotoIndex].previewUrl}
                      alt="Active Preview"
                      className="max-h-44 w-auto object-contain"
                    />
                  </div>

                  <div className="md:col-span-2 space-y-3 text-xs">
                    <div>
                      <label className="font-bold text-najdi-dark block mb-1">
                        {isRTL ? 'تصنيف العنصر المعماري في الصورة:' : 'Architectural Element in this Photo:'}
                      </label>
                      <select
                        value={photoQueue[activePhotoIndex].architecturalElement}
                        onChange={(e) => {
                          const updated = [...photoQueue];
                          updated[activePhotoIndex].architecturalElement = e.target.value;
                          setPhotoQueue(updated);
                        }}
                        className="w-full p-2 bg-white border border-najdi-border rounded font-semibold text-xs"
                      >
                        {ARCHITECTURAL_ELEMENTS.map((elem) => (
                          <option key={elem.id} value={elem.id}>
                            {elem.nameAr}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="font-bold text-najdi-dark block mb-1">
                        {isRTL ? 'اتجاه الواجهة (Orientation):' : 'Facade Orientation:'}
                      </label>
                      <select
                        value={photoQueue[activePhotoIndex].facadeOrientation}
                        onChange={(e) => {
                          const updated = [...photoQueue];
                          updated[activePhotoIndex].facadeOrientation = e.target.value;
                          setPhotoQueue(updated);
                        }}
                        className="w-full p-2 bg-white border border-najdi-border rounded font-semibold text-xs"
                      >
                        <option value="North (شمالية)">North (الواجهة الشمالية)</option>
                        <option value="South (جنوبية)">South (الواجهة الجنوبية)</option>
                        <option value="East (شرقية)">East (الواجهة الشرقية)</option>
                        <option value="West (غربية)">West (الواجهة الغربية)</option>
                        <option value="Courtyard (فناء داخلي)">Interior Courtyard (الفناء الداخلي)</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 4. GPS & Location Metadata */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-bold text-najdi-dark uppercase tracking-wider">
              {isRTL ? '4. إحداثيات الموقع الجغرافي (GPS WGS84)' : '4. GPS Geolocation Coordinates'}
            </label>
            <button
              type="button"
              onClick={handleAcquireGps}
              disabled={gpsLoading}
              className="text-xs text-najdi-green font-semibold hover:underline flex items-center gap-1 cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5 text-najdi-gold" />
              <span>{gpsLoading ? 'Acquiring GPS...' : (isRTL ? 'تسجيل إحداثيات الموقع الحالية' : 'Acquire Current GPS')}</span>
            </button>
          </div>

          <div className="p-3 bg-najdi-cream rounded-lg border border-najdi-border text-xs flex items-center justify-between">
            {gps ? (
              <span className="font-mono text-najdi-dark font-semibold">
                Latitude: {gps.lat.toFixed(5)}° N, Longitude: {gps.lng.toFixed(5)}° E
              </span>
            ) : (
              <span className="text-najdi-muted">
                {isRTL ? 'لم تُحدد إحداثيات مباشرة؛ سيتم اعتماد إحداثيات المعلم الموثقة في حي الطريف.' : 'Defaults to registered monument coordinates.'}
              </span>
            )}
            <CheckCircle2 className={`w-4 h-4 ${gps ? 'text-emerald-600' : 'text-gray-300'}`} />
          </div>
        </div>

        {/* 5. Field Notes */}
        <div>
          <label className="block text-xs font-bold text-najdi-dark uppercase tracking-wider mb-1.5">
            {isRTL ? '5. ملاحظات الفاحص الميداني (اختياري)' : '5. Field Inspector Observations'}
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={isRTL ? 'مثال: رصد تشققات نافذة في مداميك الطين أسفل المرزاب إثر جريان مياه الأمطار الأخير...' : 'Observations...'}
            className="w-full text-xs p-3 bg-najdi-cream rounded-lg border border-najdi-border focus:ring-1 focus:ring-najdi-green focus:outline-none"
          />
        </div>

        {/* 6. Optional scale reference for RIWAQ measurements */}
        <div>
          <label className="block text-xs font-bold text-najdi-dark uppercase tracking-wider mb-1.5">
            {isRTL ? '6. مرجع القياس: عرض الجزء الظاهر من الجدار في الصورة بالمتر (اختياري)' : '6. Scale reference: real width of the wall visible in the photo, metres (optional)'}
          </label>
          <input
            type="number"
            min="0"
            step="0.1"
            value={visibleWidthM}
            onChange={(e) => setVisibleWidthM(e.target.value)}
            placeholder={isRTL ? 'مثال: 4.5' : 'e.g. 4.5'}
            className="w-full text-xs p-3 bg-najdi-cream rounded-lg border border-najdi-border focus:ring-1 focus:ring-najdi-green focus:outline-none"
          />
          <p className="text-[11px] text-najdi-muted mt-1">
            {isRTL
              ? 'عند إدخاله يحسب رِواق أطوال الشقوق بالسنتيمتر تقريبياً، وبدونه تظهر الأطوال نسبة إلى أبعاد الصورة'
              : 'With it, RIWAQ converts crack lengths to approximate centimetres; without it, lengths are relative to the photo.'}
          </p>
        </div>

        {/* Pipeline Execution Display */}
        {(submitting || stages) && (
          <div className="p-4 bg-najdi-dark text-white rounded-xl space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-najdi-gold">
              <Sparkles className="w-4 h-4" />
              <span>{isRTL ? 'مراحل المعالجة التي يديرها نَواة | NAWA:' : 'Pipeline stages coordinated by NAWA:'}</span>
            </div>
            {pipelineStep && <p className="text-xs font-mono text-gray-200">{pipelineStep}</p>}
            <PipelineStagesTracker stages={stages} isRTL={isRTL} />
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <button
            type="submit"
            disabled={submitting || photoQueue.length === 0}
            className="flex-1 bg-najdi-green hover:bg-najdi-dark text-white font-bold text-xs py-3.5 px-5 rounded-lg shadow-md flex items-center justify-center gap-2 transition-colors disabled:opacity-50 cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-najdi-gold" />
            <span>{submitting ? 'Processing Multi-Agent AI...' : (isRTL ? 'بدء التحليل بالذكاء الاصطناعي وعرض الخريطة' : 'Start AI Analysis & View Map')}</span>
          </button>

          <button
            type="button"
            onClick={handleSaveOfflineDraft}
            disabled={submitting || photoQueue.length === 0}
            className="bg-najdi-cream hover:bg-najdi-sand/30 text-najdi-dark border border-najdi-border font-semibold text-xs py-3.5 px-4 rounded-lg flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <WifiOff className="w-4 h-4 text-najdi-brown" />
            <span>{isRTL ? 'حفظ كمسودة غير متصلة' : 'Save Offline Draft'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}

export default function FieldInspectionPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-najdi-muted">Loading Field Inspection...</div>}>
      <InspectContent />
    </Suspense>
  );
}
