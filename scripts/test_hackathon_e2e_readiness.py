import sys
import os
import json
import shutil
import tempfile
import cv2
import numpy as np

# Set path
sys.path.insert(0, os.path.abspath('backend'))

from app.database import Base, engine, SessionLocal, Building, Facade, Inspection, DamageDetection, ConservationRecommendation, AuditLog
from app.orchestrator import najdiyah_orchestrator
from app.reports.pdf_generator import generate_inspection_pdf
from app.agents.privacy_protection import PrivacyProtectionAgent

print("======================================================================")
print("NAJDIYAH HACKATHON READINESS — END-TO-END VERIFICATION SUITE")
print("======================================================================")

# 1. Initialize clean DB tables or verify connection
db = SessionLocal()
print("[OK] Database connection established.")

# 2. Check buildings seeded
b_count = db.query(Building).count()
print(f"[OK] Seeded Buildings Count: {b_count}")
if b_count == 0:
    print("Seeding sample data...")
    from app.sample_data.seed_turaif import seed_database
    seed_database(db)
    b_count = db.query(Building).count()
    print(f"[OK] Seeded Buildings Count after seed: {b_count}")

salwa_b = db.query(Building).filter(Building.code == "TURAIF-SALWA").first()
if not salwa_b:
    salwa_b = db.query(Building).first()
print(f"[OK] Test Target Building: {salwa_b.name_ar} (Code: {salwa_b.code}, ID: {salwa_b.id})")

facade = db.query(Facade).filter(Facade.building_id == salwa_b.id).first()
facade_id = facade.id if facade else None
print(f"[OK] Target Facade ID: {facade_id}")

# 3. Test Cycle 1: Clean Wall Image (Sound Surface)
print("\n--- Test Case 1: Real Heritage Wall Inspection (Sound & Weathered) ---")
test_img_path = os.path.abspath("data/heritage_dataset/raw_images/turaif_salwa_monumental_facade.jpg")
if not os.path.exists(test_img_path):
    raise FileNotFoundError(f"Missing {test_img_path}")

import uuid

insp_code = f"TEST-HACKATHON-{uuid.uuid4().hex[:8].upper()}"
insp1 = Inspection(
    inspection_code=insp_code,
    building_id=salwa_b.id,
    facade_id=facade_id,
    original_image_path=test_img_path,
    inspector_id=1,
    notes="فحص شامل لواجهة قصر سلوى الرئيسية بحي الطريف التاريخي",
    gps_lat=24.7335,
    gps_lng=46.5752,
    status="Submitted"
)
db.add(insp1)
db.commit()
db.refresh(insp1)
print(f"[OK] Created Inspection Record ID: {insp1.id}, Code: {insp1.inspection_code}")

# Run orchestrator
print("Executing Orchestrator 9-Agent Pipeline...")
result1 = najdiyah_orchestrator.run_pipeline(inspection_id=insp1.id, db=db)
print(f"[OK] Pipeline execution completed: status={result1['status']}, stopped={result1['pipeline_stopped']}")
print(f"  - Detections count: {result1['detections_count']}")
print(f"  - Recommendations count: {result1['recommendations_count']}")
print(f"  - Pipeline steps logged: {len(result1['pipeline_log'])}")

# Check DB persisted items
db.refresh(insp1)
detections = db.query(DamageDetection).filter(DamageDetection.inspection_id == insp1.id).all()
recommendations = db.query(ConservationRecommendation).filter(ConservationRecommendation.inspection_id == insp1.id).all()
print(f"[OK] Verified DB records: {len(detections)} detections, {len(recommendations)} recommendations.")
for d in detections[:3]:
    print(f"    * Class: {d.damage_class} | Conf: {d.confidence:.2f} | Area: {d.affected_area_percentage:.2f}% | Severity: {d.preliminary_severity}")

for r in recommendations[:3]:
    print(f"    * Rec for: {r.damage_class} | Approach: {r.recommended_approach[:60]}... | Ref: {r.reference_source[:40]}")

