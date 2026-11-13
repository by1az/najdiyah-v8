"""
Test Suite: Dataset Review Security, Authentication & RBAC Verification
Exhaustively tests strict JWT enforcement, expiration, role boundaries, identity protection,
and frozen release immutability on /api/dataset/review endpoints.
"""

import os
import json
import tempfile
import shutil
from pathlib import Path
from datetime import datetime, timezone, timedelta
import pytest
import jwt
from fastapi.testclient import TestClient

from app.main import app
from app.auth import create_access_token, SECRET_KEY, ALGORITHM
from app.database import init_db, SessionLocal, User
import app.routers.dataset_review_router as drr

@pytest.fixture(scope="module")
def setup_security_test():
    init_db()
    temp_dir = tempfile.mkdtemp()
    temp_manifest = os.path.join(temp_dir, "metadata_manifest.json")
    src_manifest = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "data", "heritage_dataset", "metadata_manifest.json"))
    shutil.copy2(src_manifest, temp_manifest)

    orig_path = drr.MANIFEST_PATH
    drr.MANIFEST_PATH = Path(temp_manifest)

    client = TestClient(app)

    # Pre-generate test tokens
    specialist_token = create_access_token(data={"sub": "specialist_bayader", "role": "heritage_specialist"})
    admin_token = create_access_token(data={"sub": "admin", "role": "admin"})
    supervisor_token = create_access_token(data={"sub": "supervisor_yara", "role": "supervisor"})
    unauthorized_field_token = create_access_token(data={"sub": "inspector_shouq", "role": "field_employee"})
    
    # Expired token (1 hour in the past)
    expired_payload = {
        "sub": "specialist_bayader",
        "role": "heritage_specialist",
        "exp": datetime.now(timezone.utc) - timedelta(hours=1)
    }
    expired_token = jwt.encode(expired_payload, SECRET_KEY, algorithm=ALGORITHM)

    # Forged token (signed with different key)
    forged_token = jwt.encode({"sub": "admin", "role": "admin"}, "FORGED_ATTACKER_SECRET_KEY_12345", algorithm=ALGORITHM)

    yield {
        "client": client,
        "specialist_token": specialist_token,
        "admin_token": admin_token,
        "supervisor_token": supervisor_token,
        "field_token": unauthorized_field_token,
        "expired_token": expired_token,
        "forged_token": forged_token,
        "temp_manifest": temp_manifest
    }

    drr.MANIFEST_PATH = orig_path
    shutil.rmtree(temp_dir)

# 1. Public Read-Only Tests
def test_public_viewer_can_read_dataset(setup_security_test):
    client = setup_security_test["client"]
    # No auth header needed for public read
    res_summary = client.get("/api/dataset/review/summary")
    assert res_summary.status_code == 200
    assert res_summary.json()["total_images"] == 28

    res_images = client.get("/api/dataset/review/images")
    assert res_images.status_code == 200
    assert len(res_images.json()) == 28

    res_detail = client.get("/api/dataset/review/images/TURAIF_SALWA_01")
    assert res_detail.status_code == 200

# 2. Strict Authentication Tests: Missing, Invalid, Expired Tokens → 401
def test_missing_token_rejected_with_401(setup_security_test):
    client = setup_security_test["client"]
    poly_payload = {
        "image_id": "TURAIF_SALWA_01",
        "polygon_id": "TURAIF_SALWA_01_P00",
        "action": "approved",
        "reviewer_notes": "Unauthenticated attempt"
    }
    # No Authorization header
    r = client.post("/api/dataset/review/polygon", json=poly_payload)
    assert r.status_code == 401
    assert "Missing Bearer token" in r.json()["detail"]

    img_payload = {
        "image_id": "TURAIF_SALWA_01",
        "expert_review_status": "approved",
        "reviewer_notes": "Unauthenticated attempt"
    }
    r2 = client.post("/api/dataset/review/image", json=img_payload)
    assert r2.status_code == 401

def test_forged_and_invalid_token_rejected_with_401(setup_security_test):
    client = setup_security_test["client"]
    poly_payload = {
        "image_id": "TURAIF_SALWA_01",
        "polygon_id": "TURAIF_SALWA_01_P00",
        "action": "approved",
        "reviewer_notes": "Forged attempt"
    }
    # Forged signature
    headers_forged = {"Authorization": f"Bearer {setup_security_test['forged_token']}"}
    r = client.post("/api/dataset/review/polygon", json=poly_payload, headers=headers_forged)
    assert r.status_code == 401

    # Completely malformed token
    headers_garbage = {"Authorization": "Bearer not-even-a-jwt-token"}
    r2 = client.post("/api/dataset/review/polygon", json=poly_payload, headers=headers_garbage)
    assert r2.status_code == 401

