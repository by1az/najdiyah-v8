from typing import Dict, Any, List
from .base_agent import CompositeAgent
from .damage_analysis import DamageAnalysisAgent
from .temporal_monitoring import TemporalMonitoringAgent


class MizanAgent(CompositeAgent):
    """
    AGENT 4: مِيزان | MIZAN
    Damage Analysis & Temporal Monitoring Agent | وكيل تحليل التلف ورصد التغير الزمني

    Capabilities (composed from the existing implementations, logic unchanged):
    - severity: affected area, crack length, analytical zone, compound hazard overlap
      and preliminary severity priority (DamageAnalysisAgent).
    - temporal: ORB/RANSAC alignment with the previous inspection of the same facade and
      the change in affected area over time (TemporalMonitoringAgent, formerly WASL).
    """
    def __init__(self):
        super().__init__(
            arabic_name="مِيزان",
            english_name="MIZAN",
            technical_role="Damage Analysis & Temporal Monitoring Agent",
            arabic_role="وكيل تحليل التلف ورصد التغير الزمني",
            description="Measures damage extent, crack length, zone and preliminary severity, and compares each facade with its previous inspection to track deterioration over time.",
            icon_name="Scale"
        )
        self.severity_module = self.register_capability(
            "severity", DamageAnalysisAgent(), "Damage Severity Analysis", "تحليل التلف وتقدير الشدة")
        self.temporal_module = self.register_capability(
            "temporal", TemporalMonitoringAgent(), "Temporal Change Monitoring", "رصد التغير الزمني")

    def analyze_damage(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Severity analysis: returns {"analyzed_detections", "aggregate_metrics"}."""
        result = self.run_capability("severity", "process", context)
        return self.stamp_identity(result, "severity")

    def analyze_detections(self, detections: List[Dict[str, Any]], frame_height: int = 1000) -> List[Dict[str, Any]]:
        return self.run_capability("severity", "analyze_detections", detections, frame_height)

    def compare_temporal(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Temporal comparison: needs baseline_inspection and current_inspection; returns {"comparison"}."""
        result = self.run_capability("temporal", "process", context)
        return self.stamp_identity(result, "temporal")

    def process(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """
        Dispatches on context["task"]: "severity" or "temporal".
        Without a task, a context carrying baseline_inspection is treated as temporal,
        otherwise as severity analysis of context["detections"].
        """
        task = context.get("task")
        if task is None:
            task = "temporal" if "baseline_inspection" in context else "severity"
        if task == "temporal":
            return self.compare_temporal(context)
        return self.analyze_damage(context)
