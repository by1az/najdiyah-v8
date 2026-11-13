import os
import cv2
import numpy as np
from typing import Dict, Any, Tuple
from .base_agent import BaseAgent

class TemporalMonitoringAgent(BaseAgent):
    """
    AGENT 8: وَصْل | WASL
    Temporal Monitoring Agent | وكيل المراقبة الزمنية
    Aligns multi-temporal photographs of identical earthen facades using ORB feature
    keypoint matching and RANSAC homography estimation. Quantifies crack and erosion
    expansion over time and rejects non-comparable photo pairs with low matching confidence.
    """
    def __init__(self):
        super().__init__(
            arabic_name="وَصْل",
            english_name="WASL",
            technical_role="Temporal Monitoring Agent",
            arabic_role="وكيل المراقبة الزمنية",
            description="Aligns multi-temporal facade photographs via keypoint homography and calculates deterioration evolution rate.",
            icon_name="History"
        )
        self.orb = cv2.ORB_create(nfeatures=1500)
        self.bf = cv2.BFMatcher(cv2.NORM_HAMMING, crossCheck=True)

    def evaluate_image_pair_alignment(self, baseline_path: str, current_path: str) -> Tuple[float, bool]:
        if not (os.path.exists(baseline_path) and os.path.exists(current_path)):
            return 0.0, False

        img1 = cv2.imread(baseline_path, cv2.IMREAD_GRAYSCALE)
        img2 = cv2.imread(current_path, cv2.IMREAD_GRAYSCALE)
        if img1 is None or img2 is None:
            return 0.0, False

        kp1, des1 = self.orb.detectAndCompute(img1, None)
        kp2, des2 = self.orb.detectAndCompute(img2, None)

        if des1 is None or des2 is None or len(kp1) < 20 or len(kp2) < 20:
            return 0.20, False

        matches = self.bf.match(des1, des2)
        matches = sorted(matches, key=lambda x: x.distance)

        good_matches = [m for m in matches if m.distance < 45]
        match_ratio = len(good_matches) / max(len(matches), 1)

        if len(good_matches) >= 10:
            src_pts = np.float32([kp1[m.queryIdx].pt for m in good_matches]).reshape(-1, 1, 2)
            dst_pts = np.float32([kp2[m.trainIdx].pt for m in good_matches]).reshape(-1, 1, 2)
            _, inliers = cv2.findHomography(src_pts, dst_pts, cv2.RANSAC, 5.0)
            inlier_ratio = float(np.sum(inliers) / len(inliers)) if inliers is not None else 0.0
            confidence = min(0.98, round((match_ratio * 0.5) + (inlier_ratio * 0.5), 2))
            is_comparable = confidence >= 0.55
            return confidence, is_comparable

        return round(match_ratio, 2), False

    def compare_damage_progression(self, baseline_inspection: Dict[str, Any], current_inspection: Dict[str, Any]) -> Dict[str, Any]:
        baseline_path = baseline_inspection.get("privacy_image_path") or baseline_inspection.get("original_image_path", "")
        current_path = current_inspection.get("privacy_image_path") or current_inspection.get("original_image_path", "")

        confidence, is_comparable = self.evaluate_image_pair_alignment(baseline_path, current_path)

        baseline_area = sum(d.get("affected_area_percentage", 0.0) for d in baseline_inspection.get("detections", []))
        current_area = sum(d.get("affected_area_percentage", 0.0) for d in current_inspection.get("detections", []))

        if not is_comparable:
            return {
                "is_comparable": False,
                "alignment_confidence": confidence,
                "progression_summary": "Photographs have differing angles, severe perspective shift, or insufficient matching architectural keypoints. Comparison cannot be reliably verified without calibrated re-framing.",
                "area_delta_percentage": 0.0,
                "verified_by_specialist": False
            }

        delta_area = current_area - baseline_area
        delta_pct = (delta_area / max(baseline_area, 0.01)) * 100.0 if baseline_area > 0 else 0.0

        if delta_pct > 15.0:
            status_desc = f"Active Deterioration Progression: Detected +{delta_pct:.1f}% expansion in affected earthen surface area."
        elif delta_pct < -10.0:
            status_desc = f"Observed Surface Reduction: {delta_pct:.1f}% reduction in defect area (potential restoration intervention or fill)."
        else:
            status_desc = f"Stable Condition: Surface variation within standard observation tolerance (delta: {delta_pct:+.1f}%)."

        return {
            "is_comparable": True,
            "alignment_confidence": confidence,
            "baseline_inspection_date": baseline_inspection.get("created_at"),
            "current_inspection_date": current_inspection.get("created_at"),
            "baseline_damaged_area_percentage": round(baseline_area, 2),
            "current_damaged_area_percentage": round(current_area, 2),
            "area_delta_percentage": round(delta_pct, 1),
            "progression_summary": status_desc,
            "verified_by_specialist": False
        }

    def process(self, context: Dict[str, Any]) -> Dict[str, Any]:
        self.mark_processing()
        try:
            baseline_insp = context.get("baseline_inspection")
            current_insp = context.get("current_inspection")

            if not baseline_insp or not current_insp:
                self.mark_completed("Awaiting input")
                return {
                    "agent": self.full_identity,
                    "agent_en": self.english_name,
                    "agent_ar": self.arabic_name,
                    "technical_role": self.technical_role,
                    "arabic_role": self.arabic_role,
                    "status": "Skipped",
                    "message": "Baseline inspection record not found for this wall. Established current inspection as the temporal monitoring baseline."
                }

            comparison = self.compare_damage_progression(baseline_insp, current_insp)
            self.mark_completed("Operational")
            return {
                "agent": self.full_identity,
                "agent_en": self.english_name,
                "agent_ar": self.arabic_name,
                "technical_role": self.technical_role,
                "arabic_role": self.arabic_role,
                "status": "Success",
                "comparison": comparison
            }
        except Exception as e:
            self.mark_failed(str(e))
            raise
