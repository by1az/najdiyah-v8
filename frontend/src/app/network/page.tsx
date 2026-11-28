'use client';

import React from 'react';
import Link from 'next/link';
import { AgentHubVisualization } from '../../components/AgentHubVisualization';
import {
  Cpu,
  Shield,
  Activity,
  Layers,
  ArrowRight,
  Camera,
  CheckCircle2,
  Lock,
  Workflow
} from 'lucide-react';

export default function NetworkPage() {
  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="bg-white p-5 rounded-xl border border-najdi-border shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Cpu className="w-5 h-5 text-najdi-green" />
            <h1 className="text-xl font-bold text-najdi-dark">
              NAJDIYAH Intelligence Network (منظومة نَجْدِيّة الذكية)
            </h1>
          </div>
          <p className="text-xs text-najdi-muted mt-1">
            ستة وكلاء ذكاء اصطناعي ينسقهم <b>نَواة | NAJDIYAH CORE</b>، ويعملون بالكامل داخل المتصفح
          </p>
        </div>

        <Link
          href="/inspect"
          className="inline-flex items-center gap-2 bg-najdi-green hover:bg-najdi-dark text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors shadow-sm"
        >
          <Camera className="w-4 h-4 text-najdi-gold" />
          <span>Trigger Live Inspection Pipeline</span>
        </Link>
      </div>

      {/* Main Interactive Hub Visualization */}
      <AgentHubVisualization />

      {/* Orchestration Workflow Blueprint */}
      <div className="bg-white rounded-xl border border-najdi-border p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-najdi-border">
          <Workflow className="w-5 h-5 text-najdi-green" />
          <h2 className="text-base font-bold text-najdi-dark">
            Sequential Multi-Agent Execution Pipeline (آلية عمل المنظومة)
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs" dir="rtl">
          <div className="p-3 rounded-xl border border-najdi-border bg-najdi-cream/30">
            <b className="text-najdi-dark">{'1. رَصْد | RASD'}</b>
            <p className="mt-1 text-gray-700 leading-relaxed">{'استقبال الفحص الميداني وإحداثيات الموقع، ثم بوابة جودة الصورة (الحدة والتعريض والتباين والدقة). الصورة غير الصالحة توقف التحليل ويطلب إعادة التصوير.'}</p>
          </div>
          <div className="p-3 rounded-xl border border-najdi-border bg-najdi-cream/30">
            <b className="text-najdi-dark">{'2. سِتْر | SITR'}</b>
            <p className="mt-1 text-gray-700 leading-relaxed">{'كشف الأشخاص في الصورة بنموذج YOLOv8n وطمس منطقة الرأس داخل المتصفح قبل أي تحليل أو حفظ (نظام حماية البيانات الشخصية).'}</p>
          </div>
          <div className="p-3 rounded-xl border border-najdi-border bg-najdi-cream/30">
            <b className="text-najdi-dark">{'3. بَصيرة | BASEERAH'}</b>
            <p className="mt-1 text-gray-700 leading-relaxed">{'تشغيل نموذج نجديّة المدرّب V5 داخل المتصفح بعتبات معايرة على بيانات التحقق، واستبعاد المربعات الواقعة على السماء أو النباتات.'}</p>
          </div>
          <div className="p-3 rounded-xl border border-najdi-border bg-najdi-cream/30">
            <b className="text-najdi-dark">{'4. مِيزان | MIZAN'}</b>
            <p className="mt-1 text-gray-700 leading-relaxed">{'قياس امتداد التلف والمساحة المتأثرة وتحديد الخطورة الأولية، بالسنتيمتر عند توفر مرجع قياس وإلا نسبة إلى الصورة، والمقارنة الزمنية بين الفحوص.'}</p>
          </div>
          <div className="p-3 rounded-xl border border-najdi-border bg-najdi-cream/30">
            <b className="text-najdi-dark">{'5. رِواق | RIWAQ'}</b>
            <p className="mt-1 text-gray-700 leading-relaxed">{'استرجاع إرشادات الترميم من مراجع اليونسكو وهيئة التراث مع المواد التقليدية والتحذيرات، ومنع الأسمنت البورتلاندي.'}</p>
          </div>
          <div className="p-3 rounded-xl border border-najdi-border bg-najdi-cream/30">
            <b className="text-najdi-dark">{'6. إتْقان | ITQAN'}</b>
            <p className="mt-1 text-gray-700 leading-relaxed">{'إحالة كل نتيجة لمراجعة المختص واعتمادها أو تعديلها أو رفضها، وسجل تدقيق، وطبقة الخريطة، والتقرير الموحد بصيغة PDF.'}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

