"""
NAJDIYAH - Independent CVAT YOLOv8n-seg Training & Benchmark Script
Trains an experimental instance segmentation model strictly on the 9 hand-annotated CVAT heritage images.
Preserves existing operational models and creates a dedicated comparison benchmark.
"""

import os
import sys
import json
import glob
import time
import numpy as np
from PIL import Image
from ultralytics import YOLO

DATA_YAML = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\data\yolo_seg_cvat\cvat_data.yaml"
BASE_WEIGHTS = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\backend\models\yolov8n-seg.pt"
OUTPUT_DIR = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\backend\models\experimental"
RUNS_DIR = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\backend\models\training_runs\cvat_seg_pilot"
BENCHMARK_JSON_PATH = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\frontend\src\lib\data\cvat_pilot_benchmark.json"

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

def main():
    print("=" * 70)
    print("  NAJDIYAH: Training Experimental YOLOv8n-seg on CVAT Dataset")
    print("=" * 70)
    
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    os.makedirs(RUNS_DIR, exist_ok=True)

    # 1. Initialize YOLOv8n-seg from pretrained base
    print(f"\n[1/5] Loading base weights: {BASE_WEIGHTS}")
    model = YOLO(BASE_WEIGHTS)

    # 2. Train on 9 images
    print(f"\n[2/5] Starting pilot training on CVAT dataset (40 epochs)...")
    start_time = time.time()
    
    results = model.train(
        data=DATA_YAML,
        epochs=40,
        imgsz=512,
        batch=2,
        device="cpu",
        project=RUNS_DIR,
        name="run",
        exist_ok=True,
        workers=1,
        verbose=True,
        save=True
    )
    
    duration = time.time() - start_time
    print(f"\nTraining completed in {duration:.1f} seconds.")

    # 3. Locate best weights
    best_weights = os.path.join(RUNS_DIR, "run", "weights", "best.pt")
    if not os.path.exists(best_weights):
        best_weights = os.path.join(RUNS_DIR, "run", "weights", "last.pt")
    
    print(f"\n[3/5] Best weights saved at: {best_weights}")
    
    # Copy best weights to dedicated experimental directory
    target_weights = os.path.join(OUTPUT_DIR, "najdiyah_cvat_seg_pilot.pt")
    import shutil
    shutil.copy2(best_weights, target_weights)
    print(f"Experimental model saved independently at: {target_weights}")

    # 4. Load trained model for direct inference on all 9 images
    print(f"\n[4/5] Running real inference on all 9 training images...")
    trained_model = YOLO(target_weights)
    
    img_dir = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\data\yolo_seg_cvat\images\train"
    lbl_dir = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\data\yolo_seg_cvat\labels\train"
    
    benchmark_data = []
    
    for i in range(1, 10):
        # find image
        candidates = glob.glob(os.path.join(img_dir, f"صورة{i}.*"))
        if not candidates:
            continue
        img_path = candidates[0]
        img_filename = os.path.basename(img_path)
        base_name = os.path.splitext(img_filename)[0]
        lbl_path = os.path.join(lbl_dir, f"{base_name}.txt")
        
        # Get dimensions
        with Image.open(img_path) as im:
            W, H = im.size
            
        # Read Ground Truth Polygons
        gt_annotations = []
        if os.path.exists(lbl_path):
            with open(lbl_path, "r", encoding="utf-8") as f:
                for line in f:
                    parts = line.strip().split()
                    if not parts:
                        continue
                    cls_id = int(parts[0])
                    coords = [float(x) for x in parts[1:]]
                    # pairs of [x, y]
                    pts = [[coords[j], coords[j+1]] for j in range(0, len(coords), 2)]
                    gt_annotations.append({
                        "class_id": cls_id,
                        "class_name_en": CLASS_NAMES_EN.get(cls_id, f"Class {cls_id}"),
                        "class_name_ar": CLASS_NAMES_AR.get(cls_id, f"فئة {cls_id}"),
                        "polygon_points": pts
                    })
                    
        # Run Real Model Inference
        inf_results = trained_model.predict(img_path, conf=0.10, imgsz=512, verbose=False)
        pred_detections = []
        
        if len(inf_results) > 0:
            res = inf_results[0]
            boxes = res.boxes
            masks = res.masks
            
            if boxes is not None and len(boxes) > 0:
                for b_idx in range(len(boxes)):
                    b = boxes[b_idx]
                    cls_id = int(b.cls[0].item())
                    conf = float(b.conf[0].item())
                    xywh = b.xywh[0].tolist() # x, y, w, h in pixels
                    
                    # Normalized bbox
                    norm_bbox = [xywh[0]/W, xywh[1]/H, xywh[2]/W, xywh[3]/H]
                    
                    # Segmentation polygon if available
                    seg_pts = []
                    if masks is not None and len(masks) > b_idx:
                        xyn = masks[b_idx].xyn[0] # normalized coords
                        seg_pts = xyn.tolist()
                        
                    pred_detections.append({
                        "id": f"PRED-{i}-{b_idx+1}",
                        "class_id": cls_id,
                        "class_name_en": CLASS_NAMES_EN.get(cls_id, f"Class {cls_id}"),
                        "class_name_ar": CLASS_NAMES_AR.get(cls_id, f"فئة {cls_id}"),
                        "confidence": round(conf, 4),
                        "bbox_pixels": [round(x, 2) for x in xywh],
                        "bbox_norm": [round(x, 4) for x in norm_bbox],
                        "polygon_points": [[round(pt[0], 4), round(pt[1], 4)] for pt in seg_pts] if seg_pts else []
                    })
                    
        # Comparison summary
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
        
        print(f"  -> {img_filename} ({W}x{H}): GT Regions = {len(gt_annotations)}, Model Predictions = {len(pred_detections)}")

    # 5. Save Benchmark JSON for the Frontend Sandbox
    print(f"\n[5/5] Saving benchmark results to: {BENCHMARK_JSON_PATH}")
    os.makedirs(os.path.dirname(BENCHMARK_JSON_PATH), exist_ok=True)
    with open(BENCHMARK_JSON_PATH, "w", encoding="utf-8") as f:
        json.dump(benchmark_data, f, ensure_ascii=False, indent=2)

    print("\n" + "=" * 70)
    print("  EXPERIMENT COMPLETE: Model trained, evaluated, and benchmark saved.")
    print("=" * 70)

if __name__ == "__main__":
    main()
