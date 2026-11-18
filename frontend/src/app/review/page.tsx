'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { api } from '../../lib/api';
import { Inspection, DamageDetection, AuditLog, ConservationRecommendation } from '../../types';
import { Badge } from '../../components/Badge';
import { useLanguage } from '../../lib/LanguageContext';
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
  Download,
  PlusCircle,
  Trash2,
  Check,
  X,
  Layers,
  Wrench,
  Package,
  Sparkles
} from 'lucide-react';

const CHALLENGE_CLASSES = [
  { id: 'Cracks', nameAr: 'التشققات والشروخ (أحمر)', hex: '#E63946' },
  { id: 'Surface Coating Deterioration', nameAr: 'تساقط الطلاء أو الطبقات السطحية (برتقالي)', hex: '#F97316' },
  { id: 'Visible Moisture Indicator', nameAr: 'آثار الرطوبة على الجدران (أزرق)', hex: '#2563EB' },
  { id: 'Erosion', nameAr: 'التآكل أو التفتت السطحي (بنفسجي)', hex: '#9333EA' },
  { id: 'Loss of Earthen Material', nameAr: 'تدهور وتجويف المادة الطينية (بنفسجي غامق)', hex: '#7C3AED' }
];

function ReviewContent() {
  const searchParams = useSearchParams();
  const { language, isRTL } = useLanguage();

  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [selectedInspection, setSelectedInspection] = useState<Inspection | null>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [specialistNotes, setSpecialistNotes] = useState('');
  const [submittingAction, setSubmittingAction] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Editable detections & recommendations
  const [editableDetections, setEditableDetections] = useState<DamageDetection[]>([]);
  const [editableRecs, setEditableRecs] = useState<ConservationRecommendation[]>([]);

  // Manual defect addition modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [newDefectClass, setNewDefectClass] = useState('Cracks');
  const [newDefectSeverity, setNewDefectSeverity] = useState<'Low' | 'Moderate' | 'High' | 'Critical / Urgent Review Required'>('Moderate');
  const [newDefectZone, setNewDefectZone] = useState('الجزء الأوسط (بدن الجدار)');
  const [newDefectNotes, setNewDefectNotes] = useState('');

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
        setEditableRecs(JSON.parse(JSON.stringify(target.recommendations || [])));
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
    setEditableRecs(JSON.parse(JSON.stringify(insp.recommendations || [])));
    setSpecialistNotes(insp.specialist_review_notes || '');
    setSuccessMsg(null);
  };

  // Modify individual detection field
  const handleDetectionChange = (index: number, field: string, val: any) => {
    const updated = [...editableDetections];
    updated[index] = {
      ...updated[index],
      [field]: val,
      specialist_corrected: true,
      review_status: field === 'review_status' ? val : (updated[index].review_status === 'rejected' ? 'rejected' : 'modified')
    };
    setEditableDetections(updated);
  };

  // Quick Accept
  const handleQuickAccept = (index: number) => {
    const updated = [...editableDetections];
    updated[index] = { ...updated[index], review_status: 'accepted', specialist_corrected: true };
    setEditableDetections(updated);
  };

  // Quick Reject
  const handleQuickReject = (index: number) => {
    const updated = [...editableDetections];
    updated[index] = { ...updated[index], review_status: 'rejected', specialist_corrected: true };
    setEditableDetections(updated);
  };

  // Add new defect manual region
  const handleAddNewDefect = () => {
    const newId = -(Date.now() % 10000); // temporary negative ID for new manual detection
    const newRegionId = `D-EXP-${editableDetections.length + 1}`;
    const newDet: DamageDetection = {
      id: newId,
      inspection_id: selectedInspection?.id || 0,
      damage_class: newDefectClass,
      confidence: 1.0,
      bbox: JSON.stringify([100, 100, 150, 150]),
      affected_area_percentage: 1.2,
      estimated_crack_length_cm: newDefectClass === 'Cracks' ? 30.0 : undefined,
      preliminary_severity: newDefectSeverity,
      is_uncertain: false,
      specialist_corrected: true,
      specialist_notes: newDefectNotes || 'رصد يدوي مضاف بواسطة المختص التراثي أثناء الفحص الميداني',
      region_id: newRegionId,
      analytical_zone: newDefectZone,
      initial_ai_class: 'None (Manual Specialist Discovery)',
      initial_severity: newDefectSeverity,
      review_status: 'accepted',
      created_at: new Date().toISOString()
    };

    setEditableDetections([...editableDetections, newDet]);
    setShowAddModal(false);
    setNewDefectNotes('');
  };

  // Submit full review action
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

      const actionText = action === 'approve'
        ? (isRTL ? 'تم اعتماد التقرير وخطة التدخل بنجاح وتوثيقها في سجل التدقيق غير القابل للتعديل' : 'Approved and committed to immutable audit log')
        : action === 'reject'
        ? (isRTL ? 'تم رفض النتائج وإعادتها للفحص' : 'Rejected inspection findings')
        : (isRTL ? 'تم طلب فحص ميداني إضافي وإعادة تصوير' : 'Requested additional field re-inspection');

      setSuccessMsg(`${actionText} [${selectedInspection.inspection_code}]`);
      await loadData();
    } catch (err: any) {
      alert(`Review action failed: ${err.message}`);
    } finally {
      setSubmittingAction(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-5 rounded-xl border border-najdi-border shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-najdi-green" />
            <h1 className="text-xl font-bold text-najdi-dark">
              {isRTL
                ? 'استوديو مراجعة المختص والاعتماد النهائي • إتْقان | ITQAN'
                : 'Specialist Review & Official Approval • ITQAN'}
            </h1>
          </div>
          <p className="text-xs text-najdi-muted mt-1">
            {isRTL
              ? 'حوكمة قرارات الترميم: قبول الرصد، رفض الإنذارات الخاطئة، تعديل الحدود والتصنيف، إضافة مناطق جديدة، واعتماد المواد والأدوات'
              : 'Heritage specialist governance: accept, reject false alarms, override bounds/classes, add manual regions, and sign off reports'}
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
            <span>{isRTL ? 'إصدار التقرير الهندسي المعتمد (PDF)' : 'Generate Official PDF'}</span>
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
            {isRTL ? `طابور المراجعة الهندسية (${inspections.length})` : `Review Queue (${inspections.length})`}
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
                  {isRTL ? (insp.building?.name_ar || insp.building?.name_en) : (insp.building?.name_en || 'At-Turaif Monument')}
                </p>
                <span className="text-[10px] text-najdi-muted block mt-0.5">
                  {insp.created_at?.slice(0, 16)} • {insp.detections?.length || 0} {isRTL ? 'مناطق تلف' : 'Detections'}
                </span>
              </div>
            );
          })}
        </div>

        {/* Specialist Workspace */}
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
                      {isRTL ? selectedInspection.building?.name_ar : selectedInspection.building?.name_en}
                    </h2>
                    <span className="text-xs text-najdi-brown font-semibold block">
                      {isRTL ? selectedInspection.building?.name_en : selectedInspection.building?.name_ar}
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="text-xs text-najdi-muted block">{isRTL ? 'حالة الاعتماد:' : 'Workflow Status:'}</span>
                    <Badge variant="status" value={selectedInspection.status} />
                  </div>
                </div>

                {/* Photo & Overlaid Damage Canvas */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <span className="text-xs font-bold text-najdi-dark block">
                      {isRTL ? 'شكل 1: صورة الواجهة مع حماية الخصوصية (سِتْر)' : 'Figure A: Privacy-Anonymized Photo'}
                    </span>
                    <div className="h-52 bg-stone-950 rounded-lg overflow-hidden flex items-center justify-center p-1">
                      {selectedInspection.privacy_image_path ? (
                        <img
                          src={
                            selectedInspection.privacy_image_path.startsWith('data:') || selectedInspection.privacy_image_path.startsWith('http')
                              ? selectedInspection.privacy_image_path
                              : `/storage/${selectedInspection.privacy_image_path.split(/[/\\]/).pop()}`
                          }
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
                      {isRTL ? 'شكل 2: خريطة تقسيم التلف المعتمدة (بَصيرة)' : 'Figure B: AI Multi-class Detection Mask'}
                    </span>
                    <div className="h-52 bg-stone-950 rounded-lg overflow-hidden flex items-center justify-center p-1">
                      {selectedInspection.detections?.[0]?.mask_path ? (
                        <img
                          src={
                            selectedInspection.detections[0].mask_path.startsWith('data:') || selectedInspection.detections[0].mask_path.startsWith('http')
                              ? selectedInspection.detections[0].mask_path
                              : `/storage/${selectedInspection.detections[0].mask_path.split(/[/\\]/).pop()}`
                          }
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

              {/* Specialist Detections Review & Override Table */}
              <div className="bg-white rounded-xl border border-najdi-border p-5 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-najdi-dark uppercase tracking-wider flex items-center gap-2">
                      <Edit3 className="w-4 h-4 text-najdi-brown" />
                      <span>{isRTL ? 'جدول مراجعة واعتماد وتعديل مناطق التلف' : 'Specialist Classification & Decision Table'}</span>
                    </h3>
                    <p className="text-[11px] text-najdi-muted mt-0.5">
                      {isRTL
                        ? 'يمكن للمختص قبول الرصد، رفضه كإنذار خاطئ، تعديل تصنيف التلف أو أبعاده، أو إضافة منطقة تلف جديدة يدوياً'
                        : 'Review, accept, reject false alarms, adjust damage classes, or add new manual detections'}
                    </p>
                  </div>

                  <button
                    onClick={() => setShowAddModal(true)}
                    className="inline-flex items-center gap-1.5 bg-najdi-dark hover:bg-stone-800 text-white text-xs font-bold px-3 py-2 rounded-lg transition-colors shadow-xs"
                  >
                    <PlusCircle className="w-3.5 h-3.5 text-najdi-gold" />
                    <span>{isRTL ? 'إضافة منطقة تلف يدوياً (فاتت النموذج)' : '+ Add Manual Detection'}</span>
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-najdi-cream text-najdi-muted uppercase tracking-wider border-b border-najdi-border">
                      <tr>
                        <th className="py-2.5 px-3">#</th>
                        <th className="py-2.5 px-3">{isRTL ? 'النتيجة الأولية للذكاء الاصطناعي' : 'Initial AI Prediction'}</th>
                        <th className="py-2.5 px-3">{isRTL ? 'التصنيف المعتمد من المختص' : 'Specialist Classification'}</th>
                        <th className="py-2.5 px-3">{isRTL ? 'أولوية التدخل' : 'Severity'}</th>
                        <th className="py-2.5 px-3">{isRTL ? 'ملاحظات المختص الميداني' : 'Specialist Assessment Notes'}</th>
                        <th className="py-2.5 px-3">{isRTL ? 'قرار المختص' : 'Decision Status'}</th>
                        <th className="py-2.5 px-3">{isRTL ? 'إجراء فوري' : 'Action'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-najdi-border/60">
                      {editableDetections.map((d, idx) => {
                        const isRejected = d.review_status === 'rejected';
                        const isAccepted = d.review_status === 'accepted';
                        const isModified = d.review_status === 'modified';
                        const regionTag = d.region_id || `D-${idx + 1 < 10 ? '0' : ''}${idx + 1}`;

                        return (
                          <tr
                            key={d.id}
                            className={`transition-colors ${
                              isRejected
                                ? 'bg-rose-50/60 opacity-60'
                                : isAccepted
                                ? 'bg-emerald-50/30'
                                : 'hover:bg-najdi-cream/20'
                            }`}
                          >
                            <td className="py-3 px-3 font-mono font-bold text-najdi-dark">{regionTag}</td>

                            {/* Initial AI prediction */}
                            <td className="py-3 px-3">
                              <span className="font-semibold text-stone-700 block text-[11.5px]">
                                {d.initial_ai_class || d.damage_class}
                              </span>
                              <span className="text-[10px] text-najdi-muted">
                                {d.initial_ai_class?.includes('None') ? 'لم يكتشفه النموذج' : `${Math.round(d.confidence * 100)}% ثقة`}
                              </span>
                            </td>

                            {/* Specialist Classification Override */}
                            <td className="py-3 px-3">
                              <select
                                value={d.damage_class}
                                disabled={isRejected}
                                onChange={(e) => handleDetectionChange(idx, 'damage_class', e.target.value)}
                                className="text-xs p-1.5 bg-white border border-najdi-border rounded font-semibold focus:outline-none w-full max-w-[200px]"
                              >
                                {CHALLENGE_CLASSES.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.nameAr}
                                  </option>
                                ))}
                              </select>
                            </td>

                            {/* Severity Priority Override */}
                            <td className="py-3 px-3">
                              <select
                                value={d.preliminary_severity}
                                disabled={isRejected}
                                onChange={(e) => handleDetectionChange(idx, 'preliminary_severity', e.target.value)}
                                className="text-xs p-1.5 bg-white border border-najdi-border rounded font-semibold focus:outline-none"
                              >
                                <option value="Low">{isRTL ? 'منخفضة (Low)' : 'Low'}</option>
                                <option value="Moderate">{isRTL ? 'متوسطة (Moderate)' : 'Moderate'}</option>
                                <option value="High">{isRTL ? 'عالية (High)' : 'High'}</option>
                                <option value="Critical / Urgent Review Required">{isRTL ? 'حرجة / فحص عاجل' : 'Critical / Urgent'}</option>
                              </select>
                            </td>

                            {/* Specialist Notes */}
                            <td className="py-3 px-3">
                              <input
                                type="text"
                                value={d.specialist_notes || ''}
                                onChange={(e) => handleDetectionChange(idx, 'specialist_notes', e.target.value)}
                                placeholder={isRTL ? 'أدخل ملاحظة الفحص الفني (مثال: شرخ سطحي باللياسة فقط)...' : 'Technical notes...'}
                                className="w-full text-xs p-1.5 bg-white border border-najdi-border rounded focus:outline-none"
                              >
                              </input>
                            </td>

                            {/* Decision Status Badge */}
                            <td className="py-3 px-3">
                              {isRejected ? (
                                <span className="bg-rose-100 text-rose-800 text-[10px] font-bold px-2 py-0.5 rounded border border-rose-300">
                                  {isRTL ? 'مرفوض (إنذار خاطئ)' : 'Rejected (False Alarm)'}
                                </span>
                              ) : isAccepted ? (
                                <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded border border-emerald-300">
                                  {isRTL ? 'مقبول ومعتمد' : 'Accepted'}
                                </span>
                              ) : isModified ? (
                                <span className="bg-amber-100 text-amber-800 text-[10px] font-bold px-2 py-0.5 rounded border border-amber-300">
                                  {isRTL ? 'معدل من المختص' : 'Modified'}
                                </span>
                              ) : (
                                <span className="bg-stone-100 text-stone-600 text-[10px] px-2 py-0.5 rounded">
                                  {isRTL ? 'بانتظار القرار' : 'Pending'}
                                </span>
                              )}
                            </td>

                            {/* Action Buttons */}
                            <td className="py-3 px-3">
                              <div className="flex items-center gap-1.5">
                                <button
                                  onClick={() => handleQuickAccept(idx)}
                                  title={isRTL ? 'قبول الرصد' : 'Accept Detection'}
                                  className="p-1 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-300"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleQuickReject(idx)}
                                  title={isRTL ? 'رفض كإنذار خاطئ' : 'Reject as False Alarm'}
                                  className="p-1 rounded bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Add Manual Defect Modal */}
              {showAddModal && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
                  <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl border border-najdi-border animate-in fade-in zoom-in-95">
                    <div className="flex items-center justify-between border-b pb-3">
                      <h3 className="font-bold text-sm text-najdi-dark flex items-center gap-2">
                        <PlusCircle className="w-4 h-4 text-najdi-green" />
                        <span>{isRTL ? 'إضافة رصد يدوي للمختص (منطقة لم يكتشفها النموذج)' : 'Add Manual Specialist Defect Region'}</span>
                      </h3>
                      <button onClick={() => setShowAddModal(false)} className="text-stone-400 hover:text-stone-700">
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    <div className="space-y-3 text-xs">
                      <div>
                        <label className="font-bold text-najdi-dark block mb-1">
                          {isRTL ? 'نوع التلف الملاحظ ميدانياً:' : 'Damage Classification:'}
                        </label>
                        <select
                          value={newDefectClass}
                          onChange={(e) => setNewDefectClass(e.target.value)}
                          className="w-full p-2 bg-najdi-cream border border-najdi-border rounded font-semibold"
                        >
                          {CHALLENGE_CLASSES.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.nameAr}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="font-bold text-najdi-dark block mb-1">
                          {isRTL ? 'المنطقة التحليلية على الواجهة:' : 'Analytical Zone:'}
                        </label>
                        <select
                          value={newDefectZone}
                          onChange={(e) => setNewDefectZone(e.target.value)}
                          className="w-full p-2 bg-najdi-cream border border-najdi-border rounded font-semibold"
                        >
                          <option value="الجزء العلوي (تتويج الجدار والشرفات)">{isRTL ? 'الجزء العلوي (تتويج الجدار والشرفات)' : 'Upper Zone'}</option>
                          <option value="الجزء الأوسط (بدن الجدار الطيني)">{isRTL ? 'الجزء الأوسط (بدن الجدار الطيني)' : 'Middle Zone'}</option>
                          <option value="الجزء السفلي (منسوب القواعد الحجرية والرطوبة)">{isRTL ? 'الجزء السفلي (القواعد الحجرية)' : 'Lower Zone'}</option>
                        </select>
                      </div>

                      <div>
                        <label className="font-bold text-najdi-dark block mb-1">
                          {isRTL ? 'أولوية التدخل التقديرية:' : 'Preliminary Severity:'}
                        </label>
                        <select
                          value={newDefectSeverity}
                          onChange={(e: any) => setNewDefectSeverity(e.target.value)}
                          className="w-full p-2 bg-najdi-cream border border-najdi-border rounded font-semibold"
                        >
                          <option value="Low">Low (منخفضة)</option>
                          <option value="Moderate">Moderate (متوسطة)</option>
                          <option value="High">High (عالية)</option>
                          <option value="Critical / Urgent Review Required">Critical (حرجة)</option>
                        </select>
                      </div>

                      <div>
                        <label className="font-bold text-najdi-dark block mb-1">
                          {isRTL ? 'ملاحظات المعاينة الميدانية وأسباب الإضافة:' : 'Specialist Field Justification Notes:'}
                        </label>
                        <textarea
                          rows={3}
                          value={newDefectNotes}
                          onChange={(e) => setNewDefectNotes(e.target.value)}
                          placeholder={isRTL ? 'وضح سبب الإضافة اليدوية (مثال: رصد تفكك موضعي في اللياسة الطينية أسفل النافذة لم يتم رصده آلياً)...' : 'Field observations...'}
                          className="w-full p-2 bg-najdi-cream border border-najdi-border rounded focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="flex gap-2 pt-2">
                      <button
                        onClick={handleAddNewDefect}
                        className="flex-1 bg-najdi-green hover:bg-najdi-dark text-white font-bold text-xs py-2.5 rounded-lg transition-colors"
                      >
                        {isRTL ? 'تأكيد إضافة الرصد' : 'Confirm Defect Entry'}
                      </button>
                      <button
                        onClick={() => setShowAddModal(false)}
                        className="px-4 py-2.5 bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-semibold rounded-lg"
                      >
                        {isRTL ? 'إلغاء' : 'Cancel'}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Lead Conservator Final Assessment Notes & Signature Actions */}
              <div className="bg-white rounded-xl border border-najdi-border p-5 shadow-sm space-y-4">
                <div>
                  <label className="block text-xs font-bold text-najdi-dark uppercase tracking-wider mb-1.5">
                    {isRTL
                      ? 'ملاحظات مهندس الترميم وتوصيات الاعتماد النهائي:'
                      : 'Lead Conservator Assessment & Final Recommendations:'}
                  </label>
                  <textarea
                    rows={3}
                    value={specialistNotes}
                    onChange={(e) => setSpecialistNotes(e.target.value)}
                    placeholder={
                      isRTL
                        ? 'أدخل القرار الهندسي الرسمي، التوافق مع معايير اليونسكو وهيئة التراث، ونسب خلط الطين والتبن المعتمدة...'
                        : 'Enter formal technical remarks and citations...'
                    }
                    className="w-full text-xs p-3 bg-najdi-cream rounded-lg border border-najdi-border focus:ring-1 focus:ring-najdi-green focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    onClick={() => handleReviewAction('approve')}
                    disabled={submittingAction}
                    className="flex-1 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs py-3 px-4 rounded-lg flex items-center justify-center gap-1.5 transition-colors shadow-sm disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-200" />
                    <span>{isRTL ? 'اعتماد النتائج وخطة الترميم رسمياً' : 'Approve Conservation Plan'}</span>
                  </button>

                  <button
                    onClick={() => handleReviewAction('request_inspection')}
                    disabled={submittingAction}
                    className="flex-1 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs py-3 px-4 rounded-lg flex items-center justify-center gap-1.5 transition-colors shadow-sm disabled:opacity-50"
                  >
                    <AlertTriangle className="w-4 h-4 text-amber-200" />
                    <span>{isRTL ? 'طلب فحص ميداني إضافي / إعادة تصوير' : 'Request Additional Inspection'}</span>
                  </button>

                  <button
                    onClick={() => handleReviewAction('reject')}
                    disabled={submittingAction}
                    className="flex-1 bg-rose-700 hover:bg-rose-800 text-white font-bold text-xs py-3 px-4 rounded-lg flex items-center justify-center gap-1.5 transition-colors shadow-sm disabled:opacity-50"
                  >
                    <XCircle className="w-4 h-4 text-rose-200" />
                    <span>{isRTL ? 'رفض مخرجات الفحص' : 'Reject Findings'}</span>
                  </button>
                </div>
              </div>

              {/* Complete Immutable Audit Trail */}
              <div className="bg-white rounded-xl border border-najdi-border p-5 shadow-sm space-y-3">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-najdi-green" />
                  <h3 className="text-xs font-bold text-najdi-dark uppercase tracking-wider">
                    {isRTL ? 'سجل التدقيق غير القابل للتعديل وتاريخ المراجعات (Audit Trail)' : 'Immutable Audit Trail & Verification History'}
                  </h3>
                </div>

                <div className="divide-y divide-najdi-border/60">
                  {auditLogs.slice(0, 6).map((log) => (
                    <div key={log.id} className="py-2.5 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-bold text-najdi-dark">{log.action}</span>
                        <span className="text-[11px] text-najdi-muted block mt-0.5">
                          {isRTL ? 'بواسطة:' : 'Performed by:'} <b>{log.performed_by}</b> • {log.remarks || 'Standard workflow transition'}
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
