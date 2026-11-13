'use client';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { api, offlineStorage, OfflineDraft } from '../../lib/api';
import { Building, Facade, Inspection } from '../../types';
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
  FileText
} from 'lucide-react';

function InspectContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [buildings, setBuildings] = useState<Building[]>([]);
  const [selectedBuildingId, setSelectedBuildingId] = useState<number | ''>('');
  const [facades, setFacades] = useState<Facade[]>([]);
  const [selectedFacadeId, setSelectedFacadeId] = useState<number | ''>('');
  const [notes, setNotes] = useState('');
  const [gps, setGps] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);

  // File state
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // Pipeline execution & submission state
  const [submitting, setSubmitting] = useState(false);
  const [pipelineStep, setPipelineStep] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [createdInspection, setCreatedInspection] = useState<Inspection | null>(null);

  // Offline queue state
  const [offlineDrafts, setOfflineDrafts] = useState<OfflineDraft[]>([]);
  const [syncingOffline, setSyncingOffline] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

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

  // File selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) {
      setFile(selected);
      const url = URL.createObjectURL(selected);
      setPreviewUrl(url);
    }
  };

  // Save as offline draft
  const handleSaveOfflineDraft = () => {
    if (!selectedBuildingId || !file) {
      alert('Please select a building and capture/upload a photograph first.');
      return;
    }

    const b = buildings.find((b) => b.id === selectedBuildingId);
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64 = reader.result as string;
      const draft: OfflineDraft = {
        id: `draft_${Date.now()}`,
        buildingId: Number(selectedBuildingId),
        buildingName: b?.name_en || 'At-Turaif Wall',
        facadeId: selectedFacadeId ? Number(selectedFacadeId) : undefined,
        notes,
        gpsLat: gps?.lat,
        gpsLng: gps?.lng,
        imagePreview: previewUrl || '',
        fileBase64: base64,
        fileName: file.name,
        fileType: file.type,
        timestamp: new Date().toISOString(),
      };
      offlineStorage.saveDraft(draft);
      setOfflineDrafts(offlineStorage.getDrafts());
      alert('Inspection saved to offline draft queue! You can synchronize it when back in network coverage.');
      setFile(null);
      setPreviewUrl(null);
      setNotes('');
    };
    reader.readAsDataURL(file);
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
      setError('Please select a heritage building.');
      return;
    }
    if (!file) {
      setError('Please take or upload a photograph of the wall.');
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      setPipelineStep('رَصْد | RASD (وكيل الفحص الميداني): تسجيل الفحص وإحداثيات الموقع...');

      const formData = new FormData();
      formData.append('building_id', selectedBuildingId.toString());
      if (selectedFacadeId) formData.append('facade_id', selectedFacadeId.toString());
      if (notes) formData.append('notes', notes);
      if (gps?.lat) formData.append('gps_lat', gps.lat.toString());
      if (gps?.lng) formData.append('gps_lng', gps.lng.toString());
      formData.append('file', file);

      setPipelineStep('نَواة | NAJDIYAH CORE يوجه: سِتْر | SITR (حماية الخصوصية) ثم مِعْيار | MI’YAR (جودة الصور)...');
      const result = await api.submitInspection(formData);
      setCreatedInspection(result);
      if (typeof window !== 'undefined') {
        try {
          localStorage.setItem('najdiyah_latest_inspection', JSON.stringify(result));
        } catch {}
      }
      setPipelineStep('اكتمل التحليل عبر بَصيرة | BASEERAH ومِيزان | MIZAN! جاري الانتقال...');

      setTimeout(() => {
        router.push(`/analysis?id=${result.id}`);
      }, 1200);
    } catch (err: any) {
      console.error('Submission error:', err);
      setError(err.message || 'Failed to submit inspection.');
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Title */}
      <div className="bg-white p-5 rounded-xl border border-najdi-border shadow-sm">
        <div className="flex items-center gap-2">
          <Camera className="w-5 h-5 text-najdi-green" />
          <h1 className="text-xl font-bold text-najdi-dark">
            Field Inspection Intake • رَصْد | RASD (وكيل الفحص الميداني)
          </h1>
        </div>
        <p className="text-xs text-najdi-muted mt-1">
          Mobile-first photographic capture, GPS logging, and offline synchronization for At-Turaif earthen walls
        </p>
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
        <div>
          <label className="block text-xs font-bold text-najdi-dark uppercase tracking-wider mb-1.5">
            1. Select Heritage Building (المبنى التراثي) *
          </label>
          <select
            value={selectedBuildingId}
            onChange={handleBuildingChange}
            required
            className="w-full text-xs p-2.5 bg-najdi-cream rounded-lg border border-najdi-border focus:ring-1 focus:ring-najdi-green focus:outline-none"
          >
            <option value="">-- Choose a registered monument in At-Turaif --</option>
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
            2. Façade or Wall (الواجهة أو الجدار)
          </label>
          <select
            value={selectedFacadeId}
            onChange={(e) => setSelectedFacadeId(e.target.value ? parseInt(e.target.value) : '')}
            className="w-full text-xs p-2.5 bg-najdi-cream rounded-lg border border-najdi-border focus:ring-1 focus:ring-najdi-green focus:outline-none"
          >
            <option value="">-- General Elevation / Unspecified Wall --</option>
            {facades.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} ({f.orientation} Orientation)
              </option>
            ))}
          </select>
        </div>

        {/* 3. Photographic Capture & Upload */}
        <div>
          <label className="block text-xs font-bold text-najdi-dark uppercase tracking-wider mb-2">
            3. Photograph of Deteriorated Wall (صورة الجدار) *
          </label>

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
            ref={fileInputRef}
            onChange={handleFileChange}
            className="hidden"
          />

          {previewUrl ? (
            <div className="relative rounded-lg overflow-hidden border border-najdi-border max-h-80 bg-black flex items-center justify-center">
              <img src={previewUrl} alt="Inspection wall preview" className="max-h-80 object-contain w-full" />
              <div className="absolute bottom-3 right-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setFile(null);
                    setPreviewUrl(null);
                  }}
                  className="bg-black/70 hover:bg-black text-white text-xs px-3 py-1.5 rounded-md backdrop-blur-sm shadow font-medium"
                >
                  Change Photo
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-najdi-green/40 hover:border-najdi-green bg-najdi-green/5 hover:bg-najdi-green/10 rounded-xl transition-all group"
              >
                <div className="w-12 h-12 rounded-full bg-najdi-green text-white flex items-center justify-center shadow-md mb-2 group-hover:scale-105 transition-transform">
                  <Camera className="w-6 h-6 text-najdi-gold" />
                </div>
                <span className="text-xs font-bold text-najdi-dark">Take Photo</span>
                <span className="text-[10px] text-najdi-muted">Device Rear Camera</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-najdi-border hover:border-najdi-brown bg-najdi-cream/30 hover:bg-najdi-cream/70 rounded-xl transition-all group"
              >
                <div className="w-12 h-12 rounded-full bg-najdi-sand/30 text-najdi-brown flex items-center justify-center shadow-sm mb-2 group-hover:scale-105 transition-transform">
                  <Upload className="w-6 h-6" />
                </div>
                <span className="text-xs font-bold text-najdi-dark">Upload Image</span>
                <span className="text-[10px] text-najdi-muted">JPG, PNG, or WebP</span>
              </button>
            </div>
          )}
        </div>

        {/* 4. GPS & Location Metadata */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-bold text-najdi-dark uppercase tracking-wider">
              4. GPS Geolocation Coordinates (الإحداثيات الجغرافية)
            </label>
            <button
              type="button"
              onClick={handleAcquireGps}
              disabled={gpsLoading}
              className="text-xs text-najdi-green font-semibold hover:underline flex items-center gap-1"
            >
              <MapPin className="w-3.5 h-3.5 text-najdi-gold" />
              <span>{gpsLoading ? 'Acquiring GPS...' : 'Acquire Current GPS'}</span>
            </button>
          </div>

          <div className="p-3 bg-najdi-cream rounded-lg border border-najdi-border text-xs flex items-center justify-between">
            {gps ? (
              <span className="font-mono text-najdi-dark font-semibold">
                Latitude: {gps.lat.toFixed(5)}° N, Longitude: {gps.lng.toFixed(5)}° E
              </span>
            ) : (
              <span className="text-najdi-muted">
                No GPS logged yet. (Defaults to registered monument coordinates if skipped).
              </span>
            )}
            <CheckCircle2 className={`w-4 h-4 ${gps ? 'text-emerald-600' : 'text-gray-300'}`} />
          </div>
        </div>

        {/* 5. Field Notes */}
        <div>
          <label className="block text-xs font-bold text-najdi-dark uppercase tracking-wider mb-1.5">
            5. Field Inspector Observations (ملاحظات الفاحص الميداني)
          </label>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Fissures observed below the north parapet following recent rain runoff. Plaster detachment near foundation stone base..."
            className="w-full text-xs p-3 bg-najdi-cream rounded-lg border border-najdi-border focus:ring-1 focus:ring-najdi-green focus:outline-none"
          />
        </div>

        {/* Pipeline Execution Display */}
        {submitting && (
          <div className="p-4 bg-najdi-dark text-white rounded-xl space-y-2 animate-pulse">
            <div className="flex items-center gap-2 text-xs font-bold text-najdi-gold">
              <Sparkles className="w-4 h-4" />
              <span>Master Orchestrator Pipeline Running:</span>
            </div>
            <p className="text-xs font-mono text-gray-200">{pipelineStep}</p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <button
            type="submit"
            disabled={submitting}
            className="flex-1 bg-najdi-green hover:bg-najdi-dark text-white font-bold text-xs py-3 px-5 rounded-lg shadow-md flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4 text-najdi-gold" />
            <span>{submitting ? 'Processing Multi-Agent AI...' : 'Submit Inspection & Run AI Pipeline'}</span>
          </button>

          <button
            type="button"
            onClick={handleSaveOfflineDraft}
            disabled={submitting}
            className="bg-najdi-cream hover:bg-najdi-sand/30 text-najdi-dark border border-najdi-border font-semibold text-xs py-3 px-4 rounded-lg flex items-center justify-center gap-1.5 transition-colors"
          >
            <WifiOff className="w-4 h-4 text-najdi-brown" />
            <span>Save Offline Draft</span>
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
