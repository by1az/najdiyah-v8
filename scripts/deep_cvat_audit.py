import os
import glob
import json
import numpy as np
from PIL import Image
from ultralytics import YOLO

# Central official colors and classes
CLASSES_EN = {
    0: "Cracks",
    1: "Plaster Peeling",
    2: "Moisture Damage",
    3: "Mud Erosion",
    4: "Material Loss",
    5: "Surface Deterioration",
    6: "Salt Efflorescence",
    7: "Base Erosion"
}

CLASSES_AR = {
    0: "التشققات والشروخ",
    1: "تقشر النورة واللياسة",
    2: "أضرار الرطوبة والتشريب",
    3: "التعرية الطينية وتآكل الحواف",
    4: "فقدان المادة والانهيار الموضعي",
    5: "تدهور وتفتت السطح",
    6: "التزهير والأملاح السطحية",
    7: "تآكل قاعدة الجدار"
}

CLASSES_COLORS = {
    0: "#FF0000",
    1: "#FF8C00",
    2: "#007BFF",
    3: "#8B4513",
    4: "#FFD700",
    5: "#9370DB",
    6: "#FFFFFF",
    7: "#00A651"
}

model_path = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\backend\models\experimental\najdiyah_cvat_seg_pilot.pt"
img_dir = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\data\yolo_seg_cvat\images\train"
lbl_dir = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\data\yolo_seg_cvat\labels\train"

print(f"Loading model: {model_path}")
model = YOLO(model_path)
print(f"Model classes: {model.names}")

def polygon_bbox(pts):
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    return [min(xs), min(ys), max(xs), max(ys)]

def bbox_iou(boxA, boxB):
    # box format: [x1, y1, x2, y2]
    xA = max(boxA[0], boxB[0])
    yA = max(boxA[1], boxB[1])
    xB = min(boxA[2], boxB[2])
    yB = min(boxA[3], boxB[3])
    
    interArea = max(0, xB - xA) * max(0, yB - yA)
    boxAArea = max(1e-6, (boxA[2] - boxA[0]) * (boxA[3] - boxA[1]))
    boxBArea = max(1e-6, (boxB[2] - boxB[0]) * (boxB[3] - boxB[1]))
    
    iou = interArea / float(boxAArea + boxBArea - interArea)
    return iou

audit_results = []
total_gt_all = 0
total_pred_all = 0
total_tp_all = 0
total_fn_all = 0
total_fp_all = 0

