from datetime import datetime
import json
from sqlalchemy import create_engine, Column, Integer, String, Float, Text, Boolean, DateTime, ForeignKey
from sqlalchemy.orm import declarative_base, sessionmaker, relationship
from .config import DATABASE_URL

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(50), unique=True, index=True, nullable=False)
    email = Column(String(120), unique=True, index=True, nullable=False)
    full_name = Column(String(100), nullable=False)
    hashed_password = Column(String(200), nullable=False)
    role = Column(String(30), nullable=False, default="field_employee") # field_employee, heritage_specialist, supervisor, admin
    is_active = Column(Boolean, default=True)
    is_seed_account = Column(Boolean, default=False)
    must_change_password = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

class Building(Base):
    __tablename__ = "buildings"
    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(50), unique=True, index=True, nullable=False) # e.g. TURAIF-SALWA-01
    name_en = Column(String(150), nullable=False)
    name_ar = Column(String(150), nullable=False)
    district = Column(String(100), default="At-Turaif, Diriyah")
    lat = Column(Float, nullable=False)
    lng = Column(Float, nullable=False)
    architectural_description = Column(Text, nullable=True)
    current_condition = Column(String(50), default="Fair") # Good, Fair, Deteriorated, Urgent
    responsible_specialist = Column(String(100), default="Dr. Sarah Al-Otaibi")
    created_at = Column(DateTime, default=datetime.utcnow)

    facades = relationship("Facade", back_populates="building", cascade="all, delete-orphan")
    inspections = relationship("Inspection", back_populates="building", cascade="all, delete-orphan")

class Facade(Base):
    __tablename__ = "facades"
    id = Column(Integer, primary_key=True, index=True)
    building_id = Column(Integer, ForeignKey("buildings.id"), nullable=False)
    name = Column(String(100), nullable=False) # North Courtyard Wall, South Main Portal, East Earthen Tower
    orientation = Column(String(20), default="North") # North, South, East, West, Interior
    material_type = Column(String(100), default="Sun-dried Adobe Mudbrick with Tibn Plaster")
    notes = Column(Text, nullable=True)

    building = relationship("Building", back_populates="facades")
    inspections = relationship("Inspection", back_populates="facade")

class Inspection(Base):
    __tablename__ = "inspections"
    id = Column(Integer, primary_key=True, index=True)
    inspection_code = Column(String(50), unique=True, index=True, nullable=False)
    building_id = Column(Integer, ForeignKey("buildings.id"), nullable=False)
    facade_id = Column(Integer, ForeignKey("facades.id"), nullable=True)
    inspector_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    
    # Workflow status:
    # Draft, Uploaded, Privacy Processing, Image Quality Review, AI Analysis, 
    # Conservation Guidance, Specialist Review, Approved, Rejected, Requires Additional Inspection, Completed
    status = Column(String(50), default="Draft", index=True)
    notes = Column(Text, nullable=True)
    gps_lat = Column(Float, nullable=True)
    gps_lng = Column(Float, nullable=True)
    
    original_image_path = Column(String(300), nullable=True)
    privacy_image_path = Column(String(300), nullable=True)
    faces_detected_count = Column(Integer, default=0)
    
    quality_score = Column(Float, nullable=True) # 0.0 - 100.0
    quality_classification = Column(String(30), nullable=True) # Excellent, Acceptable, Poor, Unusable
    quality_details = Column(Text, nullable=True) # JSON details
    
    specialist_review_notes = Column(Text, nullable=True)
    reviewed_by = Column(String(100), nullable=True)
    reviewed_at = Column(DateTime, nullable=True)
    
    created_at = Column(DateTime, default=datetime.utcnow, index=True)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    building = relationship("Building", back_populates="inspections")
    facade = relationship("Facade", back_populates="inspections")
    detections = relationship("DamageDetection", back_populates="inspection", cascade="all, delete-orphan")
    recommendations = relationship("ConservationRecommendation", back_populates="inspection", cascade="all, delete-orphan")

