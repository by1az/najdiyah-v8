/**
 * رِواق | RIWAQ — interpretation of BASEERAH's thermal indicators (part of agent 4)
 *
 * Every thermal finding is an INDICATOR that calls for specialist verification. A temperature
 * difference alone never confirms moisture, and a cold spot is never treated as proof of it.
 * Verification steps favour non-contact and reversible methods; nothing is drilled, cored or
 * fixed into historic walls without the specialist's approval. No Portland cement or impermeable
 * epoxy is ever suggested for earthen fabric.
 */
import type { ThermalAnalysis, ThermalAnomaly } from './baseerahThermal';

export interface ThermalIndicator {
  anomaly_id: string;
  label_ar: string;
  label_en: string;
  possible_causes_ar: string[];
  verify_ar: string[];
  priority: 'check_soon' | 'monitor';
}

export interface ThermalInterpretation {
  summary_ar: string;
  indicators: ThermalIndicator[];
  general_verification_ar: string[];
  disclaimer_ar: string;
  requires_specialist: true;
  is_simulated: boolean;
}

const fmt = (a: ThermalAnomaly, unit: 'C' | 'relative') =>
  unit === 'C' ? `${Math.abs(a.delta).toFixed(1)} °C` : `تباين نسبي ${Math.abs(a.delta * 100).toFixed(0)}%`;

export function describeAnomaly(a: ThermalAnomaly, unit: 'C' | 'relative'): ThermalIndicator {
  if (a.kind === 'cold') {
    const basal = a.pattern === 'basal_band';
    return {
      anomaly_id: a.id,
      label_ar: basal
        ? `شريط أبرد من محيطه عند قاعدة الجدار (${fmt(a, unit)}) — مؤشر يستدعي التحقق`
        : `منطقة أبرد من محيطها (${fmt(a, unit)}) — مؤشر يستدعي التحقق`,
      label_en: basal ? 'Cooler band at the wall base — indicator to verify' : 'Area cooler than its surroundings — indicator to verify',
      possible_causes_ar: [
        basal ? 'قد يتوافق مع رطوبة صاعدة من الأرض (غير مؤكد)' : 'قد يرتبط برطوبة أو تبخر سطحي (غير مؤكد)',
        'ظل أو اختلاف في زمن التعرض للشمس',
        'اختلاف المادة أو سماكة الجدار أو ترميم سابق',
        'انعكاسية السطح أو اختلاف الانبعاثية'
      ],
      verify_ar: [
        'تكرار التصوير الحراري في وقت مختلف من اليوم لاستبعاد أثر الشمس والظل',
        'قراءة سطحية بجهاز قياس رطوبة غير إتلافي (سعوي) بموافقة المختص',
        'فحص بصري لآثار التزهير الملحي أو تبقع الرطوبة في الموضع نفسه',
        basal ? 'مراجعة تصريف مياه الأمطار ومنسوب الأرض حول القاعدة' : 'مراجعة مسارات تصريف مياه السطح والمزاريب فوق المنطقة'
      ],
      priority: basal || a.peak_z >= 4 ? 'check_soon' : 'monitor'
    };
  }
  return {
    anomaly_id: a.id,
    label_ar: `منطقة أدفأ من محيطها (${fmt(a, unit)}) — مؤشر يستدعي التحقق`,
    label_en: 'Area warmer than its surroundings — indicator to verify',
    possible_causes_ar: [
      'قد ترتبط بانفصال طبقة اللياسة عن الجدار (فراغ هوائي يسخن أسرع تحت الشمس) — غير مؤكد',
      'اختلاف المادة أو ترميم سابق بمادة مختلفة',
      'تعرض شمسي مباشر أو انعكاس من سطح مجاور'
    ],
    verify_ar: [
      'تكرار التصوير بعد تغيّر الإشعاع الشمسي (صباحاً ومساءً) لملاحظة سلوك المنطقة',
      'فحص صوتي خفيف (طرق لطيف) لاكتشاف الانفصال، ينفذه المختص فقط',
      'مقارنة المنطقة بصور الفحص البصري لتقشر اللياسة'
    ],
    priority: a.peak_z >= 4 ? 'check_soon' : 'monitor'
  };
}

export function interpretThermal(an: ThermalAnalysis): ThermalInterpretation {
  const indicators = an.anomalies.map((a) => describeAnomaly(a, an.unit));
  const cold = an.anomalies.filter((a) => a.kind === 'cold').length;
  const hot = an.anomalies.length - cold;
  const summary_ar = an.is_simulated
    ? 'عرض توضيحي (DEMO / SIMULATED) مشتق من صورة مرئية، وليس قراءة حرارية؛ لا تُستخلص منه أي نتيجة.'
    : an.anomalies.length === 0
      ? 'لم تُرصد مناطق تباين حراري غير طبيعي وفق العتبة المعتمدة.'
      : `رُصدت ${an.anomalies.length} منطقة تباين حراري (${cold} أبرد، ${hot} أدفأ) تستدعي التحقق المتخصص.` +
        (an.unit === 'relative' ? ' القيم نسبية لعدم توفر مقياس حرارة.' : an.source === 'scaled' ? ' درجات الحرارة تقديرية من مقياس الكاميرا المُدخل.' : '');
  return {
    summary_ar,
    indicators,
    general_verification_ar: [
      'توثيق ظروف التصوير: درجة حرارة الهواء والرطوبة النسبية والانبعاثية ووقت التصوير ومسافته',
      'الأولوية للطرق غير التلامسية والقابلة للإزالة؛ لا حفر أو أخذ عينات أو تثبيت داخل الجدار دون موافقة المختص',
      'أي معالجة لاحقة بمواد متوافقة مع الطين (لياسة طينية أو جيرية منفذة للرطوبة)، دون الأسمنت البورتلاندي أو الإيبوكسي غير المنفذ'
    ],
    disclaimer_ar:
      'اختلاف درجات الحرارة وحده لا يثبت وجود رطوبة، والبقع الباردة ليست دليلاً قاطعاً عليها؛ هذه مؤشرات تستدعي التحقق المتخصص.',
    requires_specialist: true,
    is_simulated: an.is_simulated
  };
}
