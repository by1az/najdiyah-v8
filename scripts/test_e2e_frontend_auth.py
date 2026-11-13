import json
import sys
import hashlib
from pathlib import Path
import requests

FRONTEND_URL = "http://localhost:3000"
BACKEND_URL = "http://127.0.0.1:8000"

results = []

def record(test_id, name, passed, details=""):
    results.append({
        "id": test_id,
        "name": name,
        "passed": passed,
        "details": details
    })
    status = "PASS" if passed else "FAIL"
    print(f"[{status}] {test_id}: {name}")
    if details:
        print(f"       Details: {details}")

def main():
    print("=" * 75)
    print("NAJDIYAH Phase 2.2.3 — End-to-End Frontend Auth & RBAC Verification")
    print("=" * 75)

    # 1. Unauthenticated checks on Next.js BFF
    s_anon = requests.Session()
    r = s_anon.get(f"{FRONTEND_URL}/api/auth/me")
    record(
        "AUTH-01",
        "Next.js /api/auth/me rejects unauthenticated request (401)",
        r.status_code == 401 and "detail" in r.json(),
        f"status={r.status_code}, body={r.text}"
    )

    r = s_anon.post(f"{FRONTEND_URL}/api/dataset/review/polygon", json={
        "image_id": "NAJDI_MURABBA_26",
        "polygon_id": "murabba_plaster_peeling_01",
        "action": "approved",
        "reviewer_notes": "Unauthenticated test"
    })
    record(
        "AUTH-02",
        "Next.js /api/dataset/review/polygon rejects unauthenticated request (401)",
        r.status_code == 401,
        f"status={r.status_code}, body={r.text}"
    )

    # 2. Invalid Login Attempts
    r = s_anon.post(f"{FRONTEND_URL}/api/auth/login", json={
        "username": "non_existent_user",
        "password": "Password123!"
    })
    record(
        "AUTH-03",
        "Login rejects non-existent username with 401",
        r.status_code == 401 and "Invalid" in r.text,
        f"status={r.status_code}, body={r.text}"
    )

    r = s_anon.post(f"{FRONTEND_URL}/api/auth/login", json={
        "username": "specialist_bayader",
        "password": "WrongPassword999!"
    })
    record(
        "AUTH-04",
        "Login rejects incorrect password with 401",
        r.status_code == 401 and "Invalid" in r.text,
        f"status={r.status_code}, body={r.text}"
    )

    # 3. Login as field_employee (inspector_shouq)
    s_shouq = requests.Session()
    r = s_shouq.post(f"{FRONTEND_URL}/api/auth/login", json={
        "username": "inspector_shouq",
        "password": "Password123!"
    })
    shouq_login_ok = r.status_code == 200 and r.json().get("user", {}).get("role") == "field_employee"
    has_cookie = "najdiyah_session_token" in s_shouq.cookies
    record(
        "RBAC-01",
        "Login succeeds for inspector_shouq (field_employee) with HttpOnly cookie",
        shouq_login_ok and has_cookie,
        f"status={r.status_code}, role={r.json().get('user', {}).get('role')}, cookie_set={has_cookie}"
    )

    r = s_shouq.get(f"{FRONTEND_URL}/api/auth/me")
    record(
        "RBAC-02",
        "/api/auth/me reflects active session of inspector_shouq",
        r.status_code == 200 and r.json().get("user", {}).get("role") == "field_employee",
        f"status={r.status_code}, body={r.text}"
    )

    # Attempt to write review decision as field_employee -> MUST BE 403 Forbidden
    r = s_shouq.post(f"{FRONTEND_URL}/api/dataset/review/polygon", json={
        "image_id": "NAJDI_MURABBA_26",
        "polygon_id": "NAJDI_MURABBA_26_P01",
        "action": "approved",
        "reviewer_notes": "Unauthorized attempt by field employee"
    })
    record(
        "RBAC-03",
        "Next.js /api/dataset/review/polygon BLOCKS field_employee with 403 Forbidden",
        r.status_code == 403,
        f"status={r.status_code}, body={r.text}"
    )

    # 4. Login as heritage_specialist (specialist_bayader)
    s_bayader = requests.Session()
    r = s_bayader.post(f"{FRONTEND_URL}/api/auth/login", json={
        "username": "specialist_bayader",
        "password": "Password123!"
    })
    bayader_login_ok = r.status_code == 200 and r.json().get("user", {}).get("role") == "heritage_specialist"
    record(
        "RBAC-04",
        "Login succeeds for specialist_bayader (heritage_specialist)",
        bayader_login_ok and "najdiyah_session_token" in s_bayader.cookies,
        f"status={r.status_code}, full_name={r.json().get('user', {}).get('full_name')}"
    )

    r = s_bayader.get(f"{FRONTEND_URL}/api/auth/me")
    record(
        "RBAC-05",
        "/api/auth/me reflects active session of specialist_bayader",
        r.status_code == 200 and r.json().get("user", {}).get("role") == "heritage_specialist",
        f"status={r.status_code}, user={r.json().get('user')}"
    )

    # specialist_bayader reviews polygon -> MUST SUCCEED (200 OK)
    r = s_bayader.post(f"{FRONTEND_URL}/api/dataset/review/polygon", json={
        "image_id": "NAJDI_MURABBA_26",
        "polygon_id": "NAJDI_MURABBA_26_P01",
        "action": "approved",
        "reviewer_notes": "Verified and approved by Specialist Bayader via secure BFF cookie session"
    })
    polygon_review_ok = r.status_code == 200 and r.json().get("status") == "success"
    poly_user = r.json().get("authenticated_user", {}).get("full_name") or ""
    record(
        "RBAC-06",
        "specialist_bayader successfully approves polygon via Next.js BFF cookie proxy",
        polygon_review_ok and "Bayader" in poly_user,
        f"status={r.status_code}, reviewer={poly_user}, body={r.text}"
    )

    # specialist_bayader signs off on image -> MUST SUCCEED (200 OK)
    r = s_bayader.post(f"{FRONTEND_URL}/api/dataset/review/image", json={
        "image_id": "NAJDI_MURABBA_26",
        "expert_review_status": "approved",
        "reviewer_notes": "Complete provenance and visual fidelity verified by Specialist Bayader"
    })
    img_review_ok = r.status_code == 200 and r.json().get("status") == "success"
    img_user = r.json().get("authenticated_user", {}).get("full_name") or ""
    record(
        "RBAC-07",
        "specialist_bayader successfully signs off on image review status",
        img_review_ok and "Bayader" in img_user,
        f"status={r.status_code}, reviewer={img_user}, body={r.text}"
    )

    # 5. Logout verification
    r = s_bayader.post(f"{FRONTEND_URL}/api/auth/logout")
    record(
        "LOGOUT-01",
        "Logout endpoint successfully clears session cookie",
        r.status_code == 200 and r.json().get("status") == "success",
        f"status={r.status_code}, body={r.text}"
    )

    # Verify session is gone
    r = s_bayader.get(f"{FRONTEND_URL}/api/auth/me")
    record(
        "LOGOUT-02",
        "Subsequent /api/auth/me request returns 401 after logout",
        r.status_code == 401,
        f"status={r.status_code}, body={r.text}"
    )

    # Verify review action is blocked after logout
    r = s_bayader.post(f"{FRONTEND_URL}/api/dataset/review/polygon", json={
        "image_id": "NAJDI_MURABBA_26",
        "polygon_id": "murabba_plaster_peeling_01",
        "action": "rejected",
        "reviewer_notes": "Should fail after logout"
    })
    record(
        "LOGOUT-03",
        "Review action blocked (401) after session logout",
        r.status_code == 401,
        f"status={r.status_code}"
    )

    # 6. Direct FastAPI Sovereign RBAC Checks
    # Direct write without token
    r = requests.post(f"{BACKEND_URL}/api/dataset/review/polygon", json={
        "image_id": "NAJDI_MURABBA_26",
        "polygon_id": "murabba_plaster_peeling_01",
        "action": "approved",
        "reviewer_notes": "Direct without token"
    })
    record(
        "DIRECT-01",
        "FastAPI directly blocks missing Bearer token with 401",
        r.status_code == 401,
        f"status={r.status_code}"
    )

    # Direct write with forged token
    r = requests.post(f"{BACKEND_URL}/api/dataset/review/polygon", json={
        "image_id": "NAJDI_MURABBA_26",
        "polygon_id": "murabba_plaster_peeling_01",
        "action": "approved",
        "reviewer_notes": "Direct with forged token"
    }, headers={"Authorization": "Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJhZG1pbiJ9.invalidsignature"})
    record(
        "DIRECT-02",
        "FastAPI directly blocks forged JWT with 401",
        r.status_code == 401,
        f"status={r.status_code}"
    )

    # 7. Check Frozen Dataset Immutability
    frozen_manifest_path = Path("data/heritage_dataset/releases/v2.2_frozen/metadata_manifest.json")
    if frozen_manifest_path.exists():
        with open(frozen_manifest_path, "r", encoding="utf-8") as f:
            manifest_data = json.load(f)
        
        checksums = manifest_data.get("file_integrity_hashes", {})
        hash_mismatches = []
        frozen_root = frozen_manifest_path.parent

        for rel_file, expected_sha in checksums.items():
            # Normalize path for OS
            p_rel = Path(rel_file)
            full_p = frozen_root / p_rel
            if not full_p.exists():
                hash_mismatches.append(f"Missing: {rel_file}")
                continue
            h = hashlib.sha256(full_p.read_bytes()).hexdigest()
            if h != expected_sha:
                hash_mismatches.append(f"Hash mismatch: {rel_file}")

        record(
            "FROZEN-01",
            "Frozen dataset v2.2 SHA-256 integrity check (114 files unchanged)",
            len(hash_mismatches) == 0 and len(checksums) == 114,
            f"checked={len(checksums)}, mismatches={len(hash_mismatches)}"
        )
    else:
        record("FROZEN-01", "Frozen manifest check", False, "Manifest file not found")

    print("=" * 75)
    passed_count = sum(1 for r in results if r["passed"])
    total_count = len(results)
    print(f"Summary: {passed_count}/{total_count} tests PASSED")
    print("=" * 75)

    if passed_count != total_count:
        sys.exit(1)

if __name__ == "__main__":
    main()
