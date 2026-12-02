'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { liveQuery } from 'dexie';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { api } from '../../lib/api';
import { DamageLegend } from '../../components/DamageLegend';
import { Badge } from '../../components/Badge';
import { DamageTwinPanel } from '../../components/damage-twin/DamageTwinPanel';
import { db } from '../../lib/storage/db';
import type { Building, Inspection } from '../../types';
import {
  MapPin,
  Filter,
  Layers,
  ArrowRight,
  ShieldAlert,
  Camera,
  RefreshCw,
  Box
} from 'lucide-react';

import { useLanguage } from '../../lib/LanguageContext';

const HeritageMapInner = dynamic(
  () => import('../../components/HeritageMapInner').then((mod) => mod.HeritageMapInner),
  { ssr: false, loading: () => <div className="h-[550px] flex items-center justify-center bg-najdi-cream/50 text-xs text-najdi-muted">Loading At-Turaif GIS Map...</div> }
);

export default function DamageMapPage() {
  const { language, isRTL } = useLanguage();
  const [geoJsonData, setGeoJsonData] = useState<any>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [severityFilter, setSeverityFilter] = useState<string>('');
  const [selectedEntity, setSelectedEntity] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Building digital twin (linked to the map selection and to saved inspection results)
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [twinBuildingId, setTwinBuildingId] = useState<number | null>(null);
  const [twinFocusKey, setTwinFocusKey] = useState<string | null>(null);
  const [dataVersion, setDataVersion] = useState(0);

  const fetchMapData = async (cat?: string, sev?: string) => {
    try {
      setLoading(true);
      const data = await api.getGeoJson(cat, sev);
      setGeoJsonData(data);
    } catch (err) {
      console.error('Failed to load map GeoJSON:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMapData(categoryFilter, severityFilter);
  }, [categoryFilter, severityFilter, dataVersion]);

  // Inspections & buildings for the 3D twin
  useEffect(() => {
    let cancelled = false;
    Promise.all([api.getBuildings().catch(() => []), api.getInspections().catch(() => [])]).then(([b, i]) => {
      if (cancelled) return;
      setBuildings(Array.isArray(b) ? b : []);
      setInspections(Array.isArray(i) ? i : []);
    });
    return () => {
      cancelled = true;
    };
  }, [dataVersion]);

  // Live sync: any new inspection or specialist review saved in IndexedDB (this tab or another)
  // refreshes both the 2D map and the 3D twin.
  useEffect(() => {
    let first = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const sub = liveQuery(() => db.inspections.toArray()).subscribe({
      next: () => {
        if (first) {
          first = false;
          return;
        }
        clearTimeout(timer);
        timer = setTimeout(() => setDataVersion((v) => v + 1), 250);
      },
      error: (e) => console.warn('Damage map live sync unavailable:', e)
    });
    return () => {
      clearTimeout(timer);
      sub.unsubscribe();
    };
  }, []);

  const handleMarkerSelect = useCallback((p: any) => {
    setSelectedEntity(p);
    if (p?.entity_type === 'building' && typeof p.id === 'number') {
      setTwinBuildingId(p.id);
      setTwinFocusKey(null);
    } else if (p?.entity_type === 'damage_record' && typeof p.building_id === 'number') {
      setTwinBuildingId(p.building_id);
      setTwinFocusKey(p.detection_key || null);
    }
  }, []);

  const scrollToTwin = () => document.getElementById('building-twin')?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 rounded-xl border border-najdi-border shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <MapPin className="w-5 h-5 text-najdi-green" />
            <h1 className="text-xl font-bold text-najdi-dark">
              دَليل | DALEEL — خريطة التلف التراثية (Heritage Damage Map)
            </h1>
          </div>
          <p className="text-xs text-najdi-muted mt-1">
            مواقع المعالم ونتائج الفحص المحفوظة، ومواضع التلف حول كل معلم إرشادية ما لم تُسجل إحداثيات GPS للفحص
          </p>
        </div>

        <Link
          href="/inspect"
          className="inline-flex items-center gap-2 bg-najdi-green hover:bg-najdi-dark text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors shadow-sm"
        >
          <Camera className="w-4 h-4 text-najdi-gold" />
          <span>New Inspection At Coordinates</span>
        </Link>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white p-4 rounded-xl border border-najdi-border shadow-sm flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 font-bold text-najdi-dark">
            <Filter className="w-4 h-4 text-najdi-brown" />
            <span>Map Layers:</span>
          </div>

          {/* Category Filter */}
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="p-2 bg-najdi-cream rounded-lg border border-najdi-border font-medium text-xs focus:outline-none"
          >
            <option value="">{isRTL ? 'كافة أنواع التلف' : 'All Damage Categories'}</option>
            <option value="Cracks">{isRTL ? 'التشققات والشروخ (أحمر)' : 'Cracks (#E63946)'}</option>
            <option value="Surface Coating Deterioration">{isRTL ? 'تساقط الطلاء أو الطبقات السطحية (برتقالي)' : 'Surface Coating / Plaster (#F97316)'}</option>
            <option value="Visible Moisture Indicator">{isRTL ? 'آثار الرطوبة على الجدران (أزرق)' : 'Visible Moisture Indicator (#2563EB)'}</option>
            <option value="Erosion">{isRTL ? 'التآكل أو التفتت السطحي (بنفسجي)' : 'Erosion (#9333EA)'}</option>
            <option value="Loss of Earthen Material">{isRTL ? 'تدهور وتجويف المادة الطينية (بنفسجي)' : 'Loss of Earthen Material (#7C3AED)'}</option>
          </select>

          {/* Severity Filter */}
          <select
            value={severityFilter}
            onChange={(e) => setSeverityFilter(e.target.value)}
            className="p-2 bg-najdi-cream rounded-lg border border-najdi-border font-medium text-xs focus:outline-none"
          >
            <option value="">All Severity Priorities</option>
            <option value="Critical / Urgent Review Required">Critical / Urgent Priority</option>
            <option value="High">High Priority</option>
            <option value="Moderate">Moderate Priority</option>
            <option value="Low">Low Priority</option>
          </select>

          {(categoryFilter || severityFilter) && (
            <button
              onClick={() => {
                setCategoryFilter('');
                setSeverityFilter('');
              }}
              className="text-najdi-brown hover:underline font-semibold text-[11px]"
            >
              Reset Filters
            </button>
          )}
        </div>

        <div className="text-najdi-muted text-[11px]">
          Mapped Features: <b>{geoJsonData?.features?.length || 0}</b> Active Georeferenced Elements
        </div>
      </div>

      {/* Map Display & Legend Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Map Container */}
        <div className="lg:col-span-3 bg-white rounded-xl border border-najdi-border p-2 shadow-sm min-h-[550px] relative">
          <HeritageMapInner geoJsonData={geoJsonData} onMarkerSelect={handleMarkerSelect} />
        </div>

        {/* Legend & Selected Feature Inspector */}
        <div className="space-y-4 lg:col-span-1">
          <DamageLegend compact={false} />

          {selectedEntity ? (
            <div className="bg-white rounded-xl border border-najdi-border p-4 shadow-sm text-xs space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-najdi-border">
                <span className="font-bold text-najdi-dark uppercase tracking-wider text-[11px]">
                  Feature Inspector
                </span>
                <span className="text-[10px] text-najdi-muted font-mono">
                  {selectedEntity.entity_type}
                </span>
              </div>

              {selectedEntity.entity_type === 'damage_record' ? (
                <>
                  <div>
                    <span className="text-najdi-muted block text-[10px]">Damage Category</span>
                    <span className="font-bold text-sm text-najdi-dark">{selectedEntity.damage_class}</span>
                  </div>

                  <div>
                    <span className="text-najdi-muted block text-[10px]">Building &amp; Inspection</span>
                    <span className="font-semibold text-gray-800">
                      {selectedEntity.building_name} ({selectedEntity.inspection_code})
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-najdi-muted block text-[10px]">Severity</span>
                      <Badge variant="severity" value={selectedEntity.severity} />
                    </div>
                    <div>
                      <span className="text-najdi-muted block text-[10px]">Affected Area</span>
                      <span className="font-bold text-najdi-dark">{selectedEntity.affected_area_percentage}%</span>
                    </div>
                  </div>

                  <Link
                    href={`/analysis?id=${selectedEntity.inspection_id}`}
                    className="block w-full text-center bg-najdi-green hover:bg-najdi-dark text-white font-semibold text-xs py-2 rounded-lg transition-colors mt-2"
                  >
                    View Multi-Agent Analysis
                  </Link>
                  <button
                    onClick={scrollToTwin}
                    className="flex items-center justify-center gap-1.5 w-full text-center bg-stone-900 hover:bg-stone-800 text-amber-300 font-semibold text-xs py-2 rounded-lg transition-colors"
                  >
                    <Box className="w-3.5 h-3.5" />
                    {isRTL ? 'عرض الضرر على النموذج الرقمي' : 'Show on 3D digital twin'}
                  </button>
                </>
              ) : (
                <>
                  <div>
                    <span className="text-najdi-muted block text-[10px]">Monument Name</span>
                    <span className="font-bold text-sm text-najdi-dark">{selectedEntity.name_en}</span>
                    <span className="text-xs text-najdi-brown font-semibold block">{selectedEntity.name_ar}</span>
                  </div>

                  <div>
                    <span className="text-najdi-muted block text-[10px]">Building Code</span>
                    <span className="font-mono text-gray-800 font-bold">{selectedEntity.code}</span>
                  </div>

                  <div>
                    <span className="text-najdi-muted block text-[10px]">Conservation Status</span>
                    <Badge variant="status" value={selectedEntity.condition} />
                  </div>

                  <Link
                    href={`/inspect?buildingId=${selectedEntity.building_id}`}
                    className="block w-full text-center bg-najdi-gold hover:bg-amber-500 text-najdi-dark font-bold text-xs py-2 rounded-lg transition-colors mt-2"
                  >
                    Inspect Monument
                  </Link>
                  <button
                    onClick={scrollToTwin}
                    className="flex items-center justify-center gap-1.5 w-full text-center bg-stone-900 hover:bg-stone-800 text-amber-300 font-semibold text-xs py-2 rounded-lg transition-colors"
                  >
                    <Box className="w-3.5 h-3.5" />
                    {isRTL ? 'استكشاف النموذج الرقمي ثلاثي الأبعاد' : 'Explore 3D digital twin'}
                  </button>
                </>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-najdi-border p-6 shadow-sm text-center text-xs text-najdi-muted">
              Click any monument 🏛️ or damage pinpoint on the map to inspect its metadata and photograph.
            </div>
          )}
        </div>
      </div>

      {/* Building Digital Twin — 3D model linked to the map selection and inspection results */}
      <DamageTwinPanel
        buildings={buildings}
        inspections={inspections}
        buildingId={twinBuildingId}
        focusKey={twinFocusKey}
        onBuildingChange={(id) => {
          setTwinBuildingId(id);
          setTwinFocusKey(null);
        }}
        isRTL={isRTL}
      />
    </div>
  );
}
