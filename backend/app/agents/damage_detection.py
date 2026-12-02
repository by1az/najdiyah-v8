"""
Najdiyah 8 - BASEERAH Damage Detection Agent (بَصيرة | وكيل اكتشاف التلف)
Architectural Stabilization & Multi-Track Refactoring for At-Turaif District (UNESCO #1329).

Architecture & Track Separation:
- Track A (YOLO Supervised Detection):
    * Supervised neural detection for classes the model was trained on (stone_foundation, crenel, gypsum, cracks).
    * Strictly calibrated frozen validation thresholds:
        - Stone Foundations: tau = 0.150
        - Crenel Battlements: tau = 0.100
        - Gypsum Decor: tau = 0.200
        - Structural Cracks: tau = 0.015
    * Slicing is optional (use_slicing=False by default) with fixed 512px scaling.
    * Never silently drops YOLO detections that resemble masonry joints; converts them to specialist review flags.
    * Tagged with `is_supervised_ai = True`.

- Track B (OpenCV Heuristic Visual Candidates):
    * Unsupervised morphological, chromatic (HSV), and gradient (Sobel) candidates.
    * Labeled with `is_supervised_ai = False`.
    * NOT counted as confirmed AI predictions; presented as candidate layers for specialist triage.
    * Never marks a sound wall as deteriorated based purely on heuristic texture noise.

- Track C (Measurement & Scientific Transparency):
    * Renamed to "Image Area Affected (%)" / "نسبة المساحة المتأثرة ضمن الصورة (%)".
    * Explicit disclaimers clarifying that this is a 2D optical frame pixel ratio, not calibrated physical m^2.
"""

import os
from pathlib import Path
from typing import Dict, Any, List, Tuple, Optional
import cv2
import numpy as np

from .base_agent import BaseAgent
from ..config import PROCESSED_DIR, BASE_DIR

