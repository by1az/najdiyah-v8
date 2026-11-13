'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { api } from '../../lib/api';
import { Inspection, DamageDetection, AuditLog } from '../../types';
import { Badge } from '../../components/Badge';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RotateCcw,
  FileText,
  ShieldCheck,
  UserCheck,
  Clock,
  Edit3,
  History,
  Download
} from 'lucide-react';

function ReviewContent() {
  const searchParams = useSearchParams();

  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [selectedInspection, setSelectedInspection] = useState<Inspection | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [specialistNotes, setSpecialistNotes] = useState('');
  const [submittingAction, setSubmittingAction] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [editableDetections, setEditableDetections] = useState<DamageDetection[]>([]);

  const loadData = async () => {
    try {
      const list = await api.getInspections();
      setInspections(list);

      const idParam = searchParams.get('id');
      let target: Inspection | null = null;
      if (idParam) {
        target = list.find((i) => i.id === parseInt(idParam)) || null;
      }
      if (!target && list.length > 0) {
        target = list.find((i) => i.status === 'Specialist Review') || list[0];
      }

      if (target) {
        setSelectedInspection(target);
        setEditableDetections(JSON.parse(JSON.stringify(target.detections || [])));
        setSpecialistNotes(target.specialist_review_notes || '');
      }

      const logs = await api.getAuditLogs();
      setAuditLogs(logs);
    } catch (err) {
      console.error('Failed to load review data:', err);
    }
  };

  useEffect(() => {
    loadData();
  }, [searchParams]);

  const handleSelectInspection = (insp: Inspection) => {
    setSelectedInspection(insp);
    setEditableDetections(JSON.parse(JSON.stringify(insp.detections || [])));
    setSpecialistNotes(insp.specialist_review_notes || '');
    setSuccessMsg(null);
  };

  const handleDetectionChange = (index: number, field: string, val: any) => {
    const updated = [...editableDetections];
    updated[index] = { ...updated[index], [field]: val, specialist_corrected: true };
    setEditableDetections(updated);
  };

  const handleReviewAction = async (action: 'approve' | 'reject' | 'request_inspection') => {
    if (!selectedInspection) return;

    try {
      setSubmittingAction(true);
      setSuccessMsg(null);

      const res = await api.submitReview(
        selectedInspection.id,
        action,
        specialistNotes,
        editableDetections
      );

      setSuccessMsg(`Inspection ${selectedInspection.inspection_code} has been marked as ${res.new_status}!`);
      await loadData();
    } catch (err: any) {
      alert(`Review action failed: ${err.message}`);
    } finally {
      setSubmittingAction(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 rounded-xl border border-najdi-border shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-najdi-green" />
            <h1 className="text-xl font-bold text-najdi-dark">
              Specialist Review &amp; Official Approval • إتْقان | ITQAN (وكيل مراجعة المختص)
            </h1>
          </div>
          <p className="text-xs text-najdi-muted mt-1">
            Heritage conservation expert validation, classification overrides, recommendation sign-off, and immutable audit logging
          </p>
        </div>

        {selectedInspection && (
          <a
            href={api.getReportDownloadUrl(selectedInspection.id)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 bg-najdi-cream hover:bg-najdi-sand/30 text-najdi-dark border border-najdi-border text-xs font-semibold px-3 py-2 rounded-lg transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-najdi-brown" />
            <span>Generate Official PDF</span>
          </a>
        )}
      </div>

      {successMsg && (
        <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-xl text-xs text-emerald-900 flex items-center gap-2 font-medium">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Inspection Selector */}
        <div className="lg:col-span-1 space-y-2.5">
          <h2 className="text-xs font-bold text-najdi-muted uppercase tracking-wider px-1">
            Review Queue ({inspections.length})
          </h2>

          {inspections.map((insp) => {
            const isSelected = selectedInspection?.id === insp.id;
            return (
              <div
                key={insp.id}
                onClick={() => handleSelectInspection(insp)}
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
                  {insp.building?.name_en || 'At-Turaif Monument'}
                </p>
                <span className="text-[10px] text-najdi-muted block mt-0.5">
                  {insp.created_at?.slice(0, 16)} • {insp.detections?.length || 0} Detections
                </span>
              </div>
            );
          })}
        </div>

        {/* Specialist Review Workspace */}
        <div className="lg:col-span-3 space-y-6">
          {selectedInspection ? (
            <>
              {/* Evidence Review Box */}
              <div className="bg-white rounded-xl border border-najdi-border p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-najdi-border">
                  <div>
                    <span className="text-[10px] font-mono font-bold bg-najdi-green/10 text-najdi-green px-2 py-0.5 rounded">
                      {selectedInspection.inspection_code}
                    </span>
                    <h2 className="text-base font-bold text-najdi-dark mt-1">
                      {selectedInspection.building?.name_en}
                    </h2>
                    <span className="text-xs text-najdi-brown font-semibold block">
                      {selectedInspection.building?.name_ar}
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="text-xs text-najdi-muted block">Workflow Status:</span>
                    <Badge variant="status" value={selectedInspection.status} />
                  </div>
                </div>

                {/* Photo & Mask Side-by-Side */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <span className="text-xs font-bold text-najdi-dark block">
                      Figure A: Privacy-Anonymized Photograph
                    </span>
                    <div className="h-48 bg-black/90 rounded-lg overflow-hidden flex items-center justify-center">
                      {selectedInspection.privacy_image_path ? (
                        <img
                          src={`/storage/${selectedInspection.privacy_image_path.split(/[/\\]/).pop()}`}
                          alt="Anonymized Wall"
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <span className="text-gray-400 text-xs">No photograph</span>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-xs font-bold text-najdi-dark block">
                      Figure B: AI Multi-class Detection Mask
                    </span>
                    <div className="h-48 bg-black/90 rounded-lg overflow-hidden flex items-center justify-center">
                      {selectedInspection.detections?.[0]?.mask_path ? (
                        <img
                          src={`/storage/${selectedInspection.detections[0].mask_path.split(/[/\\]/).pop()}`}
                          alt="Detection Mask"
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <span className="text-gray-400 text-xs">No segmentation mask</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Specialist Damage Override Table */}
              <div className="bg-white rounded-xl border border-najdi-border p-5 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-najdi-dark uppercase tracking-wider flex items-center gap-2">
                    <Edit3 className="w-4 h-4 text-najdi-brown" />
                    <span>Specialist Classification &amp; Severity Overrides</span>
                  </h3>
                  <span className="text-[11px] text-najdi-muted">
                    Edit AI detections directly before final sign-off
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-najdi-cream text-najdi-muted uppercase tracking-wider border-b border-najdi-border">
                      <tr>
                        <th className="py-2.5 px-3">#</th>
                        <th className="py-2.5 px-3">Damage Classification</th>
                        <th className="py-2.5 px-3">Severity Priority</th>
                        <th className="py-2.5 px-3">Specialist Assessment Notes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-najdi-border/60">
                      {editableDetections.map((d, idx) => (
                        <tr key={d.id} className="hover:bg-najdi-cream/20">
                          <td className="py-3 px-3 font-mono">{idx + 1}</td>
                          <td className="py-3 px-3">
                            <select
                              value={d.damage_class}
                              onChange={(e) => handleDetectionChange(idx, 'damage_class', e.target.value)}
                              className="text-xs p-1.5 bg-white border border-najdi-border rounded font-semibold focus:outline-none"
                            >
                              <option value="Cracks">Cracks</option>
                              <option value="Visible Moisture Indicator">Visible Moisture Indicator</option>
                              <option value="Erosion">Erosion</option>
                              <option value="Loss of Earthen Material">Loss of Earthen Material</option>
                              <option value="Surface Coating Deterioration">Surface Coating Deterioration</option>
                            </select>
                          </td>
                          <td className="py-3 px-3">
                            <select
                              value={d.preliminary_severity}
                              onChange={(e) => handleDetectionChange(idx, 'preliminary_severity', e.target.value)}
                              className="text-xs p-1.5 bg-white border border-najdi-border rounded font-semibold focus:outline-none"
                            >
                              <option value="Low">Low</option>
                              <option value="Moderate">Moderate</option>
                              <option value="High">High</option>
                              <option value="Critical / Urgent Review Required">Critical / Urgent</option>
                            </select>
                          </td>
                          <td className="py-3 px-3">
                            <input
                              type="text"
                              value={d.specialist_notes || ''}
                              onChange={(e) => handleDetectionChange(idx, 'specialist_notes', e.target.value)}
                              placeholder="e.g. Verified hair-line crack in outer mud render..."
                              className="w-full text-xs p-1.5 bg-white border border-najdi-border rounded focus:outline-none"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Professional Notes & Action Stamp */}
              <div className="bg-white rounded-xl border border-najdi-border p-5 shadow-sm space-y-4">
                <div>
                  <label className="block text-xs font-bold text-najdi-dark uppercase tracking-wider mb-1.5">
                    Lead Conservator Assessment &amp; Final Recommendations
                  </label>
                  <textarea
                    rows={3}
                    value={specialistNotes}
                    onChange={(e) => setSpecialistNotes(e.target.value)}
                    placeholder="Enter formal technical conservation remarks, adherence to UNESCO At-Turaif standards, or rationale for requested re-inspection..."
                    className="w-full text-xs p-3 bg-najdi-cream rounded-lg border border-najdi-border focus:ring-1 focus:ring-najdi-green focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    onClick={() => handleReviewAction('approve')}
                    disabled={submittingAction}
                    className="flex-1 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs py-2.5 px-4 rounded-lg flex items-center justify-center gap-1.5 transition-colors shadow-sm disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-200" />
                    <span>Approve Conservation Plan</span>
                  </button>

                  <button
                    onClick={() => handleReviewAction('request_inspection')}
                    disabled={submittingAction}
                    className="flex-1 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs py-2.5 px-4 rounded-lg flex items-center justify-center gap-1.5 transition-colors shadow-sm disabled:opacity-50"
                  >
                    <AlertTriangle className="w-4 h-4 text-amber-200" />
                    <span>Request Additional Inspection</span>
                  </button>

                  <button
                    onClick={() => handleReviewAction('reject')}
                    disabled={submittingAction}
                    className="flex-1 bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs py-2.5 px-4 rounded-lg flex items-center justify-center gap-1.5 transition-colors shadow-sm disabled:opacity-50"
                  >
                    <XCircle className="w-4 h-4 text-rose-200" />
                    <span>Reject Findings</span>
                  </button>
                </div>
              </div>

              {/* Complete Immutable Audit Trail */}
              <div className="bg-white rounded-xl border border-najdi-border p-5 shadow-sm space-y-3">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-najdi-green" />
                  <h3 className="text-xs font-bold text-najdi-dark uppercase tracking-wider">
                    Immutable Audit Trail &amp; Verification History
                  </h3>
                </div>

                <div className="divide-y divide-najdi-border/60">
                  {auditLogs.slice(0, 5).map((log) => (
                    <div key={log.id} className="py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-bold text-najdi-dark">{log.action}</span>
                        <span className="text-[11px] text-najdi-muted block mt-0.5">
                          Performed by: <b>{log.performed_by}</b> • {log.remarks || 'Standard workflow transition'}
                        </span>
                      </div>
                      <span className="font-mono text-[10px] text-gray-500">
                        {log.timestamp?.slice(0, 16)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="bg-white rounded-xl border border-najdi-border p-12 text-center text-xs text-najdi-muted">
              Select an inspection from the review queue to begin specialist verification.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function SpecialistReviewPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-najdi-muted">Loading Specialist Review...</div>}>
      <ReviewContent />
    </Suspense>
  );
}
