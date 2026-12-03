'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { damageKey } from './damageKey';

export type Language = 'ar' | 'en';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  dir: 'rtl' | 'ltr';
  isRTL: boolean;
  t: (key: string) => string;
  translateDamageClass: (cls: string) => string;
  translateSeverity: (sev: string) => string;
  translateStatus: (status: string) => string;
}

const UI_TRANSLATIONS: Record<string, { ar: string; en: string }> = {
  // Navigation & General
  'platform.title': { ar: 'نَجْدِيّة', en: 'NAJDIYAH' },
  'platform.subtitle': { ar: 'المنظومة الذكية لحفظ ومراقبة التراث العمراني', en: 'Master AI Heritage Preservation Platform' },
  'nav.dashboard': { ar: 'لوحة المؤشرات', en: 'Overview Dashboard' },
  'nav.buildings': { ar: 'سجل المعالم والمباني', en: 'Buildings Registry' },
  'nav.inspect': { ar: 'الفحص الميداني', en: 'Field Inspection' },
  'nav.test_lab': { ar: 'معمل اختبار الذكاء الاصطناعي', en: 'Live AI Test Lab' },
  'nav.analysis': { ar: 'تحليل التلف البصري', en: 'Damage Analysis' },
  'nav.map': { ar: 'الخريطة التراثية التفاعلية', en: 'Heritage Damage Map' },
  'nav.conservation': { ar: 'المعرفة وأدلة الترميم', en: 'Conservation Guidance' },
  'nav.monitoring': { ar: 'المراقبة الزمنية', en: 'Historical Monitoring' },
  'nav.review': { ar: 'مراجعة واعتماد المختص', en: 'Specialist Review' },
  'nav.reports': { ar: 'التقارير والتوثيق', en: 'Reports & Analytics' },
  'nav.knowledge': { ar: 'القاعدة المعرفية', en: 'Knowledge Base' },
  'nav.sensors': { ar: 'مستشعرات السلامة الإنشائية', en: 'Structural Sensors (IoT)' },
  'nav.network': { ar: 'منظومة الوكلاء الخمسة', en: 'Agent Network Hub' },
  'nav.settings': { ar: 'إعدادات النظام والخصوصية', en: 'System & Privacy' },
  'nav.users': { ar: 'إدارة المستخدمين والصلاحيات', en: 'User Management' },

  // Status & Connectivity
  'status.online': { ar: 'متصل بالشبكة', en: 'Online' },
  'status.offline': { ar: 'وضع عدم الاتصال', en: 'Offline Mode' },
  'status.specialist': { ar: 'أخصائي حفظ التراث الرئيسي', en: 'Lead Heritage Specialist' },
  'heritage.site_banner': { ar: 'حي الطريف التاريخي بالدرعية | موقع تراث عالمي (اليونسكو #1329)', en: 'At-Turaif District, Diriyah | UNESCO World Heritage #1329' },

  // Inspection & Analysis Actions
  'action.upload': { ar: 'رفع صورة جديدة', en: 'Upload Photo' },
  'action.analyze': { ar: 'بدء التحليل الفوري', en: 'Start Analysis' },
  'action.analyzing': { ar: 'جاري التحليل بواسطة الذكاء الاصطناعي...', en: 'Analyzing with Heritage AI...' },
  'action.reset': { ar: 'إعادة ضبط', en: 'Reset' },
  'action.export_pdf': { ar: 'تصدير تقرير PDF', en: 'Export PDF Report' },
  'action.switch_lang': { ar: 'English', en: 'العربية' },
  'action.try_presets': { ar: 'اختر عينة اختبار جاهزة', en: 'Or Try a Preset Sample' },
  
  // Test Lab & AI Detection
  'lab.title': { ar: 'معمل الفحص والتحليل البصري المباشر', en: 'Live Heritage AI Inspection Workbench' },
  'lab.subtitle': { ar: 'منصة مفتوحة لتجربة رفع وتحليل صور الجدران والمباني التراثية واكتشاف الشروخ والتآكل والرطوبة وتحديد توصيات الترميم', en: 'Public workbench to test heritage wall image analysis: crack detection, erosion, dampness, and UNESCO-compliant conservation guidance.' },
  'lab.drag_drop': { ar: 'اسحب وأفلت الصورة هنا أو انقر للاختيار (يدعم JPG, PNG, WEBP)', en: 'Drag and drop heritage image here or click to browse (Supports JPG, PNG, WEBP)' },
  'lab.original_image': { ar: 'الصورة الأصلية', en: 'Original Image' },
  'lab.analyzed_mask': { ar: 'التحليل البصري ومناطق التلف المكتشفة', en: 'Computer Vision Damage Overlay' },
  'lab.results_title': { ar: 'نتائج التشخيص والتحليل الفني', en: 'Diagnostic Findings & Technical Triage' },
  'lab.wall_condition': { ar: 'حالة الجدار المفحوص', en: 'Evaluated Wall Condition' },
  'lab.confidence': { ar: 'نسبة ثقة النموذج', en: 'AI Model Confidence' },
  'lab.detections_count': { ar: 'عدد مظاهر التلف المرصودة', en: 'Detections Identified' },
  'lab.affected_area': { ar: 'النسبة الإجمالية للمساحة المتضررة', en: 'Affected Surface Area' },
  'lab.recommendations_title': { ar: 'التوصيات الفنية المعتمدة والمواد والأدوات', en: 'Cited Conservation Protocols & Required Materials' },
  'lab.materials': { ar: 'المواد المطلوبة للترميم', en: 'Required Traditional Materials' },
  'lab.tools': { ar: 'الأدوات والمعدات', en: 'Tools & Equipment' },
  'lab.precautions': { ar: 'احتياطات هامة ومحاذير', en: 'Mandatory Precautions' },
  'lab.reference': { ar: 'المرجع التراثي المعتمد', en: 'Governing Heritage Citation' },
  'lab.disclaimer': { ar: 'تنبيه: مخرجات الذكاء الاصطناعي هي لغرض الفرز الميداني الأولي والمساعدة الفنية، ولا تغني عن التقييم الهندسي المباشر للمختصين.', en: 'Notice: AI outputs provide preliminary inspection triage to assist specialists and do not replace professional on-site engineering judgment.' }
};

