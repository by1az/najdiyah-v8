import os
import io
import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.agents.damage_detection import DamageDetectionAgent
from app.agents.privacy_protection import PrivacyProtectionAgent
from app.agents.image_quality import ImageQualityAgent
from app.agents.heritage_mapping import HeritageMappingAgent
from app.agents.base_agent import safe_imread, safe_imwrite

client = TestClient(app)


def test_windows_arabic_unicode_path_reading_and_writing(tmp_path):
    """
    Test Phase 1 requirement:
    Verify that images can be saved and loaded from Windows paths with Arabic characters.
    """
    arabic_dir = tmp_path / "مجلد_تراثي_جديد" / "صور_الدرعية"
    arabic_dir.mkdir(parents=True, exist_ok=True)
    arabic_file_path = str(arabic_dir / "جدار_طين_تراثي.jpg")

    # Create synthetic test image
    test_img = np.zeros((200, 300, 3), dtype=np.uint8)
    test_img[:] = [120, 160, 200]
    cv2.putText(test_img, "Najdiyah", (20, 100), cv2.FONT_HERSHEY_SIMPLEX, 1, (255, 255, 255), 2)

    # Test safe_imwrite
    write_success = safe_imwrite(arabic_file_path, test_img)
    assert write_success is True, "safe_imwrite failed on Arabic Unicode path"
    assert os.path.exists(arabic_file_path), "File does not exist on disk"

    # Test safe_imread
    loaded_img = safe_imread(arabic_file_path)
    assert loaded_img is not None, "safe_imread returned None on Arabic path"
    assert loaded_img.shape == (200, 300, 3), f"Unexpected shape {loaded_img.shape}"
    assert np.mean(loaded_img) > 100


def test_real_cracks_vs_bedding_joints():
    """
    Test Phase 2 requirement:
    Distinguish between natural horizontal mudbrick bedding joints and genuine cracks.
    """
    agent = DamageDetectionAgent()

    # 1. Simulate a natural horizontal mudbrick mortar joint: straight, horizontal, low tortuosity
    horizontal_pts = np.array([
        [[100, 200]],
        [[200, 201]],
        [[300, 202]],
        [[400, 201]],
        [[500, 200]]
    ], dtype=np.int32)
    is_joint = agent._is_natural_masonry_joint(horizontal_pts, bw=400, bh=4, h_frame=600, w_frame=800)
    assert is_joint is True, "Horizontal bedding joint was incorrectly classified as a crack!"

    # 2. Simulate a structural diagonal/vertical crack with high tortuosity and angle > 15 deg
    crack_pts = np.array([
        [[100, 100]],
        [[140, 180]],
        [[110, 260]],
        [[160, 350]],
        [[210, 480]]
    ], dtype=np.int32)
    is_crack_joint = agent._is_natural_masonry_joint(crack_pts, bw=110, bh=380, h_frame=600, w_frame=800)
    assert is_crack_joint is False, "Structural jagged crack was incorrectly classified as a masonry joint!"


def test_moisture_vs_shadow_discrimination():
    """
    Test Phase 2 requirement:
    Distinguish between cast shadows (high texture variance, cold chroma) and active moisture.
    """
    agent = DamageDetectionAgent()

    # Create full canvas image with earthen background
    full_img = np.full((600, 800, 3), [130, 165, 205], dtype=np.uint8)

    # 1. Shadow patch at (100, 100): darker, but high texture roughness (variance > 180) and cold chroma
    shadow_crop = np.full((100, 100, 3), [80, 75, 70], dtype=np.uint8)
    noise = np.random.normal(0, 22, shadow_crop.shape).astype(np.int16)
    shadow_crop = np.clip(shadow_crop.astype(np.int16) + noise, 0, 255).astype(np.uint8)
    full_img[100:200, 100:200] = shadow_crop

    # 2. Damp moisture patch at (300, 300): softened mud surface (low texture variance), warm earthen chroma
    moist_crop = np.full((100, 100, 3), [60, 95, 130], dtype=np.uint8)
    smooth_noise = np.random.normal(0, 3, moist_crop.shape).astype(np.int16)
    moist_crop = np.clip(moist_crop.astype(np.int16) + smooth_noise, 0, 255).astype(np.uint8)
    full_img[300:400, 300:400] = moist_crop

    # Dummy contour for patch
    cnt = np.array([[[100, 100]], [[200, 100]], [[200, 200]], [[100, 200]]], dtype=np.int32)
    is_shadow_moist, shadow_conf, is_shadow_unc = agent._distinguish_moisture_from_shadow(full_img, cnt, x=100, y=100, bw=100, bh=100)

    cnt2 = np.array([[[300, 300]], [[400, 300]], [[400, 400]], [[300, 400]]], dtype=np.int32)
    is_moist, moist_conf, is_moist_unc = agent._distinguish_moisture_from_shadow(full_img, cnt2, x=300, y=300, bw=100, bh=100)

    assert is_shadow_moist is False, "Cast shadow was incorrectly flagged as active moisture"
    assert is_moist is True, "Damp earthen clay was not recognized as moisture"
    assert moist_conf > shadow_conf, f"Moisture score ({moist_conf}) must be higher than shadow score ({shadow_conf})"


