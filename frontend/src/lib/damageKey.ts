/**
 * The single colour key for damage types used everywhere on the site (boxes on photos, map,
 * filters, review, reports). Classes and colours follow the manual annotation labels (CVAT project).
 */
export interface DamageKeyItem {
  id: string;        // canonical class name
  nameAr: string;
  nameEn: string;
  color: string;     // fill / stroke colour
  text: string;      // readable text colour on top of `color`
}

export const DAMAGE_KEY: DamageKeyItem[] = [
  { id: 'Cracks', nameAr: 'التشققات والشروخ', nameEn: 'Cracks', color: '#E53935', text: '#FFFFFF' },
  { id: 'Plaster Peeling', nameAr: 'تقشر النورة', nameEn: 'Plaster Peeling', color: '#F28C28', text: '#FFFFFF' },
  { id: 'Moisture Damage', nameAr: 'الرطوبة', nameEn: 'Moisture Damage', color: '#2F80ED', text: '#FFFFFF' },
  { id: 'Mud Erosion', nameAr: 'التعرية الطينية', nameEn: 'Mud Erosion', color: '#8B5A3C', text: '#FFFFFF' },
  { id: 'Material Loss', nameAr: 'فقدان أجزاء من الجدار', nameEn: 'Material Loss', color: '#F2C94C', text: '#3B2F0B' },
  { id: 'Surface Deterioration', nameAr: 'تآكل السطح', nameEn: 'Surface Deterioration', color: '#8E6CC8', text: '#FFFFFF' },
  { id: 'Salt Efflorescence', nameAr: 'التزهير الملحي', nameEn: 'Salt Efflorescence', color: '#F4F4F4', text: '#333333' },
  { id: 'Base Erosion', nameAr: 'تآكل قاعدة الجدار', nameEn: 'Base Erosion', color: '#2E9D5B', text: '#FFFFFF' }
];

/** Older class names stored in existing records, mapped to the key. */
const ALIASES: Record<string, string> = {
  'cracks': 'Cracks',
  'structural_crack': 'Cracks',
  'structural crack': 'Cracks',
  'structural through-crack': 'Cracks',
  'surface coating deterioration': 'Plaster Peeling',
  'plaster peeling': 'Plaster Peeling',
  'visible moisture indicator': 'Moisture Damage',
  'moisture damage': 'Moisture Damage',
  'moisture': 'Moisture Damage',
  'erosion': 'Mud Erosion',
  'mud erosion': 'Mud Erosion',
  'loss of earthen material': 'Material Loss',
  'material loss': 'Material Loss',
  'surface deterioration': 'Surface Deterioration',
  'salt efflorescence': 'Salt Efflorescence',
  'base erosion': 'Base Erosion'
};

const UNKNOWN: DamageKeyItem = { id: 'Other', nameAr: 'تلف آخر', nameEn: 'Other', color: '#6B7280', text: '#FFFFFF' };

/** Returns the canonical class id for any stored class name. */
export function canonicalDamageClass(cls?: string | null): string {
  const k = String(cls || '').trim().toLowerCase();
  return ALIASES[k] || DAMAGE_KEY.find((d) => d.id.toLowerCase() === k)?.id || String(cls || '');
}

/** Colour and names for any stored class name. */
export function damageKey(cls?: string | null): DamageKeyItem {
  const id = canonicalDamageClass(cls);
  return DAMAGE_KEY.find((d) => d.id === id) || { ...UNKNOWN, nameEn: String(cls || 'Other'), nameAr: String(cls || UNKNOWN.nameAr) };
}

/** True when a stored class belongs to the given key id. */
export function isDamageClass(cls: string | undefined | null, id: string): boolean {
  return canonicalDamageClass(cls) === id;
}
