import os
import json
import csv
import hashlib
import numpy as np
import cv2
from PIL import Image
from ultralytics import YOLO

def compute_mask_iou(mask1, mask2):
    intersection = np.logical_and(mask1, mask2).sum()
    union = np.logical_or(mask1, mask2).sum()
    if union == 0:
        return 0.0
    return float(intersection) / float(union)

def compute_box_iou(box1, box2):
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

def run_comparison():
    baseline_weights = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\backend\models\experimental\najdiyah_cvat_seg_pilot.pt"
    v2_weights = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\backend\models\experimental\najdiyah_cvat_seg_v2_improved.pt"
    
    img_dir = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\data\yolo_seg_cvat\images\train"
    label_dir = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\data\yolo_seg_cvat\labels\train"
    out_dir = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\benchmark_results\comparison_v1_vs_v2"
    vis_dir = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\frontend\public\dataset_images\comparison_4way"
    os.makedirs(out_dir, exist_ok=True)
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

    filenames = [f"صورة{i}." + ("jpg" if i == 1 else "png") for i in range(1, 10)]

    # Load Ground Truth
    gt_by_image = {}
    for fn in filenames:
        img_p = os.path.join(img_dir, fn)
        with Image.open(img_p) as im:
            w, h = im.size
        txt_p = os.path.join(label_dir, os.path.splitext(fn)[0] + ".txt")
        items = []
        if os.path.exists(txt_p):
            with open(txt_p, 'r', encoding='utf-8') as f:
                lines = [l.strip() for l in f if l.strip()]
            for l_idx, l in enumerate(lines):
                parts = l.split()
                c_id = int(parts[0])
                coords = [float(x) for x in parts[1:]]
                poly = np.array([[coords[i]*w, coords[i+1]*h] for i in range(0, len(coords), 2)], dtype=np.int32)
                mask = np.zeros((h, w), dtype=np.uint8)
                cv2.fillPoly(mask, [poly], 1)
                items.append({
                    "id": l_idx,
                    "class_id": c_id,
                    "polygon": poly,
                    "box": [float(np.min(poly[:,0])), float(np.min(poly[:,1])), float(np.max(poly[:,0])), float(np.max(poly[:,1]))],
                    "mask": mask
                })
        gt_by_image[fn] = {"width": w, "height": h, "items": items, "path": img_p}

    # Evaluate models
    def eval_model(w_path, conf_val=0.004, iou_thresh=0.20):
        model = YOLO(w_path)
        total_tp = 0
        total_fp = 0
        total_fn = 0
        per_img = {}
        per_cls = {c: {"tp": 0, "fp": 0, "fn": 0, "gt": 0} for c in range(8)}

        for fn, gdata in gt_by_image.items():
            w, h = gdata["width"], gdata["height"]
            gt_list = gdata["items"]
            for g in gt_list:
                per_cls[g["class_id"]]["gt"] += 1

            res = model.predict(source=gdata["path"], conf=conf_val, imgsz=512, device='cpu', verbose=False)[0]
            preds = []
            if res.boxes is not None and len(res.boxes) > 0:
                for b_idx in range(len(res.boxes)):
                    b = res.boxes[b_idx]
                    cls_id = int(b.cls[0].item())
                    conf_score = float(b.conf[0].item())
                    box = b.xyxy[0].cpu().numpy().tolist()
                    if res.masks is not None and len(res.masks) > b_idx:
                        m_data = res.masks[b_idx].data[0].cpu().numpy()
                        m_resized = cv2.resize((m_data > 0.5).astype(np.uint8), (w, h), interpolation=cv2.INTER_NEAREST)
                    else:
                        m_resized = np.zeros((h, w), dtype=np.uint8)
                        cv2.rectangle(m_resized, (int(box[0]), int(box[1])), (int(box[2]), int(box[3])), 1, -1)
                    preds.append({
                        "id": b_idx,
                        "class_id": cls_id,
                        "conf": conf_score,
                        "box": box,
                        "mask": m_resized
                    })

            # Greedy bipartite matching
            candidates = []
            for p_idx, p in enumerate(preds):
                for g_idx, g in enumerate(gt_list):
                    if p["class_id"] == g["class_id"]:
                        m_iou = compute_mask_iou(p["mask"], g["mask"])
                        b_iou = compute_box_iou(p["box"], g["box"])
                        eff = max(m_iou, b_iou)
                        if eff >= iou_thresh:
                            candidates.append((eff, p_idx, g_idx, p["class_id"]))
            candidates.sort(key=lambda x: x[0], reverse=True)

            m_pred = set()
            m_gt = set()
            for eff, p_idx, g_idx, c_id in candidates:
                if p_idx not in m_pred and g_idx not in m_gt:
                    m_pred.add(p_idx)
                    m_gt.add(g_idx)
                    per_cls[c_id]["tp"] += 1

            img_tp = len(m_gt)
            img_fp = len(preds) - img_tp
            img_fn = len(gt_list) - img_tp

            # Track class fp & fn
            for p_idx, p in enumerate(preds):
                if p_idx not in m_pred:
                    per_cls[p["class_id"]]["fp"] += 1
            for g_idx, g in enumerate(gt_list):
                if g_idx not in m_gt:
                    per_cls[g["class_id"]]["fn"] += 1

            total_tp += img_tp
            total_fp += img_fp
            total_fn += img_fn
            per_img[fn] = {
                "tp": img_tp,
                "fp": img_fp,
                "fn": img_fn,
                "gt": len(gt_list),
                "pred": len(preds),
                "matched_gt_indices": list(m_gt),
                "matched_pred_indices": list(m_pred),
                "preds": preds
            }

        prec = (total_tp / (total_tp + total_fp) * 100) if (total_tp + total_fp) > 0 else 0.0
        rec = (total_tp / (total_tp + total_fn) * 100) if (total_tp + total_fn) > 0 else 0.0
        f1 = (2 * prec * rec / (prec + rec)) if (prec + rec) > 0 else 0.0

        return {
            "total_tp": total_tp,
            "total_fp": total_fp,
            "total_fn": total_fn,
            "precision": round(prec, 2),
            "recall": round(rec, 2),
            "f1": round(f1, 2),
            "per_img": per_img,
            "per_cls": per_cls
        }

    print("Evaluating Baseline Model...")
    res_base = eval_model(baseline_weights, conf_val=0.004)
    print("Baseline:", res_base["precision"], res_base["recall"], res_base["f1"])

    print("Evaluating V2 Improved Model...")
    res_v2 = eval_model(v2_weights, conf_val=0.004)
    print("V2:", res_v2["precision"], res_v2["recall"], res_v2["f1"])

    # Generate 4-way visual comparison
    print("Generating 4-way comparison images...")
    for idx, fn in enumerate(filenames, start=1):
        gdata = gt_by_image[fn]
        w, h = gdata["width"], gdata["height"]
        orig = cv2.imread(gdata["path"])

        # 1. Original
        p1 = orig.copy()
        cv2.putText(p1, "1. ORIGINAL", (10, max(15, int(h*0.08))), cv2.FONT_HERSHEY_SIMPLEX, 0.4, (255,255,255), 1, cv2.LINE_AA)

        # 2. Ground Truth
        p2 = orig.copy()
        for g in gdata["items"]:
            c_bgr = class_colors_bgr[g["class_id"]]
            cv2.polylines(p2, [g["polygon"]], True, c_bgr, 2)
            ov = p2.copy()
            cv2.fillPoly(ov, [g["polygon"]], c_bgr)
            cv2.addWeighted(ov, 0.35, p2, 0.65, 0, p2)
            cv2.putText(p2, class_names[g["class_id"]], (int(g["box"][0]), max(12, int(g["box"][1])-4)),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.3, c_bgr, 1, cv2.LINE_AA)
        cv2.putText(p2, f"2. GROUND TRUTH ({len(gdata['items'])} regions)", (10, max(15, int(h*0.08))),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.4, (0, 255, 255), 1, cv2.LINE_AA)

        # 3. V2 Prediction
        p3 = orig.copy()
        v2_img_res = res_v2["per_img"][fn]
        for p in v2_img_res["preds"]:
            c_bgr = class_colors_bgr[p["class_id"]]
            box = [int(x) for x in p["box"]]
            contours, _ = cv2.findContours(p["mask"], cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
            cv2.drawContours(p3, contours, -1, c_bgr, 2)
            p3[p["mask"] == 1] = cv2.addWeighted(p3, 0.65, np.full_like(p3, c_bgr), 0.35, 0)[p["mask"] == 1]
            cv2.putText(p3, f"{class_names[p['class_id']]} {p['conf']:.3f}", (box[0], max(12, box[1]-4)),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.3, c_bgr, 1, cv2.LINE_AA)
        cv2.putText(p3, f"3. V2 PREDICTION ({len(v2_img_res['preds'])} regions)", (10, max(15, int(h*0.08))),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.4, (0, 255, 0), 1, cv2.LINE_AA)

        # 4. Difference / Error Map
        p4 = orig.copy()
        # Matched GT (TP) -> Green overlay
        matched_gt_idx = set(v2_img_res["matched_gt_indices"])
        matched_pred_idx = set(v2_img_res["matched_pred_indices"])

        for g_i, g in enumerate(gdata["items"]):
            if g_i in matched_gt_idx:
                # TP: True Positive -> Solid Green
                cv2.polylines(p4, [g["polygon"]], True, (0, 255, 0), 2)
                ov = p4.copy()
                cv2.fillPoly(ov, [g["polygon"]], (0, 255, 0))
                cv2.addWeighted(ov, 0.3, p4, 0.7, 0, p4)
                cv2.putText(p4, "TP: Matched", (int(g["box"][0]), max(12, int(g["box"][1])-4)),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.3, (0, 255, 0), 1, cv2.LINE_AA)
            else:
                # FN: False Negative (Missed) -> Red outline
                cv2.polylines(p4, [g["polygon"]], True, (0, 0, 255), 2)
                cv2.putText(p4, "FN: Missed", (int(g["box"][0]), max(12, int(g["box"][1])-4)),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.3, (0, 0, 255), 1, cv2.LINE_AA)

        for p_i, p in enumerate(v2_img_res["preds"]):
            if p_i not in matched_pred_idx:
                # FP: False Positive (Spurious / Hallucinated) -> Bright Yellow
                box = [int(x) for x in p["box"]]
                cv2.rectangle(p4, (box[0], box[1]), (box[2], box[3]), (0, 255, 255), 1)
                cv2.putText(p4, "FP: Excess", (box[0], max(12, box[3]-2)),
                            cv2.FONT_HERSHEY_SIMPLEX, 0.3, (0, 255, 255), 1, cv2.LINE_AA)

        cv2.putText(p4, f"4. ERROR MAP (TP:{v2_img_res['tp']} FN:{v2_img_res['fn']} FP:{v2_img_res['fp']})",
                    (10, max(15, int(h*0.08))), cv2.FONT_HERSHEY_SIMPLEX, 0.4, (0, 165, 255), 1, cv2.LINE_AA)

        # Stack 2x2 grid
        top_row = np.hstack([p1, p2])
        bottom_row = np.hstack([p3, p4])
        grid = np.vstack([top_row, bottom_row])

        # Header
        hdr = np.zeros((30, grid.shape[1], 3), dtype=np.uint8)
        cv2.putText(hdr, f"NAJDIYAH CVAT PILOT 4-WAY EVALUATION - IMAGE {idx}: {fn}", (15, 20),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1, cv2.LINE_AA)
        final_vis = np.vstack([hdr, grid])

        out_path = os.path.join(vis_dir, f"4way_comparison_{idx}.jpg")
        cv2.imwrite(out_path, final_vis)

    # Save quantitative comparison report JSON
    comp_json = {
        "metrics_comparison": {
            "baseline_v1": {
                "weights": "najdiyah_cvat_seg_pilot.pt",
                "epochs": 40,
                "precision": res_base["precision"],
                "recall": res_base["recall"],
                "f1": res_base["f1"],
                "tp": res_base["total_tp"],
                "fp": res_base["total_fp"],
                "fn": res_base["total_fn"]
            },
            "improved_v2": {
                "weights": "najdiyah_cvat_seg_v2_improved.pt",
                "epochs": 100,
                "precision": res_v2["precision"],
                "recall": res_v2["recall"],
                "f1": res_v2["f1"],
                "tp": res_v2["total_tp"],
                "fp": res_v2["total_fp"],
                "fn": res_v2["total_fn"]
            }
        },
        "per_class_comparison": {
            class_names[c]: {
                "ground_truth": res_base["per_cls"][c]["gt"],
                "v1_tp": res_base["per_cls"][c]["tp"],
                "v2_tp": res_v2["per_cls"][c]["tp"],
                "v1_fp": res_base["per_cls"][c]["fp"],
                "v2_fp": res_v2["per_cls"][c]["fp"],
                "v1_fn": res_base["per_cls"][c]["fn"],
                "v2_fn": res_v2["per_cls"][c]["fn"]
            } for c in range(8)
        }
    }

    with open(os.path.join(out_dir, "v1_vs_v2_comparison.json"), 'w', encoding='utf-8') as f:
        json.dump(comp_json, f, indent=2, ensure_ascii=False)
    print("Saved comparison JSON report!")

if __name__ == "__main__":
    run_comparison()
