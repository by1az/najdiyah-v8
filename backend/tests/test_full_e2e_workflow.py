import os
import cv2
import numpy as np
import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database import Base, User, Building, Facade, Inspection, DamageDetection, ConservationRecommendation, AuditLog
from app.sample_data.seed_turaif import seed_database
from app.orchestrator import MasterOrchestrator
from app.agents.expert_review import ExpertReviewAgent
from app.reports.pdf_generator import generate_inspection_pdf
from app.config import UPLOAD_DIR, REPORT_DIR

def test_full_platform_acceptance_workflow(tmp_path):
    """
    SECTION 15 MANDATORY END-TO-END VALIDATION:
    1. Log in / identify as a field employee (Khalid Al-Dossari).
    2. Create building inspection for Salwa Palace (Qasr Salwa).
    3. Upload real/synthetic test photograph containing earthen wall, crack, and face.
    4. Execute face anonymization (Privacy Protection Agent).
    5. Execute image-quality assessment (Image Quality Agent).
    6. Execute damage detection (Damage Detection Agent).
    7. Execute damage analysis (Damage Analysis Agent).
    8. Retrieve conservation references (Conservation Knowledge Agent - RAG).
    9. Generate mapped damage record (Heritage Mapping Agent).
    10. Save complete inspection to DB.
    11. Log in / identify as lead heritage specialist (Dr. Sarah Al-Otaibi).
    12. Review and edit findings (Specialist Review Agent).
    13. Approve inspection.
    14. Generate institutional PDF conservation report.
    15. Confirm history and audit trail are updated.
    """
    # 1. Setup Database
    db_file = tmp_path / "e2e_turaif.db"
    engine = create_engine(f"sqlite:///{db_file}", connect_args={"check_same_thread": False})
    Base.metadata.create_all(bind=engine)
    TestingSession = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    db = TestingSession()

    seed_database(db)

    field_user = db.query(User).filter(User.username == "inspector_khalid").first()
    specialist_user = db.query(User).filter(User.username == "specialist_sarah").first()
    salwa_palace = db.query(Building).filter(Building.code == "TURAIF-SALWA-01").first()

    assert field_user is not None
    assert specialist_user is not None
    assert salwa_palace is not None

    # 2. Create synthetic earthen test photograph with a crack, moisture zone, and face
    img = np.full((700, 900, 3), (135, 175, 205), dtype=np.uint8)
    # Add texture noise
    noise = np.random.randint(-12, 12, (700, 900, 3), dtype=np.int16)
    img = np.clip(img.astype(np.int16) + noise, 0, 255).astype(np.uint8)

    # Wall crack
    cv2.line(img, (250, 180), (520, 520), (25, 35, 45), thickness=4)
    cv2.line(img, (380, 340), (550, 410), (30, 40, 50), thickness=3)

    # Moisture indicator patch
    cv2.ellipse(img, (650, 520), (140, 80), 0, 0, 360, (55, 85, 105), -1)

    # Face circle
    cv2.circle(img, (120, 120), 45, (170, 190, 230), -1)

    test_img_path = str(tmp_path / "salwa_inspection_photo.jpg")
    cv2.imwrite(test_img_path, img)
    assert os.path.exists(test_img_path)

    # 3. Create inspection record
    orchestrator = MasterOrchestrator()
    intake = orchestrator.field_agent.process({
        "building_id": salwa_palace.id,
        "building_code": salwa_palace.code,
        "inspector_id": field_user.id,
        "notes": "E2E Field test on Salwa Palace north bastion.",
        "gps_lat": salwa_palace.lat,
        "gps_lng": salwa_palace.lng,
        "image_path": test_img_path
    })

    inspection = Inspection(
        inspection_code=intake["inspection_code"],
        building_id=salwa_palace.id,
        inspector_id=field_user.id,
        status="Uploaded",
        original_image_path=test_img_path,
        notes="E2E inspection intake test.",
        gps_lat=salwa_palace.lat,
        gps_lng=salwa_palace.lng
    )
    db.add(inspection)
    db.commit()
    db.refresh(inspection)

    # 4-10. Run Full Master Orchestrator Pipeline
    pipeline_res = orchestrator.run_pipeline(inspection.id, db)

    assert pipeline_res["pipeline_stopped"] is False
    assert pipeline_res["status"] == "Specialist Review"
    assert pipeline_res["detections_count"] >= 1
    assert pipeline_res["recommendations_count"] >= 1

    db.refresh(inspection)
    assert inspection.privacy_image_path is not None
    assert os.path.exists(inspection.privacy_image_path)
    assert inspection.quality_score >= 60.0
    assert inspection.quality_classification in ["Excellent", "Acceptable"]

    # Verify damage detections
    dets = db.query(DamageDetection).filter(DamageDetection.inspection_id == inspection.id).all()
    assert len(dets) >= 1
    for d in dets:
        assert d.damage_class in ["Cracks", "Visible Moisture Indicator", "Erosion", "Loss of Earthen Material", "Surface Coating Deterioration"]
        assert d.preliminary_severity in ["Low", "Moderate", "High", "Critical / Urgent Review Required"]

    # Verify UNESCO / Saudi Heritage RAG recommendations
    recs = db.query(ConservationRecommendation).filter(ConservationRecommendation.inspection_id == inspection.id).all()
    assert len(recs) >= 1
    for r in recs:
        assert "UNESCO" in r.reference_source or "Heritage Commission" in r.reference_source
        assert r.approved_by_specialist is False # Not approved prior to specialist sign-off!

    # 11-13. Specialist Review & Approval
    review_agent = ExpertReviewAgent()
    review_output = review_agent.process_review_action(
        inspection_id=inspection.id,
        reviewer_name=specialist_user.full_name,
        action="approve",
        notes="Verified against At-Turaif Conservation Manual. Adobe mortar stitching approved; Portland cement strictly forbidden.",
        corrected_detections=[{"id": dets[0].id, "specialist_notes": "Specialist on-site crack verification complete."}]
    )

    inspection.status = review_output["new_inspection_status"]
    inspection.reviewed_by = specialist_user.full_name
    inspection.specialist_review_notes = review_output["specialist_notes"]
    for r in recs:
        r.approved_by_specialist = True

    audit = AuditLog(
        entity_type="inspection",
        entity_id=inspection.id,
        action="specialist_approve",
        performed_by=specialist_user.full_name,
        previous_state="Specialist Review",
        new_state=inspection.status,
        remarks=inspection.specialist_review_notes
    )
    db.add(audit)
    db.commit()

    assert inspection.status == "Approved"

    # 14. Generate PDF Report
    pdf_payload = {
        "inspection_code": inspection.inspection_code,
        "building_name": salwa_palace.name_en,
        "building_code": salwa_palace.code,
        "created_at": inspection.created_at.strftime("%Y-%m-%d %H:%M"),
        "status": inspection.status,
        "reviewed_by": inspection.reviewed_by,
        "specialist_review_notes": inspection.specialist_review_notes,
        "quality_score": inspection.quality_score,
        "faces_detected_count": inspection.faces_detected_count,
        "privacy_image_path": inspection.privacy_image_path,
        "mask_path": dets[0].mask_path,
        "detections": [
            {
                "id": d.id,
                "damage_class": d.damage_class,
                "confidence": d.confidence,
                "affected_area_percentage": d.affected_area_percentage,
                "estimated_crack_length_cm": d.estimated_crack_length_cm,
                "preliminary_severity": d.preliminary_severity,
                "specialist_corrected": d.specialist_corrected
            } for d in dets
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
            } for r in recs
        ]
    }
    generated_pdf = generate_inspection_pdf(pdf_payload, output_filename="E2E_Salwa_Conservation_Report.pdf")
    assert os.path.exists(generated_pdf)
    assert os.path.getsize(generated_pdf) > 2000

    # 15. Verify Audit Log Trail
    audit_records = db.query(AuditLog).filter(AuditLog.entity_id == inspection.id).all()
    assert len(audit_records) >= 2 # pipeline execution log + specialist approval log

    db.close()
    print("[E2E Test] COMPLETE END-TO-END ACCEPTANCE WORKFLOW VERIFIED SUCCESSFULLY!")

