from typing import Optional
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ..database import get_db, Building, Inspection, DamageDetection
from ..orchestrator import najdiyah_orchestrator

router = APIRouter(prefix="/api/maps", tags=["Heritage GIS & Spatial Damage Mapping"])
# رِواق | RIWAQ owns the unified damage map (GeoJSON + facade schematics)
mapping_agent = najdiyah_orchestrator.riwaq

@router.get("/geojson")
def get_heritage_map_geojson(
    category: Optional[str] = None,
    severity: Optional[str] = None,
    db: Session = Depends(get_db)
):
    buildings = db.query(Building).all()
    b_dicts = [
        {
            "id": b.id,
            "code": b.code,
            "name_en": b.name_en,
            "name_ar": b.name_ar,
            "district": b.district,
            "lat": b.lat,
            "lng": b.lng,
            "current_condition": b.current_condition
        } for b in buildings
    ]

    inspections = db.query(Inspection).all()
    insp_dicts = []
    for insp in inspections:
        det_list = []
        for d in insp.detections:
            if category and d.damage_class != category:
                continue
            if severity and d.preliminary_severity != severity:
                continue
            det_list.append({
                "id": d.id,
                "damage_class": d.damage_class,
                "affected_area_percentage": d.affected_area_percentage,
                "preliminary_severity": d.preliminary_severity,
                "is_uncertain": d.is_uncertain,
                "specialist_corrected": d.specialist_corrected
            })

        if det_list or not (category or severity):
            insp_dicts.append({
                "id": insp.id,
                "inspection_code": insp.inspection_code,
                "building_name": insp.building.name_en if insp.building else "Site Wall",
                "gps_lat": insp.gps_lat or (insp.building.lat if insp.building else None),
                "gps_lng": insp.gps_lng or (insp.building.lng if insp.building else None),
                "status": insp.status,
                "privacy_image_path": insp.privacy_image_path,
                "original_image_path": insp.original_image_path,
                "created_at": insp.created_at.strftime("%Y-%m-%d %H:%M"),
                "detections": det_list
            })

    result = mapping_agent.build_map({"buildings": b_dicts, "inspections": insp_dicts})
    return result["geojson"]