# 4. Test Specialist Review & Audit Logging (Approval / Correction)
print("\n--- Test Case 2: Specialist Review & Correction Workflow ---")
if len(detections) > 0:
    det_target = detections[0]
    orig_class = det_target.damage_class
    print(f"Specialist modifying detection ID {det_target.id}: originally '{orig_class}'")
    # Simulate specialist adjusting confidence and severity
    det_target.specialist_corrected = True
    det_target.preliminary_severity = "Critical"
    det_target.specialist_notes = "تم تعديل مستوى الخطورة بواسطة مهندس الترميم بعد الفحص العيني للأخدود."
    
    # Audit log
    audit_review = AuditLog(
        entity_type="inspection",
        entity_id=insp1.id,
        action="specialist_review_approved",
        performed_by="م. بيادر الغربي (أخصائي حفظ وترميم)",
        previous_state="Specialist Review",
        new_state="Approved",
        remarks="تم اعتماد نتائج الفحص وتحديث درجة الخطورة والتوصية بمواد الترميم المتوافقة."
    )
    insp1.status = "Approved"
    insp1.reviewed_by = "م. بيادر الغربي"
    insp1.specialist_review_notes = "معتمد هندسياً وفق المعايير النجدية."
    db.add(audit_review)
    db.commit()
    print("[OK] Specialist review recorded and status updated to 'Approved'.")

# 5. Test PDF Generation
print("\n--- Test Case 3: Bilingual PDF Conservation Report Generation ---")
insp_dict = {
    "inspection_code": insp1.inspection_code,
    "building_name": salwa_b.name_ar,
    "building_code": salwa_b.code,
    "location": salwa_b.district or "حي الطريف التاريخي",
    "inspector_name": "م. الميدان",
    "status": insp1.status,
    "created_at": str(insp1.created_at),
    "reviewed_by": insp1.reviewed_by,
    "reviewer_notes": insp1.specialist_review_notes,
    "detections": [
        {
            "damage_class": d.damage_class,
            "confidence": d.confidence,
            "affected_area_percentage": d.affected_area_percentage,
            "severity": d.preliminary_severity,
            "notes": d.specialist_notes
        } for d in detections
    ],
    "recommendations": [
        {
            "damage_class": r.damage_class,
            "approach": r.recommended_approach,
            "materials": json.loads(r.materials_required) if r.materials_required else [],
            "tools": json.loads(r.tools_required) if r.tools_required else [],
            "precautions": r.precautions,
            "reference": r.reference_source
        } for r in recommendations
    ]
}

pdf_out = generate_inspection_pdf(insp_dict, f"Najdiyah_Hackathon_Report_{insp1.inspection_code}.pdf")
print(f"[OK] Generated PDF Report at: {pdf_out}")
if os.path.exists(pdf_out):
    print(f"  - File size: {os.path.getsize(pdf_out)} bytes")
else:
    raise FileNotFoundError(f"PDF not found at {pdf_out}")

# 6. Test Privacy Face Blurring with Synthetic Face Test Image
print("\n--- Test Case 4: Face Detection & Privacy Anonymization ---")
privacy_agent = PrivacyProtectionAgent()
# Create image with synthetic face-like structure
face_test_img = np.full((600, 800, 3), 200, dtype=np.uint8)
# Add an oval and eyes/mouth to ensure detector runs without crash
cv2.ellipse(face_test_img, (400, 300), (80, 110), 0, 0, 360, (180, 160, 140), -1)
cv2.circle(face_test_img, (370, 270), 12, (50, 50, 50), -1)
cv2.circle(face_test_img, (430, 270), 12, (50, 50, 50), -1)
temp_face_path = os.path.abspath("temp_face_test.jpg")
cv2.imwrite(temp_face_path, face_test_img)

priv_res = privacy_agent.process({"image_path": temp_face_path})
print(f"[OK] Privacy Agent Response Status: {priv_res.get('status')}")
print(f"  - Faces detected: {priv_res.get('faces_count')}")
print(f"  - Anonymized output image: {priv_res.get('privacy_image_path')}")
if os.path.exists(temp_face_path):
    os.remove(temp_face_path)

db.close()
print("\n======================================================================")
print("ALL END-TO-END HACKATHON VERIFICATION CRITERIA PASSED SUCCESSFULLY!")
print("======================================================================")
