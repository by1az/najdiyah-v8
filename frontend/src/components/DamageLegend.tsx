import React from 'react';

export const DAMAGE_COLORS = [
  { name: 'Cracks', nameAr: 'التشققات والشروخ', color: '#E63946', desc: 'Structural and surface fissures | شروخ إنشائية وشعرية' },
  { name: 'Surface Coating Deterioration', nameAr: 'تساقط الطلاء أو الطبقات السطحية', color: '#F97316', desc: 'Flaking plaster or detached Nourah wash | تقشر وانفصال اللياسة والنورة' },
  { name: 'Visible Moisture Indicator', nameAr: 'آثار الرطوبة على الجدران', color: '#2563EB', desc: 'Capillary dampness & surface staining | رطوبة صاعدة وتبقعات سطحية' },
  { name: 'Erosion', nameAr: 'التآكل أو التفتت السطحي', color: '#9333EA', desc: 'Surface weathering & wash grooves | تآكل بفعل الرياح والأمطار وتجوية' },
  { name: 'Loss of Earthen Material', nameAr: 'تدهور وتجويف المادة الطينية', color: '#7C3AED', desc: 'Voids, hollows, and detached mudbricks | فجوات غائرة في بدن الجدار' },
  { name: 'Reviewed and Resolved', nameAr: 'معتمد بعد مراجعة المختص', color: '#10B981', desc: 'Verified and approved by specialist | حالة معتمدة هندسياً' },
];

export const DamageLegend: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  return (
    <div className={`bg-white rounded-lg border border-najdi-border p-3.5 shadow-sm ${compact ? 'text-xs' : ''}`}>
      <h4 className="text-xs font-bold text-najdi-dark uppercase tracking-wider mb-2.5 flex items-center justify-between">
        <span>Standardized Heritage Damage Legend</span>
        <span className="text-[10px] text-najdi-muted font-normal">دليل ألوان التلف</span>
      </h4>
      <div className={`grid ${compact ? 'grid-cols-2 gap-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5'}`}>
        {DAMAGE_COLORS.map((item) => (
          <div key={item.name} className="flex items-center gap-2.5">
            <span
              className="w-3.5 h-3.5 rounded-full shrink-0 shadow-sm border border-black/10"
              style={{ backgroundColor: item.color }}
            />
            <div className="flex flex-col text-left leading-tight">
              <span className="text-xs font-semibold text-najdi-dark">{item.name}</span>
              <span className="text-[10px] text-najdi-muted" style={{ fontFamily: 'Tahoma, Arial, sans-serif' }}>
                {item.nameAr}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

