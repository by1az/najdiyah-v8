import os
import glob
import json
import numpy as np
from PIL import Image, ImageDraw, ImageFont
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

CLASSES_HEX = {
    0: "#FF0000",
    1: "#FF8C00",
    2: "#007BFF",
    3: "#8B4513",
    4: "#FFD700",
    5: "#9370DB",
    6: "#FFFFFF",
    7: "#00A651"
}

def hex_to_rgb(hex_str):
    hex_str = hex_str.lstrip('#')
    return tuple(int(hex_str[i:i+2], 16) for i in (0, 2, 4))

model_path = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\backend\models\experimental\najdiyah_cvat_seg_pilot.pt"
img_dir = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\data\yolo_seg_cvat\images\train"
lbl_dir = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\data\yolo_seg_cvat\labels\train"
out_img_dir = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\frontend\public\dataset_images\comparison_samples"
os.makedirs(out_img_dir, exist_ok=True)

print(f"Loading trained model: {model_path}")
model = YOLO(model_path)
print(f"Model classes: {model.names}")

def polygon_bbox(pts):
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    return [min(xs), min(ys), max(xs), max(ys)]

def bbox_iou(boxA, boxB):
    xA = max(boxA[0], boxB[0])
    yA = max(boxA[1], boxB[1])
    xB = min(boxA[2], boxB[2])
    yB = min(boxA[3], boxB[3])
    
    interArea = max(0, xB - xA) * max(0, yB - yA)
    boxAArea = max(1e-6, (boxA[2] - boxA[0]) * (boxA[3] - boxA[1]))
    boxBArea = max(1e-6, (boxB[2] - boxB[0]) * (boxB[3] - boxB[1]))
    
    iou = interArea / float(boxAArea + boxBArea - interArea)
    return iou

# 1. Load Ground Truth for all 9 images
dataset_gt = {}
for i in range(1, 10):
    candidates = glob.glob(os.path.join(img_dir, f"صورة{i}.*"))
    if not candidates:
        continue
    img_p = candidates[0]
    fn = os.path.basename(img_p)
    base_name = os.path.splitext(fn)[0]
    lbl_p = os.path.join(lbl_dir, f"{base_name}.txt")
    
    with Image.open(img_p) as im:
        W, H = im.size
        
    gt_list = []
    if os.path.exists(lbl_p):
        with open(lbl_p, "r", encoding="utf-8") as f:
            for l_idx, line in enumerate(f):
                parts = line.strip().split()
                if not parts:
                    continue
                cls_id = int(parts[0])
                coords = [float(x) for x in parts[1:]]
                pts = [[coords[j], coords[j+1]] for j in range(0, len(coords), 2)]
                box = polygon_bbox(pts)
                gt_list.append({
                    "id": f"GT-{i}-{l_idx+1}",
                    "class_id": cls_id,
                    "pts_norm": pts,
                    "box_norm": box
                })
    dataset_gt[i] = {
        "img_path": img_p,
        "filename": fn,
        "width": W,
        "height": H,
        "gt": gt_list
    }

total_gt_all = sum(len(d["gt"]) for d in dataset_gt.values())
print(f"Total Ground Truth annotations across 9 images: {total_gt_all}")

# 2. Benchmark Multiple Confidence Thresholds
TEST_THRESHOLDS = [0.002, 0.01, 0.05, 0.10, 0.20, 0.25, 0.50]
threshold_results = []

