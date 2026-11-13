import os
import cv2
import numpy as np
from pathlib import Path
from typing import Dict, Any, Tuple
from .base_agent import BaseAgent
from ..config import PROCESSED_DIR

class PrivacyProtectionAgent(BaseAgent):
    """
    AGENT 2: سِتْر | SITR
    Privacy Protection Agent | وكيل حماية الخصوصية
    Detects human faces locally using OpenCV and applies selective Gaussian blurring
    to protect personal privacy before downstream processing, preserving historic masonry.
    """
    def __init__(self):
        super().__init__(
            arabic_name="سِتْر",
            english_name="SITR",
            technical_role="Privacy Protection Agent",
            arabic_role="وكيل حماية الخصوصية",
            description="Protects individual privacy via local OpenCV face detection and selective anonymization before analysis.",
            icon_name="ShieldCheck"
        )
        cascade_path = cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
        if os.path.exists(cascade_path):
            self.face_cascade = cv2.CascadeClassifier(cascade_path)
        else:
            self.face_cascade = None

    def anonymize_image(self, image_path: str) -> Tuple[str, int, list]:
        if not os.path.exists(image_path):
            raise FileNotFoundError(f"Image not found at path: {image_path}")

        img = cv2.imread(image_path)
        if img is None:
            raise ValueError(f"Unable to read image file: {image_path}")

        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
        faces_detected = []

        if self.face_cascade is not None:
            faces = self.face_cascade.detectMultiScale(
                gray,
                scaleFactor=1.1,
                minNeighbors=5,
                minSize=(30, 30),
                flags=cv2.CASCADE_SCALE_IMAGE
            )
            for (x, y, w, h) in faces:
                margin_x = int(w * 0.1)
                margin_y = int(h * 0.1)
                x1 = max(0, x - margin_x)
                y1 = max(0, y - margin_y)
                x2 = min(img.shape[1], x + w + margin_x)
                y2 = min(img.shape[0], y + h + margin_y)

                face_roi = img[y1:y2, x1:x2]
                if face_roi.size > 0:
                    ksize = (max(51, (x2 - x1) // 2 | 1), max(51, (y2 - y1) // 2 | 1))
                    blurred_roi = cv2.GaussianBlur(face_roi, ksize, 30)
                    img[y1:y2, x1:x2] = blurred_roi
                    faces_detected.append({"x": int(x), "y": int(y), "w": int(w), "h": int(h)})

        filename = Path(image_path).name
        privacy_filename = f"privacy_{filename}"
        privacy_path = str(PROCESSED_DIR / privacy_filename)
        cv2.imwrite(privacy_path, img)

        return privacy_path, len(faces_detected), faces_detected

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
            privacy_path, face_count, detected_boxes = self.anonymize_image(image_path)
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
                "privacy_image_path": image_path
            }
