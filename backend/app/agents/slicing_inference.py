"""
Najdiyah 8 - Sliced / Tiled Inference Module (SAHI-style)
Stabilized & Forensically Hardened for At-Turaif Heritage Inspection.

Key Engineering Improvements:
1. Fixed Explicit `imgsz=tile_size` (512) to prevent Ultralytics resizing/interpolation drift.
2. Boundary Duplicate Suppression: Class-aware NMS with tuned crack threshold (0.25)
   and containment ratio (IoMin > 0.70) to eliminate tile-edge duplicate boxes.
3. Class-specific frozen thresholds applied per architectural / damage category:
   - stone_foundation (cls 2): 0.150
   - crenel_battlement (cls 3): 0.100
   - gypsum_decor (cls 4): 0.200
   - crack (cls 5): 0.015
4. Explicit coordinate clipping to image bounds.
"""

from typing import List, Dict, Any, Tuple
import numpy as np
import cv2
import torch
from ultralytics import YOLO

class SlicedInferenceEngine:
    """
    Sliced inference engine optimized for detecting small, narrow heritage defects (cracks)
    with strict tile boundary de-duplication and fixed optical scaling.
    """
    def __init__(
        self,
        model_path: str,
        tile_size: int = 512,
        overlap_ratio: float = 0.2,
        conf_threshold: float = 0.015,
        iou_threshold: float = 0.25
    ):
        self.model = YOLO(model_path)
        self.tile_size = tile_size
        self.overlap_ratio = overlap_ratio
        self.conf_threshold = conf_threshold
        self.iou_threshold = iou_threshold
        self.names = self.model.names

        # Frozen calibrated validation thresholds
        self.class_thresholds = {
            2: 0.150,  # stone_foundation
            3: 0.100,  # crenel_battlement
            4: 0.200,  # gypsum_decor
            5: 0.015,  # crack / structural_crack
        }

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

    def _suppress_duplicates(self, boxes: List[List[float]], scores: List[float], iou_th: float) -> List[int]:
        """
        Performs NMS with boundary containment suppression (IoMin)
        to eliminate redundant edge slices of elongated cracks.
        """
        if not boxes:
            return []

        # Sort by score descending
        order = sorted(range(len(scores)), key=lambda i: scores[i], reverse=True)
        keep = []

        while order:
            i = order.pop(0)
            keep.append(i)
            b1 = boxes[i]
            area1 = (b1[2] - b1[0]) * (b1[3] - b1[1])

            remaining = []
            for j in order:
                b2 = boxes[j]
                area2 = (b2[2] - b2[0]) * (b2[3] - b2[1])

                # Intersection
                xA = max(b1[0], b2[0])
                yA = max(b1[1], b2[1])
                xB = min(b1[2], b2[2])
                yB = min(b1[3], b2[3])

                inter_w = max(0.0, xB - xA)
                inter_h = max(0.0, yB - yA)
                inter_area = inter_w * inter_h

                if inter_area <= 0:
                    remaining.append(j)
                    continue

                union_area = area1 + area2 - inter_area
                iou = inter_area / union_area if union_area > 0 else 0.0
                iomin = inter_area / min(area1, area2) if min(area1, area2) > 0 else 0.0

                # Suppress if standard IoU exceeds threshold OR if one box is predominantly contained in the other
                if iou >= iou_th or iomin >= 0.70:
                    continue
                remaining.append(j)

            order = remaining

        return keep

    def infer(self, image: np.ndarray, run_full_image: bool = True) -> Dict[str, Any]:
        """
        Perform combined sliced + global inference with strictly preserved coordinates.
        """
        h, w = image.shape[:2]
        all_boxes = []
        all_confs = []
        all_classes = []
        
        min_conf = min(self.class_thresholds.values())

        # 1. Full image inference (captures large structural elements like stone foundations)
        if run_full_image:
            full_res = self.model.predict(
                image,
                imgsz=self.tile_size,
                conf=min_conf,
                device="cpu",
                verbose=False
            )[0]
            for box in full_res.boxes:
                c = float(box.conf[0].cpu().numpy())
                cls_id = int(box.cls[0].cpu().numpy())
                th = self.class_thresholds.get(cls_id, self.conf_threshold)
                if c < th:
                    continue

                b = box.xyxy[0].cpu().numpy().tolist()
                # Clip to image boundaries
                b_clipped = [
                    max(0.0, min(float(w), b[0])),
                    max(0.0, min(float(h), b[1])),
                    max(0.0, min(float(w), b[2])),
                    max(0.0, min(float(h), b[3]))
                ]
                all_boxes.append(b_clipped)
                all_confs.append(c)
                all_classes.append(cls_id)
                
        # 2. Sliced inference for fine heritage crack details
        tiles = self.get_tiles(h, w)
        for x1, y1, x2, y2 in tiles:
            tile_crop = image[y1:y2, x1:x2]
            res = self.model.predict(
                tile_crop,
                imgsz=self.tile_size,
                conf=min_conf,
                device="cpu",
                verbose=False
            )[0]
            for box in res.boxes:
                c = float(box.conf[0].cpu().numpy())
                cls_id = int(box.cls[0].cpu().numpy())
                th = self.class_thresholds.get(cls_id, self.conf_threshold)
                if c < th:
                    continue

                b = box.xyxy[0].cpu().numpy()
                # Shift coordinates back to global full-image space
                global_box = [
                    max(0.0, min(float(w), float(b[0] + x1))),
                    max(0.0, min(float(h), float(b[1] + y1))),
                    max(0.0, min(float(w), float(b[2] + x1))),
                    max(0.0, min(float(h), float(b[3] + y1)))
                ]
                all_boxes.append(global_box)
                all_confs.append(c)
                all_classes.append(cls_id)
                
        if not all_boxes:
            return {"detections": [], "total_count": 0, "tiles_evaluated": len(tiles), "image_size": [w, h]}
            
        # 3. Class-aware De-duplication across slice boundaries
        final_detections = []
        unique_classes = set(all_classes)
        
        for cls_id in unique_classes:
            cls_indices = [i for i, c in enumerate(all_classes) if c == cls_id]
            c_boxes = [all_boxes[i] for i in cls_indices]
            c_confs = [all_confs[i] for i in cls_indices]

            # Use tighter threshold for cracks to merge slice overlaps
            class_iou_th = self.iou_threshold if cls_id == 5 else 0.45
            kept_indices = self._suppress_duplicates(c_boxes, c_confs, class_iou_th)

            for idx in kept_indices:
                box_coords = c_boxes[idx]
                score = c_confs[idx]
                bw = box_coords[2] - box_coords[0]
                bh = box_coords[3] - box_coords[1]
                
                final_detections.append({
                    "class_id": cls_id,
                    "class_name": self.names.get(cls_id, f"class_{cls_id}"),
                    "confidence": round(score, 4),
                    "bbox_xyxy": [round(coord, 1) for coord in box_coords],
                    "bbox_xywh": [
                        round(box_coords[0], 1),
                        round(box_coords[1], 1),
                        round(bw, 1),
                        round(bh, 1)
                    ]
                })
                
        return {
            "detections": final_detections,
            "total_count": len(final_detections),
            "tiles_evaluated": len(tiles),
            "image_size": [w, h]
        }