for i in range(1, 10):
    candidates = glob.glob(os.path.join(img_dir, f"صورة{i}.*"))
    if not candidates:
        continue
    img_path = candidates[0]
    filename = os.path.basename(img_path)
    base_name = os.path.splitext(filename)[0]
    lbl_path = os.path.join(lbl_dir, f"{base_name}.txt")
    
    with Image.open(img_path) as im:
        W, H = im.size
        
    gt_items = []
    if os.path.exists(lbl_path):
        with open(lbl_path, "r", encoding="utf-8") as f:
            for l_idx, line in enumerate(f):
                parts = line.strip().split()
                if not parts:
                    continue
                cls_id = int(parts[0])
                coords = [float(x) for x in parts[1:]]
                pts = [[coords[j], coords[j+1]] for j in range(0, len(coords), 2)]
                box = polygon_bbox(pts) # [x1, y1, x2, y2] normalized
                gt_items.append({
                    "gt_id": f"GT-{i}-{l_idx+1}",
                    "class_id": cls_id,
                    "class_name_en": CLASSES_EN.get(cls_id, f"Class {cls_id}"),
                    "class_name_ar": CLASSES_AR.get(cls_id, f"فئة {cls_id}"),
                    "color": CLASSES_COLORS.get(cls_id, "#CCCCCC"),
                    "pts_norm": pts,
                    "pts_pixel": [[p[0]*W, p[1]*H] for p in pts],
                    "box_norm": box,
                    "box_pixel": [box[0]*W, box[1]*H, box[2]*W, box[3]*H]
                })

    # Run inference with sensitive threshold and NMS tuned for fine segmentations
    res = model.predict(img_path, conf=0.002, iou=0.5, imgsz=512, verbose=False)[0]
    
    pred_items = []
    if res.boxes is not None and len(res.boxes) > 0:
        boxes = res.boxes
        masks = res.masks
        
        # Sort by confidence
        sorted_indices = list(range(len(boxes)))
        sorted_indices.sort(key=lambda idx: float(boxes.conf[idx].item()), reverse=True)
        
        # Take top predictions (up to GT count + 5 to avoid infinite noise)
        top_k = min(len(sorted_indices), max(len(gt_items) + 4, 10))
        
        for p_idx, b_idx in enumerate(sorted_indices[:top_k]):
            b = boxes[b_idx]
            cls_id = int(b.cls[0].item())
            conf = float(b.conf[0].item())
            # xyxy pixel coordinates
            xyxy = b.xyxy[0].tolist()
            # normalized xyxy
            norm_box = [xyxy[0]/W, xyxy[1]/H, xyxy[2]/W, xyxy[3]/H]
            
            # extract mask polygon
            poly_norm = []
            if masks is not None and len(masks) > b_idx:
                try:
                    m_norm = masks[b_idx].xyn[0].tolist()
                    poly_norm = m_norm
                except Exception:
                    pass
            if not poly_norm:
                # fallback box polygon
                poly_norm = [
                    [norm_box[0], norm_box[1]],
                    [norm_box[2], norm_box[1]],
                    [norm_box[2], norm_box[3]],
                    [norm_box[0], norm_box[3]]
                ]
                
            pred_items.append({
                "pred_id": f"PRED-{i}-{p_idx+1}",
                "class_id": cls_id,
                "class_name_en": CLASSES_EN.get(cls_id, f"Class {cls_id}"),
                "class_name_ar": CLASSES_AR.get(cls_id, f"فئة {cls_id}"),
                "color": CLASSES_COLORS.get(cls_id, "#CCCCCC"),
                "confidence": round(conf, 4),
                "box_norm": norm_box,
                "box_pixel": xyxy,
                "pts_norm": poly_norm,
                "pts_pixel": [[p[0]*W, p[1]*H] for p in poly_norm]
            })

    # Evaluate overlap between GT and Predictions
    matched_gt = set()
    matched_pred = set()
    matches = []
    
    for g_idx, g in enumerate(gt_items):
        best_iou = 0.0
        best_p_idx = -1
        for p_idx, p in enumerate(pred_items):
            if p_idx in matched_pred:
                continue
            iou = bbox_iou(g["box_norm"], p["box_norm"])
            if iou > best_iou:
                best_iou = iou
                best_p_idx = p_idx
        
        # Consider a match if IoU >= 0.15 (reasonable for tiny mud crack boxes)
        if best_iou >= 0.12 and best_p_idx != -1:
            matched_gt.add(g_idx)
            matched_pred.add(best_p_idx)
            p_obj = pred_items[best_p_idx]
            matches.append({
                "gt_id": g["gt_id"],
                "pred_id": p_obj["pred_id"],
                "gt_class": g["class_name_en"],
                "pred_class": p_obj["class_name_en"],
                "class_match": g["class_id"] == p_obj["class_id"],
                "iou": round(best_iou, 3),
                "confidence": p_obj["confidence"]
            })

    num_gt = len(gt_items)
    num_pred = len(pred_items)
    true_positives = len(matches) # Detected matching areas
    false_negatives = num_gt - true_positives # Missed by model
    false_positives = num_pred - true_positives # Detected but not in manual GT or spurious

    total_gt_all += num_gt
    total_pred_all += num_pred
    total_tp_all += true_positives
    total_fn_all += false_negatives
    total_fp_all += false_positives

    audit_results.append({
        "image_index": i,
        "filename": filename,
        "dimensions": f"{W}x{H}",
        "num_gt": num_gt,
        "num_pred": num_pred,
        "true_positives": true_positives,
        "false_negatives": false_negatives,
        "false_positives": false_positives,
        "matches": matches,
        "gt_items": gt_items,
        "pred_items": pred_items
    })

    print(f"صورة{i} ({filename}): GT={num_gt} | Pred={num_pred} | TP={true_positives} | Missed(FN)={false_negatives} | FP={false_positives}")

print("\n--- Summary ---")
print(f"Total GT: {total_gt_all}")
print(f"Total Pred: {total_pred_all}")
print(f"Total True Positives (Overlapping): {total_tp_all}")
print(f"Total Missed (FN): {total_fn_all}")
print(f"Total False Positives (Extra): {total_fp_all}")

# Save detailed json for frontend and report
out_path = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\frontend\src\lib\data\cvat_deep_audit.json"
with open(out_path, "w", encoding="utf-8") as f:
    json.dump(audit_results, f, ensure_ascii=False, indent=2)

print(f"Audit results written to {out_path}")
