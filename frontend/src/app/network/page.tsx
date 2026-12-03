'use client';

import React from 'react';
import Link from 'next/link';
import { AgentHubVisualization } from '../../components/AgentHubVisualization';
import { AGENTS_TOPOLOGY } from '../../lib/data/agents_topology';
import { useLanguage } from '../../lib/LanguageContext';
import { Cpu, Camera, Workflow } from 'lucide-react';

export default function AgentNetworkPage() {
  const { isRTL } = useLanguage();
  const orchestrator = AGENTS_TOPOLOGY.orchestrator;

  const allSteps = [
    {
      name_ar: orchestrator.arabic_name,
      name_en: 'Najdiyah Core',
      color: orchestrator.color,
      steps: orchestrator.steps
    },
    ...AGENTS_TOPOLOGY.agents.map((agent) => ({
      name_ar: agent.arabic_name,
      name_en: agent.english_name,
      color: agent.color,
      steps: agent.steps
    }))
  ]
    .flatMap((actor) => actor.steps.map((step) => ({ ...step, actor })))
    .sort((a, b) => a.n - b.n);

  return (
    <div className="space-y-6" dir={isRTL ? 'rtl' : 'ltr'}>
      {/* Page Header */}
      <div className="bg-white p-5 rounded-xl border border-najdi-border shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Cpu className="w-5 h-5 text-najdi-green" />
            <h1 className="text-xl font-bold text-najdi-dark">
              {isRTL ? 'منظومة نَجْدِيّة الذكية' : 'NAJDIYAH Intelligence Network'}
            </h1>
          </div>
          <p className="text-xs text-najdi-muted mt-1">
            {isRTL
              ? 'أربعة وكلاء ذكاء اصطناعي تنسقهم نَواة نجديّة، ويعملون بالكامل داخل المتصفح'
              : 'Four AI agents coordinated by Najdiyah Core, running entirely in the browser'}
          </p>
        </div>

        <Link
          href="/inspect"
          className="inline-flex items-center gap-2 bg-najdi-green hover:bg-najdi-dark text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors shadow-sm"
        >
          <Camera className="w-4 h-4 text-najdi-gold" />
          <span>{isRTL ? 'تشغيل مسار الفحص' : 'Run the inspection flow'}</span>
        </Link>
      </div>

      {/* Interactive Hub Component */}
      <AgentHubVisualization />

      {/* 15-step Sequential Workflow */}
      <div className="bg-white rounded-xl border border-najdi-border p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2 pb-3 border-b border-najdi-border">
          <Workflow className="w-5 h-5 text-najdi-green" />
          <h2 className="text-base font-bold text-najdi-dark">
            {isRTL ? 'آلية عمل المنظومة: 15 خطوة بالتسلسل' : 'How the network works: 15 steps in sequence'}
          </h2>
        </div>

        <ol className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
          {allSteps.map((step) => (
            <li
              key={step.n}
              className="p-3 rounded-xl border bg-najdi-cream/30 flex items-start gap-2"
              style={{
                borderColor: step.actor.color,
                borderStyle: step.kind === 'out' ? 'dashed' : 'solid'
              }}
            >
              <span
                className="w-6 h-6 rounded-full text-white text-[11px] font-bold flex items-center justify-center shrink-0"
                style={{ background: step.actor.color }}
              >
                {step.n}
              </span>
              <span>
                <b className="block" style={{ color: step.actor.color }}>
                  {isRTL ? step.actor.name_ar : step.actor.name_en}
                </b>
                <span className="text-gray-700">{isRTL ? step.ar : step.en}</span>
              </span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
