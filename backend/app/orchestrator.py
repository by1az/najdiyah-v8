import os
import json
from datetime import datetime, timezone
from typing import Dict, Any, Optional, List
from sqlalchemy.orm import Session

from .database import (
    Inspection, Building, Facade, DamageDetection, 
    ConservationRecommendation, TemporalComparison, AuditLog
)
from .agents.nawa import NawaAgent
from .agents.rasd import RasdAgent
from .agents.damage_detection import BaseerahAgent
from .agents.riwaq import RiwaqAgent
from .agents.itqan import ItqanAgent

NETWORK_NAME = "NAJDIYAH Intelligence Network | منظومة نَجْدِيّة الذكية"
ORCHESTRATOR_NAME = "نواة | NAWA"
ORCHESTRATOR_ROLE = "Main Coordinator | المنسق الرئيسي للنظام"

class MasterOrchestrator:
    """
    نواة | NAWA
    Main Coordinator | المنسق الرئيسي للنظام
    Central coordination layer of the NAJDIYAH Intelligence Network (منظومة نَجْدِيّة الذكية).
    Directs the 5 specialized agents in a verified heritage preservation workflow:

      1. نواة   | NAWA       Main Coordinator (receives request, routes workflow, tracks progress)
      2. رصد   | RASD       Field Inspection & Privacy Agent (field intake, privacy anonymization, quality gate)
      3. بصيرة  | BASEERAH   AI Damage Detection Agent (multi-scale defect segmentation & building profile)
      4. رواق   | RIWAQ      Damage Assessment & Restoration Knowledge Agent (severity, zoning, temporal, UNESCO RAG)
      5. إتقان  | ITQAN      Quality Assurance & Expert Review Agent (QA audit, specialist studio, mapping, PDF report)

    Pipeline order (run_pipeline):
      Stage 1: NAWA (coordination & validation)
      Stage 2: RASD (privacy anonymization + quality gate)
      Stage 3: BASEERAH (earthen damage detection)
      Stage 4: RIWAQ (metric measurement, severity, temporal & conservation guidance)
      Stage 5: ITQAN (validation, specialist review routing & unified report)
    """
    def __init__(self):
        self.arabic_name = "نواة"
        self.english_name = "NAWA"
        self.full_identity = ORCHESTRATOR_NAME
        self.technical_role = "Main Coordinator"
        self.arabic_role = "المنسق الرئيسي للنظام"
        self.network_name = NETWORK_NAME

        # The 5 specialized AI agents
        self.nawa = NawaAgent()          # 1. نواة | NAWA
        self.rasd = RasdAgent()          # 2. رصد | RASD (absorbed SITR)
        self.baseerah = BaseerahAgent()  # 3. بصيرة | BASEERAH
        self.riwaq = RiwaqAgent()        # 4. رواق | RIWAQ (absorbed MIZAN)
        self.itqan = ItqanAgent()        # 5. إتقان | ITQAN
        self.agents = [self.nawa, self.rasd, self.baseerah, self.riwaq, self.itqan]

        # Backward compatibility aliases
        self.coordinator_agent = self.nawa
        self.field_agent = self.rasd
        self.privacy_agent = self.sitr = self.rasd
        self.quality_agent = self.miyar = self.rasd
        self.detection_agent = self.baseerah
        self.analysis_agent = self.mizan = self.riwaq
        self.conservation_agent = self.riwaq
        self.mapping_agent = self.daleel = self.itqan
        self.temporal_agent = self.wasl = self.riwaq
        self.review_agent = self.itqan

        self.status = "Operational"
        self.last_pipeline_run: Optional[str] = None
        self.total_pipelines_executed: int = 0

    def get_network_topology(self, db: Optional[Session] = None) -> Dict[str, Any]:
        """
        Returns the live topological execution status of NAWA and the 5 specialized agents.
        Calculates real state based on backend activity and database records.
        """
        agents_list = [agent.get_info() for agent in self.agents]

        # Number agents 1..5 in order
        for idx, a in enumerate(agents_list, 1):
            a["id"] = idx

        # Determine pending specialist reviews
        pending_review_count = 0
        if db:
            try:
                pending_review_count = db.query(Inspection).filter(Inspection.status == "Specialist Review").count()
            except Exception:
                pending_review_count = 0
            if pending_review_count > 0:
                agents_list[self.agents.index(self.itqan)]["execution_status"] = "Requires specialist review"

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
        Executes the end-to-end 5-agent heritage preservation workflow for a given inspection ID.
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

        def log_step(step_name: str, agent_obj: Any, status: str, details: Any = None, capability: Optional[str] = None):
            pipeline_log.append({
                "step": step_name,
                "agent_id": self.agents.index(agent_obj) + 1,
                "capability": capability,
                "agent_full": agent_obj.full_identity,
                "agent_en": agent_obj.english_name,
                "agent_ar": agent_obj.arabic_name,
                "technical_role": agent_obj.technical_role,
                "status": status,
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "details": details
            })

        # =====================================================================
        # STAGE 1: نواة | NAWA (Workflow Coordination & Intake Routing)
        # =====================================================================
        inspection.status = "Coordinating"
        db.commit()
        log_step("Stage 1: Workflow Coordination & Intake Routing", self.nawa, "Processing", capability="coordination")
        coord_res = self.nawa.process({
            "inspection_id": inspection.id,
            "building_id": inspection.building_id,
            "task": "route_request"
        })
        log_step("Stage 1: Workflow Coordination & Intake Routing", self.nawa, "Completed", {
            "coordination_id": coord_res.get("coordination_id"),
            "ready_for_execution": coord_res.get("ready_for_execution")
        }, capability="coordination")

        # =====================================================================
        # STAGE 2: رصد | RASD (Field Intake, Privacy Protection & Quality Gate)
        # =====================================================================
        # 2a. Privacy Protection (de-identify faces, preserving masonry)
        inspection.status = "Privacy Processing"
        db.commit()
        log_step("Stage 2a: Privacy Protection & Face Anonymization", self.rasd, "Processing", capability="privacy")

        privacy_res = self.rasd.protect_privacy({"image_path": inspection.original_image_path})
        if privacy_res.get("status") == "Success":
            inspection.privacy_image_path = privacy_res["privacy_image_path"]
            inspection.faces_detected_count = privacy_res.get("faces_count", 0)
            log_step("Stage 2a: Privacy Protection & Face Anonymization", self.rasd, "Completed", {
                "faces_detected": privacy_res.get("faces_count", 0),
                "privacy_verified": privacy_res.get("privacy_verified", True)
            }, capability="privacy")
        else:
            inspection.privacy_image_path = inspection.original_image_path
            log_step("Stage 2a: Privacy Protection & Face Anonymization", self.rasd, "Warning", privacy_res.get("error"), capability="privacy")
        db.commit()

        # 2b. Photographic Quality Gate
        inspection.status = "Image Quality Review"
        db.commit()
        log_step("Stage 2b: Photographic Quality Gate", self.rasd, "Processing", capability="quality")

        quality_res = self.rasd.assess_quality({"privacy_image_path": inspection.privacy_image_path})
        q_data = quality_res.get("quality_analysis", {})
        inspection.quality_score = q_data.get("score")
        inspection.quality_classification = q_data.get("classification")
        inspection.quality_details = json.dumps(q_data)
        db.commit()

        # Quality Gate Check
        if not q_data.get("suitable_for_inference", True):
            inspection.status = "Requires Additional Inspection"
            inspection.specialist_review_notes = (
                f"Automated Quality Gate Rejected by رصد | RASD: {q_data.get('recommendation')} "
                f"Defects: {', '.join(q_data.get('detected_problems', []))}"
            )
            db.commit()
            self.status = "Operational"
            log_step("Stage 2b: Photographic Quality Gate", self.rasd, "Gated - Stopped", q_data, capability="quality")
            return {
                "inspection_id": inspection.id,
                "status": inspection.status,
                "pipeline_stopped": True,
                "reason": "Insufficient photographic quality for reliable conservation assessment.",
                "pipeline_log": pipeline_log
            }

        log_step("Stage 2b: Photographic Quality Gate", self.rasd, "Passed", {
            "score": inspection.quality_score,
            "classification": inspection.quality_classification
        }, capability="quality")

        # =====================================================================
        # STAGE 3: بصيرة | BASEERAH (AI Damage Detection & Feature Analysis)
        # =====================================================================
        from .agents.building_classifier import get_building_classifier
        classifier = get_building_classifier()
        building_analysis = classifier.match_building_record(
            inspection.privacy_image_path or inspection.original_image_path,
            hint_building_name=building.name_en if building else None
        )
        log_step(
            "Building Classification & At-Turaif Entity Association",
            self.baseerah,
            "Completed",
            details={
                "matched_asset": building_analysis["matched_building_record"]["name_ar"],
                "asset_id": building_analysis["matched_building_record"]["asset_id"],
                "site_number": building_analysis["matched_building_record"]["site_number"],
                "is_najdi_heritage": building_analysis["is_traditional_najdi_architecture"],
                "vernacular_elements": building_analysis["architectural_profile"]["identified_vernacular_elements"],
                "coordinates_status": building_analysis["geographic_association"]["coordinates_status"]
            },
            capability="building_classification"
        )

        inspection.status = "AI Analysis"
        db.commit()
        log_step("Stage 3: Multi-Scale Damage Detection", self.baseerah, "Processing", capability="detection")

        detection_res = self.baseerah.process({"privacy_image_path": inspection.privacy_image_path})
        raw_detections = detection_res.get("detections", [])
        log_step("Stage 3: Multi-Scale Damage Detection", self.baseerah, "Completed", {
            "detections_count": len(raw_detections),
            "is_sound_wall": detection_res.get("is_sound_wall", False)
        }, capability="detection")

        # =====================================================================
        # STAGE 4: رواق | RIWAQ (Damage Assessment & Restoration Knowledge)
        # =====================================================================
        # 4a. Damage Severity Analysis, Scale & Zoning (absorbed MIZAN)
        log_step("Stage 4a: Damage Metric & Severity Analysis", self.riwaq, "Processing", capability="severity")
        analysis_res = self.riwaq.analyze_damage({"detections": raw_detections})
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
                affected_area_percentage=d.get("image_area_affected_pct") or d.get("affected_area_percentage", 0.0),
                estimated_crack_length_cm=d.get("estimated_crack_length_cm"),
                preliminary_severity=d["preliminary_severity"],
                is_uncertain=d.get("is_uncertain", False),
                specialist_notes=f"Supervised: {d.get('is_supervised_ai', False)} | Modality: {d.get('detection_modality', 'Unknown')} | Flag: {d.get('review_flag', 'Normal')} | Notes: {d.get('review_notes', '')} | Compound: {d.get('compound_hazard_overlap', False)}",
                region_id=d.get("region_id"),
                analytical_zone=zone_str,
                initial_ai_class=d["damage_class"],
                initial_severity=d["preliminary_severity"],
                review_status="pending"
            )
            db.add(det_record)
        db.commit()
        log_step("Stage 4a: Damage Metric & Severity Analysis", self.riwaq, "Completed", analysis_res.get("aggregate_metrics"), capability="severity")

        # 4b. Conservation Knowledge Retrieval (RAG)
        inspection.status = "Conservation Guidance"
        db.commit()
        log_step("Stage 4b: Conservation Knowledge Retrieval (RAG)", self.riwaq, "Processing", capability="knowledge")

        cons_res = self.riwaq.retrieve_protocols({"analyzed_detections": analyzed_detections})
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
        log_step("Stage 4b: Conservation Knowledge Retrieval (RAG)", self.riwaq, "Completed", {
            "recommendations_count": len(recommendations)
        }, capability="knowledge")

        # 4c. Longitudinal Temporal Change Monitoring
        log_step("Stage 4c: Longitudinal Temporal Comparison", self.riwaq, "Processing", capability="temporal")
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
            t_eval = self.riwaq.compare_temporal({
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
            log_step("Stage 4c: Longitudinal Temporal Comparison", self.riwaq, "Completed", temporal_res, capability="temporal")
        else:
            log_step("Stage 4c: Longitudinal Temporal Comparison", self.riwaq, "Baseline Established", {
                "note": "First recorded inspection for this wall; established as temporal baseline."
            }, capability="temporal")

        # =====================================================================
        # STAGE 5: إتقان | ITQAN (Quality Assurance & Specialist Review Routing)
        # =====================================================================
        inspection.status = "Specialist Review"
        db.commit()

        audit = AuditLog(
            entity_type="inspection",
            entity_id=inspection.id,
            action="pipeline_executed",
            performed_by=f"{ORCHESTRATOR_NAME} (Main Coordinator)",
            new_state=inspection.status,
            remarks=f"5-Agent preservation pipeline coordinated by {ORCHESTRATOR_NAME}: photo intake and privacy gated by رصد | RASD, {len(analyzed_detections)} defects detected by بصيرة | BASEERAH, quantified and matched with UNESCO protocols by رواق | RIWAQ. Routed to إتقان | ITQAN for specialist verification."
        )
        db.add(audit)
        db.commit()

        log_step("Stage 5: Quality Assurance & Specialist Review Routing", self.itqan, "Awaiting Specialist Review", {
            "review_status": "Specialist Review",
            "audit_logged": True
        }, capability="review")

        self.total_pipelines_executed += 1
        self.status = "Operational"

        return {
            "orchestrator": ORCHESTRATOR_NAME,
            "inspection_id": inspection.id,
            "inspection_code": inspection.inspection_code,
            "status": inspection.status,
            "pipeline_stopped": False,
            "building_analysis": building_analysis,
            "detections_count": len(analyzed_detections),
            "recommendations_count": len(recommendations),
            "temporal_comparison": temporal_res,
            "pipeline_log": pipeline_log
        }

najdiyah_orchestrator = MasterOrchestrator()
