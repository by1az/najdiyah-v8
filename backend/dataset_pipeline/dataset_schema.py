"""
NAJDIYAH Heritage Preservation Platform | منصة نَجْدِيّة
Phase 2 Dataset Schema & Annotation Pipeline
Specialized in Earthen Architectural Heritage (Diriyah At-Turaif & Historic Najdi Architecture)

Guiding Principles:
1. Provenance Integrity: Strict recording of image origin, license, and physical site.
2. Anti-False Attribution: Strict boolean flag `is_at_turaif_ground_truth`; never label general heritage as At-Turaif.
3. Multi-label & Instance Segmentation: Multiple polygons and classes on a single image.
4. Entity-level Holdout: Splitting strictly by building/facade entity to prevent texture leakage.
5. Zero Training Execution: Infrastructure preparation and dataset curation only; training is deferred until review.
"""

from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field
import json
import os

# Official Challenge-Aligned Damage Typologies for Instance Segmentation
HERITAGE_DAMAGE_CLASSES = {
    0: {
        "class_name": "sound_surface",
        "name_ar": "جدار طيني سليم",
        "name_en": "Sound Earthen Surface",
        "description_ar": "سطح طيني أو جيري مستمر وسليم يخلو من الشروخ أو التجاويف أو الرطوبة النشطة",
        "color_hex": "#2ECC71"
    },
    1: {
        "class_name": "crack",
        "name_ar": "تشققات",
        "name_en": "Cracks",
        "description_ar": "شروخ وتصدعات خطية إنشائية أو انكماشية تخترق مداميك اللِبن أو اللياسة",
        "color_hex": "#E74C3C"
    },
    2: {
        "class_name": "surface_coating_deterioration",
        "name_ar": "تقشر وتساقط طبقات",
        "name_en": "Surface Coating Deterioration",
        "description_ar": "تقشر، انتفاخ، تفكك، أو انفصال موضعي في طبقات اللياسة الطينية أو دهان النورة",
        "color_hex": "#F39C12"
    },
    3: {
        "class_name": "erosion_and_material_loss",
        "name_ar": "تآكل وفقدان المادة",
        "name_en": "Erosion & Material Loss",
        "description_ar": "أخاديد سيول، حت ريحي، تآكل حواف الشرفات، أو فجوات وتجاويف غائرة باللبن",
        "color_hex": "#8E44AD"
    },
    4: {
        "class_name": "moisture_indicator",
        "name_ar": "مظاهر ومؤشرات الرطوبة",
        "name_en": "Moisture & Efflorescence Indicator",
        "description_ar": "تغير لوني داكن سطحي، هالات رشح صاعد، أو قشور تزهير ملحي أبيض",
        "color_hex": "#3498DB"
    }
}

class SegmentationPolygon(BaseModel):
    """
    Polygon mask coordinates normalized between 0.0 and 1.0
    Compatible with CVAT polygon export and YOLOv8-Seg format:
    <class_id> x1 y1 x2 y2 ... xn yn
    """
    polygon_id: Optional[str] = None
    class_id: int
    class_name: str
    points_normalized: List[List[float]]  # [[x1, y1], [x2, y2], ...]
    is_ambiguous: bool = False
    is_visual_indicator_only: bool = False
    annotation_status: str = Field(
        "pending_review",
        description="pending_review, flagged_joint_ambiguity, flagged_rgb_moisture_visual_only, flagged_ruin_substrate_overlap, verified_by_expert, rejected"
    )
    notes: Optional[str] = None
    audit_notes: Optional[str] = None
    version: int = 1
    history: List[Dict[str, Any]] = []

class HeritageImageMetadata(BaseModel):
    image_id: str
    filename: str
    relative_path: str
    source_origin: str = Field(..., description="E.g., Wikimedia Commons, Archnet, KSA Open Data, Archival Survey")
    source_url: Optional[str] = None
    license_type: str = Field(..., description="E.g., CC BY-SA 4.0, Public Domain, Fair Use Educational")
    building_name: str = Field(..., description="Name of palace, tower, mosque, or street")
    location_district: str = Field(..., description="District/city (e.g. حي الطريف - الدرعية, قرية أشيقر, بلدة الغاط, منفوحة)")
    is_at_turaif_ground_truth: bool = Field(False, description="Strictly True ONLY if authenticated from At-Turaif")
    resolution_width: int
    resolution_height: int
    date_captured_or_acquired: Optional[str] = None
    annotated_damage_classes: List[str] = []
    polygons: List[SegmentationPolygon] = []
    split_assignment: Optional[str] = Field(None, description="train, val, or test")

    # Decoupled Audit & Certification Status Fields
    image_status: str = Field("verified_real_photo", description="verified_real_photo, corrupted, rejected")
    provenance_status: str = Field(
        "confirmed_at_turaif_district_general",
        description="confirmed_at_turaif_monument, confirmed_at_turaif_district_general, confirmed_najdi_heritage, tentative_pending_gis"
    )
    license_status: str = Field(
        "verified_open_license",
        description="verified_open_license_cc0, verified_open_license_cc_by, verified_open_license_cc_by_sa, public_domain, restricted_commercial"
    )
    annotation_status: str = Field("pending_review", description="pending_review, partially_flagged, verified_by_expert")
    expert_review_status: str = Field("pending_human_expert", description="pending_human_expert, approved_by_expert, rejected_by_expert")
    expert_reviewer_notes: Optional[str] = None

class DatasetManifest(BaseModel):
    dataset_version: str = "v1.0-heritage-curated"
    created_at: str
    description: str = "Curated multi-label instance segmentation dataset for Najdi earthen architecture."
    class_definitions: Dict[int, Dict[str, Any]] = HERITAGE_DAMAGE_CLASSES
    total_images: int = 0
    total_instances: int = 0
    class_instance_counts: Dict[str, int] = {}
    building_entity_counts: Dict[str, int] = {}
    at_turaif_images_count: int = 0
    general_heritage_images_count: int = 0
    images: List[HeritageImageMetadata] = []

