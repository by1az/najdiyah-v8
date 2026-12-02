import os
import cv2
import numpy as np
import pytest
from app.agents.field_intelligence import FieldIntelligenceAgent
from app.agents.privacy_protection import PrivacyProtectionAgent
from app.agents.image_quality import ImageQualityAgent
from app.agents.damage_detection import DamageDetectionAgent
from app.agents.damage_analysis import DamageAnalysisAgent
from app.agents.conservation_knowledge import ConservationKnowledgeAgent
from app.agents.heritage_mapping import HeritageMappingAgent
from app.agents.temporal_monitoring import TemporalMonitoringAgent
from app.agents.expert_review import ExpertReviewAgent
from app.agents.rasd import RasdAgent
from app.agents.riwaq import RiwaqAgent
from app.agents.itqan import ItqanAgent
from app.config import UPLOAD_DIR

@pytest.fixture
def sample_earthen_image(tmp_path):
    """Generates a synthetic earthen wall test image with a crack, damp zone, and simulated face."""
    # Earthen wall background (warm ochre/sand: BGR ~ 140, 180, 210)
    img = np.full((600, 800, 3), (140, 180, 210), dtype=np.uint8)
    # Add texture noise
    noise = np.random.randint(-15, 15, (600, 800, 3), dtype=np.int16)
    img = np.clip(img.astype(np.int16) + noise, 0, 255).astype(np.uint8)

    # 1. Dark fissure / crack across the center
    cv2.line(img, (200, 150), (450, 480), (30, 40, 50), thickness=4)
    cv2.line(img, (320, 310), (480, 360), (35, 45, 55), thickness=3)

    # 2. Moisture zone at lower quadrant (darker, saturated)
    cv2.ellipse(img, (600, 480), (120, 70), 0, 0, 360, (60, 90, 110), -1)

    # 3. Simulated human face zone in corner
    cv2.circle(img, (100, 100), 40, (180, 200, 240), -1)

    img_path = str(tmp_path / "test_wall.jpg")
    cv2.imwrite(img_path, img)
    return img_path

def test_field_intelligence_agent():
    agent = FieldIntelligenceAgent()
    res = agent.process({
        "building_id": 1,
        "building_code": "TURAIF-SALWA-01",
        "notes": "Field test inspection",
        "gps_lat": 24.7342,
        "gps_lng": 46.5746
    })
    assert res["status"] == "Intake Registered"
    assert "INSP-SALWA-01-" in res["inspection_code"]
    assert res["gps_coordinates"]["has_gps"] is True

def test_privacy_protection_agent(sample_earthen_image):
    agent = PrivacyProtectionAgent()
    res = agent.process({"image_path": sample_earthen_image})
    assert res["status"] == "Success"
    assert os.path.exists(res["privacy_image_path"])

def test_image_quality_agent(sample_earthen_image):
    agent = ImageQualityAgent()
    res = agent.process({"privacy_image_path": sample_earthen_image})
    assert res["status"] == "Success"
    analysis = res["quality_analysis"]
    assert "score" in analysis
    assert analysis["classification"] in ["Excellent", "Acceptable", "Poor", "Unusable"]
    assert "metrics" in analysis

def test_damage_detection_agent(sample_earthen_image):
    agent = DamageDetectionAgent()
    res = agent.process({"privacy_image_path": sample_earthen_image})
    assert res["status"] == "Success"
    assert "detections" in res
    assert os.path.exists(res["composite_mask_path"])

def test_damage_analysis_agent():
    agent = DamageAnalysisAgent()
    sample_dets = [
        {"damage_class": "Cracks", "confidence": 0.88, "affected_area_percentage": 1.5, "bbox": [100, 100, 150, 300]},
        {"damage_class": "Visible Moisture Indicator", "confidence": 0.85, "affected_area_percentage": 6.2, "bbox": [500, 400, 200, 150]}
    ]
    res = agent.process({"detections": sample_dets})
    assert res["status"] == "Success"
    analyzed = res["analyzed_detections"]
    assert len(analyzed) == 2
    assert any(d["compound_hazard_overlap"] for d in analyzed)
    assert any(d["preliminary_severity"] in ["High", "Critical / Urgent Review Required"] for d in analyzed)

