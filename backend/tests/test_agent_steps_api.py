"""
Tests for the per-agent step endpoints (POST /api/agents/{agent}/run) used by the n8n workflow.
They chain the six agents exactly as the workflow does: RASD -> SITR -> BASEERAH -> MIZAN -> RIWAQ -> ITQAN.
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


def test_full_agent_chain_matches_workflow():
    # 1. RASD
    rasd = client.post("/api/agents/rasd/run", data={"building_id": "1"},
                       files={"file": ("wall.jpg", _wall_jpeg(), "image/jpeg")}).json()
    assert rasd["agent_en"] == "RASD"
    assert rasd["inspection_code"].startswith("INSP-")
    assert "/" not in rasd["image_ref"] and "image_path" not in rasd["intake"]
    assert rasd["quality_gate_passed"] is True, rasd["quality_analysis"]

    # 2. SITR / RASD Privacy
    sitr = client.post("/api/agents/sitr/run", json={"image_ref": rasd["image_ref"]}).json()
    assert sitr["agent_en"] in ["SITR", "RASD"] and sitr["status"] == "Success"
    assert sitr["privacy_image_ref"].startswith("privacy_")
    assert "privacy_image_path" not in sitr

    # 3. BASEERAH
    bas = client.post("/api/agents/baseerah/run", json={"image_ref": sitr["privacy_image_ref"]}).json()
    assert bas["agent_en"] == "BASEERAH" and bas["status"] == "Success"
    assert isinstance(bas["detections"], list)
    assert bas["total_detections_found"] == len(bas["detections"])

    # 4. MIZAN / RIWAQ Severity
    miz = client.post("/api/agents/mizan/run", json={
        "detections": bas["detections"], "building_id": 1, "image_ref": sitr["privacy_image_ref"]}).json()
    assert miz["agent_en"] in ["MIZAN", "RIWAQ"]
    assert len(miz["analyzed_detections"]) == len(bas["detections"])
    assert isinstance(miz["is_critical"], bool)
    assert miz["is_critical"] == (miz["critical_count"] > 0)
    assert "status" in miz["temporal_monitoring"]

    # 5. RIWAQ
    riw = client.post("/api/agents/riwaq/run", json={"analyzed_detections": miz["analyzed_detections"]}).json()
    assert riw["agent_en"] == "RIWAQ"
    assert riw["total_recommendations"] >= 1
    assert riw["cited_sources"]

    # 6. ITQAN: route to specialist, then specialist decision + report
    common = {
        "inspection_code": rasd["inspection_code"], "building_id": 1,
        "analyzed_detections": miz["analyzed_detections"], "recommendations": riw["recommendations"],
    }
    itq = client.post("/api/agents/itqan/run", json=common).json()
    assert itq["agent_en"] == "ITQAN"
    assert itq["status"] == "Awaiting Specialist Review"
    assert itq["geojson"]["type"] == "FeatureCollection"
    assert itq["geojson_features_count"] == 1 + len(miz["analyzed_detections"])

    rev = client.post("/api/agents/itqan/review", json={
        **common, "action": "approve", "reviewer_name": "Test Specialist",
        "image_ref": sitr["privacy_image_ref"], "mask_image_ref": bas["mask_image_ref"],
        "quality_score": rasd["quality_analysis"].get("score"), "faces_count": sitr["faces_count"],
    }).json()
    assert rev["status"] == "Approved" and rev["decision"] == "approve"
    assert rev["report_url"].endswith(".pdf")
    assert client.get(rev["report_url"]).status_code == 200


def test_itqan_review_rejects_unknown_action():
    res = client.post("/api/agents/itqan/review", json={"action": "delete_everything"})
    assert res.status_code == 400


def test_mizan_flags_critical_severity():
    # MIZAN escalates loss of earthen material above 3% of the frame to critical
    dets = [{"damage_class": "Loss of Earthen Material", "confidence": 0.9, "bbox": [100, 500, 300, 200],
             "contour_area": 40000.0, "affected_area_percentage": 6.0, "image_area_affected_pct": 6.0}]
    miz = client.post("/api/agents/mizan/run", json={"detections": dets, "building_id": None}).json()
    assert miz["status"] == "Success"
    assert miz["is_critical"] is True
    assert miz["max_severity"] == "Critical / Urgent Review Required"
    assert miz["critical_count"] == 1

    calm = client.post("/api/agents/mizan/run", json={"detections": [], "building_id": None}).json()
    assert calm["is_critical"] is False and calm["max_severity"] == "None"


def test_existing_routes_unchanged():
    assert client.get("/api/agents/").json()["agents_count"] == 5
    assert client.get("/api/agents/1").json()["english_name"] == "NAWA"
    assert client.get("/api/agents/2").json()["english_name"] == "RASD"
    assert client.get("/api/agents/3").json()["english_name"] == "BASEERAH"
    assert client.get("/api/agents/4").json()["english_name"] == "RIWAQ"
    assert client.get("/api/agents/5").json()["english_name"] == "ITQAN"


def test_nawa_step_endpoint():
    res = client.post("/api/agents/nawa/run", json={"building_id": 1})
    assert res.status_code == 200
    body = res.json()
    assert body["agent_en"] == "NAWA"
    assert body["status"] == "Success"
    assert body["ready_for_execution"] is True
