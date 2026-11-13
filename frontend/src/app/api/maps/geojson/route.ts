import { NextRequest, NextResponse } from 'next/server';

const GEOJSON_DATA = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates: [46.5746, 24.7342]
      },
      properties: {
        id: 1,
        inspection_id: 1,
        building_id: 1,
        building_name_en: "Salwa Palace (Qasr Salwa)",
        building_name_ar: "قصر سلوى",
        damage_class: "Cracks",
        damage_class_ar: "تشققات في البناء الطيني",
        severity: "High",
        severity_color: "#E63946",
        affected_area_percentage: 4.8,
        status: "Specialist Review"
      }
    },
    {
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates: [46.5758, 24.7345]
      },
      properties: {
        id: 2,
        inspection_id: 2,
        building_id: 4,
        building_name_en: "At-Turaif Historic Bathhouse",
        building_name_ar: "حمام طريف التاريخي",
        damage_class: "Visible Moisture Indicator",
        damage_class_ar: "مؤشرات الرطوبة الظاهرة والأملاح",
        severity: "High",
        severity_color: "#1D3557",
        affected_area_percentage: 6.7,
        status: "Approved"
      }
    },
    {
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates: [46.5741, 24.7332]
      },
      properties: {
        id: 3,
        inspection_id: 3,
        building_id: 3,
        building_name_en: "Subalah of Moudhi",
        building_name_ar: "سبالة موضي",
        damage_class: "Erosion",
        damage_class_ar: "تآكل السطح وأخاديد السيول",
        severity: "Moderate",
        severity_color: "#E76F51",
        affected_area_percentage: 8.5,
        status: "Approved"
      }
    },
    {
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates: [46.5752, 24.7338]
      },
      properties: {
        id: 4,
        inspection_id: 4,
        building_id: 2,
        building_name_en: "Saad bin Saud Palace",
        building_name_ar: "قصر سعد بن سعود",
        damage_class: "Surface Coating Deterioration",
        damage_class_ar: "تقشر وتساقط طبقات اللياسة والنورة",
        severity: "Moderate",
        severity_color: "#E9C46A",
        affected_area_percentage: 3.9,
        status: "Specialist Review"
      }
    },
    {
      type: "Feature",
      geometry: {
        type: "Point",
        coordinates: [46.5740, 24.7339]
      },
      properties: {
        id: 5,
        inspection_id: 5,
        building_id: 6,
        building_name_en: "Imam Mohammad bin Saud Mosque",
        building_name_ar: "جامع الإمام محمد بن سعود",
        damage_class: "Sound Heritage Surface",
        damage_class_ar: "جدار تراثي سليم ومستقر",
        severity: "Low",
        severity_color: "#2A9D8F",
        affected_area_percentage: 0.0,
        status: "Approved"
      }
    }
  ]
};

export async function GET(req: NextRequest) {
  try {
    const backendUrl = process.env.BACKEND_API_URL || 'http://127.0.0.1:8000';
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), 1200);
    const res = await fetch(`${backendUrl}/api/maps/geojson`, { signal: controller.signal });
    clearTimeout(id);
    if (res.ok) {
      return NextResponse.json(await res.json());
    }
  } catch {}
  return NextResponse.json(GEOJSON_DATA);
}

