from typing import Dict, Any, List
from .base_agent import BaseAgent
from ..knowledge_base.at_turaif_data import search_knowledge_base

class ConservationKnowledgeAgent(BaseAgent):
    """
    Capability module of AGENT 4: رِواق | RIWAQ (see riwaq.py)
    Conservation Knowledge Module | وحدة المعرفة والترميم
    Executes Retrieval-Augmented Generation (RAG) against verified UNESCO At-Turaif
    and Saudi Heritage Commission earthen preservation standards, plus global heritage stone/brick typologies.
    Strictly enforces traditional breathable materials and prohibits destructive modern cement.
    Fully bilingual (Arabic and English).
    """
    def __init__(self):
        super().__init__(
            arabic_name="رِواق",
            english_name="RIWAQ",
            technical_role="Conservation Knowledge Module",
            arabic_role="وحدة المعرفة والترميم",
            description="Retrieves traceable UNESCO and Saudi Heritage Commission conservation protocols with required materials and precautions in Arabic and English.",
            icon_name="BookOpen"
        )

    def retrieve_guidance_for_damage(self, damage_class: str) -> Dict[str, Any]:
        matched_entries = search_knowledge_base(query=damage_class, damage_class=damage_class)

        if not matched_entries:
            return {
                "damage_class": damage_class,
                "damage_class_ar": damage_class,
                "ref_id": "UNKNOWN",
                "title": f"Unverified {damage_class}",
                "title_ar": f"حالة غير موثقة: {damage_class}",
                "damage_category": "Unknown",
                "damage_category_ar": "غير مصنف",
                "damage_description": f"Observed deterioration classified as {damage_class}.",
                "damage_description_ar": f"حالة تدهور بصرية مصنفة كـ {damage_class}.",
                "visual_symptom": f"Visual defect matching {damage_class}.",
                "visual_symptom_ar": f"مظهر بصري مطابق لـ {damage_class}.",
                "documented_facts": [],
                "documented_facts_ar": [],
                "probable_hypotheses": ["Visual pattern observed; true physical cause unverified."],
                "probable_hypotheses_ar": ["تمت ملاحظة النمط البصري؛ السبب الفيزيائي الفعلي غير مؤكد."],
                "diagnostic_tests_required": ["Immediate on-site diagnostic testing by heritage structural engineer."],
                "diagnostic_tests_required_ar": ["فحص تشخيصي ميداني فوري بواسطة مهندس ترميم مختص."],
                "possible_causes": "Unverified - requires physical inspection.",
                "possible_causes_ar": "غير محدد بدقة - يتطلب فحصاً ميدانياً مباشراً من المختص.",
                "treatment_rationale": "No intervention allowed prior to diagnostic confirmation.",
                "treatment_rationale_ar": "يُحظر أي تدخل قبل التثبت والتشخيص الميداني المعتمد.",
                "recommended_approach": "No sufficiently verified conservation recommendation is available. Specialist assessment is required.",
                "recommended_approach_ar": "لا توجد توصية حفظ موثقة لهذه الحالة الخاصة. يلزم تقييم مباشر من أخصائي الحفظ والترميم.",
                "treatment_steps": ["Secure area", "Contact restoration engineer"],
                "treatment_steps_ar": ["تأمين الموقع", "الاتصال بمهندس الترميم"],
                "materials_required": [],
                "materials_required_ar": [],
                "materials_detailed": [],
                "materials_detailed_ar": [],
                "tools_required": [],
                "tools_required_ar": [],
                "tools_detailed": [],
                "tools_detailed_ar": [],
                "precautions": "Do not execute unapproved treatments on historic fabric.",
                "precautions_ar": "يُحظر تطبيق أي معالجة غير معتمدة على النسيج التراثي التاريخي.",
                "strict_precautions": "Never use Portland cement or impermeable resins on historic fabric.",
                "strict_precautions_ar": "يحظر استخدام الأسمنت البورتلاندي أو العوازل غير المنفذة على النسيج التراثي.",
                "specialist_intervention_condition": "Immediate specialist site visit required.",
                "specialist_intervention_condition_ar": "زيارة ميدانية عاجلة من أخصائي الترميم مطلوبة.",
                "specialist_referral_conditions": "Always required for unverified defect classes.",
                "specialist_referral_conditions_ar": "إحالة إلزامية عاجلة مطلوبة دائماً للحالات غير المصنفة.",
                "conditional_recommendations": "Conditional on specialist approval.",
                "conditional_recommendations_ar": "مشروطة بموافقة مهندس الترميم.",
                "reference_source": "Not Found",
                "reference_source_ar": "غير متوفر",
                "reference_section": "N/A",
                "reference_section_ar": "غير متوفر",
                "information_classification": "Unverified / Specialist Assessment Required",
                "information_classification_ar": "غير مصنف / يتطلب فحصاً هندسياً مباشراً",
                "method_confidence_level": "requires_specialist_verification",
                "method_confidence_level_ar": "تتطلب اعتماد مختص",
                "method_reliability_description_ar": "إحالة إلزامية؛ عارض غير موثق يُحظر تماماً تقديم أي تعليمات تنفيذية له بناءً على صور فقط، ويخضع حصراً لمعاينة واعتماد مهندس الترميم المختص.",
                "citation": "N/A",
                "citation_ar": "غير متوفر",
                "confidence": 0.0,
                "limitations": "Lack of verified technical references for this specific defect profile.",
                "limitations_ar": "نقص المراجع الفنية التراثية الموثقة لهذا النوع المحدد من التلف."
            }

        primary = matched_entries[0]
        return {
            "damage_class": primary["damage_class"],
            "damage_class_ar": primary.get("damage_class_ar", primary["damage_class"]),
            "ref_id": primary.get("id", primary.get("ref_id", "")),
            "id": primary.get("id", ""),
            "title": primary.get("title", ""),
            "title_ar": primary.get("title_ar", ""),
            "damage_category": primary.get("typology", primary.get("damage_category", "")),
            "damage_category_ar": primary.get("typology", primary.get("damage_category_ar", "")),
            "visual_symptom": primary.get("visual_symptom", primary.get("damage_description", "")),
            "visual_symptom_ar": primary.get("visual_symptom_ar", primary.get("damage_description_ar", "")),
            "documented_facts": primary.get("documented_facts", []),
            "documented_facts_ar": primary.get("documented_facts_ar", []),
            "probable_hypotheses": primary.get("probable_hypotheses", primary.get("possible_causes", "")),
            "probable_hypotheses_ar": primary.get("probable_hypotheses_ar", primary.get("possible_causes_ar", "")),
            "diagnostic_tests_required": primary.get("diagnostic_tests_required", []),
            "diagnostic_tests_required_ar": primary.get("diagnostic_tests_required_ar", []),
            "treatment_rationale": primary.get("treatment_rationale", primary.get("recommended_approach", "")),
            "treatment_rationale_ar": primary.get("treatment_rationale_ar", primary.get("recommended_approach_ar", "")),
            "treatment_steps": primary.get("treatment_steps", []),
            "treatment_steps_ar": primary.get("treatment_steps_ar", []),
            "materials_detailed": primary.get("materials_detailed", []),
            "tools_detailed": primary.get("tools_detailed", []),
            "strict_precautions": primary.get("strict_precautions", primary.get("precautions", "")),
            "strict_precautions_ar": primary.get("strict_precautions_ar", primary.get("precautions_ar", "")),
            "specialist_referral_conditions": primary.get("specialist_referral_conditions", primary.get("specialist_intervention_condition", "")),
            "specialist_referral_conditions_ar": primary.get("specialist_referral_conditions_ar", primary.get("specialist_intervention_condition_ar", "")),
            "conditional_recommendations": primary.get("conditional_recommendations", ""),
            "conditional_recommendations_ar": primary.get("conditional_recommendations_ar", ""),
            "information_classification": primary.get("information_classification", "Documented"),
            "information_classification_ar": primary.get("information_classification_ar", "موثقة"),
            "method_confidence_level": primary.get("method_confidence_level", "conditional_method"),
            "method_confidence_level_ar": primary.get("method_confidence_level_ar", "طريقة مشروطة"),
            "method_reliability_description_ar": primary.get("method_reliability_description_ar", "طريقة مشروطة بالتحقق الميداني واعتماد المختص."),
            "citation": primary.get("citation", primary.get("reference_source", "")),
            "citation_ar": primary.get("citation_ar", primary.get("reference_source_ar", "")),
            # Backward-compatible legacy aliases:
            "damage_description": primary.get("damage_description", ""),
            "damage_description_ar": primary.get("damage_description_ar", primary.get("damage_description", "")),
            "possible_causes": primary.get("possible_causes", ""),
            "possible_causes_ar": primary.get("possible_causes_ar", primary.get("possible_causes", "")),
            "recommended_approach": primary.get("recommended_approach", ""),
            "recommended_approach_ar": primary.get("recommended_approach_ar", primary.get("recommended_approach", "")),
            "materials_required": primary.get("materials_required", []),
            "materials_required_ar": primary.get("materials_required_ar", primary.get("materials_required", [])),
            "tools_required": primary.get("tools_required", []),
            "tools_required_ar": primary.get("tools_required_ar", primary.get("tools_required", [])),
            "precautions": primary.get("precautions", ""),
            "precautions_ar": primary.get("precautions_ar", primary.get("precautions", "")),
            "specialist_intervention_condition": primary.get("specialist_intervention_condition", ""),
            "specialist_intervention_condition_ar": primary.get("specialist_intervention_condition_ar", primary.get("specialist_intervention_condition", "")),
            "reference_source": primary.get("reference_source", ""),
            "reference_source_ar": primary.get("reference_source_ar", primary.get("reference_source", "")),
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
                    rec["detected_damage_class"] = cls_name  # class as named by BASEERAH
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
