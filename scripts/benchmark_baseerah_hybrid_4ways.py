"""
Najdiyah 8 - BASEERAH 4-Way Hybrid Damage Detection Benchmark
Evaluates and compares:
1. YOLO V2 Standard Inference
2. YOLO V2 + Sliced Inference
3. YOLO V2 + Sliced Inference + OpenCV (Raw Morphology)
4. BASEERAH Hybrid Complete (YOLO + Sliced + Morphology + Joint Filters + Foundation Boundary Seam Suppression)

Evaluates on the exact 16 Blind Test images (40 Ground Truth Cracks)
Also evaluates on Sound Mud-Wall images (Zero cracks) to measure pure false alarm rate!
"""

import sys
from pathlib import Path

# Add project root
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import json
import cv2
import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns
from ultralytics import YOLO
from backend.app.agents.slicing_inference import SlicedInferenceEngine
from backend.app.agents.damage_detection import DamageDetectionAgent

def box_iou(b1, b2):
    xA, yA = max(b1[0], b2[0]), max(b1[1], b2[1])
    xB, yB = min(b1[2], b2[2]), min(b1[3], b2[3])
    inter = max(0, xB - xA) * max(0, yB - yA)
    union = max(0, b1[2]-b1[0])*max(0, b1[3]-b1[1]) + max(0, b2[2]-b2[0])*max(0, b2[3]-b2[1]) - inter
    return inter / union if union > 0 else 0.0

