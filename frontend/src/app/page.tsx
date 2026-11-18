'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '../lib/api';
import { DashboardStats } from '../types';
import { Badge } from '../components/Badge';
import { DamageLegend } from '../components/DamageLegend';
import { AgentHubVisualization } from '../components/AgentHubVisualization';
import { useLanguage } from '../lib/LanguageContext';
import {
  Building2,
  ScanEye,
  Clock,
  AlertTriangle,
  Camera,
  CheckCircle2,
  MapPin,
  FileText,
  ShieldAlert,
  ArrowRight,
  ArrowLeft,
  TrendingUp,
  Activity,
  Sparkles,
  ShieldCheck
} from 'lucide-react';

export default function DashboardPage() {
  const { language, isRTL, t } = useLanguage();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadStats() {
      try {
        setLoading(true);
        const data = await api.getStats();
        setStats(data);
      } catch (err: any) {
        console.error('Failed to load dashboard:', err);
      } finally {
        setLoading(false);
      }
    }
    loadStats();
  }, []);

  return (
    <div className="space-y-6">
      {/* Top Welcome & Mission Banner */}
      <div className="bg-gradient-to-r from-najdi-dark via-najdi-green to-najdi-lightgreen text-white rounded-2xl p-6 sm:p-8 shadow-md relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 opacity-10 pointer-events-none flex items-center justify-end pr-6">
          <svg viewBox="0 0 100 100" className="w-64 h-64 fill-current text-najdi-sand">
            <polygon points="50,10 90,90 10,90" />
            <polygon points="50,30 80,85 20,85" fill="#1B4332" />
          </svg>
        </div>

        <div className="relative z-10 max-w-2xl">
          <div className="flex items-center gap-2 mb-2">
            <span className="bg-najdi-gold/20 text-najdi-gold border border-najdi-gold/40 text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
              {isRTL ? 'حي الطريف التاريخي • الدرعية' : 'At-Turaif District • Diriyah'}
            </span>
            <span className="text-xs text-najdi-sand font-medium">UNESCO #1329</span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            {t('platform.title')} | NAJDIYAH
          </h1>
          <p className="text-sm text-gray-200 mt-2 leading-relaxed">
            {isRTL
              ? 'منظومة الذكاء الاصطناعي لحفظ ومراقبة التراث المعماري الطيني والحجري في حي الطريف بالدرعية، تجمع بين الرؤية الحاسوبية، الخرائط الجغرافية، وأدلة الترميم المعتمدة دولياً ومحلياً.'
              : 'AI-Powered Cultural Heritage Preservation Platform protecting Saudi Arabia’s historic earthen architecture through computer vision, geospatial intelligence, and expert-guided conservation.'}
          </p>

          <div className="flex flex-wrap gap-2.5 mt-6">
            <Link
              href="/test-lab"
              className="inline-flex items-center gap-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-stone-900 font-extrabold text-xs px-4 py-2.5 rounded-lg shadow-md transition-all hover:scale-[1.02]"
            >
              <Sparkles className="w-4 h-4 text-stone-900" />
              <span>{isRTL ? 'معمل فحص الصور المباشر (تجربة فورية)' : 'Live AI Test Lab (Instant Trial)'}</span>
            </Link>
            <Link
              href="/inspect"
              className="inline-flex items-center gap-2 bg-najdi-gold hover:bg-amber-500 text-najdi-dark font-bold text-xs px-4 py-2.5 rounded-lg shadow transition-colors"
            >
              <Camera className="w-4 h-4" />
              <span>{isRTL ? 'الفحص الميداني' : 'Field Inspection'}</span>
            </Link>
            <Link
              href="/sensors"
              className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white font-medium text-xs px-4 py-2.5 rounded-lg border border-white/20 transition-colors"
            >
              <Activity className="w-4 h-4 text-emerald-400" />
              <span>{isRTL ? 'مستشعرات السلامة (IoT)' : 'Structural Sensors'}</span>
            </Link>
            <Link
              href="/map"
              className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 text-white font-medium text-xs px-4 py-2.5 rounded-lg border border-white/20 transition-colors"
            >
              <MapPin className="w-4 h-4 text-najdi-sand" />
              <span>{isRTL ? 'خريطة التلف التراثية' : 'Heritage Damage Map'}</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Primary KPI Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Buildings */}
        <div className="bg-white p-5 rounded-xl border border-najdi-border shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-najdi-muted uppercase tracking-wider">
              {isRTL ? 'المباني المسجلة' : 'Registered Buildings'}
            </span>
            <div className="text-2xl font-bold text-najdi-dark mt-1">
              {stats?.total_buildings ?? 6}
            </div>
            <span className="text-[11px] text-emerald-600 font-medium flex items-center gap-1 mt-1">
              <CheckCircle2 className="w-3 h-3" /> {isRTL ? 'معالم حي الطريف' : 'Historic At-Turaif Sites'}
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-najdi-sand/20 text-najdi-brown flex items-center justify-center">
            <Building2 className="w-6 h-6" />
          </div>
        </div>

        {/* Total Inspections */}
        <div className="bg-white p-5 rounded-xl border border-najdi-border shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-najdi-muted uppercase tracking-wider">
              {isRTL ? 'إجمالي الفحوصات' : 'Total Inspections'}
            </span>
            <div className="text-2xl font-bold text-najdi-dark mt-1">
              {stats?.total_inspections ?? 18}
            </div>
            <span className="text-[11px] text-najdi-muted mt-1">
              {isRTL ? 'تحليلات ذكاء اصطناعي مكتملة' : 'Full AI Pipelines Run'}
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center">
            <Camera className="w-6 h-6" />
          </div>
        </div>

        {/* Awaiting Review */}
        <div className="bg-white p-5 rounded-xl border border-najdi-border shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-najdi-muted uppercase tracking-wider">
              {isRTL ? 'بانتظار مراجعة المختص' : 'Awaiting Review'}
            </span>
            <div className="text-2xl font-bold text-amber-700 mt-1">
              {stats?.inspections_awaiting_review ?? 3}
            </div>
            <span className="text-[11px] text-amber-600 font-medium flex items-center gap-1 mt-1">
              <Clock className="w-3 h-3" /> {isRTL ? 'يتطلب إجراء أخصائي' : 'Specialist Action Required'}
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <Clock className="w-6 h-6" />
          </div>
        </div>

        {/* High Priority Deteriorations */}
        <div className="bg-white p-5 rounded-xl border border-najdi-border shadow-xs flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-najdi-muted uppercase tracking-wider">
              {isRTL ? 'حالات حرجة تتطلب تدخلاً' : 'Urgent Priorities'}
            </span>
            <div className="text-2xl font-bold text-rose-700 mt-1">
              {stats?.critical_deteriorations ?? 2}
            </div>
            <span className="text-[11px] text-rose-600 font-medium flex items-center gap-1 mt-1">
              <AlertTriangle className="w-3 h-3" /> {isRTL ? 'أولوية قصوى' : 'Triage Priority: High'}
            </span>
          </div>
          <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* 12-Step Jury & Specialist Demonstration Journey */}
      <div className="bg-white p-6 rounded-2xl border border-najdi-border shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-najdi-border/60 pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-amber-600" />
            <h2 className="text-sm font-bold text-najdi-dark uppercase tracking-wider">
              {isRTL
                ? 'مسار رحلة العرض التفاعلي أمام لجنة التحكيم والمختصين (12 مرحلة متكاملة)'
                : '12-Step Interactive Jury & Specialist Demonstration Roadmap'}
            </h2>
          </div>
          <span className="text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
            {isRTL ? 'جاهز للعرض الميداني في حي الطريف' : 'Ready for At-Turaif Field Demonstration'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
          {[
            { step: '1', titleAr: 'الرئيسية والمؤشرات', titleEn: 'Home & Metrics', href: '/', badge: 'Dashboard' },
            { step: '2', titleAr: 'اختيار مبنى بالطريف', titleEn: 'Select Monument', href: '/buildings', badge: 'Turaif' },
            { step: '3', titleAr: 'رفع الصور وتصنيفها', titleEn: 'Multi-photo Intake', href: '/inspect', badge: 'RASD' },
            { step: '4', titleAr: 'طمس الوجوه بالذكاء', titleEn: 'Face Anonymization', href: '/inspect', badge: 'SITR' },
            { step: '5', titleAr: 'فحص جودة الصورة', titleEn: 'Quality Gating', href: '/inspect', badge: 'MIYAR' },
            { step: '6', titleAr: 'كشف أنواع التلف', titleEn: 'Multi-scale CV', href: '/analysis', badge: 'BASEERAH' },
            { step: '7', titleAr: 'ترقيم وتقسيم المناطق', titleEn: 'Indexed Zones', href: '/analysis', badge: 'MIZAN' },
            { step: '8', titleAr: 'اقتراح المواد والأدوات', titleEn: 'UNESCO Materials', href: '/analysis', badge: 'RIWAQ' },
            { step: '9', titleAr: 'الخريطة الموحدة', titleEn: 'Unified Color Map', href: '/map', badge: 'DALEEL' },
            { step: '10', titleAr: 'مراجعة المختص والتعديل', titleEn: 'Specialist Studio', href: '/review', badge: 'ITQAN' },
            { step: '11', titleAr: 'تقييم الدقة والمطابقة', titleEn: 'Specialist Benchmark', href: '/evaluation', badge: 'EVAL' },
            { step: '12', titleAr: 'اعتماد التقرير (PDF)', titleEn: 'Signed PDF Report', href: '/reports', badge: 'PDF' },
          ].map((item) => (
            <Link
              key={item.step}
              href={item.href}
              className="p-3 rounded-xl bg-najdi-cream/40 hover:bg-najdi-cream border border-najdi-border/70 hover:border-najdi-green transition-all flex flex-col justify-between group"
            >
              <div className="flex items-center justify-between">
                <span className="w-5 h-5 rounded-full bg-najdi-dark text-white text-[10px] font-bold flex items-center justify-center">
                  {item.step}
                </span>
                <span className="text-[9px] font-mono text-najdi-brown font-semibold bg-white px-1.5 py-0.5 rounded border border-najdi-border">
                  {item.badge}
                </span>
              </div>
              <span className="font-bold text-najdi-dark text-[11.5px] mt-2 block group-hover:text-najdi-green transition-colors">
                {isRTL ? item.titleAr : item.titleEn}
              </span>
            </Link>
          ))}
        </div>
      </div>

      {/* Main Content Split: Agent Network Topology & Damage Triage Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left (2 cols): 9-Agent Pipeline Topology & Live Visualizer */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-najdi-border shadow-xs">
            <div className="flex items-center justify-between pb-4 border-b border-najdi-border/60">
              <div>
                <h2 className="text-sm font-bold text-najdi-dark tracking-wide uppercase">
                  {isRTL ? 'منظومة نَجْدِيّة الذكية — شبكة الوكلاء التسعة' : 'NAJDIYAH Intelligence Network — 9 Specialized Agents'}
                </h2>
                <p className="text-xs text-najdi-muted mt-0.5">
                  {isRTL ? 'تحت إشراف وتنسيق: نَواة | NAJDIYAH CORE (المنسق الرئيسي للوكلاء)' : 'Coordinated by نَواة | NAJDIYAH CORE (Master Orchestrator)'}
                </p>
              </div>
              <Link
                href="/network"
                className="text-xs font-semibold text-najdi-brown hover:text-najdi-dark flex items-center gap-1 transition-colors"
              >
                <span>{isRTL ? 'عرض تفاصيل المنظومة' : 'Agent Hub'}</span>
                {isRTL ? <ArrowLeft className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
              </Link>
            </div>

            <div className="mt-4">
              <AgentHubVisualization />
            </div>
          </div>

          {/* Quick Access to Live AI Test Lab */}
          <div className="bg-gradient-to-r from-amber-500/10 via-amber-600/5 to-transparent border border-amber-300 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-600 text-white flex items-center justify-center font-bold shrink-0 shadow-sm">
                <Sparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-bold text-amber-950">
                  {isRTL ? 'معمل اختبار الذكاء الاصطناعي متاح الآن للجميع بدون تسجيل' : 'Live AI Heritage Test Workbench Ready for Public Use'}
                </h3>
                <p className="text-[11px] text-stone-600 mt-0.5">
                  {isRTL ? 'جرّب رفع صور حقيقية واختبر كشف الشقوق والتآكل والرطوبة الفوري بالعربية والإنجليزية.' : 'Upload photos and test live crack, erosion, and dampness detection in Arabic & English.'}
                </p>
              </div>
            </div>
            <Link
              href="/test-lab"
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs shadow-xs transition flex items-center gap-1.5 shrink-0"
            >
              <span>{isRTL ? 'الدخول للمعمل' : 'Open Test Lab'}</span>
              {isRTL ? <ArrowLeft className="w-3.5 h-3.5" /> : <ArrowRight className="w-3.5 h-3.5" />}
            </Link>
          </div>
        </div>

        {/* Right (1 col): Damage Color Legend & Deterioration Breakdown */}
        <div className="space-y-6">
          {/* Official Legend Component */}
          <DamageLegend />

          {/* Quick Actions Panel */}
          <div className="bg-white p-5 rounded-2xl border border-najdi-border shadow-xs">
            <h3 className="text-xs font-bold text-najdi-dark tracking-wide uppercase mb-3">
              {isRTL ? 'روابط الوصول السريع' : 'Operational Quick Links'}
            </h3>
            <div className="space-y-2">
              <Link
                href="/test-lab"
                className="flex items-center justify-between p-3 rounded-lg bg-amber-50/60 hover:bg-amber-100/60 border border-amber-200 text-xs font-semibold text-amber-900 transition"
              >
                <div className="flex items-center gap-2.5">
                  <Sparkles className="w-4 h-4 text-amber-700" />
                  <span>{isRTL ? 'معمل الفحص المباشر' : 'Live Test Workbench'}</span>
                </div>
                {isRTL ? <ArrowLeft className="w-3.5 h-3.5 text-stone-400" /> : <ArrowRight className="w-3.5 h-3.5 text-stone-400" />}
              </Link>
              <Link
                href="/sensors"
                className="flex items-center justify-between p-3 rounded-lg bg-stone-50 hover:bg-stone-100 border border-stone-200 text-xs font-semibold text-stone-800 transition"
              >
                <div className="flex items-center gap-2.5">
                  <Activity className="w-4 h-4 text-blue-600" />
                  <span>{isRTL ? 'مستشعرات السلامة (IoT)' : 'Structural Sensors'}</span>
                </div>
                {isRTL ? <ArrowLeft className="w-3.5 h-3.5 text-stone-400" /> : <ArrowRight className="w-3.5 h-3.5 text-stone-400" />}
              </Link>
              <Link
                href="/conservation"
                className="flex items-center justify-between p-3 rounded-lg bg-stone-50 hover:bg-stone-100 border border-stone-200 text-xs font-semibold text-stone-800 transition"
              >
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>{isRTL ? 'دليل اليونسكو وهيئة التراث' : 'UNESCO & Saudi Standards'}</span>
                </div>
                {isRTL ? <ArrowLeft className="w-3.5 h-3.5 text-stone-400" /> : <ArrowRight className="w-3.5 h-3.5 text-stone-400" />}
              </Link>
              <Link
                href="/reports"
                className="flex items-center justify-between p-3 rounded-lg bg-stone-50 hover:bg-stone-100 border border-stone-200 text-xs font-semibold text-stone-800 transition"
              >
                <div className="flex items-center gap-2.5">
                  <FileText className="w-4 h-4 text-najdi-brown" />
                  <span>{isRTL ? 'تصدير التقارير الرسمية' : 'Export PDF Reports'}</span>
                </div>
                {isRTL ? <ArrowLeft className="w-3.5 h-3.5 text-stone-400" /> : <ArrowRight className="w-3.5 h-3.5 text-stone-400" />}
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
