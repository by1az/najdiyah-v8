'use client';

import React, { useState, useEffect } from 'react';
import { AGENTS_TOPOLOGY, AgentNode, AgentStep } from '../lib/data/agents_topology';
import { api } from '../lib/api';
import { useLanguage } from '../lib/LanguageContext';
import { X } from 'lucide-react';

interface StepPillProps {
  step: AgentStep;
  color: string;
  isRTL: boolean;
  dark?: boolean;
}

const StepPill: React.FC<StepPillProps> = ({ step, color, isRTL, dark }) => {
  const isAct = step.kind === 'act';
  const style: React.CSSProperties = isAct
    ? { background: color, color: '#fff', borderColor: color }
    : step.kind === 'in'
    ? {
        background: dark ? 'rgba(255,255,255,.12)' : `${color}1A`,
        color: dark ? '#F3EBDD' : '#2A1E16',
        borderColor: 'transparent'
      }
    : {
        background: dark ? 'transparent' : '#FFFDF8',
        color: dark ? '#F3EBDD' : '#2A1E16',
        borderColor: dark ? '#D6A24E' : color,
        borderStyle: 'dashed'
      };

  return (
    <div className="flex items-center gap-2 rounded-xl border px-2.5 py-2 text-[12px] leading-snug" style={style}>
      <span
        className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0"
        style={isAct ? { background: '#fff', color } : { background: dark ? '#D6A24E' : color, color: '#fff' }}
      >
        {step.n}
      </span>
      <span className={isAct ? 'font-semibold' : ''}>{isRTL ? step.ar : step.en}</span>
    </div>
  );
};

export interface AgentHubVisualizationProps {
  embedded?: boolean;
}

