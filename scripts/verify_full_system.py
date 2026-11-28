#!/usr/bin/env python3
"""
Najdiyah 8 — Full System Verification & Validation Script (Phase 9)
Tests all API endpoints, Agent coordination, Building Classification, Damage Detection,
Conservation Knowledge Retrieval, and Performance Benchmarks.
"""

import os
import sys
import time
import json
from pathlib import Path
from fastapi.testclient import TestClient

# Ensure najdiyah-8 is on path
project_dir = Path("c:/Users/sdfra/Desktop/byader/najdiyah-8")
sys.path.insert(0, str(project_dir))

from backend.app.main import app
from backend.app.database import SessionLocal, Building, Inspection
from backend.app.orchestrator import najdiyah_orchestrator
from backend.app.agents.building_classifier import get_building_classifier

client = TestClient(app)

def run_system_verification():
    print("=" * 65)
    print("NAJDIYAH 8 — FULL INTEGRATED SYSTEM VERIFICATION (PHASE 9)")
    print("=" * 65)
    
    results = {
        "timestamp": "2026-11-28T00:05:00+03:00",
        "tests": {},
        "overall_status": "PASSED"
    }

    # 1. Test Health / Root Endpoint
    t0 = time.time()
    resp = client.get("/")
    lat_health = (time.time() - t0) * 1000
    assert resp.status_code == 200, f"Root endpoint failed: {resp.status_code}"
    results["tests"]["health_endpoint"] = {
        "status_code": resp.status_code,
        "latency_ms": round(lat_health, 2),
        "response": resp.json()
    }
    print(f"[PASS] Health check: {resp.status_code} ({lat_health:.1f} ms)")

    # 2. Test Buildings Database API (UNESCO & DGDA AT-001..AT-030)
    t0 = time.time()
    resp = client.get("/api/buildings/")
    lat_bld = (time.time() - t0) * 1000
    assert resp.status_code == 200
    buildings_data = resp.json()
    assert len(buildings_data) >= 30, f"Expected at least 30 buildings, found {len(buildings_data)}"
    results["tests"]["buildings_api"] = {
        "status_code": resp.status_code,
        "latency_ms": round(lat_bld, 2),
        "total_buildings_returned": len(buildings_data),
        "sample_building": buildings_data[0]
    }
    print(f"[PASS] Buildings API: {len(buildings_data)} buildings returned ({lat_bld:.1f} ms)")

    # 3. Test Building Classification API Endpoint (/api/buildings/classify)
    test_img = "c:/Users/sdfra/Desktop/byader/data/najdiyah_turaif_v2/01_core_corpus/original_field_curated/FIELD_0001.jpg"
    t0 = time.time()
    resp = client.post("/api/buildings/classify", data={"image_path": test_img, "hint_building_name": "Salwa Palace"})
    lat_clf = (time.time() - t0) * 1000
    assert resp.status_code == 200
    clf_data = resp.json()
    assert clf_data.get("is_traditional_najdi_architecture") is True
    results["tests"]["building_classification_api"] = {
        "status_code": resp.status_code,
        "latency_ms": round(lat_clf, 2),
        "is_traditional_najdi": clf_data.get("is_traditional_najdi_architecture"),
        "confidence": clf_data.get("classification_confidence"),
        "matched_asset": clf_data.get("matched_building_record", {}).get("name_ar"),
        "asset_id": clf_data.get("matched_building_record", {}).get("asset_id"),
        "identified_elements": clf_data.get("architectural_profile", {}).get("identified_vernacular_elements")
    }
    print(f"[PASS] Building Classification API: {clf_data.get('matched_building_record', {}).get('name_ar')} ({lat_clf:.1f} ms)")

    # 4. Test Agents Status & Live Topology
    t0 = time.time()
    resp = client.get("/api/agents/status")
    lat_agents = (time.time() - t0) * 1000
    assert resp.status_code == 200
    topology = resp.json()
    assert topology["orchestrator"]["execution_status"] == "Operational"
    results["tests"]["agent_topology_api"] = {
        "status_code": resp.status_code,
        "latency_ms": round(lat_agents, 2),
        "orchestrator_status": topology["orchestrator"]["execution_status"],
        "agents_count": topology["agents_count"]
    }
    print(f"[PASS] Agent Topology: {topology['agents_count']} agents active ({lat_agents:.1f} ms)")

    # 5. Test BASEERAH Damage Detection Engine with Trained Model
    base_agent = najdiyah_orchestrator.baseerah
    t0 = time.time()
    det_res = base_agent.process({"image_path": test_img})
    lat_det = (time.time() - t0) * 1000
    assert det_res.get("status") == "Success"
    results["tests"]["baseerah_damage_detection"] = {
        "status": det_res.get("status"),
        "latency_ms": round(lat_det, 2),
        "weights_attached": det_res.get("weights_attached"),
        "model_type": det_res.get("model_type"),
        "total_detections": det_res.get("total_detections_found"),
        "is_sound_wall": det_res.get("is_sound_wall"),
        "condition_classification": det_res.get("wall_condition_classification")
    }
    print(f"[PASS] BASEERAH Detection: {det_res.get('total_detections_found')} defects found, Weights attached: {det_res.get('weights_attached')} ({lat_det:.1f} ms)")

    # 6. Test RIWAQ Conservation Knowledge Retrieval (RAG)
    riwaq_agent = najdiyah_orchestrator.riwaq
    sample_det = [
        {
            "damage_class": "Cracks",
            "damage_class_ar": "تشققات وتصدعات إنشائية",
            "preliminary_severity": "Moderate",
            "affected_area_percentage": 1.25,
            "estimated_crack_length_cm": 35.0,
            "is_uncertain": False
        }
    ]
    t0 = time.time()
    rag_res = riwaq_agent.process({"analyzed_detections": sample_det})
    lat_rag = (time.time() - t0) * 1000
    recs = rag_res.get("recommendations", [])
    assert len(recs) > 0
    # Strict validation: verify no Portland Cement is in materials_required
    for r in recs:
        mat_text = json.dumps(r.get("materials_required", []), ensure_ascii=False).lower()
        assert "portland" not in mat_text and "اسمنت بورتلاندي" not in mat_text
    # And verify explicit ban is enforced in precautions
    prec_text = json.dumps([r.get("precautions", "") for r in recs], ensure_ascii=False).lower()
    assert "portland" in prec_text or "بورتلاند" in prec_text or "cement" in prec_text
    results["tests"]["riwaq_conservation_knowledge"] = {
        "status": "Success",
        "latency_ms": round(lat_rag, 2),
        "recommendations_count": len(recs),
        "recommended_approach": recs[0]["recommended_approach"],
        "materials": recs[0]["materials_required"],
        "strict_portland_ban_verified": True
    }
    print(f"[PASS] RIWAQ Conservation Knowledge: {len(recs)} authentic recommendations retrieved, Portland cement ban verified ({lat_rag:.1f} ms)")

    # 7. End-to-End Orchestrator Pipeline Test
    db = SessionLocal()
    try:
        first_bld = db.query(Building).first()
        test_insp = Inspection(
            inspection_code=f"TEST-VAL-{int(time.time())}",
            building_id=first_bld.id,
            original_image_path=test_img,
            status="Initiated"
        )
        db.add(test_insp)
        db.commit()
        db.refresh(test_insp)

        t0 = time.time()
        pipe_res = najdiyah_orchestrator.run_pipeline(test_insp.id, db)
        lat_pipe = (time.time() - t0) * 1000
        assert pipe_res["pipeline_stopped"] is False
        assert pipe_res["status"] == "Specialist Review"
        results["tests"]["master_orchestrator_pipeline"] = {
            "status": "Success",
            "latency_ms": round(lat_pipe, 2),
            "final_status": pipe_res["status"],
            "steps_executed": len(pipe_res["pipeline_log"]),
            "building_analysis_attached": "building_analysis" in pipe_res
        }
        print(f"[PASS] Master Orchestrator Pipeline: Executed {len(pipe_res['pipeline_log'])} steps in {lat_pipe:.1f} ms, Routed to: {pipe_res['status']}")
    finally:
        db.close()

    # Save verification report
    out_file = project_dir / "data" / "audit" / "system_verification_results.json"
    with open(out_file, "w", encoding="utf-8") as f:
        json.dump(results, f, indent=2, ensure_ascii=False)

    print("=" * 65)
    print("ALL SYSTEM VERIFICATION TESTS PASSED SUCCESSFULLY!")
    print(f"Report saved to: {out_file}")
    print("=" * 65)

if __name__ == "__main__":
    run_system_verification()
