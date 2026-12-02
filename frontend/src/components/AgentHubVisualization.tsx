'use client';

import React, { useState, useEffect } from 'react';
import { AGENTS_TOPOLOGY } from '../lib/data/agents_topology';
import { api } from '../lib/api';
import { useLanguage } from '../lib/LanguageContext';
import {
  Camera,
  ShieldCheck,
  CheckCircle2,
  ScanEye,
  Scale,
  BookOpen,
  MapPin,
  History,
  CheckSquare,
  Cpu,
  Activity,
  ArrowRight,
  ArrowLeft,
  X
} from 'lucide-react';

export interface AgentCapability {
  key: string;
  name_en: string;
  name_ar: string;
  description?: string;
}

export interface AgentInfo {
  id: number;
  arabic_name: string;
  english_name: string;
  full_identity: string;
  technical_role: string;
  arabic_role: string;
  description: string;
  description_ar?: string;
  icon_name: string;
  execution_status: 'Operational' | 'Processing' | 'Awaiting input' | 'Requires specialist review' | 'Failed' | 'Not yet configured';
  execution_count?: number;
  last_execution_time?: string;
  last_error?: string;
  is_orchestrator?: boolean;
  capabilities?: AgentCapability[];
}

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  Camera,
  ShieldCheck,
  CheckCircle: CheckCircle2,
  ScanEye,
  Scale,
  BookOpen,
  MapPin,
  History,
  CheckSquare,
  Cpu
};

