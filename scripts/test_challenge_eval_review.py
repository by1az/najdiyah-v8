import os
import sys
import json
import pytest

sys.path.insert(0, os.path.abspath('backend'))

from fastapi.testclient import TestClient
from app.main import app
from app.database import get_db, SessionLocal, Inspection, DamageDetection, AuditLog, User
from app.auth import create_access_token

client = TestClient(app)

def test_evaluation_metrics_and_benchmark():
    # 1. Test public evaluation metrics endpoint
    res = client.get("/api/evaluation/metrics")
    assert res.status_code == 200, res.text
    data = res.json()
    assert "evaluation_status" in data
    assert "message_ar" in data
    print("Evaluation Metrics API Response:", data.get("evaluation_status"))

    # 2. Test granular inspection benchmark endpoint
    res_insp = client.get("/api/evaluation/inspection/1")
    assert res_insp.status_code == 200, res_insp.text
    insp_data = res_insp.json()
    assert "inspection_code" in insp_data
    assert "comparisons" in insp_data
    print(f"Inspection 1 Comparisons: {len(insp_data.get('comparisons', []))} defects analyzed")

def test_specialist_review_full_lifecycle():
    # Obtain auth token for specialist_bayader
    login_res = client.post("/api/auth/login", json={"username": "specialist_bayader", "password": "Password123!"})
    assert login_res.status_code == 200, login_res.text
    token = login_res.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Fetch inspection with detections
    insp_list_res = client.get("/api/inspections/")
    assert insp_list_res.status_code == 200
    inspections = insp_list_res.json()
    insp = next((i for i in inspections if len(i.get("detections", [])) > 0), None)
    assert insp is not None, "No inspection with detections found in DB"
    insp_id = insp["id"]
    detections = insp.get("detections", [])
    assert len(detections) > 0

    # Prepare review action with:
    # 1. Accepted detection
    # 2. Modified detection
    # 3. New specialist manual detection
    corrected_payload = [
        {
            "id": detections[0]["id"],
            "damage_class": detections[0]["damage_class"],
            "preliminary_severity": "Moderate",
            "specialist_notes": "تم تأكيد الشرخ الشعري واعتماد معالجته بالطين والتبن المخمر",
            "review_status": "accepted"
        },
        {
            "id": -999, # manual addition
            "damage_class": "Surface Coating Deterioration",
            "preliminary_severity": "Low",
            "specialist_notes": "رصد يدوي ميداني: تقشر موضعي في دهان النورة لم يرصده النموذج",
            "analytical_zone": "الجزء العلوي (الشرفات)",
            "review_status": "accepted"
        }
    ]

    action_payload = {
        "action": "approve",
        "notes": "تمت مراجعة الجدار التراثي واعتماد خطة التدخل واستخدام المواد المتوافقة مع معايير اليونسكو وهيئة التراث.",
        "corrected_detections": corrected_payload
    }

    review_res = client.post(f"/api/review/{insp_id}/action", json=action_payload, headers=headers)
    assert review_res.status_code == 200, review_res.text
    review_data = review_res.json()
    assert review_data["new_status"] == "Approved"
    assert review_data["reviewed_by"] == "Eng. Bayader Al-Gharbi"
    print("Specialist Review Lifecycle Passed Successfully:", review_data["new_status"])

if __name__ == "__main__":
    test_evaluation_metrics_and_benchmark()
    test_specialist_review_full_lifecycle()
    print("ALL CHALLENGE EVALUATION & REVIEW TESTS PASSED!")
