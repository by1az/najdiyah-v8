from typing import Dict, Any, List, Optional, Tuple
from .base_agent import CompositeAgent
from .expert_review import ExpertReviewAgent
from .heritage_mapping import HeritageMappingAgent


class ItqanAgent(CompositeAgent):
    """
    AGENT 5: إتقان | ITQAN
    Quality Assurance & Expert Review Agent | وكيل المراجعة وضمان الجودة

    Enforces the core principle: 'AI assists heritage specialists. It does not replace
    professional conservation judgment.'

    Responsibilities:
    - Validates completeness of prior analysis across all agents.
    - Evaluates logical consistency between detected damages, severity measurements, and materials.
    - Flags contradictory or uncertain results requiring human intervention.
    - Enables specialists to approve, modify, reject, or request re-inspections.
    - Generates GeoJSON heritage maps and facade elevation schematics.
    - Compiles official PDF conservation reports with comprehensive audit trail.
    """
    def __init__(self):
        super().__init__(
            arabic_name="إتقان",
            english_name="ITQAN",
            technical_role="Quality Assurance & Expert Review Agent",
            arabic_role="وكيل المراجعة وضمان الجودة",
            description="Validates analytical completeness and consistency, routes results to specialist verification and audit, generates GeoJSON maps and facade schematics, and issues the official conservation report.",
            icon_name="CheckSquare"
        )
        self.review_module = self.register_capability(
            "review", ExpertReviewAgent(), "Quality Assurance & Specialist Review", "ضمان الجودة ومراجعة المختص")
        self.mapping_module = self.register_capability(
            "mapping", HeritageMappingAgent(), "Heritage Mapping (GeoJSON)", "الخرائط التراثية والتوثيق")

    # --- review & quality assurance ---
    def process_review_action(
        self,
        inspection_id: int,
        reviewer_name: str,
        action: str,
        notes: str,
        corrected_detections: List[Dict[str, Any]] = None,
        approved_recommendations: List[int] = None
    ) -> Dict[str, Any]:
        return self.run_capability(
            "review", "process_review_action",
            inspection_id=inspection_id,
            reviewer_name=reviewer_name,
            action=action,
            notes=notes,
            corrected_detections=corrected_detections,
            approved_recommendations=approved_recommendations,
        )

    def review(self, context: Dict[str, Any]) -> Dict[str, Any]:
        result = self.run_capability("review", "process", context)
        return self.stamp_identity(result, "review")

    # --- mapping & schematics ---
    def build_map(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Returns {"geojson", "features_count", "facade_schematic", ...} for buildings + inspections."""
        result = self.run_capability("mapping", "process", context)
        return self.stamp_identity(result, "mapping")

    def generate_geojson(self, buildings: List[Dict[str, Any]], inspections: List[Dict[str, Any]]) -> Dict[str, Any]:
        return self.run_capability("mapping", "generate_geojson", buildings, inspections)

    def generate_facade_schematic(
        self,
        building_code: str,
        facade_name: str,
        detections: List[Dict[str, Any]],
        img_dims: Tuple[int, int] = (800, 600)
    ) -> Dict[str, Any]:
        return self.run_capability(
            "mapping", "generate_facade_schematic",
            building_code=building_code,
            facade_name=facade_name,
            detections=detections,
            img_dims=img_dims,
        )

    # --- unified report & audit trail ---
    def generate_report(self, inspection_data: Dict[str, Any], output_filename: Optional[str] = None) -> str:
        """Generates the unified PDF conservation report and returns its path."""
        from ..reports.pdf_generator import generate_inspection_pdf
        self.mark_processing()
        try:
            path = generate_inspection_pdf(inspection_data, output_filename=output_filename)
        except Exception as e:
            self.mark_failed(str(e))
            raise
        self.mark_completed("Operational")
        return path

    def get_info(self) -> Dict[str, Any]:
        info = super().get_info()
        info["capabilities"].append({
            "key": "report",
            "name_en": "Unified Conservation Report (PDF)",
            "name_ar": "التقرير الموحد وسجل التدقيق",
            "technical_role": "Report Generator & Audit Logger",
            "description": "Compiles quality, privacy, detections, severity and approved conservation protocols into one signed PDF report.",
            "execution_status": self.status,
            "execution_count": None,
            "last_execution_time": None,
        })
        return info

    def process(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """
        Dispatches on context["task"]: "review", "mapping" or "report".
        Without a task, a context carrying buildings/inspections is treated as mapping,
        otherwise as a specialist review action.
        """
        task = context.get("task")
        if task is None:
            task = "mapping" if ("buildings" in context or "inspections" in context) else "review"
        if task == "mapping":
            return self.build_map(context)
        if task == "report":
            path = self.generate_report(context.get("inspection_data", {}), context.get("output_filename"))
            return self.stamp_identity({"status": "Success", "report_path": path}, "report")
        return self.review(context)
