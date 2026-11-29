/**
 * AGENT 6: إتْقان | ITQAN
 * Specialist review, map layer and the unified PDF report.
 *
 * The report is produced entirely in the browser. Pages are drawn on a canvas with the site's
 * Arabic font (the browser shapes Arabic text correctly) and assembled into an A4 PDF with jsPDF,
 * so no server and no embedded font file are needed.
 */

import { jsPDF } from 'jspdf';
import { damageKey, DAMAGE_KEY } from '../damageKey';
import { loadModelConfig } from '../ai/onnx-infer';
import { BuildingRecord, InspectionRecord } from '../storage/db';
import knowledgeEntries from '../data/at_turaif_data.json';
import { findKnowledgeEntry } from './riwaq';

const PAGE_W = 1240;  // A4 at 150 dpi
const PAGE_H = 1754;
const M = 80;         // page margin
const C = {
  dark: '#1B4332', gold: '#C69214', clay: '#8C533C', text: '#1F2933', muted: '#6B7280',
  line: '#E5DCC8', cream: '#FBF7EE', red: '#E63946'
};
const SEVERITY_COLORS: Record<string, string> = {
  'Critical / Urgent Review Required': '#9D0208', High: '#E63946', Moderate: '#F4A261', Low: '#2A9D8F'
};
const STATUS_AR: Record<string, string> = {
  'Specialist Review': 'بانتظار مراجعة المختص',
  Approved: 'معتمد من المختص',
  Rejected: 'مرفوض من المختص',
  'Requires Additional Inspection': 'يحتاج فحصاً إضافياً',
  Reviewed: 'مكتمل'
};
const REVIEW_AR: Record<string, string> = { pending: 'بانتظار المراجعة', accepted: 'مقبول', rejected: 'مرفوض', modified: 'معدّل' };

function fontFamily(): string {
  return 'Tajawal, "Segoe UI", Tahoma, Arial, sans-serif';
}

class PageWriter {
  pages: HTMLCanvasElement[] = [];
  ctx!: CanvasRenderingContext2D;
  y = M;
  constructor(private code: string) { this.newPage(); }

