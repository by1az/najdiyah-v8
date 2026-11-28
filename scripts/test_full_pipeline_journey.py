"""
Najdiyah 8 - Full End-to-End Image Journey Test
Tests the complete multi-agent pipeline:
1. Intake & Quality Check (RASD)
2. Privacy Protection (SITR)
3. Damage Detection (BASEERAH)
4. Severity & Measurement (MIZAN)
5. Conservation Guidance (RIWAQ)
6. Specialist Review & Reporting (ITQAN)
Verifies real computed outputs without mocks.
"""

import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from backend.app.database import SessionLocal, Inspection, Building
from backend.app.orchestrator import MasterOrchestrator

def run_test():
    db = SessionLocal()
    test_img = Path(r"C:\Users\sdfra\Desktop\byader\data\najdiyah_turaif_v2\03_task_datasets\task3_yolo_element_detection\images\test\yolo_turaif_0129.jpg")
    
    b = db.query(Building).first()
    if not b:
        b = Building(name="Salwa Palace", code="AT-001", district="At-Turaif", architectural_style="Najdi Classic")
        db.add(b)
        db.commit()

    import time
    insp_code = f"INSP-AUDIT-{int(time.time())}"
    insp = Inspection(
        building_id=b.id,
        inspection_code=insp_code,
        original_image_path=str(test_img),
        status="Uploaded"
    )
    db.add(insp)
    db.commit()

    print(f"Created inspection {insp.id} for image {test_img.name}")

    orch = MasterOrchestrator()
    res = orch.run_pipeline(insp.id, db)

    print("\n=== MULTI-AGENT END-TO-END PIPELINE EXECUTED ===")
    print("Inspection Final Status:", insp.status)
    print("Pipeline Duration:", res.get("execution_duration_seconds"), "s")
    print("Pipeline Status:", res.get("status"))

    print("\nAgents Executed in Pipeline:")
    for step in res.get("agent_reports", []):
        name = step.get("agent", "Agent")
        status = step.get("status", "Unknown")
        print(f"  - {name} -> Status: {status}")

    baseerah = next((s for s in res.get("agent_reports", []) if "Baseerah" in str(s.get("agent", "")) or "BASEERAH" in str(s.get("agent", ""))), {})
    print("\nBASEERAH Agent Verification:")
    print("  Status:", baseerah.get("status"))
    print("  Total Detections:", baseerah.get("total_detections_found"))
    print("  Is Sound Wall:", baseerah.get("is_sound_wall"))
    print("  Condition:", baseerah.get("wall_condition_classification"))
    print("  Composite Mask:", baseerah.get("composite_mask_path"))
    
    # Check RIWAQ (Conservation Advice)
    riwaq = next((s for s in res.get("agent_reports", []) if "Riwaq" in str(s.get("agent", "")) or "RIWAQ" in str(s.get("agent", ""))), {})
    print("\nRIWAQ Agent (Heritage Advice):")
    print("  Status:", riwaq.get("status"))
    print("  Intervention Level:", riwaq.get("recommended_intervention_level"))
    print("  Precautions:", riwaq.get("precautions"))
    print("  Materials:", riwaq.get("materials_required"))

    # Check ITQAN (Specialist Review)
    itqan = next((s for s in res.get("agent_reports", []) if "Itqan" in str(s.get("agent", "")) or "ITQAN" in str(s.get("agent", ""))), {})
    print("\nITQAN Agent (Specialist Review):")
    print("  Status:", itqan.get("status"))
    print("  Requires Specialist Verification:", itqan.get("requires_specialist_verification"))

    db.close()

if __name__ == "__main__":
    run_test()
