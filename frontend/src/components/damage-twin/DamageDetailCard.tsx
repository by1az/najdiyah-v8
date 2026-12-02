'use client';

import React from 'react';
import Link from 'next/link';
import { X, MapPin, Cpu, Stethoscope, UserCheck, AlertTriangle, ImageOff, Ruler, CalendarDays, Workflow } from 'lucide-react';
import { getDamageClass, getSeverityColor } from '../../lib/damageColors';
import {
  CHANGE_LABELS,
  ChangeStatus,
  FACADE_BY_KEY,
  PlacedDamage,
  REVIEW_LABELS,
  SEVERITY_AR,
  normalizedBox,
  zoneLabel
} from '../../lib/twin/damageTwin';

interface Props {
  placed: PlacedDamage;
  status?: ChangeStatus;
  counterpart?: PlacedDamage;
  areaDelta?: number;
  isRTL: boolean;
  onClose: () => void;
}

const Row: React.FC<{ icon: React.ReactNode; title: string; children: React.ReactNode }> = ({ icon, title, children }) => (
  <div className="border-t border-najdi-border pt-2.5">
    <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-najdi-muted mb-1">
      {icon}
      <span>{title}</span>
    </div>
    <div className="text-xs text-najdi-dark leading-relaxed">{children}</div>
  </div>
);

