from datetime import datetime
import json
from typing import List, Optional, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, Body
from sqlalchemy.orm import Session
from ..database import get_db, Inspection, DamageDetection, ConservationRecommendation, AuditLog, User
from ..schemas import SpecialistReviewAction, AuditLogResponse
from ..auth import get_current_user, require_roles
from ..orchestrator import najdiyah_orchestrator

router = APIRouter(prefix="/api/review", tags=["Specialist Review & Audit Trail"])
# إتْقان | ITQAN owns specialist review
expert_review_agent = najdiyah_orchestrator.itqan

@router.post("/{inspection_id}/action")
def submit_specialist_review(
    inspection_id: int,
    action_data: SpecialistReviewAction,
    current_user: User = Depends(require_roles(["heritage_specialist", "supervisor", "admin"])),
    db: Session = Depends(get_db)
):
    insp = db.query(Inspection).filter(Inspection.id == inspection_id).first()
    if not insp:
        raise HTTPException(status_code=404, detail="Inspection not found")

    review_res = expert_review_agent.process_review_action(
        inspection_id=insp.id,
        reviewer_name=current_user.full_name,
        action=action_data.action,
        notes=action_data.notes or "",
        corrected_detections=action_data.corrected_detections
    )

    prev_status = insp.status
    insp.status = review_res["new_inspection_status"]
    insp.specialist_review_notes = action_data.notes
    insp.reviewed_by = current_user.full_name
    insp.reviewed_at = datetime.utcnow()

    # Apply any specialist overrides to individual damage detections
    if action_data.corrected_detections:
        for c in action_data.corrected_detections:
            det_id = c.get("id")
            if det_id and det_id > 0:
                det = db.query(DamageDetection).filter(DamageDetection.id == det_id).first()
                if det:
                    # Save initial AI values if not saved
                    if not det.initial_ai_class:
                        det.initial_ai_class = det.damage_class
                    if not det.initial_severity:
                        det.initial_severity = det.preliminary_severity

                    if "damage_class" in c and c["damage_class"] != det.damage_class:
                        det.damage_class = c["damage_class"]
                        det.specialist_corrected = True
                    if "preliminary_severity" in c and c["preliminary_severity"] != det.preliminary_severity:
                        det.preliminary_severity = c["preliminary_severity"]
                        det.specialist_corrected = True
                    if "bbox" in c and c["bbox"]:
                        det.bbox = json.dumps(c["bbox"]) if isinstance(c["bbox"], list) else c["bbox"]
                        det.specialist_corrected = True
                    if "specialist_notes" in c:
                        det.specialist_notes = c["specialist_notes"]
                    if "review_status" in c:
                        det.review_status = c["review_status"]
                        det.specialist_corrected = True
            elif not det_id or det_id < 0:
                # Add new detection manually registered by heritage specialist
                new_det = DamageDetection(
                    inspection_id=insp.id,
                    damage_class=c.get("damage_class", "Cracks"),
                    confidence=1.0,
                    bbox=json.dumps(c.get("bbox", [50, 50, 100, 100])) if isinstance(c.get("bbox"), list) else c.get("bbox", "[50, 50, 100, 100]"),
                    mask_path=insp.detections[0].mask_path if insp.detections else None,
                    affected_area_percentage=c.get("affected_area_percentage", 1.0),
                    estimated_crack_length_cm=c.get("estimated_crack_length_cm"),  # only when the specialist measured it
                    preliminary_severity=c.get("preliminary_severity", "Moderate"),
                    is_uncertain=False,
                    specialist_corrected=True,
                    specialist_notes=c.get("specialist_notes", "رصد يدوي مضاف بواسطة المختص أثناء الفحص الميداني"),
                    region_id=c.get("region_id", f"D-EXP-{len(insp.detections) + 1}"),
                    analytical_zone=c.get("analytical_zone", "تحديد مباشر من المختص"),
                    initial_ai_class="None (Manual Specialist Discovery)",
                    initial_severity=c.get("preliminary_severity", "Moderate"),
                    review_status="accepted"
                )
                db.add(new_det)

    # If approved, mark conservation recommendations as approved
    if action_data.action == "approve":
        for rec in insp.recommendations:
            rec.approved_by_specialist = True

    # Record Audit Log
    audit = AuditLog(
        entity_type="inspection",
        entity_id=insp.id,
        action=f"specialist_{action_data.action}",
        performed_by=current_user.full_name,
        previous_state=prev_status,
        new_state=insp.status,
        remarks=action_data.notes
    )
    db.add(audit)
    db.commit()
    db.refresh(insp)

    return {
        "status": "Success",
        "inspection_id": insp.id,
        "inspection_code": insp.inspection_code,
        "new_status": insp.status,
        "reviewed_by": insp.reviewed_by,
        "reviewed_at": insp.reviewed_at.isoformat() if insp.reviewed_at else None,
        "audit_id": audit.id
    }

@router.get("/audit-logs", response_model=List[AuditLogResponse])
def get_audit_trail(
    entity_id: Optional[int] = None,
    limit: int = 50,
    db: Session = Depends(get_db)
):
    q = db.query(AuditLog)
    if entity_id:
        q = q.filter(AuditLog.entity_id == entity_id)
    return q.order_by(AuditLog.timestamp.desc()).limit(limit).all()

