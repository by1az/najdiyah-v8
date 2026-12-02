from typing import Dict, Any
from .base_agent import CompositeAgent
from .field_intelligence import FieldIntelligenceAgent
from .image_quality import ImageQualityAgent
from .privacy_protection import PrivacyProtectionAgent


class RasdAgent(CompositeAgent):
    """
    AGENT 1: رَصْد | RASD
    Field Inspection & Privacy Agent | وكيل الرصد الميداني وحماية الخصوصية

    Stage 2 of the NAWA pipeline: receives the field photo, prepares it and protects
    privacy before any image reaches the analysis stages.

    Capabilities (composed from the existing implementations, logic unchanged):
    - intake:  field inspection registration, inspection code, GPS and offline sync
               (FieldIntelligenceAgent).
    - quality: photographic quality gate (sharpness, exposure, contrast, resolution)
               that stops the pipeline with status "Requires Additional Inspection" when
               the photo is unsuitable (ImageQualityAgent).
    - privacy: face detection (MediaPipe BlazeFace + Haar cascade fallback) and blurring of
               face regions only, so wall surfaces, cracks and damage are left untouched.
               The original photo stays in storage/uploads; analysis uses the anonymised copy
               (PrivacyProtectionAgent, formerly the separate SITR agent).
    """
    def __init__(self):
        super().__init__(
            arabic_name="رَصْد",
            english_name="RASD",
            technical_role="Field Inspection & Privacy Agent",
            arabic_role="وكيل الرصد الميداني وحماية الخصوصية",
            description=(
                "Receives field photos with GPS and offline sync, checks that the inspection data and "
                "photo quality are sufficient, and blurs faces of visitors and workers before any analysis "
                "while keeping wall and damage details intact."
            ),
            icon_name="Camera"
        )
        self.intake_module = self.register_capability(
            "intake", FieldIntelligenceAgent(), "Field Intake", "الاستقبال الميداني")
        self.quality_module = self.register_capability(
            "quality", ImageQualityAgent(), "Image Quality & Completeness Gate", "بوابة جودة الصور واكتمال البيانات")
        self.privacy_module = self.register_capability(
            "privacy", PrivacyProtectionAgent(), "Privacy Protection (face blurring)", "حماية الخصوصية وطمس الوجوه")

    # --- intake ---
    def generate_inspection_code(self, building_code: str) -> str:
        return self.intake_module.generate_inspection_code(building_code)

    def register_intake(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Field intake: returns the inspection code, GPS block, intake status and missing fields."""
        result = self.run_capability("intake", "process", context)
        result["data_completeness"] = self.check_intake_completeness(context)
        return self.stamp_identity(result, "intake")

    @staticmethod
    def check_intake_completeness(context: Dict[str, Any]) -> Dict[str, Any]:
        """Lists the basic inspection fields that are missing (photo, building, GPS)."""
        missing = []
        if not context.get("image_path"):
            missing.append("image")
        if context.get("building_id") is None:
            missing.append("building_id")
        if context.get("gps_lat") is None or context.get("gps_lng") is None:
            missing.append("gps")
        return {
            "complete": not [m for m in missing if m != "gps"],
            "missing_fields": missing,
            "note_ar": "بيانات الفحص الأساسية مكتملة" if not missing else
                       "حقول ناقصة: " + "، ".join({"image": "الصورة", "building_id": "المبنى", "gps": "الإحداثيات"}[m] for m in missing),
        }

    # --- quality ---
    def assess_quality(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Quality gate: returns {"status", "quality_analysis": {..., "suitable_for_inference"}}."""
        result = self.run_capability("quality", "process", context)
        return self.stamp_identity(result, "quality")

    def analyze_quality(self, image_path: str) -> Dict[str, Any]:
        return self.run_capability("quality", "analyze_quality", image_path)

    # --- privacy ---
    def protect_privacy(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Privacy: needs image_path; returns {"status", "privacy_image_path", "faces_count", ...}."""
        result = self.run_capability("privacy", "process", context)
        return self.stamp_identity(result, "privacy")

    def process(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """
        Dispatches on context["task"]: "intake", "quality" or "privacy".
        Without a task: a context carrying building_id is intake, one carrying only image_path is
        privacy (the former SITR call shape), and one carrying privacy_image_path is quality.
        """
        task = context.get("task")
        if task is None:
            if "building_id" in context:
                task = "intake"
            elif "image_path" in context and "privacy_image_path" not in context:
                task = "privacy"
            else:
                task = "quality"
        if task == "privacy":
            return self.protect_privacy(context)
        if task == "quality":
            return self.assess_quality(context)
        return self.register_intake(context)
