import React from 'react';

export const DAMAGE_COLORS = [
  { name: 'Cracks', nameAr: 'شروخ وتصدعات', color: '#E63946', desc: 'Structural and surface fissures' },
  { name: 'Visible Moisture Indicator', nameAr: 'مؤشر رطوبة ظاهر', color: '#1D3557', desc: 'Capillary dampness & surface staining' },
  { name: 'Erosion', nameAr: 'تعرية بفعل الرياح والأمطار', color: '#E76F51', desc: 'Surface weathering & wash grooves' },
  { name: 'Loss of Earthen Material', nameAr: 'فقدان مادة الطين', color: '#C85A17', desc: 'Voids, hollows, and detached mudbricks' },
  { name: 'Surface Coating Deterioration', nameAr: 'تدهور الطلاء ولياسة الطين', color: '#E9C46A', desc: 'Flaking plaster or detached Nourah wash' },
  { name: 'Reviewed and Resolved', nameAr: 'تمت المراجعة والمعالجة', color: '#2A9D8F', desc: 'Verified and addressed by specialist' },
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

