#!/usr/bin/env python3
"""
Najdiyah 8 — Independent Comparative Benchmark: V2 (Baseline) vs V3 (Expanded)
Rigorously evaluates both models on:
1. The 16 Canonical Real Blind Test images (64 ground-truth annotations).
2. 20 Pure Sound Wall negative images (measuring False Alarm Rate).
Produces per-class Precision, Recall, F1, Confusion Matrix, and Sound Wall FPR.
"""

import os
import sys
import json
import time
from pathlib import Path
from collections import defaultdict
import numpy as np
import cv2
from PIL import Image
from ultralytics import YOLO

def box_iou(box1, box2):
    """Compute IoU between two [x1, y1, x2, y2] boxes."""
    x1 = max(box1[0], box2[0])
    y1 = max(box1[1], box2[1])
    x2 = min(box1[2], box2[2])
    y2 = min(box1[3], box2[3])
    inter = max(0, x2 - x1) * max(0, y2 - y1)
    area1 = (box1[2] - box1[0]) * (box1[3] - box1[1])
    area2 = (box2[2] - box2[0]) * (box2[3] - box2[1])
    union = area1 + area2 - inter
    return inter / union if union > 0 else 0.0

def load_ground_truth(lbl_path, img_w, img_h):
    """Load YOLO ground truth boxes and convert to [x1, y1, x2, y2]."""
    boxes = []
    if not os.path.exists(lbl_path):
        return boxes
    with open(lbl_path, 'r', encoding='utf-8') as f:
        for line in f:
            parts = line.strip().split()
            if len(parts) >= 5:
                cid = int(parts[0])
                xc, yc, bw, bh = map(float, parts[1:5])
                x1 = (xc - bw / 2.0) * img_w
                y1 = (yc - bh / 2.0) * img_h
                x2 = (xc + bw / 2.0) * img_w
                y2 = (yc + bh / 2.0) * img_h
                boxes.append({'class_id': cid, 'box': [x1, y1, x2, y2]})
    return boxes

def evaluate_model(model_path, test_img_dir, test_lbl_dir, sound_img_dir, conf_thresholds, iou_thresh=0.40):
    print(f"\nEvaluating: {model_path} ...")
    model = YOLO(model_path)
    
    class_names = {
        0: "triangular_window",
        1: "najdi_wooden_door",
        2: "stone_foundation",
        3: "crenel_battlement",
        4: "gypsum_decor",
        5: "structural_crack"
    }
    
    # 1. Blind Test Evaluation
    tp = defaultdict(int)
    fp = defaultdict(int)
    fn = defaultdict(int)
    confusion = defaultdict(lambda: defaultdict(int)) # [gt_class][pred_class]
    
    test_imgs = sorted([f for f in os.listdir(test_img_dir) if f.lower().endswith(('.jpg', '.jpeg', '.png'))])
    
    for img_name in test_imgs:
        img_p = os.path.join(test_img_dir, img_name)
        with Image.open(img_p) as im:
            w, h = im.size
            
        lbl_p = os.path.join(test_lbl_dir, os.path.splitext(img_name)[0] + '.txt')
        gts = load_ground_truth(lbl_p, w, h)
        
        # Run inference
        results = model.predict(img_p, imgsz=512, conf=0.01, verbose=False)[0]
        
        preds = []
        if results.boxes is not None and len(results.boxes) > 0:
            for b in results.boxes:
                cid = int(b.cls.item())
                conf = float(b.conf.item())
                req_conf = conf_thresholds.get(cid, 0.05)
                if conf >= req_conf:
                    xyxy = b.xyxy[0].cpu().numpy().tolist()
                    preds.append({'class_id': cid, 'box': xyxy, 'conf': conf})
                    
        # Match GT and Preds per class
        matched_gt = set()
        matched_pred = set()
        
        for g_idx, gt in enumerate(gts):
            g_cid = gt['class_id']
            best_iou = 0.0
            best_p_idx = -1
            for p_idx, pred in enumerate(preds):
                if p_idx in matched_pred:
                    continue
                if pred['class_id'] == g_cid:
                    iou = box_iou(gt['box'], pred['box'])
                    if iou > best_iou:
                        best_iou = iou
                        best_p_idx = p_idx
            if best_iou >= iou_thresh and best_p_idx >= 0:
                tp[g_cid] += 1
                matched_gt.add(g_idx)
                matched_pred.add(best_p_idx)
                confusion[g_cid][g_cid] += 1
            else:
                fn[g_cid] += 1
                confusion[g_cid]["background_fn"] += 1
                
        # Unmatched predictions are FP
        for p_idx, pred in enumerate(preds):
            if p_idx not in matched_pred:
                p_cid = pred['class_id']
                fp[p_cid] += 1
                confusion["background_fp"][p_cid] += 1
                
    # 2. Sound Wall Evaluation (False Alarm Rate)
    sound_imgs = sorted([f for f in os.listdir(sound_img_dir) if f.lower().endswith(('.jpg', '.jpeg', '.png'))])[:20]
    sound_false_alarms = 0
    sound_detections_by_class = defaultdict(int)
    
    for img_name in sound_imgs:
        img_p = os.path.join(sound_img_dir, img_name)
        results = model.predict(img_p, imgsz=512, conf=0.01, verbose=False)[0]
        img_has_alarm = False
        if results.boxes is not None and len(results.boxes) > 0:
            for b in results.boxes:
                cid = int(b.cls.item())
                conf = float(b.conf.item())
                if conf >= conf_thresholds.get(cid, 0.05):
                    # For crack detection false alarm
                    if cid == 5:
                        img_has_alarm = True
                        sound_detections_by_class[cid] += 1
        if img_has_alarm:
            sound_false_alarms += 1
            
    # Compute Metrics
    metrics_per_class = {}
    for cid in range(6):
        c_tp = tp[cid]
        c_fp = fp[cid]
        c_fn = fn[cid]
        prec = (c_tp / (c_tp + c_fp)) if (c_tp + c_fp) > 0 else 0.0
        rec = (c_tp / (c_tp + c_fn)) if (c_tp + c_fn) > 0 else 0.0
        f1 = (2 * prec * rec / (prec + rec)) if (prec + rec) > 0 else 0.0
        metrics_per_class[class_names[cid]] = {
            "class_id": cid,
            "TP": c_tp,
            "FP": c_fp,
            "FN": c_fn,
            "Precision": round(prec * 100, 2),
            "Recall": round(rec * 100, 2),
            "F1": round(f1 * 100, 2)
        }
        
    far = (sound_false_alarms / len(sound_imgs) * 100) if len(sound_imgs) > 0 else 0.0
    
    return {
        "model": os.path.basename(model_path),
        "metrics_per_class": metrics_per_class,
        "sound_wall_eval": {
            "total_sound_images": len(sound_imgs),
            "false_alarms_count": sound_false_alarms,
            "false_alarm_rate_pct": round(far, 2),
            "detections_by_class": dict(sound_detections_by_class)
        },
        "confusion_matrix": {str(k): dict(v) for k, v in confusion.items()}
    }

