from typing import Dict, Any, List, Optional, Tuple
from .base_agent import CompositeAgent
from .damage_analysis import DamageAnalysisAgent
from .temporal_monitoring import TemporalMonitoringAgent
from .conservation_knowledge import ConservationKnowledgeAgent
from .heritage_mapping import HeritageMappingAgent


class RiwaqAgent(CompositeAgent):
    """
    AGENT 4: رِواق | RIWAQ
    Damage Assessment & Restoration Knowledge Agent | وكيل القياس والمعرفة والترميم

    Stage 4 of the NAWA pipeline: receives BASEERAH's detections and turns them into a
    measured, graded assessment linked to conservation guidance specialists can review.

    Capabilities (composed from the existing implementations, logic unchanged):
    - severity:  affected area, crack length, analytical zone, compound hazard overlap and
                 preliminary severity (Low / Moderate / High / Critical). Centimetres are only
                 reported when a scale reference exists (DamageAnalysisAgent, formerly MIZAN).
    - temporal:  ORB/RANSAC alignment with the previous inspection of the same facade and the
                 change in affected area over time (TemporalMonitoringAgent, formerly MIZAN).
    - knowledge: conservation guidance per damage class with traditional materials, tools,
                 steps, precautions (no Portland cement / impermeable epoxy) and references
                 (ConservationKnowledgeAgent, the former RIWAQ).
    - mapping:   GeoJSON damage layer and 2D facade schematic with the fixed colour legend,
                 used by the unified map and the digital twin (HeritageMappingAgent).
    """
    def __init__(self):
        super().__init__(
            arabic_name="رِواق",
            english_name="RIWAQ",
            technical_role="Damage Assessment & Restoration Knowledge Agent",
            arabic_role="وكيل القياس والمعرفة والترميم",
            description=(
                "Measures the extent and share of each damage region found by BASEERAH, grades its severity, "
                "tracks change against earlier inspections, places it on the unified damage map, and links it "
                "to traceable conservation guidance with traditional materials and precautions."
            ),
            icon_name="BookOpen"
        )
        self.severity_module = self.register_capability(
            "severity", DamageAnalysisAgent(), "Damage Measurement & Severity", "قياس التلف وتقدير الشدة")
        self.temporal_module = self.register_capability(
            "temporal", TemporalMonitoringAgent(), "Temporal Change Monitoring", "رصد التغير الزمني")
        self.knowledge_module = self.register_capability(
            "knowledge", ConservationKnowledgeAgent(), "Conservation Knowledge", "المعرفة وإرشادات الترميم")
        self.mapping_module = self.register_capability(
            "mapping", HeritageMappingAgent(), "Unified Damage Map (GeoJSON)", "خريطة التلف الموحدة")

    # --- severity ---
    def analyze_damage(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Severity analysis: returns {"analyzed_detections", "aggregate_metrics"}."""
        result = self.run_capability("severity", "process", context)
        return self.stamp_identity(result, "severity")

    def analyze_detections(self, detections: List[Dict[str, Any]], frame_height: int = 1000,
                           frame_width: Optional[int] = None, pixels_per_cm: Optional[float] = None) -> List[Dict[str, Any]]:
        return self.run_capability("severity", "analyze_detections", detections, frame_height, frame_width, pixels_per_cm)

    # --- temporal ---
    def compare_temporal(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Temporal comparison: needs baseline_inspection and current_inspection; returns {"comparison"}."""
        result = self.run_capability("temporal", "process", context)
        return self.stamp_identity(result, "temporal")

    # --- knowledge ---
    def recommend(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Guidance for context["analyzed_detections"]; returns {"recommendations", ...}."""
        result = self.run_capability("knowledge", "process", context)
        recs = result.get("recommendations", []) if isinstance(result, dict) else []
        severities = {}
        for d in context.get("analyzed_detections", []) or []:
            severities.setdefault(d.get("damage_class"), []).append(d.get("preliminary_severity"))
        for r in recs:
            # Link each recommendation to the severity of the regions it covers
            src = r.get("detected_damage_class") or r.get("damage_class")
            r.setdefault("linked_severities", [s for s in severities.get(src, []) if s])
        return self.stamp_identity(result, "knowledge")

    def assess(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Severity followed by guidance: the full stage-4 output for raw detections."""
        analysis = self.analyze_damage({k: context.get(k) for k in
                                        ("detections", "image_width", "image_height", "pixels_per_cm", "visible_width_m")
                                        if context.get(k) is not None})
        analyzed = analysis.get("analyzed_detections", [])
        guidance = self.recommend({"analyzed_detections": analyzed})
        return self.stamp_identity({
            "status": "Success",
            "analyzed_detections": analyzed,
            "aggregate_metrics": analysis.get("aggregate_metrics", {}),
            "recommendations": guidance.get("recommendations", []),
            "governing_body_compliance": guidance.get("governing_body_compliance"),
        }, "severity+knowledge")

    # --- mapping ---
    def build_map(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Returns {"geojson", "features_count", ...} for buildings + inspections."""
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

    def process(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """
        Dispatches on context["task"]: "severity", "temporal", "knowledge", "mapping" or "assess".
        Without a task the call shape decides: baseline_inspection -> temporal,
        buildings/inspections -> mapping, analyzed_detections -> knowledge (former RIWAQ call),
        detections -> severity (former MIZAN call).
        """
        task = context.get("task")
        if task is None:
            if "baseline_inspection" in context:
                task = "temporal"
            elif "buildings" in context or "inspections" in context:
                task = "mapping"
            elif "analyzed_detections" in context:
                task = "knowledge"
            else:
                task = "severity"
        if task == "temporal":
            return self.compare_temporal(context)
        if task == "mapping":
            return self.build_map(context)
        if task == "knowledge":
            return self.recommend(context)
        if task == "assess":
            return self.assess(context)
        return self.analyze_damage(context)
