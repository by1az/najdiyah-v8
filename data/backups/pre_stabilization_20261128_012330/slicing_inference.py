"""
Najdiyah 8 - Sliced / Tiled Inference Module (SAHI-style)
Enables ultra-high resolution inspection of mud-wall micro-cracks by:
1. Subdividing high-resolution field photographs into overlapping tiles (e.g. 512x512, 20% overlap).
2. Running YOLO detection on each tile at full optical detail.
3. Translating bounding box coordinates back to full-image coordinate space.
4. Performing Global Non-Maximum Suppression (NMS) to eliminate duplicate detections in overlap regions.
"""

from typing import List, Dict, Any, Tuple
import numpy as np
import cv2
import torch
from ultralytics import YOLO

class SlicedInferenceEngine:
    """
    Sliced inference engine optimized for detecting small, narrow heritage defects (cracks).
    """
    def __init__(self, model_path: str, tile_size: int = 512, overlap_ratio: float = 0.2, conf_threshold: float = 0.15, iou_threshold: float = 0.45):
        self.model = YOLO(model_path)
        self.tile_size = tile_size
        self.overlap_ratio = overlap_ratio
        self.conf_threshold = conf_threshold
        self.iou_threshold = iou_threshold
        self.names = self.model.names

    def get_tiles(self, img_h: int, img_w: int) -> List[Tuple[int, int, int, int]]:
        """
        Generate (x1, y1, x2, y2) tile slices covering the image with overlap.
        """
        stride = int(self.tile_size * (1.0 - self.overlap_ratio))
        tiles = []
        
        y = 0
        while y < img_h:
            y1 = y
            y2 = min(y + self.tile_size, img_h)
            if y2 - y1 < self.tile_size and img_h >= self.tile_size:
                y1 = max(0, img_h - self.tile_size)
                y2 = img_h
                
            x = 0
            while x < img_w:
                x1 = x
                x2 = min(x + self.tile_size, img_w)
                if x2 - x1 < self.tile_size and img_w >= self.tile_size:
                    x1 = max(0, img_w - self.tile_size)
                    x2 = img_w
                
                tiles.append((x1, y1, x2, y2))
                if x2 == img_w:
                    break
                x += stride
                
            if y2 == img_h:
                break
            y += stride
            
        return list(set(tiles))

    def infer(self, image: np.ndarray, run_full_image: bool = True) -> Dict[str, Any]:
        """
        Perform combined sliced + global inference.
        """
        h, w = image.shape[:2]
        all_boxes = []
        all_confs = []
        all_classes = []
        
        # 1. Full image inference (captures large structures like stone foundations)
        if run_full_image:
            full_res = self.model.predict(image, conf=self.conf_threshold, verbose=False)[0]
            for box in full_res.boxes:
                b = box.xyxy[0].cpu().numpy().tolist()
                c = float(box.conf[0].cpu().numpy())
                cls_id = int(box.cls[0].cpu().numpy())
                all_boxes.append(b)
                all_confs.append(c)
                all_classes.append(cls_id)
                
        # 2. Sliced inference for fine details
        tiles = self.get_tiles(h, w)
        for x1, y1, x2, y2 in tiles:
            tile_crop = image[y1:y2, x1:x2]
            res = self.model.predict(tile_crop, conf=self.conf_threshold, verbose=False)[0]
            for box in res.boxes:
                b = box.xyxy[0].cpu().numpy()
                c = float(box.conf[0].cpu().numpy())
                cls_id = int(box.cls[0].cpu().numpy())
                
                # Shift coordinates back to global
                global_box = [
                    float(b[0] + x1),
                    float(b[1] + y1),
                    float(b[2] + x1),
                    float(b[3] + y1)
                ]
                all_boxes.append(global_box)
                all_confs.append(c)
                all_classes.append(cls_id)
                
        if not all_boxes:
            return {"detections": [], "total_count": 0, "tiles_evaluated": len(tiles)}
            
        # 3. Global Non-Maximum Suppression (class-aware)
        boxes_t = torch.tensor(all_boxes, dtype=torch.float32)
        confs_t = torch.tensor(all_confs, dtype=torch.float32)
        classes_t = torch.tensor(all_classes, dtype=torch.int64)
        
        # Torchvision batched NMS or manual per-class NMS
        final_detections = []
        unique_classes = torch.unique(classes_t)
        
        for cls_id in unique_classes:
            mask = (classes_t == cls_id)
            c_boxes = boxes_t[mask]
            c_confs = confs_t[mask]
            
            # Use OpenCV NMS for lightweight CPU execution without torchvision dependency
            cv_boxes = [[int(b[0]), int(b[1]), int(b[2] - b[0]), int(b[3] - b[1])] for b in c_boxes.tolist()]
            cv_scores = c_confs.tolist()
            
            indices = cv2.dnn.NMSBoxes(cv_boxes, cv_scores, score_threshold=self.conf_threshold, nms_threshold=self.iou_threshold)
            
            if len(indices) > 0:
                for idx in indices.flatten():
                    box_coords = c_boxes[idx].tolist()
                    score = float(c_confs[idx].item())
                    cls_int = int(cls_id.item())
                    final_detections.append({
                        "class_id": cls_int,
                        "class_name": self.names.get(cls_int, f"class_{cls_int}"),
                        "confidence": round(score, 4),
                        "bbox_xyxy": [round(coord, 1) for coord in box_coords],
                        "bbox_xywh": [
                            round(box_coords[0], 1),
                            round(box_coords[1], 1),
                            round(box_coords[2] - box_coords[0], 1),
                            round(box_coords[3] - box_coords[1], 1)
                        ]
                    })
                    
        return {
            "detections": final_detections,
            "total_count": len(final_detections),
            "tiles_evaluated": len(tiles),
            "image_size": [w, h]
        }
