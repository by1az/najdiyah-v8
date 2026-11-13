from typing import Dict, Any, List
from .base_agent import BaseAgent

class DamageAnalysisAgent(BaseAgent):
    """
    AGENT 5: مِيزان | MIZAN
    Damage Analysis Agent | وكيل تحليل التلف
    Quantifies damage boundaries, computes surface percentage, estimates crack metrics,
    evaluates multi-hazard compound overlap (e.g. moisture + erosion), and assigns
    preliminary inspection severity priority (NOT a structural engineering declaration).
    """
    def __init__(self):
        super().__init__(
            arabic_name="مِيزان",
            english_name="MIZAN",
            technical_role="Damage Analysis Agent",
            arabic_role="وكيل تحليل التلف",
            description="Evaluates spatial geometry, metric scale, multi-hazard overlap, and preliminary severity priority.",
            icon_name="Scale"
        )

    def analyze_detections(self, detections: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        analyzed = []
        has_moisture = any(d.get("damage_class") == "Visible Moisture Indicator" for d in detections)
        has_cracks = any(d.get("damage_class") == "Cracks" for d in detections)
        has_material_loss = any(d.get("damage_class") == "Loss of Earthen Material" for d in detections)

        for d in detections:
            cls_name = d.get("damage_class", "Unknown")
            area_pct = d.get("affected_area_percentage", 1.0)
            confidence = d.get("confidence", 0.80)
            bbox = d.get("bbox", [0, 0, 100, 100])

            estimated_crack_length = None
            if cls_name == "Cracks":
                bw, bh = bbox[2], bbox[3]
                diag_pixels = (bw**2 + bh**2)**0.5
                estimated_crack_length = round(diag_pixels * 0.25, 1)

            severity = "Moderate"
            is_uncertain = False

            if cls_name == "Loss of Earthen Material":
                if area_pct > 3.0 or has_moisture:
                    severity = "Critical / Urgent Review Required"
                else:
                    severity = "High"
            elif cls_name == "Cracks":
                if estimated_crack_length and estimated_crack_length > 100.0:
                    severity = "High"
                elif has_moisture:
                    severity = "High"
                elif area_pct < 0.5:
                    severity = "Low"
                else:
                    severity = "Moderate"
            elif cls_name == "Visible Moisture Indicator":
                if area_pct > 5.0 or has_cracks or has_material_loss:
                    severity = "High"
                elif area_pct > 10.0:
                    severity = "Critical / Urgent Review Required"
                else:
                    severity = "Moderate"
                is_uncertain = True
            elif cls_name == "Erosion":
                if area_pct > 8.0:
                    severity = "High"
                elif area_pct > 2.0:
                    severity = "Moderate"
                else:
                    severity = "Low"
            elif cls_name == "Surface Coating Deterioration":
                severity = "Low" if area_pct < 4.0 else "Moderate"

            if confidence < 0.78:
                is_uncertain = True

            analyzed.append({
                "damage_class": cls_name,
                "confidence": confidence,
                "bbox": bbox,
                "affected_area_percentage": area_pct,
                "estimated_crack_length_cm": estimated_crack_length,
                "preliminary_severity": severity,
                "is_uncertain": is_uncertain,
                "compound_hazard_overlap": has_moisture and (has_cracks or has_material_loss),
                "severity_disclaimer": "Preliminary inspection priority category for specialist triage only; does NOT constitute a structural stability declaration."
            })

        return analyzed

    def process(self, context: Dict[str, Any]) -> Dict[str, Any]:
        self.mark_processing()
        try:
            detections = context.get("detections", [])
            analyzed = self.analyze_detections(detections)

            total_damaged_area_pct = sum(d["affected_area_percentage"] for d in analyzed)
            high_critical_count = sum(1 for d in analyzed if d["preliminary_severity"] in ["High", "Critical / Urgent Review Required"])
            has_uncertain_cases = any(d["is_uncertain"] for d in analyzed)

            next_state = "Requires specialist review" if high_critical_count > 0 or has_uncertain_cases else "Operational"
            self.mark_completed(next_state)

            return {
                "agent": self.full_identity,
                "agent_en": self.english_name,
                "agent_ar": self.arabic_name,
                "technical_role": self.technical_role,
                "arabic_role": self.arabic_role,
                "status": "Success",
                "analyzed_detections": analyzed,
                "aggregate_metrics": {
                    "total_affected_area_percentage": round(min(100.0, total_damaged_area_pct), 2),
                    "high_critical_priorities": high_critical_count,
                    "uncertain_cases_requiring_specialist": has_uncertain_cases
                }
            }
        except Exception as e:
            self.mark_failed(str(e))
            raise
