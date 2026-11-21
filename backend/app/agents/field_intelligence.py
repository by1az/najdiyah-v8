import uuid
from datetime import datetime, timezone
from typing import Dict, Any, Optional
from .base_agent import BaseAgent

class FieldIntelligenceAgent(BaseAgent):
    """
    Capability module of AGENT 1: رَصْد | RASD (see rasd.py)
    Field Intake Module | وحدة الاستقبال الميداني
    Coordinates mobile field inspections, metadata intake, GPS logging, and offline synchronization.
    Kept as an importable class for backward compatibility; RasdAgent wraps it.
    """
    def __init__(self):
        super().__init__(
            arabic_name="رَصْد",
            english_name="RASD",
            technical_role="Field Intake Module",
            arabic_role="وحدة الاستقبال الميداني",
            description="Coordinates mobile field inspections, photographic capture, GPS coordinate logging, and offline synchronization.",
            icon_name="Camera"
        )

    def generate_inspection_code(self, building_code: str) -> str:
        date_str = datetime.now(timezone.utc).strftime("%Y%m%d")
        unique_suffix = uuid.uuid4().hex[:6].upper()
        clean_bcode = building_code.replace("TURAIF-", "") if building_code else "SITE"
        return f"INSP-{clean_bcode}-{date_str}-{unique_suffix}"

    def process(self, context: Dict[str, Any]) -> Dict[str, Any]:
        self.mark_processing()
        try:
            building_id = context.get("building_id")
            building_code = context.get("building_code", "AT-TURAIF")
            facade_id = context.get("facade_id")
            inspector_id = context.get("inspector_id")
            notes = context.get("notes", "")
            gps_lat = context.get("gps_lat")
            gps_lng = context.get("gps_lng")
            image_path = context.get("image_path")

            inspection_code = self.generate_inspection_code(building_code)
            timestamp = datetime.now(timezone.utc).isoformat()
            is_offline_sync = context.get("is_offline_sync", False)

            result = {
                "agent": self.full_identity,
                "agent_en": self.english_name,
                "agent_ar": self.arabic_name,
                "technical_role": self.technical_role,
                "arabic_role": self.arabic_role,
                "inspection_code": inspection_code,
                "building_id": building_id,
                "facade_id": facade_id,
                "inspector_id": inspector_id,
                "timestamp": timestamp,
                "gps_coordinates": {
                    "lat": gps_lat,
                    "lng": gps_lng,
                    "has_gps": gps_lat is not None and gps_lng is not None
                },
                "image_path": image_path,
                "notes": notes,
                "is_offline_sync": is_offline_sync,
                "status": "Intake Registered"
            }
            self.mark_completed("Operational")
            return result
        except Exception as e:
            self.mark_failed(str(e))
            raise
