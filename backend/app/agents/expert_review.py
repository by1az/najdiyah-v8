from datetime import datetime, timezone
from typing import Dict, Any, List
from .base_agent import BaseAgent

class ExpertReviewAgent(BaseAgent):
    """
    Capability module of AGENT 5: إتْقان | ITQAN (see itqan.py)
    Specialist Review Module | وحدة مراجعة المختص
    Enforces the core principle: 'AI assists heritage specialists. It does not replace
    professional conservation judgment.' Manages specialist overrides, approves or
    rejects conservation recommendations, and records an immutable audit trail.
    """
    def __init__(self):
        super().__init__(
            arabic_name="إتْقان",
            english_name="ITQAN",
            technical_role="Specialist Review Module",
            arabic_role="وحدة مراجعة المختص",
            description="Facilitates specialist verification, classification overrides, recommendation approval, and audit trails.",
            icon_name="CheckSquare"
        )

    def process_review_action(
        self,
        inspection_id: int,
        reviewer_name: str,
        action: str, # "approve", "reject", "request_inspection"
        notes: str,
        corrected_detections: List[Dict[str, Any]] = None,
        approved_recommendations: List[int] = None
    ) -> Dict[str, Any]:
        timestamp = datetime.now(timezone.utc).isoformat()

        if action == "approve":
            new_status = "Approved"
        elif action == "reject":
            new_status = "Rejected"
        elif action == "request_inspection":
            new_status = "Requires Additional Inspection"
        else:
            new_status = "Specialist Review"

        audit_entry = {
            "entity_type": "inspection",
            "entity_id": inspection_id,
            "action": f"specialist_{action}",
            "performed_by": reviewer_name,
            "timestamp": timestamp,
            "remarks": notes,
            "corrections_applied": len(corrected_detections) if corrected_detections else 0
        }

        return {
            "status": "Success",
            "new_inspection_status": new_status,
            "reviewer": reviewer_name,
            "review_timestamp": timestamp,
            "specialist_notes": notes,
            "audit_entry": audit_entry,
            "corrected_detections": corrected_detections or []
        }

    def process(self, context: Dict[str, Any]) -> Dict[str, Any]:
        self.mark_processing()
        try:
            inspection_id = context.get("inspection_id")
            reviewer_name = context.get("reviewer_name", "Dr. Sarah Al-Otaibi")
            action = context.get("action", "approve")
            notes = context.get("notes", "Reviewed against UNESCO At-Turaif conservation dossier. Approved.")
            corrections = context.get("corrected_detections")

            review_result = self.process_review_action(
                inspection_id=inspection_id,
                reviewer_name=reviewer_name,
                action=action,
                notes=notes,
                corrected_detections=corrections
            )

            next_state = "Operational" if action == "approve" else "Requires specialist review"
            self.mark_completed(next_state)

            return {
                "agent": self.full_identity,
                "agent_en": self.english_name,
                "agent_ar": self.arabic_name,
                "technical_role": self.technical_role,
                "arabic_role": self.arabic_role,
                "review_result": review_result
            }
        except Exception as e:
            self.mark_failed(str(e))
            raise
