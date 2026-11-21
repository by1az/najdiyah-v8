import Dexie, { Table } from 'dexie';
import buildingsSeed from '../data/buildings_seed.json';
import inspectionsSeed from '../data/inspections_seed.json';

export interface BuildingRecord {
  id: number;
  code: string;
  name_ar: string;
  name_en: string;
  district_ar: string;
  district_en: string;
  lat: number;
  lng: number;
  significance_ar?: string;
  significance_en?: string;
  historical_period_ar?: string;
  construction_technique_ar?: string;
}

export interface InspectionRecord {
  id: number;
  code: string;
  building_id: number;
  inspector_name?: string;
  created_at: string;
  status: string;
  damage_level?: string;
  damage_level_ar?: string;
  affected_area_percentage?: number;
  image_data_url?: string;
  mask_data_url?: string;
  detections?: any[];
  quality_metrics?: any;
  recommendations?: any[];
  specialist_review?: any;
  notes?: string;
}

class NajdiyahDatabase extends Dexie {
  buildings!: Table<BuildingRecord, number>;
  inspections!: Table<InspectionRecord, number>;

  constructor() {
    super('NajdiyahHeritageDB');
    this.version(1).stores({
      buildings: '++id, code, name_ar, district_ar',
      inspections: '++id, code, building_id, created_at, status, damage_level'
    });
  }

  async seedDefaultsIfNeeded() {
    const buildingCount = await this.buildings.count();
    if (buildingCount === 0) {
      console.log('Seeding initial At-Turaif buildings into IndexedDB...');
      const cleanedBuildings: BuildingRecord[] = (buildingsSeed as any[]).map((b, idx) => ({
        id: b.id || idx + 1,
        code: b.code || `BLD-TUR-${idx + 1}`,
        name_ar: b.name_ar || b.name || 'مبنى تراثي',
        name_en: b.name_en || 'Historic Heritage Building',
        district_ar: b.district || 'حي الطريف بالدرعية',
        district_en: 'At-Turaif District',
        lat: Number(b.lat) || 24.7335,
        lng: Number(b.lng) || 46.5745,
        significance_ar: b.architectural_description || 'مبنى أثري ضمن موقع التراث العالمي لليونسكو #1329',
        historical_period_ar: 'الدولة السعودية الأولى (القرن 18)',
        construction_technique_ar: 'مداميك الطين واللبن وقواعد الحجر الجيري وأسقف الأثل وجريد النخل'
      }));
      await this.buildings.bulkAdd(cleanedBuildings);
    }

    const inspCount = await this.inspections.count();
    if (inspCount === 0 && inspectionsSeed && inspectionsSeed.length > 0) {
      console.log('Seeding initial historical inspections into IndexedDB...');
      const cleaned = (inspectionsSeed as any[]).map((insp, idx) => ({
        id: insp.id || idx + 1,
        code: insp.code || `INSP-TUR-${1000 + idx}`,
        building_id: insp.building_id || 1,
        inspector_name: insp.inspector_name || 'فاحص هيئة التراث الميداني',
        created_at: insp.created_at || new Date().toISOString(),
        status: insp.status || 'Reviewed',
        damage_level: insp.damage_level || 'Moderate',
        damage_level_ar: insp.damage_level_ar || 'متوسط',
        affected_area_percentage: insp.affected_area_percentage || 4.2,
        notes: insp.notes || 'توثيق حالة الجدار الطيني ومرازيب الأثل'
      }));
      await this.inspections.bulkAdd(cleaned);
    }
  }
}

export const db = new NajdiyahDatabase();

if (typeof window !== 'undefined') {
  db.seedDefaultsIfNeeded().catch(err => {
    console.warn('IndexedDB auto-seed notice:', err);
  });
}
