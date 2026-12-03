'use client';

import React, { useState, useEffect } from 'react';
import { api } from '../../lib/api';
import {
  Settings,
  ShieldCheck,
  Cpu,
  Database,
  Camera,
  Server,
  CheckCircle2,
  AlertTriangle,
  Sliders
} from 'lucide-react';

export default function SystemSettingsPage() {
  const [agentsData, setAgentsData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadAgents() {
      try {
        setLoading(true);
        const data = await api.getAgents();
        setAgentsData(data);
      } catch (err) {
        console.error('Failed to load agents status:', err);
      } finally {
        setLoading(false);
      }
    }
    loadAgents();
  }, []);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white p-5 rounded-xl border border-najdi-border shadow-sm">
        <div className="flex items-center gap-2">
          <Settings className="w-5 h-5 text-najdi-green" />
          <h1 className="text-xl font-bold text-najdi-dark">
            System Settings &amp; Multi-Agent AI Engine (إعدادات النظام والوكلاء)
          </h1>
        </div>
        <p className="text-xs text-najdi-muted mt-1">
          Orchestration configuration, privacy anonymization parameters, and computer vision model adapters
        </p>
      </div>

      {/* Multi-Agent Architecture Status */}
      <div className="bg-white rounded-xl border border-najdi-border p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-najdi-border">
          <div className="flex items-center gap-2">
            <Cpu className="w-5 h-5 text-najdi-green" />
            <div>
              <h2 className="text-sm font-bold text-najdi-dark">
                منظومة نَجْدِيّة الذكية — 4 Specialized Agents &amp; نَواة | NAJDIYAH CORE
              </h2>
              <span className="text-[11px] text-najdi-muted">
                Central Orchestration Hub: <b>نَواة نجديّة | NAJDIYAH CORE</b>
              </span>
            </div>
          </div>
          <span className="bg-emerald-100 text-emerald-800 border border-emerald-300 text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Active &amp; Coordinated</span>
          </span>
        </div>

        {/* Orchestrator Banner */}
        {agentsData?.orchestrator && (
          <div className="p-4 rounded-lg bg-najdi-dark text-white flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="bg-najdi-gold text-najdi-dark text-[10px] font-black px-2 py-0.5 rounded uppercase">
                  Central Orchestrator
                </span>
                <span className="text-sm font-bold text-white">
                  {agentsData.orchestrator.full_identity || agentsData.orchestrator.name}
                </span>
                <span className="text-xs text-najdi-gold font-medium">({agentsData.orchestrator.arabic_role})</span>
              </div>
              <p className="text-xs text-najdi-border/80 mt-1">
                {agentsData.orchestrator.technical_role || agentsData.orchestrator.role} — Full execution coordinator connecting the 4 specialized agents.
              </p>
            </div>
            <div className="text-right flex-shrink-0">
              <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold px-2 py-1 rounded">
                Status: {agentsData.orchestrator.execution_status || agentsData.orchestrator.status}
              </span>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {agentsData?.agents?.map((agent: any) => (
            <div
              key={agent.id}
              className="p-3.5 rounded-lg border border-najdi-border bg-najdi-cream/30 space-y-1.5 text-xs hover:border-najdi-gold transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-bold text-najdi-brown">
                  Agent #{agent.id}
                </span>
                <span className="bg-emerald-50 text-emerald-700 text-[10px] font-bold px-1.5 py-0.5 rounded border border-emerald-200">
                  {agent.execution_status || agent.status}
                </span>
              </div>
              <h3 className="font-bold text-najdi-dark text-sm">{agent.full_identity || agent.name}</h3>
              <span className="text-[11px] text-najdi-brown font-semibold block" style={{ fontFamily: 'Tahoma, Arial, sans-serif' }}>
                {agent.arabic_role || agent.arabic_name}
              </span>
              <p className="text-[11px] text-gray-600 leading-relaxed pt-1">
                {agent.technical_role || agent.role}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Technologies used */}
      <div className="bg-white rounded-xl border border-najdi-border p-5 shadow-sm space-y-3 text-xs" dir="rtl">
        <div className="flex items-center gap-2 pb-2 border-b border-najdi-border">
          <Server className="w-4 h-4 text-najdi-brown" />
          <h3 className="font-bold text-najdi-dark text-sm">التقنيات المستخدمة في نجديّة</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-1">
          {[
            { title: 'واجهات برمجة التطبيقات', items: ['Next.js API Routes', 'Netlify Functions'] },
            { title: 'النماذج اللغوية والذكاء الاصطناعي', items: ['YOLOv8-Seg', 'ONNX Runtime Web', 'OpenCV'] },
            { title: 'قواعد البيانات', items: ['IndexedDB (Dexie.js)'] },
            { title: 'البنية السحابية', items: ['Netlify'] },
            { title: 'الأتمتة والتكامل', items: ['n8n'] }
          ].map((g) => (
            <div key={g.title} className="rounded-lg border border-najdi-border bg-najdi-cream/40 p-3 space-y-2">
              <span className="font-bold text-najdi-dark block">{g.title}</span>
              <div className="flex flex-wrap gap-1.5">
                {g.items.map((t) => (
                  <span key={t} dir="ltr" className="px-2 py-0.5 rounded bg-white border border-najdi-border text-[11px] font-semibold text-najdi-brown">{t}</span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Pipeline Configuration Parameters */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Privacy & PDPL Settings */}
        <div className="bg-white rounded-xl border border-najdi-border p-5 shadow-sm space-y-3 text-xs">
          <div className="flex items-center gap-2 pb-2 border-b border-najdi-border">
            <ShieldCheck className="w-4 h-4 text-emerald-700" />
            <h3 className="font-bold text-najdi-dark">Privacy &amp; Saudi PDPL Configuration</h3>
          </div>

          <div className="space-y-3 pt-1">
            <div>
              <span className="font-semibold text-najdi-dark block">Face Anonymization Engine:</span>
              <span className="text-gray-600">YOLOv8n person detection in the browser (runs before analysis and storage)</span>
            </div>
            <div>
              <span className="font-semibold text-najdi-dark block">Blurring Algorithm:</span>
              <span className="text-gray-600">Pixelation and blur of each detected head region</span>
            </div>
            <div>
              <span className="font-semibold text-najdi-dark block">Compliance:</span>
              <span className="text-emerald-700 font-medium">Saudi Personal Data Protection Law (PDPL) Compliant</span>
            </div>
          </div>
        </div>

        {/* Image Quality Gate Thresholds */}
        <div className="bg-white rounded-xl border border-najdi-border p-5 shadow-sm space-y-3 text-xs">
          <div className="flex items-center gap-2 pb-2 border-b border-najdi-border">
            <Sliders className="w-4 h-4 text-najdi-brown" />
            <h3 className="font-bold text-najdi-dark">Image Quality Gating Thresholds</h3>
          </div>

          <div className="space-y-3 pt-1">
            <div>
              <span className="font-semibold text-najdi-dark block">Sharpness Variance (Laplacian):</span>
              <span className="text-gray-600">Minimum threshold: 50.0 (below 50 = severe motion/focus blur)</span>
            </div>
            <div>
              <span className="font-semibold text-najdi-dark block">Illumination Range:</span>
              <span className="text-gray-600">Mean luminance 45 to 220 (rejects dark shadow &amp; desert sun blowout)</span>
            </div>
            <div>
              <span className="font-semibold text-najdi-dark block">Minimum Photographic Resolution:</span>
              <span className="text-gray-600">640x480 minimum (1024x768 recommended for hairline cracks)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

