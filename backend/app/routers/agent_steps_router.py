"""
Per-agent step endpoints | نقاط تشغيل كل وكيل على حدة

Each of the six NAJDIYAH agents can be run on its own, so an external workflow engine
(for example the n8n workflow in /n8n) can show every agent as a separate step:

  POST /api/agents/rasd/run       multipart `file`  -> intake + image quality gate
  POST /api/agents/sitr/run       {image_ref}       -> face detection and blurring
  POST /api/agents/baseerah/run   {image_ref}       -> damage detection
  POST /api/agents/mizan/run      {detections, ...} -> severity + temporal comparison
  POST /api/agents/riwaq/run      {analyzed_detections} -> conservation guidance
  POST /api/agents/itqan/run      {...}             -> facade schematic, GeoJSON, route to review
  POST /api/agents/itqan/review   {..., action}     -> specialist decision + unified PDF report

The endpoints reuse the agent instances of the shared orchestrator (نَواة | NAJDIYAH CORE),
so execution counts in GET /api/agents/ reflect these runs. They do not write inspection
rows to the database: images and reports go to the storage folders only, which keeps the
public demo stateless. Images are passed between steps by `image_ref`, the bare file name
inside storage/uploads or storage/processed (never an absolute path).
"""
import json
import os
import shutil
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from ..config import PROCESSED_DIR, REPORT_DIR, STORAGE_DIR, UPLOAD_DIR
from ..database import Building, Facade, Inspection, get_db
from ..orchestrator import ORCHESTRATOR_NAME, najdiyah_orchestrator

router = APIRouter(prefix="/api/agents", tags=["NAJDIYAH Per-Agent Steps (workflow engines)"])
orchestrator = najdiyah_orchestrator

ALLOWED_EXTS = {".jpg", ".jpeg", ".png", ".webp"}
CRITICAL_SEVERITY = "Critical / Urgent Review Required"
SEVERITY_RANK = {"Low": 1, "Moderate": 2, "High": 3, CRITICAL_SEVERITY: 4}
REVIEW_ACTIONS = {"approve", "reject", "request_inspection"}


# ---------------------------------------------------------------- helpers
def _resolve_ref(image_ref: Optional[str]) -> str:
    """Maps a bare file name to a file inside uploads/ or processed/ (no traversal)."""
    if not image_ref or "/" in image_ref or "\\" in image_ref or ".." in image_ref:
        raise HTTPException(status_code=400, detail="image_ref must be a bare file name returned by a previous agent step.")
    for folder in (UPLOAD_DIR, PROCESSED_DIR):
        candidate = (folder / image_ref).resolve()
        if candidate.is_file() and folder.resolve() in candidate.parents:
            return str(candidate)
    raise HTTPException(status_code=404, detail=f"Image '{image_ref}' not found in storage.")


def _url(path: Optional[str]) -> Optional[str]:
    return f"/storage/{os.path.basename(path)}" if path else None


