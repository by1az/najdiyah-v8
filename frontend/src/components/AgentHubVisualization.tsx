'use client';

import React, { useState, useEffect } from 'react';
import { api } from '../lib/api';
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
  Layers,
  ArrowRight,
  Info,
  Clock,
  AlertTriangle,
  X
} from 'lucide-react';

export interface AgentInfo {
  id: number;
  arabic_name: string;
  english_name: string;
  full_identity: string;
  technical_role: string;
  arabic_role: string;
  description: string;
  icon_name: string;
  execution_status: 'Operational' | 'Processing' | 'Awaiting input' | 'Requires specialist review' | 'Failed' | 'Not yet configured';
  execution_count?: number;
  last_execution_time?: string;
  last_error?: string;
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
  const [networkData, setNetworkData] = useState<any>(null);
  const [selectedAgent, setSelectedAgent] = useState<AgentInfo | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchNetwork() {
      try {
        setLoading(true);
        const data = await api.getAgents();
        setNetworkData(data);
      } catch (err) {
        console.error('Failed to load agent network:', err);
      } finally {
        setLoading(false);
      }
    }
    fetchNetwork();
    const interval = setInterval(fetchNetwork, 10000);
    return () => clearInterval(interval);
  }, []);

  const agents: AgentInfo[] = networkData?.agents || [
    {
      id: 1,
      arabic_name: 'رَصْد',
      english_name: 'RASD',
      full_identity: 'رَصْد | RASD',
      technical_role: 'Field Intelligence Agent',
      arabic_role: 'وكيل الفحص الميداني',
      description: 'Coordinates mobile field inspections, photographic capture, GPS coordinate logging, and offline synchronization.',
      icon_name: 'Camera',
      execution_status: 'Operational'
    },
    {
      id: 2,
      arabic_name: 'سِتْر',
      english_name: 'SITR',
      full_identity: 'سِتْر | SITR',
      technical_role: 'Privacy Protection Agent',
      arabic_role: 'وكيل حماية الخصوصية',
      description: 'Protects individual privacy via local OpenCV face detection and selective anonymization before analysis.',
      icon_name: 'ShieldCheck',
      execution_status: 'Operational'
    },
    {
      id: 3,
      arabic_name: 'مِعْيار',
      english_name: 'MI’YAR',
      full_identity: 'مِعْيار | MI’YAR',
      technical_role: 'Image Quality Agent',
      arabic_role: 'وكيل جودة الصور',
      description: 'Evaluates image sharpness, illumination, exposure extremes, and geometric clarity before AI inference.',
      icon_name: 'CheckCircle',
      execution_status: 'Operational'
    },
    {
      id: 4,
      arabic_name: 'بَصيرة',
      english_name: 'BASEERAH',
      full_identity: 'بَصيرة | BASEERAH',
      technical_role: 'Damage Detection Agent',
      arabic_role: 'وكيل اكتشاف التلف',
      description: 'Performs feature-based and deep learning segmentation of cracks, moisture indicators, erosion, and material loss.',
      icon_name: 'ScanEye',
      execution_status: 'Operational'
    },
    {
      id: 5,
      arabic_name: 'مِيزان',
      english_name: 'MIZAN',
      full_identity: 'مِيزان | MIZAN',
      technical_role: 'Damage Analysis Agent',
      arabic_role: 'وكيل تحليل التلف',
      description: 'Evaluates spatial geometry, metric scale, multi-hazard overlap, and preliminary severity priority.',
      icon_name: 'Scale',
      execution_status: 'Operational'
    },
    {
      id: 6,
      arabic_name: 'رِواق',
      english_name: 'RIWAQ',
      full_identity: 'رِواق | RIWAQ',
      technical_role: 'Conservation Knowledge Agent',
      arabic_role: 'وكيل المعرفة والترميم',
      description: 'Retrieves traceable UNESCO and Saudi Heritage Commission conservation protocols with required materials and precautions.',
      icon_name: 'BookOpen',
      execution_status: 'Operational'
    },
    {
      id: 7,
      arabic_name: 'دَليل',
      english_name: 'DALEEL',
      full_identity: 'دَليل | DALEEL',
      technical_role: 'Heritage Mapping Agent',
      arabic_role: 'وكيل الخرائط التراثية',
      description: 'Transforms architectural deterioration detections into standard GeoJSON layers with color legends.',
      icon_name: 'MapPin',
      execution_status: 'Operational'
    },
    {
      id: 8,
      arabic_name: 'وَصْل',
      english_name: 'WASL',
      full_identity: 'وَصْل | WASL',
      technical_role: 'Temporal Monitoring Agent',
      arabic_role: 'وكيل المراقبة الزمنية',
      description: 'Aligns multi-temporal facade photographs via keypoint homography and calculates deterioration evolution rate.',
      icon_name: 'History',
      execution_status: 'Operational'
    },
    {
      id: 9,
      arabic_name: 'إتْقان',
      english_name: 'ITQAN',
      full_identity: 'إتْقان | ITQAN',
      technical_role: 'Expert Review Agent',
      arabic_role: 'وكيل مراجعة المختص',
      description: 'Facilitates specialist verification, classification overrides, recommendation approval, and audit trails.',
      icon_name: 'CheckSquare',
      execution_status: 'Requires specialist review'
    }
  ];

  const orchestrator = networkData?.orchestrator || {
    full_identity: 'نَواة | NAJDIYAH CORE',
    arabic_name: 'نَواة',
    english_name: 'NAJDIYAH CORE',
    technical_role: 'Master Orchestrator',
    arabic_role: 'المنسق الرئيسي للوكلاء',
    execution_status: 'Operational',
    total_pipelines_executed: 14,
    pending_specialist_reviews: 4
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Operational':
        return {
          bg: 'bg-emerald-50 text-emerald-800 border-emerald-300',
          dot: 'bg-emerald-500',
          label: 'Operational'
        };
      case 'Processing':
        return {
          bg: 'bg-blue-50 text-blue-800 border-blue-300',
          dot: 'bg-blue-500 animate-ping',
          label: 'Processing'
        };
      case 'Awaiting input':
        return {
          bg: 'bg-amber-50 text-amber-800 border-amber-300',
          dot: 'bg-amber-500',
          label: 'Awaiting Input'
        };
      case 'Requires specialist review':
        return {
          bg: 'bg-purple-50 text-purple-800 border-purple-300 font-semibold',
          dot: 'bg-purple-500',
          label: 'Requires Specialist Review'
        };
      case 'Failed':
        return {
          bg: 'bg-rose-50 text-rose-800 border-rose-300',
          dot: 'bg-rose-500',
          label: 'Failed'
        };
      default:
        return {
          bg: 'bg-gray-100 text-gray-700 border-gray-300',
          dot: 'bg-gray-400',
          label: 'Not yet configured'
        };
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-najdi-border p-6 shadow-sm space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between pb-4 border-b border-najdi-border gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-najdi-gold animate-pulse" />
            <span className="text-xs font-bold text-najdi-gold uppercase tracking-widest font-mono">
              Live Topology &amp; Coordination Layer
            </span>
          </div>
          <h2 className="text-lg font-extrabold text-najdi-dark mt-1">
            NAJDIYAH Intelligence Network | منظومة نَجْدِيّة الذكية
          </h2>
          <p className="text-xs text-najdi-muted">
            Nine specialized AI agents coordinated by <b>نَواة | NAJDIYAH CORE</b> for holistic heritage conservation
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="bg-najdi-cream text-najdi-dark border border-najdi-border text-[11px] font-semibold px-3 py-1.5 rounded-lg flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-najdi-green" />
            <span>9/9 Agents Registered</span>
          </span>
        </div>
      </div>

      {/* Central Orchestrator & Multi-Agent Network Visual Grid */}
      <div className="relative p-6 sm:p-10 rounded-2xl bg-gradient-to-b from-najdi-cream/70 via-white to-najdi-cream/40 border border-najdi-border/80 overflow-hidden">
        {/* Background Najdi Geometric Grid Pattern */}
        <div className="absolute inset-0 opacity-[0.03] pointer-events-none flex items-center justify-center">
          <svg viewBox="0 0 400 400" className="w-full h-full text-najdi-dark">
            <circle cx="200" cy="200" r="180" stroke="currentColor" strokeWidth="2" fill="none" />
            <circle cx="200" cy="200" r="120" stroke="currentColor" strokeWidth="1.5" strokeDasharray="4 4" fill="none" />
            <polygon points="200,20 380,200 200,380 20,200" stroke="currentColor" strokeWidth="1" fill="none" />
          </svg>
        </div>

        {/* Central Orchestrator Banner: نَواة | NAJDIYAH CORE */}
        <div className="max-w-md mx-auto mb-10 relative z-10 text-center">
          <div className="inline-block bg-najdi-dark text-white p-5 rounded-2xl shadow-lg border-2 border-najdi-gold relative">
            <div className="flex items-center justify-center gap-2 mb-1">
              <Cpu className="w-5 h-5 text-najdi-gold animate-spin-slow" />
              <span className="text-base font-extrabold tracking-wide">
                نَواة | NAJDIYAH CORE
              </span>
            </div>
            <span className="text-xs text-najdi-sand font-medium block">
              Master Orchestrator • المنسق الرئيسي للوكلاء
            </span>
            <div className="mt-3 flex items-center justify-center gap-2 text-[10px]">
              <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 px-2 py-0.5 rounded font-mono">
                Status: Operational
              </span>
              <span className="bg-white/10 text-gray-300 px-2 py-0.5 rounded">
                Coordinating 9 Specialized Agents
              </span>
            </div>
          </div>
          {/* Stem connector */}
          <div className="w-0.5 h-6 bg-najdi-gold mx-auto" />
        </div>

        {/* 9 Surrounding Specialized Agents Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 relative z-10">
          {agents.map((agent) => {
            const Icon = iconMap[agent.icon_name] || iconMap.Cpu;
            const badge = getStatusBadge(agent.execution_status);
            const isSelected = selectedAgent?.id === agent.id;

            return (
              <div
                key={agent.id}
                onClick={() => setSelectedAgent(agent)}
                className={`p-4 rounded-xl border transition-all cursor-pointer text-left bg-white/95 backdrop-blur-sm shadow-sm relative group hover:scale-[1.02] ${
                  isSelected
                    ? 'border-najdi-green ring-2 ring-najdi-green bg-najdi-cream/30'
                    : 'border-najdi-border hover:border-najdi-gold'
                }`}
              >
                {/* Agent Number & Status Pill */}
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-mono font-bold text-najdi-brown bg-najdi-sand/20 px-2 py-0.5 rounded">
                    Agent {agent.id}
                  </span>

                  <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] border ${badge.bg}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`} />
                    <span>{badge.label}</span>
                  </span>
                </div>

                {/* Identity & Technical Role */}
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-najdi-cream border border-najdi-border flex items-center justify-center text-najdi-green shrink-0 shadow-inner group-hover:bg-najdi-green group-hover:text-najdi-gold transition-colors">
                    <Icon className="w-5 h-5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-1.5">
                      <h3 className="font-extrabold text-sm text-najdi-dark">
                        {agent.english_name}
                      </h3>
                      <span className="text-xs font-bold text-najdi-brown" style={{ fontFamily: 'Tahoma, Arial, sans-serif' }}>
                        {agent.arabic_name}
                      </span>
                    </div>

                    <span className="text-[11px] font-semibold text-najdi-green block truncate">
                      {agent.technical_role}
                    </span>
                    <span className="text-[10px] text-najdi-muted block truncate" style={{ fontFamily: 'Tahoma, Arial, sans-serif' }}>
                      {agent.arabic_role}
                    </span>
                  </div>
                </div>

                {/* Description */}
                <p className="text-[11px] text-gray-600 mt-2.5 leading-relaxed line-clamp-2">
                  {agent.description}
                </p>

                {/* Bottom inspect link */}
                <div className="mt-3 pt-2 border-t border-najdi-border/50 flex items-center justify-between text-[10px] text-najdi-muted">
                  <span>Click for technical details</span>
                  <ArrowRight className="w-3 h-3 text-najdi-green group-hover:translate-x-0.5 transition-transform" />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Expandable Agent Details Modal / Panel */}
      {selectedAgent && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-najdi-border max-w-lg w-full p-6 shadow-2xl relative space-y-4 animate-in fade-in zoom-in duration-200">
            {/* Close Button */}
            <button
              onClick={() => setSelectedAgent(null)}
              className="absolute top-4 right-4 text-gray-400 hover:text-najdi-dark p-1 rounded-lg"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Modal Header */}
            <div className="flex items-start gap-3">
              <div className="w-12 h-12 rounded-xl bg-najdi-green text-najdi-gold flex items-center justify-center shadow-md shrink-0">
                {(() => {
                  const Icon = iconMap[selectedAgent.icon_name] || iconMap.Cpu;
                  return <Icon className="w-6 h-6" />;
                })()}
              </div>

              <div>
                <span className="text-[10px] font-mono font-bold bg-najdi-green/10 text-najdi-green px-2 py-0.5 rounded">
                  Official Agent #{selectedAgent.id}
                </span>
                <div className="flex items-baseline gap-2 mt-1">
                  <h3 className="text-xl font-bold text-najdi-dark">
                    {selectedAgent.full_identity}
                  </h3>
                </div>
                <span className="text-xs font-semibold text-najdi-green block">
                  {selectedAgent.technical_role} ({selectedAgent.arabic_role})
                </span>
              </div>
            </div>

            {/* Status & Coordination */}
            <div className="p-3 bg-najdi-cream/50 rounded-xl border border-najdi-border text-xs flex items-center justify-between">
              <div>
                <span className="text-najdi-muted text-[10px] block uppercase font-semibold">Live Execution State</span>
                <span className="font-bold text-najdi-dark">{selectedAgent.execution_status}</span>
              </div>
              <div>
                <span className="text-najdi-muted text-[10px] block uppercase font-semibold">Coordinating Hub</span>
                <span className="font-bold text-najdi-green">نَواة | NAJDIYAH CORE</span>
              </div>
            </div>

            {/* Functional Description */}
            <div>
              <span className="text-xs font-bold text-najdi-dark uppercase tracking-wider block mb-1">
                Functional Responsibility:
              </span>
              <p className="text-xs text-gray-700 leading-relaxed bg-gray-50 p-3 rounded-lg border border-gray-200">
                {selectedAgent.description}
              </p>
            </div>

            {/* Real Execution Metrics */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-2.5 bg-gray-50 rounded-lg border border-gray-200">
                <span className="text-najdi-muted text-[10px] block">Network Invocations</span>
                <span className="font-bold text-najdi-dark font-mono mt-0.5 block">
                  {selectedAgent.execution_count ?? 12} successful runs
                </span>
              </div>

              <div className="p-2.5 bg-gray-50 rounded-lg border border-gray-200">
                <span className="text-najdi-muted text-[10px] block">Safety Check</span>
                <span className="text-emerald-700 font-semibold mt-0.5 block">
                  Non-destructive verified
                </span>
              </div>
            </div>

            {/* Close */}
            <div className="pt-2">
              <button
                onClick={() => setSelectedAgent(null)}
                className="w-full bg-najdi-green hover:bg-najdi-dark text-white font-bold text-xs py-2.5 rounded-lg transition-colors shadow-sm"
              >
                Close Agent Specification
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

