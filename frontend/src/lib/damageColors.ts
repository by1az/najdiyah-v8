/**
 * NAJDIYAH HERITAGE PLATFORM - CENTRAL UNIFIED DAMAGE COLOR SYSTEM
 * Colours are identical to lib/damageKey.ts (the site-wide key from the CVAT annotation labels).
 *
 * Official Approved Color Palette for Mud-Brick Architecture Deterioration
 * Strict Class ID (0..7) bindings matching CVAT data.yaml & YOLO models:
 *
 * 0: Cracks                 -> #FF0000 (أحمر ناصع)
 * 1: Plaster Peeling        -> #FF8C00 (برتقالي داكن)
 * 2: Moisture Damage        -> #007BFF (أزرق صريح)
 * 3: Mud Erosion            -> #8B4513 (بني طيني تقليدي)
 * 4: Material Loss          -> #FFD700 (أصفر ذهبي)
 * 5: Surface Deterioration  -> #9370DB (بنفسجي معتدل)
 * 6: Salt Efflorescence     -> #FFFFFF (أبيض ناصع)
 * 7: Base Erosion           -> #00A651 (أخضر زمردي)
 */

export interface DamageClassDefinition {
  id: number;
  nameEn: string;
  nameAr: string;
  hex: string;
  hexNumber: number; // for Three.js 0xRRGGBB
  border: string;    // Tailwind border class
  bg: string;        // Tailwind background badge class
  text: string;      // Tailwind text class
  descAr: string;
  descEn: string;
}

export const NAJDIYAH_DAMAGE_CLASSES: Record<number, DamageClassDefinition> = {
  0: {
    id: 0,
    nameEn: 'Cracks',
    nameAr: 'التشققات والشروخ',
    hex: '#E53935',
    hexNumber: 0xe53935,
    border: 'border-red-500',
    bg: 'bg-red-500/15',
    text: 'text-red-400',
    descAr: 'شروخ وتصدعات إنشائية وشعرية في بدن الجدار الطيني',
    descEn: 'Structural & hairline fissures in earthen mud-brick fabric'
  },
  1: {
    id: 1,
    nameEn: 'Plaster Peeling',
    nameAr: 'تقشر النورة واللياسة',
    hex: '#F28C28',
    hexNumber: 0xf28c28,
    border: 'border-orange-500',
    bg: 'bg-orange-500/15',
    text: 'text-orange-400',
    descAr: 'تقشر وانفصال طبقات اللياسة الطينية أو النورة الكلسية',
    descEn: 'Flaking and detachment of lime plaster (Nourah) and clay wash'
  },
  2: {
    id: 2,
    nameEn: 'Moisture Damage',
    nameAr: 'أضرار الرطوبة والتشريب',
    hex: '#2F80ED',
    hexNumber: 0x2f80ed,
    border: 'border-blue-500',
    bg: 'bg-blue-500/15',
    text: 'text-blue-400',
    descAr: 'رطوبة صاعدة أو ارتشاحات مائية مسببة للتبقع والضعف',
    descEn: 'Capillary rising damp, water infiltration and wetting stains'
  },
  3: {
    id: 3,
    nameEn: 'Mud Erosion',
    nameAr: 'التعرية الطينية وتآكل الحواف',
    hex: '#8B5A3C',
    hexNumber: 0x8b5a3c,
    border: 'border-amber-800',
    bg: 'bg-amber-900/30',
    text: 'text-amber-500',
    descAr: 'نحت وتآكل كتل الطين بفعل عوامل التعرية والرياح ومسارات المطر',
    descEn: 'Mud matrix erosion, runoff rills and atmospheric weathering'
  },
  4: {
    id: 4,
    nameEn: 'Material Loss',
    nameAr: 'فقدان المادة والانهيار الموضعي',
    hex: '#F2C94C',
    hexNumber: 0xf2c94c,
    border: 'border-yellow-500',
    bg: 'bg-yellow-500/15',
    text: 'text-yellow-400',
    descAr: 'فقدان أجزاء من المداميك، فجوات غائرة أو انهيارات موضعية',
    descEn: 'Cavities, collapsed mud blocks, and missing earthen volume'
  },
  5: {
    id: 5,
    nameEn: 'Surface Deterioration',
    nameAr: 'تدهور وتفتت السطح',
    hex: '#8E6CC8',
    hexNumber: 0x8e6cc8,
    border: 'border-purple-400',
    bg: 'bg-purple-500/15',
    text: 'text-purple-300',
    descAr: 'تفتت السطح الخارجي وظهور مسامية وحبيبات الطين غير المتماسكة',
    descEn: 'Surface powdering, crumbling and friable superficial clay decay'
  },
  6: {
    id: 6,
    nameEn: 'Salt Efflorescence',
    nameAr: 'التزهير والأملاح السطحية',
    hex: '#F4F4F4',
    hexNumber: 0xf4f4f4,
    border: 'border-stone-300',
    bg: 'bg-white/20',
    text: 'text-white',
    descAr: 'تبلور وتراكم الأملاح البيضاء نتيجة تبخر الرطوبة الباطنية',
    descEn: 'Subflorescence and crystallized white salt crusts on wall face'
  },
  7: {
    id: 7,
    nameEn: 'Base Erosion',
    nameAr: 'تآكل قاعدة الجدار',
    hex: '#2E9D5B',
    hexNumber: 0x2e9d5b,
    border: 'border-emerald-500',
    bg: 'bg-emerald-500/15',
    text: 'text-emerald-400',
    descAr: 'قصم وتآكل الحافة السفلية الحاملة للجدار عند الاتصال بالأرض',
    descEn: 'Basal undercutting, ground splash erosion and plinth coving'
  }
};

