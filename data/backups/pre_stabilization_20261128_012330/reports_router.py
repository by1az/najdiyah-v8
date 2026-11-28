import os
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from ..database import get_db, Inspection, Building
from ..orchestrator import najdiyah_orchestrator

router = APIRouter(prefix="/api/reports", tags=["PDF Reports & Export"])

@router.get("/generate/{inspection_id}")
def generate_and_download_report(inspection_id: int, db: Session = Depends(get_db)):
    insp = db.query(Inspection).filter(Inspection.id == inspection_id).first()
    if not insp:
        raise HTTPException(status_code=404, detail="Inspection not found")

    building = insp.building

    # Assemble report payload
    detections_data = [
        {
            "id": d.id,
            "damage_class": d.damage_class,
            "confidence": d.confidence,
            "affected_area_percentage": d.affected_area_percentage,
            "estimated_crack_length_cm": d.estimated_crack_length_cm,
            "preliminary_severity": d.preliminary_severity,
            "is_uncertain": d.is_uncertain,
            "specialist_corrected": d.specialist_corrected,
            "mask_path": d.mask_path
        } for d in insp.detections
    ]

    recommendations_data = [
        {
            "id": r.id,
            "damage_class": r.damage_class,
            "damage_description": r.damage_description,
            "possible_causes": r.possible_causes,
            "recommended_approach": r.recommended_approach,
            "materials_required": r.materials_required,
            "tools_required": r.tools_required,
            "precautions": r.precautions,
            "reference_source": r.reference_source,
            "reference_section": r.reference_section,
            "approved_by_specialist": r.approved_by_specialist
        } for r in insp.recommendations
    ]

    payload = {
        "inspection_code": insp.inspection_code,
        "building_name": building.name_en if building else "At-Turaif Wall",
        "building_code": building.code if building else "TURAIF-SITE",
        "created_at": insp.created_at.strftime("%Y-%m-%d %H:%M"),
        "status": insp.status,
        "reviewed_by": insp.reviewed_by,
        "specialist_review_notes": insp.specialist_review_notes,
        "quality_score": insp.quality_score or 90.0,
        "faces_detected_count": insp.faces_detected_count,
        "privacy_image_path": insp.privacy_image_path or insp.original_image_path,
        "mask_path": insp.detections[0].mask_path if insp.detections else None,
        "detections": detections_data,
        "recommendations": recommendations_data
    }

    # إتْقان | ITQAN issues the unified conservation report
    pdf_path = najdiyah_orchestrator.itqan.generate_report(payload)

    if not os.path.exists(pdf_path):
        raise HTTPException(status_code=500, detail="Failed to generate PDF document")

    return FileResponse(
        path=pdf_path,
        filename=os.path.basename(pdf_path),
        media_type="application/pdf"
    )

