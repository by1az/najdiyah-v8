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
from ..orchestrator import MasterOrchestrator, najdiyah_orchestrator

router = APIRouter(prefix="/api/inspections", tags=["Field Inspections & Pipeline"])
orchestrator = najdiyah_orchestrator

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

    # Agent 1: رَصْد | RASD (field intake) generates the inspection code
    intake_data = orchestrator.rasd.register_intake({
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

@router.post("/analyze-direct")
def analyze_direct_photo(
    file: UploadFile = File(...),
    building_id: Optional[int] = Form(1),
    facade_id: Optional[int] = Form(None),
    notes: Optional[str] = Form(None),
    db: Session = Depends(get_db)
):
    """
    Direct, instant photo analysis executing the actual multi-agent preservation pipeline.
    Does not require prior authentication, making it accessible for live interactive test labs.
    """
    file_ext = os.path.splitext(file.filename)[1].lower()
    if file_ext not in [".jpg", ".jpeg", ".png", ".webp"]:
        raise HTTPException(status_code=400, detail="Invalid image format. Allowed: .jpg, .jpeg, .png, .webp")

    unique_filename = f"{uuid.uuid4().hex}_{file.filename}"
    saved_path = str(UPLOAD_DIR / unique_filename)
    with open(saved_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    # Stage 2: رَصْد | RASD (privacy protection, then the image quality gate)
    privacy_res = orchestrator.rasd.protect_privacy({"image_path": saved_path})
    privacy_path = privacy_res.get("privacy_image_path", saved_path)

    quality_res = orchestrator.rasd.assess_quality({"privacy_image_path": privacy_path})
    q_data = quality_res.get("quality_analysis", {})

    # Quality Gate
    if not q_data.get("suitable_for_inference", True):
        return {
            "status": "Requires Additional Inspection",
            "pipeline_stopped": True,
            "quality_analysis": q_data,
            "privacy_analysis": privacy_res,
            "detections": [],
            "recommendations": [],
            "reason": f"Quality Gate Rejection: {q_data.get('recommendation')}"
        }

    # Stage 3: بَصيرة | BASEERAH (damage detection)
    detection_res = orchestrator.baseerah.process({"privacy_image_path": privacy_path})
    raw_detections = detection_res.get("detections", [])

    # Stage 4: رِواق | RIWAQ (measurement + severity, conservation guidance, facade schematic)
    analysis_res = orchestrator.riwaq.analyze_damage({
        "detections": raw_detections,
        "image_width": detection_res.get("image_width"),
        "image_height": detection_res.get("image_height"),
    })
    analyzed_detections = analysis_res.get("analyzed_detections", [])

    cons_res = orchestrator.riwaq.recommend({"analyzed_detections": analyzed_detections})
    recommendations = cons_res.get("recommendations", [])

    building = db.query(Building).filter(Building.id == building_id).first() if building_id else None
    building_code = building.code if building else "TURAIF-SALWA-01"
    facade_name = "North Royal Courtyard Wall"
    if facade_id and building:
        facade_obj = db.query(Facade).filter(Facade.id == facade_id).first()
        if facade_obj:
            facade_name = facade_obj.name

    schematic = orchestrator.riwaq.generate_facade_schematic(
        building_code=building_code,
        facade_name=facade_name,
        detections=analyzed_detections
    )

    # Stage 5: إتْقان | ITQAN (quality assurance; nothing is approved automatically)
    qa = orchestrator.itqan.check_results({
        "quality": q_data,
        "privacy": privacy_res,
        "analyzed_detections": analyzed_detections,
        "recommendations": recommendations,
        "scale_available": analysis_res.get("scale", {}).get("available", False),
    })

    mask_path = detection_res.get("composite_mask_path")
    mask_url = f"/storage/processed/{os.path.basename(mask_path)}" if mask_path else None
    privacy_url = f"/storage/processed/{os.path.basename(privacy_path)}" if privacy_path else None

    return {
        "status": "Success",
        "pipeline_stopped": False,
        "is_sound_wall": detection_res.get("is_sound_wall", False),
        "wall_condition_classification": detection_res.get("wall_condition_classification"),
        "wall_condition_classification_ar": detection_res.get("wall_condition_classification_ar"),
        "quality_analysis": q_data,
        "privacy_analysis": privacy_res,
        "privacy_image_url": privacy_url,
        "mask_image_url": mask_url,
        "detections_count": len(analyzed_detections),
        "detections": analyzed_detections,
        "recommendations_count": len(recommendations),
        "recommendations": recommendations,
        "facade_schematic": schematic,
        "measurement_scale": analysis_res.get("scale"),
        "quality_assurance": {k: qa.get(k) for k in ("qa_status", "issues", "issues_count", "requires_human_review", "result_state", "result_state_ar")},
        "model_architecture": detection_res.get("model_type"),
        "scientific_transparency": detection_res.get("scientific_transparency")
    }

