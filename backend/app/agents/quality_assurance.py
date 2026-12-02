from typing import Dict, Any, List, Optional
from .base_agent import BaseAgent

SEVERE = {"High", "Critical / Urgent Review Required"}
UNCERTAIN_BELOW = 0.5
# Materials that must never be *recommended* for historic earthen fabric. They may appear in
# precautions ("do not use Portland cement"), so only the approach/steps/materials are checked.
FORBIDDEN_TERMS = ("portland", "epoxy", "إيبوكسي", "ايبوكسي", "الأسمنت البورتلاندي", "اسمنت بورتلاندي")


class QualityAssuranceModule(BaseAgent):
    """
    Capability module of AGENT 5: إتْقان | ITQAN (see itqan.py)
    Result Quality Assurance | وحدة ضمان جودة النتائج

    Reviews the outputs of RASD, BASEERAH and RIWAQ before they reach a specialist:
    completeness of the inspection data, logical consistency of detection / measurement /
    severity, conflicting or incomplete results, and the cases that need human review.
    It never approves a result: every result stays "automated" until a specialist acts.
    """
    def __init__(self):
        super().__init__(
            arabic_name="إتْقان",
            english_name="ITQAN",
            technical_role="Result Quality Assurance Module",
            arabic_role="وحدة ضمان جودة النتائج",
            description="Checks completeness and consistency of the agents' results and flags the cases that need specialist review.",
            icon_name="ShieldCheck"
        )

    @staticmethod
    def _issue(code: str, level: str, message_en: str, message_ar: str, region_id: Optional[str] = None) -> Dict[str, Any]:
        return {"code": code, "level": level, "region_id": region_id, "message_en": message_en, "message_ar": message_ar}

    def evaluate(
        self,
        quality: Optional[Dict[str, Any]] = None,
        privacy: Optional[Dict[str, Any]] = None,
        analyzed_detections: Optional[List[Dict[str, Any]]] = None,
        recommendations: Optional[List[Dict[str, Any]]] = None,
        scale_available: bool = False,
    ) -> Dict[str, Any]:
        issues: List[Dict[str, Any]] = []
        dets = analyzed_detections or []
        recs = recommendations or []

        # 1. Completeness of the earlier stages
        if not quality:
            issues.append(self._issue("quality_missing", "incomplete", "Image quality result is missing.", "نتيجة فحص جودة الصورة غير موجودة."))
        elif quality.get("suitable_for_inference") is False:
            issues.append(self._issue("quality_rejected", "blocking", "The photo failed the quality gate.", "الصورة لم تجتز بوابة الجودة."))
        if not privacy:
            issues.append(self._issue("privacy_missing", "incomplete", "Privacy step result is missing.", "نتيجة خطوة حماية الخصوصية غير موجودة."))
        elif not privacy.get("privacy_verified", privacy.get("verification_passed", False)):
            issues.append(self._issue("privacy_unverified", "review", "The face detector could not verify the photo; a person must check it before sharing.",
                                      "تعذر التحقق الآلي من خصوصية الصورة، ويجب أن يتحقق منها شخص قبل مشاركتها."))

        # 2. Each detection: required fields, confidence, severity logic, measurement basis
        required = ("damage_class", "confidence", "bbox", "preliminary_severity")
        for d in dets:
            rid = d.get("region_id")
            missing = [k for k in required if d.get(k) in (None, "", [])]
            if missing:
                issues.append(self._issue("detection_incomplete", "incomplete", f"Missing fields: {', '.join(missing)}.",
                                          f"حقول ناقصة في نتيجة الكشف: {', '.join(missing)}.", rid))
            conf = d.get("confidence")
            if isinstance(conf, (int, float)) and conf < UNCERTAIN_BELOW:
                issues.append(self._issue("low_confidence", "review", f"Model confidence {conf:.2f} is below {UNCERTAIN_BELOW}.",
                                          f"ثقة النموذج {conf:.2f} أقل من {UNCERTAIN_BELOW}.", rid))
                if d.get("preliminary_severity") in SEVERE:
                    issues.append(self._issue("severity_confidence_conflict", "conflict",
                                              "High severity is based on a low-confidence detection.",
                                              "خطورة مرتفعة مبنية على اكتشاف منخفض الثقة.", rid))
            if d.get("is_supervised_ai") is False and d.get("detection_modality") not in (None, "Unknown"):
                issues.append(self._issue("heuristic_candidate", "review",
                                          "Visual candidate from image processing, not from the trained model.",
                                          "مرشح بصري من المعالجة الصورية وليس من النموذج المدرب، ويحتاج تأكيد المختص.", rid))
            if d.get("estimated_crack_length_cm") is not None and not scale_available and d.get("measurement_basis") != "scale_reference":
                issues.append(self._issue("unscaled_measurement", "conflict", "A length in cm was given without a scale reference.",
                                          "تم إعطاء طول بالسنتيمتر دون مرجع قياس.", rid))

        # 3. Every damage class must have guidance; no forbidden materials recommended
        classes = {d.get("damage_class") for d in dets if d.get("damage_class")}
        covered = {r.get("detected_damage_class") or r.get("damage_class") for r in recs}
        for cls in sorted(classes - covered):
            issues.append(self._issue("recommendation_missing", "incomplete", f"No conservation guidance for {cls}.",
                                      f"لا توجد توصية ترميم لنوع التلف: {cls}."))
        for r in recs:
            text_parts = [r.get("recommended_approach") or "", " ".join(map(str, r.get("treatment_steps") or []))]
            mats = r.get("materials_required")
            text_parts.append(mats if isinstance(mats, str) else " ".join(map(str, mats or [])))
            text = " ".join(text_parts).lower()
            if any(t in text for t in FORBIDDEN_TERMS):
                issues.append(self._issue("forbidden_material", "conflict",
                                          f"Guidance for {r.get('damage_class')} mentions a material unsuitable for earthen fabric.",
                                          f"توصية {r.get('damage_class')} تذكر مادة غير مناسبة للمباني الطينية."))

        levels = {i["level"] for i in issues}
        if "blocking" in levels:
            status = "blocked"
        elif "incomplete" in levels:
            status = "incomplete"
        elif levels & {"conflict", "review"}:
            status = "needs_review"
        else:
            status = "passed"
        severe = [d.get("region_id") for d in dets if d.get("preliminary_severity") in SEVERE]
        return {
            "qa_status": status,
            "issues": issues,
            "issues_count": len(issues),
            "severe_regions": severe,
            # Damage findings always go to a specialist; QA only says how urgent and why.
            "requires_human_review": bool(dets) or status != "passed",
            "result_state": "automated",
            "result_state_ar": "نتيجة آلية لم يعتمدها مختص بعد",
        }

    def process(self, context: Dict[str, Any]) -> Dict[str, Any]:
        self.mark_processing()
        try:
            result = self.evaluate(
                quality=context.get("quality"),
                privacy=context.get("privacy"),
                analyzed_detections=context.get("analyzed_detections"),
                recommendations=context.get("recommendations"),
                scale_available=bool(context.get("scale_available")),
            )
            self.mark_completed("Requires specialist review" if result["requires_human_review"] else "Operational")
            return {"status": "Success", **result}
        except Exception as e:
            self.mark_failed(str(e))
            raise