for thresh in TEST_THRESHOLDS:
    total_preds = 0
    total_tp = 0
    total_fp = 0
    total_fn = 0
    
    per_class_tp = {c: 0 for c in range(8)}
    per_class_fp = {c: 0 for c in range(8)}
    per_class_fn = {c: 0 for c in range(8)}
    per_class_gt = {c: 0 for c in range(8)}
    
    for i in range(1, 10):
        data = dataset_gt[i]
        gt_items = data["gt"]
        for g in gt_items:
            per_class_gt[g["class_id"]] += 1
            
        res = model.predict(data["img_path"], conf=thresh, iou=0.5, imgsz=512, verbose=False)[0]
        
        preds = []
        if res.boxes is not None and len(res.boxes) > 0:
            for b_idx in range(len(res.boxes)):
                b = res.boxes[b_idx]
                cls_id = int(b.cls[0].item())
                conf = float(b.conf[0].item())
                xyxy = b.xyxy[0].tolist()
                norm_box = [xyxy[0]/data["width"], xyxy[1]/data["height"], xyxy[2]/data["width"], xyxy[3]/data["height"]]
                
                poly_norm = []
                if res.masks is not None and len(res.masks) > b_idx:
                    try:
                        poly_norm = res.masks[b_idx].xyn[0].tolist()
                    except Exception:
                        pass
                preds.append({
                    "class_id": cls_id,
                    "conf": conf,
                    "box_norm": norm_box,
                    "poly_norm": poly_norm
                })
                
        total_preds += len(preds)
        
        # Match predictions to GT
        matched_gt = set()
        matched_pred = set()
        
        for g_idx, g in enumerate(gt_items):
            best_iou = 0.0
            best_p_idx = -1
            for p_idx, p in enumerate(preds):
                if p_idx in matched_pred:
                    continue
                # Require class match for rigorous classification precision
                if p["class_id"] == g["class_id"]:
                    iou = bbox_iou(g["box_norm"], p["box_norm"])
                    if iou > best_iou:
                        best_iou = iou
                        best_p_idx = p_idx
                        
            if best_iou >= 0.12 and best_p_idx != -1:
                matched_gt.add(g_idx)
                matched_pred.add(best_p_idx)
                per_class_tp[g["class_id"]] += 1
            else:
                per_class_fn[g["class_id"]] += 1
                
        # Unmatched predictions are False Positives
        for p_idx, p in enumerate(preds):
            if p_idx not in matched_pred:
                per_class_fp[p["class_id"]] += 1
                
        img_tp = len(matched_gt)
        img_fn = len(gt_items) - img_tp
        img_fp = len(preds) - img_tp
        
        total_tp += img_tp
        total_fn += img_fn
        total_fp += img_fp
        
    precision = (total_tp / (total_tp + total_fp)) if (total_tp + total_fp) > 0 else 0.0
    recall = (total_tp / (total_tp + total_fn)) if (total_tp + total_fn) > 0 else 0.0
    f1 = (2 * precision * recall / (precision + recall)) if (precision + recall) > 0 else 0.0
    
    threshold_results.append({
        "threshold": thresh,
        "total_detections": total_preds,
        "true_positives": total_tp,
        "false_positives": total_fp,
        "false_negatives": total_fn,
        "precision": round(precision * 100, 2),
        "recall": round(recall * 100, 2),
        "f1": round(f1 * 100, 2),
        "per_class_tp": per_class_tp,
        "per_class_fp": per_class_fp,
        "per_class_fn": per_class_fn,
        "per_class_gt": per_class_gt
    })

print("\n" + "="*80)
print("MULTI-THRESHOLD BENCHMARK REPORT (YOLOv8n-seg on 9 Earthen Images)")
print("="*80)
print(f"{'Threshold':<12} | {'Detections':<12} | {'TP':<6} | {'FP':<6} | {'FN':<6} | {'Precision %':<12} | {'Recall %':<10} | {'F1-Score %'}")
print("-"*80)
for tr in threshold_results:
    print(f"{tr['threshold']:<12.3f} | {tr['total_detections']:<12} | {tr['true_positives']:<6} | {tr['false_positives']:<6} | {tr['false_negatives']:<6} | {tr['precision']:<12.2f} | {tr['recall']:<10.2f} | {tr['f1']:<10.2f}")
print("="*80)

# Save benchmark table as JSON
with open(r"C:\Users\sdfra\Desktop\byader\najdiyah-8\frontend\src\lib\data\multi_threshold_benchmark.json", "w", encoding="utf-8") as f:
    json.dump(threshold_results, f, ensure_ascii=False, indent=2)

# 3. Generate Visual Side-by-Side Comparison Images at the Balanced Threshold (conf=0.01)
print("\nGenerating visual side-by-side comparison images with official unified colors...")
BEST_THRESH = 0.01

