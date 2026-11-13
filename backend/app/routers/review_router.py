from datetime import datetime
from typing import List, Optional, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, Body
from sqlalchemy.orm import Session
from ..database import get_db, Inspection, DamageDetection, ConservationRecommendation, AuditLog, User
from ..schemas import SpecialistReviewAction, AuditLogResponse
from ..auth import get_current_user, require_roles
from ..agents.expert_review import ExpertReviewAgent

router = APIRouter(prefix="/api/review", tags=["Specialist Review & Audit Trail"])
expert_review_agent = ExpertReviewAgent()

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
            if det_id:
                det = db.query(DamageDetection).filter(DamageDetection.id == det_id).first()
                if det:
                    if "damage_class" in c:
                        det.damage_class = c["damage_class"]
                    if "preliminary_severity" in c:
                        det.preliminary_severity = c["preliminary_severity"]
                    if "specialist_notes" in c:
                        det.specialist_notes = c["specialist_notes"]
                    det.specialist_corrected = True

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

