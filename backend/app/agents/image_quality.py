import os
import cv2
import numpy as np
from typing import Dict, Any, List
from .base_agent import BaseAgent

class ImageQualityAgent(BaseAgent):
    """
    Capability module of AGENT 1: رَصْد | RASD (see rasd.py), formerly the separate MI’YAR agent
    Image Quality Gate | بوابة جودة الصور
    Evaluates photographic suitability for earthen heritage inspection using
    Laplacian sharpness, contrast distribution, exposure extremes, and resolution checks.
    """
    def __init__(self):
        super().__init__(
            arabic_name="رَصْد",
            english_name="RASD",
            technical_role="Image Quality Gate Module",
            arabic_role="وحدة بوابة جودة الصور",
            description="Evaluates image sharpness, illumination, exposure extremes, and geometric clarity before AI inference.",
            icon_name="CheckCircle"
        )

    def analyze_quality(self, image_path: str) -> Dict[str, Any]:
        img = self.read_image(image_path)
        if img is None:
            raise ValueError(f"Unable to read or decode image file: {image_path}")

        height, width = img.shape[:2]
        gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

        detected_problems: List[str] = []
        score = 100.0

        # 1. Resolution & Macro Detail Check
        min_dim = min(width, height)
        is_macro_detail = min_dim >= 64 and (width < 640 or height < 480)

        if min_dim < 64:
            score -= 60.0
            detected_problems.append(f"أبعاد الصورة منخفضة جداً: {width}x{height} (الحد الأدنى 64 بكسل)")
        elif is_macro_detail:
            score -= 5.0
            detected_problems.append(f"لقطة تفصيلية مقربة (Macro Detail Crop: {width}x{height}) صالحة للتحليل الموضعي")
        elif width < 1024 or height < 768:
            score -= 5.0
            detected_problems.append(f"دقة مقبولة: {width}x{height} (يُفضل >= 1024x768 للواجهات الكاملة)")

        # 2. Blur Analysis via Laplacian Variance
        laplacian_var = float(cv2.Laplacian(gray, cv2.CV_64F).var())
        if laplacian_var < 50.0:
            score -= 40.0
            detected_problems.append(f"Severe motion or focus blur detected (sharpness variance: {laplacian_var:.1f} < 50.0)")
        elif laplacian_var < 120.0:
            score -= 20.0
            detected_problems.append(f"Mild blur or soft focus (sharpness variance: {laplacian_var:.1f})")

        # 3. Illumination and Exposure Analysis
        mean_brightness = float(np.mean(gray))
        if mean_brightness < 45.0:
            score -= 30.0
            detected_problems.append(f"Severe underexposure / heavy shadows (mean luminance: {mean_brightness:.1f}/255)")
        elif mean_brightness < 70.0:
            score -= 10.0
            detected_problems.append(f"Low lighting / shaded façade (mean luminance: {mean_brightness:.1f}/255)")
        elif mean_brightness > 220.0:
            score -= 35.0
            detected_problems.append(f"Severe desert sun overexposure / blown highlights (mean luminance: {mean_brightness:.1f}/255)")
        elif mean_brightness > 195.0:
            score -= 15.0
            detected_problems.append(f"High desert glare / bright sunlight (mean luminance: {mean_brightness:.1f}/255)")

        # 4. Dynamic Range / Contrast Check
        std_contrast = float(np.std(gray))
        if std_contrast < 25.0:
            score -= 25.0
            detected_problems.append("Extremely low contrast; earthen texture details washed out")

        # 5. Over/Underexposure Pixel Ratio
        under_ratio = float(np.sum(gray < 15) / (width * height))
        over_ratio = float(np.sum(gray > 240) / (width * height))

        if under_ratio > 0.25:
            score -= 15.0
            detected_problems.append(f"High shadow clipping ({under_ratio*100:.1f}% of frame is clipped shadow)")
        if over_ratio > 0.25:
            score -= 15.0
            detected_problems.append(f"High specular highlight clipping ({over_ratio*100:.1f}% of frame is blown highlight)")

        # Final Score Clamping
        final_score = max(0.0, min(100.0, score))

        # Classification
        if final_score >= 75.0:
            classification = "Excellent"
            recommendation = "لقطة تفصيلية مقربة ممتازة لكشف التلف الموضعي وتحديد خصائص المادة الطينية." if is_macro_detail else "Image is optimal for automated computer vision damage inspection."
            suitable = True
        elif final_score >= 50.0 or (is_macro_detail and final_score >= 35.0):
            classification = "Acceptable"
            recommendation = "لقطة تفصيلية مقربة صالحة للتحليل الموضعي المباشر." if is_macro_detail else "Image is suitable for preliminary inspection, though some subtle micro-cracks may require specialist review."
            suitable = True
        elif final_score >= 30.0:
            classification = "Poor"
            recommendation = "Photograph has significant optical defects. Retaking under diffused daylight is recommended."
            suitable = False
        else:
            classification = "Unusable"
            recommendation = "Photograph is unsuitable for reliable structural analysis. Please retake the photo with steady framing and balanced lighting."
            suitable = False

        return {
            "score": round(final_score, 1),
            "classification": classification,
            "suitable_for_inference": suitable,
            "metrics": {
                "sharpness_laplacian_var": round(laplacian_var, 1),
                "mean_brightness": round(mean_brightness, 1),
                "contrast_std": round(std_contrast, 1),
                "resolution": f"{width}x{height}",
                "clipped_shadow_percentage": round(under_ratio * 100, 1),
                "clipped_highlight_percentage": round(over_ratio * 100, 1)
            },
            "detected_problems": detected_problems,
            "recommendation": recommendation
        }

    def process(self, context: Dict[str, Any]) -> Dict[str, Any]:
        self.mark_processing()
        image_path = context.get("privacy_image_path") or context.get("image_path")
        if not image_path:
            self.mark_failed("No valid image path")
            return {
                "agent": self.full_identity,
                "agent_en": self.english_name,
                "agent_ar": self.arabic_name,
                "technical_role": self.technical_role,
                "arabic_role": self.arabic_role,
                "status": "Failed",
                "error": "No valid image path provided."
            }

        try:
            analysis = self.analyze_quality(image_path)
            next_state = "Operational" if analysis.get("suitable_for_inference", True) else "Awaiting input"
            self.mark_completed(next_state)
            return {
                "agent": self.full_identity,
                "agent_en": self.english_name,
                "agent_ar": self.arabic_name,
                "technical_role": self.technical_role,
                "arabic_role": self.arabic_role,
                "status": "Success",
                "quality_analysis": analysis
            }
        except Exception as e:
            self.mark_failed(str(e))
            return {
                "agent": self.full_identity,
                "agent_en": self.english_name,
                "agent_ar": self.arabic_name,
                "status": "Error",
                "error": str(e)
            }
