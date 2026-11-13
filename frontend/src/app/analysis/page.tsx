'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { api } from '../../lib/api';
import { Inspection, DamageDetection } from '../../types';
import { Badge } from '../../components/Badge';
import { DamageLegend } from '../../components/DamageLegend';
import {
  ScanEye,
  ShieldCheck,
  AlertTriangle,
  FileText,
  CheckCircle2,
  Maximize2,
  Layers,
  ArrowRight,
  Info,
  Download,
  Clock
} from 'lucide-react';

function AnalysisContent() {
  const searchParams = useSearchParams();
  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [selectedInspection, setSelectedInspection] = useState<Inspection | null>(null);
  const [activeView, setActiveView] = useState<'mask' | 'original'>('mask');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadInspections() {
      try {
        setLoading(true);
        let list = await api.getInspections();

        // Check local storage for freshly submitted inspections
        if (typeof window !== 'undefined') {
          try {
            const cached = localStorage.getItem('najdiyah_latest_inspection');
            if (cached) {
              const parsed = JSON.parse(cached);
              if (parsed && parsed.id && !list.some((item) => item.id === parsed.id)) {
                list = [parsed, ...list];
              }
            }
          } catch {}
        }

        setInspections(list);

        const idParam = searchParams.get('id');
        if (idParam) {
          const match = list.find((i) => i.id === parseInt(idParam));
          if (match) setSelectedInspection(match);
          else if (list.length > 0) setSelectedInspection(list[0]);
        } else if (list.length > 0) {
          setSelectedInspection(list[0]);
        }
      } catch (err) {
        console.error('Failed to load inspections:', err);
      } finally {
        setLoading(false);
      }
    }
    loadInspections();
  }, [searchParams]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 rounded-xl border border-najdi-border shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <ScanEye className="w-5 h-5 text-najdi-green" />
            <h1 className="text-xl font-bold text-najdi-dark">
              AI Damage Detection &amp; Analysis • بَصيرة | BASEERAH &amp; مِيزان | MIZAN
            </h1>
          </div>
          <p className="text-xs text-najdi-muted mt-1">
            Pixel-level segmentation masks, preliminary severity triage, and compound hazard overlap detection
          </p>
        </div>

        {selectedInspection && (
          <div className="flex items-center gap-2">
            <a
              href={api.getReportDownloadUrl(selectedInspection.id)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 bg-najdi-cream hover:bg-najdi-sand/30 text-najdi-dark border border-najdi-border text-xs font-semibold px-3 py-2 rounded-lg transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-najdi-brown" />
              <span>Download PDF</span>
            </a>

            <Link
              href={`/review?id=${selectedInspection.id}`}
              className="inline-flex items-center gap-1.5 bg-najdi-green hover:bg-najdi-dark text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors shadow-sm"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-najdi-gold" />
              <span>Specialist Review</span>
            </Link>
          </div>
        )}
      </div>

      {/* Main Grid: Inspection Selector & Visual Inspection View */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Inspection Selector List */}
        <div className="lg:col-span-1 space-y-2.5">
          <h2 className="text-xs font-bold text-najdi-muted uppercase tracking-wider px-1">
            Inspection History ({inspections.length})
          </h2>

          {loading ? (
            <div className="p-6 text-center text-xs text-najdi-muted">Loading inspections...</div>
          ) : (
            inspections.map((insp) => {
              const isSelected = selectedInspection?.id === insp.id;
              return (
                <div
                  key={insp.id}
                  onClick={() => setSelectedInspection(insp)}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer text-left ${
                    isSelected
                      ? 'bg-najdi-cream border-najdi-green ring-1 ring-najdi-green shadow-sm'
                      : 'bg-white border-najdi-border hover:bg-najdi-cream/30'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-mono font-bold text-najdi-dark">
                      {insp.inspection_code}
                    </span>
                    <Badge variant="status" value={insp.status} />
                  </div>

                  <p className="text-xs font-bold text-najdi-dark mt-1">
                    {insp.building?.name_en || 'At-Turaif Wall'}
                  </p>
                  <span className="text-[10px] text-najdi-muted block mt-0.5">
                    {insp.created_at?.slice(0, 16)} • {insp.detections?.length || 0} Detections
                  </span>
                </div>
              );
            })
          )}
        </div>

        {/* Inspection Details & Visual Masks */}
        <div className="lg:col-span-3 space-y-6">
          {selectedInspection ? (
            <>
              {/* Image View Panel */}
              <div className="bg-white rounded-xl border border-najdi-border overflow-hidden shadow-sm">
                <div className="flex items-center justify-between px-5 py-3 border-b border-najdi-border bg-najdi-cream/50">
                  <div className="flex items-center gap-2 text-xs font-semibold text-najdi-dark">
                    <Layers className="w-4 h-4 text-najdi-green" />
                    <span>Visual Analysis View:</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setActiveView('mask')}
                      className={`text-xs font-semibold px-3 py-1.5 rounded-md transition-colors ${
                        activeView === 'mask'
                          ? 'bg-najdi-green text-white shadow-sm'
                          : 'bg-white text-najdi-dark border border-najdi-border hover:bg-najdi-cream'
                      }`}
                    >
                      AI Segmentation Overlay
                    </button>
                    <button
                      onClick={() => setActiveView('original')}
                      className={`text-xs font-semibold px-3 py-1.5 rounded-md transition-colors ${
                        activeView === 'original'
                          ? 'bg-najdi-green text-white shadow-sm'
                          : 'bg-white text-najdi-dark border border-najdi-border hover:bg-najdi-cream'
                      }`}
                    >
                      Privacy-Processed Original
                    </button>
                  </div>
                </div>

                <div className="relative bg-black/95 flex items-center justify-center min-h-[380px] p-2">
                  {activeView === 'mask' ? (
                    selectedInspection.detections?.[0]?.mask_path ? (
                      <img
                        src={
                          selectedInspection.detections[0].mask_path.startsWith('data:') ||
                          selectedInspection.detections[0].mask_path.startsWith('http')
                            ? selectedInspection.detections[0].mask_path
                            : `/storage/${selectedInspection.detections[0].mask_path.split(/[/\\]/).pop()}`
                        }
                        alt="Segmentation Overlay"
                        className="max-h-[500px] w-auto object-contain rounded"
                      />
                    ) : (
                      <div className="text-gray-400 text-xs">No segmentation mask generated.</div>
                    )
                  ) : selectedInspection.privacy_image_path ? (
                    <img
                      src={
                        selectedInspection.privacy_image_path.startsWith('data:') ||
                        selectedInspection.privacy_image_path.startsWith('http')
                          ? selectedInspection.privacy_image_path
                          : `/storage/${selectedInspection.privacy_image_path.split(/[/\\]/).pop()}`
                      }
                      alt="Privacy-Anonymized Photo"
                      className="max-h-[500px] w-auto object-contain rounded"
                    />
                  ) : (
                    <div className="text-gray-400 text-xs">No photograph available.</div>
                  )}

                  <div className="absolute top-4 left-4 bg-najdi-dark/80 backdrop-blur-sm text-white border border-white/20 text-[10px] font-medium px-2.5 py-1 rounded-full flex items-center gap-1.5 shadow">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    <span>سِتْر | SITR: PDPL Privacy Filter Active ({selectedInspection.faces_detected_count} faces anonymized)</span>
                  </div>
                </div>

                <div className="px-5 py-3 border-t border-najdi-border bg-najdi-cream/30 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-4">
                    <span>
                      <b className="text-najdi-dark">Quality Score (مِعْيار | MI’YAR):</b>{' '}
                      <span className="text-emerald-700 font-bold">{selectedInspection.quality_score ?? 90}/100</span>
                    </span>
                    <span>
                      <b className="text-najdi-dark">Classification:</b>{' '}
                      <Badge variant="quality" value={selectedInspection.quality_classification || 'Acceptable'} />
                    </span>
                  </div>

                  <span className="text-najdi-muted text-[11px]">
                    Workflow Status: <b>{selectedInspection.status}</b>
                  </span>
                </div>
              </div>

              {/* Quantitative Table */}
              <div className="bg-white rounded-xl border border-najdi-border p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-najdi-dark uppercase tracking-wider flex items-center gap-2">
                    <span>Quantitative Damage Inventory</span>
                    <span className="text-xs font-normal text-najdi-muted">
                      ({selectedInspection.detections?.length || 0} defects analyzed)
                    </span>
                  </h3>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-najdi-cream text-najdi-muted uppercase tracking-wider border-b border-najdi-border">
                      <tr>
                        <th className="py-2.5 px-3">#</th>
                        <th className="py-2.5 px-3">Damage Category</th>
                        <th className="py-2.5 px-3">Confidence</th>
                        <th className="py-2.5 px-3">Affected Surface Area</th>
                        <th className="py-2.5 px-3">Estimated Metric</th>
                        <th className="py-2.5 px-3">Preliminary Severity</th>
                        <th className="py-2.5 px-3">Verification</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-najdi-border/60">
                      {selectedInspection.detections?.map((d, idx) => (
                        <tr key={d.id} className="hover:bg-najdi-cream/30">
                          <td className="py-3 px-3 font-mono">{idx + 1}</td>
                          <td className="py-3 px-3 font-bold text-najdi-dark">
                            <Badge variant="category" value={d.damage_class} />
                            {d.is_uncertain && (
                              <span className="block text-[10px] text-amber-700 font-normal mt-0.5">
                                Optical Indicator • Specialist validation needed
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 font-semibold text-gray-700">
                            {Math.round(d.confidence * 100)}%
                          </td>
                          <td className="py-3 px-3 font-semibold text-najdi-dark">
                            {d.affected_area_percentage}% of frame
                          </td>
                          <td className="py-3 px-3 text-najdi-muted">
                            {d.estimated_crack_length_cm ? `~${d.estimated_crack_length_cm} cm length` : 'Area Surface'}
                          </td>
                          <td className="py-3 px-3">
                            <Badge variant="severity" value={d.preliminary_severity} />
                          </td>
                          <td className="py-3 px-3">
                            {d.specialist_corrected ? (
                              <span className="text-emerald-700 font-semibold flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3" /> Specialist Verified
                              </span>
                            ) : (
                              <span className="text-najdi-muted text-[10px]">Preliminary AI</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Traceable Conservation Guidance Cards */}
              <div className="bg-white rounded-xl border border-najdi-border p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-najdi-dark uppercase tracking-wider flex items-center gap-2">
                    <FileText className="w-4 h-4 text-najdi-green" />
                    <span>Documented Conservation Guidance • رِواق | RIWAQ (UNESCO Citations)</span>
                  </h3>
                </div>

                <div className="space-y-3">
                  {selectedInspection.recommendations?.map((r) => {
                    const materials = typeof r.materials_required === 'string' && r.materials_required.startsWith('[')
                      ? JSON.parse(r.materials_required)
                      : [r.materials_required];

                    return (
                      <div key={r.id} className="p-4 rounded-lg border border-najdi-border bg-najdi-cream/20 space-y-2 text-xs">
                        <div className="flex items-start justify-between">
                          <div>
                            <span className="font-bold text-sm text-najdi-dark">{r.damage_class}</span>
                            <span className="block text-[11px] text-najdi-gold font-semibold mt-0.5">
                              {r.reference_source} ({r.reference_section})
                            </span>
                          </div>
                          {r.approved_by_specialist ? (
                            <span className="bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded">
                              Approved Protocol
                            </span>
                          ) : (
                            <span className="bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-semibold px-2 py-0.5 rounded">
                              Pending Specialist Sign-Off
                            </span>
                          )}
                        </div>

                        <div>
                          <span className="font-bold text-najdi-dark block">Recommended Approach:</span>
                          <p className="text-gray-700 mt-0.5 whitespace-pre-line">{r.recommended_approach}</p>
                        </div>

                        <div>
                          <span className="font-bold text-najdi-dark block">Approved Earthen Materials:</span>
                          <p className="text-gray-700 mt-0.5">{materials.join(', ')}</p>
                        </div>

                        <div className="p-2.5 bg-rose-50 border border-rose-200 rounded text-rose-900">
                          <span className="font-bold block">Mandatory Precaution:</span>
                          <p className="mt-0.5">{r.precautions}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <div className="bg-white rounded-xl border border-najdi-border p-12 text-center text-xs text-najdi-muted">
              Select an inspection to view multi-agent analysis and segmentation masks.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AnalysisPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-najdi-muted">Loading AI Analysis...</div>}>
      <AnalysisContent />
    </Suspense>
  );
}
