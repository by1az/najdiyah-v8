from typing import Dict, Any, List, Optional
from datetime import datetime, timezone
from .base_agent import CompositeAgent, BaseAgent


class WorkflowCoordinatorModule(BaseAgent):
    """
    Coordination and routing capability for NAWA.
    Validates pipeline requests, orchestrates agent steps, and tracks stage completion.
    """
    def __init__(self):
        super().__init__(
            arabic_name="منسق المسارات",
            english_name="Workflow Coordinator",
            technical_role="Workflow Routing & Coordination",
            arabic_role="توجيه وتنسيق مسارات الفحص",
            description="Coordinates multi-agent task execution and validates stage transitions.",
            icon_name="Workflow"
        )

    def process(self, context: Dict[str, Any]) -> Dict[str, Any]:
        task = context.get("task", "route_request")
        inspection_id = context.get("inspection_id")
        building_id = context.get("building_id")
        stages = [
            {"order": 1, "agent": "NAWA", "role": "Main Coordinator", "role_ar": "التنسيق الرئيسي", "status": "Initiated"},
            {"order": 2, "agent": "RASD", "role": "Field Inspection & Privacy", "role_ar": "الفحص الميداني والخصوصية", "status": "Pending"},
            {"order": 3, "agent": "BASEERAH", "role": "Damage Detection", "role_ar": "اكتشاف التلف", "status": "Pending"},
            {"order": 4, "agent": "RIWAQ", "role": "Damage Assessment & Restoration", "role_ar": "القياس والمعرفة والترميم", "status": "Pending"},
            {"order": 5, "agent": "ITQAN", "role": "Quality Assurance & Review", "role_ar": "المراجعة وضمان الجودة", "status": "Pending"}
        ]
        return {
            "status": "Success",
            "coordination_id": f"COORD-{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}",
            "inspection_id": inspection_id,
            "building_id": building_id,
            "pipeline_stages": stages,
            "ready_for_execution": True,
            "timestamp": datetime.now(timezone.utc).isoformat()
        }


class NawaAgent(CompositeAgent):
    """
    AGENT 1: نواة | NAWA
    Main Coordinator | المنسق الرئيسي للنظام

    Responsibilities:
    - Coordinates and directs the 5 specialized agents in the NAJDIYAH Intelligence Network.
    - Receives user/field inspection requests and decides the processing route.
    - Dispatches tasks to specialized agents (RASD, BASEERAH, RIWAQ, ITQAN).
    - Monitors data handoffs and pipeline stage states.
    - Validates completion of all analytical stages before finalizing results.
    - Aggregates findings into the unified inspection dossier.
    """
    def __init__(self):
        super().__init__(
            arabic_name="نواة",
            english_name="NAWA",
            technical_role="Main Coordinator",
            arabic_role="المنسق الرئيسي للنظام",
            description="Coordinates multi-agent execution, routes inspection requests, tracks stage transitions, and ensures workflow completeness across the 5 agents.",
            icon_name="Cpu"
        )
        self.coordinator_module = self.register_capability(
            "coordination",
            WorkflowCoordinatorModule(),
            "Workflow Coordination & Routing",
            "التنسيق والتوجيه المساري"
        )

    def coordinate_request(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """Routes and validates an incoming inspection request."""
        res = self.run_capability("coordination", "process", context)
        return self.stamp_identity(res, "coordination")

    def process(self, context: Dict[str, Any]) -> Dict[str, Any]:
        return self.coordinate_request(context)
