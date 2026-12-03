'use client';

import React, { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import {
  BookOpen,
  Search,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Hammer,
  Package,
  ExternalLink
} from 'lucide-react';

export default function ConservationGuidancePage() {
  const [entries, setEntries] = useState<any[]>([]);
  const [query, setQuery] = useState('');
  const [selectedClass, setSelectedClass] = useState('');
  const [loading, setLoading] = useState(false);

  const searchKnowledge = async (q?: string, cat?: string) => {
    try {
      setLoading(true);
      const res = await api.searchKnowledge(q, cat);
      setEntries(res.results || []);
    } catch (err) {
      console.error('Failed to search knowledge base:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    searchKnowledge(query, selectedClass);
  }, [selectedClass]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    searchKnowledge(query, selectedClass);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-5 rounded-xl border border-najdi-border shadow-sm">
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-najdi-green" />
          <h1 className="text-xl font-bold text-najdi-dark">
            رِواق | RIWAQ — Conservation Knowledge &amp; Standards (وكيل المعرفة والترميم)
          </h1>
        </div>
        <p className="text-xs text-najdi-muted mt-1">
          قاعدة معارف الترميم والتدخلات التراثية المعتمدة لحي الطريف والمنشآت الطينية بإشراف وكيل رِواق | RIWAQ
        </p>
      </div>

      {/* Search & Category Filter Toolbar */}
      <div className="bg-white p-5 rounded-xl border border-najdi-border shadow-sm space-y-4">
        <form onSubmit={handleSearchSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-najdi-muted absolute left-3 top-3" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search conservation guidance by defect or material (e.g. mudbrick, tibn straw, cracks, nourah, capillary moisture, Portland cement)..."
              className="w-full text-xs pl-9 pr-3 py-2.5 bg-najdi-cream rounded-lg border border-najdi-border focus:ring-1 focus:ring-najdi-green focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="bg-najdi-green hover:bg-najdi-dark text-white font-semibold text-xs px-5 py-2.5 rounded-lg transition-colors shadow-sm"
          >
            Search Guidelines
          </button>
        </form>

        {/* Category Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
          <span className="text-najdi-muted font-bold mr-1">Filter by Defect:</span>
          {[
            { label: 'All Protocols', val: '' },
            { label: 'التشققات والشروخ (Cracks)', val: 'Cracks' },
            { label: 'الرطوبة (Moisture Damage)', val: 'Visible Moisture Indicator' },
            { label: 'التعرية الطينية (Mud Erosion)', val: 'Erosion' },
            { label: 'فقدان أجزاء من الجدار (Material Loss)', val: 'Loss of Earthen Material' },
            { label: 'تقشر النورة (Plaster Peeling)', val: 'Surface Coating Deterioration' },
          ].map((cat) => (
            <button
              key={cat.val}
              onClick={() => setSelectedClass(cat.val)}
              className={`px-3 py-1.5 rounded-full font-medium transition-colors ${
                selectedClass === cat.val
                  ? 'bg-najdi-dark text-white shadow-sm'
                  : 'bg-najdi-cream text-najdi-dark border border-najdi-border hover:bg-najdi-sand/30'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Mandate Precaution Callout */}
      <div className="bg-red-50/80 border border-red-300 rounded-xl p-4 text-xs text-red-950 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <span className="font-bold uppercase tracking-wider block text-red-900">
            Mandatory Heritage Prohibition: Ordinary Portland Cement (OPC)
          </span>
          <p className="leading-relaxed">
            Under UNESCO At-Turaif conservation specifications and Saudi Heritage Commission standards, the introduction of modern Ordinary Portland Cement (OPC) into historic earthen structures is <b>strictly prohibited</b>. OPC creates impermeable vapor barriers, traps moisture inside the adobe core, and causes irreversible shear failure in adjacent historic mudbricks. Only compatible earthen-straw mortars (tin wa tibn) and slaked hydraulic lime (Nourah) are permitted.
          </p>
        </div>
      </div>

      {/* Guidelines Cards Grid */}
      <div className="space-y-5">
        {loading ? (
          <div className="bg-white p-12 text-center text-xs text-najdi-muted rounded-xl border border-najdi-border">
            Searching approved technical references...
          </div>
        ) : entries.length > 0 ? (
          entries.map((entry) => (
            <div
              key={entry.id}
              className="bg-white rounded-xl border border-najdi-border p-6 shadow-sm space-y-4 hover:border-najdi-sand transition-colors"
            >
              {/* Card Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between pb-3 border-b border-najdi-border gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] font-bold bg-najdi-green/10 text-najdi-green px-2 py-0.5 rounded">
                      {entry.id}
                    </span>
                    <span className="text-xs font-semibold text-najdi-brown uppercase tracking-wider">
                      {entry.damage_class}
                    </span>
                  </div>
                  <h2 className="text-base font-bold text-najdi-dark mt-1">
                    {entry.title}
                  </h2>
                </div>

                <div className="text-right">
                  <span className="text-[11px] font-semibold text-najdi-gold block">
                    {entry.reference_source}
                  </span>
                  <span className="text-[10px] text-najdi-muted">
                    {entry.reference_section}
                  </span>
                </div>
              </div>

              {/* Description & Possible Causes */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="bg-najdi-cream/40 p-3 rounded-lg border border-najdi-border">
                  <span className="font-bold text-najdi-dark block mb-1">Defect Description:</span>
                  <p className="text-gray-700 leading-relaxed">{entry.damage_description}</p>
                </div>
                <div className="bg-najdi-cream/40 p-3 rounded-lg border border-najdi-border">
                  <span className="font-bold text-najdi-dark block mb-1">Documented Causes (Preliminary):</span>
                  <p className="text-gray-700 leading-relaxed">{entry.possible_causes}</p>
                </div>
              </div>

              {/* Recommended Approach */}
              <div>
                <span className="text-xs font-bold text-najdi-dark uppercase tracking-wider block mb-1.5 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-najdi-green" />
                  <span>Approved Conservation Approach (طريقة التدخل والترميم)</span>
                </span>
                <div className="bg-white p-3.5 rounded-lg border border-najdi-border text-xs text-gray-800 leading-relaxed whitespace-pre-line font-normal">
                  {entry.recommended_approach}
                </div>
              </div>

              {/* Materials & Tools */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                {/* Required Materials */}
                <div className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                  <span className="font-bold text-najdi-dark flex items-center gap-1.5 mb-2">
                    <Package className="w-3.5 h-3.5 text-najdi-brown" />
                    <span>Approved Traditional Materials:</span>
                  </span>
                  <ul className="space-y-1 pl-4 list-disc text-gray-700">
                    {entry.materials_required?.map((m: string, i: number) => (
                      <li key={i}>{m}</li>
                    ))}
                  </ul>
                </div>

                {/* Required Tools */}
                <div className="p-3 bg-gray-50 rounded-lg border border-gray-200">
                  <span className="font-bold text-najdi-dark flex items-center gap-1.5 mb-2">
                    <Hammer className="w-3.5 h-3.5 text-najdi-green" />
                    <span>Traditional &amp; Calibrated Tools:</span>
                  </span>
                  <ul className="space-y-1 pl-4 list-disc text-gray-700">
                    {entry.tools_required?.map((t: string, i: number) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Precautions & Specialist Trigger */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-rose-900">
                  <span className="font-bold block mb-1 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-700" />
                    <span>Mandatory Precautions:</span>
                  </span>
                  <p>{entry.precautions}</p>
                </div>

                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-900">
                  <span className="font-bold block mb-1 flex items-center gap-1">
                    <ShieldAlert className="w-3.5 h-3.5 text-amber-700" />
                    <span>Specialist Escalation Criteria:</span>
                  </span>
                  <p>{entry.specialist_intervention_condition}</p>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="bg-white rounded-xl border border-najdi-border p-12 text-center text-xs text-najdi-muted">
            No conservation specifications matched your search query. Try searching for "tibn", "cracks", "moisture", or "plaster".
          </div>
        )}
      </div>
    </div>
  );
}