def test_conservation_knowledge_agent():
    agent = ConservationKnowledgeAgent()
    sample_analyzed = [
        {"damage_class": "Cracks"},
        {"damage_class": "Visible Moisture Indicator"}
    ]
    res = agent.process({"analyzed_detections": sample_analyzed})
    assert res["status"] == "Success"
    recs = res["recommendations"]
    assert len(recs) == 2
    # Verify UNESCO / Saudi Heritage compliance and precautions
    for r in recs:
        assert "reference_source" in r
        assert "materials_required" in r
        assert "precautions" in r
        prec_lower = r["precautions"].lower()
        assert "never" in prec_lower or "do not" in prec_lower or "cement" in prec_lower

def test_heritage_mapping_agent():
    agent = HeritageMappingAgent()
    buildings = [{"id": 1, "code": "TURAIF-SALWA-01", "name_en": "Salwa Palace", "name_ar": "قصر سلوى", "lat": 24.7342, "lng": 46.5746}]
    inspections = [{
        "id": 10,
        "inspection_code": "INSP-001",
        "building_name": "Salwa Palace",
        "gps_lat": 24.7342,
        "gps_lng": 46.5746,
        "detections": [{"id": 1, "damage_class": "Cracks", "preliminary_severity": "Moderate"}]
    }]
    res = agent.process({"buildings": buildings, "inspections": inspections})
    assert res["status"] == "Success"
    geojson = res["geojson"]
    assert geojson["type"] == "FeatureCollection"
    assert len(geojson["features"]) == 2 # 1 building + 1 damage point

def test_temporal_monitoring_agent(sample_earthen_image):
    agent = TemporalMonitoringAgent()
    # Baseline vs self
    baseline = {"id": 1, "privacy_image_path": sample_earthen_image, "created_at": "2026-01-01", "detections": [{"affected_area_percentage": 2.0}]}
    current = {"id": 2, "privacy_image_path": sample_earthen_image, "created_at": "2026-06-01", "detections": [{"affected_area_percentage": 2.8}]}
    res = agent.process({"baseline_inspection": baseline, "current_inspection": current})
    assert res["status"] == "Success"
    assert "comparison" in res
    assert res["comparison"]["is_comparable"] is True

def test_expert_review_agent():
    agent = ExpertReviewAgent()
    res = agent.process({
        "inspection_id": 101,
        "reviewer_name": "Dr. Sarah Al-Otaibi",
        "action": "approve",
        "notes": "Verified against UNESCO At-Turaif conservation dossier."
    })
    review = res["review_result"]
    assert review["new_inspection_status"] == "Approved"
    assert review["reviewer"] == "Dr. Sarah Al-Otaibi"
    assert review["audit_entry"]["action"] == "specialist_approve"


# --- Six-agent network: merged agents wrap the modules above without changing their output ---

def test_rasd_agent_intake_quality_and_privacy(sample_earthen_image):
    agent = RasdAgent()
    intake = agent.process({"building_id": 1, "building_code": "TURAIF-SALWA-01", "gps_lat": 24.7342, "gps_lng": 46.5746})
    assert intake["status"] == "Intake Registered"
    assert intake["agent_en"] == "RASD" and intake["capability"] == "intake"
    assert "INSP-SALWA-01-" in intake["inspection_code"]
    # no photo in this context -> completeness check reports it
    assert intake["data_completeness"]["complete"] is False
    assert "image" in intake["data_completeness"]["missing_fields"]

    quality = agent.process({"privacy_image_path": sample_earthen_image})
    assert quality["status"] == "Success" and quality["capability"] == "quality"
    assert quality["agent_en"] == "RASD"
    assert quality["quality_analysis"] == ImageQualityAgent().analyze_quality(sample_earthen_image)

    # Former SITR call shape now runs RASD's privacy capability
    privacy = agent.process({"image_path": sample_earthen_image})
    assert privacy["agent_en"] == "RASD" and privacy["capability"] == "privacy"
    assert privacy["status"] == "Success"
    assert os.path.exists(privacy["privacy_image_path"])
    assert os.path.exists(sample_earthen_image)  # original kept
    assert agent.execution_count == 3
    info = agent.get_info()
    assert {c["key"] for c in info["capabilities"]} == {"intake", "quality", "privacy"}


