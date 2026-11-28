"""
Najdiyah 8 - Visual Validation Comparison Generator
Renders side-by-side comparative diagnostics for field photographs:
1. Ground Truth Annotations
2. Baseline Model Detections (showing crack omissions)
3. Experimental v2 Model + Sliced Inference (demonstrating recovered crack recall)
Saves results to data/audit/visual_improvements/
"""

import os
import sys
import cv2
import numpy as np
from pathlib import Path

# Add project root to sys.path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from ultralytics import YOLO
from backend.app.agents.slicing_inference import SlicedInferenceEngine

def draw_boxes(img, boxes, color, label_prefix=""):
    out = img.copy()
    for b in boxes:
        # b: {"cls_name": str, "conf": float or None, "box": [x1, y1, x2, y2]}
        x1, y1, x2, y2 = map(int, b["box"])
        cv2.rectangle(out, (x1, y1), (x2, y2), color, 3)
        lbl = b.get("cls_name", "")
        if b.get("conf") is not None:
            lbl += f" {b['conf']:.2f}"
        if label_prefix:
            lbl = f"{label_prefix}: {lbl}"
            
        cv2.putText(out, lbl, (x1, max(25, y1 - 10)), cv2.FONT_HERSHEY_SIMPLEX, 0.65, color, 2)
    return out

def generate_comparisons():
    test_img_dir = Path(r"C:\Users\sdfra\Desktop\byader\data\najdiyah_turaif_v2\03_task_datasets\task3_yolo_element_detection\images\test")
    test_lbl_dir = Path(r"C:\Users\sdfra\Desktop\byader\data\najdiyah_turaif_v2\03_task_datasets\task3_yolo_element_detection\labels\test")
    
    baseline_path = Path(r"C:\Users\sdfra\Desktop\byader\najdiyah-8\backend\models\najdiyah_heritage_yolo.pt")
    v2_exp_path = Path(r"C:\Users\sdfra\Desktop\byader\najdiyah-8\backend\models\experimental\najdiyah_heritage_yolo_v2_exp.pt")
    out_dir = Path(r"C:\Users\sdfra\Desktop\byader\najdiyah-8\data\audit\visual_improvements")
    out_dir.mkdir(parents=True, exist_ok=True)
    
    class_names = {
        0: "window", 1: "door", 2: "stone_foundation", 3: "crenel", 4: "gypsum", 5: "crack"
    }
    
    baseline_model = YOLO(str(baseline_path))
    sliced_engine = SlicedInferenceEngine(str(v2_exp_path), tile_size=512, overlap_ratio=0.2, conf_threshold=0.15)
    
    selected_samples = ["yolo_turaif_0129", "yolo_turaif_0130", "yolo_turaif_0131", "yolo_turaif_0132"]
    
    for stem in selected_samples:
        img_p = test_img_dir / f"{stem}.jpg"
        lbl_p = test_lbl_dir / f"{stem}.txt"
        if not img_p.exists():
            continue
            
        img = cv2.imread(str(img_p))
        h, w = img.shape[:2]
        
        # 1. Ground Truth
        gt_boxes = []
        if lbl_p.exists():
            for line in lbl_p.read_text().strip().split("\n"):
                if not line.strip(): continue
                p = line.split()
                c = int(p[0])
                cx, cy, bw, bh = map(float, p[1:])
                gt_boxes.append({
                    "cls_name": class_names.get(c, str(c)),
                    "conf": None,
                    "box": [(cx - bw/2)*w, (cy - bh/2)*h, (cx + bw/2)*w, (cy + bh/2)*h]
                })
        img_gt = draw_boxes(img, gt_boxes, (0, 255, 0), "GT") # Green
        
        # 2. Baseline Model Predictions
        res_base = baseline_model.predict(img, conf=0.15, verbose=False)[0]
        base_boxes = []
        for box in res_base.boxes:
            c = int(box.cls[0].cpu().numpy())
            base_boxes.append({
                "cls_name": class_names.get(c, str(c)),
                "conf": float(box.conf[0].cpu().numpy()),
                "box": box.xyxy[0].cpu().numpy().tolist()
            })
        img_base = draw_boxes(img, base_boxes, (0, 0, 255), "Base") # Red
        
        # 3. Sliced Experimental Model Predictions
        res_exp = sliced_engine.infer(img)
        exp_boxes = []
        for d in res_exp["detections"]:
            exp_boxes.append({
                "cls_name": class_names.get(d["class_id"], d["class_name"]),
                "conf": d["confidence"],
                "box": d["bbox_xyxy"]
            })
        img_exp = draw_boxes(img, exp_boxes, (255, 128, 0), "ExpV2+Slice") # Blue/Cyan
        
        # Resize panels for multi-view display
        target_h = 600
        aspect = w / h
        target_w = int(target_h * aspect)
        
        p_orig = cv2.resize(img, (target_w, target_h))
        p_gt = cv2.resize(img_gt, (target_w, target_h))
        p_base = cv2.resize(img_base, (target_w, target_h))
        p_exp = cv2.resize(img_exp, (target_w, target_h))
        
        # Add labels to headers
        for panel, title in [(p_orig, "Original Field Photo"), (p_gt, "Ground Truth Annotations"), (p_base, "Baseline Model (2.5% Crack Recall)"), (p_exp, "Improved Exp-v2 + Sliced Inference")]:
            cv2.rectangle(panel, (0, 0), (target_w, 40), (20, 20, 20), -1)
            cv2.putText(panel, title, (15, 28), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (255, 255, 255), 2)
            
        top_row = np.hstack([p_orig, p_gt])
        bot_row = np.hstack([p_base, p_exp])
        composite = np.vstack([top_row, bot_row])
        
        out_path = out_dir / f"comparison_{stem}.jpg"
        cv2.imwrite(str(out_path), composite)
        print(f"Generated comparison card: {out_path}")

if __name__ == "__main__":
    generate_comparisons()
