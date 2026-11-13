import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  // If local FastAPI is available, proxy request
  try {
    const backendUrl = process.env.BACKEND_API_URL || 'http://127.0.0.1:8000';
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), 1200);
    const res = await fetch(`${backendUrl}/api/buildings/dashboard/stats`, { signal: controller.signal });
    clearTimeout(id);
    if (res.ok) {
      return NextResponse.json(await res.json());
    }
  } catch {
    // Fallback to standalone UNESCO dataset
  }

  return NextResponse.json({
    total_buildings: 6,
    total_facades: 12,
    total_inspections: 18,
    specialist_review_queue: 3,
    critical_defects_count: 2,
    average_image_quality_score: 0.88,
    face_anonymization_rate: 100.0,
    deterioration_breakdown: {
      "Cracks": 7,
      "Visible Moisture Indicator": 4,
      "Erosion": 5,
      "Loss of Earthen Material": 2,
      "Surface Coating Deterioration": 3
    },
    recent_inspections: [
      {
        id: 1,
        inspection_code: "INSP-SALWA-01-20261112-F8F398",
        building_name_en: "Salwa Palace (Qasr Salwa)",
        building_name_ar: "قصر سلوى",
        facade_name: "North Royal Courtyard Wall",
        created_at: new Date(Date.now() - 3600000 * 2).toISOString(),
        status: "Specialist Review",
        quality_score: 0.94,
        detections_count: 2,
        primary_damage_class: "Cracks"
      },
      {
        id: 2,
        inspection_code: "INSP-BATH-04-20261113-AAA875",
        building_name_en: "At-Turaif Historic Bathhouse (Hammam)",
        building_name_ar: "حمام طريف التاريخي",
        facade_name: "Main Caldarium Enclosure Wall",
        created_at: new Date(Date.now() - 3600000 * 8).toISOString(),
        status: "Approved",
        quality_score: 0.91,
        detections_count: 1,
        primary_damage_class: "Visible Moisture Indicator"
      },
      {
        id: 3,
        inspection_code: "INSP-MOUDHI-03-20261113-C119A2",
        building_name_en: "Subalah of Moudhi",
        building_name_ar: "سبالة موضي",
        facade_name: "Southern Street Elevation",
        created_at: new Date(Date.now() - 3600000 * 24).toISOString(),
        status: "Approved",
        quality_score: 0.89,
        detections_count: 3,
        primary_damage_class: "Erosion"
      }
    ]
  });
}

