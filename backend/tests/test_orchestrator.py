import os
import cv2
import numpy as np
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database import Base, User, Building, Facade, Inspection, DamageDetection, ConservationRecommendation
from app.orchestrator import MasterOrchestrator
from app.reports.pdf_generator import generate_inspection_pdf

@pytest.fixture
def test_db(tmp_path):
    db_file = tmp_path / "test_pipeline.db"
    engine = create_engine(f"sqlite:///{db_file}", connect_args={"check_same_thread": False})
    Base.metadata.create_all(bind=engine)
    TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    session = TestingSession()

    # Seed 1 building and 1 user
    user = User(username="inspector_test", email="test@heritage.sa", full_name="Test Inspector", hashed_password="fake", role="field_employee")
    building = Building(code="TURAIF-TEST-01", name_en="Salwa North Wall", name_ar="جدار سلوى الشمالي", lat=24.7342, lng=46.5746)
    session.add(user)
    session.add(building)
    session.commit()

    yield session
    session.close()

@pytest.fixture
def sample_image(tmp_path):
    img = np.full((600, 800, 3), (140, 180, 210), dtype=np.uint8)
    cv2.line(img, (200, 150), (450, 480), (30, 40, 50), thickness=4)
    img_path = str(tmp_path / "orch_wall.jpg")
    cv2.imwrite(img_path, img)
    return img_path

def test_full_orchestrator_pipeline_and_pdf(test_db, sample_image):
    building = test_db.query(Building).first()
    user = test_db.query(User).first()

    # Create inspection
    inspection = Inspection(
        inspection_code="INSP-TEST-001",
        building_id=building.id,
        inspector_id=user.id,
        status="Uploaded",
        original_image_path=sample_image,
        gps_lat=building.lat,
        gps_lng=building.lng
    )
    test_db.add(inspection)
    test_db.commit()

    orchestrator = MasterOrchestrator()
    result = orchestrator.run_pipeline(inspection.id, test_db)

    assert result["pipeline_stopped"] is False
    assert result["status"] == "Specialist Review"
    assert result["detections_count"] >= 1
    assert result["recommendations_count"] >= 1

    # Check database persistence
    refreshed = test_db.query(Inspection).filter(Inspection.id == inspection.id).first()
    assert refreshed.privacy_image_path is not None
    assert refreshed.quality_score is not None
    assert refreshed.status == "Specialist Review"

    db_dets = test_db.query(DamageDetection).filter(DamageDetection.inspection_id == inspection.id).all()
    assert len(db_dets) >= 1

    db_recs = test_db.query(ConservationRecommendation).filter(ConservationRecommendation.inspection_id == inspection.id).all()
    assert len(db_recs) >= 1

    # Test PDF generation
    pdf_payload = {
        "inspection_code": refreshed.inspection_code,
        "building_name": building.name_en,
        "building_code": building.code,
        "created_at": refreshed.created_at.strftime("%Y-%m-%d %H:%M"),
        "status": refreshed.status,
        "reviewed_by": "Dr. Sarah Al-Otaibi",
        "specialist_review_notes": "Conservation methodology confirmed with At-Turaif preservation guidelines.",
        "quality_score": refreshed.quality_score,
        "faces_detected_count": refreshed.faces_detected_count,
        "privacy_image_path": refreshed.privacy_image_path,
        "mask_path": db_dets[0].mask_path if db_dets else None,
        "detections": [
            {
                "id": d.id,
                "damage_class": d.damage_class,
                "confidence": d.confidence,
                "affected_area_percentage": d.affected_area_percentage,
                "estimated_crack_length_cm": d.estimated_crack_length_cm,
                "preliminary_severity": d.preliminary_severity,
                "specialist_corrected": d.specialist_corrected
            } for d in db_dets
        ],
        "recommendations": [
            {
                "damage_class": r.damage_class,
                "recommended_approach": r.recommended_approach,
                "materials_required": r.materials_required,
                "tools_required": r.tools_required,
                "precautions": r.precautions,
                "reference_source": r.reference_source,
                "reference_section": r.reference_section
            } for r in db_recs
        ]
    }
    pdf_file = generate_inspection_pdf(pdf_payload, output_filename="Test_Report.pdf")
    assert os.path.exists(pdf_file)
    assert os.path.getsize(pdf_file) > 1000

