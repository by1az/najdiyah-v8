import glob
import os
import json
from PIL import Image
from ultralytics import YOLO

model_path = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\backend\models\experimental\najdiyah_cvat_seg_pilot.pt"
model = YOLO(model_path)

img_dir = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\data\yolo_seg_cvat\images\train"
lbl_dir = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\data\yolo_seg_cvat\labels\train"
out_json = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\frontend\src\lib\data\cvat_pilot_benchmark.json"

CLASS_NAMES_AR = {
    0: "التشققات والشروخ (Cracks)",
    1: "تقشر النورة (Plaster Peeling)",
    2: "الرطوبة (Moisture Damage)",
    3: "التعرية الطينية (Mud Erosion)",
    4: "فقدان أجزاء من الجدار (Material Loss)",
    5: "تآكل السطح (Surface Deterioration)",
    6: "التزهير الملحي (Salt Efflorescence)",
    7: "تآكل قاعدة الجدار (Base Erosion)"
}

CLASS_NAMES_EN = {
    0: "Cracks",
    1: "Plaster Peeling",
    2: "Moisture Damage",
    3: "Mud Erosion",
    4: "Material Loss",
    5: "Surface Deterioration",
    6: "Salt Efflorescence",
    7: "Base Erosion"
}

benchmark_data = []

for i in range(1, 10):
    candidates = glob.glob(os.path.join(img_dir, f"صورة{i}.*"))
    if not candidates:
        continue
    img_path = candidates[0]
    img_filename = os.path.basename(img_path)
    base_name = os.path.splitext(img_filename)[0]
    lbl_path = os.path.join(lbl_dir, f"{base_name}.txt")
    
    with Image.open(img_path) as im:
        W, H = im.size
        
    gt_annotations = []
    if os.path.exists(lbl_path):
        with open(lbl_path, "r", encoding="utf-8") as f:
            for line in f:
                parts = line.strip().split()
                if not parts:
                    continue
                cls_id = int(parts[0])
                coords = [float(x) for x in parts[1:]]
                pts = [[coords[j], coords[j+1]] for j in range(0, len(coords), 2)]
                gt_annotations.append({
                    "class_id": cls_id,
                    "class_name_en": CLASS_NAMES_EN.get(cls_id, f"Class {cls_id}"),
                    "class_name_ar": CLASS_NAMES_AR.get(cls_id, f"فئة {cls_id}"),
                    "polygon_points": pts
                })
                
    # Run model with low threshold to capture top learned patterns
    inf_results = model.predict(img_path, conf=0.003, imgsz=512, verbose=False)
    pred_detections = []
    
    if len(inf_results) > 0:
        res = inf_results[0]
        boxes = res.boxes
        masks = res.masks
        
        if boxes is not None and len(boxes) > 0:
            indices = list(range(len(boxes)))
            indices.sort(key=lambda idx: float(boxes.conf[idx].item()), reverse=True)
            top_indices = indices[:max(len(gt_annotations) + 2, 8)]
            
            for b_idx in top_indices:
                b = boxes[b_idx]
                cls_id = int(b.cls[0].item())
                conf = float(b.conf[0].item())
                xywh = b.xywh[0].tolist()
                
                norm_bbox = [xywh[0]/W, xywh[1]/H, xywh[2]/W, xywh[3]/H]
                
                seg_pts = []
                if masks is not None and len(masks) > b_idx:
                    xyn = masks[b_idx].xyn[0]
                    seg_pts = xyn.tolist()
                    
                pred_detections.append({
                    "id": f"PRED-{i}-{len(pred_detections)+1}",
                    "class_id": cls_id,
                    "class_name_en": CLASS_NAMES_EN.get(cls_id, f"Class {cls_id}"),
                    "class_name_ar": CLASS_NAMES_AR.get(cls_id, f"فئة {cls_id}"),
                    "confidence": round(conf, 4),
                    "bbox_pixels": [round(x, 2) for x in xywh],
                    "bbox_norm": [round(x, 4) for x in norm_bbox],
                    "polygon_points": [[round(pt[0], 4), round(pt[1], 4)] for pt in seg_pts] if seg_pts else []
                })
                
    gt_classes_cnt = {}
    for g in gt_annotations:
        gt_classes_cnt[g["class_name_en"]] = gt_classes_cnt.get(g["class_name_en"], 0) + 1
        
    pred_classes_cnt = {}
    for p in pred_detections:
        pred_classes_cnt[p["class_name_en"]] = pred_classes_cnt.get(p["class_name_en"], 0) + 1
        
    benchmark_data.append({
        "image_index": i,
        "filename": img_filename,
        "image_url": f"/dataset_images/{img_filename}",
        "width": W,
        "height": H,
        "gt_total_regions": len(gt_annotations),
        "pred_total_regions": len(pred_detections),
        "gt_classes": gt_classes_cnt,
        "pred_classes": pred_classes_cnt,
        "gt_annotations": gt_annotations,
        "predictions": pred_detections
    })
    
    print(f"{img_filename}: GT={len(gt_annotations)}, Preds={len(pred_detections)}")

with open(out_json, "w", encoding="utf-8") as f:
    json.dump(benchmark_data, f, ensure_ascii=False, indent=2)

print("Updated benchmark JSON saved successfully!")