  newPage() {
    const c = document.createElement('canvas');
    c.width = PAGE_W; c.height = PAGE_H;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);
    ctx.direction = 'rtl';
    ctx.textBaseline = 'top';
    this.pages.push(c);
    this.ctx = ctx;
    this.y = M;
    // footer
    ctx.fillStyle = C.muted;
    ctx.font = `20px ${fontFamily()}`;
    ctx.textAlign = 'right';
    ctx.fillText(`نَجْدِيّة | ${this.code}`, PAGE_W - M, PAGE_H - 50);
    ctx.textAlign = 'left';
    ctx.fillText(`${this.pages.length}`, M, PAGE_H - 50);
  }

  ensure(h: number) {
    if (this.y + h > PAGE_H - 90) this.newPage();
  }

  wrap(text: string, maxW: number, font: string): string[] {
    const ctx = this.ctx;
    ctx.font = font;
    const out: string[] = [];
    for (const para of String(text || '').split('\n')) {
      let line = '';
      for (const w of para.split(/\s+/)) {
        const t = line ? line + ' ' + w : w;
        if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t;
      }
      out.push(line);
    }
    return out;
  }

  text(t: string, opts: { size?: number; bold?: boolean; color?: string; indent?: number; gap?: number } = {}) {
    const size = opts.size || 24;
    const font = `${opts.bold ? '700' : '400'} ${size}px ${fontFamily()}`;
    const lh = Math.round(size * 1.55);
    for (const line of this.wrap(t, PAGE_W - 2 * M - (opts.indent || 0), font)) {
      this.ensure(lh);
      this.ctx.font = font;
      this.ctx.fillStyle = opts.color || C.text;
      this.ctx.textAlign = 'right';
      this.ctx.fillText(line, PAGE_W - M - (opts.indent || 0), this.y);
      this.y += lh;
    }
    this.y += opts.gap ?? 6;
  }

  heading(t: string) {
    this.ensure(70);
    this.y += 14;
    this.ctx.fillStyle = C.dark;
    this.ctx.fillRect(PAGE_W - M - 8, this.y + 4, 8, 34);
    this.text(t, { size: 30, bold: true, color: C.dark, indent: 22, gap: 10 });
  }

  /** Two-column key/value table (key on the right). */
  kv(rows: [string, string][]) {
    const keyW = 330;
    for (const [k, v] of rows) {
      const font = `400 23px ${fontFamily()}`;
      const lines = this.wrap(v, PAGE_W - 2 * M - keyW - 30, font);
      const h = Math.max(1, lines.length) * 36 + 16;
      this.ensure(h);
      const ctx = this.ctx;
      ctx.fillStyle = C.cream;
      ctx.fillRect(PAGE_W - M - keyW, this.y, keyW, h);
      ctx.strokeStyle = C.line;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(M, this.y, PAGE_W - 2 * M, h);
      ctx.beginPath(); ctx.moveTo(PAGE_W - M - keyW, this.y); ctx.lineTo(PAGE_W - M - keyW, this.y + h); ctx.stroke();
      ctx.textAlign = 'right';
      ctx.fillStyle = C.dark;
      ctx.font = `700 22px ${fontFamily()}`;
      ctx.fillText(k, PAGE_W - M - 14, this.y + 10);
      ctx.fillStyle = C.text;
      ctx.font = font;
      lines.forEach((l, i) => ctx.fillText(l, PAGE_W - M - keyW - 16, this.y + 10 + i * 36));
      this.y += h;
    }
    this.y += 12;
  }

  /** Simple table; columns given right-to-left with width fractions. */
  table(headers: string[], widths: number[], rows: string[][], colors?: (string | undefined)[][]) {
    const total = PAGE_W - 2 * M;
    const xs: number[] = [];
    let x = PAGE_W - M;
    for (const w of widths) { xs.push(x); x -= w * total; }
    const drawRow = (cells: string[], header: boolean, rowColors?: (string | undefined)[]) => {
      const font = `${header ? 700 : 400} 21px ${fontFamily()}`;
      const wrapped = cells.map((c, i) => this.wrap(c, widths[i] * total - 20, font));
      const h = Math.max(...wrapped.map((w) => w.length)) * 32 + 16;
      this.ensure(h);
      const ctx = this.ctx;
      if (header) { ctx.fillStyle = C.dark; ctx.fillRect(M, this.y, total, h); }
      ctx.strokeStyle = C.line; ctx.lineWidth = 1.2; ctx.strokeRect(M, this.y, total, h);
      wrapped.forEach((lines, i) => {
        ctx.font = font;
        ctx.textAlign = 'right';
        ctx.fillStyle = header ? '#FFFFFF' : (rowColors?.[i] || C.text);
        lines.forEach((l, j) => ctx.fillText(l, xs[i] - 10, this.y + 8 + j * 32));
      });
      this.y += h;
    };
    drawRow(headers, true);
    rows.forEach((r, i) => drawRow(r, false, colors?.[i]));
    this.y += 14;
  }

  image(img: HTMLImageElement | HTMLCanvasElement, maxH = 620) {
    const w0 = (img as any).naturalWidth || img.width;
    const h0 = (img as any).naturalHeight || img.height;
    const k = Math.min((PAGE_W - 2 * M) / w0, maxH / h0);
    const w = w0 * k, h = h0 * k;
    this.ensure(h + 10);
    this.ctx.drawImage(img, (PAGE_W - w) / 2, this.y, w, h);
    this.ctx.strokeStyle = C.line;
    this.ctx.strokeRect((PAGE_W - w) / 2, this.y, w, h);
    this.y += h + 16;
  }
}

function loadImg(src: string): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const i = new Image();
    i.crossOrigin = 'anonymous';
    i.onload = () => res(i);
    i.onerror = () => rej(new Error('image load failed'));
    i.src = src;
  });
}

