"""
Najdiyah 8 - Comprehensive Forensic Audit Execution Script
"""

import sys
import os
import json
import time
from pathlib import Path
import cv2
import numpy as np
import pandas as pd
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from ultralytics import YOLO
from backend.app.agents.slicing_inference import SlicedInferenceEngine
from backend.app.agents.damage_detection import DamageDetectionAgent
from backend.app.database import SessionLocal, Inspection, Building, DamageDetection, ConservationRecommendation, AuditLog
from backend.app.orchestrator import MasterOrchestrator

def box_iou(b1, b2):
    xA, yA = max(b1[0], b2[0]), max(b1[1], b2[1])
    xB, yB = min(b1[2], b2[2]), min(b1[3], b2[3])
    inter = max(0, xB - xA) * max(0, yB - yA)
    union = max(0, b1[2]-b1[0])*max(0, b1[3]-b1[1]) + max(0, b2[2]-b2[0])*max(0, b2[3]-b2[1]) - inter
    return inter / union if union > 0 else 0.0

def run_forensic_audit():
    print("=" * 80)
    print("STARTING NAJDIYAH 8 FULL FORENSIC INVESTIGATION")
    print("=" * 80)
    
    project_root = Path(r"C:\Users\sdfra\Desktop\byader\najdiyah-8")
    dataset_root = Path(r"C:\Users\sdfra\Desktop\byader\data\najdiyah_turaif_v2\03_task_datasets\task3_yolo_element_detection")
    test_img_dir = dataset_root / "images" / "test"
    test_lbl_dir = dataset_root / "labels" / "test"
    v2_weights = project_root / "backend" / "models" / "experimental" / "najdiyah_heritage_yolo_v2_exp.pt"
    
    out_dir = project_root / "data" / "audit" / "forensic_investigation"
    crops_dir = out_dir / "error_crops"
    crops_dir.mkdir(parents=True, exist_ok=True)
    
    # --- PART 1: DETAILED VISUAL ERROR EXTRACTION ---
    error_csv = out_dir / "error_analysis.csv"
    if error_csv.exists():
        print(f"\n[PART 1] Loaded existing {error_csv}...")
        df_errors = pd.read_csv(error_csv)
    else:
        print("\n[PART 1] error_analysis.csv not found, please check.")
        return

    print(f"Recorded {len(df_errors)} total error instances (FP + FN) across all configs in error_analysis.csv")

    # Failure category distribution
    print("\nFailure Categories Breakdown for False Positives in BASEERAH Hybrid Complete:")
    c4_fps = df_errors[(df_errors["Configuration"] == "Cfg4_BASEERAH_Complete") & (df_errors["Error_Type"].str.contains("Positive"))]
    print(c4_fps["Failure_Category"].value_counts().to_string())

    print("\nFailure Categories Breakdown for False Negatives in BASEERAH Hybrid Complete:")
    c4_fns = df_errors[(df_errors["Configuration"] == "Cfg4_BASEERAH_Complete") & (df_errors["Error_Type"].str.contains("Negative"))]
    print(c4_fns["Failure_Category"].value_counts().to_string())

    # --- PART 2: COMPREHENSIVE SOUND MUD WALL AUDIT ---
    sound_csv = out_dir / "sound_wall_audit_complete.csv"
    if sound_csv.exists():
        print(f"\n[PART 2] Loaded existing {sound_csv}...")
        df_sound_audit = pd.read_csv(sound_csv)
    else:
        print("\n[PART 2] Auditing All Available Sound Mud-Wall Images Across the Project...")
        sound_wall_candidates = [
            {"path": project_root / "data/heritage_dataset/raw_images/diriyah_traditional_mud_facade_10.jpg", "desc": "High-Res Facade with Horizontal Mud Courses", "lighting": "Direct Sunlight", "texture": "Layered Mud Bedding"},
            {"path": project_root / "data/heritage_dataset/raw_images/diriyah_traditional_mud_facade_11.jpg", "desc": "High-Res Corner Wall with Stone Plinth", "lighting": "Direct Sunlight & Shadows", "texture": "Rough Mud-Plaster"},
            {"path": dataset_root / "images/test/yolo_turaif_0133.jpg", "desc": "Restored At-Turaif Wall (Standard 640px)", "lighting": "Golden Hour Sunlight", "texture": "Uniform Restored Plaster"},
            {"path": dataset_root / "images/test/yolo_turaif_0144.jpg", "desc": "Sound Mud Courtyard Wall (Standard 640px)", "lighting": "Even Daylight", "texture": "Smooth Traditional Finish"}
        ]
        yolo_model = YOLO(str(v2_weights))
        sliced_engine = SlicedInferenceEngine(str(v2_weights), tile_size=512, overlap_ratio=0.2, conf_threshold=0.015)
        baseerah_agent = DamageDetectionAgent(model_weights_path=str(v2_weights), model_version="v2_experimental")
        sound_audit_results = []
        for cand in sound_wall_candidates:
            p = cand["path"]
            if not p.exists(): continue
            img = cv2.imread(str(p))
            h, w = img.shape[:2]
            res1 = yolo_model.predict(img, imgsz=512, conf=0.015, verbose=False)[0]
            fp_std = sum(1 for b in res1.boxes if int(b.cls[0].cpu().numpy()) == 5)
            res2 = sliced_engine.infer(img)
            fp_sliced = sum(1 for d in res2["detections"] if d["class_id"] == 5)
            agent_res = baseerah_agent.process({"image_path": str(p)})
            fp_baseerah = sum(1 for d in agent_res["detections"] if d.get("damage_class") == "Cracks")
            is_sound = agent_res.get("is_sound_wall", False)
            sound_audit_results.append({
                "Image": p.name,
                "Resolution": f"{w}x{h}",
                "Resolution_Category": "High-Res (>2000px)" if max(w, h) > 1500 else "Standard (640px)",
                "Surface_Texture": cand["texture"],
                "Lighting_Condition": cand["lighting"],
                "FP_YOLO_Standard": fp_std,
                "FP_YOLO_Sliced": fp_sliced,
                "FP_BASEERAH_Complete": fp_baseerah,
                "BASEERAH_Verdict": "Sound Wall (سليم)" if is_sound else "Damaged (تالف)"
            })
        df_sound_audit = pd.DataFrame(sound_audit_results)
        df_sound_audit.to_csv(sound_csv, index=False, encoding="utf-8-sig")

    print("\nSound Wall Audit Results:")
    print(df_sound_audit.to_string(index=False))

    # --- PART 3: CODE INSPECTION OF ALL 6 AGENTS & DALEEL ALIAS ---
    print("\n[PART 3] Inspecting Agent Network Code and Aliases...")
    orch = MasterOrchestrator()
    print(f"Network Name: {orch.network_name}")
    print(f"Orchestrator Name: {orch.full_identity}")
    print("Agents in Network:")
    for a in orch.agents:
        info = a.get_info()
        print(f"  - [{info['arabic_name']} | {info['english_name']}] Role: {info['technical_role']} | Status: {info['execution_status']}")
    print(f"Alias check: orch.daleel is orch.itqan -> {orch.daleel is orch.itqan}")
    print(f"Alias check: orch.miyar is orch.rasd  -> {orch.miyar is orch.rasd}")
    print(f"Alias check: orch.wasl is orch.mizan  -> {orch.wasl is orch.mizan}")

    # --- PART 4: MULTI-IMAGE END-TO-END PIPELINE & DATABASE VERIFICATION ---
    print("\n[PART 4] Executing MasterOrchestrator on 3 Diverse Real Images...")
    db = SessionLocal()
    building = db.query(Building).first()
    if not building:
        building = Building(name="Salwa Palace", code="AT-001", district="At-Turaif", architectural_style="Najdi Classic")
        db.add(building)
        db.commit()

    test_images_for_pipeline = [
        {"path": dataset_root / "images/test/yolo_turaif_0129.jpg", "type": "Cracked Mud Wall"},
        {"path": dataset_root / "images/test/yolo_turaif_0133.jpg", "type": "Sound Mud Wall"},
        {"path": project_root / "data/heritage_dataset/raw_images/diriyah_traditional_mud_facade_01.jpg", "type": "Architectural Palace Facade"}
    ]

    pipeline_results = []
    for item in test_images_for_pipeline:
        img_p = item["path"]
        if not img_p.exists(): continue
        
        insp_code = f"INSP-FORENSIC-{int(time.time())}-{img_p.stem[-4:]}"
        insp = Inspection(
            building_id=building.id,
            inspection_code=insp_code,
            original_image_path=str(img_p),
            status="Uploaded"
        )
        db.add(insp)
        db.commit()
        
        t0 = time.time()
        res = orch.run_pipeline(insp.id, db)
        dur = round(time.time() - t0, 2)
        
        # Verify DB rows
        detections_count = db.query(DamageDetection).filter(DamageDetection.inspection_id == insp.id).count()
        recs_count = db.query(ConservationRecommendation).filter(ConservationRecommendation.inspection_id == insp.id).count()
        logs_count = db.query(AuditLog).filter(AuditLog.action.contains(insp_code)).count()
        
        pipeline_results.append({
            "Inspection_Code": insp_code,
            "Image": img_p.name,
            "Image_Type": item["type"],
            "Final_Status": insp.status,
            "Duration_sec": dur,
            "Detections_Recorded_in_DB": detections_count,
            "Recommendations_Recorded_in_DB": recs_count,
            "Audit_Logs_Count": logs_count,
            "Building_Class": res.get("building_analysis", {}).get("primary_classification", "Najdi Earthen Structure")
        })
        print(f"Completed {insp_code} for {img_p.name}: Status={insp.status}, DB Detections={detections_count}, Recs={recs_count}, Duration={dur}s")

    db.close()
    
    df_pipe = pd.DataFrame(pipeline_results)
    df_pipe.to_csv(out_dir / "pipeline_multi_image_verification.csv", index=False, encoding="utf-8-sig")
    print("\nMulti-Image Pipeline Verification Table:")
    print(df_pipe.to_string(index=False))

    print("\n" + "=" * 80)
    print("ALL FORENSIC AUDIT MEASUREMENTS SUCCESSFULLY EXECUTED AND STORED!")
    print("=" * 80)

if __name__ == "__main__":
    run_forensic_audit()
