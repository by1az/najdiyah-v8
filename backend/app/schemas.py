from datetime import datetime
from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field

# User Schemas
class UserBase(BaseModel):
    username: str
    email: str
    full_name: str
    role: str = "field_employee"

class UserCreate(UserBase):
    password: str

class UserResponse(UserBase):
    id: int
    is_active: bool
    must_change_password: Optional[bool] = False
    created_at: datetime
    class Config:
        from_attributes = True

class TokenResponse(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse
    must_change_password: Optional[bool] = False

class LoginRequest(BaseModel):
    username: str
    password: str

# Facade Schemas
class FacadeBase(BaseModel):
    name: str
    orientation: str = "North"
    material_type: str = "Sun-dried Adobe Mudbrick with Tibn Plaster"
    notes: Optional[str] = None

class FacadeResponse(FacadeBase):
    id: int
    building_id: int
    class Config:
        from_attributes = True

# Building Schemas
class BuildingBase(BaseModel):
    code: str
    name_en: str
    name_ar: str
    district: str = "At-Turaif, Diriyah"
    lat: float
    lng: float
    architectural_description: Optional[str] = None
    current_condition: str = "Fair"
    responsible_specialist: str = "Dr. Sarah Al-Otaibi"

class BuildingCreate(BuildingBase):
    pass

class BuildingResponse(BuildingBase):
    id: int
    created_at: datetime
    facades: List[FacadeResponse] = []
    class Config:
        from_attributes = True

# Damage Detection Schemas
class DamageDetectionResponse(BaseModel):
    id: int
    inspection_id: int
    damage_class: str
    confidence: float
    bbox: Optional[str] = None
    mask_path: Optional[str] = None
    polygon_coords: Optional[str] = None
    source_agent: Optional[str] = "BASEERAH"
    affected_area_percentage: float
    estimated_crack_length_cm: Optional[float] = None
    preliminary_severity: str
    is_uncertain: bool
    specialist_corrected: bool
    specialist_notes: Optional[str] = None
    region_id: Optional[str] = None
    analytical_zone: Optional[str] = None
    initial_ai_class: Optional[str] = None
    initial_severity: Optional[str] = None
    review_status: Optional[str] = "pending"
    created_at: datetime
    class Config:
        from_attributes = True

class DamageDetectionUpdate(BaseModel):
    damage_class: Optional[str] = None
    preliminary_severity: Optional[str] = None
    specialist_notes: Optional[str] = None

# Conservation Recommendation Schemas
class ConservationRecommendationResponse(BaseModel):
    id: int
    inspection_id: int
    damage_class: str
    damage_description: str
    possible_causes: str
    recommended_approach: str
    materials_required: str
    tools_required: str
    precautions: str
    specialist_intervention_condition: str
    reference_source: str
    reference_section: Optional[str] = None
    confidence: float
    limitations: Optional[str] = None
    approved_by_specialist: bool
    created_at: datetime
    class Config:
        from_attributes = True

# Inspection Schemas
class InspectionCreate(BaseModel):
    building_id: int
    facade_id: Optional[int] = None
    notes: Optional[str] = None
    gps_lat: Optional[float] = None
    gps_lng: Optional[float] = None

class InspectionResponse(BaseModel):
    id: int
    inspection_code: str
    building_id: int
    facade_id: Optional[int] = None
    inspector_id: Optional[int] = None
    status: str
    notes: Optional[str] = None
    gps_lat: Optional[float] = None
    gps_lng: Optional[float] = None
    original_image_path: Optional[str] = None
    privacy_image_path: Optional[str] = None
    faces_detected_count: int = 0
    quality_score: Optional[float] = None
    quality_classification: Optional[str] = None
    quality_details: Optional[str] = None
    specialist_review_notes: Optional[str] = None
    reviewed_by: Optional[str] = None
    reviewed_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime
    detections: List[DamageDetectionResponse] = []
    recommendations: List[ConservationRecommendationResponse] = []
    building: Optional[BuildingResponse] = None
    class Config:
        from_attributes = True

class SpecialistReviewAction(BaseModel):
    action: str = Field(..., description="approve, reject, or request_inspection")
    notes: Optional[str] = None
    corrected_detections: Optional[List[Dict[str, Any]]] = None

class TemporalComparisonResponse(BaseModel):
    id: int
    baseline_inspection_id: int
    current_inspection_id: int
    building_id: int
    facade_id: Optional[int] = None
    alignment_confidence: float
    area_delta_percentage: float
    progression_summary: str
    verified_by_specialist: bool
    created_at: datetime
    class Config:
        from_attributes = True

class AuditLogResponse(BaseModel):
    id: int
    entity_type: str
    entity_id: int
    action: str
    performed_by: str
    previous_state: Optional[str] = None
    new_state: Optional[str] = None
    remarks: Optional[str] = None
    timestamp: datetime
    class Config:
        from_attributes = True

class DashboardStats(BaseModel):
    total_buildings: int
    total_inspections: int
    inspections_awaiting_review: int
    total_damages_detected: int
    damage_by_category: Dict[str, int]
    high_priority_cases: int
    recent_inspections: List[Dict[str, Any]]
    is_demo_data: bool = False

# NAJDIYAH Intelligence Network schemas (/api/agents/)
# Extra fields are allowed so the response stays a superset of what the frontend already reads.
class AgentCapability(BaseModel):
    key: str
    name_en: str
    name_ar: str
    technical_role: Optional[str] = None
    description: Optional[str] = None
    execution_status: Optional[str] = None
    execution_count: Optional[int] = None
    last_execution_time: Optional[str] = None
    class Config:
        extra = "allow"

class AgentInfo(BaseModel):
    id: int
    full_identity: str
    arabic_name: str
    english_name: str
    technical_role: str
    arabic_role: str
    description: str
    icon_name: str
    execution_status: str
    execution_count: int
    last_execution_time: Optional[str] = None
    last_error: Optional[str] = None
    capabilities: List[AgentCapability] = []
    class Config:
        extra = "allow"

class OrchestratorInfo(BaseModel):
    full_identity: str
    arabic_name: str
    english_name: str
    technical_role: str
    arabic_role: str
    execution_status: str
    total_pipelines_executed: int
    last_pipeline_run: Optional[str] = None
    pending_specialist_reviews: int
    class Config:
        extra = "allow"

class NetworkTopology(BaseModel):
    network_name: str
    orchestrator: OrchestratorInfo
    agents_count: int
    agents: List[AgentInfo]
    class Config:
        extra = "allow"
