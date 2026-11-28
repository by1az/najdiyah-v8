"""
Najdiyah 8 - Independent Blind-Test Set Evaluation
Evaluates:
1. Baseline Model (najdiyah_heritage_yolo.pt)
2. Experimental Model v2 (najdiyah_heritage_yolo_v2_exp.pt) - standard inference
3. Experimental Model v2 + Sliced Inference (SAHI-style tiling)
on the UNTOUCHED test split (16 images, 64 annotations).
"""

import os
import sys
import json
import time
from pathlib import Path

# Add project root to sys.path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import numpy as np
import cv2
import torch
from ultralytics import YOLO

def box_iou(b1, b2):
    # b: [x1, y1, x2, y2]
    xA = max(b1[0], b2[0])
    yA = max(b1[1], b2[1])
    xB = min(b1[2], b2[2])
    yB = min(b1[3], b2[3])
    inter = max(0, xB - xA) * max(0, yB - yA)
    area1 = (b1[2] - b1[0]) * (b1[3] - b1[1])
    area2 = (b2[2] - b2[0]) * (b2[3] - b2[1])
    union = area1 + area2 - inter
    return inter / union if union > 0 else 0

def evaluate_suite():
    test_img_dir = Path(r"C:\Users\sdfra\Desktop\byader\data\najdiyah_turaif_v2\03_task_datasets\task3_yolo_element_detection\images\test")
    test_lbl_dir = Path(r"C:\Users\sdfra\Desktop\byader\data\najdiyah_turaif_v2\03_task_datasets\task3_yolo_element_detection\labels\test")
    
    baseline_path = Path(r"C:\Users\sdfra\Desktop\byader\najdiyah-8\backend\models\najdiyah_heritage_yolo.pt")
    v2_exp_path = Path(r"C:\Users\sdfra\Desktop\byader\najdiyah-8\backend\models\experimental\najdiyah_heritage_yolo_v2_exp.pt")
    
    from backend.app.agents.slicing_inference import SlicedInferenceEngine
    
    # Load ground truths
    ground_truths = {}
    class_names = {
        0: "triangular_window",
        1: "najdi_wooden_door",
        2: "stone_foundation",
        3: "crenel_battlement",
        4: "gypsum_decor",
        5: "structural_crack"
    }
    
    test_files = sorted(list(test_img_dir.glob("*.jpg")))
    for img_p in test_files:
        stem = img_p.stem
        lbl_p = test_lbl_dir / f"{stem}.txt"
        img = cv2.imread(str(img_p))
        h, w = img.shape[:2]
        
        boxes = []
        if lbl_p.exists():
            for line in lbl_p.read_text().strip().split("\n"):
                if not line.strip():
                    continue
                parts = line.strip().split()
                cls_id = int(parts[0])
                cx, cy, bw, bh = map(float, parts[1:])
                x1 = (cx - bw / 2) * w
                y1 = (cy - bh / 2) * h
                x2 = (cx + bw / 2) * w
                y2 = (cy + bh / 2) * h
                boxes.append({
                    "cls": cls_id,
                    "box": [x1, y1, x2, y2]
                })
        ground_truths[stem] = {"shape": (h, w), "boxes": boxes}

    configs = [
        {"name": "Baseline (Deployed)", "path": baseline_path, "sliced": False, "conf": 0.15},
        {"name": "Experimental v2 (Standard)", "path": v2_exp_path, "sliced": False, "conf": 0.15},
        {"name": "Experimental v2 (Sliced)", "path": v2_exp_path, "sliced": True, "conf": 0.15}
    ]
    
    results = {}
    
    for cfg in configs:
        name = cfg["name"]
        print(f"\n--- Evaluating {name} ---")
        
        if not cfg["path"].exists():
            print(f"Skipping {name}: model file not found at {cfg['path']}")
            continue
            
        if cfg["sliced"]:
            engine = SlicedInferenceEngine(str(cfg["path"]), tile_size=512, overlap_ratio=0.2, conf_threshold=cfg["conf"])
        else:
            model = YOLO(str(cfg["path"]))
            
        times = []
        
        # Per class stats: {cls: {"tp": 0, "fp": 0, "fn": 0}}
        cls_stats = {c: {"tp": 0, "fp": 0, "fn": 0, "gt": 0, "pred": 0} for c in class_names}
        
        for img_p in test_files:
            stem = img_p.stem
            gt_data = ground_truths[stem]
            h, w = gt_data["shape"]
            img = cv2.imread(str(img_p))
            
            t0 = time.time()
            if cfg["sliced"]:
                res = engine.infer(img)
                preds = [{"cls": d["class_id"], "conf": d["confidence"], "box": d["bbox_xyxy"]} for d in res["detections"]]
            else:
                raw_res = model.predict(img, conf=cfg["conf"], verbose=False)[0]
                preds = []
                for box in raw_res.boxes:
                    preds.append({
                        "cls": int(box.cls[0].cpu().numpy()),
                        "conf": float(box.conf[0].cpu().numpy()),
                        "box": box.xyxy[0].cpu().numpy().tolist()
                    })
            dt = (time.time() - t0) * 1000
            times.append(dt)
            
            # Match per class with IoU >= 0.25 (typical for thin cracks)
            for c in class_names:
                gt_c = [b["box"] for b in gt_data["boxes"] if b["cls"] == c]
                pred_c = [b["box"] for b in preds if b["cls"] == c]
                
                cls_stats[c]["gt"] += len(gt_c)
                cls_stats[c]["pred"] += len(pred_c)
                
                matched_gt = set()
                matched_pred = set()
                
                for p_idx, pb in enumerate(pred_c):
                    best_iou = 0
                    best_g = -1
                    for g_idx, gb in enumerate(gt_c):
                        if g_idx in matched_gt:
                            continue
                        iou = box_iou(pb, gb)
                        if iou > best_iou:
                            best_iou = iou
                            best_g = g_idx
                    if best_iou >= 0.25 and best_g != -1:
                        matched_gt.add(best_g)
                        matched_pred.add(p_idx)
                        
                tp = len(matched_gt)
                fp = len(pred_c) - len(matched_pred)
                fn = len(gt_c) - len(matched_gt)
                
                cls_stats[c]["tp"] += tp
                cls_stats[c]["fp"] += fp
                cls_stats[c]["fn"] += fn
                
        # Calculate precision, recall, f1
        summary = {"per_class": {}, "latency_ms": round(float(np.mean(times)), 2)}
        total_tp = 0
        total_fp = 0
        total_fn = 0
        
        for c, s in cls_stats.items():
            cname = class_names[c]
            tp, fp, fn = s["tp"], s["fp"], s["fn"]
            total_tp += tp
            total_fp += fp
            total_fn += fn
            
            prec = tp / (tp + fp) if (tp + fp) > 0 else 0.0
            rec = tp / (tp + fn) if (tp + fn) > 0 else 0.0
            f1 = 2 * prec * rec / (prec + rec) if (prec + rec) > 0 else 0.0
            
            summary["per_class"][cname] = {
                "gt_instances": s["gt"],
                "predicted_instances": s["pred"],
                "tp": tp,
                "fp": fp,
                "fn": fn,
                "precision": round(prec * 100, 2),
                "recall": round(rec * 100, 2),
                "f1": round(f1 * 100, 2)
            }
            
        prec_all = total_tp / (total_tp + total_fp) if (total_tp + total_fp) > 0 else 0.0
        rec_all = total_tp / (total_tp + total_fn) if (total_tp + total_fn) > 0 else 0.0
        f1_all = 2 * prec_all * rec_all / (prec_all + rec_all) if (prec_all + rec_all) > 0 else 0.0
        
        summary["overall"] = {
            "total_gt": sum(s["gt"] for s in cls_stats.values()),
            "total_tp": total_tp,
            "total_fp": total_fp,
            "total_fn": total_fn,
            "precision": round(prec_all * 100, 2),
            "recall": round(rec_all * 100, 2),
            "f1": round(f1_all * 100, 2),
            "avg_latency_ms": summary["latency_ms"]
        }
        
        results[name] = summary
        print(f"Results for {name}:")
        print(f"  Overall: Precision={summary['overall']['precision']}%, Recall={summary['overall']['recall']}%, F1={summary['overall']['f1']}%, Latency={summary['latency_ms']}ms")
        if "structural_crack" in summary["per_class"]:
            cr = summary["per_class"]["structural_crack"]
            print(f"  Structural Crack: Rec={cr['recall']}%, Prec={cr['precision']}%, F1={cr['f1']}%, (TP={cr['tp']}/{cr['gt_instances']})")

    out_file = Path(r"C:\Users\sdfra\Desktop\byader\najdiyah-8\data\audit\model_evaluation_metrics_v2.json")
    with open(out_file, "w", encoding="utf-8") as f:
        json.dump(results, f, indent=2)
    print(f"\nDetailed evaluation written to {out_file}")

if __name__ == "__main__":
    evaluate_suite()