/** Draws the detection boxes on the photo (used when no stored mask exists). */
function annotated(img: HTMLImageElement, dets: any[]): HTMLCanvasElement {
  const c = document.createElement('canvas');
  const k = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
  c.width = Math.round(img.naturalWidth * k);
  c.height = Math.round(img.naturalHeight * k);
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0, c.width, c.height);
  ctx.lineWidth = Math.max(3, c.width / 300);
  for (const d of dets) {
    if (d.review_status === 'rejected') continue;
    const b = typeof d.bbox === 'string' ? JSON.parse(d.bbox) : d.bbox;
    const col = damageKey(d.damage_class).color;
    ctx.strokeStyle = col;
    ctx.setLineDash(d.is_uncertain ? [12, 8] : []);
    if (Array.isArray(d.polygon) && d.polygon.length > 2) {
      ctx.beginPath();
      d.polygon.forEach(([px, py]: [number, number], i: number) => (i ? ctx.lineTo(px * k, py * k) : ctx.moveTo(px * k, py * k)));
      ctx.closePath();
      ctx.globalAlpha = 0.35; ctx.fillStyle = col; ctx.fill(); ctx.globalAlpha = 1;
      ctx.stroke();
    } else {
      ctx.strokeRect(b[0] * k, b[1] * k, b[2] * k, b[3] * k);
    }
    ctx.setLineDash([]);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `700 ${Math.max(18, c.width / 60)}px ${fontFamily()}`;
    const label = d.region_id || '';
    const tw = ctx.measureText(label).width;
    ctx.fillRect(b[0] * k, Math.max(0, b[1] * k - 30), tw + 12, 28);
    ctx.fillStyle = C.dark;
    ctx.textBaseline = 'top';
    ctx.fillText(label, b[0] * k + 6, Math.max(0, b[1] * k - 28));
  }
  return c;
}

function knowledgeFor(damageClass: string): any {
  return findKnowledgeEntry(damageClass);
}

