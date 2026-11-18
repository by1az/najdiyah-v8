import os
import json
from datetime import datetime, timezone
from typing import Dict, Any, Optional, List
from sqlalchemy.orm import Session

from .database import (
    Inspection, Building, Facade, DamageDetection, 
    ConservationRecommendation, TemporalComparison, AuditLog
)
from .agents.field_intelligence import FieldIntelligenceAgent
from .agents.privacy_protection import PrivacyProtectionAgent
from .agents.image_quality import ImageQualityAgent
from .agents.damage_detection import DamageDetectionAgent
from .agents.damage_analysis import DamageAnalysisAgent
from .agents.conservation_knowledge import ConservationKnowledgeAgent
from .agents.heritage_mapping import HeritageMappingAgent
from .agents.temporal_monitoring import TemporalMonitoringAgent
from .agents.expert_review import ExpertReviewAgent

NETWORK_NAME = "NAJDIYAH Intelligence Network | منظومة نَجْدِيّة الذكية"
ORCHESTRATOR_NAME = "نَواة | NAJDIYAH CORE"
ORCHESTRATOR_ROLE = "Master Orchestrator | المنسق الرئيسي للوكلاء"

class MasterOrchestrator:
    """
    نَواة | NAJDIYAH CORE
    Master Orchestrator | المنسق الرئيسي للوكلاء
    Central coordination layer of the NAJDIYAH Intelligence Network (منظومة نَجْدِيّة الذكية).
    Directs the nine specialized agents in a strict, verified heritage preservation workflow.
    """
    def __init__(self):
        self.arabic_name = "نَواة"
        self.english_name = "NAJDIYAH CORE"
        self.full_identity = ORCHESTRATOR_NAME
        self.technical_role = "Master Orchestrator"
        self.arabic_role = "المنسق الرئيسي للوكلاء"
        self.network_name = NETWORK_NAME

        # Instantiate all nine specialized AI agents
        self.rasd = FieldIntelligenceAgent()          # 1. رَصْد | RASD
        self.sitr = PrivacyProtectionAgent()          # 2. سِتْر | SITR
        self.miyar = ImageQualityAgent()              # 3. مِعْيار | MI’YAR
        self.baseerah = DamageDetectionAgent()        # 4. بَصيرة | BASEERAH
        self.mizan = DamageAnalysisAgent()            # 5. مِيزان | MIZAN
        self.riwaq = ConservationKnowledgeAgent()     # 6. رِواق | RIWAQ
        self.daleel = HeritageMappingAgent()          # 7. دَليل | DALEEL
        self.wasl = TemporalMonitoringAgent()         # 8. وَصْل | WASL
        self.itqan = ExpertReviewAgent()              # 9. إتْقان | ITQAN

        # Aliases for backwards compatibility with tests and callers
        self.field_agent = self.rasd
        self.privacy_agent = self.sitr
        self.quality_agent = self.miyar
        self.detection_agent = self.baseerah
        self.analysis_agent = self.mizan
        self.conservation_agent = self.riwaq
        self.mapping_agent = self.daleel
        self.temporal_agent = self.wasl
        self.review_agent = self.itqan

        self.status = "Operational"
        self.last_pipeline_run: Optional[str] = None
        self.total_pipelines_executed: int = 0

    def get_network_topology(self, db: Optional[Session] = None) -> Dict[str, Any]:
        """
        Returns the live topological execution status of NAJDIYAH CORE and the 9 specialized agents.
        Calculates real state based on backend activity and database records.
        """
        agents_list = [
            self.rasd.get_info(),
            self.sitr.get_info(),
            self.miyar.get_info(),
            self.baseerah.get_info(),
            self.mizan.get_info(),
            self.riwaq.get_info(),
            self.daleel.get_info(),
            self.wasl.get_info(),
            self.itqan.get_info(),
        ]

        # Add index numbers
        for idx, a in enumerate(agents_list, 1):
            a["id"] = idx

        # Determine if any inspections currently require specialist review
        pending_review_count = 0
        if db:
            pending_review_count = db.query(Inspection).filter(Inspection.status == "Specialist Review").count()
            if pending_review_count > 0:
                agents_list[8]["execution_status"] = "Requires specialist review" # ITQAN

        return {
            "network_name": self.network_name,
            "orchestrator": {
                "full_identity": self.full_identity,
                "arabic_name": self.arabic_name,
                "english_name": self.english_name,
                "technical_role": self.technical_role,
                "arabic_role": self.arabic_role,
                "execution_status": self.status,
                "total_pipelines_executed": self.total_pipelines_executed,
                "last_pipeline_run": self.last_pipeline_run,
                "pending_specialist_reviews": pending_review_count
            },
            "agents_count": len(agents_list),
            "agents": agents_list
        }

    def run_pipeline(self, inspection_id: int, db: Session) -> Dict[str, Any]:
        """
        Executes the end-to-end multi-agent preservation workflow for a given inspection ID.
        """
        self.status = "Processing"
        self.last_pipeline_run = datetime.now(timezone.utc).isoformat()

        inspection = db.query(Inspection).filter(Inspection.id == inspection_id).first()
        if not inspection:
            self.status = "Operational"
            raise ValueError(f"Inspection ID {inspection_id} not found.")

        building = db.query(Building).filter(Building.id == inspection.building_id).first()
        building_code = building.code if building else "SITE-UNKNOWN"

        pipeline_log = []

        def log_step(step_name: str, agent_obj: Any, status: str, details: Any = None):
            pipeline_log.append({
                "step": step_name,
                "agent_full": agent_obj.full_identity,
                "agent_en": agent_obj.english_name,
                "agent_ar": agent_obj.arabic_name,
                "technical_role": agent_obj.technical_role,
                "status": status,
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "details": details
            })

        # --- STEP 1: سِتْر | SITR (Privacy Protection Agent) ---
        inspection.status = "Privacy Processing"
        db.commit()
        log_step("Step 1: Privacy Protection", self.sitr, "Processing")

        privacy_res = self.sitr.process({"image_path": inspection.original_image_path})
        if privacy_res.get("status") == "Success":
            inspection.privacy_image_path = privacy_res["privacy_image_path"]
            inspection.faces_detected_count = privacy_res["faces_count"]
            log_step("Step 1: Privacy Protection", self.sitr, "Completed", {
                "faces_detected": privacy_res["faces_count"]
            })
        else:
            inspection.privacy_image_path = inspection.original_image_path
            log_step("Step 1: Privacy Protection", self.sitr, "Warning", privacy_res.get("error"))

        db.commit()

        # --- STEP 2: مِعْيار | MI’YAR (Image Quality Agent) ---
        inspection.status = "Image Quality Review"
        db.commit()
        log_step("Step 2: Photographic Quality Assessment", self.miyar, "Processing")

        quality_res = self.miyar.process({"privacy_image_path": inspection.privacy_image_path})
        q_data = quality_res.get("quality_analysis", {})
        inspection.quality_score = q_data.get("score")
        inspection.quality_classification = q_data.get("classification")
        inspection.quality_details = json.dumps(q_data)
        db.commit()

        # Quality Gate Check
        if not q_data.get("suitable_for_inference", True):
            inspection.status = "Requires Additional Inspection"
            inspection.specialist_review_notes = (
                f"Automated Quality Gate Rejected by مِعْيار | MI’YAR: {q_data.get('recommendation')} "
                f"Defects: {', '.join(q_data.get('detected_problems', []))}"
            )
            db.commit()
            self.status = "Operational"
            log_step("Step 2: Photographic Quality Assessment", self.miyar, "Gated - Stopped", q_data)
            return {
                "inspection_id": inspection.id,
                "status": inspection.status,
                "pipeline_stopped": True,
                "reason": "Insufficient photographic quality for reliable conservation assessment.",
                "pipeline_log": pipeline_log
            }

        log_step("Step 2: Photographic Quality Assessment", self.miyar, "Passed", {
            "score": inspection.quality_score,
            "classification": inspection.quality_classification
        })

        # --- STEP 3: بَصيرة | BASEERAH (Damage Detection Agent) ---
        inspection.status = "AI Analysis"
        db.commit()
        log_step("Step 3: Multi-Scale Damage Detection", self.baseerah, "Processing")

        detection_res = self.baseerah.process({"privacy_image_path": inspection.privacy_image_path})
        raw_detections = detection_res.get("detections", [])
        log_step("Step 3: Multi-Scale Damage Detection", self.baseerah, "Completed", {
            "detections_count": len(raw_detections)
        })

        # --- STEP 4: مِيزان | MIZAN (Damage Analysis Agent) ---
        log_step("Step 4: Damage Metric & Severity Analysis", self.mizan, "Processing")
        analysis_res = self.mizan.process({"detections": raw_detections})
        analyzed_detections = analysis_res.get("analyzed_detections", [])

        # Persist detections in DB
        db.query(DamageDetection).filter(DamageDetection.inspection_id == inspection.id).delete()
        for d in analyzed_detections:
            zone_str = d.get("analytical_zone", {}).get("name_ar") if isinstance(d.get("analytical_zone"), dict) else d.get("analytical_zone")
            det_record = DamageDetection(
                inspection_id=inspection.id,
                damage_class=d["damage_class"],
                confidence=d["confidence"],
                bbox=json.dumps(d.get("bbox", [])),
                mask_path=detection_res.get("composite_mask_path"),
                affected_area_percentage=d["affected_area_percentage"],
                estimated_crack_length_cm=d.get("estimated_crack_length_cm"),
                preliminary_severity=d["preliminary_severity"],
                is_uncertain=d.get("is_uncertain", False),
                specialist_notes=f"Compound hazard overlap: {d.get('compound_hazard_overlap', False)}",
                region_id=d.get("region_id"),
                analytical_zone=zone_str,
                initial_ai_class=d["damage_class"],
                initial_severity=d["preliminary_severity"],
                review_status="pending"
            )
            db.add(det_record)
        db.commit()
        log_step("Step 4: Damage Metric & Severity Analysis", self.mizan, "Completed", analysis_res.get("aggregate_metrics"))

        # --- STEP 5: رِواق | RIWAQ (Conservation Knowledge Agent) ---
        inspection.status = "Conservation Guidance"
        db.commit()
        log_step("Step 5: Conservation Knowledge Retrieval (RAG)", self.riwaq, "Processing")

        cons_res = self.riwaq.process({"analyzed_detections": analyzed_detections})
        recommendations = cons_res.get("recommendations", [])

        db.query(ConservationRecommendation).filter(ConservationRecommendation.inspection_id == inspection.id).delete()
        for r in recommendations:
            rec_record = ConservationRecommendation(
                inspection_id=inspection.id,
                damage_class=r["damage_class"],
                damage_description=r["damage_description"],
                possible_causes=r["possible_causes"],
                recommended_approach=r["recommended_approach"],
                materials_required=json.dumps(r["materials_required"]),
                tools_required=json.dumps(r["tools_required"]),
                precautions=r["precautions"],
                specialist_intervention_condition=r["specialist_intervention_condition"],
                reference_source=r["reference_source"],
                reference_section=r.get("reference_section"),
                confidence=r.get("confidence", 0.90),
                limitations=r.get("limitations"),
                approved_by_specialist=False
            )
            db.add(rec_record)
        db.commit()
        log_step("Step 5: Conservation Knowledge Retrieval (RAG)", self.riwaq, "Completed", {
            "recommendations_count": len(recommendations)
        })

        # --- STEP 6: وَصْل | WASL (Temporal Monitoring Agent) ---
        log_step("Step 6: Longitudinal Temporal Comparison", self.wasl, "Processing")
        baseline_insp = db.query(Inspection).filter(
            Inspection.building_id == inspection.building_id,
            Inspection.id != inspection.id,
            Inspection.facade_id == inspection.facade_id,
            Inspection.status.in_(["Approved", "Completed", "Specialist Review"])
        ).order_by(Inspection.created_at.desc()).first()

        temporal_res = None
        if baseline_insp:
            baseline_data = {
                "id": baseline_insp.id,
                "privacy_image_path": baseline_insp.privacy_image_path,
                "created_at": baseline_insp.created_at.isoformat(),
                "detections": [{"affected_area_percentage": d.affected_area_percentage} for d in baseline_insp.detections]
            }
            current_data = {
                "id": inspection.id,
                "privacy_image_path": inspection.privacy_image_path,
                "created_at": inspection.created_at.isoformat(),
                "detections": analyzed_detections
            }
            t_eval = self.wasl.process({
                "baseline_inspection": baseline_data,
                "current_inspection": current_data
            })
            temporal_res = t_eval.get("comparison")
            if temporal_res and temporal_res.get("is_comparable"):
                comp_record = TemporalComparison(
                    baseline_inspection_id=baseline_insp.id,
                    current_inspection_id=inspection.id,
                    building_id=inspection.building_id,
                    facade_id=inspection.facade_id,
                    alignment_confidence=temporal_res.get("alignment_confidence", 0.0),
                    area_delta_percentage=temporal_res.get("area_delta_percentage", 0.0),
                    progression_summary=temporal_res.get("progression_summary", "")
                )
                db.add(comp_record)
                db.commit()
            log_step("Step 6: Longitudinal Temporal Comparison", self.wasl, "Completed", temporal_res)
        else:
            log_step("Step 6: Longitudinal Temporal Comparison", self.wasl, "Baseline Established", {
                "note": "First recorded inspection for this wall; established as temporal baseline."
            })

        # --- STEP 7: Route to إتْقان | ITQAN (Expert Review Agent) ---
        inspection.status = "Specialist Review"
        db.commit()

        audit = AuditLog(
            entity_type="inspection",
            entity_id=inspection.id,
            action="pipeline_executed",
            performed_by=f"{ORCHESTRATOR_NAME} (Master Orchestrator)",
            new_state=inspection.status,
            remarks=f"Pipeline coordinated by {ORCHESTRATOR_NAME}: {len(analyzed_detections)} detections by بَصيرة | BASEERAH, {len(recommendations)} conservation citations retrieved by رِواق | RIWAQ. Routed to إتْقان | ITQAN for specialist verification."
        )
        db.add(audit)
        db.commit()

        log_step("Step 7: Route to Specialist Review", self.itqan, "Awaiting Specialist Review")

        self.total_pipelines_executed += 1
        self.status = "Operational"

        return {
            "orchestrator": ORCHESTRATOR_NAME,
            "inspection_id": inspection.id,
            "inspection_code": inspection.inspection_code,
            "status": inspection.status,
            "pipeline_stopped": False,
            "detections_count": len(analyzed_detections),
            "recommendations_count": len(recommendations),
            "temporal_comparison": temporal_res,
            "pipeline_log": pipeline_log
        }

najdiyah_orchestrator = MasterOrchestrator()