/**
 * Array of all 8 standardized classes in order (0..7)
 */
export const DAMAGE_CLASSES_LIST: DamageClassDefinition[] = Object.values(NAJDIYAH_DAMAGE_CLASSES);

/**
 * Normalization dictionary mapping names, aliases, and legacy labels to official class IDs
 */
const ALIAS_TO_ID_MAP: Record<string, number> = {
  // English Exact
  'cracks': 0,
  'crack': 0,
  'plaster peeling': 1,
  'plaster_peeling': 1,
  'moisture damage': 2,
  'moisture_damage': 2,
  'mud erosion': 3,
  'mud_erosion': 3,
  'material loss': 4,
  'material_loss': 4,
  'surface deterioration': 5,
  'surface_deterioration': 5,
  'salt efflorescence': 6,
  'salt_efflorescence': 6,
  'base erosion': 7,
  'base_erosion': 7,

  // Arabic Exact
  'التشققات والشروخ': 0,
  'تشققات': 0,
  'شروخ': 0,
  'تقشر النورة': 1,
  'تقشر النورة واللياسة': 1,
  'تقشر اللياسة': 1,
  'الرطوبة': 2,
  'أضرار الرطوبة والتشريب': 2,
  'التعرية الطينية': 3,
  'التعرية الطينية وتآكل الحواف': 3,
  'فقدان أجزاء من الجدار': 4,
  'فقدان المادة والانهيار الموضعي': 4,
  'تآكل السطح': 5,
  'تدهور وتفتت السطح': 5,
  'التزهير الملحي': 6,
  'التزهير والأملاح السطحية': 6,
  'تآكل قاعدة الجدار': 7,

  // Legacy & synonym mappings
  'surface coating deterioration': 1,
  'visible moisture indicator': 2,
  'erosion': 3,
  'loss of earthen material': 4,
  'deterioration': 5,
  'efflorescence': 6,
  'undercutting': 7
};

/**
 * Resolves any class ID, English name, Arabic name or alias to the official DamageClassDefinition.
 */
export function getDamageClass(idOrName?: number | string | null): DamageClassDefinition {
  if (idOrName === undefined || idOrName === null) {
    return NAJDIYAH_DAMAGE_CLASSES[0]; // fallback
  }

  if (typeof idOrName === 'number') {
    const found = NAJDIYAH_DAMAGE_CLASSES[idOrName];
    if (found) return found;
  }

  const str = String(idOrName).trim().toLowerCase();

  // Check if string is a number '0'..'7'
  const parsedNum = parseInt(str, 10);
  if (!isNaN(parsedNum) && NAJDIYAH_DAMAGE_CLASSES[parsedNum]) {
    return NAJDIYAH_DAMAGE_CLASSES[parsedNum];
  }

  // Lookup alias map
  if (ALIAS_TO_ID_MAP[str] !== undefined) {
    return NAJDIYAH_DAMAGE_CLASSES[ALIAS_TO_ID_MAP[str]];
  }

  // Substring match
  for (const [alias, classId] of Object.entries(ALIAS_TO_ID_MAP)) {
    if (str.includes(alias) || alias.includes(str)) {
      return NAJDIYAH_DAMAGE_CLASSES[classId];
    }
  }

  return NAJDIYAH_DAMAGE_CLASSES[0];
}

/**
 * Returns hex color string for a class (e.g. '#FF0000')
 */
export function getDamageColor(idOrName?: number | string | null): string {
  return getDamageClass(idOrName).hex;
}

/**
 * Returns numeric hex for Three.js materials (e.g. 0xff0000)
 */
export function getDamageHexNumber(idOrName?: number | string | null): number {
  return getDamageClass(idOrName).hexNumber;
}

/**
 * Returns RGBA string for canvas overlays with specified alpha
 */
export function getDamageColorRgba(idOrName?: number | string | null, alpha: number = 0.4): string {
  const hex = getDamageColor(idOrName);
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Severity Color Standards (Preserved for risk assessment workflows, correlated with damage)
 */
export const SEVERITY_COLORS = {
  critical: { hex: '#E63946', bg: 'bg-red-500/20', border: 'border-red-500', nameAr: 'حرج جداً / تدخل فوري', nameEn: 'Critical / Urgent' },
  high: { hex: '#F97316', bg: 'bg-orange-500/20', border: 'border-orange-500', nameAr: 'مرتفع / أولوية صيانة', nameEn: 'High Priority' },
  moderate: { hex: '#EAB308', bg: 'bg-yellow-500/20', border: 'border-yellow-500', nameAr: 'متوسط / رصد دوري', nameEn: 'Moderate' },
  low: { hex: '#10B981', bg: 'bg-emerald-500/20', border: 'border-emerald-500', nameAr: 'بسيط / مستقر', nameEn: 'Low / Stable' },
};

export function getSeverityColor(severity?: string | null): typeof SEVERITY_COLORS['moderate'] {
  if (!severity || typeof severity !== 'string') return SEVERITY_COLORS.moderate;
  const s = severity.toLowerCase();
  if (s.includes('critical') || s.includes('urgent') || s.includes('حرج')) return SEVERITY_COLORS.critical;
  if (s.includes('high') || s.includes('مرتفع')) return SEVERITY_COLORS.high;
  if (s.includes('moderate') || s.includes('متوسط')) return SEVERITY_COLORS.moderate;
  if (s.includes('low') || s.includes('بسيط') || s.includes('منخفض')) return SEVERITY_COLORS.low;
  return SEVERITY_COLORS.moderate;
}