export async function generateClientSidePDF(inspection: InspectionRecord, building?: BuildingRecord): Promise<void> {
  try { await (document as any).fonts?.ready; } catch {}
  const r = inspection;
  const dets = r.detections || [];
  const P = new PageWriter(r.code);
  const ctx = P.ctx;

  // Title band
  ctx.fillStyle = C.dark;
  ctx.fillRect(0, 0, PAGE_W, 190);
  ctx.fillStyle = C.gold;
  ctx.fillRect(0, 190, PAGE_W, 8);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 46px ${fontFamily()}`;
  ctx.fillText('نَجْدِيّة | تقرير فحص جدار تراثي', PAGE_W - M, 48);
  ctx.font = `400 24px ${fontFamily()}`;
  ctx.fillStyle = '#E9DFC7';
  ctx.fillText(`رقم الفحص ${r.code}  •  ${new Date(r.created_at).toLocaleString('ar-SA')}`, PAGE_W - M, 118);
  P.y = 230;

  const sev = r.damage_level_ar || '—';
  const scaleTxt = r.scale?.basis_ar || 'لا يوجد مرجع قياس، والأطوال نسبية إلى أبعاد الصورة';
  P.heading('بيانات الفحص');
  P.kv([
    ['المعلم', building ? `${building.name_ar} (${building.name_en})` : `معلم رقم ${r.building_id}`],
    ['الموقع', 'حي الطريف، الدرعية (موقع تراث عالمي لليونسكو 1329)'],
    ['الفاحص', r.inspector_name || '—'],
    ['حالة الفحص', STATUS_AR[r.status] || r.status],
    ['الخطورة الأولية', sev],
    ['المساحة المتأثرة', `${r.affected_area_percentage ?? 0}% من مساحة الصورة (اتحاد مربعات الكشف)`],
    ['نموذج الكشف', `${r.engine === 'vision_llm' ? 'محرك الرؤية (Claude) لأنواع التلف الثمانية' : r.engine === 'trained_model_v5' || r.engine === 'trained_model' ? 'نموذج نجديّة المدرّب V5' : (r.engine || '—')}${r.mean_confidence != null ? `، متوسط الثقة ${Math.round(r.mean_confidence * 100)}%` : ''}`],
    ['جودة الصورة (رَصْد)', r.quality ? `${r.quality.score} / 100 (${r.quality.classification})` : '—'],
    ['الخصوصية (سِتْر)', r.privacy ? `${r.privacy.method_ar}، عدد المناطق المطموسة ${r.privacy.faces_detected_count}` : '—'],
    ['أساس القياس (مِيزان)', scaleTxt]
  ]);

  // Photo
  const src = r.mask_data_url || r.image_data_url || (r.image_url ? `${window.location.origin}${r.image_url}` : '');
  if (src) {
    try {
      const img = await loadImg(src);
      P.heading('صورة الجدار ومواضع الكشف');
      P.image(r.mask_data_url ? img : annotated(img, dets));
      P.text('الإطار المتقطع يعني اكتشافاً بثقة أقل من 50% يحتاج تأكيد المختص', { size: 19, color: C.muted });
    } catch { /* photo unavailable: continue with text */ }
  }

  // Detections
  P.heading('نتائج الكشف والقياس');
  const modelCfg = await loadModelConfig();
  const known = modelCfg ? Array.from(new Set(modelCfg.classes.filter((c) => c.is_damage).map((c) => damageKey(c.en).id))) : [];
  if (r.engine !== 'vision_llm' && known.length && known.length < DAMAGE_KEY.length) {
    P.text(`نطاق النموذج: يتعرف النموذج الحالي على ${known.map((id) => damageKey(id).nameAr).join('، ')} فقط، ولا يعني عدم ظهور بقية أنواع التلف أن الجدار خالٍ منها، ويحددها المختص عند المراجعة.`, { size: 19, color: C.muted });
  }
  if (!dets.length) {
    P.text('لم يرصد النموذج مواضع تلف في هذه الصورة. يبقى اعتماد سلامة الجدار من مسؤولية المختص.');
  } else {
    P.table(
      ['الرمز', 'نوع التلف', 'الثقة', 'الخطورة', 'الموضع', 'القياس', 'المراجعة'],
      [0.09, 0.2, 0.09, 0.14, 0.2, 0.15, 0.13],
      dets.map((d: any) => [
        d.region_id || '',
        d.damage_class_ar || d.damage_class,
        `${Math.round((d.confidence || 0) * 100)}%`,
        d.preliminary_severity_ar || d.preliminary_severity || '',
        typeof d.analytical_zone === 'object' ? d.analytical_zone?.name_ar : (d.analytical_zone || ''),
        d.estimated_crack_length_cm != null ? `≈ ${d.estimated_crack_length_cm} سم` : d.crack_extent_pct != null ? `${d.crack_extent_pct}% من قطر الصورة` : `${d.affected_area_percentage}% مساحة`,
        REVIEW_AR[d.review_status || 'pending'] || d.review_status
      ]),
      dets.map((d: any) => [undefined, undefined, undefined, SEVERITY_COLORS[d.preliminary_severity]])
    );
    const basis = dets.map((d: any) => d.severity_basis_ar ? `${d.region_id}: ${d.severity_basis_ar}` : '').filter(Boolean);
    if (basis.length) {
      P.text('أساس تحديد الخطورة:', { size: 22, bold: true, color: C.clay, gap: 2 });
      basis.forEach((b: string) => P.text('• ' + b, { size: 20, indent: 14, gap: 0 }));
    }
  }

  // Conservation guidance
  const classes = Array.from(new Set(dets.filter((d: any) => d.review_status !== 'rejected').map((d: any) => d.damage_class))) as string[];
  P.heading('إرشادات الترميم (رِواق)');
  for (const cls of classes.length ? classes : ['Sound Heritage Surface']) {
    const k = knowledgeFor(cls);
    if (!k) continue;
    P.text(k.title_ar || k.title, { size: 24, bold: true, color: C.dark, gap: 2 });
    if (k.recommended_approach_ar) P.text(k.recommended_approach_ar, { size: 21, indent: 14 });
    const mats = k.materials_required_ar || k.materials_required;
    if (mats) P.text('المواد: ' + (Array.isArray(mats) ? mats.join('، ') : mats), { size: 21, indent: 14 });
    if (k.precautions_ar || k.precautions) P.text('تحذير: ' + (k.precautions_ar || k.precautions), { size: 21, indent: 14, color: '#9D0208' });
    if (k.reference_source_ar || k.reference_source) P.text('المرجع: ' + (k.reference_source_ar || k.reference_source), { size: 19, indent: 14, color: C.muted });
  }

  // Specialist decision
  P.heading('قرار المختص (إتْقان)');
  if (r.specialist_review) {
    P.kv([
      ['القرار', STATUS_AR[r.status] || r.status],
      ['المختص', r.specialist_review.reviewer],
      ['التاريخ', new Date(r.specialist_review.at).toLocaleString('ar-SA')],
      ['الملاحظات', r.specialist_review.notes || '—']
    ]);
  } else {
    P.text('لم تتم مراجعة هذا الفحص بعد. النتائج الآلية أعلاه مرشحة ولا تعد معتمدة قبل قرار المختص.');
  }
  P.text('الذكاء الاصطناعي يساعد المختص ولا يحل محل حكمه المهني في الحفظ والترميم. مستوى الخطورة أولوية فحص وليس حكماً هندسياً إنشائياً.', { size: 19, color: C.muted });

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  P.pages.forEach((page, i) => {
    if (i > 0) doc.addPage();
    doc.addImage(page.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, 210, 297);
  });
  doc.save(`Najdiyah_Report_${r.code}.pdf`);
}