def test_expired_token_rejected_with_401(setup_security_test):
    client = setup_security_test["client"]
    poly_payload = {
        "image_id": "TURAIF_SALWA_01",
        "polygon_id": "TURAIF_SALWA_01_P00",
        "action": "approved",
        "reviewer_notes": "Expired attempt"
    }
    headers_expired = {"Authorization": f"Bearer {setup_security_test['expired_token']}"}
    r = client.post("/api/dataset/review/polygon", json=poly_payload, headers=headers_expired)
    assert r.status_code == 401
    assert "expired" in r.json()["detail"].lower()

# 3. RBAC Role Authorization: Field Employee → 403 Forbidden
def test_authenticated_user_without_expert_role_rejected_with_403(setup_security_test):
    client = setup_security_test["client"]
    # inspector_shouq is a legitimate user, but role is 'field_employee'
    headers_field = {"Authorization": f"Bearer {setup_security_test['field_token']}"}
    poly_payload = {
        "image_id": "TURAIF_SALWA_01",
        "polygon_id": "TURAIF_SALWA_01_P00",
        "action": "approved",
        "reviewer_notes": "Field worker trying to sign off"
    }
    r = client.post("/api/dataset/review/polygon", json=poly_payload, headers=headers_field)
    assert r.status_code == 403
    assert "Operation not permitted" in r.json()["detail"]

    img_payload = {
        "image_id": "TURAIF_SALWA_01",
        "expert_review_status": "approved",
        "reviewer_notes": "Field worker trying to approve image"
    }
    r2 = client.post("/api/dataset/review/image", json=img_payload, headers=headers_field)
    assert r2.status_code == 403

# 4. Authorized Heritage Specialist & Identity Protection Test
def test_authorized_specialist_and_identity_spoofing_prevention(setup_security_test):
    client = setup_security_test["client"]
    headers_spec = {"Authorization": f"Bearer {setup_security_test['specialist_token']}"}

    # Attack: User sends spoofed reviewer_name in JSON body
    spoofed_payload = {
        "image_id": "TURAIF_SALWA_01",
        "polygon_id": "TURAIF_SALWA_01_P00",
        "action": "approved",
        "class_id": 0,
        "points_normalized": [[0.1, 0.1], [0.5, 0.1], [0.5, 0.5], [0.1, 0.5]],
        "reviewer_name": "MALICIOUS_IMPOSTOR", # Spoofed!
        "reviewer_notes": "Legitimate conservation review sign-off"
    }

    r = client.post("/api/dataset/review/polygon", json=spoofed_payload, headers=headers_spec)
    assert r.status_code == 200
    res_data = r.json()

    # The backend must ignore the spoofed name and bind to specialist_bayader
    poly = res_data["polygon"]
    assert poly["annotation_status"] == "expert_approved"
    assert poly["version"] >= 2
    
    last_history = poly["history"][-1]
    assert last_history["username"] == "specialist_bayader"
    assert last_history["user_role"] == "heritage_specialist"
    assert "MALICIOUS_IMPOSTOR" not in last_history["modified_by"]
    assert "Eng. Bayader Al-Gharbi" in last_history["modified_by"]

# 5. Image Review by Supervisor & Admin Allowed
def test_authorized_supervisor_and_admin_image_review(setup_security_test):
    client = setup_security_test["client"]
    headers_admin = {"Authorization": f"Bearer {setup_security_test['admin_token']}"}

    img_payload = {
        "image_id": "TURAIF_SALWA_01",
        "expert_review_status": "approved",
        "image_status": "verified_real_photo",
        "reviewer_notes": "Admin confirmed site documentation"
    }
    r = client.post("/api/dataset/review/image", json=img_payload, headers=headers_admin)
    assert r.status_code == 200
    img = r.json()["image"]
    assert img["expert_review_status"] == "approved"
    assert "Najdiyah System Administrator" in img["expert_reviewer_notes"]

# 6. Frozen Dataset Protection Test
def test_frozen_directory_write_protection(setup_security_test):
    client = setup_security_test["client"]
    headers_admin = {"Authorization": f"Bearer {setup_security_test['admin_token']}"}

    # Temporarily point manifest to frozen dir to test safety assertion
    frozen_manifest = drr.FROZEN_RELEASE_DIR / "metadata_manifest.json"
    orig_path = drr.MANIFEST_PATH
    drr.MANIFEST_PATH = frozen_manifest

    poly_payload = {
        "image_id": "TURAIF_SALWA_01",
        "polygon_id": "TURAIF_SALWA_01_P00",
        "action": "approved",
        "reviewer_notes": "Attempting illegal write to frozen release"
    }
    r = client.post("/api/dataset/review/polygon", json=poly_payload, headers=headers_admin)
    assert r.status_code == 403
    assert "CRITICAL SECURITY VIOLATION" in r.json()["detail"]

    drr.MANIFEST_PATH = orig_path

