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
            خمسة وكلاء: <b>نَواة | NAWA</b> ينسق رَصْد وبَصيرة ورِواق ودَليل بالترتيب، ويعملون بالكامل داخل المتصفح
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

        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 text-xs" dir="rtl">
          <div className="p-3 rounded-xl border border-najdi-border bg-najdi-cream/30">
            <b className="text-najdi-dark">{'1. نَواة | NAWA'}</b>
            <p className="mt-1 text-gray-700 leading-relaxed">{'المنسق الرئيسي: يستقبل طلب الفحص ويوزع المهام على الوكلاء بالترتيب، ويمرر نتائج كل وكيل إلى التالي، ويتابع حالة كل مرحلة (قيد الانتظار، قيد التنفيذ، مكتملة، تحتاج مراجعة، متوقفة)، ولا يعرض النتيجة النهائية قبل اكتمال المراحل.'}</p>
          </div>
          <div className="p-3 rounded-xl border border-najdi-border bg-najdi-cream/30">
            <b className="text-najdi-dark">{'2. رَصْد | RASD'}</b>
            <p className="mt-1 text-gray-700 leading-relaxed">{'الفحص الميداني والخصوصية: استقبال الصورة والمبنى والإحداثيات والتحقق من اكتمالها، والتحقق من مدخلات النظارة الذكية والصور الحرارية وقراءات المستشعرات وملفات الفحص غير الإتلافي، ثم بوابة جودة الصورة (الصورة غير الصالحة توقف التحليل ويطلب إعادة التصوير)، ثم كشف الأشخاص بنموذج YOLOv8n وطمس منطقة الرأس فقط دون المساس بالجدار أو التشققات، قبل أي تحليل أو حفظ.'}</p>
          </div>
          <div className="p-3 rounded-xl border border-najdi-border bg-najdi-cream/30">
            <b className="text-najdi-dark">{'3. بَصيرة | BASEERAH'}</b>
            <p className="mt-1 text-gray-700 leading-relaxed">{'اكتشاف التلف: تشغيل نموذج نجديّة المدرّب داخل المتصفح على الصورة بعد طمس الوجوه، بعتبات معايرة على بيانات التحقق، واستبعاد المربعات الواقعة على السماء أو النباتات. الاكتشاف دون 50% ثقة يُعلَّم لتأكيد المختص، ولا توجد نتائج بديلة مختلقة. ويحلل الصور الحرارية الحقيقية لتحديد مناطق التباين الحراري غير الطبيعي كمناطق اشتباه مرتبطة بأدلتها، دون اعتبار البقع الباردة رطوبة مؤكدة.'}</p>
          </div>
          <div className="p-3 rounded-xl border border-najdi-border bg-najdi-cream/30">
            <b className="text-najdi-dark">{'4. رِواق | RIWAQ'}</b>
            <p className="mt-1 text-gray-700 leading-relaxed">{'التفسير والترميم: قياس امتداد التلف ونسبته وتقدير شدته (منخفض، متوسط، مرتفع، حرج)، بالسنتيمتر فقط عند توفر مرجع قياس، ودمج المؤشرات الحرارية وقراءات المستشعرات وبيانات الفحص غير الإتلافي في تفسير واحد مع خطوات التحقق اللازمة، ثم ربط كل نوع تلف بإرشادات ترميم موثقة ومواد تقليدية، دون الأسمنت البورتلاندي أو الإيبوكسي، مع التحقق من اكتمال النتائج واتساقها قبل إحالتها.'}</p>
          </div>
          <div className="p-3 rounded-xl border border-najdi-border bg-najdi-cream/30">
            <b className="text-najdi-dark">{'5. دَليل | DALEEL'}</b>
            <p className="mt-1 text-gray-700 leading-relaxed">{'الربط والسجل الزمني: ربط النتائج بالموقع الجغرافي وبواجهة المبنى في التوأم الرقمي، وإدارة السجل الزمني لكل مبنى، ومقارنة الفحوصات (جديد، ازداد، دون تغير، لم يُرصد)، وعرض تطور الحالة، وإصدار التنبيهات للمختص. التوقعات تُعرض تحليلاً استشرافياً لا حقائق مرصودة. وبعده تجمع نَواة النتيجة وتحيلها لاعتماد المختص؛ لا يُعتمد أي قرار ترميم تلقائياً.'}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

