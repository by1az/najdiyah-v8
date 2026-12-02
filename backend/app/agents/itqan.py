from typing import Dict, Any, List, Optional
from .base_agent import CompositeAgent
from .expert_review import ExpertReviewAgent
from .quality_assurance import QualityAssuranceModule


class ItqanAgent(CompositeAgent):
    """
    AGENT 5: إتْقان | ITQAN
    Quality Assurance & Expert Review Agent | وكيل المراجعة وضمان الجودة

    Stage 5 of the NAWA pipeline. Enforces the core principle: 'AI assists heritage
    specialists. It does not replace professional conservation judgment.'

    Capabilities:
    - qa:     completeness and consistency checks on the results of RASD, BASEERAH and RIWAQ,
              conflicting or incomplete results, and cases needing human review
              (QualityAssuranceModule). Nothing is approved automatically.
    - review: specialist approve / reject / request re-inspection, classification
              corrections and audit entries (ExpertReviewAgent).
    - report: the unified PDF conservation report (app.reports.pdf_generator).
    The damage map moved to رِواق | RIWAQ together with the other measurement outputs.
    """
    def __init__(self):
        super().__init__(
            arabic_name="إتْقان",
            english_name="ITQAN",
            technical_role="Quality Assurance & Expert Review Agent",
            arabic_role="وكيل المراجعة وضمان الجودة",
            description=(
                "Checks the other agents' results for completeness and consistency, flags conflicting or "
                "uncertain findings for human review, records specialist corrections and approvals in an "
                "audit trail, and issues the final PDF report."
            ),
            icon_name="CheckSquare"
        )
        self.qa_module = self.register_capability(
            "qa", QualityAssuranceModule(), "Result Quality Assurance", "ضمان جودة النتائج")
        self.review_module = self.register_capability(
            "review", ExpertReviewAgent(), "Specialist Review & Audit Trail", "مراجعة المختص وسجل التدقيق")

    # --- quality assurance ---
    def check_results(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """QA over {"quality", "privacy", "analyzed_detections", "recommendations", "scale_available"}."""
        result = self.run_capability("qa", "process", context)
        return self.stamp_identity(result, "qa")

    # --- review ---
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

    # --- unified report ---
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
            "name_en": "Final Report (PDF)",
            "name_ar": "التقرير النهائي (PDF)",
            "technical_role": "Report Generator",
            "description": "Compiles quality, privacy, detections, severity, QA findings and approved conservation guidance into one PDF report.",
            "execution_status": self.status,
            "execution_count": None,
            "last_execution_time": None,
        })
        return info

    def process(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """
        Dispatches on context["task"]: "qa", "review" or "report".
        Without a task, a context carrying analyzed_detections but no action is QA,
        otherwise a specialist review action (the original ITQAN behaviour).
        """
        task = context.get("task")
        if task is None:
            task = "qa" if ("analyzed_detections" in context and "action" not in context) else "review"
        if task == "qa":
            return self.check_results(context)
        if task == "report":
            path = self.generate_report(context.get("inspection_data", {}), context.get("output_filename"))
            return self.stamp_identity({"status": "Success", "report_path": path}, "report")
        return self.review(context)