def test_rasd_quality_gate_rejects_unusable_photo(tmp_path):
    dark = np.full((300, 400, 3), 5, dtype=np.uint8)
    path = str(tmp_path / "dark.jpg")
    cv2.imwrite(path, dark)
    res = RasdAgent().assess_quality({"privacy_image_path": path})
    assert res["quality_analysis"]["suitable_for_inference"] is False


def test_riwaq_agent_severity_temporal_knowledge_and_mapping(sample_earthen_image):
    agent = RiwaqAgent()
    dets = [
        {"damage_class": "Cracks", "confidence": 0.88, "affected_area_percentage": 1.5, "bbox": [100, 100, 150, 300]},
        {"damage_class": "Visible Moisture Indicator", "confidence": 0.85, "affected_area_percentage": 6.2, "bbox": [500, 400, 200, 150]}
    ]
    # former MIZAN: severity
    severity = agent.process({"detections": dets})
    assert severity["agent_en"] == "RIWAQ" and severity["capability"] == "severity"
    assert severity["analyzed_detections"] == DamageAnalysisAgent().process({"detections": dets})["analyzed_detections"]

    # former MIZAN: temporal
    baseline = {"id": 1, "privacy_image_path": sample_earthen_image, "created_at": "2026-01-01", "detections": [{"affected_area_percentage": 2.0}]}
    current = {"id": 2, "privacy_image_path": sample_earthen_image, "created_at": "2026-06-01", "detections": [{"affected_area_percentage": 2.8}]}
    temporal = agent.process({"baseline_inspection": baseline, "current_inspection": current})
    assert temporal["capability"] == "temporal"
    assert temporal["comparison"]["is_comparable"] is True

    # former RIWAQ: knowledge, now linked to the severity of each class
    knowledge = agent.process({"analyzed_detections": severity["analyzed_detections"]})
    assert knowledge["capability"] == "knowledge"
    classes = {r["detected_damage_class"] for r in knowledge["recommendations"]}
    assert classes == {"Cracks", "Visible Moisture Indicator"}
    for r in knowledge["recommendations"]:
        assert r["linked_severities"], r["damage_class"]

    # mapping (moved from ITQAN)
    buildings = [{"id": 1, "code": "TURAIF-SALWA-01", "name_en": "Salwa Palace", "name_ar": "قصر سلوى", "lat": 24.7342, "lng": 46.5746}]
    inspections = [{"id": 10, "gps_lat": 24.7342, "gps_lng": 46.5746, "detections": [{"id": 1, "damage_class": "Cracks"}]}]
    mapped = agent.process({"buildings": buildings, "inspections": inspections})
    assert mapped["agent_en"] == "RIWAQ" and mapped["capability"] == "mapping"
    assert mapped["geojson"] == HeritageMappingAgent().generate_geojson(buildings, inspections)
    schematic = agent.generate_facade_schematic("TURAIF-SALWA-01", "North Wall", [{"damage_class": "Cracks", "bbox": [10, 10, 50, 50]}])
    assert len(schematic["projected_defects"]) == 1

    assert {c["key"] for c in agent.get_info()["capabilities"]} == {"severity", "temporal", "knowledge", "mapping"}


def test_riwaq_reports_cm_only_with_scale_reference():
    agent = RiwaqAgent()
    crack = [{"damage_class": "Cracks", "confidence": 0.9, "affected_area_percentage": 1.0, "bbox": [0, 0, 300, 400]}]
    no_scale = agent.analyze_damage({"detections": crack, "image_width": 1000, "image_height": 1000})
    d = no_scale["analyzed_detections"][0]
    assert d["estimated_crack_length_cm"] is None
    assert d["crack_length_px"] == 500.0
    assert d["crack_extent_pct"] == round(500 / (2 ** 0.5 * 1000) * 100, 1)
    assert d["measurement_basis"] == "relative_to_frame"
    assert no_scale["scale"]["available"] is False

    # 1000 px across a 2 m wall -> 5 px/cm -> 500 px = 100 cm
    scaled = agent.analyze_damage({"detections": crack, "image_width": 1000, "image_height": 1000, "visible_width_m": 2.0})
    d = scaled["analyzed_detections"][0]
    assert d["estimated_crack_length_cm"] == 100.0
    assert d["measurement_basis"] == "scale_reference"
    assert scaled["scale"]["available"] is True


