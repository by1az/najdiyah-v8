import React from 'react';

import { DAMAGE_KEY } from '../lib/damageKey';

/** The single damage colour key (same labels and colours as the manual annotation project). */
export const DAMAGE_COLORS = DAMAGE_KEY.map((k) => ({ name: k.nameEn, nameAr: k.nameAr, color: k.color }));

export const DamageLegend: React.FC<{ compact?: boolean; isRTL?: boolean }> = ({ compact = false }) => {
  return (
    <div className={`bg-white rounded-lg border border-najdi-border p-3.5 shadow-sm ${compact ? 'text-xs' : ''}`}>
      <h4 className="text-xs font-bold text-najdi-dark uppercase tracking-wider mb-2.5 flex items-center justify-between">
        <span>مفتاح ألوان التلف</span>
        <span className="text-[10px] text-najdi-muted font-normal">Damage colour key</span>
      </h4>
      <div className={`grid ${compact ? 'grid-cols-2 gap-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5'}`}>
        {DAMAGE_COLORS.map((item) => (
          <div key={item.name} className="flex items-center gap-2.5">
            <span
              className="w-3.5 h-3.5 rounded-full shrink-0 shadow-sm border border-black/10"
              style={{ backgroundColor: item.color }}
            />
            <div className="flex flex-col leading-tight">
              <span className="text-xs font-semibold text-najdi-dark">{item.nameAr}</span>
              <span className="text-[10px] text-najdi-muted">{item.name}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

