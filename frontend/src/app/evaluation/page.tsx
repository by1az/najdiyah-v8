'use client';

import React, { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import { useLanguage } from '../../lib/LanguageContext';
import { Badge } from '../../components/Badge';
import {
  Scale,
  CheckCircle2,
  AlertTriangle,
  Layers,
  FileCheck2,
  ShieldCheck,
  RefreshCw,
  Info,
  TrendingUp,
  Sliders,
  ExternalLink
} from 'lucide-react';

function EvaluationContent() {
  const { language, isRTL } = useLanguage();
  const [metrics, setMetrics] = useState<any>(null);
  const [inspections, setInspections] = useState<any[]>([]);
  const [selectedInspectionId, setSelectedInspectionId] = useState<number | null>(null);
  const [granularBenchmark, setGranularBenchmark] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const fetchMetrics = async () => {
    try {
      setLoading(true);
      const data = await api.getEvaluationMetrics();
      setMetrics(data);

      const inspList = await api.getInspections();
      setInspections(inspList);
      if (inspList.length > 0 && !selectedInspectionId) {
        setSelectedInspectionId(inspList[0].id);
        fetchGranular(inspList[0].id);
      }
    } catch (err) {
      console.error('Failed to load evaluation metrics:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchGranular = async (id: number) => {
    try {
      const data = await api.getInspectionBenchmark(id);
      setGranularBenchmark(data);
    } catch (err) {
      console.error('Failed to load granular benchmark:', err);
    }
  };

  useEffect(() => {
    fetchMetrics();
  }, []);

  const handleSelectInsp = (id: number) => {
    setSelectedInspectionId(id);
    fetchGranular(id);
  };

  const isPending = !metrics || metrics?.evaluation_status === 'pending_specialist_ground_truth' || metrics?.precision === null;
  const hasMetrics = Boolean(metrics && metrics.evaluation_status === 'computed');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 rounded-xl border border-najdi-border shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <Scale className="w-5 h-5 text-najdi-green" />
            <h1 className="text-xl font-bold text-najdi-dark">
              {isRTL
                ? 'لوحة تقييم الدقة والمقارنة مع تقييم المختصين • معيار التحكيم الرسمي'
                : 'Benchmark Evaluation vs Specialist Ground Truth'}
            </h1>
          </div>
          <p className="text-xs text-najdi-muted mt-1">
            {isRTL
              ? 'مقارنة تجريبية دقيقة بين مخرجات الذكاء الاصطناعي وتقييم المختص التراثي: Precision, Recall, F1, IoU, ونسبة قبول المعالجة'
              : 'Empirical verification comparing AI predictions against certified specialist ground truth decisions'}
          </p>
        </div>

        <button
          onClick={fetchMetrics}
          className="inline-flex items-center gap-2 bg-najdi-cream hover:bg-najdi-sand/30 text-najdi-dark border border-najdi-border text-xs font-semibold px-3.5 py-2 rounded-lg transition-colors cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-najdi-brown ${loading ? 'animate-spin' : ''}`} />
          <span>{isRTL ? 'إعادة حساب المقاييس' : 'Recalculate Metrics'}</span>
        </button>
      </div>

      {/* Governance & Integrity Notice */}
      <div className="p-4 rounded-xl bg-amber-50/90 border border-amber-300 text-amber-950 text-xs flex items-start gap-3">
        <Info className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-bold">
            {isRTL ? 'مبدأ النزاهة العلمية في التحدي:' : 'Scientific Integrity Policy:'}
          </p>
          <p className="text-stone-700 leading-relaxed text-[11px]">
            {isRTL
              ? 'تلتزم منصة نجديّة بعدم اختراع أو عرض نسب دقة اصطناعية ثابتة لا تستند إلى تقييم حقيقي. يتم حساب مقاييس (Precision, Recall, F1, IoU) حصراً من قرارات المراجعة الفعلية المسجلة من المهندسين وأخصائيي الترميم.'
              : 'NAJDIYAH strictly prohibits presenting hardcoded or synthetic accuracy metrics. All metrics (Precision, Recall, F1, IoU) are computed dynamically from actual specialist reviews.'}
          </p>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {/* Precision */}
        <div className="bg-white p-4 rounded-xl border border-najdi-border shadow-xs">
          <span className="text-[10.5px] font-bold text-najdi-muted uppercase block">Precision</span>
          <span className="text-xl font-extrabold text-najdi-dark mt-1 block">
            {!hasMetrics || metrics?.precision === null
              ? <span className="text-amber-600 text-sm font-semibold">{isRTL ? 'قيد التقييم' : 'Pending'}</span>
              : `${Math.round(metrics.precision * 100)}%`}
          </span>
          <span className="text-[9.5px] text-stone-500 mt-1 block">{isRTL ? 'دقة تحديد التلف (TP/Pred)' : 'True positive rate'}</span>
        </div>

        {/* Recall */}
        <div className="bg-white p-4 rounded-xl border border-najdi-border shadow-xs">
          <span className="text-[10.5px] font-bold text-najdi-muted uppercase block">Recall</span>
          <span className="text-xl font-extrabold text-najdi-dark mt-1 block">
            {!hasMetrics || metrics?.recall === null
              ? <span className="text-amber-600 text-sm font-semibold">{isRTL ? 'قيد التقييم' : 'Pending'}</span>
              : `${Math.round(metrics.recall * 100)}%`}
          </span>
          <span className="text-[9.5px] text-stone-500 mt-1 block">{isRTL ? 'نسبة الاستدعاء (TP/Actual)' : 'Coverage rate'}</span>
        </div>

        {/* F1 Score */}
        <div className="bg-white p-4 rounded-xl border border-najdi-border shadow-xs">
          <span className="text-[10.5px] font-bold text-najdi-muted uppercase block">F1-Score</span>
          <span className="text-xl font-extrabold text-najdi-dark mt-1 block">
            {!hasMetrics || metrics?.f1_score === null
              ? <span className="text-amber-600 text-sm font-semibold">{isRTL ? 'قيد التقييم' : 'Pending'}</span>
              : `${Math.round(metrics.f1_score * 100)}%`}
          </span>
          <span className="text-[9.5px] text-stone-500 mt-1 block">{isRTL ? 'المتوسط التوافقي' : 'Harmonic mean'}</span>
        </div>

        {/* IoU (Intersection over Union) */}
        <div className="bg-white p-4 rounded-xl border border-najdi-border shadow-xs">
          <span className="text-[10.5px] font-bold text-najdi-muted uppercase block">IoU (تطابق الحدود)</span>
          <span className="text-xl font-extrabold text-najdi-dark mt-1 block">
            {!hasMetrics || metrics?.mean_iou === null
              ? <span className="text-amber-600 text-sm font-semibold">{isRTL ? 'قيد التقييم' : 'Pending'}</span>
              : `${Math.round(metrics.mean_iou * 100)}%`}
          </span>
          <span className="text-[9.5px] text-stone-500 mt-1 block">{isRTL ? 'تطابق مناطق التلف' : 'Spatial box overlap'}</span>
        </div>

        {/* Specialist Agreement Rate */}
        <div className="bg-white p-4 rounded-xl border border-najdi-border shadow-xs">
          <span className="text-[10.5px] font-bold text-najdi-muted uppercase block">{isRTL ? 'نسبة الاتفاق' : 'Agreement %'}</span>
          <span className="text-xl font-extrabold text-emerald-800 mt-1 block">
            {!hasMetrics || metrics?.specialist_agreement_rate === null
              ? <span className="text-amber-600 text-sm font-semibold">{isRTL ? 'قيد التقييم' : 'Pending'}</span>
              : `${Math.round(metrics.specialist_agreement_rate * 100)}%`}
          </span>
          <span className="text-[9.5px] text-stone-500 mt-1 block">{isRTL ? 'اتفاق تصنيف المختص' : 'Specialist consensus'}</span>
        </div>

        {/* Treatment Recommendation Acceptance Rate */}
        <div className="bg-white p-4 rounded-xl border border-najdi-border shadow-xs">
          <span className="text-[10.5px] font-bold text-najdi-muted uppercase block">{isRTL ? 'قبول التوصيات' : 'Treatment %'}</span>
          <span className="text-xl font-extrabold text-emerald-800 mt-1 block">
            {!metrics || metrics?.treatment_acceptance_rate === null
              ? <span className="text-amber-600 text-sm font-semibold">{isRTL ? 'قيد التقييم' : 'Pending'}</span>
              : `${Math.round(metrics.treatment_acceptance_rate * 100)}%`}
          </span>
          <span className="text-[9.5px] text-stone-500 mt-1 block">{isRTL ? 'اعتماد المواد والخطوات' : 'Protocol sign-off rate'}</span>
        </div>
      </div>

      {/* Granular Inspection Comparison Tool */}
      <div className="bg-white rounded-xl border border-najdi-border p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b pb-3">
          <div>
            <h3 className="font-bold text-sm text-najdi-dark flex items-center gap-2">
              <Sliders className="w-4 h-4 text-najdi-brown" />
              <span>{isRTL ? 'المقارنة التفصيلية لكل رصد (AI vs تقييم المختص المرجعي):' : 'Granular Defect-by-Defect Comparison'}</span>
            </h3>
            <p className="text-[11px] text-najdi-muted mt-0.5">
              {isRTL ? 'اختر فحصاً لمشاهدة مدى تطابق نوع التلف، الحدود، وملاءمة المعالجة المقترحة' : 'Inspect individual classification matches and spatial alignment'}
            </p>
          </div>

          <select
            value={selectedInspectionId || ''}
            onChange={(e) => handleSelectInsp(parseInt(e.target.value))}
            className="p-2 bg-najdi-cream border border-najdi-border rounded-lg text-xs font-semibold focus:outline-none"
          >
            {inspections.map((insp) => (
              <option key={insp.id} value={insp.id}>
                {insp.inspection_code} — {isRTL ? (insp.building?.name_ar || insp.building?.name_en) : insp.building?.name_en}
              </option>
            ))}
          </select>
        </div>

        {granularBenchmark && granularBenchmark.comparisons ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-najdi-cream text-najdi-muted uppercase tracking-wider border-b border-najdi-border">
                <tr>
                  <th className="py-2.5 px-3">#</th>
                  <th className="py-2.5 px-3">{isRTL ? 'رصد الذكاء الاصطناعي (AI)' : 'AI Prediction'}</th>
                  <th className="py-2.5 px-3">{isRTL ? 'تقييم المختص المرجعي' : 'Specialist Ground Truth'}</th>
                  <th className="py-2.5 px-3">{isRTL ? 'تطابق التصنيف' : 'Class Match'}</th>
                  <th className="py-2.5 px-3">{isRTL ? 'الأولوية المقترحة' : 'Severity'}</th>
                  <th className="py-2.5 px-3">{isRTL ? 'قرار المختص' : 'Specialist Decision'}</th>
                  <th className="py-2.5 px-3">{isRTL ? 'ملاحظات المعاينة' : 'Notes'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-najdi-border/60">
                {granularBenchmark.comparisons.map((c: any) => (
                  <tr key={c.detection_id} className="hover:bg-najdi-cream/20">
                    <td className="py-3 px-3 font-mono font-bold">{c.region_id}</td>
                    <td className="py-3 px-3 font-semibold text-stone-800">
                      {c.initial_ai_class}
                    </td>
                    <td className="py-3 px-3 font-bold text-najdi-dark">
                      {c.specialist_class}
                    </td>
                    <td className="py-3 px-3">
                      {c.class_match ? (
                        <span className="text-emerald-700 font-bold flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> {isRTL ? 'متطابق' : 'Match'}
                        </span>
                      ) : (
                        <span className="text-amber-700 font-bold flex items-center gap-1">
                          <AlertTriangle className="w-3.5 h-3.5" /> {isRTL ? 'تم تصحيحه' : 'Overridden'}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <Badge variant="severity" value={c.specialist_severity} />
                    </td>
                    <td className="py-3 px-3">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                        c.review_status === 'rejected'
                          ? 'bg-rose-100 text-rose-800 border border-rose-300'
                          : c.review_status === 'accepted'
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : 'bg-amber-100 text-amber-800 border border-amber-300'
                      }`}>
                        {c.review_status === 'rejected' ? (isRTL ? 'مرفوض' : 'Rejected') : (isRTL ? 'معتمد' : 'Approved')}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-stone-600 text-[11px]">
                      {c.specialist_notes || (isRTL ? 'مطابق للتحليل الميداني' : 'Consistent')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-8 text-center text-xs text-najdi-muted">
            {isRTL ? 'اختر فحصاً لعرض مقارنة النتائج' : 'Select an inspection to view granular evaluation data.'}
          </div>
        )}
      </div>
    </div>
  );
}

export default function SpecialistEvaluationPage() {
  return (
    <React.Suspense fallback={<div className="p-8 text-center text-xs text-najdi-muted">Loading Specialist Benchmark Evaluation...</div>}>
      <EvaluationContent />
    </React.Suspense>
  );
}