const DAMAGE_CLASS_TRANSLATIONS: Record<string, { ar: string; en: string }> = {
  'Sound Heritage Surface': { ar: 'جدار تراثي سليم ومستقر', en: 'Sound Heritage Surface' },
  'Cracks': { ar: 'تشققات في البناء الطيني', en: 'Structural / Surface Cracking' },
  'Major Crack': { ar: 'شرخ إنشائي رئيسي', en: 'Major Structural Crack' },
  'Minor / Hairline Crack': { ar: 'شرخ شعري دقيق', en: 'Minor / Hairline Crack' },
  'Visible Moisture Indicator': { ar: 'مؤشرات الرطوبة الظاهرة والأملاح', en: 'Visible Moisture Indicator' },
  'Erosion': { ar: 'تآكل السطح وأخاديد السيول', en: 'Surface Erosion & Rain Furrows' },
  'Loss of Earthen Material': { ar: 'فقدان وتجويف المادة الطينية', en: 'Loss of Earthen Material' },
  'Surface Coating Deterioration': { ar: 'تقشر وتساقط طبقات اللياسة والنورة', en: 'Surface Plaster / Nourah Delamination' },
  'Stone Masonry Deterioration': { ar: 'تلف وتفكك البناء الحجري التاريخي', en: 'Stone Masonry Joint Decay & Spalling' },
  'Fired Brick Heritage Decay': { ar: 'تلف وتفتت الطوب الفخاري التراثي', en: 'Historic Fired Brick Decay' }
};

