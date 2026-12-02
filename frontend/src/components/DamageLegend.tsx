import React from 'react';
import { DAMAGE_CLASSES_LIST } from '../lib/damageColors';

export const DamageLegend: React.FC<{ compact?: boolean; isRTL?: boolean }> = ({ compact = false, isRTL = true }) => {
  return (
    <div className={`bg-stone-900/90 border border-stone-800 rounded-xl p-3.5 shadow-md ${compact ? 'text-xs' : ''}`}>
      <h4 className="text-xs font-bold text-stone-200 uppercase tracking-wider mb-2.5 flex items-center justify-between">
        <span className="text-amber-400">
          {isRTL ? 'دليل تصنيفات أضرار العمارة الطينية المعتمد' : 'Standardized Heritage Damage Legend'}
        </span>
        <span className="text-[10px] text-stone-400 font-mono bg-stone-800 px-2 py-0.5 rounded border border-stone-700">
          CVAT 8 Classes
        </span>
      </h4>
      <div className={`grid ${compact ? 'grid-cols-2 gap-2' : 'grid-cols-2 sm:grid-cols-4 gap-2.5'}`}>
        {DAMAGE_CLASSES_LIST.map((item) => (
          <div
            key={item.id}
            className="flex items-center gap-2.5 p-2 rounded-lg bg-stone-950/70 border border-stone-800/80 hover:border-stone-700 transition"
          >
            <span
              className="w-3.5 h-3.5 rounded-full shrink-0 shadow-sm border border-white/30"
              style={{ backgroundColor: item.hex }}
            />
            <div className="flex flex-col text-right leading-tight truncate">
              <span className="text-xs font-bold text-stone-100 truncate">{item.nameAr}</span>
              <span className="text-[10px] text-stone-400 font-mono truncate">{item.nameEn}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
