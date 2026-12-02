'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { api } from '../../lib/api';
import { Building, Inspection } from '../../types';
import { Badge } from '../../components/Badge';
import { TemporalTimeline } from '../../components/TemporalTimeline';
import { useLanguage } from '../../lib/LanguageContext';
import {
  History,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Calendar,
  Layers,
  ArrowRight,
  ShieldCheck,
  Building2,
  Clock
} from 'lucide-react';

export default function HistoricalMonitoringPage() {
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [selectedBuildingId, setSelectedBuildingId] = useState<number | ''>('');
  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [loading, setLoading] = useState(true);
  const { isRTL } = useLanguage();

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const bList = await api.getBuildings();
        setBuildings(bList);
        if (bList.length > 0) {
          const q = Number(new URLSearchParams(window.location.search).get('building'));
          const first = bList.find((b) => b.id === q) || bList[0];
          setSelectedBuildingId(first.id);
          const iList = await api.getInspections(undefined, first.id);
          setInspections(iList);
        }
      } catch (err) {
        console.error('Failed to load temporal monitoring data:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const handleBuildingChange = async (bId: number) => {
    setSelectedBuildingId(bId);
    try {
      const iList = await api.getInspections(undefined, bId);
      setInspections(iList);
    } catch (err) {
      console.error('Failed to load inspections for building:', err);
    }
  };

  const selectedBuilding = buildings.find((b) => b.id === selectedBuildingId);

  // Compute temporal metrics if at least 2 inspections exist
  const hasHistory = inspections.length >= 2;
  const baseline = hasHistory ? inspections[inspections.length - 1] : null;
  const latest = hasHistory ? inspections[0] : (inspections[0] || null);

  // values come from the stored inspections only (no defaults)
  const baselineArea = Number((baseline as any)?.affected_area_percentage ?? 0);
  const latestArea = Number((latest as any)?.affected_area_percentage ?? 0);
  const deltaPct = hasHistory && baselineArea > 0 ? ((latestArea - baselineArea) / baselineArea) * 100 : 0;
  const intervalDays = hasHistory && baseline && latest
    ? Math.round((new Date(latest.created_at).getTime() - new Date(baseline.created_at).getTime()) / 86400000)
    : null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 rounded-xl border border-najdi-border shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-najdi-green" />
            <h1 className="text-xl font-bold text-najdi-dark">
              دَليل | DALEEL — المتابعة الزمنية (Temporal Monitoring)
            </h1>
          </div>
          <p className="text-xs text-najdi-muted mt-1">
            مقارنة مساحة التلف المرصودة بين أول فحص وآخر فحص للمعلم نفسه، والقرار النهائي للمختص
          </p>
        </div>

        {/* Building Selector */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-najdi-dark">Monument:</span>
          <select
            value={selectedBuildingId}
            onChange={(e) => handleBuildingChange(Number(e.target.value))}
            className="text-xs p-2 bg-najdi-cream rounded-lg border border-najdi-border font-medium focus:outline-none"
          >
            {buildings.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name_en}
              </option>
            ))}
          </select>
        </div>
      </div>

      {typeof selectedBuildingId === 'number' && <TemporalTimeline buildingId={selectedBuildingId} isRTL={isRTL} />}

      {/* Temporal Comparison Metrics Summary */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Alignment Confidence */}
        <div className="bg-white p-5 rounded-xl border border-najdi-border shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-najdi-muted uppercase tracking-wider">
              عدد الفحوص المسجلة
            </span>
            <div className="text-2xl font-bold text-najdi-dark mt-1">
              {inspections.length}
            </div>
            <span className="text-[11px] text-najdi-muted font-medium flex items-center gap-1 mt-1">
              <ShieldCheck className="w-3 h-3" /> {hasHistory ? 'متاحة للمقارنة' : 'يلزم فحصان على الأقل للمقارنة'}
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-najdi-cream text-najdi-green flex items-center justify-center">
            <Layers className="w-6 h-6" />
          </div>
        </div>

        {/* Surface Area Evolution */}
        <div className="bg-white p-5 rounded-xl border border-najdi-border shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-najdi-muted uppercase tracking-wider">
              Defect Surface Delta
            </span>
            <div className={`text-2xl font-bold mt-1 ${deltaPct > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
              {!hasHistory ? '—' : deltaPct > 0 ? `+${deltaPct.toFixed(1)}%` : `${deltaPct.toFixed(1)}%`}
            </div>
            <span className="text-[11px] text-najdi-muted mt-1">
              {hasHistory ? `من ${baselineArea.toFixed(1)}% إلى ${latestArea.toFixed(1)}% من مساحة الصورة` : 'لا توجد مقارنة بعد'}
            </span>
          </div>
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${deltaPct > 0 ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
            <TrendingUp className="w-6 h-6" />
          </div>
        </div>

        {/* Temporal Stability Status */}
        <div className="bg-white p-5 rounded-xl border border-najdi-border shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-najdi-muted uppercase tracking-wider">
              Evolution Velocity
            </span>
            <div className="text-base font-bold text-najdi-dark mt-1">
              {!hasHistory ? '—' : deltaPct > 10 ? 'زيادة تحتاج تحقق المختص' : 'لا زيادة ملحوظة'}
            </div>
            <span className="text-[11px] text-amber-700 font-medium mt-1 block">
              {intervalDays !== null ? `المدة بين الفحصين: ${intervalDays} يوماً` : 'المدة بين الفحصين: —'}
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
            <Clock className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Side-by-Side Multi-Temporal Comparison */}
      <div className="bg-white rounded-xl border border-najdi-border p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-najdi-dark flex items-center gap-2">
            <span>Baseline vs. Current Photographic Alignment</span>
            <span className="text-xs font-normal text-najdi-muted">
              ({selectedBuilding?.name_en})
            </span>
          </h2>
          <span className="text-xs bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold px-2.5 py-0.5 rounded-full">
            مطابقة زاوية التصوير مسؤولية المختص
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
          {/* Baseline Inspection */}
          <div className="border border-najdi-border rounded-xl p-4 bg-najdi-cream/30 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-najdi-dark">
                Baseline Inspection (T-0)
              </span>
              <span className="text-najdi-muted font-mono">
                {baseline?.inspection_code || '—'}
              </span>
            </div>

            <div className="h-64 bg-black/90 rounded-lg overflow-hidden flex items-center justify-center relative">
              {baseline?.privacy_image_path ? (
                <img
                  src={baseline.privacy_image_path}
                  alt="Baseline Photo"
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="text-gray-400 text-xs">Baseline photograph on file</div>
              )}
              <span className="absolute bottom-2 left-2 bg-black/70 text-white text-[10px] px-2 py-0.5 rounded">
                Date: {baseline?.created_at?.slice(0, 10) || '—'}
              </span>
            </div>

            <div className="text-xs text-gray-700">
              <p><b>Measured Defect Area:</b> {baselineArea.toFixed(2)}% of wall surface</p>
              <p><b>Recorded Severity:</b> <Badge variant="severity" value={(baseline as any)?.damage_level || 'Low'} /></p>
            </div>
          </div>

          {/* Current Inspection */}
          <div className="border border-najdi-border rounded-xl p-4 bg-najdi-cream/30 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-najdi-dark">
                Current Inspection (T-1)
              </span>
              <span className="text-najdi-muted font-mono">
                {latest?.inspection_code || '—'}
              </span>
            </div>

            <div className="h-64 bg-black/90 rounded-lg overflow-hidden flex items-center justify-center relative">
              {(latest?.detections?.[0]?.mask_path || latest?.privacy_image_path) ? (
                <img
                  src={latest.detections?.[0]?.mask_path || latest.privacy_image_path}
                  alt="Current Inspection Mask"
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="text-gray-400 text-xs">Current photograph &amp; mask</div>
              )}
              <span className="absolute bottom-2 left-2 bg-najdi-green text-white text-[10px] px-2 py-0.5 rounded">
                Date: {latest?.created_at?.slice(0, 10) || '—'}
              </span>
            </div>

            <div className="text-xs text-gray-700">
              <p><b>Measured Defect Area:</b> {latestArea.toFixed(2)}% of wall surface</p>
              <p><b>Recorded Severity:</b> <Badge variant="severity" value={(latest as any)?.damage_level || 'Low'} /></p>
            </div>
          </div>
        </div>

        {/* Temporal Progression Statement */}
        <div className="p-4 bg-amber-50/70 border border-amber-300 rounded-lg text-xs text-amber-950 space-y-1">
          <span className="font-bold block flex items-center gap-1.5 text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-700" />
            <span>تقييم رِواق للتغير الزمني:</span>
          </span>
          <p>
            {hasHistory
              ? `المساحة المتأثرة تغيرت من ${baselineArea.toFixed(1)}% إلى ${latestArea.toFixed(1)}% خلال ${intervalDays ?? '—'} يوماً. قد تختلف الصورتان في الزاوية والمسافة، لذا تعد المقارنة مؤشراً أولياً يؤكده المختص بالمعاينة.`
              : 'يلزم فحصان على الأقل لهذا المعلم لإجراء المقارنة الزمنية.'}
          </p>
        </div>
      </div>

      {/* Historical Inspection Timeline */}
      <div className="bg-white rounded-xl border border-najdi-border p-6 shadow-sm space-y-4">
        <h2 className="text-base font-bold text-najdi-dark">
          Longitudinal Inspection Timeline (الخط الزمني للمبنى)
        </h2>

        <div className="space-y-4 pl-4 border-l-2 border-najdi-sand">
          {inspections.map((insp, idx) => (
            <div key={insp.id} className="relative pl-6">
              {/* Dot indicator */}
              <div className="w-3.5 h-3.5 rounded-full bg-najdi-green border-2 border-white absolute -left-[23px] top-1 shadow-sm" />

              <div className="bg-najdi-cream/40 p-4 rounded-lg border border-najdi-border space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-xs text-najdi-dark">
                      {insp.inspection_code}
                    </span>
                    <Badge variant="status" value={insp.status} />
                  </div>
                  <span className="text-[11px] text-najdi-muted font-medium flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {insp.created_at?.slice(0, 16)}
                  </span>
                </div>

                <p className="text-xs text-gray-700">
                  {insp.notes || 'Routine periodic earthen monitoring inspection.'}
                </p>

                <div className="flex items-center gap-3 pt-2 text-[11px] text-najdi-muted border-t border-najdi-border/50">
                  <span>Detections: <b>{insp.detections?.length || 0}</b></span>
                  <span>Quality: <b>{insp.quality_classification || '—'}</b></span>
                  <Link
                    href={`/analysis?id=${insp.id}`}
                    className="text-najdi-green font-semibold hover:underline ml-auto flex items-center gap-1"
                  >
                    <span>View Analysis</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
