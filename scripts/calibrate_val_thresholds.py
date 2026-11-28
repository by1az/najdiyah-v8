"""
Najdiyah 8 - Validation Set Confidence Threshold Calibration
Strictly uses ONLY the Validation Split (28 images, 125 instances) to find the optimal F1 threshold per class.
Never touches or evaluates on the Blind Test set.
"""

from pathlib import Path
import json
import cv2
import numpy as np
from ultralytics import YOLO

def box_iou(b1, b2):
    xA, yA = max(b1[0], b2[0]), max(b1[1], b2[1])
    xB, yB = min(b1[2], b2[2]), min(b1[3], b2[3])
    inter = max(0, xB - xA) * max(0, yB - yA)
    union = (b1[2]-b1[0])*(b1[3]-b1[1]) + (b2[2]-b2[0])*(b2[3]-b2[1]) - inter
    return inter / union if union > 0 else 0.0

def run_calibration():
    classes = [
        "triangular_window",   # 0
        "najdi_wooden_door",   # 1
        "stone_foundation",    # 2
        "crenel_battlement",   # 3
        "gypsum_decor",        # 4
        "structural_crack"     # 5
    ]
    val_img_dir = Path(r"C:\Users\sdfra\Desktop\byader\data\najdiyah_turaif_v2\03_task_datasets\task3_yolo_element_detection\images\val")
    val_lbl_dir = Path(r"C:\Users\sdfra\Desktop\byader\data\najdiyah_turaif_v2\03_task_datasets\task3_yolo_element_detection\labels\val")

    model = YOLO("backend/models/experimental/najdiyah_heritage_yolo_v2_exp.pt")
    val_imgs = sorted(list(val_img_dir.glob("*.jpg")))

    print(f"Loading ground truth for {len(val_imgs)} validation images...")
    val_gts = {}
    for p in val_imgs:
        stem = p.stem
        lbl_p = val_lbl_dir / f"{stem}.txt"
        img = cv2.imread(str(p))
        h, w = img.shape[:2]
        boxes = []
        if lbl_p.exists():
            for line in lbl_p.read_text().strip().split("\n"):
                if not line.strip(): continue
                parts = line.split()
                cid = int(parts[0])
                cx, cy, bw, bh = map(float, parts[1:])
                boxes.append({"cls": cid, "box": [(cx-bw/2)*w, (cy-bh/2)*h, (cx+bw/2)*w, (cy+bh/2)*h]})
        val_gts[stem] = {"shape": (h, w), "boxes": boxes}

    print("Running initial validation cache at conf=0.005...")
    val_preds = {}
    for p in val_imgs:
        stem = p.stem
        img = cv2.imread(str(p))
        res = model.predict(img, imgsz=512, conf=0.005, device="cpu", verbose=False)[0]
        boxes = []
        for b in res.boxes:
            boxes.append({
                "cls": int(b.cls[0].cpu().numpy()),
                "conf": float(b.conf[0].cpu().numpy()),
                "box": b.xyxy[0].cpu().numpy().tolist()
            })
        val_preds[stem] = boxes

    th_range = [0.005, 0.01, 0.015, 0.02, 0.025, 0.03, 0.04, 0.05, 0.08, 0.10, 0.12, 0.15, 0.20, 0.25, 0.30, 0.40, 0.50]

    optimal_thresholds = {}

    for cid in [2, 3, 4, 5]:
        cname = classes[cid]
        best_f1 = -1.0
        best_th = 0.0
        best_metrics = {}
        
        print(f"\n=======================================================")
        print(f"Sweeping Class {cid}: {cname} (Validation Set ONLY)")
        print(f"=======================================================")
        gt_total = sum(len([b for b in val_gts[s]["boxes"] if b["cls"] == cid]) for s in val_gts)
        
        for th in th_range:
            tp, fp, fn = 0, 0, 0
            for stem in val_imgs:
                s = stem.stem
                gt_c = [b["box"] for b in val_gts[s]["boxes"] if b["cls"] == cid]
                pred_c = [b["box"] for b in val_preds[s] if b["cls"] == cid and b["conf"] >= th]
                
                matched_gt = set()
                matched_pred = set()
                for p_idx, pb in enumerate(pred_c):
                    best_iou, best_g = 0.0, -1
                    for g_idx, gb in enumerate(gt_c):
                        if g_idx in matched_gt: continue
                        iou = box_iou(pb, gb)
                        if iou > best_iou:
                            best_iou, best_g = iou, g_idx
                    if best_iou >= 0.25 and best_g != -1:
                        matched_gt.add(best_g)
                        matched_pred.add(p_idx)
                tp += len(matched_gt)
                fp += len(pred_c) - len(matched_pred)
                fn += len(gt_c) - len(matched_gt)
                
            p = tp / (tp + fp) if (tp + fp) > 0 else 0.0
            r = tp / (tp + fn) if (tp + fn) > 0 else 0.0
            f1 = 2 * p * r / (p + r) if (p + r) > 0 else 0.0
            
            if f1 > best_f1:
                best_f1 = f1
                best_th = th
                best_metrics = {
                    "precision": round(p * 100, 2),
                    "recall": round(r * 100, 2),
                    "f1": round(f1 * 100, 2),
                    "tp": tp,
                    "fp": fp,
                    "fn": fn,
                    "gt": gt_total
                }
            print(f"  th={th:0.3f} | Pred={tp+fp:3d} | TP={tp:2d}/{gt_total} | FP={fp:3d} | FN={fn:2d} | P={p*100:5.2f}% | R={r*100:5.2f}% | F1={f1*100:5.2f}%")
            
        optimal_thresholds[cname] = {
            "class_id": cid,
            "optimal_threshold": best_th,
            "val_metrics": best_metrics
        }
        print(f"\n>> OPTIMAL FOR {cname} ON VAL:")
        print(f"   Threshold: {best_th:.3f}")
        print(f"   Val Precision: {best_metrics['precision']}%")
        print(f"   Val Recall:    {best_metrics['recall']}%")
        print(f"   Val F1-Score:  {best_metrics['f1']}%")
        print(f"   (TP={best_metrics['tp']}/{best_metrics['gt']}, FP={best_metrics['fp']}, FN={best_metrics['fn']})")

    # Add untrained classes
    optimal_thresholds["triangular_window"] = {"class_id": 0, "optimal_threshold": 0.25, "val_metrics": "Untrained (0 samples)"}
    optimal_thresholds["najdi_wooden_door"] = {"class_id": 1, "optimal_threshold": 0.25, "val_metrics": "Untrained (0 samples)"}

    out_json = Path(r"C:\Users\sdfra\Desktop\byader\najdiyah-8\data\audit\v2_final_evaluation\calibrated_val_thresholds.json")
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(optimal_thresholds, f, indent=2)
    print(f"\nSaved optimal thresholds strictly derived from Validation Set to {out_json}")

if __name__ == "__main__":
    run_calibration()
