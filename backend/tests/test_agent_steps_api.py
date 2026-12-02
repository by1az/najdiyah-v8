"""
Tests for the per-agent step endpoints (POST /api/agents/{agent}/run) used by the n8n workflow.
They chain the five-agent workflow as NAWA routes it: RASD -> BASEERAH -> RIWAQ -> ITQAN.
The hidden legacy routes /sitr/run and /mizan/run must keep working and answer as RASD / RIWAQ.
"""
import os
from pathlib import Path

import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.database import init_db, SessionLocal
from app.sample_data.seed_turaif import seed_database

client = TestClient(app)
REPO_ROOT = Path(__file__).resolve().parents[2]
REAL_WALL = REPO_ROOT / "data" / "heritage_dataset" / "raw_images" / "turaif_palace_perimeter_wall_07.jpg"


@pytest.fixture(scope="module", autouse=True)
def seeded_db():
    init_db()
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()


def _wall_jpeg() -> bytes:
    if REAL_WALL.exists():
        return REAL_WALL.read_bytes()
    img = np.full((600, 800, 3), (140, 180, 210), dtype=np.uint8)
    noise = np.random.randint(-25, 25, (600, 800, 3), dtype=np.int16)
    img = np.clip(img.astype(np.int16) + noise, 0, 255).astype(np.uint8)
    cv2.line(img, (200, 150), (450, 480), (30, 40, 50), thickness=4)
    return cv2.imencode(".jpg", img)[1].tobytes()


def _dark_jpeg() -> bytes:
    return cv2.imencode(".jpg", np.full((600, 800, 3), 3, dtype=np.uint8))[1].tobytes()


def test_rasd_rejects_dark_photo_and_asks_for_retake():
    res = client.post("/api/agents/rasd/run", files={"file": ("dark.jpg", _dark_jpeg(), "image/jpeg")})
    assert res.status_code == 200
    body = res.json()
    assert body["agent_en"] == "RASD" and body["number"] == 2
    assert body["quality_gate_passed"] is False
    assert body["retake_required"] is True
    assert body["retake_message_ar"]


def test_rasd_rejects_non_image_extension():
    res = client.post("/api/agents/rasd/run", files={"file": ("notes.txt", b"hello", "text/plain")})
    assert res.status_code == 400


def test_image_ref_cannot_escape_storage():
    for ref in ("../najdiyah.db", "..\\x.jpg", "a/b.jpg"):
        assert client.post("/api/agents/sitr/run", json={"image_ref": ref}).status_code == 400
    assert client.post("/api/agents/sitr/run", json={"image_ref": "missing_file.jpg"}).status_code == 404


def test_nawa_route_lists_five_stages():
    body = client.get("/api/agents/nawa/route").json()
    assert body["agent_en"] == "NAWA" and body["number"] == 1
    assert body["pipeline_order"] == ["NAWA", "RASD", "BASEERAH", "RIWAQ", "ITQAN"]
    assert [s["agent"] for s in body["steps"]] == ["RASD", "BASEERAH", "RIWAQ", "ITQAN"]