def _agent_block(agent: Any, number: int, capability: Optional[str] = None) -> Dict[str, Any]:
    return {
        "number": number,
        "agent": agent.full_identity,
        "agent_en": agent.english_name,
        "agent_ar": agent.arabic_name,
        "technical_role": agent.technical_role,
        "arabic_role": agent.arabic_role,
        "capability": capability,
        "orchestrator": ORCHESTRATOR_NAME,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


def _building(db: Session, building_id: Optional[int]) -> Optional[Building]:
    return db.query(Building).filter(Building.id == building_id).first() if building_id else None


# ---------------------------------------------------------------- 1. RASD
@router.post("/rasd/run")
def run_rasd(
    file: UploadFile = File(...),
    building_id: Optional[int] = Form(1),
    facade_id: Optional[int] = Form(None),
    notes: Optional[str] = Form(None),
    gps_lat: Optional[float] = Form(None),
    gps_lng: Optional[float] = Form(None),
    db: Session = Depends(get_db),
):
    """رَصْد | RASD: field intake (inspection code, GPS) and the image quality gate."""
    file_ext = os.path.splitext(file.filename or "")[1].lower()
    if file_ext not in ALLOWED_EXTS:
        raise HTTPException(status_code=400, detail="Invalid image format. Allowed: .jpg, .jpeg, .png, .webp")

    safe_name = os.path.basename(file.filename).replace(" ", "_")
    unique_filename = f"{uuid.uuid4().hex}_{safe_name}"
    saved_path = str(UPLOAD_DIR / unique_filename)
    with open(saved_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    building = _building(db, building_id)
    if gps_lat is None or gps_lng is None:
        gps_lat = building.lat if building else None
        gps_lng = building.lng if building else None

    rasd = orchestrator.rasd
    intake = rasd.register_intake({
        "building_id": building.id if building else building_id,
        "building_code": building.code if building else "AT-TURAIF",
        "facade_id": facade_id,
        "inspector_id": None,
        "notes": notes,
        "gps_lat": gps_lat,
        "gps_lng": gps_lng,
        "image_path": saved_path,
    })
    intake.pop("image_path", None)

    quality_res = rasd.assess_quality({"image_path": saved_path})
    q_data = quality_res.get("quality_analysis", {})
    passed = bool(q_data.get("suitable_for_inference", False))

    return {
        **_agent_block(rasd, 1, "intake+quality"),
        "status": "Passed" if passed else "Retake Required",
        "quality_gate_passed": passed,
        "retake_required": not passed,
        "retake_message_ar": None if passed else "الصورة غير صالحة للتحليل الموثوق، يرجى إعادة التصوير بإطار ثابت وإضاءة متوازنة",
        "retake_message_en": None if passed else f"Photo rejected by the quality gate, please retake it. {q_data.get('recommendation', '')}".strip(),
        "inspection_code": intake.get("inspection_code"),
        "image_ref": unique_filename,
        "image_url": _url(saved_path),
        "building_id": building.id if building else building_id,
        "building_code": building.code if building else None,
        "building_name_ar": building.name_ar if building else None,
        "building_name_en": building.name_en if building else None,
        "facade_id": facade_id,
        "intake": intake,
        "quality_analysis": q_data,
    }


# ---------------------------------------------------------------- 2. SITR
class ImageStep(BaseModel):
    image_ref: str = Field(..., description="Bare file name returned by the previous step")


@router.post("/sitr/run")
def run_sitr(body: ImageStep):
    """سِتْر | SITR: detects faces and blurs them irreversibly before any analysis."""
    image_path = _resolve_ref(body.image_ref)
    sitr = orchestrator.sitr
    res = sitr.process({"image_path": image_path})
    privacy_path = res.pop("privacy_image_path", None) or image_path
    ok = res.get("status") == "Success"
    return {
        **_agent_block(sitr, 2, "privacy"),
        "status": res.get("status"),
        "faces_count": res.get("faces_count", 0),
        "faces_detected": res.get("faces_detected", False),
        "privacy_verified": res.get("privacy_verified", False),
        "face_coordinates": res.get("face_coordinates", []),
        "deidentification_method": res.get("deidentification_method"),
        "compliance": res.get("compliance"),
        "error": None if ok else res.get("error"),
        "privacy_image_ref": os.path.basename(privacy_path),
        "privacy_image_url": _url(privacy_path),
    }


# ---------------------------------------------------------------- 3. BASEERAH
@router.post("/baseerah/run")
def run_baseerah(body: ImageStep):
    """بَصيرة | BASEERAH: YOLOv8-seg supervised detections plus morphology candidate layers."""
    image_path = _resolve_ref(body.image_ref)
    baseerah = orchestrator.baseerah
    res = baseerah.process({"privacy_image_path": image_path})
    if res.get("status") != "Success":
        raise HTTPException(status_code=422, detail=res.get("error", "Damage detection failed"))
    mask_path = res.get("composite_mask_path")
    return {
        **_agent_block(baseerah, 3, "detection"),
        "status": "Success",
        "model_type": res.get("model_type"),
        "weights_attached": res.get("weights_attached"),
        "is_sound_wall": res.get("is_sound_wall"),
        "wall_condition_classification": res.get("wall_condition_classification"),
        "wall_condition_classification_ar": res.get("wall_condition_classification_ar"),
        "total_detections_found": res.get("total_detections_found"),
        "supervised_detections_count": res.get("supervised_detections_count"),
        "visual_candidates_count": res.get("visual_candidates_count"),
        "detected_architectural_elements": res.get("detected_architectural_elements"),
        "detections": res.get("detections", []),
        "mask_image_ref": os.path.basename(mask_path) if mask_path else None,
        "mask_image_url": _url(mask_path),
        "scientific_transparency": res.get("scientific_transparency"),
        "measurement_disclaimer_ar": res.get("measurement_disclaimer_ar"),
    }


# ---------------------------------------------------------------- 4. MIZAN
class MizanStep(BaseModel):
    detections: List[Dict[str, Any]] = Field(default_factory=list)
    building_id: Optional[int] = 1
    facade_id: Optional[int] = None
    image_ref: Optional[str] = Field(None, description="Privacy image of the current inspection, for the temporal comparison")


@router.post("/mizan/run")
def run_mizan(body: MizanStep, db: Session = Depends(get_db)):
    """مِيزان | MIZAN: severity scoring, then comparison with the latest earlier inspection of the same wall."""
    mizan = orchestrator.mizan
    analysis = mizan.analyze_damage({"detections": body.detections})
    analyzed = analysis.get("analyzed_detections", [])

    severities = [d.get("preliminary_severity") for d in analyzed]
    max_severity = max(severities, key=lambda s: SEVERITY_RANK.get(s, 0)) if severities else "None"
    critical = [d for d in analyzed if d.get("preliminary_severity") == CRITICAL_SEVERITY]

    # Temporal capability: read-only comparison against the latest earlier inspection
    temporal: Dict[str, Any] = {
        "status": "Baseline Established",
        "note": "No earlier inspection of this wall was found; the current photo becomes the temporal baseline.",
    }
    if body.building_id:
        q = db.query(Inspection).filter(
            Inspection.building_id == body.building_id,
            Inspection.status.in_(["Approved", "Completed", "Specialist Review"]),
        )
        if body.facade_id:
            q = q.filter(Inspection.facade_id == body.facade_id)
        baseline = q.order_by(Inspection.created_at.desc()).first()
        baseline_img = baseline.privacy_image_path or baseline.original_image_path if baseline else None
        if baseline and body.image_ref and baseline_img and os.path.isfile(baseline_img):
            current_path = _resolve_ref(body.image_ref)
            t_eval = mizan.compare_temporal({
                "baseline_inspection": {
                    "id": baseline.id,
                    "privacy_image_path": baseline_img,
                    "created_at": baseline.created_at.isoformat() if baseline.created_at else None,
                    "detections": [{"affected_area_percentage": d.affected_area_percentage or 0.0} for d in baseline.detections],
                },
                "current_inspection": {
                    "id": None,
                    "privacy_image_path": current_path,
                    "created_at": datetime.now(timezone.utc).isoformat(),
                    "detections": analyzed,
                },
            })
            temporal = {
                "status": "Compared",
                "baseline_inspection_code": baseline.inspection_code,
                "comparison": t_eval.get("comparison"),
            }
        elif baseline:
            temporal = {
                "status": "Baseline Image Unavailable",
                "baseline_inspection_code": baseline.inspection_code,
                "note": "An earlier inspection exists but its photo is not stored on this server, so no image alignment was run.",
            }

    return {
        **_agent_block(mizan, 4, "severity+temporal"),
        "status": "Success",
        "analyzed_detections": analyzed,
        "aggregate_metrics": analysis.get("aggregate_metrics", {}),
        "max_severity": max_severity,
        "is_critical": len(critical) > 0,
        "critical_count": len(critical),
        "severity_counts": {s: severities.count(s) for s in SEVERITY_RANK if s in severities},
        "temporal_monitoring": temporal,
    }


# ---------------------------------------------------------------- 5. RIWAQ
class RiwaqStep(BaseModel):
    analyzed_detections: List[Dict[str, Any]] = Field(default_factory=list)


@router.post("/riwaq/run")
def run_riwaq(body: RiwaqStep):
    """رِواق | RIWAQ: conservation guidance retrieved from UNESCO / Saudi Heritage Commission sources."""
    riwaq = orchestrator.riwaq
    res = riwaq.process({"analyzed_detections": body.analyzed_detections})
    recs = res.get("recommendations", [])
    return {
        **_agent_block(riwaq, 5, "knowledge"),
        "status": res.get("status"),
        "total_recommendations": len(recs),
        "recommendations": recs,
        "cited_sources": sorted({r.get("reference_source") for r in recs if r.get("reference_source")}),
        "governing_body_compliance": res.get("governing_body_compliance"),
    }


# ---------------------------------------------------------------- 6. ITQAN
class ItqanStep(BaseModel):
    inspection_code: Optional[str] = None
    building_id: Optional[int] = 1
    facade_id: Optional[int] = None
    gps_lat: Optional[float] = None
    gps_lng: Optional[float] = None
    analyzed_detections: List[Dict[str, Any]] = Field(default_factory=list)
    recommendations: List[Dict[str, Any]] = Field(default_factory=list)


class ItqanReview(ItqanStep):
    action: str = Field("approve", description="approve | reject | request_inspection")
    reviewer_name: str = "Heritage Specialist"
    notes: Optional[str] = None
    image_ref: Optional[str] = None
    mask_image_ref: Optional[str] = None
    quality_score: Optional[float] = None
    faces_count: Optional[int] = 0


def _context(db: Session, body: ItqanStep):
    building = _building(db, body.building_id)
    facade_name = "North Royal Courtyard Wall"
    if body.facade_id:
        facade = db.query(Facade).filter(Facade.id == body.facade_id).first()
        if facade:
            facade_name = facade.name
    code = body.inspection_code or f"INSP-N8N-{uuid.uuid4().hex[:6].upper()}"
    return building, facade_name, code


@router.post("/itqan/run")
def run_itqan(body: ItqanStep, db: Session = Depends(get_db)):
    """إتْقان | ITQAN: facade schematic + GeoJSON damage map, then routes the result to specialist review."""
    itqan = orchestrator.itqan
    building, facade_name, code = _context(db, body)
    building_code = building.code if building else "TURAIF-SALWA-01"

    schematic = itqan.generate_facade_schematic(
        building_code=building_code, facade_name=facade_name, detections=body.analyzed_detections
    )
    lat = body.gps_lat if body.gps_lat is not None else (building.lat if building else None)
    lng = body.gps_lng if body.gps_lng is not None else (building.lng if building else None)
    buildings = [{
        "id": building.id, "code": building.code, "name_en": building.name_en, "name_ar": building.name_ar,
        "lat": building.lat, "lng": building.lng, "district": building.district,
        "current_condition": building.current_condition, "facades": [],
    }] if building else []
    mapping = itqan.build_map({
        "buildings": buildings,
        "inspections": [{
            "id": None, "inspection_code": code, "gps_lat": lat, "gps_lng": lng,
            "building_name": building.name_en if building else "At-Turaif",
            "facade_name": facade_name, "status": "Specialist Review",
            "created_at": datetime.now(timezone.utc).isoformat(),
            "detections": body.analyzed_detections,
        }],
    })

    return {
        **_agent_block(itqan, 6, "mapping+review"),
        "status": "Awaiting Specialist Review",
        "status_ar": "بانتظار اعتماد المختص",
        "inspection_code": code,
        "facade_schematic": schematic,
        "geojson": mapping.get("geojson"),
        "geojson_features_count": mapping.get("features_count"),
        "approved_recommendations_pending": len(body.recommendations),
        "core_principle": "AI assists heritage specialists. It does not replace professional conservation judgment.",
    }


@router.post("/itqan/review")
def run_itqan_review(body: ItqanReview, db: Session = Depends(get_db)):
    """إتْقان | ITQAN: records the specialist decision and issues the unified PDF conservation report."""
    action = (body.action or "").strip().lower()
    if action not in REVIEW_ACTIONS:
        raise HTTPException(status_code=400, detail=f"action must be one of {sorted(REVIEW_ACTIONS)}")
    itqan = orchestrator.itqan
    building, _facade_name, code = _context(db, body)

    review = itqan.review({
        "inspection_id": None,
        "reviewer_name": body.reviewer_name,
        "action": action,
        "notes": body.notes or "Reviewed through the NAJDIYAH n8n agent workflow.",
    }).get("review_result", {})
    new_status = review.get("new_inspection_status")

    privacy_path = _resolve_ref(body.image_ref) if body.image_ref else None
    mask_path = _resolve_ref(body.mask_image_ref) if body.mask_image_ref else None
    approved = action == "approve"
    payload = {
        "inspection_code": code,
        "building_name": building.name_en if building else "At-Turaif Wall",
        "building_code": building.code if building else "TURAIF-SITE",
        "created_at": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M"),
        "status": new_status,
        "reviewed_by": body.reviewer_name,
        "specialist_review_notes": review.get("specialist_notes"),
        "quality_score": body.quality_score or 0.0,
        "faces_detected_count": body.faces_count or 0,
        "privacy_image_path": privacy_path,
        "mask_path": mask_path,
        "detections": [
            {
                "damage_class": d.get("damage_class"),
                "confidence": d.get("confidence", 0.0),
                "affected_area_percentage": d.get("image_area_affected_pct", d.get("affected_area_percentage", 0.0)),
                "estimated_crack_length_cm": d.get("estimated_crack_length_cm"),
                "preliminary_severity": d.get("preliminary_severity"),
                "is_uncertain": d.get("is_uncertain", False),
                "specialist_corrected": False,
            } for d in body.analyzed_detections
        ],
        # The report generator reads materials/tools as JSON strings, as stored in the database
        "recommendations": [
            {
                **r,
                "materials_required": json.dumps(r.get("materials_required") or [], ensure_ascii=False),
                "tools_required": json.dumps(r.get("tools_required") or [], ensure_ascii=False),
                "approved_by_specialist": approved,
            } for r in body.recommendations
        ],
    }
    report_path = itqan.generate_report(payload, output_filename=f"Najdiyah_Conservation_Report_{code}.pdf")

    return {
        **_agent_block(itqan, 6, "review+report"),
        "status": new_status,
        "decision": action,
        "reviewer": body.reviewer_name,
        "review_timestamp": review.get("review_timestamp"),
        "audit_entry": review.get("audit_entry"),
        "inspection_code": code,
        "report_ref": os.path.basename(report_path),
        "report_url": _url(report_path),
    }
