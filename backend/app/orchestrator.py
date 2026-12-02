import os
import json
from datetime import datetime, timezone
from typing import Dict, Any, Optional, List
from sqlalchemy.orm import Session

from .database import (
    Inspection, Building, Facade, DamageDetection, 
    ConservationRecommendation, TemporalComparison, AuditLog
)
from .agents.rasd import RasdAgent
from .agents.damage_detection import BaseerahAgent
from .agents.riwaq import RiwaqAgent
from .agents.itqan import ItqanAgent

NETWORK_NAME = "NAJDIYAH Intelligence Network | منظومة نَجْدِيّة الذكية"
ORCHESTRATOR_NAME = "نَواة | NAWA"
ORCHESTRATOR_ROLE = "Main Coordinator | المنسق الرئيسي"

STAGE_STATUSES = ("pending", "running", "completed", "needs_review", "stopped")


class MasterOrchestrator:
    """
    AGENT 1: نَواة | NAWA
    Main Coordinator | المنسق الرئيسي للنظام

    Receives each inspection request, routes it through the four specialist agents in a
    fixed order, tracks the state of every stage, passes each agent's output to the next one
    and assembles the unified result. NAWA does not do the specialists' work itself.

      Stage 1  نَواة | NAWA        receive the request, open the pipeline
      Stage 2  رَصْد | RASD        privacy (face blurring) + image quality / completeness gate
      Stage 3  بَصيرة | BASEERAH   damage detection on the anonymised photo
      Stage 4  رِواق | RIWAQ       measurement + severity, conservation guidance, temporal change
      Stage 5  إتْقان | ITQAN      quality assurance, routing to specialist review
    The final results are shown only after stage 5 has run.
    """
    def __init__(self):
        self.arabic_name = "نَواة"
        self.english_name = "NAWA"
        self.full_identity = ORCHESTRATOR_NAME
        self.technical_role = "Main Coordinator"
        self.arabic_role = "المنسق الرئيسي للنظام"
        self.description = (
            "Receives inspection requests, routes them to the specialist agents in order, tracks every "
            "stage, passes results between agents and assembles the unified report."
        )
        self.icon_name = "Cpu"
        self.network_name = NETWORK_NAME

        # The four specialist agents NAWA coordinates (agent ids 2..5)
        self.rasd = RasdAgent()            # 2. رَصْد | RASD
        self.baseerah = BaseerahAgent()    # 3. بَصيرة | BASEERAH
        self.riwaq = RiwaqAgent()          # 4. رِواق | RIWAQ
        self.itqan = ItqanAgent()          # 5. إتْقان | ITQAN
        self.agents = [self.rasd, self.baseerah, self.riwaq, self.itqan]

        self.status = "Operational"
        self.last_pipeline_run: Optional[str] = None
        self.total_pipelines_executed: int = 0
        self.last_stages: List[Dict[str, Any]] = []

    # ------------------------------------------------------------------ identity
    def agent_id(self, agent_obj: Any) -> int:
        return 1 if agent_obj is self else self.agents.index(agent_obj) + 2

    def get_info(self) -> Dict[str, Any]:
        return {
            "id": 1,
            "full_identity": self.full_identity,
            "arabic_name": self.arabic_name,
            "english_name": self.english_name,
            "technical_role": self.technical_role,
            "arabic_role": self.arabic_role,
            "description": self.description,
            "icon_name": self.icon_name,
            "execution_status": self.status,
            "execution_count": self.total_pipelines_executed,
            "last_execution_time": self.last_pipeline_run,
            "last_error": None,
            "is_orchestrator": True,
            "capabilities": [
                {"key": "routing", "name_en": "Request Routing", "name_ar": "استقبال الطلب وتوجيهه"},
                {"key": "stages", "name_en": "Stage Tracking", "name_ar": "متابعة مراحل التنفيذ"},
                {"key": "assembly", "name_en": "Unified Result", "name_ar": "تجميع النتيجة الموحدة"},
            ],
        }

    def new_stages(self) -> List[Dict[str, Any]]:
        agents = [self] + self.agents
        keys = ["coordination", "field_privacy", "detection", "assessment_knowledge", "quality_review"]
        return [{
            "stage": i + 1,
            "key": keys[i],
            "agent_en": a.english_name,
            "agent_ar": a.arabic_name,
            "agent_full": a.full_identity,
            "status": "pending",
            "started_at": None,
            "finished_at": None,
            "summary": None,
        } for i, a in enumerate(agents)]

    def get_network_topology(self, db: Optional[Session] = None) -> Dict[str, Any]:
        """
        Live status of the five agents (NAWA first) with their capability modules.
        Merged agents list the modules they absorbed under "capabilities".
        """
        agents_list = [self.get_info()] + [agent.get_info() for agent in self.agents]
        for idx, a in enumerate(agents_list, 1):
            a["id"] = idx

        pending_review_count = 0
        if db:
            pending_review_count = db.query(Inspection).filter(Inspection.status == "Specialist Review").count()
            if pending_review_count > 0:
                agents_list[self.agent_id(self.itqan) - 1]["execution_status"] = "Requires specialist review"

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
            "agents": agents_list,
            "pipeline_order": [a["english_name"] for a in agents_list],
            "last_pipeline_stages": self.last_stages,
        }

    def run_pipeline(self, inspection_id: int, db: Session) -> Dict[str, Any]:
        """
        Runs the five-stage workflow (NAWA -> RASD -> BASEERAH -> RIWAQ -> ITQAN) for an inspection.
        Each stage's output is the next stage's input; "stages" in the result shows where it stopped.
        """
        self.status = "Processing"
        self.last_pipeline_run = datetime.now(timezone.utc).isoformat()
        stages = self.new_stages()
        self.last_stages = stages

        def stage(n: int, status: str, summary: Any = None):
            st = stages[n - 1]
            now = datetime.now(timezone.utc).isoformat()
            if status == "running":
                st["started_at"] = now
            else:
                st["finished_at"] = now
            st["status"] = status
            if summary is not None:
                st["summary"] = summary

        pipeline_log = []

        def log_step(step_name: str, agent_obj: Any, status: str, details: Any = None, capability: Optional[str] = None):
            pipeline_log.append({
                "step": step_name,
                "agent_id": self.agent_id(agent_obj),
                "capability": capability,
                "agent_full": agent_obj.full_identity,
                "agent_en": agent_obj.english_name,
                "agent_ar": agent_obj.arabic_name,
                "technical_role": agent_obj.technical_role,
                "status": status,
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "details": details
            })

        # --- STAGE 1: نَواة | NAWA (receive request, open pipeline) ---
        stage(1, "running")
        inspection = db.query(Inspection).filter(Inspection.id == inspection_id).first()
        if not inspection:
            self.status = "Operational"
            stage(1, "stopped", {"error": "inspection not found"})
            raise ValueError(f"Inspection ID {inspection_id} not found.")

        building = db.query(Building).filter(Building.id == inspection.building_id).first()
        log_step("Stage 1: Request received and routed", self, "Completed", {
            "inspection_code": inspection.inspection_code,
            "building_id": inspection.building_id,
            "route": [a.english_name for a in self.agents],
        }, capability="routing")
        stage(1, "completed", {"inspection_code": inspection.inspection_code})

        def stopped_result(reason: str) -> Dict[str, Any]:
            self.status = "Operational"
            return {
                "orchestrator": ORCHESTRATOR_NAME,
                "inspection_id": inspection.id,
                "inspection_code": inspection.inspection_code,
                "status": inspection.status,
                "pipeline_stopped": True,
                "reason": reason,
                "stages": stages,
                "pipeline_log": pipeline_log
            }

        # --- STAGE 2: رَصْد | RASD (privacy first, then quality / completeness gate) ---
        stage(2, "running")
        inspection.status = "Privacy Processing"
        db.commit()
        log_step("Stage 2a: Privacy Protection", self.rasd, "Processing", capability="privacy")

        privacy_res = self.rasd.protect_privacy({"image_path": inspection.original_image_path})
        if privacy_res.get("status") == "Success":
            inspection.privacy_image_path = privacy_res["privacy_image_path"]
            inspection.faces_detected_count = privacy_res["faces_count"]
            log_step("Stage 2a: Privacy Protection", self.rasd, "Completed", {
                "faces_detected": privacy_res["faces_count"],
                "privacy_verified": privacy_res.get("privacy_verified", False)
            }, capability="privacy")
        else:
            inspection.privacy_image_path = inspection.original_image_path
            log_step("Stage 2a: Privacy Protection", self.rasd, "Warning", privacy_res.get("error"), capability="privacy")
        db.commit()

        inspection.status = "Image Quality Review"
        db.commit()
        log_step("Stage 2b: Image Quality Gate", self.rasd, "Processing", capability="quality")

        quality_res = self.rasd.assess_quality({"privacy_image_path": inspection.privacy_image_path})
        q_data = quality_res.get("quality_analysis", {})
        inspection.quality_score = q_data.get("score")
        inspection.quality_classification = q_data.get("classification")
        inspection.quality_details = json.dumps(q_data)
        db.commit()

        if not q_data.get("suitable_for_inference", True):
            inspection.status = "Requires Additional Inspection"
            inspection.specialist_review_notes = (
                f"Automated Quality Gate Rejected by رَصْد | RASD: {q_data.get('recommendation')} "
                f"Defects: {', '.join(q_data.get('detected_problems', []))}"
            )
            db.commit()
            log_step("Stage 2b: Image Quality Gate", self.rasd, "Gated - Stopped", q_data, capability="quality")
            stage(2, "stopped", {"reason": "quality_gate", "score": q_data.get("score")})
            return stopped_result("Insufficient photographic quality for reliable conservation assessment.")

        log_step("Stage 2b: Image Quality Gate", self.rasd, "Passed", {
            "score": inspection.quality_score,
            "classification": inspection.quality_classification
        }, capability="quality")
        stage(2, "completed", {
            "faces_blurred": inspection.faces_detected_count or 0,
            "privacy_verified": privacy_res.get("privacy_verified", False),
            "quality_score": inspection.quality_score,
        })

        # --- STAGE 3: بَصيرة | BASEERAH (building association + damage detection) ---
        stage(3, "running")
        from .agents.building_classifier import get_building_classifier
        classifier = get_building_classifier()
        building_analysis = classifier.match_building_record(
            inspection.privacy_image_path or inspection.original_image_path,
            hint_building_name=building.name_en if building else None
        )
        log_step(
            "Stage 3a: Building Classification & At-Turaif Entity Association",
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
        log_step("Stage 3b: Damage Detection", self.baseerah, "Processing", capability="detection")

        detection_res = self.baseerah.process({"privacy_image_path": inspection.privacy_image_path})
        if detection_res.get("status") != "Success":
            log_step("Stage 3b: Damage Detection", self.baseerah, "Failed", detection_res.get("error"), capability="detection")
            stage(3, "stopped", {"error": detection_res.get("error")})
            inspection.status = "Requires Additional Inspection"
            db.commit()
            return stopped_result(detection_res.get("error") or "Damage detection failed.")
        raw_detections = detection_res.get("detections", [])
        log_step("Stage 3b: Damage Detection", self.baseerah, "Completed", {
            "detections_count": len(raw_detections),
            "supervised_detections_count": detection_res.get("supervised_detections_count"),
            "visual_candidates_count": detection_res.get("visual_candidates_count"),
        }, capability="detection")
        stage(3, "completed", {"detections_count": len(raw_detections)})

        # --- STAGE 4: رِواق | RIWAQ (measurement + severity, guidance, temporal change) ---
        stage(4, "running")
        log_step("Stage 4a: Damage Measurement & Severity", self.riwaq, "Processing", capability="severity")
        analysis_res = self.riwaq.analyze_damage({
            "detections": raw_detections,
            "image_width": detection_res.get("image_width"),
            "image_height": detection_res.get("image_height"),
        })
        analyzed_detections = analysis_res.get("analyzed_detections", [])

        db.query(DamageDetection).filter(DamageDetection.inspection_id == inspection.id).delete()
        for d in analyzed_detections:
            zone_str = d.get("analytical_zone", {}).get("name_ar") if isinstance(d.get("analytical_zone"), dict) else d.get("analytical_zone")
            det_record = DamageDetection(
                inspection_id=inspection.id,
                damage_class=d["damage_class"],
                confidence=d["confidence"],
                bbox=json.dumps(d.get("bbox", [])),
                mask_path=detection_res.get("composite_mask_path"),
                source_agent="BASEERAH",
                affected_area_percentage=d.get("image_area_affected_pct") or d.get("affected_area_percentage", 0.0),
                estimated_crack_length_cm=d.get("estimated_crack_length_cm"),
                preliminary_severity=d["preliminary_severity"],
                is_uncertain=d.get("is_uncertain", False),
                specialist_notes=f"Supervised: {d.get('is_supervised_ai', False)} | Modality: {d.get('detection_modality', 'Unknown')} | Flag: {d.get('review_flag', 'Normal')} | Notes: {d.get('review_notes', '')} | Compound: {d.get('compound_hazard_overlap', False)} | Measurement: {d.get('measurement_basis', 'relative_to_frame')}",
                region_id=d.get("region_id"),
                analytical_zone=zone_str,
                initial_ai_class=d["damage_class"],
                initial_severity=d["preliminary_severity"],
                review_status="pending"
            )
            db.add(det_record)
        db.commit()
        log_step("Stage 4a: Damage Measurement & Severity", self.riwaq, "Completed", analysis_res.get("aggregate_metrics"), capability="severity")

        inspection.status = "Conservation Guidance"
        db.commit()
        log_step("Stage 4b: Conservation Knowledge", self.riwaq, "Processing", capability="knowledge")

        cons_res = self.riwaq.recommend({"analyzed_detections": analyzed_detections})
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
        log_step("Stage 4b: Conservation Knowledge", self.riwaq, "Completed", {
            "recommendations_count": len(recommendations)
        }, capability="knowledge")

        log_step("Stage 4c: Temporal Comparison", self.riwaq, "Processing", capability="temporal")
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
            log_step("Stage 4c: Temporal Comparison", self.riwaq, "Completed", temporal_res, capability="temporal")
        else:
            log_step("Stage 4c: Temporal Comparison", self.riwaq, "Baseline Established", {
                "note": "First recorded inspection for this wall; established as temporal baseline."
            }, capability="temporal")
        stage(4, "completed", {
            "analyzed_regions": len(analyzed_detections),
            "high_critical": analysis_res.get("aggregate_metrics", {}).get("high_critical_priorities", 0),
            "recommendations_count": len(recommendations),
            "scale_available": analysis_res.get("scale", {}).get("available", False),
        })

        # --- STAGE 5: إتْقان | ITQAN (quality assurance, route to specialist review) ---
        stage(5, "running")
        qa = self.itqan.check_results({
            "quality": q_data,
            "privacy": privacy_res,
            "analyzed_detections": analyzed_detections,
            "recommendations": recommendations,
            "scale_available": analysis_res.get("scale", {}).get("available", False),
        })
        log_step("Stage 5a: Result Quality Assurance", self.itqan, "Completed", {
            "qa_status": qa.get("qa_status"),
            "issues_count": qa.get("issues_count"),
            "requires_human_review": qa.get("requires_human_review"),
        }, capability="qa")

        inspection.status = "Specialist Review"
        db.commit()

        audit = AuditLog(
            entity_type="inspection",
            entity_id=inspection.id,
            action="pipeline_executed",
            performed_by=f"{ORCHESTRATOR_NAME} (Main Coordinator)",
            new_state=inspection.status,
            remarks=(
                f"Pipeline coordinated by {ORCHESTRATOR_NAME}: photo anonymised and gated by رَصْد | RASD, "
                f"{len(analyzed_detections)} detections by بَصيرة | BASEERAH measured with {len(recommendations)} "
                f"conservation recommendations by رِواق | RIWAQ, QA status '{qa.get('qa_status')}' "
                f"({qa.get('issues_count')} issues) by إتْقان | ITQAN. Awaiting specialist verification."
            )
        )
        db.add(audit)
        db.commit()

        log_step("Stage 5b: Route to Specialist Review", self.itqan, "Awaiting Specialist Review", capability="review")
        stage(5, "needs_review" if qa.get("requires_human_review") else "completed", {
            "qa_status": qa.get("qa_status"),
            "issues_count": qa.get("issues_count"),
            "result_state": qa.get("result_state"),
        })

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
            "quality_assurance": qa,
            "stages": stages,
            "pipeline_log": pipeline_log
        }

najdiyah_orchestrator = MasterOrchestrator()

