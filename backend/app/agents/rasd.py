from typing import Dict, Any
from .base_agent import CompositeAgent
from .field_intelligence import FieldIntelligenceAgent
from .image_quality import ImageQualityAgent


class RasdAgent(CompositeAgent):
    """
    AGENT 1: رَصْد | RASD
    Field Intelligence & Image Quality Agent | وكيل الرصد الميداني وجودة الصور

    Capabilities (composed from the existing implementations, logic unchanged):
    - intake: field inspection registration, inspection code, GPS and offline sync
      (FieldIntelligenceAgent).
    - quality: photographic quality gate (sharpness, exposure, contrast, resolution)
      that stops the pipeline with status "Requires Additional Inspection" when the
      photo is unsuitable (ImageQualityAgent, formerly MI’YAR).
    """
    def __init__(self):
        super().__init__(
            arabic_name="رَصْد",
            english_name="RASD",
            technical_role="Field Intelligence & Image Quality Agent",
            arabic_role="وكيل الرصد الميداني وجودة الصور",
            description="Registers field inspections with GPS and offline sync, then gates every photo on sharpness, exposure, contrast and resolution before AI analysis.",
            icon_name="Camera"
        )
        self.intake_module = self.register_capability(
            "intake", FieldIntelligenceAgent(), "Field Intake", "الاستقبال الميداني")
        self.quality_module = self.register_capability(
            "quality", ImageQualityAgent(), "Image Quality Gate", "بوابة جودة الصور")

    def generate_inspection_code(self, building_code: str) -> str:
        return self.intake_module.generate_inspection_code(building_code)

    def register_intake(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Field intake: returns the inspection code, GPS block and intake status."""
        result = self.run_capability("intake", "process", context)
        return self.stamp_identity(result, "intake")

    def assess_quality(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Quality gate: returns {"status", "quality_analysis": {..., "suitable_for_inference"}}."""
        result = self.run_capability("quality", "process", context)
        return self.stamp_identity(result, "quality")

    def analyze_quality(self, image_path: str) -> Dict[str, Any]:
        return self.run_capability("quality", "analyze_quality", image_path)

    def process(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """
        Dispatches on context["task"]: "intake" or "quality".
        Without a task, a context carrying building_id is treated as intake
        (the original RASD behaviour), otherwise as a quality assessment.
        """
        task = context.get("task")
        if task is None:
            task = "intake" if "building_id" in context else "quality"
        if task == "quality":
            return self.assess_quality(context)
        return self.register_intake(context)