export const AgentHubVisualization: React.FC = () => {
  const { isRTL } = useLanguage();
  const [networkData, setNetworkData] = useState<any>(null);
  const [selectedAgent, setSelectedAgent] = useState<AgentInfo | null>(null);

  useEffect(() => {
    async function fetchNetwork() {
      try {
        const data = await api.getAgents();
        setNetworkData(data);
      } catch (err) {
        console.error('Failed to load agent network:', err);
      }
    }
    fetchNetwork();
    const interval = setInterval(fetchNetwork, 10000);
    return () => clearInterval(interval);
  }, []);

  const allAgents: AgentInfo[] = (networkData?.agents || AGENTS_TOPOLOGY.agents) as AgentInfo[];
  const nawa = allAgents.find(a => a.english_name === 'NAWA') || allAgents[0];
  const specialists = allAgents.filter(a => a !== nawa);
  const orchestrator = networkData?.orchestrator || AGENTS_TOPOLOGY.orchestrator;

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Operational':
        return { bg: 'bg-emerald-50 text-emerald-800 border-emerald-300', dot: 'bg-emerald-500', label: isRTL ? 'جاهز' : 'Operational' };
      case 'Processing':
        return { bg: 'bg-blue-50 text-blue-800 border-blue-300', dot: 'bg-blue-500 animate-ping', label: isRTL ? 'قيد التنفيذ' : 'Processing' };
      case 'Awaiting input':
        return { bg: 'bg-amber-50 text-amber-800 border-amber-300', dot: 'bg-amber-500', label: isRTL ? 'بانتظار المدخلات' : 'Awaiting Input' };
      case 'Requires specialist review':
        return { bg: 'bg-purple-50 text-purple-800 border-purple-300 font-semibold', dot: 'bg-purple-500', label: isRTL ? 'يحتاج مراجعة المختص' : 'Requires Specialist Review' };
      case 'Failed':
        return { bg: 'bg-rose-50 text-rose-800 border-rose-300', dot: 'bg-rose-500', label: isRTL ? 'تعذر التنفيذ' : 'Failed' };
      default:
        return { bg: 'bg-gray-100 text-gray-700 border-gray-300', dot: 'bg-gray-400', label: isRTL ? 'غير مهيأ' : 'Not yet configured' };
    }
  };

  const Arrow = isRTL ? ArrowLeft : ArrowRight;
  const desc = (a: AgentInfo) => (isRTL && a.description_ar ? a.description_ar : a.description);

  return (
    <div className="bg-white rounded-2xl border border-najdi-border p-6 shadow-sm space-y-6" dir={isRTL ? 'rtl' : 'ltr'}>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-najdi-border gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-najdi-gold animate-pulse" />
            <span className="text-xs font-bold text-najdi-gold uppercase tracking-widest font-mono">
              {isRTL ? 'مسار المعالجة وحالة الوكلاء' : 'Pipeline & Agent Status'}
            </span>
          </div>
          <h2 className="text-lg font-extrabold text-najdi-dark mt-1">
            NAJDIYAH Intelligence Network | منظومة نَجْدِيّة الذكية
          </h2>
          <p className="text-xs text-najdi-muted">
            {isRTL
              ? <>خمسة وكلاء: <b>نَواة | NAWA</b> ينسق أربعة وكلاء متخصصين بالترتيب</>
              : <>Five agents: <b>نَواة | NAWA</b> coordinates four specialist agents in order</>}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="bg-najdi-cream text-najdi-dark border border-najdi-border text-[11px] font-semibold px-3 py-1.5 rounded-lg flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-najdi-green" />
            <span>{isRTL ? `${allAgents.length} وكلاء` : `${allAgents.length} Agents`}</span>
          </span>
        </div>
      </div>

      <div className="relative p-6 sm:p-8 rounded-2xl bg-gradient-to-b from-najdi-cream/70 via-white to-najdi-cream/40 border border-najdi-border/80 overflow-hidden">
        {/* Coordinator banner: نَواة | NAWA */}
        <div className="max-w-md mx-auto mb-6 relative z-10 text-center">
          <button
            type="button"
            onClick={() => setSelectedAgent(nawa)}
            className="inline-block bg-najdi-dark text-white p-5 rounded-2xl shadow-lg border-2 border-najdi-gold relative hover:scale-[1.02] transition-transform"
          >
            <div className="flex items-center justify-center gap-2 mb-1">
              <Cpu className="w-5 h-5 text-najdi-gold" />
              <span className="text-[10px] font-mono bg-white/10 px-1.5 py-0.5 rounded">1</span>
              <span className="text-base font-extrabold tracking-wide">{nawa.full_identity}</span>
            </div>
            <span className="text-xs text-najdi-sand font-medium block">
              {isRTL ? nawa.arabic_role : nawa.technical_role}
            </span>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2 text-[10px]">
              <span className="bg-white/10 text-gray-200 px-2 py-0.5 rounded">
                {isRTL ? `عمليات فحص منفذة: ${orchestrator.total_pipelines_executed ?? 0}` : `Pipelines run: ${orchestrator.total_pipelines_executed ?? 0}`}
              </span>
              <span className="bg-white/10 text-gray-200 px-2 py-0.5 rounded">
                {isRTL ? `بانتظار المختص: ${orchestrator.pending_specialist_reviews ?? 0}` : `Awaiting specialist: ${orchestrator.pending_specialist_reviews ?? 0}`}
              </span>
            </div>
          </button>
          <div className="w-0.5 h-6 bg-najdi-gold mx-auto" />
        </div>

        {/* Specialist agents in pipeline order (stages 2..5) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 relative z-10">
          {specialists.map((agent, idx) => {
            const Icon = iconMap[agent.icon_name] || iconMap.Cpu;
            const badge = getStatusBadge(agent.execution_status);
            const isSelected = selectedAgent?.id === agent.id;

            return (
              <div key={agent.id} className="relative">
                <div
                  onClick={() => setSelectedAgent(agent)}
                  className={`h-full p-4 rounded-xl border transition-all cursor-pointer text-start bg-white/95 shadow-sm group hover:scale-[1.02] ${
                    isSelected ? 'border-najdi-green ring-2 ring-najdi-green bg-najdi-cream/30' : 'border-najdi-border hover:border-najdi-gold'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-mono font-bold text-najdi-brown bg-najdi-sand/20 px-2 py-0.5 rounded">
                      {isRTL ? `المرحلة ${agent.id}` : `Stage ${agent.id}`}
                    </span>
                    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] border ${badge.bg}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                      <span>{badge.label}</span>
                    </span>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-najdi-cream border border-najdi-border flex items-center justify-center text-najdi-green shrink-0 shadow-inner group-hover:bg-najdi-green group-hover:text-najdi-gold transition-colors">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline gap-1.5">
                        <h3 className="font-extrabold text-sm text-najdi-dark">{agent.arabic_name}</h3>
                        <span className="text-xs font-bold text-najdi-brown">{agent.english_name}</span>
                      </div>
                      <span className="text-[11px] font-semibold text-najdi-green block">
                        {isRTL ? agent.arabic_role : agent.technical_role}
                      </span>
                    </div>
                  </div>

                  <p className="text-[11px] text-gray-600 mt-2.5 leading-relaxed line-clamp-3">{desc(agent)}</p>

                  {agent.capabilities && agent.capabilities.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {agent.capabilities.map(c => (
                        <span key={c.key} className="text-[9.5px] bg-najdi-cream border border-najdi-border/70 text-najdi-dark px-1.5 py-0.5 rounded">
                          {isRTL ? c.name_ar : c.name_en}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                {idx < specialists.length - 1 && (
                  <Arrow className="hidden xl:block absolute top-1/2 -translate-y-1/2 w-4 h-4 text-najdi-gold z-20"
                    style={isRTL ? { left: '-14px' } : { right: '-14px' }} />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Agent details panel */}
      {selectedAgent && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setSelectedAgent(null)}>
          <div
            className="bg-white rounded-2xl border border-najdi-border max-w-lg w-full p-6 shadow-2xl relative space-y-4 max-h-[90vh] overflow-y-auto"
            dir={isRTL ? 'rtl' : 'ltr'}
            onClick={e => e.stopPropagation()}
          >
            <button
              onClick={() => setSelectedAgent(null)}
              className="absolute top-4 end-4 text-gray-400 hover:text-najdi-dark p-1 rounded-lg"
              aria-label={isRTL ? 'إغلاق' : 'Close'}
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-start gap-3">
              <div className="w-12 h-12 rounded-xl bg-najdi-green text-najdi-gold flex items-center justify-center shadow-md shrink-0">
                {(() => {
                  const Icon = iconMap[selectedAgent.icon_name] || iconMap.Cpu;
                  return <Icon className="w-6 h-6" />;
                })()}
              </div>
              <div>
                <span className="text-[10px] font-mono font-bold bg-najdi-green/10 text-najdi-green px-2 py-0.5 rounded">
                  {isRTL ? `الوكيل ${selectedAgent.id} من ${allAgents.length}` : `Agent ${selectedAgent.id} of ${allAgents.length}`}
                </span>
                <h3 className="text-xl font-bold text-najdi-dark mt-1">{selectedAgent.full_identity}</h3>
                <span className="text-xs font-semibold text-najdi-green block">
                  {selectedAgent.arabic_role} • {selectedAgent.technical_role}
                </span>
              </div>
            </div>

            <div className="p-3 bg-najdi-cream/50 rounded-xl border border-najdi-border text-xs flex items-center justify-between gap-3">
              <div>
                <span className="text-najdi-muted text-[10px] block font-semibold">{isRTL ? 'الحالة الحالية' : 'Current state'}</span>
                <span className="font-bold text-najdi-dark">{getStatusBadge(selectedAgent.execution_status).label}</span>
              </div>
              <div>
                <span className="text-najdi-muted text-[10px] block font-semibold">{isRTL ? 'التنسيق' : 'Coordinated by'}</span>
                <span className="font-bold text-najdi-green">{selectedAgent.is_orchestrator ? (isRTL ? 'المنسق الرئيسي' : 'Main coordinator') : 'نَواة | NAWA'}</span>
              </div>
              {typeof selectedAgent.execution_count === 'number' && (
                <div>
                  <span className="text-najdi-muted text-[10px] block font-semibold">{isRTL ? 'مرات التنفيذ' : 'Runs'}</span>
                  <span className="font-bold text-najdi-dark font-mono">{selectedAgent.execution_count}</span>
                </div>
              )}
            </div>

            <div>
              <span className="text-xs font-bold text-najdi-dark block mb-1">{isRTL ? 'المسؤولية:' : 'Responsibility:'}</span>
              <p className="text-xs text-gray-700 leading-relaxed bg-gray-50 p-3 rounded-lg border border-gray-200">{desc(selectedAgent)}</p>
            </div>

            {selectedAgent.capabilities && selectedAgent.capabilities.length > 0 && (
              <div>
                <span className="text-xs font-bold text-najdi-dark block mb-1">{isRTL ? 'الوظائف:' : 'Functions:'}</span>
                <ul className="space-y-1.5">
                  {selectedAgent.capabilities.map(c => (
                    <li key={c.key} className="text-xs bg-white border border-najdi-border/70 rounded-lg p-2.5">
                      <b className="text-najdi-dark">{isRTL ? c.name_ar : c.name_en}</b>
                      {c.description && <p className="text-[11px] text-gray-600 mt-0.5 leading-relaxed" dir="ltr">{c.description}</p>}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <button
              onClick={() => setSelectedAgent(null)}
              className="w-full bg-najdi-green hover:bg-najdi-dark text-white font-bold text-xs py-2.5 rounded-lg transition-colors shadow-sm"
            >
              {isRTL ? 'إغلاق' : 'Close'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