class DamageDetection(Base):
    __tablename__ = "damage_detections"
    id = Column(Integer, primary_key=True, index=True)
    inspection_id = Column(Integer, ForeignKey("inspections.id"), nullable=False)
    damage_class = Column(String(80), nullable=False) 
    # Cracks, Visible Moisture Indicator, Erosion, Loss of Earthen Material, 
    # Surface Coating Deterioration, Plaster Detachment
    
    confidence = Column(Float, default=0.0)
    bbox = Column(Text, nullable=True) # JSON: [x, y, w, h]
    mask_path = Column(String(300), nullable=True)
    polygon_coords = Column(Text, nullable=True) # JSON: [[x, y], ...]
    source_agent = Column(String(50), default="BASEERAH") # BASEERAH, Specialist (rows written before the 5-agent merge may say MIZAN = RIWAQ)
    affected_area_percentage = Column(Float, default=0.0)
    estimated_crack_length_cm = Column(Float, nullable=True)
    preliminary_severity = Column(String(40), default="Moderate") # Low, Moderate, High, Critical / Urgent Review Required
    is_uncertain = Column(Boolean, default=False)
    specialist_corrected = Column(Boolean, default=False)
    specialist_notes = Column(Text, nullable=True)
    region_id = Column(String(20), nullable=True) # e.g. D-01
    analytical_zone = Column(String(150), nullable=True) # e.g. Upper, Middle, Lower
    initial_ai_class = Column(String(80), nullable=True) # AI initial prediction for specialist audit
    initial_severity = Column(String(40), nullable=True) # AI initial severity
    review_status = Column(String(30), default="pending") # pending, accepted, rejected, modified
    created_at = Column(DateTime, default=datetime.utcnow)

    inspection = relationship("Inspection", back_populates="detections")

class ConservationRecommendation(Base):
    __tablename__ = "conservation_recommendations"
    id = Column(Integer, primary_key=True, index=True)
    inspection_id = Column(Integer, ForeignKey("inspections.id"), nullable=False)
    damage_class = Column(String(80), nullable=False)
    damage_description = Column(Text, nullable=False)
    possible_causes = Column(Text, nullable=False)
    recommended_approach = Column(Text, nullable=False)
    materials_required = Column(Text, nullable=False) # JSON or list
    tools_required = Column(Text, nullable=False) # JSON or list
    precautions = Column(Text, nullable=False)
    specialist_intervention_condition = Column(Text, nullable=False)
    reference_source = Column(String(200), nullable=False)
    reference_section = Column(String(100), nullable=True)
    confidence = Column(Float, default=0.90)
    limitations = Column(Text, nullable=True)
    approved_by_specialist = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    inspection = relationship("Inspection", back_populates="recommendations")

class TemporalComparison(Base):
    __tablename__ = "temporal_comparisons"
    id = Column(Integer, primary_key=True, index=True)
    baseline_inspection_id = Column(Integer, ForeignKey("inspections.id"), nullable=False)
    current_inspection_id = Column(Integer, ForeignKey("inspections.id"), nullable=False)
    building_id = Column(Integer, ForeignKey("buildings.id"), nullable=False)
    facade_id = Column(Integer, ForeignKey("facades.id"), nullable=True)
    alignment_confidence = Column(Float, default=0.0)
    area_delta_percentage = Column(Float, default=0.0) # e.g. +14.2% expansion
    progression_summary = Column(Text, nullable=False)
    verified_by_specialist = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

class AuditLog(Base):
    __tablename__ = "audit_logs"
    id = Column(Integer, primary_key=True, index=True)
    entity_type = Column(String(50), nullable=False) # inspection, detection, recommendation
    entity_id = Column(Integer, nullable=False)
    action = Column(String(50), nullable=False) # created, privacy_processed, reviewed, approved, rejected, edited
    performed_by = Column(String(100), nullable=False)
    previous_state = Column(Text, nullable=True)
    new_state = Column(Text, nullable=True)
    remarks = Column(Text, nullable=True)
    timestamp = Column(DateTime, default=datetime.utcnow, index=True)

def init_db():
    Base.metadata.create_all(bind=engine)
    # Check and add columns dynamically for SQLite if they don't exist
    from sqlalchemy import text
    with engine.connect() as conn:
        for col, col_type in [
            ("region_id", "VARCHAR(20)"),
            ("analytical_zone", "VARCHAR(150)"),
            ("initial_ai_class", "VARCHAR(80)"),
            ("initial_severity", "VARCHAR(40)"),
            ("review_status", "VARCHAR(30) DEFAULT 'pending'"),
            ("polygon_coords", "TEXT"),
            ("source_agent", "VARCHAR(50) DEFAULT 'BASEERAH'")
        ]:
            try:
                conn.execute(text(f"ALTER TABLE damage_detections ADD COLUMN {col} {col_type};"))
                conn.commit()
            except Exception:
                pass

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