def main():
    base_dir = Path(r"C:\Users\sdfra\Desktop\byader\najdiyah-8")
    
    v2_model = base_dir / "backend" / "models" / "experimental" / "najdiyah_heritage_yolo_v2_exp.pt"
    v3_model = base_dir / "backend" / "models" / "experimental" / "najdiyah_heritage_yolo_v3_expanded.pt"
    
    test_img_dir = str(base_dir / "data" / "najdiyah_expanded_unified_v3" / "images" / "test")
    test_lbl_dir = str(base_dir / "data" / "najdiyah_expanded_unified_v3" / "labels" / "test")
    sound_img_dir = str(base_dir / "data" / "expanded_dataset_v3" / "images" / "val")
    
    # Frozen Calibrated Thresholds
    conf_thresholds = {
        0: 0.100, # triangular_window
        1: 0.100, # wooden_door
        2: 0.150, # stone_foundation
        3: 0.100, # crenel_battlement
        4: 0.200, # gypsum_decor
        5: 0.015  # structural_crack
    }
    
    print("=" * 70)
    print("RUNNING BENCHMARK: V2 vs V3 EXPANDED ON CANONICAL REAL BLIND TEST")
    print("=" * 70)
    
    res_v2 = evaluate_model(str(v2_model), test_img_dir, test_lbl_dir, sound_img_dir, conf_thresholds)
    res_v3 = evaluate_model(str(v3_model), test_img_dir, test_lbl_dir, sound_img_dir, conf_thresholds)
    
    comparison = {
        "timestamp": time.strftime("%Y-%m-%d %H:%M:%S"),
        "test_images_count": 16,
        "ground_truth_total_boxes": 64,
        "calibrated_thresholds": conf_thresholds,
        "v2_baseline": res_v2,
        "v3_expanded": res_v3
    }
    
    out_path = base_dir / "data" / "benchmark_v2_vs_v3_results.json"
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(comparison, f, indent=2)
    print(f"\nSaved benchmark comparison results to: {out_path}")
    
    # Print comparison table
    print("\n" + "=" * 80)
    print("COMPARATIVE EVALUATION SUMMARY (REAL BLIND TEST SET - 16 IMAGES)")
    print("=" * 80)
    print(f"{'Class':<20} | {'V2 Prec (%)':<11} | {'V2 Rec (%)':<11} | {'V2 F1 (%)':<10} || {'V3 Prec (%)':<11} | {'V3 Rec (%)':<11} | {'V3 F1 (%)':<10}")
    print("-" * 80)
    for cname in ["structural_crack", "stone_foundation", "crenel_battlement", "gypsum_decor", "triangular_window", "najdi_wooden_door"]:
        m2 = res_v2["metrics_per_class"].get(cname, {})
        m3 = res_v3["metrics_per_class"].get(cname, {})
        print(f"{cname:<20} | {m2.get('Precision', 0):<11.2f} | {m2.get('Recall', 0):<11.2f} | {m2.get('F1', 0):<10.2f} || {m3.get('Precision', 0):<11.2f} | {m3.get('Recall', 0):<11.2f} | {m3.get('F1', 0):<10.2f}")
    print("=" * 80)
    print(f"Sound Wall False Alarm Rate (FAR on Negative Walls):")
    print(f"  V2 Baseline:    {res_v2['sound_wall_eval']['false_alarm_rate_pct']}% ({res_v2['sound_wall_eval']['false_alarms_count']}/{res_v2['sound_wall_eval']['total_sound_images']})")
    print(f"  V3 Expanded:    {res_v3['sound_wall_eval']['false_alarm_rate_pct']}% ({res_v3['sound_wall_eval']['false_alarms_count']}/{res_v3['sound_wall_eval']['total_sound_images']})")
    print("=" * 80)

if __name__ == "__main__":
    main()