const SEVERITY_TRANSLATIONS: Record<string, { ar: string; en: string }> = {
  'Low': { ar: 'منخفض (مراقبة روتينية)', en: 'Low (Routine Monitoring)' },
  'Moderate': { ar: 'متوسط (معالجة وقائية)', en: 'Moderate (Preventive Action)' },
  'High': { ar: 'مرتفع (تدخل متخصص مطلوب)', en: 'High (Specialist Triage)' },
  'Critical / Urgent Review Required': { ar: 'حرج / يتطلب فحصاً إنشائياً عاجلاً', en: 'Critical / Urgent Review Required' },
  'Specialist Review': { ar: 'قيد مراجعة المختص', en: 'Specialist Review' },
  'Operational': { ar: 'جاهز ونشط', en: 'Operational' },
  'Approved': { ar: 'معتمد رسمياً', en: 'Officially Approved' }
};

const STATUS_TRANSLATIONS: Record<string, { ar: string; en: string }> = {
  'Uploaded': { ar: 'تم الرفع', en: 'Uploaded' },
  'Privacy Processing': { ar: 'معالجة الخصوصية', en: 'Privacy Processing' },
  'Image Quality Review': { ar: 'فحص جودة الصورة', en: 'Quality Review' },
  'AI Analysis': { ar: 'التحليل البصري', en: 'AI Analysis' },
  'Conservation Guidance': { ar: 'استرجاع أدلة الترميم', en: 'Guidance Retrieval' },
  'Specialist Review': { ar: 'بانتظار مراجعة المختص', en: 'Awaiting Review' },
  'Approved': { ar: 'معتمد', en: 'Approved' },
  'Rejected': { ar: 'مرفوض', en: 'Rejected' },
  'Requires Additional Inspection': { ar: 'يتطلب إعادة تصوير', en: 'Retake Required' }
};

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>('ar');

  // tell public/__theme/theme.js that hydration is done, so it only rewrites text afterwards
  useEffect(() => {
    (window as any).__NJ_HYDRATED = true;
    window.dispatchEvent(new Event('nj-hydrated'));
  }, []);

  useEffect(() => {
    const saved = localStorage.getItem('najdiyah_locale') as Language;
    if (saved && (saved === 'ar' || saved === 'en')) {
      setLanguageState(saved);
      document.documentElement.dir = saved === 'ar' ? 'rtl' : 'ltr';
      document.documentElement.lang = saved;
    } else {
      document.documentElement.dir = 'rtl';
      document.documentElement.lang = 'ar';
    }
  }, []);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem('najdiyah_locale', lang);
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  };

  const toggleLanguage = () => {
    setLanguage(language === 'ar' ? 'en' : 'ar');
  };

  const t = (key: string): string => {
    const entry = UI_TRANSLATIONS[key];
    if (!entry) return key;
    return entry[language] || entry['ar'] || key;
  };

  const translateDamageClass = (cls: string): string => {
    if (!cls) return cls;
    const keyItem = damageKey(cls);
    if (keyItem.id !== 'Other') return language === 'ar' ? keyItem.nameAr : keyItem.nameEn;
    const entry = DAMAGE_CLASS_TRANSLATIONS[cls];
    if (entry) return entry[language] || cls;
    for (const [k, v] of Object.entries(DAMAGE_CLASS_TRANSLATIONS)) {
      if (cls.toLowerCase().includes(k.toLowerCase()) || (v.ar && cls.includes(v.ar))) {
        return v[language];
      }
    }
    return cls;
  };

  const translateSeverity = (sev: string): string => {
    if (!sev) return sev;
    const entry = SEVERITY_TRANSLATIONS[sev];
    if (entry) return entry[language] || sev;
    return sev;
  };

  const translateStatus = (status: string): string => {
    if (!status) return status;
    const entry = STATUS_TRANSLATIONS[status];
    if (entry) return entry[language] || status;
    return status;
  };

  const isRTL = language === 'ar';
  const dir = isRTL ? 'rtl' : 'ltr';

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        toggleLanguage,
        dir,
        isRTL,
        t,
        translateDamageClass,
        translateSeverity,
        translateStatus
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = (): LanguageContextType => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};

