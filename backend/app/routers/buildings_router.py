from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db, Building, Facade, Inspection, DamageDetection
from ..schemas import BuildingResponse, BuildingCreate, FacadeResponse, DashboardStats
from ..auth import get_current_user, require_roles

router = APIRouter(prefix="/api/buildings", tags=["Buildings & Digital Heritage Registry"])

@router.get("/", response_model=List[BuildingResponse])
def get_all_buildings(db: Session = Depends(get_db)):
    return db.query(Building).all()

@router.get("/dashboard/stats", response_model=DashboardStats)
def get_dashboard_statistics(db: Session = Depends(get_db)):
    total_buildings = db.query(Building).count()
    total_inspections = db.query(Inspection).count()
    awaiting_review = db.query(Inspection).filter(Inspection.status == "Specialist Review").count()
    total_damages = db.query(DamageDetection).count()

    # Category distribution
    categories = ["Cracks", "Visible Moisture Indicator", "Erosion", "Loss of Earthen Material", "Surface Coating Deterioration"]
    damage_by_category = {}
    for cat in categories:
        count = db.query(DamageDetection).filter(DamageDetection.damage_class == cat).count()
        damage_by_category[cat] = count

    high_priority = db.query(DamageDetection).filter(
        DamageDetection.preliminary_severity.in_(["High", "Critical / Urgent Review Required"])
    ).count()

    recent_inspections = []
    recent = db.query(Inspection).order_by(Inspection.created_at.desc()).limit(5).all()
    for r in recent:
        recent_inspections.append({
            "id": r.id,
            "code": r.inspection_code,
            "building_name": r.building.name_en if r.building else "Site Wall",
            "building_name_ar": r.building.name_ar if r.building else "جدار تراثي",
            "status": r.status,
            "date": r.created_at.strftime("%Y-%m-%d %H:%M"),
            "quality": r.quality_classification or "Pending"
        })

    return {
        "total_buildings": total_buildings,
        "total_inspections": total_inspections,
        "inspections_awaiting_review": awaiting_review,
        "total_damages_detected": total_damages,
        "damage_by_category": damage_by_category,
        "high_priority_cases": high_priority,
        "recent_inspections": recent_inspections,
        "is_demo_data": False
    }

@router.get("/{building_id}", response_model=BuildingResponse)
def get_building_detail(building_id: int, db: Session = Depends(get_db)):
    b = db.query(Building).filter(Building.id == building_id).first()
    if not b:
        raise HTTPException(status_code=404, detail="Building not found")
    return b

@router.post("/", response_model=BuildingResponse, dependencies=[Depends(require_roles(["admin", "supervisor"]))])
def create_building(data: BuildingCreate, db: Session = Depends(get_db)):
    existing = db.query(Building).filter(Building.code == data.code).first()
    if existing:
        raise HTTPException(status_code=400, detail="Building code already exists")
    b = Building(
        code=data.code,
        name_en=data.name_en,
        name_ar=data.name_ar,
        district=data.district,
        lat=data.lat,
        lng=data.lng,
        architectural_description=data.architectural_description,
        current_condition=data.current_condition,
        responsible_specialist=data.responsible_specialist
    )
    db.add(b)
    db.commit()
    db.refresh(b)
    return b

from fastapi import UploadFile, File, Form
from ..agents.building_classifier import get_building_classifier
import shutil
import uuid
from pathlib import Path
from ..config import UPLOAD_DIR

@router.post("/classify")
async def classify_building_image(
    file: Optional[UploadFile] = File(None),
    image_path: Optional[str] = Form(None),
    hint_building_name: Optional[str] = Form(None)
):
    """
    Classifies a photograph of earthen architecture, detects authentic Najdi vernacular characteristics,
    and associates the image with verified At-Turaif UNESCO / DGDA database records (AT-001 to AT-030).
    """
    target_path = None
    if file:
        ext = Path(file.filename).suffix or ".jpg"
        temp_name = f"classify_{uuid.uuid4().hex[:8]}{ext}"
        target_path = str(UPLOAD_DIR / temp_name)
        with open(target_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    elif image_path:
        target_path = image_path
    else:
        raise HTTPException(status_code=400, detail="Either file upload or image_path is required.")

    classifier = get_building_classifier()
    result = classifier.match_building_record(target_path, hint_building_name=hint_building_name)
    return result


