'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLanguage } from '../lib/LanguageContext';
import {
  LayoutDashboard,
  Building2,
  Camera,
  ScanEye,
  MapPin,
  BookOpen,
  History,
  CheckCircle2,
  FileText,
  Library,
  Users,
  Settings,
  Cpu,
  Sparkles,
  Activity,
  ShieldCheck,
  Scale
} from 'lucide-react';

interface NavItem {
  nameEn: string;
  nameAr: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  highlight?: boolean;
}

const navItems: NavItem[] = [
  { nameEn: 'Live AI Test Lab', nameAr: 'معمل اختبار الذكاء الاصطناعي', href: '/test-lab', icon: Sparkles, highlight: true, badge: 'PRO' },
  { nameEn: 'Dataset Expert Review', nameAr: 'مراجعة وتجميد البيانات (Phase 2.2)', href: '/dataset-review', icon: ShieldCheck, highlight: true, badge: 'FREEZE' },
  { nameEn: 'Dashboard', nameAr: 'لوحة التحكم والمؤشرات', href: '/', icon: LayoutDashboard },
  { nameEn: 'NAJDIYAH Network', nameAr: 'منظومة نَجْدِيّة الذكية', href: '/network', icon: Cpu, badge: 'CORE' },
  { nameEn: 'Buildings Registry', nameAr: 'سجل المباني والمعالم', href: '/buildings', icon: Building2 },
  { nameEn: 'Field Inspection & Privacy', nameAr: 'الفحص الميداني والخصوصية (رصد)', href: '/inspect', icon: Camera },
  { nameEn: 'AI Damage Detection', nameAr: 'اكتشاف التلف (بصيرة)', href: '/analysis', icon: ScanEye },
  { nameEn: 'Damage Map', nameAr: 'خريطة التلف والتوثيق', href: '/map', icon: MapPin },
  { nameEn: 'Structural Sensors', nameAr: 'مستشعرات السلامة (IoT)', href: '/sensors', icon: Activity, badge: 'IoT' },
  { nameEn: 'Assessment & Conservation', nameAr: 'القياس والترميم (رواق)', href: '/conservation', icon: BookOpen },
  { nameEn: 'Historical Monitoring', nameAr: 'المراقبة الزمنية (رواق)', href: '/monitoring', icon: History },
  { nameEn: 'QA & Specialist Review', nameAr: 'المراجعة وضمان الجودة (إتقان)', href: '/review', icon: CheckCircle2, badge: 'Active' },
  { nameEn: 'Specialist Benchmark', nameAr: 'المقارنة مع تقييم المختصين', href: '/evaluation', icon: Scale, highlight: true, badge: 'EVAL' },
  { nameEn: 'Reports & Analytics', nameAr: 'التقارير والتوثيق', href: '/reports', icon: FileText },
  { nameEn: 'Knowledge Base', nameAr: 'قاعدة المعرفة التراثية', href: '/knowledge', icon: Library },
  { nameEn: 'User Management', nameAr: 'إدارة المستخدمين', href: '/users', icon: Users },
  { nameEn: 'System Settings', nameAr: 'إعدادات المنظومة والخصوصية', href: '/settings', icon: Settings },
];

export const Sidebar: React.FC = () => {
  const pathname = usePathname();
  const { language, isRTL } = useLanguage();

  return (
    <aside className="w-64 bg-najdi-cream border-r border-najdi-border flex flex-col shrink-0 min-h-[calc(100vh-4rem)] select-none">
      {/* Top Banner */}
      <div className="px-5 py-3 border-b border-najdi-border/60 bg-najdi-dark text-white">
        <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-najdi-gold">
          <Cpu className="w-3.5 h-3.5 text-najdi-gold" />
          <span>{isRTL ? 'منظومة نَجْدِيّة الذكية' : 'NAJDIYAH Intelligence'}</span>
        </div>
        <p className="text-[10px] text-gray-300 mt-0.5">
          {isRTL ? 'نَواة | المنسق الرئيسي • 4 وكلاء' : 'NAJDIYAH CORE • 4 Agents'}
        </p>
      </div>

      {/* Navigation List */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          const Icon = item.icon;
          const primaryLabel = isRTL ? item.nameAr : item.nameEn;
          const secondaryLabel = isRTL ? item.nameEn : item.nameAr;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                isActive
                  ? 'bg-najdi-green text-white shadow-sm'
                  : item.highlight
                  ? 'bg-gradient-to-r from-amber-50 to-amber-100/60 text-amber-900 border border-amber-300/80 shadow-xs'
                  : 'text-najdi-dark hover:bg-najdi-sand/20'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-najdi-gold' : item.highlight ? 'text-amber-700' : 'text-najdi-brown'
                  }`}
                />
                <div className="flex flex-col truncate">
                  <span className="font-semibold truncate leading-snug">{primaryLabel}</span>
                  <span
                    className={`text-[9.5px] truncate ${
                      isActive ? 'text-najdi-sand' : 'text-najdi-muted'
                    }`}
                  >
                    {secondaryLabel}
                  </span>
                </div>
              </div>

              {item.badge && (
                <span
                  className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : item.highlight
                      ? 'bg-amber-600 text-white'
                      : 'bg-najdi-sand/40 text-najdi-dark'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Footer Info */}
      <div className="p-3 border-t border-najdi-border text-[10px] text-najdi-muted text-center bg-stone-50/50">
        <p className="font-semibold text-najdi-dark">
          {isRTL ? 'إصدار التشغيل الفعلي v2.0' : 'Production Release v2.0'}
        </p>
        <p className="text-[9px] mt-0.5 text-stone-500">
          {isRTL ? '100% مجاني ومتاح للعامة' : '100% Free & Open Access'}
        </p>
      </div>
    </aside>
  );
};