def test_itqan_agent_qa_review_and_report(tmp_path):
    agent = ItqanAgent()
    review = agent.process_review_action(inspection_id=7, reviewer_name="Reviewer", action="request_inspection", notes="Retake")
    assert review["new_inspection_status"] == "Requires Additional Inspection"

    # QA: clean result still needs a human, never auto-approved
    good = agent.check_results({
        "quality": {"suitable_for_inference": True},
        "privacy": {"privacy_verified": True},
        "analyzed_detections": [{"region_id": "D-01", "damage_class": "Cracks", "confidence": 0.9, "bbox": [1, 2, 3, 4],
                                 "preliminary_severity": "Moderate", "is_supervised_ai": True}],
        "recommendations": [{"damage_class": "Cracks", "recommended_approach": "Lime-earth mortar injection", "materials_required": []}],
    })
    assert good["agent_en"] == "ITQAN" and good["capability"] == "qa"
    assert good["qa_status"] == "passed"
    assert good["requires_human_review"] is True
    assert good["result_state"] == "automated"

    # QA: conflicts and gaps are reported
    bad = agent.check_results({
        "quality": {"suitable_for_inference": True},
        "privacy": {"privacy_verified": False},
        "analyzed_detections": [
            {"region_id": "D-01", "damage_class": "Cracks", "confidence": 0.3, "bbox": [1, 2, 3, 4],
             "preliminary_severity": "High", "estimated_crack_length_cm": 40.0},
            {"region_id": "D-02", "damage_class": "Erosion", "confidence": 0.8, "bbox": [], "preliminary_severity": "Low",
             "is_supervised_ai": False, "detection_modality": "OpenCV Heuristic"},
        ],
        "recommendations": [{"damage_class": "Cracks", "recommended_approach": "Fill with Portland cement", "materials_required": []}],
    })
    codes = {i["code"] for i in bad["issues"]}
    assert {"privacy_unverified", "low_confidence", "severity_confidence_conflict", "unscaled_measurement",
            "detection_incomplete", "heuristic_candidate", "recommendation_missing", "forbidden_material"} <= codes
    assert bad["qa_status"] == "incomplete"

    pdf = agent.generate_report({"inspection_code": "UNIT-ITQAN", "detections": [], "recommendations": []},
                                output_filename=str(tmp_path / "itqan_report.pdf"))
    assert os.path.exists(pdf)
    assert {c["key"] for c in agent.get_info()["capabilities"]} == {"qa", "review", "report"}


def test_agents_api_returns_five_agents():
    from fastapi.testclient import TestClient
    from app.main import app
    client = TestClient(app)  # no startup event: read-only against the configured DB
    res = client.get("/api/agents/")
    assert res.status_code == 200
    body = res.json()
    assert body["agents_count"] == 5
    assert [a["english_name"] for a in body["agents"]] == ["NAWA", "RASD", "BASEERAH", "RIWAQ", "ITQAN"]
    assert body["orchestrator"]["english_name"] == "NAWA"
    names = {a["english_name"] for a in body["agents"]}
    assert not names & {"SITR", "MIZAN"}
    # legacy fields the frontend reads are still present
    for key in ("id", "full_identity", "arabic_name", "technical_role", "arabic_role", "description", "icon_name", "execution_status", "execution_count"):
        for a in body["agents"]:
            assert key in a, (a["english_name"], key)
    assert client.get("/api/agents/5").json()["english_name"] == "ITQAN"
    assert client.get("/api/agents/1").json()["english_name"] == "NAWA"
    assert "error" in client.get("/api/agents/6").json()
