from typing import Dict, Any, List
from .base_agent import BaseAgent
from ..knowledge_base.at_turaif_data import search_knowledge_base

class ConservationKnowledgeAgent(BaseAgent):
    """
    AGENT 6: رِواق | RIWAQ
    Conservation Knowledge Agent | وكيل المعرفة والترميم
    Executes Retrieval-Augmented Generation (RAG) against verified UNESCO At-Turaif
    and Saudi Heritage Commission earthen preservation standards, plus global heritage stone/brick typologies.
    Strictly enforces traditional breathable materials and prohibits destructive modern cement.
    Fully bilingual (Arabic and English).
    """
    def __init__(self):
        super().__init__(
            arabic_name="رِواق",
            english_name="RIWAQ",
            technical_role="Conservation Knowledge Agent",
            arabic_role="وكيل المعرفة والترميم",
            description="Retrieves traceable UNESCO and Saudi Heritage Commission conservation protocols with required materials and precautions in Arabic and English.",
            icon_name="BookOpen"
        )

    def retrieve_guidance_for_damage(self, damage_class: str) -> Dict[str, Any]:
        matched_entries = search_knowledge_base(query=damage_class, damage_class=damage_class)

        if not matched_entries:
            return {
                "damage_class": damage_class,
                "damage_class_ar": damage_class,
                "damage_description": f"Observed deterioration classified as {damage_class}.",
                "damage_description_ar": f"حالة تدهور بصرية مصنفة كـ {damage_class}.",
                "possible_causes": "Unverified - requires physical inspection.",
                "possible_causes_ar": "غير محدد بدقة - يتطلب فحصاً ميدانياً مباشراً من المختص.",
                "recommended_approach": "No sufficiently verified conservation recommendation is available. Specialist assessment is required.",
                "recommended_approach_ar": "لا توجد توصية حفظ موثقة لهذه الحالة الخاصة. يلزم تقييم مباشر من أخصائي الحفظ والترميم.",
                "materials_required": [],
                "materials_required_ar": [],
                "tools_required": [],
                "tools_required_ar": [],
                "precautions": "Do not execute unapproved treatments on historic fabric.",
                "precautions_ar": "يُحظر تطبيق أي معالجة غير معتمدة على النسيج التراثي التاريخي.",
                "specialist_intervention_condition": "Immediate specialist site visit required.",
                "specialist_intervention_condition_ar": "زيارة ميدانية عاجلة من أخصائي الترميم مطلوبة.",
                "reference_source": "Not Found",
                "reference_source_ar": "غير متوفر",
                "reference_section": "N/A",
                "reference_section_ar": "غير متوفر",
                "confidence": 0.0,
                "limitations": "Lack of verified technical references for this specific defect profile.",
                "limitations_ar": "نقص المراجع الفنية التراثية الموثقة لهذا النوع المحدد من التلف."
            }

        primary = matched_entries[0]
        return {
            "damage_class": primary["damage_class"],
            "damage_class_ar": primary.get("damage_class_ar", primary["damage_class"]),
            "title": primary.get("title", ""),
            "title_ar": primary.get("title_ar", ""),
            "damage_description": primary["damage_description"],
            "damage_description_ar": primary.get("damage_description_ar", primary["damage_description"]),
            "possible_causes": primary["possible_causes"],
            "possible_causes_ar": primary.get("possible_causes_ar", primary["possible_causes"]),
            "recommended_approach": primary["recommended_approach"],
            "recommended_approach_ar": primary.get("recommended_approach_ar", primary["recommended_approach"]),
            "materials_required": primary["materials_required"],
            "materials_required_ar": primary.get("materials_required_ar", primary["materials_required"]),
            "tools_required": primary["tools_required"],
            "tools_required_ar": primary.get("tools_required_ar", primary["tools_required"]),
            "precautions": primary["precautions"],
            "precautions_ar": primary.get("precautions_ar", primary["precautions"]),
            "specialist_intervention_condition": primary["specialist_intervention_condition"],
            "specialist_intervention_condition_ar": primary.get("specialist_intervention_condition_ar", primary["specialist_intervention_condition"]),
            "reference_source": primary["reference_source"],
            "reference_source_ar": primary.get("reference_source_ar", primary["reference_source"]),
            "reference_section": primary.get("reference_section", "General Specifications"),
            "reference_section_ar": primary.get("reference_section_ar", "المواصفات الفنية العامة"),
            "confidence": primary.get("confidence", 0.90),
            "limitations": primary.get("limitations", "Visual preliminary guidance only."),
            "limitations_ar": primary.get("limitations_ar", "توجيهات بصرية أولية فقط.")
        }

    def process(self, context: Dict[str, Any]) -> Dict[str, Any]:
        self.mark_processing()
        try:
            analyzed_detections = context.get("analyzed_detections", [])
            recommendations = []

            seen_classes = set()
            for d in analyzed_detections:
                cls_name = d.get("damage_class")
                if cls_name and cls_name not in seen_classes:
                    seen_classes.add(cls_name)
                    rec = self.retrieve_guidance_for_damage(cls_name)
                    recommendations.append(rec)

            # If no damage detections found, the wall is sound: provide preventive conservation protocol
            if not recommendations:
                sound_rec = self.retrieve_guidance_for_damage("Sound Heritage Surface")
                recommendations.append(sound_rec)

            self.mark_completed("Operational")
            return {
                "agent": self.full_identity,
                "agent_en": self.english_name,
                "agent_ar": self.arabic_name,
                "technical_role": self.technical_role,
                "arabic_role": self.arabic_role,
                "status": "Success",
                "total_recommendations": len(recommendations),
                "recommendations": recommendations,
                "governing_body_compliance": "UNESCO World Heritage Centre & Saudi Heritage Commission"
            }
        except Exception as e:
            self.mark_failed(str(e))
            raise
