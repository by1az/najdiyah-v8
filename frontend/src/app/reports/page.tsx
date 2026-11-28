'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '../../lib/api';
import { Inspection, Building } from '../../types';
import { Badge } from '../../components/Badge';
import {
  FileText,
  Download,
  Printer,
  ShieldCheck,
  CheckCircle2,
  Clock,
  ArrowRight,
  Search,
  Filter
} from 'lucide-react';

export default function ReportsAnalyticsPage() {
  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [filterStatus, setFilterStatus] = useState<string>('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadReports() {
      try {
        setLoading(true);
        const list = await api.getInspections(filterStatus || undefined);
        setInspections(list);
      } catch (err) {
        console.error('Failed to load reports:', err);
      } finally {
        setLoading(false);
      }
    }
    loadReports();
  }, [filterStatus]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-5 rounded-xl border border-najdi-border shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-najdi-green" />
            <h1 className="text-xl font-bold text-najdi-dark">
              Conservation Reports &amp; Institutional Documentation (التقارير والتوثيق)
            </h1>
          </div>
          <p className="text-xs text-najdi-muted mt-1">
            Exportable institutional PDF reports conforming to UNESCO World Heritage documentation guidelines
          </p>
        </div>

        {inspections.length > 0 && (
          <a
            href="#"
            onClick={(e) => { e.preventDefault(); api.downloadReport(inspections[0].id).catch((err) => alert(err.message)); }}
            className="inline-flex items-center gap-2 bg-najdi-green hover:bg-najdi-dark text-white font-semibold text-xs px-4 py-2 rounded-lg transition-colors shadow-sm"
          >
            <Download className="w-4 h-4 text-najdi-gold" />
            <span>Download Latest Inspection Report (PDF)</span>
          </a>
        )}
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-najdi-border shadow-sm flex flex-wrap items-center justify-between gap-4 text-xs">
        <div className="flex items-center gap-3">
          <Filter className="w-4 h-4 text-najdi-brown" />
          <span className="font-bold text-najdi-dark">Filter Reports by Status:</span>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="p-2 bg-najdi-cream rounded-lg border border-najdi-border text-xs focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="Approved">Approved Reports Only</option>
            <option value="Specialist Review">Pending Specialist Review</option>
            <option value="Completed">Completed</option>
          </select>
        </div>

        <div className="text-najdi-muted">
          Showing <b>{inspections.length}</b> generated preservation dossiers
        </div>
      </div>

      {/* Reports Table */}
      <div className="bg-white rounded-xl border border-najdi-border p-5 shadow-sm space-y-4">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-najdi-cream text-najdi-muted uppercase tracking-wider border-b border-najdi-border">
              <tr>
                <th className="py-2.5 px-3">Inspection Code</th>
                <th className="py-2.5 px-3">Heritage Monument</th>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Quality Gate</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Detections</th>
                <th className="py-2.5 px-3 text-right">PDF Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-najdi-border/60">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-najdi-muted">
                    Loading reports...
                  </td>
                </tr>
              ) : inspections.length > 0 ? (
                inspections.map((insp) => (
                  <tr key={insp.id} className="hover:bg-najdi-cream/30 transition-colors">
                    <td className="py-3 px-3 font-mono font-bold text-najdi-dark">
                      {insp.inspection_code}
                    </td>
                    <td className="py-3 px-3">
                      <span className="font-bold text-najdi-dark block">
                        {insp.building?.name_en || 'At-Turaif Wall'}
                      </span>
                      <span className="text-[10px] text-najdi-brown">
                        {insp.building?.name_ar || 'جدار تراثي'}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-najdi-muted">
                      {insp.created_at?.slice(0, 10)}
                    </td>
                    <td className="py-3 px-3">
                      <Badge variant="quality" value={insp.quality_classification || 'Acceptable'} />
                    </td>
                    <td className="py-3 px-3">
                      <Badge variant="status" value={insp.status} />
                    </td>
                    <td className="py-3 px-3 font-semibold text-gray-700">
                      {insp.detections?.length || 0} defects
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={`/analysis?id=${insp.id}`}
                          className="text-najdi-green hover:underline font-semibold"
                        >
                          View
                        </Link>
                        <span className="text-gray-300">|</span>
                        <a
                          href="#"
                          onClick={(e) => { e.preventDefault(); api.downloadReport(insp.id).catch((err) => alert(err.message)); }}
                          className="inline-flex items-center gap-1 text-najdi-brown hover:text-amber-900 font-bold"
                        >
                          <Download className="w-3 h-3" />
                          <span>PDF</span>
                        </a>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-najdi-muted">
                    No inspection records found matching criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

