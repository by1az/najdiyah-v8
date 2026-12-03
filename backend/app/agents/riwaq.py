from typing import Dict, Any, List, Optional
from .base_agent import CompositeAgent
from .damage_analysis import DamageAnalysisAgent
from .temporal_monitoring import TemporalMonitoringAgent
from .conservation_knowledge import ConservationKnowledgeAgent


class RiwaqAgent(CompositeAgent):
    """
    AGENT 4: رواق | RIWAQ
    Damage Assessment & Restoration Knowledge Agent | وكيل القياس والمعرفة والترميم

    Unifies the quantitative measurement of damage (formerly MIZAN) with traceable
    conservation knowledge and restoration protocols:
    - severity: calculates image area affected percentage (2D optical ratio, no fake cm without scale),
      crack length, analytical zoning, compound hazard overlaps, and preliminary severity priority
      (Low, Moderate, High, Critical / Urgent Review Required).
    - temporal: aligns multi-temporal facade photographs via ORB/RANSAC and calculates deterioration
      progression over time against previous baseline inspections.
    - knowledge: retrieves authentic UNESCO At-Turaif and Saudi Heritage Commission preservation
      guidance, breathable traditional materials (tin wa tibn, slaked hydraulic lime Nourah),
      and strictly prohibits incompatible modern materials like Portland cement and non-breathable resins.
    """
    def __init__(self):
        super().__init__(
            arabic_name="رواق",
            english_name="RIWAQ",
            technical_role="Damage Assessment & Restoration Knowledge Agent",
            arabic_role="وكيل القياس والمعرفة والترميم",
            description="Quantifies damage extent, rates preliminary severity with strict scale honesty, monitors temporal progression, and provides certified traditional earthen restoration guidance.",
            icon_name="BookOpen"
        )
        self.severity_module = self.register_capability(
            "severity", DamageAnalysisAgent(), "Damage Severity Analysis", "تحليل التلف وتقدير الشدة")
        self.temporal_module = self.register_capability(
            "temporal", TemporalMonitoringAgent(), "Temporal Change Monitoring", "رصد التغير الزمني")
        self.knowledge_module = self.register_capability(
            "knowledge", ConservationKnowledgeAgent(), "Conservation Knowledge & Protocols", "المعرفة التراثية والترميم")

    # --- measurement & severity methods (formerly MIZAN) ---
    def analyze_damage(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Severity analysis: returns {"analyzed_detections", "aggregate_metrics"}."""
        result = self.run_capability("severity", "process", context)
        return self.stamp_identity(result, "severity")

    def analyze_detections(self, detections: List[Dict[str, Any]], frame_height: int = 1000) -> List[Dict[str, Any]]:
        return self.run_capability("severity", "analyze_detections", detections, frame_height)

    # --- temporal monitoring methods ---
    def compare_temporal(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Temporal comparison: needs baseline_inspection and current_inspection; returns {"comparison"}."""
        result = self.run_capability("temporal", "process", context)
        return self.stamp_identity(result, "temporal")

    # --- conservation knowledge & restoration methods ---
    def retrieve_guidance_for_damage(self, damage_class: str) -> Dict[str, Any]:
        return self.knowledge_module.retrieve_guidance_for_damage(damage_class)

    def retrieve_protocols(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Retrieves conservation recommendations for analyzed detections."""
        result = self.run_capability("knowledge", "process", context)
        return self.stamp_identity(result, "knowledge")

    def process(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """
        Dispatches on context["task"]: "severity", "temporal", or "knowledge".
        In absence of explicit task:
        - if "baseline_inspection" in context: treat as temporal
        - if "analyzed_detections" in context: treat as conservation knowledge retrieval
        - if "detections" in context: treat as damage severity analysis
        - otherwise: default to knowledge retrieval
        """
        task = context.get("task")
        if task is None:
            if "baseline_inspection" in context:
                task = "temporal"
            elif "analyzed_detections" in context:
                task = "knowledge"
            elif "detections" in context:
                task = "severity"
            else:
                task = "knowledge"

        if task == "temporal":
            return self.compare_temporal(context)
        elif task == "severity":
            return self.analyze_damage(context)
        return self.retrieve_protocols(context)


# Backward compatibility alias
MizanAgent = RiwaqAgent
