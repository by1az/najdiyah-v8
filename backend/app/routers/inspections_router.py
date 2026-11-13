import os
import shutil
import uuid
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session
from ..database import get_db, Inspection, Building, Facade, User, AuditLog
from ..schemas import InspectionResponse
from ..config import UPLOAD_DIR
from ..auth import get_current_user
from ..orchestrator import MasterOrchestrator

router = APIRouter(prefix="/api/inspections", tags=["Field Inspections & Pipeline"])
orchestrator = MasterOrchestrator()

@router.get("/", response_model=List[InspectionResponse])
def list_inspections(
    status: Optional[str] = None,
    building_id: Optional[int] = None,
    db: Session = Depends(get_db)
):
    q = db.query(Inspection)
    if status:
        q = q.filter(Inspection.status == status)
    if building_id:
        q = q.filter(Inspection.building_id == building_id)
    return q.order_by(Inspection.created_at.desc()).all()

@router.get("/{inspection_id}", response_model=InspectionResponse)
def get_inspection(inspection_id: int, db: Session = Depends(get_db)):
    insp = db.query(Inspection).filter(Inspection.id == inspection_id).first()
    if not insp:
        raise HTTPException(status_code=404, detail="Inspection not found")
    return insp

@router.post("/submit", response_model=InspectionResponse)
def submit_field_inspection(
    building_id: int = Form(...),
    facade_id: Optional[int] = Form(None),
    notes: Optional[str] = Form(None),
    gps_lat: Optional[float] = Form(None),
    gps_lng: Optional[float] = Form(None),
    is_offline_sync: Optional[bool] = Form(False),
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    # Verify building
    building = db.query(Building).filter(Building.id == building_id).first()
    if not building:
        raise HTTPException(status_code=404, detail="Target heritage building not found")

    # Save uploaded file
    file_ext = os.path.splitext(file.filename)[1].lower()
    if file_ext not in [".jpg", ".jpeg", ".png", ".webp"]:
        raise HTTPException(status_code=400, detail="Invalid image format. Allowed: .jpg, .jpeg, .png, .webp")

    unique_filename = f"{uuid.uuid4().hex}_{file.filename}"
    saved_path = str(UPLOAD_DIR / unique_filename)

    with open(saved_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    # Use building GPS if not provided by device
    if gps_lat is None or gps_lng is None:
        gps_lat = building.lat
        gps_lng = building.lng

    # Agent 1 (Field Intelligence) generates inspection code and intake
    intake_data = orchestrator.field_agent.process({
        "building_id": building.id,
        "building_code": building.code,
        "facade_id": facade_id,
        "inspector_id": current_user.id,
        "notes": notes,
        "gps_lat": gps_lat,
        "gps_lng": gps_lng,
        "image_path": saved_path,
        "is_offline_sync": is_offline_sync
    })

    inspection = Inspection(
        inspection_code=intake_data["inspection_code"],
        building_id=building.id,
        facade_id=facade_id,
        inspector_id=current_user.id,
        status="Uploaded",
        notes=notes,
        gps_lat=gps_lat,
        gps_lng=gps_lng,
        original_image_path=saved_path
    )
    db.add(inspection)
    db.commit()
    db.refresh(inspection)

    # Run the Master Orchestrator pipeline
    pipeline_result = orchestrator.run_pipeline(inspection.id, db)
    db.refresh(inspection)

    return inspection

@router.post("/{inspection_id}/re-run", response_model=InspectionResponse)
def rerun_pipeline(
    inspection_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    insp = db.query(Inspection).filter(Inspection.id == inspection_id).first()
    if not insp:
        raise HTTPException(status_code=404, detail="Inspection not found")

    orchestrator.run_pipeline(insp.id, db)
    db.refresh(insp)
    return insp

