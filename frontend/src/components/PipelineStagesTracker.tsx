'use client';

import React from 'react';
import { CheckCircle2, Circle, Loader2, AlertTriangle, OctagonX } from 'lucide-react';
import { PIPELINE_STAGES, PipelineStage, StageStatus } from '../lib/pipelineStages';

const STATUS_LABEL: Record<StageStatus, { ar: string; en: string; cls: string }> = {
  pending: { ar: 'قيد الانتظار', en: 'Pending', cls: 'bg-gray-100 text-gray-600 border-gray-300' },
  running: { ar: 'قيد التنفيذ', en: 'Running', cls: 'bg-blue-50 text-blue-800 border-blue-300' },
  completed: { ar: 'مكتملة', en: 'Completed', cls: 'bg-emerald-50 text-emerald-800 border-emerald-300' },
  needs_review: { ar: 'تحتاج مراجعة', en: 'Needs review', cls: 'bg-purple-50 text-purple-800 border-purple-300' },
  stopped: { ar: 'متوقفة', en: 'Stopped', cls: 'bg-rose-50 text-rose-800 border-rose-300' }
};

function StageIcon({ status }: { status: StageStatus }) {
  switch (status) {
    case 'running': return <Loader2 className="w-4 h-4 text-blue-600 animate-spin" />;
    case 'completed': return <CheckCircle2 className="w-4 h-4 text-emerald-600" />;
    case 'needs_review': return <AlertTriangle className="w-4 h-4 text-purple-600" />;
    case 'stopped': return <OctagonX className="w-4 h-4 text-rose-600" />;
    default: return <Circle className="w-4 h-4 text-gray-400" />;
  }
}

/** The five NAWA stages with their live state. Without `stages`, all are shown as pending. */
export const PipelineStagesTracker: React.FC<{ stages?: PipelineStage[] | null; isRTL: boolean; compact?: boolean }> = ({ stages, isRTL, compact }) => {
  const list: PipelineStage[] = stages && stages.length
    ? stages
    : PIPELINE_STAGES.map(s => ({ ...s, status: 'pending' as StageStatus }));

  return (
    <ol className={`grid gap-2 ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-5'}`} dir={isRTL ? 'rtl' : 'ltr'} data-nj-keep="">
      {list.map(s => {
        const lbl = STATUS_LABEL[s.status];
        return (
          <li key={s.agent} className="rounded-lg border border-najdi-border bg-white p-2.5 text-najdi-dark">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <StageIcon status={s.status} />
                <span className="text-[10px] font-mono text-najdi-muted">{s.stage}</span>
                <b className="text-xs truncate">{s.name_ar}</b>
                <span className="text-[10px] text-najdi-brown font-semibold">{s.agent}</span>
              </div>
              <span className={`text-[9.5px] px-1.5 py-0.5 rounded-full border whitespace-nowrap ${lbl.cls}`}>
                {isRTL ? lbl.ar : lbl.en}
              </span>
            </div>
            <p className="text-[10.5px] text-najdi-muted mt-1 leading-snug">{isRTL ? s.role_ar : s.role_en}</p>
            {s.message && <p className="text-[10.5px] text-gray-700 mt-1 leading-snug">{s.message}</p>}
          </li>
        );
      })}
    </ol>
  );
};
