"""
Najdiyah 8 - Stabilization & Post-Remediation Verification Suite
Tests:
1. Independent unit tests for all 6 specialized agents.
2. Integrated MasterOrchestrator pipeline execution.
3. 4-way post-remediation benchmark on 16 Blind Test images (Confusion Matrices, Precision, Recall, F1).
4. Sound mud-wall audit (Standard 640px vs High-Res >2000px).
5. Directional crack sensitivity tests (Horizontal, Vertical, Diagonal).
"""

import sys
import os
import json
import time
from pathlib import Path
import cv2
import numpy as np
import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from ultralytics import YOLO
from backend.app.agents.rasd import RasdAgent
from backend.app.agents.privacy_protection import SitrAgent
from backend.app.agents.damage_detection import DamageDetectionAgent
from backend.app.agents.mizan import MizanAgent
from backend.app.agents.conservation_knowledge import RiwaqAgent
from backend.app.agents.itqan import ItqanAgent
from backend.app.agents.slicing_inference import SlicedInferenceEngine
from backend.app.orchestrator import MasterOrchestrator
from backend.app.database import SessionLocal, Inspection, Building, DamageDetection, ConservationRecommendation

def box_iou(b1, b2):
    xA, yA = max(b1[0], b2[0]), max(b1[1], b2[1])
    xB, yB = min(b1[2], b2[2]), min(b1[3], b2[3])
    inter = max(0.0, xB - xA) * max(0.0, yB - yA)
    union = max(0.0, (b1[2]-b1[0])*(b1[3]-b1[1])) + max(0.0, (b2[2]-b2[0])*(b2[3]-b2[1])) - inter
    return inter / union if union > 0 else 0.0