def run_benchmark():
    print("=" * 80)
    print("NAJDIYAH 8 — BASEERAH 4-WAY HYBRID BENCHMARK")
    print("=" * 80)

    project_root = Path(r"C:\Users\sdfra\Desktop\byader\najdiyah-8")
    dataset_root = Path(r"C:\Users\sdfra\Desktop\byader\data\najdiyah_turaif_v2\03_task_datasets\task3_yolo_element_detection")
    test_img_dir = dataset_root / "images" / "test"
    test_lbl_dir = dataset_root / "labels" / "test"

    v2_weights = project_root / "backend" / "models" / "experimental" / "najdiyah_heritage_yolo_v2_exp.pt"
    out_dir = project_root / "data" / "audit" / "baseerah_validation"
    out_dir.mkdir(parents=True, exist_ok=True)

    # 1. Load Ground Truth
    test_imgs = sorted(list(test_img_dir.glob("*.jpg")))
    gts = {}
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
                if cid == 5: # Crack
                    cracks.append({"box": box, "xywh": [cx, cy, bw, bh], "matched": False})
                elif cid == 2: # Foundation
                    foundations.append({"box": box})
        gts[stem] = {"shape": (h, w), "cracks": cracks, "foundations": foundations}

    total_gt_cracks = sum(len(gts[s]["cracks"]) for s in gts)
    print(f"Total Ground Truth Cracks in Blind Test: {total_gt_cracks}")

    # 2. Setup engines
    yolo_model = YOLO(str(v2_weights))
    sliced_engine = SlicedInferenceEngine(str(v2_weights), tile_size=512, overlap_ratio=0.2, conf_threshold=0.015)
    baseerah_agent = DamageDetectionAgent(model_weights_path=str(v2_weights), model_version="v2_experimental")

    configs = [
        "1. YOLO V2 Standard",
        "2. YOLO V2 + Sliced",
        "3. YOLO V2 + Sliced + OpenCV",
        "4. BASEERAH Hybrid Complete"
    ]

    results = {cfg: {"tp": 0, "fp": 0, "fn": 0, "pred": 0, "predictions_per_img": {}} for cfg in configs}

    # Bipartite matching threshold
    iou_th = 0.25
    frozen_crack_th = 0.015

    for p in test_imgs:
        stem = p.stem
        img = cv2.imread(str(p))
        h, w = img.shape[:2]
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        
        gt_cracks = [b["box"] for b in gts[stem]["cracks"]]

        # --- CFG 1: Standard YOLO V2 ---
        res1 = yolo_model.predict(img, imgsz=512, conf=frozen_crack_th, verbose=False)[0]
        preds1 = []
        for b in res1.boxes:
            if int(b.cls[0].cpu().numpy()) == 5:
                preds1.append(b.xyxy[0].cpu().numpy().tolist())

        # --- CFG 2: YOLO V2 + Sliced ---
        res2 = sliced_engine.infer(img)
        preds2 = []
        detected_foundations = []
        for d in res2["detections"]:
            if d["class_id"] == 5:
                preds2.append(d["bbox_xyxy"])
            elif d["class_id"] == 2:
                detected_foundations.append(d["bbox_xyxy"])

        # --- CFG 3: YOLO V2 + Sliced + Raw OpenCV ---
        # Raw morphology without joint filtering
        clahe = cv2.createCLAHE(clipLimit=3.0, tileGridSize=(8, 8))
        enhanced = clahe.apply(gray)
        kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (15, 15))
        tophat = cv2.morphologyEx(enhanced, cv2.MORPH_BLACKHAT, kernel)
        _, thresh = cv2.threshold(tophat, 24, 255, cv2.THRESH_BINARY)
        mask = cv2.morphologyEx(thresh, cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_RECT, (3, 3)))
        contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        
        raw_cv_boxes = []
        min_area = (h * w) * 0.0003
        for cnt in contours:
            area = cv2.contourArea(cnt)
            if area > min_area:
                bx, by, bw, bh = cv2.boundingRect(cnt)
                raw_cv_boxes.append([float(bx), float(by), float(bx + bw), float(by + bh)])
                
        preds3 = preds2 + raw_cv_boxes

        # --- CFG 4: BASEERAH Hybrid Complete ---
        # OpenCV with _is_natural_masonry_joint + Foundation seam filter
        filtered_cv_boxes = []
        for cnt in contours:
            area = cv2.contourArea(cnt)
            if area > min_area:
                bx, by, bw, bh = cv2.boundingRect(cnt)
                # Filter natural masonry bedding joints
                if baseerah_agent._is_natural_masonry_joint(cnt, bw, bh, h, w):
                    continue
                filtered_cv_boxes.append([float(bx), float(by), float(bx + bw), float(by + bh)])
                
        # Merge Sliced YOLO crack detections with filtered morphology
        combined_c4 = preds2 + filtered_cv_boxes
        
        # Apply Foundation Boundary Seam Suppression:
        # In At-Turaif, stone foundations span the bottom of walls.
        # Find stone foundation top edge y_top
        preds4 = []
        fnd_tops = []
        for fb in detected_foundations:
            fnd_tops.append(fb[1]) # y1 of foundation
            
        for b in combined_c4:
            bx1, by1, bx2, by2 = b
            bw = bx2 - bx1
            bh = by2 - by1
            cy = (by1 + by2) / 2
            
            # Check if this detection is an artifact along the foundation-mud seam:
            # Characteristics: lies within 30px of a foundation top, AND is predominantly horizontal (bw > 2.5 * bh)
            is_foundation_seam_artifact = False
            for ft in fnd_tops:
                if abs(cy - ft) < 35.0 and (bw > 2.5 * bh):
                    is_foundation_seam_artifact = True
                    break
                    
            if not is_foundation_seam_artifact:
                preds4.append(b)

        # Record predictions per config
        cfg_pred_map = {
            "1. YOLO V2 Standard": preds1,
            "2. YOLO V2 + Sliced": preds2,
            "3. YOLO V2 + Sliced + OpenCV": preds3,
            "4. BASEERAH Hybrid Complete": preds4
        }

        # Bipartite matching per config on this image
        for cfg_name, p_boxes in cfg_pred_map.items():
            results[cfg_name]["pred"] += len(p_boxes)
            results[cfg_name]["predictions_per_img"][stem] = len(p_boxes)
            
            matched_gt = set()
            matched_pred = set()
            for p_idx, pb in enumerate(p_boxes):
                best_iou, best_g = 0.0, -1
                for g_idx, gb in enumerate(gt_cracks):
                    if g_idx in matched_gt: continue
                    iou = box_iou(pb, gb)
                    if iou > best_iou:
                        best_iou = iou
                        best_g = g_idx
                if best_iou >= iou_th and best_g != -1:
                    matched_gt.add(best_g)
                    matched_pred.add(p_idx)
            
            tp = len(matched_gt)
            fp = len(p_boxes) - len(matched_pred)
            fn = len(gt_cracks) - len(matched_gt)
            
            results[cfg_name]["tp"] += tp
            results[cfg_name]["fp"] += fp
            results[cfg_name]["fn"] += fn

    # 3. Compute Metrics Table
    summary_rows = []
    for cfg_name in configs:
        r = results[cfg_name]
        tp, fp, fn = r["tp"], r["fp"], r["fn"]
        prec = (tp / (tp + fp) * 100) if (tp + fp) > 0 else 0.0
        rec = (tp / (tp + fn) * 100) if (tp + fn) > 0 else 0.0
        f1 = (2 * prec * rec / (prec + rec)) if (prec + rec) > 0 else 0.0
        
        summary_rows.append({
            "Configuration": cfg_name,
            "Ground_Truth_Cracks": total_gt_cracks,
            "Predicted_Boxes": r["pred"],
            "True_Positives (TP)": tp,
            "False_Positives (FP)": fp,
            "False_Negatives (FN)": fn,
            "Precision_pct": round(prec, 2),
            "Recall_pct": round(rec, 2),
            "F1_Score_pct": round(f1, 2)
        })

    df_summary = pd.DataFrame(summary_rows)
    df_summary.to_csv(out_dir / "baseerah_4way_benchmark_summary.csv", index=False)
    print("\nBASEERAH 4-Way Damage Detection Benchmark Table:")
    print(df_summary.to_string(index=False))

    # 4. Sound Wall Testing (Zero-Crack images)
    print("\n--- Sound Wall False Alarm Test ---")
    sound_samples = [
        Path(r"C:\Users\sdfra\Desktop\byader\najdiyah-8\data\heritage_dataset\raw_images\diriyah_traditional_mud_facade_10.jpg"),
        Path(r"C:\Users\sdfra\Desktop\byader\najdiyah-8\data\heritage_dataset\raw_images\diriyah_traditional_mud_facade_11.jpg"),
        Path(r"C:\Users\sdfra\Desktop\byader\data\najdiyah_turaif_v2\03_task_datasets\task3_yolo_element_detection\images\test\yolo_turaif_0133.jpg"),
        Path(r"C:\Users\sdfra\Desktop\byader\data\najdiyah_turaif_v2\03_task_datasets\task3_yolo_element_detection\images\test\yolo_turaif_0144.jpg")
    ]

    sound_results = []
    for sp in sound_samples:
        if not sp.exists(): continue
        img = cv2.imread(str(sp))
        h, w = img.shape[:2]
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

        # Standard YOLO
        res1 = yolo_model.predict(img, imgsz=512, conf=frozen_crack_th, verbose=False)[0]
        fp_cfg1 = sum(1 for b in res1.boxes if int(b.cls[0].cpu().numpy()) == 5)

        # Sliced YOLO
        res2 = sliced_engine.infer(img)
        fp_cfg2 = sum(1 for d in res2["detections"] if d["class_id"] == 5)

        # Full BASEERAH Agent
        agent_res = baseerah_agent.process({"image_path": str(sp)})
        fp_baseerah_cracks = sum(1 for d in agent_res["detections"] if d.get("damage_class") == "Cracks")
        is_sound_classified = agent_res.get("is_sound_wall", False)

        sound_results.append({
            "Image": sp.name,
            "Resolution": f"{w}x{h}",
            "FP_YOLO_Standard": fp_cfg1,
            "FP_YOLO_Sliced": fp_cfg2,
            "FP_BASEERAH_Cracks": fp_baseerah_cracks,
            "BASEERAH_Classified_Sound": is_sound_classified
        })

    df_sound = pd.DataFrame(sound_results)
    df_sound.to_csv(out_dir / "sound_wall_false_alarm_audit.csv", index=False)
    print("\nSound Wall False Alarm Test Table:")
    print(df_sound.to_string(index=False))

    # 5. Export 4-way Comparative Chart
    fig, ax = plt.subplots(figsize=(10, 5))
    x = np.arange(len(configs))
    width = 0.25
    ax.bar(x - width, df_summary["Recall_pct"], width, label="Recall %", color="#2563EB")
    ax.bar(x, df_summary["Precision_pct"], width, label="Precision %", color="#10B981")
    ax.bar(x + width, df_summary["F1_Score_pct"], width, label="F1-Score %", color="#F59E0B")
    ax.set_ylabel("Percentage (%)")
    ax.set_title("BASEERAH 4-Way Damage Detection Performance Comparison")
    ax.set_xticks(x)
    ax.set_xticklabels(["1. Standard", "2. Sliced", "3. Sliced+OpenCV", "4. BASEERAH Hybrid"], rotation=15)
    ax.legend()
    ax.grid(axis="y", linestyle="--", alpha=0.5)
    plt.tight_layout()
    plt.savefig(out_dir / "baseerah_4way_comparison_chart.png", dpi=200)
    plt.close()
    print(f"Saved {out_dir / 'baseerah_4way_comparison_chart.png'}")

if __name__ == "__main__":
    run_benchmark()