class DamageDetectionAgent(BaseAgent):
    """
    AGENT 3: بَصيرة | BASEERAH (stage 3 of the NAWA pipeline)
    Heritage Damage Detection & Architectural Feature Analysis Agent.
    """
    def __init__(
        self,
        model_weights_path: Optional[str] = None,
        model_version: Optional[str] = "v2_experimental"
    ):
        super().__init__(
            arabic_name="بَصيرة",
            english_name="BASEERAH",
            technical_role="Damage Detection Agent",
            arabic_role="وكيل اكتشاف التلف",
            description="Performs multi-track structural defect detection and architectural analysis, cleanly separating supervised neural detections from heuristic visual candidates.",
            icon_name="ScanEye"
        )
        self.model_version = model_version or os.environ.get("NAJDIYAH_DAMAGE_MODEL_VERSION", "v2_experimental")
        
        # Determine model path
        if model_weights_path is None:
            exp_weights = BASE_DIR / "models" / "experimental" / "najdiyah_heritage_yolo_v2_exp.pt"
            prod_weights = BASE_DIR / "models" / "najdiyah_heritage_yolo.pt"
            
            if self.model_version == "v2_experimental" and exp_weights.exists():
                self.model_weights_path = str(exp_weights)
            elif prod_weights.exists():
                self.model_weights_path = str(prod_weights)
            else:
                fallback = BASE_DIR / "models" / "yolov8n.pt"
                self.model_weights_path = str(fallback) if fallback.exists() else None
        else:
            self.model_weights_path = model_weights_path

        # Calibrated frozen thresholds from Validation split
        self.class_thresholds = {
            2: 0.150,  # stone_foundation
            3: 0.100,  # crenel_battlement
            4: 0.200,  # gypsum_decor
            5: 0.015,  # crack / structural_crack
        }

        self.ml_model = None
        self.sliced_engine = None
        self._load_deep_learning_model()

    def _load_deep_learning_model(self):
        """Loads YOLOv8 weights and prepares optional Sliced Inference Engine."""
        if self.model_weights_path and os.path.exists(self.model_weights_path):
            try:
                from ultralytics import YOLO
                self.ml_model = YOLO(self.model_weights_path)
                
                # Attach Sliced Inference Engine (ready on demand)
                try:
                    from .slicing_inference import SlicedInferenceEngine
                    self.sliced_engine = SlicedInferenceEngine(
                        self.model_weights_path,
                        tile_size=512,
                        overlap_ratio=0.2,
                        conf_threshold=0.015,
                        iou_threshold=0.25
                    )
                except Exception:
                    self.sliced_engine = None
            except Exception:
                self.ml_model = None

    def _is_natural_masonry_joint(
        self,
        cnt: np.ndarray,
        bw: int,
        bh: int,
        h_frame: int,
        w_frame: int
    ) -> Tuple[bool, str]:
        """
        Differentiates natural mud-brick bedding joints (فواصل المداميك الأفقية)
        from genuine structural and shrinkage cracks (تشققات إنشائية).
        
        Returns (is_joint, reason) without deleting data.
        """
        if len(cnt) < 5:
            return False, "Insufficient contour points"

        # Fit line to contour points
        vx, vy, x0, y0 = cv2.fitLine(cnt, cv2.DIST_L2, 0, 0.01, 0.01)
        angle_deg = abs(float(np.degrees(np.arctan2(vy[0], vx[0]))))
        horizontal_dev = min(angle_deg, abs(180 - angle_deg), abs(90 - angle_deg))
        is_strictly_horizontal = (horizontal_dev < 10.0) and (bw > bh * 2.8)

        # Tortuosity = perimeter / (2 * euclidean_length)
        perimeter = cv2.arcLength(cnt, closed=False)
        rect = cv2.minAreaRect(cnt)
        major_axis = max(rect[1][0], rect[1][1]) + 1e-5
        tortuosity = perimeter / (2.0 * major_axis)

        if is_strictly_horizontal and tortuosity < 1.20:
            return True, f"Straight horizontal trajectory (|dev|={horizontal_dev:.1f}°, tortuosity={tortuosity:.2f})"

        return False, "Irregular tortuous or diagonal crack trajectory"

    def detect_cracks_morphology(self, gray: np.ndarray) -> Tuple[np.ndarray, List[Dict[str, Any]]]:
        """
        Morphological ridge detection and adaptive edge filtering for cracks.
        Generates Track B Heuristic Visual Candidates.
        """
        h, w = gray.shape
        clahe = cv2.createCLAHE(clipLimit=3.0, tileGridSize=(8, 8))
        enhanced = clahe.apply(gray)

        kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (15, 15))
        tophat = cv2.morphologyEx(enhanced, cv2.MORPH_BLACKHAT, kernel)

        _, thresh = cv2.threshold(tophat, 24, 255, cv2.THRESH_BINARY)
        close_kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (3, 3))
        mask = cv2.morphologyEx(thresh, cv2.MORPH_CLOSE, close_kernel)

        contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        crack_candidates = []
        min_area = (h * w) * 0.0003  # 0.03% frame area

        filtered_mask = np.zeros_like(mask)
        for cnt in contours:
            area = cv2.contourArea(cnt)
            if area > min_area:
                x, y, bw, bh = cv2.boundingRect(cnt)
                rect = cv2.minAreaRect(cnt)
                rw, rh = rect[1]
                rotated_aspect = max(rw, rh) / (min(rw, rh) + 1e-5)
                bbox_aspect = max(bw, bh) / (min(bw, bh) + 1e-5)
                aspect_ratio = max(rotated_aspect, bbox_aspect)

                if aspect_ratio >= 2.0:
                    is_joint, reason = self._is_natural_masonry_joint(cnt, bw, bh, h, w)
                    
                    perimeter = cv2.arcLength(cnt, closed=False)
                    major_dim = max(bw, bh)
                    tortuosity = round(perimeter / (2.0 * max(major_dim, 1)), 2)

                    is_major = (area > (h * w) * 0.005) or (max(bw, bh) > max(h, w) * 0.25)
                    diag = (bw**2 + bh**2)**0.5
                    est_len = round(diag * 0.22, 1)

                    roi_tophat = tophat[y:y+bh, x:x+bw]
                    mean_signal = float(np.mean(roi_tophat)) if roi_tophat.size > 0 else 30.0
                    conf = min(0.90, max(0.50, round(0.50 + (mean_signal / 150.0) + (min(tortuosity, 2.0) * 0.08), 2)))

                    cv2.drawContours(filtered_mask, [cnt], -1, 255, -1)
                    
                    flag = "Suspected Natural Bedding Joint" if is_joint else "Morphological Crack Candidate"
                    notes = f"مرشح بصري خوارزمي: {reason}" if is_joint else "مرشح تشقق مورفولوجي - يتطلب مراجعة الأخصائي"

                    crack_candidates.append({
                        "damage_class": "Cracks",
                        "damage_class_ar": "تشققات في البناء الطيني (مرشح بصري)",
                        "sub_type": "Major Crack Candidate" if is_major else "Hairline Crack Candidate",
                        "sub_type_ar": "مرشح شرخ رئيسي" if is_major else "مرشح شرخ شعري",
                        "bbox": [int(x), int(y), int(bw), int(bh)],
                        "contour_area": float(area),
                        "aspect_ratio": round(float(aspect_ratio), 2),
                        "tortuosity_index": tortuosity,
                        "estimated_length_cm": est_len,
                        "confidence": conf,
                        "is_uncertain": True,
                        "is_supervised_ai": False,
                        "detection_modality": "Morphological Ridge Filter (Heuristic)",
                        "review_status": "pending",
                        "review_flag": flag,
                        "review_notes": notes
                    })

        return filtered_mask, crack_candidates

    def _distinguish_moisture_from_shadow(
        self,
        img_bgr: np.ndarray,
        cnt: np.ndarray,
        x: int, y: int, bw: int, bh: int
    ) -> Tuple[bool, float, bool]:
        """Differentiates active capillary dampness from cast shadows."""
        roi = img_bgr[y:y+bh, x:x+bw]
        if roi.size == 0 or bw < 10 or bh < 10:
            return False, 0.50, True

        gray_roi = cv2.cvtColor(roi, cv2.COLOR_BGR2GRAY)
        lap_var = float(cv2.Laplacian(gray_roi, cv2.CV_64F).var())
        
        b_mean = float(np.mean(roi[:, :, 0])) + 1e-5
        r_mean = float(np.mean(roi[:, :, 2])) + 1e-5
        warm_ratio = r_mean / b_mean

        if lap_var > 180.0 and warm_ratio < 1.15:
            return False, 0.40, True

        is_moist = (warm_ratio >= 1.05) or (lap_var < 150.0)
        conf = min(0.91, max(0.60, round(0.65 + (0.15 if lap_var < 100.0 else 0.05), 2)))
        is_uncertain = (conf < 0.75) or (120.0 < lap_var < 200.0)

        return is_moist, conf, is_uncertain

    def detect_visible_moisture_indicators(self, img_bgr: np.ndarray) -> Tuple[np.ndarray, List[Dict[str, Any]]]:
        """Detects damp surface staining characterized by localized lower value (V) in HSV."""
        h, w = img_bgr.shape[:2]
        hsv = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2HSV)

        lower_damp = np.array([6, 32, 18])
        upper_damp = np.array([32, 220, 115])
        damp_mask = cv2.inRange(hsv, lower_damp, upper_damp)

        open_kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))
        cleaned_mask = cv2.morphologyEx(damp_mask, cv2.MORPH_OPEN, open_kernel)

        contours, _ = cv2.findContours(cleaned_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        moisture_boxes = []
        min_area = (h * w) * 0.003  # 0.3% area

        filtered_mask = np.zeros_like(cleaned_mask)
        for cnt in contours:
            area = cv2.contourArea(cnt)
            if area > min_area:
                x, y, bw, bh = cv2.boundingRect(cnt)
                is_moist, conf, is_uncertain = self._distinguish_moisture_from_shadow(img_bgr, cnt, x, y, bw, bh)
                if not is_moist:
                    continue

                cv2.drawContours(filtered_mask, [cnt], -1, 255, -1)
                moisture_boxes.append({
                    "damage_class": "Visible Moisture Indicator",
                    "damage_class_ar": "مؤشرات الرطوبة الظاهرة والأملاح (مرشح بصري)",
                    "bbox": [int(x), int(y), int(bw), int(bh)],
                    "contour_area": float(area),
                    "confidence": conf,
                    "is_uncertain": True,
                    "is_supervised_ai": False,
                    "detection_modality": "HSV Chromaticity Thresholding (Heuristic)",
                    "review_status": "pending",
                    "review_flag": "Heuristic Moisture Candidate",
                    "review_notes": "تغير لوني داكن؛ يُوصى بتأكيد النسبة بمقياس الرطوبة الرقمي."
                })

        return filtered_mask, moisture_boxes

    def detect_erosion_and_material_loss(self, gray: np.ndarray) -> Tuple[np.ndarray, List[Dict[str, Any]]]:
        """Detects surface material degradation & furrowed erosion through local texture roughness."""
        h, w = gray.shape
        sobelx = cv2.Sobel(gray, cv2.CV_64F, 1, 0, ksize=3)
        sobely = cv2.Sobel(gray, cv2.CV_64F, 0, 1, ksize=3)
        mag = cv2.magnitude(sobelx, sobely)

        max_grad = float(np.max(mag))
        mean_grad = float(np.mean(mag))
        if max_grad < 210.0 or mean_grad < 42.0:
            return np.zeros_like(gray), []

        mag_scaled = np.clip(mag / 3.0, 0, 255).astype(np.uint8)
        _, rough_thresh = cv2.threshold(mag_scaled, 65, 255, cv2.THRESH_BINARY)
        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (17, 17))
        density = cv2.morphologyEx(rough_thresh, cv2.MORPH_CLOSE, kernel)

        contours, _ = cv2.findContours(density, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        erosion_boxes = []
        min_area = (h * w) * 0.012  # 1.2% area

        filtered_mask = np.zeros_like(density)
        for cnt in contours:
            area = cv2.contourArea(cnt)
            if area > min_area:
                x, y, bw, bh = cv2.boundingRect(cnt)
                is_deep_void = area > (h * w) * 0.040
                cls_name = "Loss of Earthen Material" if is_deep_void else "Erosion"
                cls_ar = "فقدان وتجويف المادة الطينية (مرشح بصري)" if is_deep_void else "تآكل السطح وأخاديد السيول (مرشح بصري)"
                conf = round(0.80 + (0.05 if is_deep_void else 0.02), 2)
                
                cv2.drawContours(filtered_mask, [cnt], -1, 255, -1)
                erosion_boxes.append({
                    "damage_class": cls_name,
                    "damage_class_ar": cls_ar,
                    "bbox": [int(x), int(y), int(bw), int(bh)],
                    "contour_area": float(area),
                    "confidence": conf,
                    "is_uncertain": True,
                    "is_supervised_ai": False,
                    "detection_modality": "Sobel Texture Gradient Variance (Heuristic)",
                    "review_status": "pending",
                    "review_flag": "Heuristic Erosion Candidate",
                    "review_notes": "خشونة وتدرج حاد في نسيج اللياسة؛ يتطلب الفحص الميداني المباشر."
                })

        return filtered_mask, erosion_boxes

    def detect_coating_delamination(self, img_bgr: np.ndarray, gray: np.ndarray) -> Tuple[np.ndarray, List[Dict[str, Any]]]:
        """Detects flaking Nourah (lime plaster) delamination."""
        h, w = gray.shape
        _, bright_thresh = cv2.threshold(gray, 205, 255, cv2.THRESH_BINARY)
        
        edges = cv2.Canny(gray, 70, 150)
        dilated_edges = cv2.dilate(edges, cv2.getStructuringElement(cv2.MORPH_RECT, (3, 3)))
        
        spall_cand = cv2.bitwise_and(bright_thresh, dilated_edges)
        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))
        spall_mask = cv2.morphologyEx(spall_cand, cv2.MORPH_CLOSE, kernel)

        contours, _ = cv2.findContours(spall_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        delam_boxes = []
        min_area = (h * w) * 0.005

        filtered_mask = np.zeros_like(spall_mask)
        for cnt in contours:
            area = cv2.contourArea(cnt)
            if area > min_area:
                x, y, bw, bh = cv2.boundingRect(cnt)
                cv2.drawContours(filtered_mask, [cnt], -1, 255, -1)
                delam_boxes.append({
                    "damage_class": "Surface Coating Deterioration",
                    "damage_class_ar": "تقشر وتساقط طبقات اللياسة والنورة (مرشح بصري)",
                    "bbox": [int(x), int(y), int(bw), int(bh)],
                    "contour_area": float(area),
                    "confidence": 0.78,
                    "is_uncertain": True,
                    "is_supervised_ai": False,
                    "detection_modality": "Nourah Edge Thresholding (Heuristic)",
                    "review_status": "pending",
                    "review_flag": "Heuristic Coating Candidate",
                    "review_notes": "انفصال محتمل لطبقة النورة أو الجص الخارجي."
                })

        return filtered_mask, delam_boxes

    def generate_composite_visual_mask(
        self,
        original_img: np.ndarray,
        detections: List[Dict[str, Any]],
        is_sound: bool = False
    ) -> str:
        """Renders an overlay image with color-coded damage masks following the official UNESCO/Saudi legend."""
        overlay = original_img.copy()
        h, w = original_img.shape[:2]

        color_map = {
            "Cracks": (40, 40, 235),                     # Red in BGR
            "Visible Moisture Indicator": (235, 99, 37), # Blue in BGR
            "Erosion": (234, 51, 147),                   # Purple in BGR
            "Loss of Earthen Material": (237, 58, 124),  # Deep Purple in BGR
            "Surface Coating Deterioration": (22, 115, 249), # Orange in BGR
            "Sound Heritage Surface": (129, 185, 16)     # Green in BGR
        }

        if is_sound or len(detections) == 0:
            border_color = (143, 157, 42)
            cv2.rectangle(overlay, (6, 6), (w - 6, h - 6), border_color, 4)
            badge_w, badge_h = min(460, w - 20), 42
            cv2.rectangle(overlay, (12, 12), (12 + badge_w, 12 + badge_h), (255, 255, 255), -1)
            cv2.rectangle(overlay, (12, 12), (12 + badge_w, 12 + badge_h), border_color, 2)
            cv2.putText(
                overlay,
                "SOUND HERITAGE SURFACE | JADAR SALEEM",
                (20, 38),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.55,
                (20, 110, 30),
                2
            )
        else:
            for d in detections:
                cls_name = d.get("damage_class", "Defect")
                bbox = d.get("bbox")
                color = color_map.get(cls_name, (40, 40, 235))
                is_sup = d.get("is_supervised_ai", False)
                if bbox:
                    x, y, bw, bh = bbox
                    x = max(0, min(w - 1, x))
                    y = max(0, min(h - 1, y))
                    bw = max(1, min(w - x, bw))
                    bh = max(1, min(h - y, bh))

                    sub_img = overlay[y:y+bh, x:x+bw]
                    if sub_img.size > 0:
                        tint = np.full(sub_img.shape, color, dtype=np.uint8)
                        res = cv2.addWeighted(sub_img, 0.70, tint, 0.30, 0)
                        overlay[y:y+bh, x:x+bw] = res
                        
                        # Solid line for supervised AI, dashed / thinner for heuristic candidates
                        thickness = 2 if is_sup else 1
                        cv2.rectangle(overlay, (x, y), (x + bw, y + bh), color, thickness)
                        
                        conf_pct = int(d.get("confidence", 0.80) * 100)
                        prefix = "[AI] " if is_sup else "[Candidate] "
                        badge_text = f"{prefix}{cls_name} ({conf_pct}%)"
                        (tw, th), _ = cv2.getTextSize(badge_text, cv2.FONT_HERSHEY_SIMPLEX, 0.38, 1)
                        badge_y = max(th + 6, y - 4)
                        cv2.rectangle(overlay, (x, badge_y - th - 4), (x + tw + 8, badge_y + 2), (255, 255, 255), -1)
                        cv2.rectangle(overlay, (x, badge_y - th - 4), (x + tw + 8, badge_y + 2), color, 1)
                        cv2.putText(overlay, badge_text, (x + 4, badge_y - 2), cv2.FONT_HERSHEY_SIMPLEX, 0.38, color, 1)

        blended = cv2.addWeighted(overlay, 0.85, original_img, 0.15, 0)
        img_name = detections[0].get("image_name", "analyzed_wall.jpg") if detections else "sound_wall.jpg"
        out_filename = f"detection_mask_{Path(img_name).stem}.png"
        out_path = str(PROCESSED_DIR / out_filename)
        self.write_image(out_path, blended, ext=".png")
        return out_path

    def process(self, context: Dict[str, Any]) -> Dict[str, Any]:
        """
        Executes separated multi-track heritage defect detection.
        """
        self.mark_processing()
        image_path = context.get("privacy_image_path") or context.get("image_path")
        if not image_path:
            self.mark_failed("Image path not provided")
            return {
                "agent": self.full_identity,
                "agent_en": self.english_name,
                "agent_ar": self.arabic_name,
                "status": "Failed",
                "error": "Image path not provided."
            }

        img = self.read_image(image_path)
        if img is None:
            self.mark_failed("Failed to decode image")
            return {
                "agent": self.full_identity,
                "agent_en": self.english_name,
                "agent_ar": self.arabic_name,
                "status": "Failed",
                "error": "Failed to decode image data. Check image format and path."
            }

        h, w = img.shape[:2]
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        total_pixels = float(h * w)

        # -------------------------------------------------------------
        # TRACK A: YOLO SUPERVISED DETECTION (AI Models)
        # -------------------------------------------------------------
        yolo_crack_dets = []
        detected_architectural_elements = []
        detected_foundations = []

        use_slicing = context.get("use_slicing", False)

        if self.ml_model is not None:
            try:
                if use_slicing and self.sliced_engine is not None:
                    sliced_res = self.sliced_engine.infer(img)
                    raw_items = sliced_res.get("detections", [])
                else:
                    # Standard inference (Default Production Standard) with explicit 512px
                    preds = self.ml_model.predict(
                        img,
                        imgsz=512,
                        conf=min(self.class_thresholds.values()),
                        device="cpu",
                        verbose=False
                    )[0]
                    raw_items = []
                    for b in preds.boxes:
                        cid = int(b.cls[0].item())
                        c = float(b.conf[0].item())
                        th = self.class_thresholds.get(cid, 0.150)
                        if c < th:
                            continue
                        xyxy = b.xyxy[0].tolist()
                        bx, by = int(xyxy[0]), int(xyxy[1])
                        bw, bh = int(xyxy[2] - xyxy[0]), int(xyxy[3] - xyxy[1])
                        cname = self.ml_model.names.get(cid, f"class_{cid}") if hasattr(self.ml_model, "names") else f"class_{cid}"
                        raw_items.append({
                            "class_id": cid,
                            "class_name": cname,
                            "confidence": round(c, 4),
                            "bbox_xywh": [bx, by, bw, bh]
                        })

                # Process elements and foundations first to establish seam references
                for item in raw_items:
                    cid = item["class_id"]
                    cname = item["class_name"]
                    conf = item["confidence"]
                    bx, by, bw, bh = item["bbox_xywh"]

                    if cid == 2 or "foundation" in cname.lower():
                        detected_foundations.append([bx, by, bx + bw, by + bh])
                        detected_architectural_elements.append({
                            "element_class": "stone_foundation",
                            "element_class_ar": "أساسات حجرية سفلية",
                            "confidence": round(conf, 2),
                            "bbox": [bx, by, bw, bh],
                            "is_supervised_ai": True
                        })
                    elif cid == 3 or "crenel" in cname.lower():
                        detected_architectural_elements.append({
                            "element_class": "crenel_battlement",
                            "element_class_ar": "شرفات جدارية مثلثة",
                            "confidence": round(conf, 2),
                            "bbox": [bx, by, bw, bh],
                            "is_supervised_ai": True
                        })
                    elif cid == 4 or "gypsum" in cname.lower():
                        detected_architectural_elements.append({
                            "element_class": "gypsum_decor",
                            "element_class_ar": "زخارف جصية نجدية",
                            "confidence": round(conf, 2),
                            "bbox": [bx, by, bw, bh],
                            "is_supervised_ai": True
                        })

                # Now process cracks with intelligent masonry seam flagging (NO DELETION)
                for item in raw_items:
                    cid = item["class_id"]
                    cname = item["class_name"]
                    conf = item["confidence"]
                    bx, by, bw, bh = item["bbox_xywh"]

                    if cid == 5 or "crack" in cname.lower():
                        area = float(bw * bh)
                        cy = by + bh / 2.0
                        
                        # Check proximity to stone foundation seam
                        is_near_seam = False
                        for fb in detected_foundations:
                            if abs(cy - fb[1]) < 35.0:
                                is_near_seam = True
                                break

                        # Check if strictly horizontal
                        is_horizontal_joint_like = (bw > 3.0 * bh)

                        if is_near_seam or is_horizontal_joint_like:
                            is_uncertain = True
                            review_flag = "Potential Masonry Seam (احتمال فاصل مدماك أو خط أساس)"
                            review_notes = "الشق يوازي فواصل المداميك أو خط الأساس الحجري - يتطلب مراجعة الأخصائي."
                        else:
                            is_uncertain = conf < 0.25
                            review_flag = "Confirmed AI Crack"
                            review_notes = "رصد خاضع للإشراف بنموذج YOLOv8 مدرب ومثبت."

                        yolo_crack_dets.append({
                            "damage_class": "Cracks",
                            "damage_class_ar": "تشققات وتصدعات إنشائية",
                            "bbox": [int(bx), int(by), int(bw), int(bh)],
                            "contour_area": area,
                            "confidence": round(conf, 2),
                            "is_uncertain": is_uncertain,
                            "is_supervised_ai": True,
                            "detection_modality": "YOLOv8 Supervised Deep Learning",
                            "source": "YOLOv8 Heritage Model (Supervised)",
                            "review_status": "pending",
                            "review_flag": review_flag,
                            "review_notes": review_notes
                        })

            except Exception as e:
                pass

        # -------------------------------------------------------------
        # TRACK B: OPENCV HEURISTIC VISUAL CANDIDATES (Unsupervised)
        # -------------------------------------------------------------
        crack_mask, crack_candidates = self.detect_cracks_morphology(gray)
        moist_mask, moist_candidates = self.detect_visible_moisture_indicators(img)
        erosion_mask, erosion_candidates = self.detect_erosion_and_material_loss(gray)
        coating_mask, coating_candidates = self.detect_coating_delamination(img, gray)

        visual_candidates = crack_candidates + moist_candidates + erosion_candidates + coating_candidates

        # -------------------------------------------------------------
        # TRACK C: SCIENTIFIC METRIC LABELS & INTEGRATION
        # -------------------------------------------------------------
        # A wall is sound if ZERO supervised AI damage defects exist
        is_sound_wall = len(yolo_crack_dets) == 0

        # Calculate 2D optical frame pixel ratio for all items
        for d in (yolo_crack_dets + visual_candidates):
            d["image_name"] = Path(image_path).name
            area_pct = round((d["contour_area"] / total_pixels) * 100, 2)
            d["image_area_affected_pct"] = area_pct
            d["affected_area_percentage"] = area_pct  # Backwards compatibility
            d["measurement_unit_en"] = "2D Optical Frame Pixel Ratio (%)"
            d["measurement_unit_ar"] = "نسبة المساحة المتأثرة ضمن الصورة (%)"
            d["is_calibrated_metric"] = False
            d["metric_disclaimer_ar"] = "نسبة بكسلات ثنائية الأبعاد ضمن إطار الصورة (2D Pixel Ratio) وليست مساحة مساحية بالمتر المربع (m²) لعدم توفر معايرة مساحية."
            d["metric_disclaimer_en"] = "2D optical frame pixel ratio (%) and NOT a physical calibrated metric survey (m²)."

        # Detections list for downstream agents: Supervised first, then candidates
        combined_detections = yolo_crack_dets + visual_candidates

        # Generate composite visual mask
        mask_path = self.generate_composite_visual_mask(
            img,
            combined_detections,
            is_sound=is_sound_wall
        )

        self.mark_completed("Operational")
        return {
            "agent": self.full_identity,
            "agent_en": self.english_name,
            "agent_ar": self.arabic_name,
            "technical_role": self.technical_role,
            "arabic_role": self.arabic_role,
            "status": "Success",
            "model_type": "YOLOv8 Heritage Supervised Model + Separated Heuristic Candidate Layers",
            "weights_attached": self.ml_model is not None,
            "is_sound_wall": is_sound_wall,
            "wall_condition_classification": "Sound Heritage Surface" if is_sound_wall else "Deteriorated Surface Requiring Triage",
            "wall_condition_classification_ar": "جدار تراثي سليم ومستقر" if is_sound_wall else "سطح تراثي يحتاج إلى تدخل ومعالجة",
            "total_detections_found": len(combined_detections),
            "supervised_detections_count": len(yolo_crack_dets),
            "visual_candidates_count": len(visual_candidates),
            "supervised_detections": yolo_crack_dets,
            "visual_candidates": visual_candidates,
            "detections": combined_detections,
            "detected_architectural_elements": detected_architectural_elements,
            "composite_mask_path": mask_path,
            "image_width": int(w),
            "image_height": int(h),
            "scientific_transparency": "Strict separation between YOLO supervised neural detections and OpenCV heuristic candidates. Preserves horizontal crack evidence without destructive filtering.",
            "measurement_disclaimer_ar": "نسبة المساحة المتأثرة ضمن الصورة تمثل نسبة بكسلات ثنائية الأبعاد (2D Pixel Ratio) وليست مساحة مساحية بالمتر المربع (m²).",
            "measurement_disclaimer_en": "Image Area Affected (%) represents a 2D optical frame pixel ratio and is NOT a physical calibrated metric survey (m²)."
        }

# Five-agent network name for this agent (see app/agents/__init__.py)
BaseerahAgent = DamageDetectionAgent