export const DamageDetailCard: React.FC<Props> = ({ placed, status, counterpart, areaDelta, isRTL, onClose }) => {
  const t = (ar: string, en: string) => (isRTL ? ar : en);
  const det = placed.detection;
  const insp = placed.inspection as any;
  const cls = getDamageClass(det.damage_class);
  const sev = getSeverityColor(det.preliminary_severity);
  const review = REVIEW_LABELS[det.review_status || 'pending'] || REVIEW_LABELS.pending;
  const facade = FACADE_BY_KEY[placed.facade];
  const image: string | undefined = insp.privacy_image_path || insp.original_image_path;
  const box = normalizedBox(det, insp.image_width, insp.image_height);
  const rec = (placed.inspection.recommendations || []).find((r) => getDamageClass(r.damage_class).id === cls.id);
  const conf = typeof det.confidence === 'number' ? Math.round(det.confidence * 100) : null;
  const corrected = det.specialist_corrected || (det.initial_ai_class && getDamageClass(det.initial_ai_class).id !== cls.id);

  return (
    <div className="bg-white rounded-xl border border-najdi-border shadow-sm text-xs overflow-hidden" dir={isRTL ? 'rtl' : 'ltr'}>
      {/* Header */}
      <div className="flex items-start justify-between gap-2 p-3.5" style={{ borderTop: `4px solid ${cls.hex}` }}>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full border border-black/20 shrink-0" style={{ backgroundColor: cls.hex }} />
            <span className="font-bold text-sm text-najdi-dark truncate">{isRTL ? cls.nameAr : cls.nameEn}</span>
          </div>
          <span className="text-[10px] text-najdi-muted font-mono">
            {isRTL ? cls.nameEn : cls.nameAr} · {placed.inspection.inspection_code}
          </span>
          <span className="flex items-center gap-1 text-[10.5px] text-najdi-muted mt-0.5">
            <CalendarDays className="w-3 h-3" />
            {t('تاريخ الفحص: ', 'Inspected: ')}
            {new Date(placed.inspection.created_at).toLocaleString(isRTL ? 'ar-SA' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' })}
          </span>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded-md hover:bg-najdi-cream text-najdi-muted"
          aria-label={t('إغلاق البطاقة', 'Close card')}
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="px-3.5 pb-3.5 space-y-2.5">
        {/* Severity + change status */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className="px-2 py-0.5 rounded-full border text-[11px] font-bold"
            style={{ color: sev.hex, borderColor: sev.hex, backgroundColor: `${sev.hex}14` }}
          >
            {t('الشدة: ', 'Severity: ')}
            {isRTL ? SEVERITY_AR[det.preliminary_severity] || det.preliminary_severity : det.preliminary_severity}
          </span>
          {status && (
            <span
              className="px-2 py-0.5 rounded-full text-[11px] font-bold text-white"
              style={{ backgroundColor: CHANGE_LABELS[status].color }}
            >
              {isRTL ? CHANGE_LABELS[status].ar : CHANGE_LABELS[status].en}
              {status === 'persisting' && typeof areaDelta === 'number' && areaDelta !== 0 && (
                <> ({areaDelta > 0 ? '+' : ''}{areaDelta}%)</>
              )}
            </span>
          )}
        </div>

        {/* Original photo with the detection box */}
        <div className="rounded-lg overflow-hidden border border-najdi-border bg-stone-900 flex justify-center">
          {image ? (
            // The wrapper keeps the photo's own aspect ratio so the box overlay lines up exactly
            <div
              className="relative"
              style={{
                width: insp.image_width && insp.image_height ? `min(100%, ${Math.round((230 * insp.image_width) / insp.image_height)}px)` : '100%'
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image} alt={t('صورة الضرر الأصلية', 'Original damage photo')} className="block w-full h-auto" />
              {box && (
                <div
                  className="absolute border-2 rounded-sm pointer-events-none"
                  style={{
                    left: `${box[0] * 100}%`,
                    top: `${box[1] * 100}%`,
                    width: `${box[2] * 100}%`,
                    height: `${box[3] * 100}%`,
                    borderColor: cls.hex,
                    boxShadow: '0 0 0 1px rgba(0,0,0,0.6)'
                  }}
                />
              )}
              <span className="absolute bottom-1 start-1 bg-black/60 text-white text-[9px] px-1.5 py-0.5 rounded">
                {t('صورة الفحص الأصلية (بعد إخفاء الوجوه)', 'Original inspection photo (faces anonymised)')}
              </span>
            </div>
          ) : (
            <div className="h-24 w-full bg-stone-100 flex flex-col items-center justify-center gap-1 text-najdi-muted">
              <ImageOff className="w-5 h-5" />
              <span>{t('لا توجد صورة محفوظة لهذا الفحص', 'No photo stored for this inspection')}</span>
            </div>
          )}
        </div>

        <Row icon={<MapPin className="w-3 h-3" />} title={t('الموقع على المبنى', 'Location on building')}>
          <div className="font-semibold">{isRTL ? facade.nameAr : facade.nameEn}</div>
          <div>
            {t('النطاق: ', 'Zone: ')}
            {zoneLabel(placed.row, placed.col, isRTL)} <span className="font-mono text-najdi-muted">({placed.zoneCode})</span>
          </div>
          {det.analytical_zone && <div className="text-najdi-muted">{det.analytical_zone}</div>}
          {!placed.facadeRecorded && (
            <div className="mt-1 flex items-start gap-1 text-amber-700 bg-amber-50 border border-amber-200 rounded p-1.5">
              <AlertTriangle className="w-3 h-3 mt-0.5 shrink-0" />
              <span>
                {t(
                  'لم تُسجَّل الواجهة في هذا الفحص، لذا عُرض الضرر على الواجهة الأمامية كموضع تقديري.',
                  'The façade was not recorded for this inspection, so the damage is shown on the front façade as an estimated position.'
                )}
              </span>
            </div>
          )}
        </Row>

        <Row icon={<Ruler className="w-3 h-3" />} title={t('القياسات المتاحة', 'Available measurements')}>
          {(det as any).measurement_basis === 'scale_reference' && typeof det.estimated_crack_length_cm === 'number' ? (
            <div>{t('طول الشق التقريبي: ', 'Approx. crack length: ')}<b>{det.estimated_crack_length_cm} {t('سم', 'cm')}</b> <span className="text-najdi-muted">{t('(حسب مرجع القياس المسجل)', '(from the recorded scale reference)')}</span></div>
          ) : (
            <div className="text-najdi-muted">
              {t('لا يوجد مرجع قياس لهذا الفحص؛ لا تُعرض قيم بالسنتيمتر.', 'No scale reference for this inspection; no centimetre values are shown.')}
            </div>
          )}
          <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 mt-1">
            <span className="text-najdi-muted">{t('نسبة المساحة من الإطار', 'Share of frame area')}</span><b>{det.affected_area_percentage ?? '—'}%</b>
            {typeof (det as any).crack_extent_pct === 'number' && (<><span className="text-najdi-muted">{t('امتداد الشق من قطر الإطار', 'Crack extent of frame diagonal')}</span><b>{(det as any).crack_extent_pct}%</b></>)}
          </div>
          <div className="text-[10px] text-najdi-muted mt-1">{t('عمق الشق والتجاويف الداخلية لا تُقاس من الصورة العادية؛ تتطلب بيانات فحص غير إتلافي إضافية.', 'Crack depth and internal voids cannot be measured from an ordinary photo; they need additional NDT data.')}</div>
        </Row>

        <Row icon={<Cpu className="w-3 h-3" />} title={t('نتيجة تحليل الذكاء الاصطناعي', 'AI analysis result')}>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1">
            <span className="text-najdi-muted">{t('الثقة', 'Confidence')}</span>
            <span className="font-bold">{conf !== null ? `${conf}%` : '—'}</span>
            <span className="text-najdi-muted">{t('المصدر', 'Source')}</span>
            <span className="font-mono text-[10px] break-words">{det.source_agent || insp.engine || '—'}</span>
          </div>
          {det.is_uncertain && (
            <div className="mt-1 text-amber-700">{t('نتيجة غير مؤكدة — مرشحة للتحقق.', 'Uncertain result — candidate for verification.')}</div>
          )}
          {corrected && det.initial_ai_class && (
            <div className="mt-1 text-blue-700">
              {t('التصنيف الأولي للنموذج: ', 'Initial model class: ')}
              {isRTL ? getDamageClass(det.initial_ai_class).nameAr : getDamageClass(det.initial_ai_class).nameEn}
            </div>
          )}
          {counterpart && (
            <div className="mt-1 text-najdi-muted">
              {t('مطابق لضرر في الفحص ', 'Matched to damage in ')}
              <span className="font-mono">{counterpart.inspection.inspection_code}</span>
              {t(' (مطابقة تقريبية بالموضع والنوع)', ' (approximate match by position and class)')}
            </div>
          )}
        </Row>

        <Row icon={<Stethoscope className="w-3 h-3" />} title={t('توصية المعالجة', 'Treatment recommendation')}>
          {rec?.recommended_approach ? (
            <>
              <p className="line-clamp-5">{rec.recommended_approach}</p>
              {rec.materials_required && (
                <p className="text-najdi-muted mt-1">
                  {t('المواد: ', 'Materials: ')}
                  {rec.materials_required}
                </p>
              )}
              {rec.reference_source && <p className="text-[10px] text-najdi-muted mt-1">{rec.reference_source}</p>}
            </>
          ) : (
            <span className="text-najdi-muted">{t('لا توجد توصية مرتبطة بهذا النوع في قاعدة المعرفة.', 'No linked recommendation in the knowledge base.')}</span>
          )}
        </Row>

        {Array.isArray((insp as any).pipeline_stages) && (insp as any).pipeline_stages.length > 0 && (
          <Row icon={<Workflow className="w-3 h-3" />} title={t('مسار الوكلاء الخمسة لهذا الفحص', 'Five-agent trace for this inspection')}>
            <ol className="space-y-0.5">
              {(insp as any).pipeline_stages.map((st: any) => (
                <li key={st.agent} className="flex gap-1">
                  <b className="shrink-0">{st.name_ar}</b>
                  <span className="text-najdi-muted line-clamp-2">{st.message || st.role_ar}</span>
                </li>
              ))}
            </ol>
          </Row>
        )}

        <Row icon={<UserCheck className="w-3 h-3" />} title={t('حالة مراجعة المختص', 'Specialist review')}>
          <span className={`inline-block px-2 py-0.5 rounded border text-[11px] font-semibold ${review.cls}`}>
            {isRTL ? review.ar : review.en}
          </span>
          {placed.inspection.reviewed_by && (
            <div className="mt-1 text-najdi-muted">
              {placed.inspection.reviewed_by}
              {placed.inspection.reviewed_at && ` · ${new Date(placed.inspection.reviewed_at).toLocaleDateString(isRTL ? 'ar-SA' : 'en-GB')}`}
            </div>
          )}
          {det.specialist_notes && <div className="mt-1">{det.specialist_notes}</div>}
          <div className="mt-1 text-[10px] text-najdi-muted">{t('لا يُعتمد أي قرار ترميم دون موافقة المختص.', 'No restoration decision is adopted without the specialist’s approval.')}</div>
        </Row>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <Link
            href={`/analysis?id=${placed.inspection.id}`}
            className="text-center bg-najdi-green hover:bg-najdi-dark text-white font-semibold py-2 rounded-lg transition-colors"
          >
            {t('التحليل الكامل', 'Full analysis')}
          </Link>
          <Link
            href={`/review?id=${placed.inspection.id}`}
            className="text-center bg-najdi-cream hover:bg-najdi-border text-najdi-dark font-semibold py-2 rounded-lg border border-najdi-border transition-colors"
          >
            {t('مراجعة المختص', 'Specialist review')}
          </Link>
        </div>
      </div>
    </div>
  );
};
