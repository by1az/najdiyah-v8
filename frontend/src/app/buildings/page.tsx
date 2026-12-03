'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '../../lib/api';
import { Building } from '../../types';
import { Badge } from '../../components/Badge';
import { photoSource } from '../../lib/photoSources';
import {
  Building2,
  MapPin,
  Camera,
  Layers,
  ChevronRight,
  Shield,
  Compass,
  FileCheck2,
  Info
} from 'lucide-react';

export default function BuildingsRegistryPage() {
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [selectedBuilding, setSelectedBuilding] = useState<Building | null>(null);
  const [loading, setLoading] = useState(true);
  // real photos of each monument, taken from its own inspections (never generated images)
  const [photos, setPhotos] = useState<Record<number, { src: string; code: string; inspectionId: number }[]>>({});

  useEffect(() => {
    async function loadBuildings() {
      try {
        setLoading(true);
        const data = await api.getBuildings();
        setBuildings(data);
        const ins = await api.getInspections().catch(() => []);
        const map: Record<number, { src: string; code: string; inspectionId: number }[]> = {};
        for (const i of ins) {
          const src = (i as any).privacy_image_path || i.original_image_path;
          if (src) (map[i.building_id] = map[i.building_id] || []).push({ src, code: i.inspection_code, inspectionId: i.id });
        }
        setPhotos(map);
        if (data.length > 0) setSelectedBuilding(data[0]);
      } catch (err) {
        console.error('Failed to load buildings:', err);
      } finally {
        setLoading(false);
      }
    }
    loadBuildings();
  }, []);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 rounded-xl border border-najdi-border shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <Building2 className="w-5 h-5 text-najdi-green" />
            <h1 className="text-xl font-bold text-najdi-dark">
              Digital Heritage Building Registry (السجل الرقمي للمباني)
            </h1>
          </div>
          <p className="text-xs text-najdi-muted mt-1">
            Official architectural inventory for At-Turaif District, Diriyah (UNESCO Site #1329)
          </p>
        </div>

        <Link
          href="/inspect"
          className="inline-flex items-center gap-2 bg-najdi-green hover:bg-najdi-dark text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors"
        >
          <Camera className="w-4 h-4 text-najdi-gold" />
          <span>Inspect Selected Building</span>
        </Link>
      </div>

      {/* Main Grid: Buildings List & Detail View */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Buildings Cards */}
        <div className="space-y-3 lg:col-span-1">
          <h2 className="text-xs font-bold text-najdi-muted uppercase tracking-wider px-1">
            Registered Monuments ({buildings.length})
          </h2>

          {loading ? (
            <div className="p-8 text-center text-xs text-najdi-muted">Loading registry...</div>
          ) : (
            buildings.map((b) => {
              const isSelected = selectedBuilding?.id === b.id;
              return (
                <div
                  key={b.id}
                  onClick={() => setSelectedBuilding(b)}
                  className={`p-4 pt-0 rounded-xl border overflow-hidden transition-all cursor-pointer text-left ${
                    isSelected
                      ? 'bg-najdi-cream border-najdi-green shadow-sm ring-1 ring-najdi-green'
                      : 'bg-white border-najdi-border hover:border-najdi-sand hover:bg-najdi-cream/30'
                  }`}
                >
                  {photos[b.id]?.[0] ? (
                    <div className="-mx-4 mb-3 h-32 relative">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={photos[b.id][0].src} alt={b.name_ar} loading="lazy" className="w-full h-full object-cover" />
                      <span className="absolute bottom-1 start-1 bg-black/60 text-white text-[9px] px-1.5 py-0.5 rounded font-mono">
                        {photos[b.id].length} {photos[b.id].length === 1 ? 'photo' : 'photos'} · {photos[b.id][0].code}
                      </span>
                      {photoSource(photos[b.id][0].src)?.source && (
                        <span className="absolute bottom-1 end-1 bg-black/60 text-white text-[8.5px] px-1.5 py-0.5 rounded font-mono">
                          © {photoSource(photos[b.id][0].src)!.source!.replace('Wikimedia Commons / ', '')} · {photoSource(photos[b.id][0].src)!.license}
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="-mx-4 mb-3 h-10 bg-najdi-cream/60 text-[10px] text-najdi-muted flex items-center justify-center">No inspection photo yet</div>
                  )}
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[10px] font-mono text-najdi-muted block">{b.code}</span>
                      <h3 className="text-sm font-bold text-najdi-dark mt-0.5">{b.name_en}</h3>
                      <Link href={`/digital-twin?building=${b.id}`} onClick={(e) => e.stopPropagation()} className="text-[10.5px] text-najdi-green font-bold underline">Digital twin</Link>
                      <span className="text-xs text-najdi-brown font-medium" style={{ fontFamily: 'Tahoma, Arial, sans-serif' }}>
                        {b.name_ar}
                      </span>
                    </div>
                    <Badge variant="status" value={b.current_condition} />
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs text-najdi-muted pt-2 border-t border-najdi-border/50">
                    <span className="flex items-center gap-1 text-[11px]">
                      <MapPin className="w-3 h-3 text-najdi-gold" />
                      {b.lat.toFixed(4)}, {b.lng.toFixed(4)}
                    </span>
                    <span className="text-[11px] font-semibold text-najdi-green">
                      {b.facades?.length || 0} Façades
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Selected Building Detail Panel */}
        <div className="lg:col-span-2">
          {selectedBuilding ? (
            <div className="bg-white rounded-xl border border-najdi-border p-6 shadow-sm space-y-6">
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between pb-4 border-b border-najdi-border gap-3">
                <div>
                  <span className="bg-najdi-green/10 text-najdi-green text-[10px] font-mono font-bold px-2 py-0.5 rounded">
                    {selectedBuilding.code}
                  </span>
                  <h2 className="text-xl font-bold text-najdi-dark mt-1">
                    {selectedBuilding.name_en}
                  </h2>
                  <span className="text-sm text-najdi-brown font-semibold block" style={{ fontFamily: 'Tahoma, Arial, sans-serif' }}>
                    {selectedBuilding.name_ar}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <Badge variant="status" value={selectedBuilding.current_condition} />
                  <Link
                    href={`/inspect?buildingId=${selectedBuilding.id}`}
                    className="inline-flex items-center gap-1.5 bg-najdi-gold text-najdi-dark hover:bg-amber-500 text-xs font-bold px-3 py-1.5 rounded-lg transition-colors shadow-sm"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Start Inspection</span>
                  </Link>
                </div>
              </div>

              {/* Architectural Description */}
              <div>
                <h3 className="text-xs font-bold text-najdi-dark uppercase tracking-wider mb-2 flex items-center gap-1.5">
                  <Info className="w-3.5 h-3.5 text-najdi-green" />
                  <span>Architectural Significance &amp; Earthen Profile</span>
                </h3>
                <p className="text-xs text-gray-700 leading-relaxed bg-najdi-cream p-3.5 rounded-lg border border-najdi-border">
                  {selectedBuilding.architectural_description}
                </p>
              </div>

              {/* Conservation Details & Metadata */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                  <span className="text-najdi-muted block text-[10px] uppercase font-semibold">Responsible Specialist</span>
                  <span className="font-bold text-najdi-dark mt-0.5 block">{selectedBuilding.responsible_specialist}</span>
                </div>
                <div className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                  <span className="text-najdi-muted block text-[10px] uppercase font-semibold">GIS Coordinates</span>
                  <span className="font-mono font-medium text-najdi-dark mt-0.5 block">
                    Lat: {selectedBuilding.lat}° N, Lng: {selectedBuilding.lng}° E
                  </span>
                </div>
              </div>

              {/* Registered Façades & Walls */}
              <div>
                <h3 className="text-xs font-bold text-najdi-dark uppercase tracking-wider mb-3 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-najdi-green" />
                  <span>Registered Façades &amp; Exterior Walls ({selectedBuilding.facades?.length || 0})</span>
                </h3>

                <div className="space-y-2">
                  {selectedBuilding.facades && selectedBuilding.facades.length > 0 ? (
                    selectedBuilding.facades.map((f) => (
                      <div
                        key={f.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between p-3 rounded-lg border border-najdi-border bg-najdi-cream/20 hover:bg-najdi-cream/50 transition-colors"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <Compass className="w-3.5 h-3.5 text-najdi-brown" />
                            <span className="font-bold text-xs text-najdi-dark">{f.name}</span>
                            <span className="text-[10px] font-semibold text-najdi-muted bg-white border border-gray-200 px-1.5 py-0.2 rounded">
                              {f.orientation} Orientation
                            </span>
                          </div>
                          <p className="text-[11px] text-gray-600 mt-1 pl-5">
                            <span className="font-medium text-najdi-brown">Substrate:</span> {f.material_type}
                          </p>
                        </div>

                        <Link
                          href={`/inspect?buildingId=${selectedBuilding.id}&facadeId=${f.id}`}
                          className="mt-2 sm:mt-0 text-[11px] text-najdi-green font-bold hover:underline flex items-center gap-1"
                        >
                          <span>Inspect Wall</span>
                          <ChevronRight className="w-3 h-3" />
                        </Link>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-najdi-muted">No specific façades registered yet.</p>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-najdi-border p-12 text-center text-xs text-najdi-muted">
              Select a building from the registry to view its architectural record.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