for i in range(1, 10):
    data = dataset_gt[i]
    orig_im = Image.open(data["img_path"]).convert("RGBA")
    W, H = orig_im.size
    
    # Scale up small images for visual clarity (min height 400px)
    scale = max(1.0, 480.0 / H)
    disp_W = int(W * scale)
    disp_H = int(H * scale)
    
    scaled_orig = orig_im.resize((disp_W, disp_H), Image.Resampling.NEAREST if scale > 2 else Image.Resampling.BILINEAR)
    
    # Left: Ground Truth
    gt_canvas = scaled_orig.copy()
    gt_draw = ImageDraw.Draw(gt_canvas, "RGBA")
    for g in data["gt"]:
        cid = g["class_id"]
        rgb = hex_to_rgb(CLASSES_HEX[cid])
        poly_px = [(p[0]*disp_W, p[1]*disp_H) for p in g["pts_norm"]]
        if len(poly_px) >= 3:
            gt_draw.polygon(poly_px, fill=(rgb[0], rgb[1], rgb[2], 90), outline=(rgb[0], rgb[1], rgb[2], 255))
        else:
            b = g["box_norm"]
            gt_draw.rectangle([b[0]*disp_W, b[1]*disp_H, b[2]*disp_W, b[3]*disp_H], fill=(rgb[0], rgb[1], rgb[2], 80), outline=(rgb[0], rgb[1], rgb[2], 255), width=2)
            
    # Right: Model Inference
    pred_canvas = scaled_orig.copy()
    pred_draw = ImageDraw.Draw(pred_canvas, "RGBA")
    
    res = model.predict(data["img_path"], conf=BEST_THRESH, iou=0.5, imgsz=512, verbose=False)[0]
    if res.boxes is not None and len(res.boxes) > 0:
        for b_idx in range(len(res.boxes)):
            b = res.boxes[b_idx]
            cid = int(b.cls[0].item())
            conf = float(b.conf[0].item())
            rgb = hex_to_rgb(CLASSES_HEX[cid])
            
            has_mask = False
            if res.masks is not None and len(res.masks) > b_idx:
                try:
                    poly_norm = res.masks[b_idx].xyn[0].tolist()
                    if len(poly_norm) >= 3:
                        poly_px = [(p[0]*disp_W, p[1]*disp_H) for p in poly_norm]
                        pred_draw.polygon(poly_px, fill=(rgb[0], rgb[1], rgb[2], 110), outline=(rgb[0], rgb[1], rgb[2], 255))
                        has_mask = True
                except Exception:
                    pass
            if not has_mask:
                xyxy = b.xyxy[0].tolist()
                nb = [xyxy[0]/W*disp_W, xyxy[1]/H*disp_H, xyxy[2]/W*disp_W, xyxy[3]/H*disp_H]
                pred_draw.rectangle(nb, fill=(rgb[0], rgb[1], rgb[2], 90), outline=(rgb[0], rgb[1], rgb[2], 255), width=2)
                
    # Combine side-by-side with title bar
    title_h = 45
    combined_W = disp_W * 2 + 30
    combined_H = disp_H + title_h + 30
    
    combined = Image.new("RGB", (combined_W, combined_H), (15, 17, 23))
    cdraw = ImageDraw.Draw(combined)
    
    # Headers
    cdraw.text((20, 12), f"Image {i}: {data['filename']} - CVAT Ground Truth ({len(data['gt'])} annotations)", fill=(245, 158, 11))
    cdraw.text((disp_W + 35, 12), f"YOLOv8n-seg Inference (conf={BEST_THRESH}) - Real Model Predictions", fill=(56, 189, 248))
    
    combined.paste(gt_canvas.convert("RGB"), (15, title_h))
    combined.paste(pred_canvas.convert("RGB"), (disp_W + 30, title_h))
    
    out_file = os.path.join(out_img_dir, f"comparison_image_{i}.jpg")
    combined.save(out_file, "JPEG", quality=92)
    print(f"Saved: {out_file}")

print("\nBenchmark and visual generation completed successfully!")
