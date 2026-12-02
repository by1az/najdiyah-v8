from typing import Dict, Any, List, Optional
from .base_agent import BaseAgent

class DamageAnalysisAgent(BaseAgent):
    """
    Capability module of AGENT 4: رِواق | RIWAQ (see riwaq.py), formerly part of the separate MIZAN agent
    Damage Severity Analysis | وحدة تحليل التلف وتقدير الشدة
    Quantifies damage boundaries, computes surface percentage, estimates crack metrics,
    evaluates multi-hazard compound overlap (e.g. moisture + erosion), and assigns
    preliminary inspection severity priority (NOT a structural engineering declaration).
    """
    def __init__(self):
        super().__init__(
            arabic_name="رِواق",
            english_name="RIWAQ",
            technical_role="Damage Severity Analysis Module",
            arabic_role="وحدة تحليل التلف وتقدير الشدة",
            description="Evaluates spatial geometry, metric scale, multi-hazard overlap, and preliminary severity priority.",
            icon_name="Scale"
        )

    def analyze_detections(
        self,
        detections: List[Dict[str, Any]],
        frame_height: int = 1000,
        frame_width: Optional[int] = None,
        pixels_per_cm: Optional[float] = None,
    ) -> List[Dict[str, Any]]:
        """
        Crack length is measured from the detection box diagonal in pixels. It is converted to
        centimetres only when a scale reference (pixels_per_cm) is supplied; otherwise it is given
        as a share of the photo diagonal and no physical length is reported.
        """
        analyzed = []
        frame_w = frame_width or frame_height
        frame_diag = max(1.0, (frame_w ** 2 + frame_height ** 2) ** 0.5)
        has_moisture = any(d.get("damage_class") == "Visible Moisture Indicator" for d in detections)
        has_cracks = any(d.get("damage_class") == "Cracks" for d in detections)
        has_material_loss = any(d.get("damage_class") == "Loss of Earthen Material" for d in detections)

        class_translations = {
            "Cracks": {"ar": "التشققات والشروخ", "color": "#E63946"},
            "Surface Coating Deterioration": {"ar": "تساقط الطلاء أو الطبقات السطحية", "color": "#F97316"},
            "Visible Moisture Indicator": {"ar": "آثار الرطوبة على الجدران", "color": "#2563EB"},
            "Erosion": {"ar": "التآكل أو التفتت السطحي", "color": "#9333EA"},
            "Loss of Earthen Material": {"ar": "تدهور وتجويف المادة الطينية", "color": "#7C3AED"},
            "Sound Heritage Surface": {"ar": "جدار تراثي سليم ومستقر", "color": "#10B981"}
        }

        for idx, d in enumerate(detections):
            cls_name = d.get("damage_class", "Unknown")
            trans = class_translations.get(cls_name, {"ar": cls_name, "color": "#E63946"})
            cls_ar = d.get("damage_class_ar") or trans["ar"]
            area_pct = d.get("affected_area_percentage", 1.0)
            confidence = d.get("confidence", 0.80)
            bbox = d.get("bbox", [0, 0, 100, 100])

            # Analytical zoning based on normalized vertical coordinate
            y = bbox[1] if len(bbox) > 1 else 0
            bh = bbox[3] if len(bbox) > 3 else 100
            y_center = (y + bh / 2.0)
            # Estimate normalized height if frame_height not passed accurately
            norm_y = min(1.0, max(0.0, y_center / max(frame_height, 1)))

            if norm_y < 0.33:
                zone_id = "upper"
                zone_ar = "الجزء العلوي (تتويج الجدار والشرفات ومرازيب الأثل)"
                zone_en = "Upper Zone (Wall Parapet, Crenellations & Spouts)"
            elif norm_y <= 0.66:
                zone_id = "mid"
                zone_ar = "الجزء الأوسط (بدن الجدار الطيني والأعتاب)"
                zone_en = "Middle Zone (Main Mudbrick Wall Body & Openings)"
            else:
                zone_id = "lower"
                zone_ar = "الجزء السفلي (منسوب القواعد الحجرية والرطوبة الصاعدة)"
                zone_en = "Lower Zone (Stone Foundation & Capillary Level)"

            estimated_crack_length = None
            crack_length_px = None
            crack_extent_pct = None
            if cls_name == "Cracks":
                bw, bh = bbox[2], bbox[3]
                diag_pixels = (bw**2 + bh**2)**0.5
                crack_length_px = round(diag_pixels, 1)
                crack_extent_pct = round(diag_pixels / frame_diag * 100.0, 1)
                if pixels_per_cm and pixels_per_cm > 0:
                    estimated_crack_length = round(diag_pixels / pixels_per_cm, 1)

            severity = "Moderate"
            is_uncertain = False

            if cls_name == "Loss of Earthen Material":
                if area_pct > 3.0 or has_moisture:
                    severity = "Critical / Urgent Review Required"
                else:
                    severity = "High"
            elif cls_name == "Cracks":
                long_crack = (estimated_crack_length > 100.0) if estimated_crack_length is not None                     else (crack_extent_pct is not None and crack_extent_pct > 35.0)
                if long_crack:
                    severity = "High"
                elif has_moisture:
                    severity = "High"
                elif area_pct < 0.5:
                    severity = "Low"
                else:
                    severity = "Moderate"
            elif cls_name == "Visible Moisture Indicator":
                if area_pct > 5.0 or has_cracks or has_material_loss:
                    severity = "High"
                elif area_pct > 10.0:
                    severity = "Critical / Urgent Review Required"
                else:
                    severity = "Moderate"
                is_uncertain = True
            elif cls_name == "Erosion":
                if area_pct > 8.0:
                    severity = "High"
                elif area_pct > 2.0:
                    severity = "Moderate"
                else:
                    severity = "Low"
            elif cls_name == "Surface Coating Deterioration":
                severity = "Low" if area_pct < 4.0 else "Moderate"

            if confidence < 0.78:
                is_uncertain = True

            analyzed.append({
                "region_id": f"D-{idx+1:02d}",
                "damage_class": cls_name,
                "damage_class_ar": cls_ar,
                "color": trans["color"],
                "confidence": confidence,
                "bbox": bbox,
                "affected_area_percentage": area_pct,
                "image_area_affected_pct": area_pct,
                "measurement_unit_en": "2D Optical Frame Pixel Ratio (%)",
                "measurement_unit_ar": "نسبة المساحة المتأثرة ضمن الصورة (%)",
                "is_calibrated_metric": False,
                "is_supervised_ai": d.get("is_supervised_ai", False),
                "detection_modality": d.get("detection_modality", "Unknown"),
                "review_flag": d.get("review_flag", "Normal"),
                "review_notes": d.get("review_notes", ""),
                "estimated_crack_length_cm": estimated_crack_length,
                "crack_length_px": crack_length_px,
                "crack_extent_pct": crack_extent_pct,
                "measurement_basis": "scale_reference" if pixels_per_cm else "relative_to_frame",
                "preliminary_severity": severity,
                "preliminary_severity_ar": {
                    "Critical / Urgent Review Required": "حرج / يتطلب تدخلاً عاجلاً",
                    "High": "مرتفع",
                    "Moderate": "متوسط",
                    "Low": "منخفض",
                    "Requires Specialist Re-inspection": "يتطلب إعادة فحص تخصصي"
                }.get(severity, severity),
                "is_uncertain": is_uncertain,
                "analytical_zone": {
                    "id": zone_id,
                    "name_ar": zone_ar,
                    "name_en": zone_en,
                    "normalized_y": round(norm_y, 2)
                },
                "compound_hazard_overlap": has_moisture and (has_cracks or has_material_loss),
                "severity_disclaimer": "Preliminary inspection priority category for specialist triage only; does NOT constitute a structural stability declaration."
            })

        return analyzed

    def process(self, context: Dict[str, Any]) -> Dict[str, Any]:
        self.mark_processing()
        try:
            detections = context.get("detections", [])
            frame_h = context.get("image_height") or 1000
            frame_w = context.get("image_width") or frame_h
            ppcm = context.get("pixels_per_cm")
            if not ppcm and context.get("visible_width_m") and context.get("image_width"):
                ppcm = context["image_width"] / (float(context["visible_width_m"]) * 100.0)
            analyzed = self.analyze_detections(detections, frame_h, frame_w, ppcm)

            total_damaged_area_pct = sum(d["affected_area_percentage"] for d in analyzed)
            high_critical_count = sum(1 for d in analyzed if d["preliminary_severity"] in ["High", "Critical / Urgent Review Required"])
            has_uncertain_cases = any(d["is_uncertain"] for d in analyzed)

            next_state = "Requires specialist review" if high_critical_count > 0 or has_uncertain_cases else "Operational"
            self.mark_completed(next_state)

            return {
                "agent": self.full_identity,
                "agent_en": self.english_name,
                "agent_ar": self.arabic_name,
                "technical_role": self.technical_role,
                "arabic_role": self.arabic_role,
                "status": "Success",
                "analyzed_detections": analyzed,
                "scale": {
                    "available": bool(ppcm),
                    "pixels_per_cm": round(ppcm, 2) if ppcm else None,
                    "basis_ar": "مرجع قياس متوفر، والأطوال بالسنتيمتر تقريبية" if ppcm
                                else "لا يوجد مرجع قياس، والأطوال نسبية إلى أبعاد الصورة ولا تُعطى بالسنتيمتر",
                },
                "aggregate_metrics": {
                    "total_affected_area_percentage": round(min(100.0, total_damaged_area_pct), 2),
                    "high_critical_priorities": high_critical_count,
                    "uncertain_cases_requiring_specialist": has_uncertain_cases
                }
            }
        except Exception as e:
            self.mark_failed(str(e))
            raise
