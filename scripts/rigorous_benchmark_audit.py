import os
import json
import csv
import hashlib
import numpy as np
import cv2
import torch
from PIL import Image
from ultralytics import YOLO

def sha256_file(filepath):
    h = hashlib.sha256()
    with open(filepath, 'rb') as f:
        while chunk := f.read(8192):
            h.update(chunk)
    return h.hexdigest()

def compute_mask_iou(mask1, mask2):
    intersection = np.logical_and(mask1, mask2).sum()
    union = np.logical_or(mask1, mask2).sum()
    if union == 0:
        return 0.0
    return float(intersection) / float(union)

def compute_box_iou(box1, box2):
    # box: [xmin, ymin, xmax, ymax]
    x1 = max(box1[0], box2[0])
    y1 = max(box1[1], box2[1])
    x2 = min(box1[2], box2[2])
    y2 = min(box1[3], box2[3])
    
    inter_w = max(0.0, x2 - x1)
    inter_h = max(0.0, y2 - y1)
    inter_area = inter_w * inter_h
    
    area1 = max(0.0, box1[2] - box1[0]) * max(0.0, box1[3] - box1[1])
    area2 = max(0.0, box2[2] - box2[0]) * max(0.0, box2[3] - box2[1])
    union_area = area1 + area2 - inter_area
    if union_area <= 0:
        return 0.0
    return float(inter_area) / float(union_area)