export const AgentHubVisualization: React.FC<AgentHubVisualizationProps> = ({ embedded = false }) => {
  const { isRTL } = useLanguage();
  const [networkData, setNetworkData] = useState<any>(null);
  const [selectedAgent, setSelectedAgent] = useState<AgentNode | null>(null);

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

  const agents = AGENTS_TOPOLOGY.agents;
  const orchestrator = {
    ...AGENTS_TOPOLOGY.orchestrator,
    ...(networkData?.orchestrator || {})
  };

  return (
    <div
      className={
        embedded
          ? 'nj-agents space-y-5'
          : 'nj-agents bg-white rounded-2xl border border-najdi-border p-5 sm:p-6 shadow-sm space-y-5'
      }
      dir={isRTL ? 'rtl' : 'ltr'}
    >
      {!embedded && (
        <div className="pb-4 border-b border-najdi-border">
          <h2 className="text-lg font-extrabold text-najdi-dark">
            {isRTL ? 'منظومة نَجْدِيّة الذكية' : 'NAJDIYAH Intelligence Network'}
          </h2>
          <p className="text-xs text-najdi-muted mt-1">
            {isRTL
              ? 'نَواة نجديّة وأربعة وكلاء ذكاء اصطناعي، تعمل بالتسلسل من الخطوة 1 إلى الخطوة 15 داخل المتصفح'
              : 'Najdiyah Core and four AI agents, working in sequence from step 1 to step 15 inside the browser'}
          </p>
        </div>
      )}

      {/* Central Orchestrator: نَواة نجديّة | NAJDIYAH CORE */}
      <div className="flex flex-col items-center text-center">
        <img src={orchestrator.avatar} alt="" className="w-28 h-36 object-cover rounded-xl shadow-md" />
        <h3
          className="text-2xl font-bold mt-2 text-[#4C7A5C]"
          style={{ fontFamily: isRTL ? '"Aref Ruqaa", serif' : undefined }}
        >
          {isRTL ? orchestrator.arabic_name : 'Najdiyah Core'}
        </h3>
        <p className="text-[11px] text-najdi-muted">
          {isRTL ? orchestrator.arabic_role : orchestrator.technical_role}
        </p>
        <p className="text-[12px] text-najdi-dark/80 mt-2 leading-relaxed max-w-xl">
          {isRTL ? orchestrator.description_ar : orchestrator.description}
        </p>
        <div className="flex flex-wrap justify-center gap-2 mt-3">
          {orchestrator.steps.map((step: AgentStep) => (
            <StepPill key={step.n} step={step} color="#4C7A5C" isRTL={isRTL} />
          ))}
        </div>
      </div>

      {/* 4 Specialized Agents Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {agents.map((agent) => (
          <button
            key={agent.id}
            type="button"
            onClick={() => setSelectedAgent(agent)}
            className="text-start rounded-2xl border-2 bg-[#FFFDF8] p-3 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all flex flex-col"
            style={{ borderColor: agent.color }}
          >
            <img src={agent.avatar} alt="" className="w-28 h-36 object-cover rounded-xl mx-auto" />
            <h3
              className="text-center text-2xl font-bold mt-2"
              style={{ color: agent.color, fontFamily: isRTL ? '"Aref Ruqaa", serif' : undefined }}
            >
              {isRTL ? agent.arabic_name : agent.english_name}
            </h3>
            <p className="text-center text-[11px] text-najdi-muted mb-3">
              {isRTL ? agent.arabic_role : agent.technical_role}
            </p>
            <div className="space-y-1.5 mt-auto">
              {agent.steps.map((step) => (
                <StepPill key={step.n} step={step} color={agent.color} isRTL={isRTL} />
              ))}
            </div>
          </button>
        ))}
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[11px] text-najdi-muted">
        <span className="flex items-center gap-1.5">
          <i
            className="inline-block w-6 h-3 rounded-full"
            style={{ background: '#4C7A5C1A', border: '1px solid #4C7A5C' }}
          />
          {isRTL ? 'طلب من النواة' : 'Request from the core'}
        </span>
        <span className="flex items-center gap-1.5">
          <i className="inline-block w-6 h-3 rounded-full" style={{ background: '#4C7A5C' }} />
          {isRTL ? 'عمل الوكيل' : "Agent's work"}
        </span>
        <span className="flex items-center gap-1.5">
          <i className="inline-block w-6 h-3 rounded-full" style={{ border: '1px dashed #4C7A5C' }} />
          {isRTL ? 'نتيجة تعود للنواة' : 'Result returned to the core'}
        </span>
      </div>

      {/* Agent Details Modal */}
      {selectedAgent && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedAgent(null)}
        >
          <div
            className="bg-white rounded-2xl border border-najdi-border max-w-lg w-full p-6 shadow-2xl relative space-y-4"
            dir={isRTL ? 'rtl' : 'ltr'}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setSelectedAgent(null)}
              className="absolute top-4 end-4 text-gray-400 hover:text-najdi-dark p-1 rounded-lg"
              aria-label="close"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-4">
              <img src={selectedAgent.face} alt="" className="w-16 h-16 rounded-full shrink-0" />
              <div>
                <h3
                  className="text-2xl font-bold"
                  style={{
                    color: selectedAgent.color,
                    fontFamily: isRTL ? '"Aref Ruqaa", serif' : undefined
                  }}
                >
                  {isRTL ? selectedAgent.arabic_name : selectedAgent.english_name}
                </h3>
                <span className="text-xs font-semibold text-najdi-green block">
                  {isRTL ? selectedAgent.arabic_role : selectedAgent.technical_role}
                </span>
              </div>
            </div>

            <p className="text-sm text-gray-700 leading-relaxed bg-gray-50 p-3 rounded-lg border border-gray-200">
              {isRTL ? selectedAgent.description_ar : selectedAgent.description}
            </p>

            {selectedAgent.capabilities && (
              <ul className="text-xs space-y-1.5">
                {selectedAgent.capabilities.map((cap) => (
                  <li key={cap.key} className="flex gap-2">
                    <b style={{ color: selectedAgent.color }}>•</b>
                    <span>
                      <b>{isRTL ? cap.name_ar : cap.name_en}</b>
                      {isRTL ? '' : `: ${cap.description}`}
                    </span>
                  </li>
                ))}
              </ul>
            )}

            <div className="space-y-1.5">
              {selectedAgent.steps.map((step) => (
                <StepPill key={step.n} step={step} color={selectedAgent.color} isRTL={isRTL} />
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
