import os
import cv2
import numpy as np
from pathlib import Path
from typing import Dict, Any, Tuple, List
from .base_agent import BaseAgent
from ..config import PROCESSED_DIR

class PrivacyProtectionAgent(BaseAgent):
    """
    AGENT 2: سِتْر | SITR
    Privacy Protection Agent | وكيل حماية الخصوصية
    Detects human faces locally using multi-angle deep learning (MediaPipe BlazeFace)
    with Haar Cascade fallback, and applies selective Gaussian blurring and pixelation
    to strictly protect personal privacy before downstream processing, preserving historic masonry.
    """
    def __init__(self):
        super().__init__(
            arabic_name="سِتْر",
            english_name="SITR",
            technical_role="Privacy Protection Agent",
            arabic_role="وكيل حماية الخصوصية",
            description="Protects individual privacy via multi-angle deep face detection (MediaPipe/Cascade) and verified selective anonymization before analysis.",
            icon_name="ShieldCheck"
        )
        # 1. Initialize MediaPipe Face Detection
        self.mp_detector = None
        try:
            import mediapipe as mp
            self.mp_face_module = mp.solutions.face_detection
            # model_selection=1 is optimized for full-range / multi-distance faces
            self.mp_detector = self.mp_face_module.FaceDetection(
                model_selection=1,
                min_detection_confidence=0.35
            )
        except Exception:
            self.mp_detector = None

        # 2. Initialize Haar Cascade as secondary safety fallback
        cascade_path = cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
        if os.path.exists(cascade_path):
            self.face_cascade = cv2.CascadeClassifier(cascade_path)
        else:
            self.face_cascade = None

    def _detect_faces_raw(self, img: np.ndarray) -> List[Tuple[int, int, int, int, float]]:
        """
        Detects faces using MediaPipe BlazeFace if available, falling back to Haar Cascade.
        Returns list of (x, y, w, h, confidence).
        """
        h_img, w_img = img.shape[:2]
        detected = []

        # Try MediaPipe first (supports frontal, profile, tilted, partially occluded faces)
        if self.mp_detector is not None:
            try:
                rgb = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
                results = self.mp_detector.process(rgb)
                if results and results.detections:
                    for det in results.detections:
                        conf = float(det.score[0]) if det.score else 0.85
                        bboxC = det.location_data.relative_bounding_box
                        x = int(bboxC.xmin * w_img)
                        y = int(bboxC.ymin * h_img)
                        w = int(bboxC.width * w_img)
                        h = int(bboxC.height * h_img)
                        # Sanity clamp
                        x = max(0, x)
                        y = max(0, y)
                        w = min(w_img - x, w)
                        h = min(h_img - y, h)
                        if w > 10 and h > 10:
                            detected.append((x, y, w, h, conf))
            except Exception:
                pass

        # Also run Haar Cascade as safety net if MediaPipe missed or is unavailable
        if self.face_cascade is not None:
            gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
            cascade_faces = self.face_cascade.detectMultiScale(
                gray,
                scaleFactor=1.1,
                minNeighbors=4,
                minSize=(24, 24),
                flags=cv2.CASCADE_SCALE_IMAGE
            )
            for (cx, cy, cw, ch) in cascade_faces:
                # Avoid duplicates with MediaPipe detections (check IOU or center distance)
                is_duplicate = False
                for (mx, my, mw, mh, _) in detected:
                    center_dist = ((cx + cw/2) - (mx + mw/2))**2 + ((cy + ch/2) - (my + mh/2))**2
                    if center_dist < (max(cw, mw) ** 2):
                        is_duplicate = True
                        break
                if not is_duplicate:
                    detected.append((int(cx), int(cy), int(cw), int(ch), 0.80))

        return detected

    def anonymize_image(self, image_path: str) -> Tuple[str, int, list, bool]:
        """
        Reads image safely via Unicode-safe reader, de-identifies detected faces,
        verifies that no faces remain recognizable, and writes safely to PROCESSED_DIR.
        """
        img = self.read_image(image_path)
        if img is None:
            raise ValueError(f"Unable to read or decode image file: {image_path}")

        h_img, w_img = img.shape[:2]
        faces_detected = []
        raw_faces = self._detect_faces_raw(img)

        for (x, y, w, h, conf) in raw_faces:
            # Expand margin by 25% horizontally and 30% vertically to mask jaw, ears,
            # forehead, and adjacent traditional headwear (shemagh/ghutra/niqab margins)
            margin_x = int(w * 0.25)
            margin_y_top = int(h * 0.35)
            margin_y_bottom = int(h * 0.25)

            x1 = max(0, x - margin_x)
            y1 = max(0, y - margin_y_top)
            x2 = min(w_img, x + w + margin_x)
            y2 = min(h_img, y + h + margin_y_bottom)

            face_roi = img[y1:y2, x1:x2]
            if face_roi.size > 0:
                # Apply heavy Gaussian blur + pixelation mosaic for irreversible de-identification
                roi_h, roi_w = face_roi.shape[:2]
                # Downsample and upsample for mosaic effect
                small_w = max(4, roi_w // 16)
                small_h = max(4, roi_h // 16)
                small = cv2.resize(face_roi, (small_w, small_h), interpolation=cv2.INTER_LINEAR)
                pixelated = cv2.resize(small, (roi_w, roi_h), interpolation=cv2.INTER_NEAREST)

                # Smooth with Gaussian Blur
                ksize = (max(51, roi_w // 2 | 1), max(51, roi_h // 2 | 1))
                blurred = cv2.GaussianBlur(pixelated, ksize, 30)

                img[y1:y2, x1:x2] = blurred
                faces_detected.append({
                    "x": int(x),
                    "y": int(y),
                    "w": int(w),
                    "h": int(h),
                    "confidence": round(conf, 2),
                    "anonymized_region": [int(x1), int(y1), int(x2 - x1), int(y2 - y1)]
                })

        # Verification step: ensure no recognizable facial features remain in blurred regions
        verification_passed = True
        if faces_detected:
            post_check_faces = self._detect_faces_raw(img)
            # If any face is still detected with high confidence in the blurred image,
            # apply an absolute black or solid privacy mask on that region to guarantee zero leakage
            for (px, py, pw, ph, pconf) in post_check_faces:
                if pconf > 0.60:
                    cv2.rectangle(img, (px, py), (px + pw, py + ph), (60, 60, 60), -1)
            # Re-verify
            final_check = self._detect_faces_raw(img)
            verification_passed = len(final_check) == 0

        filename = Path(image_path).name
        privacy_filename = f"privacy_{filename}"
        privacy_path = str(PROCESSED_DIR / privacy_filename)
        
        # Write image safely (Unicode/Arabic paths on Windows)
        write_success = self.write_image(privacy_path, img)
        if not write_success:
            raise IOError(f"Failed to write privacy image to destination: {privacy_path}")

        return privacy_path, len(faces_detected), faces_detected, verification_passed

    def process(self, context: Dict[str, Any]) -> Dict[str, Any]:
        self.mark_processing()
        image_path = context.get("image_path")
        if not image_path:
            self.mark_failed("No image_path provided")
            return {
                "agent": self.full_identity,
                "agent_en": self.english_name,
                "agent_ar": self.arabic_name,
                "technical_role": self.technical_role,
                "arabic_role": self.arabic_role,
                "status": "Failed",
                "error": "No image_path provided in context."
            }

        try:
            privacy_path, face_count, detected_boxes, is_verified = self.anonymize_image(image_path)
            self.mark_completed("Operational")
            return {
                "agent": self.full_identity,
                "agent_en": self.english_name,
                "agent_ar": self.arabic_name,
                "technical_role": self.technical_role,
                "arabic_role": self.arabic_role,
                "status": "Success",
                "faces_detected": face_count > 0,
                "faces_count": face_count,
                "face_coordinates": detected_boxes,
                "privacy_image_path": privacy_path,
                "privacy_verified": is_verified,
                "deidentification_method": "MediaPipe BlazeFace Multi-Angle + Cascade Fallback + Gaussian Mosaic",
                "compliance": "Saudi Personal Data Protection Law (PDPL) & Cultural Heritage Site Privacy Protocols"
            }
        except Exception as e:
            self.mark_failed(str(e))
            return {
                "agent": self.full_identity,
                "agent_en": self.english_name,
                "agent_ar": self.arabic_name,
                "status": "Error",
                "error": str(e),
                "privacy_image_path": image_path,
                "privacy_verified": False
            }


# Six-agent network name for this agent (see app/agents/__init__.py)
SitrAgent = PrivacyProtectionAgent