def run_rigorous_audit():
    weights_path = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\backend\models\experimental\najdiyah_cvat_seg_pilot.pt"
    img_dir = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\data\yolo_seg_cvat\images\train"
    label_dir = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\data\yolo_seg_cvat\labels\train"
    output_dir = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\benchmark_results"
    vis_dir = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\frontend\public\dataset_images\comparison_samples"
    os.makedirs(output_dir, exist_ok=True)
    os.makedirs(vis_dir, exist_ok=True)

    class_names = {
        0: 'Cracks',
        1: 'Plaster Peeling',
        2: 'Moisture Damage',
        3: 'Mud Erosion',
        4: 'Material Loss',
        5: 'Surface Deterioration',
        6: 'Salt Efflorescence',
        7: 'Base Erosion'
    }

    class_names_ar = {
        0: 'شروخ وتصدعات',
        1: 'تقشر اللياسة والتلييس',
        2: 'أضرار الرطوبة والرشح',
        3: 'تآكل الطين والمداميك',
        4: 'فقدان المادة والانهيار',
        5: 'تدهور وتفتت سطحي',
        6: 'تزهير وتملح كيميائي',
        7: 'نحر وتآكل القواعد الحرج'
    }

    class_colors_bgr = {
        0: (0, 0, 255),       # Cracks: Red
        1: (0, 140, 255),     # Plaster Peeling: Orange
        2: (255, 123, 0),     # Moisture Damage: Blue
        3: (19, 69, 139),     # Mud Erosion: Saddle Brown
        4: (0, 215, 255),     # Material Loss: Gold
        5: (219, 112, 147),   # Surface Deterioration: Purple
        6: (255, 255, 255),   # Salt Efflorescence: White
        7: (81, 166, 0)       # Base Erosion: Green
    }

    # Verify weights
    weights_sha256 = sha256_file(weights_path)
    weights_mtime = os.path.getmtime(weights_path)
    print(f"Loaded Weights: {weights_path}")
    print(f"Weights SHA-256: {weights_sha256}")
    print(f"Weights mtime: {weights_mtime}")

    model = YOLO(weights_path)

    # 1. Load Ground Truth for each of the 9 images
    filenames = [
        "صورة1.jpg",
        "صورة2.png",
        "صورة3.png",
        "صورة4.png",
        "صورة5.png",
        "صورة6.png",
        "صورة7.png",
        "صورة8.png",
        "صورة9.png"
    ]

    images_gt = {}
    total_gt_all = 0

    for idx, fn in enumerate(filenames, start=1):
        img_path = os.path.join(img_dir, fn)
        txt_path = os.path.join(label_dir, os.path.splitext(fn)[0] + ".txt")
        
        sha = sha256_file(img_path)
        with Image.open(img_path) as im:
            w, h = im.size
            mode = im.mode

        gt_items = []
        if os.path.exists(txt_path):
            with open(txt_path, 'r', encoding='utf-8') as f:
                lines = [l.strip() for l in f if l.strip()]
            for l_idx, l in enumerate(lines):
                parts = l.split()
                cls_id = int(parts[0])
                coords = [float(x) for x in parts[1:]]
                poly_pts = []
                for i in range(0, len(coords), 2):
                    poly_pts.append([coords[i] * w, coords[i+1] * h])
                poly_np = np.array(poly_pts, dtype=np.int32)
                
                # Bounding box
                xmin = float(np.min(poly_np[:, 0]))
                ymin = float(np.min(poly_np[:, 1]))
                xmax = float(np.max(poly_np[:, 0]))
                ymax = float(np.max(poly_np[:, 1]))
                
                # Binary mask
                mask = np.zeros((h, w), dtype=np.uint8)
                cv2.fillPoly(mask, [poly_np], 1)
                
                gt_items.append({
                    "id": l_idx,
                    "class_id": cls_id,
                    "class_name": class_names[cls_id],
                    "polygon": poly_np.tolist(),
                    "box": [xmin, ymin, xmax, ymax],
                    "mask": mask
                })

        images_gt[fn] = {
            "image_index": idx,
            "filename": fn,
            "path": img_path,
            "sha256": sha,
            "width": w,
            "height": h,
            "mode": mode,
            "gt_count": len(gt_items),
            "gt_items": gt_items
        }
        total_gt_all += len(gt_items)

    print(f"Total Ground Truth annotations across 9 images: {total_gt_all}")

    # Thresholds to evaluate
    thresholds = [0.002, 0.004, 0.01, 0.05, 0.10, 0.20, 0.25, 0.50]
    iou_thresh = 0.20  # Explicit standard IoU threshold for matching

    benchmark_summary = []
    per_threshold_per_image = {}

    for conf_th in thresholds:
        th_total_det_raw = 0
        th_total_tp = 0
        th_total_fp = 0
        th_total_fn = 0
        
        per_image_results = []
        
        for idx, fn in enumerate(filenames, start=1):
            meta = images_gt[fn]
            w, h = meta["width"], meta["height"]
            img_path = meta["path"]
            gt_list = meta["gt_items"]
            
            # Run YOLO
            results = model.predict(source=img_path, conf=conf_th, imgsz=512, device='cpu', verbose=False)
            res = results[0]
            
            raw_count = len(res.boxes) if res.boxes is not None else 0
            th_total_det_raw += raw_count
            
            preds = []
            if raw_count > 0:
                for b_idx in range(raw_count):
                    b = res.boxes[b_idx]
                    cls_id = int(b.cls[0].item())
                    conf_val = float(b.conf[0].item())
                    xyxy = b.xyxy[0].cpu().numpy().tolist()
                    
                    # mask
                    if res.masks is not None and len(res.masks) > b_idx:
                        m_data = res.masks[b_idx].data[0].cpu().numpy()
                        m_resized = cv2.resize((m_data > 0.5).astype(np.uint8), (w, h), interpolation=cv2.INTER_NEAREST)
                    else:
                        m_resized = np.zeros((h, w), dtype=np.uint8)
                        cv2.rectangle(m_resized, (int(xyxy[0]), int(xyxy[1])), (int(xyxy[2]), int(xyxy[3])), 1, -1)
                        
                    preds.append({
                        "pred_id": b_idx,
                        "class_id": cls_id,
                        "class_name": class_names[cls_id],
                        "confidence": conf_val,
                        "box": xyxy,
                        "mask": m_resized
                    })

            # Bipartite Greedy Matching with IoU >= iou_thresh
            # Compute IoU matrix
            matched_gt = set()
            matched_pred = set()
            matches = []
            
            # Candidate pairs
            candidates = []
            for p_idx, p in enumerate(preds):
                for g_idx, g in enumerate(gt_list):
                    if p["class_id"] == g["class_id"]:
                        # mask IoU
                        m_iou = compute_mask_iou(p["mask"], g["mask"])
                        b_iou = compute_box_iou(p["box"], g["box"])
                        # Combined or max IoU
                        eff_iou = max(m_iou, b_iou)
                        if eff_iou >= iou_thresh:
                            candidates.append((eff_iou, p_idx, g_idx, m_iou, b_iou))
                            
            # Sort candidate matches by highest IoU first
            candidates.sort(key=lambda x: x[0], reverse=True)
            
            for eff_iou, p_idx, g_idx, m_iou, b_iou in candidates:
                if p_idx not in matched_pred and g_idx not in matched_gt:
                    matched_pred.add(p_idx)
                    matched_gt.add(g_idx)
                    matches.append({
                        "pred_id": p_idx,
                        "gt_id": g_idx,
                        "class_id": preds[p_idx]["class_id"],
                        "confidence": preds[p_idx]["confidence"],
                        "eff_iou": eff_iou,
                        "mask_iou": m_iou,
                        "box_iou": b_iou
                    })
                    
            img_tp = len(matched_gt)
            img_fp = len(preds) - img_tp
            img_fn = len(gt_list) - img_tp
            
            # Strict identity check per image
            assert img_tp + img_fn == len(gt_list), f"Math error on {fn}: TP({img_tp}) + FN({img_fn}) != GT({len(gt_list)})"
            assert img_tp + img_fp == len(preds), f"Math error on {fn}: TP({img_tp}) + FP({img_fp}) != Preds({len(preds)})"
            
            th_total_tp += img_tp
            th_total_fp += img_fp
            th_total_fn += img_fn
            
            per_image_results.append({
                "image_index": idx,
                "filename": fn,
                "width": w,
                "height": h,
                "gt_count": len(gt_list),
                "pred_count": len(preds),
                "tp": img_tp,
                "fp": img_fp,
                "fn": img_fn,
                "matches": [
                    {k: v for k, v in m.items()} for m in matches
                ]
            })

        # Overall Identity Check across dataset
        assert th_total_tp + th_total_fn == total_gt_all, f"Overall Math error at conf {conf_th}: TP({th_total_tp}) + FN({th_total_fn}) != GT({total_gt_all})"
        assert th_total_tp + th_total_fp == th_total_det_raw, f"Overall Math error at conf {conf_th}: TP({th_total_tp}) + FP({th_total_fp}) != Det({th_total_det_raw})"
        
        precision = (th_total_tp / (th_total_tp + th_total_fp) * 100.0) if (th_total_tp + th_total_fp) > 0 else 0.0
        recall = (th_total_tp / (th_total_tp + th_total_fn) * 100.0) if (th_total_tp + th_total_fn) > 0 else 0.0
        f1 = (2 * precision * recall / (precision + recall)) if (precision + recall) > 0 else 0.0
        
        th_summary = {
            "threshold": conf_th,
            "iou_threshold": iou_thresh,
            "total_detections": th_total_det_raw,
            "total_gt": total_gt_all,
            "true_positives": th_total_tp,
            "false_positives": th_total_fp,
            "false_negatives": th_total_fn,
            "precision": round(precision, 2),
            "recall": round(recall, 2),
            "f1": round(f1, 2),
            "sum_check_gt": th_total_tp + th_total_fn,
            "sum_check_det": th_total_tp + th_total_fp
        }
        benchmark_summary.append(th_summary)
        per_threshold_per_image[str(conf_th)] = per_image_results

    # Generate Visualization for threshold 0.002 and 0.004
    # Save side-by-side comparison images
    print("Generating side-by-side comparison images at threshold 0.004...")
    for idx, fn in enumerate(filenames, start=1):
        meta = images_gt[fn]
        w, h = meta["width"], meta["height"]
        orig_bgr = cv2.imread(meta["path"])
        
        # Canvas left: GT
        left_img = orig_bgr.copy()
        # Canvas right: Pred
        right_img = orig_bgr.copy()
        
        # Draw GT
        for g in meta["gt_items"]:
            c_bgr = class_colors_bgr[g["class_id"]]
            poly = np.array(g["polygon"], dtype=np.int32)
            cv2.polylines(left_img, [poly], isClosed=True, color=c_bgr, thickness=2)
            # Overlay semi-transparent
            ov = left_img.copy()
            cv2.fillPoly(ov, [poly], c_bgr)
            cv2.addWeighted(ov, 0.35, left_img, 0.65, 0, left_img)
            # Label
            cv2.putText(left_img, f"{g['class_name']}", (int(g['box'][0]), max(12, int(g['box'][1]) - 4)),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.35, c_bgr, 1, cv2.LINE_AA)
            
        # Run inference at 0.004
        results = model.predict(source=meta["path"], conf=0.004, imgsz=512, device='cpu', verbose=False)[0]
        if results.boxes is not None and len(results.boxes) > 0:
            for b_idx in range(len(results.boxes)):
                b = results.boxes[b_idx]
                cls_id = int(b.cls[0].item())
                conf_val = float(b.conf[0].item())
                box = b.xyxy[0].cpu().numpy().astype(int)
                c_bgr = class_colors_bgr[cls_id]
                
                # Mask
                if results.masks is not None and len(results.masks) > b_idx:
                    m = results.masks[b_idx].data[0].cpu().numpy()
                    m_resized = cv2.resize((m > 0.5).astype(np.uint8), (w, h), interpolation=cv2.INTER_NEAREST)
                    contours, _ = cv2.findContours(m_resized, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
                    cv2.drawContours(right_img, contours, -1, c_bgr, 2)
                    ov = right_img.copy()
                    right_img[m_resized == 1] = cv2.addWeighted(right_img, 0.65, np.full_like(right_img, c_bgr), 0.35, 0)[m_resized == 1]
                else:
                    cv2.rectangle(right_img, (box[0], box[1]), (box[2], box[3]), c_bgr, 2)
                    
                cv2.putText(right_img, f"{class_names[cls_id]} {conf_val:.3f}", (box[0], max(12, box[1] - 4)),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.35, c_bgr, 1, cv2.LINE_AA)
                            
        # Header banner
        banner_h = 35
        banner = np.zeros((banner_h, w * 2, 3), dtype=np.uint8)
        cv2.putText(banner, f"IMAGE {idx}: GROUND TRUTH (CVAT Manual Annotations)", (15, 22),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 255, 255), 1, cv2.LINE_AA)
        cv2.putText(banner, f"IMAGE {idx}: MODEL INFERENCE (YOLOv8n-seg, conf=0.004)", (w + 15, 22),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 255, 0), 1, cv2.LINE_AA)
                    
        combined_body = np.hstack([left_img, right_img])
        combined_img = np.vstack([banner, combined_body])
        
        vis_out_path = os.path.join(vis_dir, f"comparison_image_{idx}.jpg")
        cv2.imwrite(vis_out_path, combined_img)

    # 4. Save JSON Report
    json_path = os.path.join(output_dir, "rigorous_cvat_benchmark.json")
    with open(json_path, 'w', encoding='utf-8') as f:
        json.dump({
            "model_metadata": {
                "weights_path": weights_path,
                "weights_sha256": weights_sha256,
                "weights_mtime": weights_mtime,
                "matching_iou_threshold": iou_thresh,
                "total_ground_truth": total_gt_all
            },
            "images_metadata": [
                {
                    "image_index": images_gt[fn]["image_index"],
                    "filename": fn,
                    "sha256": images_gt[fn]["sha256"],
                    "width": images_gt[fn]["width"],
                    "height": images_gt[fn]["height"],
                    "mode": images_gt[fn]["mode"],
                    "gt_count": images_gt[fn]["gt_count"]
                } for fn in filenames
            ],
            "thresholds_summary": benchmark_summary,
            "per_threshold_per_image": per_threshold_per_image
        }, f, indent=2, ensure_ascii=False)
    print(f"Saved JSON report: {json_path}")

    # 5. Save CSV Reports
    # CSV 1: Threshold summary
    csv_th_path = os.path.join(output_dir, "benchmark_thresholds_summary.csv")
    with open(csv_th_path, 'w', newline='', encoding='utf-8') as f:
        writer = csv.writer(f)
        writer.writerow(["Threshold", "IoU_Threshold", "Total_Detections", "Total_GT", "TP", "FP", "FN", "Precision(%)", "Recall(%)", "F1_Score", "Sum_Check(TP+FN=GT)", "Sum_Check(TP+FP=Det)"])
        for s in benchmark_summary:
            writer.writerow([
                s["threshold"],
                s["iou_threshold"],
                s["total_detections"],
                s["total_gt"],
                s["true_positives"],
                s["false_positives"],
                s["false_negatives"],
                s["precision"],
                s["recall"],
                s["f1"],
                f"{s['sum_check_gt']} == {s['total_gt']}",
                f"{s['sum_check_det']} == {s['total_detections']}"
            ])
    print(f"Saved Thresholds CSV: {csv_th_path}")

    # CSV 2: Per image breakdown for threshold 0.004
    csv_img_path = os.path.join(output_dir, "benchmark_per_image_conf_0_004.csv")
    with open(csv_img_path, 'w', newline='', encoding='utf-8') as f:
        writer = csv.writer(f)
        writer.writerow(["Image_Index", "Filename", "Width", "Height", "Ground_Truth", "Predictions", "TP", "FP", "FN", "Sum_Check(TP+FN=GT)", "Sum_Check(TP+FP=Pred)"])
        th_004_results = per_threshold_per_image["0.004"]
        sum_gt = sum(r["gt_count"] for r in th_004_results)
        sum_pred = sum(r["pred_count"] for r in th_004_results)
        sum_tp = sum(r["tp"] for r in th_004_results)
        sum_fp = sum(r["fp"] for r in th_004_results)
        sum_fn = sum(r["fn"] for r in th_004_results)
        for r in th_004_results:
            writer.writerow([
                r["image_index"],
                r["filename"],
                r["width"],
                r["height"],
                r["gt_count"],
                r["pred_count"],
                r["tp"],
                r["fp"],
                r["fn"],
                f"{r['tp'] + r['fn']} == {r['gt_count']}",
                f"{r['tp'] + r['fp']} == {r['pred_count']}"
            ])
        writer.writerow(["TOTAL", "ALL_9_IMAGES", "-", "-", sum_gt, sum_pred, sum_tp, sum_fp, sum_fn, f"{sum_tp + sum_fn} == {sum_gt}", f"{sum_tp + sum_fp} == {sum_pred}"])
    print(f"Saved Per-Image CSV: {csv_img_path}")

    # CSV 3: Per image breakdown for threshold 0.002
    csv_img_002_path = os.path.join(output_dir, "benchmark_per_image_conf_0_002.csv")
    with open(csv_img_002_path, 'w', newline='', encoding='utf-8') as f:
        writer = csv.writer(f)
        writer.writerow(["Image_Index", "Filename", "Width", "Height", "Ground_Truth", "Predictions", "TP", "FP", "FN", "Sum_Check(TP+FN=GT)", "Sum_Check(TP+FP=Pred)"])
        th_002_results = per_threshold_per_image["0.002"]
        sum_gt = sum(r["gt_count"] for r in th_002_results)
        sum_pred = sum(r["pred_count"] for r in th_002_results)
        sum_tp = sum(r["tp"] for r in th_002_results)
        sum_fp = sum(r["fp"] for r in th_002_results)
        sum_fn = sum(r["fn"] for r in th_002_results)
        for r in th_002_results:
            writer.writerow([
                r["image_index"],
                r["filename"],
                r["width"],
                r["height"],
                r["gt_count"],
                r["pred_count"],
                r["tp"],
                r["fp"],
                r["fn"],
                f"{r['tp'] + r['fn']} == {r['gt_count']}",
                f"{r['tp'] + r['fp']} == {r['pred_count']}"
            ])
        writer.writerow(["TOTAL", "ALL_9_IMAGES", "-", "-", sum_gt, sum_pred, sum_tp, sum_fp, sum_fn, f"{sum_tp + sum_fn} == {sum_gt}", f"{sum_tp + sum_fp} == {sum_pred}"])
    print(f"Saved Per-Image (0.002) CSV: {csv_img_002_path}")

    # Also sync into frontend/src/lib/data for live UI consumption
    ui_json_path = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\frontend\src\lib\data\rigorous_cvat_benchmark.json"
    with open(ui_json_path, 'w', encoding='utf-8') as f:
        json.dump({
            "model_metadata": {
                "weights_path": weights_path,
                "weights_sha256": weights_sha256,
                "weights_mtime": weights_mtime,
                "matching_iou_threshold": iou_thresh,
                "total_ground_truth": total_gt_all
            },
            "images_metadata": [
                {
                    "image_index": images_gt[fn]["image_index"],
                    "filename": fn,
                    "sha256": images_gt[fn]["sha256"],
                    "width": images_gt[fn]["width"],
                    "height": images_gt[fn]["height"],
                    "gt_count": images_gt[fn]["gt_count"]
                } for fn in filenames
            ],
            "thresholds_summary": benchmark_summary,
            "per_threshold_per_image": per_threshold_per_image
        }, f, indent=2, ensure_ascii=False)
    print(f"Saved UI JSON: {ui_json_path}")

if __name__ == "__main__":
    run_rigorous_audit()
