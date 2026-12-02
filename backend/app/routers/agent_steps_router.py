"""
Per-agent step endpoints | نقاط تشغيل كل وكيل على حدة

The NAJDIYAH network has five agents. نَواة | NAWA coordinates; the four specialists can each
be run on their own, so an external workflow engine (for example the n8n workflow in /n8n)
can show every stage as a separate step:

  GET  /api/agents/nawa/route     -> the stage order NAWA applies and the last run's stage states
  POST /api/agents/rasd/run       multipart `file` -> intake + face blurring + image quality gate
  POST /api/agents/baseerah/run   {image_ref}      -> damage detection
  POST /api/agents/riwaq/run      {detections, ...} -> measurement + severity, temporal change,
                                                      conservation guidance, damage map
  POST /api/agents/itqan/run      {...}            -> quality assurance, route to specialist review
  POST /api/agents/itqan/review   {..., action}    -> specialist decision + final PDF report

Migration: /sitr/run and /mizan/run are kept, hidden from the API docs, for workflows built
before SITR merged into RASD and MIZAN into RIWAQ. They call the same RASD / RIWAQ code.

The endpoints reuse the agent instances of the shared orchestrator, so execution counts in
GET /api/agents/ reflect these runs. They do not write inspection rows to the database: images
and reports go to the storage folders only, which keeps the public demo stateless. Images are
passed between steps by `image_ref`, the bare file name inside storage/uploads or
storage/processed (never an absolute path).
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


def _agent_block(agent: Any, capability: Optional[str] = None) -> Dict[str, Any]:
    return {
        "number": orchestrator.agent_id(agent),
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


def _privacy_block(res: Dict[str, Any], image_path: str) -> Dict[str, Any]:
    privacy_path = res.get("privacy_image_path") or image_path
    ok = res.get("status") == "Success"
    return {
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


# ---------------------------------------------------------------- 1. NAWA
@router.get("/nawa/route")
def nawa_route():
    """نَواة | NAWA: the fixed stage order and the stage states of the last full pipeline run."""
    return {
        **_agent_block(orchestrator, "routing"),
        "pipeline_order": [orchestrator.english_name] + [a.english_name for a in orchestrator.agents],
        "steps": [
            {"stage": 2, "agent": "RASD", "endpoint": "/api/agents/rasd/run"},
            {"stage": 3, "agent": "BASEERAH", "endpoint": "/api/agents/baseerah/run"},
            {"stage": 4, "agent": "RIWAQ", "endpoint": "/api/agents/riwaq/run"},
            {"stage": 5, "agent": "ITQAN", "endpoint": "/api/agents/itqan/run"},
        ],
        "last_pipeline_stages": orchestrator.last_stages,
        "total_pipelines_executed": orchestrator.total_pipelines_executed,
    }


# ---------------------------------------------------------------- 2. RASD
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
    """رَصْد | RASD: field intake (code, GPS, completeness), face blurring, then the image quality gate."""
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

    # Privacy before anything else looks at the photo; the original stays in storage/uploads
    privacy = _privacy_block(rasd.protect_privacy({"image_path": saved_path}), saved_path)
    privacy_path = _resolve_ref(privacy["privacy_image_ref"])

    quality_res = rasd.assess_quality({"privacy_image_path": privacy_path})
    q_data = quality_res.get("quality_analysis", {})
    passed = bool(q_data.get("suitable_for_inference", False))

    return {
        **_agent_block(rasd, "intake+privacy+quality"),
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
        "data_completeness": intake.get("data_completeness"),
        "privacy": privacy,
        "privacy_image_ref": privacy["privacy_image_ref"],
        "privacy_image_url": privacy["privacy_image_url"],
        "faces_count": privacy["faces_count"],
        "quality_analysis": q_data,
    }


class ImageStep(BaseModel):
    image_ref: str = Field(..., description="Bare file name returned by the previous step")


@router.post("/sitr/run", include_in_schema=False)
def run_sitr_legacy(body: ImageStep):
    """Legacy route (SITR merged into RASD): face blurring on an already uploaded image."""
    image_path = _resolve_ref(body.image_ref)
    rasd = orchestrator.rasd
    return {**_agent_block(rasd, "privacy"), "deprecated_route": True,
            **_privacy_block(rasd.protect_privacy({"image_path": image_path}), image_path)}


# ---------------------------------------------------------------- 3. BASEERAH
@router.post("/baseerah/run")
def run_baseerah(body: ImageStep):
    """بَصيرة | BASEERAH: YOLOv8-seg supervised detections plus labelled image-processing candidates."""
    image_path = _resolve_ref(body.image_ref)
    baseerah = orchestrator.baseerah
    res = baseerah.process({"privacy_image_path": image_path})
    if res.get("status") != "Success":
        raise HTTPException(status_code=422, detail=res.get("error", "Damage detection failed"))
    mask_path = res.get("composite_mask_path")
    return {
        **_agent_block(baseerah, "detection"),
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
        "image_width": res.get("image_width"),
        "image_height": res.get("image_height"),
        "mask_image_ref": os.path.basename(mask_path) if mask_path else None,
        "mask_image_url": _url(mask_path),
        "scientific_transparency": res.get("scientific_transparency"),
        "measurement_disclaimer_ar": res.get("measurement_disclaimer_ar"),
    }


# ---------------------------------------------------------------- 4. RIWAQ
class RiwaqStep(BaseModel):
    detections: List[Dict[str, Any]] = Field(default_factory=list, description="BASEERAH detections")
    analyzed_detections: Optional[List[Dict[str, Any]]] = Field(
        None, description="Already measured detections (skips measurement, guidance only)")
    image_width: Optional[int] = None
    image_height: Optional[int] = None
    visible_width_m: Optional[float] = Field(None, description="Scale reference: real width (m) of the wall visible across the photo")
    building_id: Optional[int] = 1
    facade_id: Optional[int] = None
    inspection_code: Optional[str] = None
    gps_lat: Optional[float] = None
    gps_lng: Optional[float] = None
    image_ref: Optional[str] = Field(None, description="Privacy image of the current inspection, for the temporal comparison")


def _temporal(db: Session, riwaq: Any, body: RiwaqStep, analyzed: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Read-only comparison against the latest earlier inspection of the same wall."""
    temporal: Dict[str, Any] = {
        "status": "Baseline Established",
        "note": "No earlier inspection of this wall was found; the current photo becomes the temporal baseline.",
    }
    if not body.building_id:
        return temporal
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
        t_eval = riwaq.compare_temporal({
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
        return {"status": "Compared", "baseline_inspection_code": baseline.inspection_code, "comparison": t_eval.get("comparison")}
    if baseline:
        return {
            "status": "Baseline Image Unavailable",
            "baseline_inspection_code": baseline.inspection_code,
            "note": "An earlier inspection exists but its photo is not stored on this server, so no image alignment was run.",
        }
    return temporal


def _context(db: Session, building_id: Optional[int], facade_id: Optional[int], inspection_code: Optional[str]):
    building = _building(db, building_id)
    facade_name = "North Royal Courtyard Wall"
    if facade_id:
        facade = db.query(Facade).filter(Facade.id == facade_id).first()
        if facade:
            facade_name = facade.name
    code = inspection_code or f"INSP-N8N-{uuid.uuid4().hex[:6].upper()}"
    return building, facade_name, code


@router.post("/riwaq/run")
def run_riwaq(body: RiwaqStep, db: Session = Depends(get_db)):
    """رِواق | RIWAQ: measurement and severity, temporal change, damage map and conservation guidance."""
    riwaq = orchestrator.riwaq

    if body.analyzed_detections is not None:
        analyzed = body.analyzed_detections
        analysis: Dict[str, Any] = {"aggregate_metrics": {}, "scale": {"available": False}}
    else:
        analysis = riwaq.analyze_damage({k: v for k, v in {
            "detections": body.detections,
            "image_width": body.image_width,
            "image_height": body.image_height,
            "visible_width_m": body.visible_width_m,
        }.items() if v is not None})
        analyzed = analysis.get("analyzed_detections", [])

    severities = [d.get("preliminary_severity") for d in analyzed]
    max_severity = max(severities, key=lambda s: SEVERITY_RANK.get(s, 0)) if severities else "None"
    critical = [d for d in analyzed if d.get("preliminary_severity") == CRITICAL_SEVERITY]

    guidance = riwaq.recommend({"analyzed_detections": analyzed})
    recs = guidance.get("recommendations", [])

    building, facade_name, code = _context(db, body.building_id, body.facade_id, body.inspection_code)
    building_code = building.code if building else "TURAIF-SALWA-01"
    schematic = riwaq.generate_facade_schematic(building_code=building_code, facade_name=facade_name, detections=analyzed)
    lat = body.gps_lat if body.gps_lat is not None else (building.lat if building else None)
    lng = body.gps_lng if body.gps_lng is not None else (building.lng if building else None)
    buildings = [{
        "id": building.id, "code": building.code, "name_en": building.name_en, "name_ar": building.name_ar,
        "lat": building.lat, "lng": building.lng, "district": building.district,
        "current_condition": building.current_condition, "facades": [],
    }] if building else []
    mapping = riwaq.build_map({
        "buildings": buildings,
        "inspections": [{
            "id": None, "inspection_code": code, "gps_lat": lat, "gps_lng": lng,
            "building_name": building.name_en if building else "At-Turaif",
            "facade_name": facade_name, "status": "Specialist Review",
            "created_at": datetime.now(timezone.utc).isoformat(),
            "detections": analyzed,
        }],
    })

    return {
        **_agent_block(riwaq, "severity+temporal+mapping+knowledge"),
        "status": "Success",
        "inspection_code": code,
        "analyzed_detections": analyzed,
        "aggregate_metrics": analysis.get("aggregate_metrics", {}),
        "scale": analysis.get("scale", {"available": False}),
        "max_severity": max_severity,
        "is_critical": len(critical) > 0,
        "critical_count": len(critical),
        "severity_counts": {s: severities.count(s) for s in SEVERITY_RANK if s in severities},
        "temporal_monitoring": _temporal(db, riwaq, body, analyzed),
        "facade_schematic": schematic,
        "geojson": mapping.get("geojson"),
        "geojson_features_count": mapping.get("features_count"),
        "total_recommendations": len(recs),
        "recommendations": recs,
        "cited_sources": sorted({r.get("reference_source") for r in recs if r.get("reference_source")}),
        "governing_body_compliance": guidance.get("governing_body_compliance"),
    }


class MizanLegacyStep(BaseModel):
    detections: List[Dict[str, Any]] = Field(default_factory=list)
    building_id: Optional[int] = 1
    facade_id: Optional[int] = None
    image_ref: Optional[str] = None


@router.post("/mizan/run", include_in_schema=False)
def run_mizan_legacy(body: MizanLegacyStep, db: Session = Depends(get_db)):
    """Legacy route (MIZAN merged into RIWAQ): measurement, severity and temporal change only."""
    riwaq = orchestrator.riwaq
    analysis = riwaq.analyze_damage({"detections": body.detections})
    analyzed = analysis.get("analyzed_detections", [])
    severities = [d.get("preliminary_severity") for d in analyzed]
    critical = [d for d in analyzed if d.get("preliminary_severity") == CRITICAL_SEVERITY]
    step = RiwaqStep(detections=body.detections, building_id=body.building_id, facade_id=body.facade_id, image_ref=body.image_ref)
    return {
        **_agent_block(riwaq, "severity+temporal"),
        "deprecated_route": True,
        "status": "Success",
        "analyzed_detections": analyzed,
        "aggregate_metrics": analysis.get("aggregate_metrics", {}),
        "max_severity": max(severities, key=lambda s: SEVERITY_RANK.get(s, 0)) if severities else "None",
        "is_critical": len(critical) > 0,
        "critical_count": len(critical),
        "severity_counts": {s: severities.count(s) for s in SEVERITY_RANK if s in severities},
        "temporal_monitoring": _temporal(db, riwaq, step, analyzed),
    }


# ---------------------------------------------------------------- 5. ITQAN
class ItqanStep(BaseModel):
    inspection_code: Optional[str] = None
    building_id: Optional[int] = 1
    facade_id: Optional[int] = None
    analyzed_detections: List[Dict[str, Any]] = Field(default_factory=list)
    recommendations: List[Dict[str, Any]] = Field(default_factory=list)
    quality_analysis: Optional[Dict[str, Any]] = Field(None, description="RASD quality_analysis")
    privacy: Optional[Dict[str, Any]] = Field(None, description="RASD privacy block")
    scale_available: bool = False


class ItqanReview(ItqanStep):
    action: str = Field("approve", description="approve | reject | request_inspection")
    reviewer_name: str = "Heritage Specialist"
    notes: Optional[str] = None
    image_ref: Optional[str] = None
    mask_image_ref: Optional[str] = None
    quality_score: Optional[float] = None
    faces_count: Optional[int] = 0


@router.post("/itqan/run")
def run_itqan(body: ItqanStep):
    """إتْقان | ITQAN: quality assurance on the earlier stages, then routes the result to specialist review."""
    itqan = orchestrator.itqan
    code = body.inspection_code or f"INSP-N8N-{uuid.uuid4().hex[:6].upper()}"
    qa = itqan.check_results({
        "quality": body.quality_analysis,
        "privacy": body.privacy,
        "analyzed_detections": body.analyzed_detections,
        "recommendations": body.recommendations,
        "scale_available": body.scale_available,
    })
    return {
        **_agent_block(itqan, "qa+review"),
        "status": "Awaiting Specialist Review",
        "status_ar": "بانتظار اعتماد المختص",
        "inspection_code": code,
        "quality_assurance": {k: qa.get(k) for k in
                              ("qa_status", "issues", "issues_count", "severe_regions", "requires_human_review",
                               "result_state", "result_state_ar")},
        "approved_recommendations_pending": len(body.recommendations),
        "core_principle": "AI assists heritage specialists. It does not replace professional conservation judgment.",
    }


@router.post("/itqan/review")
def run_itqan_review(body: ItqanReview, db: Session = Depends(get_db)):
    """إتْقان | ITQAN: records the specialist decision and issues the final PDF report."""
    action = (body.action or "").strip().lower()
    if action not in REVIEW_ACTIONS:
        raise HTTPException(status_code=400, detail=f"action must be one of {sorted(REVIEW_ACTIONS)}")
    itqan = orchestrator.itqan
    building, _facade_name, code = _context(db, body.building_id, body.facade_id, body.inspection_code)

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
        **_agent_block(itqan, "review+report"),
        "status": new_status,
        "decision": action,
        "reviewer": body.reviewer_name,
        "review_timestamp": review.get("review_timestamp"),
        "audit_entry": review.get("audit_entry"),
        "inspection_code": code,
        "report_ref": os.path.basename(report_path),
        "report_url": _url(report_path),
    }
