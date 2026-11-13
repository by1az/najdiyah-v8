"""
Test Suite: Dataset Review API Endpoint Verification (Updated with Authorized Specialist JWT)
Tests all endpoints in dataset_review_router on an isolated test manifest.
"""

import os
import json
import tempfile
import shutil
from pathlib import Path
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.auth import create_access_token
import app.routers.dataset_review_router as drr

@pytest.fixture(scope="module")
def client_with_isolated_manifest():
    temp_dir = tempfile.mkdtemp()
    temp_manifest = os.path.join(temp_dir, "metadata_manifest.json")
    src_manifest = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "data", "heritage_dataset", "metadata_manifest.json"))
    shutil.copy2(src_manifest, temp_manifest)

    orig_path = drr.MANIFEST_PATH
    drr.MANIFEST_PATH = Path(temp_manifest)

    client = TestClient(app)
    spec_token = create_access_token(data={"sub": "specialist_bayader", "role": "heritage_specialist"})
    auth_headers = {"Authorization": f"Bearer {spec_token}"}

    yield {
        "client": client,
        "auth_headers": auth_headers
    }

    drr.MANIFEST_PATH = orig_path
    shutil.rmtree(temp_dir)

def test_get_dataset_summary(client_with_isolated_manifest):
    client = client_with_isolated_manifest["client"]
    r = client.get("/api/dataset/review/summary")
    assert r.status_code == 200
    data = r.json()
    assert data["total_images"] == 28
    assert data["total_polygons"] == 53
    assert "class_instance_counts" in data

def test_get_dataset_images(client_with_isolated_manifest):
    client = client_with_isolated_manifest["client"]
    r = client.get("/api/dataset/review/images")
    assert r.status_code == 200
    images = r.json()
    assert len(images) == 28

def test_get_dataset_image_details(client_with_isolated_manifest):
    client = client_with_isolated_manifest["client"]
    r = client.get("/api/dataset/review/images/TURAIF_SALWA_01")
    assert r.status_code == 200
    data = r.json()
    assert data["image_id"] == "TURAIF_SALWA_01"
    assert len(data["polygons"]) > 0

    r_404 = client.get("/api/dataset/review/images/NON_EXISTENT")
    assert r_404.status_code == 404

def test_polygon_review_actions_and_history(client_with_isolated_manifest):
    client = client_with_isolated_manifest["client"]
    headers = client_with_isolated_manifest["auth_headers"]

    payload = {
        "image_id": "TURAIF_SALWA_01",
        "polygon_id": "TURAIF_SALWA_01_P00",
        "action": "approved",
        "class_id": 0,
        "points_normalized": [[0.1, 0.1], [0.5, 0.1], [0.5, 0.5], [0.1, 0.5]],
        "reviewer_notes": "Accepted under unit testing"
    }
    r = client.post("/api/dataset/review/polygon", json=payload, headers=headers)
    assert r.status_code == 200
    poly = r.json()["polygon"]
    assert poly["annotation_status"] == "expert_approved"
    assert poly["version"] >= 2
    assert len(poly["history"]) >= 1

def test_polygon_review_validation_errors(client_with_isolated_manifest):
    client = client_with_isolated_manifest["client"]
    headers = client_with_isolated_manifest["auth_headers"]

    # Invalid image with auth
    r = client.post("/api/dataset/review/polygon", json={
        "image_id": "INVALID",
        "polygon_id": "P0",
        "action": "approved",
        "reviewer_notes": "B"
    }, headers=headers)
    assert r.status_code == 404

    # Missing mandatory action
    r2 = client.post("/api/dataset/review/polygon", json={
        "image_id": "TURAIF_SALWA_01",
        "polygon_id": "TURAIF_SALWA_01_P00",
        "reviewer_notes": "B"
    }, headers=headers)
    assert r2.status_code == 422

def test_image_review_submission(client_with_isolated_manifest):
    client = client_with_isolated_manifest["client"]
    headers = client_with_isolated_manifest["auth_headers"]

    payload = {
        "image_id": "TURAIF_SALWA_01",
        "expert_review_status": "approved",
        "reviewer_notes": "Monument authenticity verified"
    }
    r = client.post("/api/dataset/review/image", json=payload, headers=headers)
    assert r.status_code == 200
    img = r.json()["image"]
    assert img["expert_review_status"] == "approved"