def test_facade_schematic_elevation_zones():
    """
    Test Phase 3 requirement:
    2D Architectural Façade Zoning (Base Foundation, Lower Wall, Mid-Wall, Parapet).
    """
    agent = HeritageMappingAgent()

    # Test coordinate mapping: bbox is [x, y, w, h] with img_height=600
    base_zone = agent.calculate_elevation_zone(bbox=[100, 520, 150, 60], img_height=600)
    assert base_zone["zone_id"] == "base"
    assert "الأساس" in base_zone["zone_name_ar"]

    mid_zone = agent.calculate_elevation_zone(bbox=[100, 250, 150, 60], img_height=600)
    assert mid_zone["zone_id"] == "mid"

    parapet_zone = agent.calculate_elevation_zone(bbox=[100, 20, 150, 50], img_height=600)
    assert parapet_zone["zone_id"] == "upper"

    # Test full facade schematic generation
    detections = [
        {"id": 1, "damage_class": "Cracks", "bbox": [100, 50, 200, 100], "preliminary_severity": "High"},
        {"id": 2, "damage_class": "Visible Moisture Indicator", "bbox": [100, 520, 150, 60], "preliminary_severity": "Critical"}
    ]
    schematic = agent.generate_facade_schematic("DIRIYAH-TEST", "North Façade", detections)
    assert schematic["building_code"] == "DIRIYAH-TEST"
    assert len(schematic["projected_defects"]) == 2
    assert any(d["architectural_zone"]["zone_id"] == "upper" for d in schematic["projected_defects"])
    assert any(d["architectural_zone"]["zone_id"] == "base" for d in schematic["projected_defects"])


def test_no_file_name_keyword_simulation():
    """
    Test Phase 1 requirement:
    Verify that inference depends strictly on pixels, NOT on filename.
    Passing an image named 'sound_pristine_facade.jpg' that actually has damage should detect damage,
    and NOT return 'is_sound_wall: true' based on the name.
    """
    # 1. Image WITH damage, named 'sound_pristine_facade.jpg'
    img_damaged = np.zeros((600, 800, 3), dtype=np.uint8)
    img_damaged[:] = [110, 150, 190]
    noise = np.random.normal(0, 8, img_damaged.shape).astype(np.int16)
    img_damaged = np.clip(img_damaged.astype(np.int16) + noise, 0, 255).astype(np.uint8)

    # Crack and dampness patch
    pts = np.array([[200, 150], [250, 220], [280, 310], [310, 420], [330, 500]], np.int32)
    cv2.polylines(img_damaged, [pts], isClosed=False, color=(20, 30, 40), thickness=4)
    cv2.ellipse(img_damaged, (550, 450), (120, 80), 0, 0, 360, (50, 80, 110), -1)

    _, enc_damaged = cv2.imencode(".jpg", img_damaged)

    response_damaged = client.post(
        "/api/inspections/analyze-direct",
        files={"file": ("sound_pristine_facade.jpg", io.BytesIO(enc_damaged.tobytes()), "image/jpeg")}
    )
    assert response_damaged.status_code == 200
    data_damaged = response_damaged.json()
    assert data_damaged["status"] == "Success"
    # Even though file was named 'sound_pristine_facade.jpg', the pixel damage was detected!
    assert data_damaged["is_sound_wall"] is False, "Failed: System fell for the 'sound' filename!"
    assert data_damaged["detections_count"] >= 1

    # 2. Sound wall WITHOUT damage, named 'severe_catastrophic_cracking.jpg'
    img_sound = np.zeros((600, 800, 3), dtype=np.uint8)
    img_sound[:] = [120, 160, 200]
    sound_noise = np.random.normal(0, 8, img_sound.shape).astype(np.int16)
    img_sound = np.clip(img_sound.astype(np.int16) + sound_noise, 0, 255).astype(np.uint8)

    _, enc_sound = cv2.imencode(".jpg", img_sound)

    response_sound = client.post(
        "/api/inspections/analyze-direct",
        files={"file": ("severe_catastrophic_cracking.jpg", io.BytesIO(enc_sound.tobytes()), "image/jpeg")}
    )
    assert response_sound.status_code == 200
    data_sound = response_sound.json()
    assert data_sound["status"] == "Success"
    # Even though file was named 'severe_catastrophic_cracking.jpg', the pristine pixels were recognized as sound!
    assert data_sound["is_sound_wall"] is True, "Failed: System fell for the 'cracking' filename on sound wall!"
    assert data_sound["detections_count"] == 0


def test_low_quality_blurry_rejection(tmp_path):
    """
    Test Quality requirement:
    Severely degraded or blurred images must fail inspection or be flagged as unsuitable for inference.
    """
    blurred_img = np.full((600, 800, 3), 128, dtype=np.uint8)
    blurred_path = str(tmp_path / "blurred_sample.jpg")
    safe_imwrite(blurred_path, blurred_img)

    agent = ImageQualityAgent()
    res = agent.analyze_quality(blurred_path)
    assert res["suitable_for_inference"] is False or res["quality_score"] < 50.0, "Blurry image was not rejected"
    assert any("blur" in p.lower() or "contrast" in p.lower() for p in res["detected_problems"])
