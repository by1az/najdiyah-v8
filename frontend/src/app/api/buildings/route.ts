import { NextRequest, NextResponse } from 'next/server';

const BUILDINGS = [
  {
    id: 1,
    code: "TURAIF-SALWA-01",
    name_en: "Salwa Palace (Qasr Salwa)",
    name_ar: "قصر سلوى",
    district: "At-Turaif District, Diriyah",
    lat: 24.7342,
    lng: 46.5746,
    architectural_description: "The largest palace in At-Turaif and seat of the first Saudi State government. Comprises monumental five-story earthen structures, limestone rubble base courses, decorative triangular crenellations (shurfat), and traditional palm-trunk ceiling joists.",
    current_condition: "Fair",
    responsible_specialist: "م. بيادر الغربي (Eng. Bayader Al-Gharbi)",
    created_at: "2026-11-12T20:53:37.330279",
    facades: [
      { id: 1, building_id: 1, name: "North Royal Courtyard Wall", orientation: "North", material_type: "Sun-dried Adobe Mudbrick with Fermented Tibn Render", notes: "Registered in At-Turaif GIS conservation inventory." },
      { id: 2, building_id: 1, name: "South Defensive Bastion Elevation", orientation: "South", material_type: "Multi-leaf Mudbrick on Limestone Base", notes: "Registered in At-Turaif GIS conservation inventory." },
      { id: 3, building_id: 1, name: "East Ceremonial Entrance Gate", orientation: "East", material_type: "Earthen Masonry with Carved Gypsum Inlays", notes: "Registered in At-Turaif GIS conservation inventory." }
    ]
  },
  {
    id: 2,
    code: "TURAIF-SAAD-02",
    name_en: "Saad bin Saud Palace",
    name_ar: "قصر سعد بن سعود",
    district: "At-Turaif District, Diriyah",
    lat: 24.7338,
    lng: 46.5752,
    architectural_description: "Exemplary Najdi courtyard palace known for its monumental hypostyle portico, round earthen-limestone pillars, and intricate interior Nourah lime plaster mouldings.",
    current_condition: "Good",
    responsible_specialist: "Eng. Tariq Al-Husseini",
    created_at: "2026-11-12T20:53:37.344262",
    facades: [
      { id: 4, building_id: 2, name: "Central Inner Courtyard Colonnade", orientation: "Interior", material_type: "Cylindrical Earthen Mudbrick Columns", notes: "Registered in At-Turaif GIS conservation inventory." },
      { id: 5, building_id: 2, name: "West Perimeter Façade", orientation: "West", material_type: "Sun-dried Mudbrick with Nourah Wash", notes: "Registered in At-Turaif GIS conservation inventory." }
    ]
  },
  {
    id: 3,
    code: "TURAIF-MOUDHI-03",
    name_en: "Subalah of Moudhi",
    name_ar: "سبالة موضي",
    district: "At-Turaif District, Diriyah",
    lat: 24.7332,
    lng: 46.5741,
    architectural_description: "Historic two-story charity endowment hospice built by Moudhi bint Abi Wahtan, wife of Imam Muhammad bin Saud. Features thick thermal mud walls, narrow ventilation slits, and inner earthen lightwells.",
    current_condition: "Deteriorated",
    responsible_specialist: "م. بيادر الغربي (Eng. Bayader Al-Gharbi)",
    created_at: "2026-11-12T20:53:37.344262",
    facades: [
      { id: 6, building_id: 3, name: "Southern Street Elevation", orientation: "South", material_type: "Exposed Adobe Mudbrick with Weathered Render", notes: "Registered in At-Turaif GIS conservation inventory." },
      { id: 7, building_id: 3, name: "Inner Lightwell Wall", orientation: "Interior", material_type: "Mud Render on Liben Substrate", notes: "Registered in At-Turaif GIS conservation inventory." }
    ]
  },
  {
    id: 4,
    code: "TURAIF-BATH-04",
    name_en: "At-Turaif Historic Bathhouse (Hammam)",
    name_ar: "حمام طريف التاريخي",
    district: "At-Turaif District, Diriyah",
    lat: 24.7345,
    lng: 46.5758,
    architectural_description: "Traditional earthen public bathhouse incorporating hydraulic lime plaster, hypocaust heating channels, and dome apertures glazed for natural illumination.",
    current_condition: "Fair",
    responsible_specialist: "Eng. Tariq Al-Husseini",
    created_at: "2026-11-12T20:53:37.344262",
    facades: [
      { id: 8, building_id: 4, name: "Main Caldarium Enclosure Wall", orientation: "North", material_type: "Water-resistant Hydraulic Lime on Stone/Earthen Substrate", notes: "Registered in At-Turaif GIS conservation inventory." },
      { id: 9, building_id: 4, name: "Exterior Service Entrance", orientation: "East", material_type: "Sun-dried Mudbrick with Straw Binder", notes: "Registered in At-Turaif GIS conservation inventory." }
    ]
  },
  {
    id: 5,
    code: "TURAIF-OMAR-05",
    name_en: "Prince Omar bin Saud Palace",
    name_ar: "قصر الأمير عمر بن سعود",
    district: "At-Turaif District, Diriyah",
    lat: 24.7330,
    lng: 46.5760,
    architectural_description: "Imposing residence exhibiting classic Najdi earthen defensive architecture with tapered walls, corner towers, and timber lintels constructed of desert tamarisk (athal).",
    current_condition: "Fair",
    responsible_specialist: "م. بيادر الغربي (Eng. Bayader Al-Gharbi)",
    created_at: "2026-11-12T20:53:37.344262",
    facades: [
      { id: 10, building_id: 5, name: "South Corner Watchtower", orientation: "South", material_type: "Tapered Adobe Brickwork", notes: "Registered in At-Turaif GIS conservation inventory." },
      { id: 11, building_id: 5, name: "Upper Terrace Parapet", orientation: "North", material_type: "Mud Plaster with Triangular Openings (Meshrafeeyat)", notes: "Registered in At-Turaif GIS conservation inventory." }
    ]
  },
  {
    id: 6,
    code: "TURAIF-MOSQUE-06",
    name_en: "Imam Mohammad bin Saud Mosque",
    name_ar: "جامع الإمام محمد بن سعود",
    district: "At-Turaif District, Diriyah",
    lat: 24.7339,
    lng: 46.5740,
    architectural_description: "Grand congregational mosque characterized by a spacious hypostyle prayer hall, stone column drums clad in earthen render, and a stepped minaret base.",
    current_condition: "Good",
    responsible_specialist: "Eng. Tariq Al-Husseini",
    created_at: "2026-11-12T20:53:37.344262",
    facades: [
      { id: 12, building_id: 6, name: "Qibla Wall and Mihrab Exterior", orientation: "West", material_type: "Limestone Foundation with Hand-applied Tibn Plaster", notes: "Registered in At-Turaif GIS conservation inventory." },
      { id: 13, building_id: 6, name: "North Sahn Courtyard Arcade", orientation: "North", material_type: "Earthen Clad Limestone Masonry", notes: "Registered in At-Turaif GIS conservation inventory." }
    ]
  }
];

export async function GET(req: NextRequest) {
  try {
    const backendUrl = process.env.BACKEND_API_URL || 'http://127.0.0.1:8000';
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), 1200);
    const res = await fetch(`${backendUrl}/api/buildings`, { signal: controller.signal });
    clearTimeout(id);
    if (res.ok) {
      return NextResponse.json(await res.json());
    }
  } catch {
    // Return standalone dataset
  }
  return NextResponse.json(BUILDINGS);
}