def run_suite():
    print("=" * 80)
    print("NAJDIYAH 8 — POST-REMEDIATION STABILIZATION & BENCHMARK SUITE")
    print("=" * 80)

    project_root = Path(r"C:\Users\sdfra\Desktop\byader\najdiyah-8")
    dataset_root = Path(r"C:\Users\sdfra\Desktop\byader\data\najdiyah_turaif_v2\03_task_datasets\task3_yolo_element_detection")
    test_img_dir = dataset_root / "images" / "test"
    test_lbl_dir = dataset_root / "labels" / "test"
    v2_weights = project_root / "backend" / "models" / "experimental" / "najdiyah_heritage_yolo_v2_exp.pt"
    
    out_dir = project_root / "data" / "audit" / "stabilization_verification"
    out_dir.mkdir(parents=True, exist_ok=True)

    # -----------------------------------------------------------------
    # STEP 1: INDEPENDENT UNIT TESTING OF THE SIX AGENTS
    # -----------------------------------------------------------------
    print("\n[STEP 1] Testing the Six Specialized Agents Independently...")
    test_sample_img = test_img_dir / "yolo_turaif_0129.jpg"
    assert test_sample_img.exists(), f"Sample image {test_sample_img} not found"

    agent_status = {}

    # 1. RASD
    try:
        rasd = RasdAgent()
        q_res = rasd.assess_quality({"privacy_image_path": str(test_sample_img)})
        assert q_res.get("status") == "Success"
        agent_status["RASD"] = {"status": "PASS", "score": q_res["quality_analysis"]["score"]}
        print(f"  ✓ RASD (Field Intake & Quality): PASS (Score: {q_res['quality_analysis']['score']})")
    except Exception as e:
        agent_status["RASD"] = {"status": "FAIL", "error": str(e)}
        print(f"  ✗ RASD FAIL: {e}")

    # 2. SITR
    try:
        sitr = SitrAgent()
        s_res = sitr.process({"image_path": str(test_sample_img)})
        assert s_res.get("status") == "Success"
        agent_status["SITR"] = {"status": "PASS", "privacy_path": bool(s_res.get("privacy_image_path"))}
        print(f"  ✓ SITR (Privacy Protection): PASS (Anonymized output created)")
    except Exception as e:
        agent_status["SITR"] = {"status": "FAIL", "error": str(e)}
        print(f"  ✗ SITR FAIL: {e}")

    # 3. BASEERAH
    try:
        baseerah = DamageDetectionAgent(model_weights_path=str(v2_weights), model_version="v2_experimental")
        b_res = baseerah.process({"image_path": str(test_sample_img)})
        assert b_res.get("status") == "Success"
        assert "supervised_detections" in b_res
        assert "visual_candidates" in b_res
        assert all(d["is_supervised_ai"] is True for d in b_res["supervised_detections"])
        assert all(d["is_supervised_ai"] is False for d in b_res["visual_candidates"])
        agent_status["BASEERAH"] = {
            "status": "PASS",
            "supervised_count": len(b_res["supervised_detections"]),
            "candidate_count": len(b_res["visual_candidates"]),
            "is_sound_wall": b_res["is_sound_wall"]
        }
        print(f"  ✓ BASEERAH (Damage Detection - Refactored): PASS (Supervised: {len(b_res['supervised_detections'])}, Candidates: {len(b_res['visual_candidates'])})")
    except Exception as e:
        agent_status["BASEERAH"] = {"status": "FAIL", "error": str(e)}
        print(f"  ✗ BASEERAH FAIL: {e}")

    # 4. MIZAN
    try:
        mizan = MizanAgent()
        m_res = mizan.analyze_damage({"detections": b_res["detections"]})
        assert m_res.get("status") == "Success"
        assert len(m_res["analyzed_detections"]) == len(b_res["detections"])
        agent_status["MIZAN"] = {
            "status": "PASS",
            "total_area_pct": m_res["aggregate_metrics"]["total_affected_area_percentage"]
        }
        print(f"  ✓ MIZAN (Damage Severity & Metrics): PASS (Analyzed {len(m_res['analyzed_detections'])} items)")
    except Exception as e:
        agent_status["MIZAN"] = {"status": "FAIL", "error": str(e)}
        print(f"  ✗ MIZAN FAIL: {e}")

    # 5. RIWAQ
    try:
        riwaq = RiwaqAgent()
        r_res = riwaq.process({"analyzed_detections": m_res["analyzed_detections"]})
        assert r_res.get("status") == "Success"
        agent_status["RIWAQ"] = {
            "status": "PASS",
            "recommendations_count": len(r_res["recommendations"]),
            "intervention_level": r_res.get("recommended_intervention_level")
        }
        print(f"  ✓ RIWAQ (Conservation Knowledge RAG): PASS ({len(r_res['recommendations'])} UNESCO/Diriyah protocols retrieved)")
    except Exception as e:
        agent_status["RIWAQ"] = {"status": "FAIL", "error": str(e)}
        print(f"  ✗ RIWAQ FAIL: {e}")

    # 6. ITQAN
    try:
        itqan = ItqanAgent()
        schematic = itqan.generate_facade_schematic(
            building_code="AT-001",
            facade_name="Salwa Courtyard",
            detections=m_res["analyzed_detections"]
        )
        assert schematic.get("facade_name") == "Salwa Courtyard"
        agent_status["ITQAN"] = {"status": "PASS", "zones_count": len(schematic.get("elevation_zones", []))}
        print(f"  ✓ ITQAN (Specialist Review & Mapping): PASS (Facade Elevation Schematic generated)")
    except Exception as e:
        agent_status["ITQAN"] = {"status": "FAIL", "error": str(e)}
        print(f"  ✗ ITQAN FAIL: {e}")

    with open(out_dir / "agents_unit_test_results.json", "w", encoding="utf-8") as f:
        json.dump(agent_status, f, indent=2, ensure_ascii=False)

    # -----------------------------------------------------------------
    # STEP 2: LOAD GROUND TRUTH FOR 16 BLIND TEST IMAGES
    # -----------------------------------------------------------------
    print("\n[STEP 2] Loading Ground Truth for 16 Blind Test Images...")
    test_imgs = sorted(list(test_img_dir.glob("*.jpg")))
    gts = {}
    total_horizontal = 0
    total_vertical = 0
    total_diagonal = 0

    for p in test_imgs:
        stem = p.stem
        lbl_p = test_lbl_dir / f"{stem}.txt"
        img = cv2.imread(str(p))
        h, w = img.shape[:2]
        cracks = []
        foundations = []
        if lbl_p.exists():
            for line in lbl_p.read_text().strip().split("\n"):
                if not line.strip(): continue
                parts = line.split()
                cid = int(parts[0])
                cx, cy, bw, bh = map(float, parts[1:])
                box = [(cx-bw/2)*w, (cy-bh/2)*h, (cx+bw/2)*w, (cy+bh/2)*h]
                if cid == 5:
                    # Categorize crack orientation
                    pw = bw * w
                    ph = bh * h
                    if pw > 2.0 * ph:
                        orientation = "horizontal"
                        total_horizontal += 1
                    elif ph > 2.0 * pw:
                        orientation = "vertical"
                        total_vertical += 1
                    else:
                        orientation = "diagonal"
                        total_diagonal += 1
                    cracks.append({"box": box, "orientation": orientation, "matched": False})
                elif cid == 2:
                    foundations.append(box)
        gts[stem] = {"shape": (h, w), "cracks": cracks, "foundations": foundations, "img": img}

    total_gt = sum(len(gts[s]["cracks"]) for s in gts)
    print(f"  -> Total Ground Truth Cracks: {total_gt} (Horizontal: {total_horizontal}, Vertical: {total_vertical}, Diagonal: {total_diagonal})")

    # -----------------------------------------------------------------
    # STEP 3: BENCHMARK THE POST-REMEDIATION CONFIGURATIONS
    # -----------------------------------------------------------------
    print("\n[STEP 3] Benchmarking Post-Remediation Damage Detection Configurations...")
    yolo_model = YOLO(str(v2_weights))
    fixed_sliced_engine = SlicedInferenceEngine(str(v2_weights), tile_size=512, overlap_ratio=0.2, conf_threshold=0.015, iou_threshold=0.25)
    refactored_baseerah = DamageDetectionAgent(model_weights_path=str(v2_weights), model_version="v2_experimental")

    bench_configs = [
        "1. YOLO V2 Standard (Production Baseline)",
        "2. YOLO V2 + Fixed Sliced (NMS=0.25, imgsz=512)",
        "3. BASEERAH Supervised AI Track (Separated)",
        "4. BASEERAH Supervised + Flagged Review Layer"
    ]

    metrics = {c: {"tp": 0, "fp": 0, "fn": 0, "pred": 0, "orientations": {"horizontal": 0, "vertical": 0, "diagonal": 0}} for c in bench_configs}

    iou_th = 0.25

    for p in test_imgs:
        stem = p.stem
        img = gts[stem]["img"]
        h, w = gts[stem]["shape"]
        gt_cracks = gts[stem]["cracks"]

        # Cfg 1: Standard YOLO V2
        res1 = yolo_model.predict(img, imgsz=512, conf=0.015, device="cpu", verbose=False)[0]
        preds1 = [b.xyxy[0].cpu().numpy().tolist() for b in res1.boxes if int(b.cls[0].cpu().numpy()) == 5]

        # Cfg 2: Fixed Sliced Inference Engine
        res2 = fixed_sliced_engine.infer(img)
        preds2 = [d["bbox_xyxy"] for d in res2["detections"] if d["class_id"] == 5]

        # Cfg 3: BASEERAH Supervised AI Track (separated from heuristic morphology)
        agent_out = refactored_baseerah.process({"image_path": str(p), "use_slicing": False})
        preds3 = [[d["bbox"][0], d["bbox"][1], d["bbox"][0]+d["bbox"][2], d["bbox"][1]+d["bbox"][3]] for d in agent_out["supervised_detections"]]

        # Cfg 4: BASEERAH Supervised + Sliced with Specialist Review Flagging
        agent_out_slicing = refactored_baseerah.process({"image_path": str(p), "use_slicing": True})
        preds4 = [[d["bbox"][0], d["bbox"][1], d["bbox"][0]+d["bbox"][2], d["bbox"][1]+d["bbox"][3]] for d in agent_out_slicing["supervised_detections"]]

        cfg_map = {
            "1. YOLO V2 Standard (Production Baseline)": preds1,
            "2. YOLO V2 + Fixed Sliced (NMS=0.25, imgsz=512)": preds2,
            "3. BASEERAH Supervised AI Track (Separated)": preds3,
            "4. BASEERAH Supervised + Flagged Review Layer": preds4
        }

        for c_name, p_boxes in cfg_map.items():
            metrics[c_name]["pred"] += len(p_boxes)
            matched_gt = set()
            matched_pred = set()

            for p_idx, pb in enumerate(p_boxes):
                best_iou, best_g = 0.0, -1
                for g_idx, g_entry in enumerate(gt_cracks):
                    if g_idx in matched_gt: continue
                    iou = box_iou(pb, g_entry["box"])
                    if iou > best_iou:
                        best_iou = iou
                        best_g = g_idx
                if best_iou >= iou_th and best_g != -1:
                    matched_gt.add(best_g)
                    matched_pred.add(p_idx)
                    orient = gt_cracks[best_g]["orientation"]
                    metrics[c_name]["orientations"][orient] += 1

            tp = len(matched_gt)
            fp = len(p_boxes) - len(matched_pred)
            fn = len(gt_cracks) - len(matched_gt)

            metrics[c_name]["tp"] += tp
            metrics[c_name]["fp"] += fp
            metrics[c_name]["fn"] += fn

    summary_rows = []
    for c_name in bench_configs:
        m = metrics[c_name]
        tp, fp, fn = m["tp"], m["fp"], m["fn"]
        prec = round((tp / (tp + fp) * 100), 2) if (tp + fp) > 0 else 0.0
        rec = round((tp / (tp + fn) * 100), 2) if (tp + fn) > 0 else 0.0
        f1 = round((2 * prec * rec / (prec + rec)), 2) if (prec + rec) > 0 else 0.0
        
        summary_rows.append({
            "Configuration": c_name,
            "Ground_Truth": total_gt,
            "Predictions": m["pred"],
            "TP": tp,
            "FP": fp,
            "FN": fn,
            "Precision_pct": prec,
            "Recall_pct": rec,
            "F1_Score_pct": f1,
            "Horizontal_TP": m["orientations"]["horizontal"],
            "Vertical_TP": m["orientations"]["vertical"],
            "Diagonal_TP": m["orientations"]["diagonal"]
        })

    df_summary = pd.DataFrame(summary_rows)
    df_summary.to_csv(out_dir / "post_remediation_benchmark_summary.csv", index=False)
    print("\nPost-Remediation Benchmark Performance Matrix:")
    print(df_summary.to_string(index=False))

    # -----------------------------------------------------------------
    # STEP 4: SOUND MUD-WALL FALSE ALARM AUDIT (POST-REMEDIATION)
    # -----------------------------------------------------------------
    print("\n[STEP 4] Auditing Sound Mud-Wall False Alarms (Post-Remediation)...")
    sound_samples = [
        {"path": dataset_root / "images/test/yolo_turaif_0133.jpg", "category": "Standard (640px)"},
        {"path": dataset_root / "images/test/yolo_turaif_0144.jpg", "category": "Standard (640px)"},
        {"path": project_root / "data/heritage_dataset/raw_images/diriyah_traditional_mud_facade_10.jpg", "category": "High-Res (>2000px)"},
        {"path": project_root / "data/heritage_dataset/raw_images/diriyah_traditional_mud_facade_11.jpg", "category": "High-Res (>2000px)"}
    ]

    sound_audit = []
    for s in sound_samples:
        p = s["path"]
        if not p.exists(): continue
        img = cv2.imread(str(p))
        h, w = img.shape[:2]

        # 1. YOLO V2 Standard
        r1 = yolo_model.predict(img, imgsz=512, conf=0.015, device="cpu", verbose=False)[0]
        fp_std = sum(1 for b in r1.boxes if int(b.cls[0].item()) == 5)

        # 2. Refactored BASEERAH Supervised AI Track
        res_baseerah = refactored_baseerah.process({"image_path": str(p), "use_slicing": False})
        fp_baseerah_supervised = len(res_baseerah["supervised_detections"])
        heuristic_candidates_count = len(res_baseerah["visual_candidates"])
        is_sound_judged = res_baseerah["is_sound_wall"]

        sound_audit.append({
            "Image": p.name,
            "Resolution": f"{w}x{h}",
            "Category": s["category"],
            "FP_YOLO_Standard": fp_std,
            "FP_BASEERAH_Supervised_AI": fp_baseerah_supervised,
            "Heuristic_Candidates_Isolated": heuristic_candidates_count,
            "Classified_Sound_Wall": is_sound_judged
        })

    df_sound = pd.DataFrame(sound_audit)
    df_sound.to_csv(out_dir / "sound_wall_post_remediation_audit.csv", index=False)
    print("\nSound Wall Audit Results:")
    print(df_sound.to_string(index=False))

    # -----------------------------------------------------------------
    # STEP 5: ORCHESTRATOR END-TO-END PIPELINE & DATABASE INTEGRATION
    # -----------------------------------------------------------------
    print("\n[STEP 5] Verifying Full MasterOrchestrator Pipeline into Database...")
    db = SessionLocal()
    b = db.query(Building).first()
    if not b:
        b = Building(name="Salwa Palace", code="AT-001", district="At-Turaif", architectural_style="Classic Najdi")
        db.add(b)
        db.commit()

    insp_code = f"INSP-STAB-{int(time.time())}"
    insp = Inspection(
        building_id=b.id,
        inspection_code=insp_code,
        original_image_path=str(test_sample_img),
        status="Uploaded"
    )
    db.add(insp)
    db.commit()

    orch = MasterOrchestrator()
    t0 = time.time()
    orch_res = orch.run_pipeline(insp.id, db)
    pipe_duration = round(time.time() - t0, 2)

    db_dets = db.query(DamageDetection).filter(DamageDetection.inspection_id == insp.id).all()
    db_recs = db.query(ConservationRecommendation).filter(ConservationRecommendation.inspection_id == insp.id).all()

    pipeline_verification = {
        "inspection_code": insp_code,
        "final_status": insp.status,
        "duration_sec": pipe_duration,
        "database_detections_stored": len(db_dets),
        "database_recommendations_stored": len(db_recs),
        "sample_detection_specialist_notes": db_dets[0].specialist_notes if db_dets else "N/A",
        "sample_area_pct": db_dets[0].affected_area_percentage if db_dets else 0.0
    }

    with open(out_dir / "pipeline_verification.json", "w", encoding="utf-8") as f:
        json.dump(pipeline_verification, f, indent=2, ensure_ascii=False)

    print(f"  ✓ MasterOrchestrator Pipeline Executed: Status={insp.status}, DB Detections={len(db_dets)}, Recs={len(db_recs)}, Duration={pipe_duration}s")
    print(f"  ✓ Specialist Provenance Note in DB: {pipeline_verification['sample_detection_specialist_notes']}")

    db.close()
    print("\n" + "=" * 80)
    print("ALL VERIFICATIONS AND COMPARATIVE BENCHMARKS COMPLETED!")
    print("=" * 80)

if __name__ == "__main__":
    run_suite()