def test_full_agent_chain_matches_workflow():
    # 2. RASD: intake + privacy + quality gate in one step
    rasd = client.post("/api/agents/rasd/run", data={"building_id": "1"},
                       files={"file": ("wall.jpg", _wall_jpeg(), "image/jpeg")}).json()
    assert rasd["agent_en"] == "RASD" and rasd["number"] == 2
    assert rasd["inspection_code"].startswith("INSP-")
    assert "/" not in rasd["image_ref"] and "image_path" not in rasd["intake"]
    assert rasd["quality_gate_passed"] is True, rasd["quality_analysis"]
    assert rasd["privacy"]["status"] == "Success"
    assert rasd["privacy_image_ref"].startswith("privacy_")
    assert "privacy_image_path" not in rasd["privacy"]
    assert rasd["data_completeness"]["complete"] is True

    # 3. BASEERAH works on the anonymised copy
    bas = client.post("/api/agents/baseerah/run", json={"image_ref": rasd["privacy_image_ref"]}).json()
    assert bas["agent_en"] == "BASEERAH" and bas["number"] == 3 and bas["status"] == "Success"
    assert isinstance(bas["detections"], list)
    assert bas["total_detections_found"] == len(bas["detections"])
    assert bas["image_width"] and bas["image_height"]

    # 4. RIWAQ: measurement + severity + temporal + map + guidance
    riw = client.post("/api/agents/riwaq/run", json={
        "detections": bas["detections"], "image_width": bas["image_width"], "image_height": bas["image_height"],
        "building_id": 1, "image_ref": rasd["privacy_image_ref"], "inspection_code": rasd["inspection_code"]}).json()
    assert riw["agent_en"] == "RIWAQ" and riw["number"] == 4
    assert len(riw["analyzed_detections"]) == len(bas["detections"])
    assert isinstance(riw["is_critical"], bool)
    assert riw["is_critical"] == (riw["critical_count"] > 0)
    assert "status" in riw["temporal_monitoring"]
    assert riw["geojson"]["type"] == "FeatureCollection"
    assert riw["geojson_features_count"] == 1 + len(riw["analyzed_detections"])
    assert riw["total_recommendations"] >= 1
    assert riw["cited_sources"]
    assert riw["scale"]["available"] is False
    assert all(d.get("estimated_crack_length_cm") is None for d in riw["analyzed_detections"])

    # 5. ITQAN: QA + route to specialist, then specialist decision + report
    common = {
        "inspection_code": rasd["inspection_code"], "building_id": 1,
        "analyzed_detections": riw["analyzed_detections"], "recommendations": riw["recommendations"],
    }
    itq = client.post("/api/agents/itqan/run", json={
        **common, "quality_analysis": rasd["quality_analysis"], "privacy": rasd["privacy"]}).json()
    assert itq["agent_en"] == "ITQAN" and itq["number"] == 5
    assert itq["status"] == "Awaiting Specialist Review"
    qa = itq["quality_assurance"]
    assert qa["qa_status"] in {"passed", "needs_review", "incomplete"}
    assert qa["result_state"] == "automated"
    assert not any(i["code"] == "forbidden_material" for i in qa["issues"])

    rev = client.post("/api/agents/itqan/review", json={
        **common, "action": "approve", "reviewer_name": "Test Specialist",
        "image_ref": rasd["privacy_image_ref"], "mask_image_ref": bas["mask_image_ref"],
        "quality_score": rasd["quality_analysis"].get("score"), "faces_count": rasd["faces_count"],
    }).json()
    assert rev["status"] == "Approved" and rev["decision"] == "approve"
    assert rev["report_url"].endswith(".pdf")
    assert client.get(rev["report_url"]).status_code == 200


def test_legacy_routes_answer_as_merged_agents():
    rasd = client.post("/api/agents/rasd/run", data={"building_id": "1"},
                       files={"file": ("wall.jpg", _wall_jpeg(), "image/jpeg")}).json()
    sitr = client.post("/api/agents/sitr/run", json={"image_ref": rasd["image_ref"]}).json()
    assert sitr["agent_en"] == "RASD" and sitr["capability"] == "privacy" and sitr["deprecated_route"] is True
    assert sitr["privacy_image_ref"].startswith("privacy_")
    miz = client.post("/api/agents/mizan/run", json={"detections": [], "building_id": None}).json()
    assert miz["agent_en"] == "RIWAQ" and miz["deprecated_route"] is True


def test_itqan_review_rejects_unknown_action():
    res = client.post("/api/agents/itqan/review", json={"action": "delete_everything"})
    assert res.status_code == 400


def test_riwaq_flags_critical_severity():
    # RIWAQ escalates loss of earthen material above 3% of the frame to critical
    dets = [{"damage_class": "Loss of Earthen Material", "confidence": 0.9, "bbox": [100, 500, 300, 200],
             "contour_area": 40000.0, "affected_area_percentage": 6.0, "image_area_affected_pct": 6.0}]
    riw = client.post("/api/agents/riwaq/run", json={"detections": dets, "building_id": None}).json()
    assert riw["status"] == "Success"
    assert riw["is_critical"] is True
    assert riw["max_severity"] == "Critical / Urgent Review Required"
    assert riw["critical_count"] == 1

    calm = client.post("/api/agents/riwaq/run", json={"detections": [], "building_id": None}).json()
    assert calm["is_critical"] is False and calm["max_severity"] == "None"
