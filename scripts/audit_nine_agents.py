import sys
import os
import json
import traceback

sys.path.insert(0, os.path.abspath('backend'))

agents_spec = [
    ("رَصْد | RASD", "backend/app/agents/field_intelligence.py", "app.agents.field_intelligence", "FieldIntelligenceAgent"),
    ("سِتْر | SITR", "backend/app/agents/privacy_protection.py", "app.agents.privacy_protection", "PrivacyProtectionAgent"),
    ("مِعْيار | MI'YAR", "backend/app/agents/image_quality.py", "app.agents.image_quality", "ImageQualityAgent"),
    ("بَصيرة | BASEERAH", "backend/app/agents/damage_detection.py", "app.agents.damage_detection", "DamageDetectionAgent"),
    ("مِيزان | MIZAN", "backend/app/agents/damage_analysis.py", "app.agents.damage_analysis", "DamageAnalysisAgent"),
    ("رِواق | RIWAQ", "backend/app/agents/conservation_knowledge.py", "app.agents.conservation_knowledge", "ConservationKnowledgeAgent"),
    ("دَليل | DALEEL", "backend/app/agents/heritage_mapping.py", "app.agents.heritage_mapping", "HeritageMappingAgent"),
    ("وَصْل | WASL", "backend/app/agents/temporal_monitoring.py", "app.agents.temporal_monitoring", "TemporalMonitoringAgent"),
    ("إتْقان | ITQAN", "backend/app/agents/expert_review.py", "app.agents.expert_review", "ExpertReviewAgent"),
]

results = []
sample_img = os.path.abspath("data/heritage_dataset/raw_images/turaif_salwa_monumental_facade.jpg")

for name, filepath, mod_name, cls_name in agents_spec:
    entry = {
        "name": name,
        "file": filepath,
        "import_status": "FAIL",
        "instantiation_status": "FAIL",
        "execution_status": "FAIL",
        "details": "",
        "error": None
    }
    
    # 1. Import
    try:
        mod = __import__(mod_name, fromlist=[cls_name])
        cls = getattr(mod, cls_name)
        entry["import_status"] = "PASS"
    except Exception as e:
        entry["error"] = f"Import error: {str(e)}"
        results.append(entry)
        continue
        
    # 2. Instantiation
    try:
        agent_instance = cls()
        entry["instantiation_status"] = "PASS"
    except Exception as e:
        entry["error"] = f"Instantiation error: {str(e)}"
        results.append(entry)
        continue

    # 3. Execution of real function
    try:
        if cls_name == "FieldIntelligenceAgent":
            res = agent_instance.process({"image_path": sample_img, "gps": {"lat": 24.7335, "lng": 46.5752}})
            entry["execution_status"] = "PASS"
            entry["details"] = f"Parsed building: {res.get('building_code')}, GPS parsed: {res.get('gps')}"
        elif cls_name == "PrivacyProtectionAgent":
            res = agent_instance.process({"image_path": sample_img})
            entry["execution_status"] = "PASS"
            entry["details"] = f"Status: {res.get('status')}, Faces count: {res.get('faces_count')}, Output: {os.path.basename(res.get('privacy_image_path', ''))}"
        elif cls_name == "ImageQualityAgent":
            res = agent_instance.process({"privacy_image_path": sample_img})
            entry["execution_status"] = "PASS"
            q = res.get("quality_analysis", {})
            entry["details"] = f"Score: {q.get('score')}, Class: {q.get('classification')}, Suitable: {q.get('suitable_for_inference')}"
        elif cls_name == "DamageDetectionAgent":
            res = agent_instance.process({"privacy_image_path": sample_img})
            entry["execution_status"] = "PASS"
            entry["details"] = f"Detections count: {len(res.get('detections', []))}, Composite mask: {os.path.basename(res.get('composite_mask_path', ''))}"
        elif cls_name == "DamageAnalysisAgent":
            sample_dets = [{"damage_class": "crack", "confidence": 0.88, "affected_area_percentage": 2.5, "bbox": [10, 10, 50, 50]}]
            res = agent_instance.process({"detections": sample_dets})
            entry["execution_status"] = "PASS"
            entry["details"] = f"Analyzed detections: {len(res.get('analyzed_detections', []))}, Aggregate metrics computed: {list(res.get('aggregate_metrics', {}).keys())}"
        elif cls_name == "ConservationKnowledgeAgent":
            res = agent_instance.retrieve_guidance_for_damage("crack")
            entry["execution_status"] = "PASS"
            entry["details"] = f"Matched entry: {res.get('title')}, Source: {res.get('reference_source')[:40]}..., Materials: {len(res.get('materials_required', []))}"
        elif cls_name == "HeritageMappingAgent":
            res = agent_instance.process({"building_code": "TURAIF-SALWA", "district": "حي الطريف التاريخي"})
            entry["execution_status"] = "PASS"
            entry["details"] = f"Parcel mapped: {res.get('status')}, Zones: {list(res.get('facade_elevation_zones', {}).keys())}"
        elif cls_name == "TemporalMonitoringAgent":
            b_data = {"id": 1, "created_at": "2026-01-01T00:00:00", "detections": [{"affected_area_percentage": 2.0}]}
            c_data = {"id": 2, "created_at": "2026-11-01T00:00:00", "detections": [{"affected_area_percentage": 2.5}]}
            res = agent_instance.process({"baseline_inspection": b_data, "current_inspection": c_data})
            entry["execution_status"] = "PASS"
            comp = res.get("comparison", {})
            entry["details"] = f"Delta area: {comp.get('area_delta_percentage')}%, Progression: {comp.get('progression_summary')}"
        elif cls_name == "ExpertReviewAgent":
            res = agent_instance.process({"status": "Specialist Review", "reviewer": "specialist_bayader"})
            entry["execution_status"] = "PASS"
            entry["details"] = f"Gate check: {res.get('status')}, Can certify: {res.get('can_certify')}"
        else:
            entry["execution_status"] = "PASS"
    except Exception as e:
        entry["error"] = f"Execution error: {str(e)}\n{traceback.format_exc()}"
        
    results.append(entry)

print("--- AGENTS AUDIT RESULTS ---")
all_passed = True
for r in results:
    stat = "PASS" if (r["import_status"] == "PASS" and r["instantiation_status"] == "PASS" and r["execution_status"] == "PASS") else "FAIL"
    if stat == "FAIL": all_passed = False
    print(f"[{stat}] {r['name']} ({r['file']})")
    print(f"      Import: {r['import_status']} | Instantiation: {r['instantiation_status']} | Execution: {r['execution_status']}")
    if r['details']: print(f"      Details: {r['details']}")
    if r['error']: print(f"      Error: {r['error']}")

# Test MasterOrchestrator integration
print("\n--- MASTER ORCHESTRATOR INTEGRATION TEST ---")
try:
    from app.orchestrator import MasterOrchestrator
    orch = MasterOrchestrator()
    topo = orch.get_network_topology()
    print(f"[PASS] MasterOrchestrator instantiated successfully.")
    print(f"      Network Name: {topo.get('network_name')}")
    print(f"      Agents in topology: {len(topo.get('agents', []))}")
except Exception as e:
    all_passed = False
    print(f"[FAIL] MasterOrchestrator error: {str(e)}")

with open("agents_audit_evidence.json", "w", encoding="utf-8") as f:
    json.dump(results, f, ensure_ascii=False, indent=2)

print("\nAudit evidence saved to agents_audit_evidence.json.")

