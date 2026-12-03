from typing import Dict, Any, Tuple
from .base_agent import CompositeAgent
from .field_intelligence import FieldIntelligenceAgent
from .image_quality import ImageQualityAgent
from .privacy_protection import PrivacyProtectionAgent


class RasdAgent(CompositeAgent):
    """
    AGENT 2: رصد | RASD
    Field Inspection & Privacy Agent | وكيل الفحص الميداني وحماية الخصوصية

    Merges the capabilities of field intelligence, privacy protection (formerly SITR),
    and photographic quality gating:
    - intake: mobile field inspection registration, inspection code generation, GPS logging, offline sync.
    - privacy: human face/person detection and irreversible anonymization, protecting visitors/workers
      while strictly preserving wall details, cracks, and heritage masonry textures.
    - quality: photographic quality gate (sharpness, exposure, contrast, resolution) ensuring
      unsuitable images are flagged before downstream analysis.
    """
    def __init__(self):
        super().__init__(
            arabic_name="رصد",
            english_name="RASD",
            technical_role="Field Inspection & Privacy Agent",
            arabic_role="وكيل الفحص الميداني وحماية الخصوصية",
            description="Registers field inspections with GPS and offline sync, anonymizes faces to protect privacy, and gates every photo on sharpness and exposure before AI damage analysis.",
            icon_name="Camera"
        )
        self.intake_module = self.register_capability(
            "intake", FieldIntelligenceAgent(), "Field Intake", "الاستقبال الميداني")
        self.privacy_module = self.register_capability(
            "privacy", PrivacyProtectionAgent(), "Privacy Protection", "حماية الخصوصية")
        self.quality_module = self.register_capability(
            "quality", ImageQualityAgent(), "Image Quality Gate", "بوابة جودة الصور")

    # --- intake methods ---
    def generate_inspection_code(self, building_code: str) -> str:
        return self.intake_module.generate_inspection_code(building_code)

    def register_intake(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Field intake: returns the inspection code, GPS block and intake status."""
        result = self.run_capability("intake", "process", context)
        return self.stamp_identity(result, "intake")

    # --- privacy methods ---
    def protect_privacy(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Privacy protection: detects faces and returns anonymized image path."""
        result = self.run_capability("privacy", "process", context)
        return self.stamp_identity(result, "privacy")

    def anonymize_image(self, image_path: str) -> Tuple[str, int, list, bool]:
        return self.run_capability("privacy", "anonymize_image", image_path)

    # --- quality methods ---
    def assess_quality(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Quality gate: returns {"status", "quality_analysis": {..., "suitable_for_inference"}}."""
        result = self.run_capability("quality", "process", context)
        return self.stamp_identity(result, "quality")

    def analyze_quality(self, image_path: str) -> Dict[str, Any]:
        return self.run_capability("quality", "analyze_quality", image_path)

    def process(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """
        Dispatches on context["task"]: "intake", "privacy", or "quality".
        In absence of explicit task:
        - if "building_id" in context: treat as intake
        - if "privacy_image_path" in context: treat as quality assessment
        - if "image_path" in context: treat as privacy protection
        """
        task = context.get("task")
        if task is None:
            if "building_id" in context:
                task = "intake"
            elif "privacy_image_path" in context:
                task = "quality"
            elif "image_path" in context:
                task = "privacy"
            else:
                task = "intake"

        if task == "privacy":
            return self.protect_privacy(context)
        elif task == "quality":
            return self.assess_quality(context)
        return self.register_intake(context)
