"""
Test Suite: Phase 2 Dataset Verification & Anti-Leakage Audit
Validates dataset curation, provenance, polygon segmentation, and zero-leakage splits.
"""

import os
import json
import pytest

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "data", "heritage_dataset"))

def test_manifest_existence_and_schema():
    manifest_path = os.path.join(BASE_DIR, "metadata_manifest.json")
    assert os.path.exists(manifest_path), "metadata_manifest.json not found"

    with open(manifest_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    assert data["total_images"] == 28
    assert data["at_turaif_images_count"] == 13
    assert data["general_heritage_images_count"] == 15
    assert data["total_instances"] == 53
    assert len(data["images"]) == 28

    # Verify decoupled status fields exist on every image
    for img in data["images"]:
        assert "image_status" in img
        assert "provenance_status" in img
        assert "license_status" in img
        assert "annotation_status" in img
        assert "expert_review_status" in img
        assert img["expert_review_status"] in ["pending_human_expert", "approved", "rejected", "needs_review", "conditional"]

def test_zero_data_leakage_by_building():
    manifest_path = os.path.join(BASE_DIR, "metadata_manifest.json")
    with open(manifest_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    split_buildings = {"train": set(), "val": set(), "test": set(), "archive_documentation_only": set()}
    for img in data["images"]:
        split = img.get("split_assignment")
        assert split in split_buildings, f"Invalid split: {split}"
        b_name = img["building_name"].strip()
        split_buildings[split].add(b_name)

    # Strictly assert ZERO building overlap
    train_val_overlap = split_buildings["train"].intersection(split_buildings["val"])
    train_test_overlap = split_buildings["train"].intersection(split_buildings["test"])
    val_test_overlap = split_buildings["val"].intersection(split_buildings["test"])

    assert len(train_val_overlap) == 0, f"Leakage detected between Train and Val: {train_val_overlap}"
    assert len(train_test_overlap) == 0, f"Leakage detected between Train and Test: {train_test_overlap}"
    assert len(val_test_overlap) == 0, f"Leakage detected between Val and Test: {val_test_overlap}"

def test_class_representation():
    manifest_path = os.path.join(BASE_DIR, "metadata_manifest.json")
    with open(manifest_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    counts = data["class_instance_counts"]
    expected_classes = [
        "sound_surface",
        "crack",
        "surface_coating_deterioration",
        "erosion_and_material_loss",
        "moisture_indicator"
    ]
    for c in expected_classes:
        assert c in counts, f"Missing class: {c}"
        assert counts[c] > 0, f"Class {c} has zero instances"

def test_raw_images_integrity():
    raw_dir = os.path.join(BASE_DIR, "raw_images")
    assert os.path.exists(raw_dir)

    manifest_path = os.path.join(BASE_DIR, "metadata_manifest.json")
    with open(manifest_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    for img in data["images"]:
        p = os.path.join(raw_dir, img["filename"])
        assert os.path.exists(p), f"Raw image missing: {p}"
        assert os.path.getsize(p) > 1000, f"Corrupted or empty raw image: {p}"
        assert img["resolution_width"] > 0
        assert img["resolution_height"] > 0

def test_yolo_seg_label_formats():
    manifest_path = os.path.join(BASE_DIR, "metadata_manifest.json")
    with open(manifest_path, "r", encoding="utf-8") as f:
        data = json.load(f)

    for img in data["images"]:
        split = img["split_assignment"]
        if split not in ["train", "val", "test"]:
            continue
        label_file = os.path.join(BASE_DIR, "splits", split, "labels", f"{os.path.splitext(img['filename'])[0]}.txt")
        assert os.path.exists(label_file), f"Label file missing: {label_file}"

        with open(label_file, "r", encoding="utf-8") as lf:
            lines = [line.strip() for line in lf if line.strip()]

        assert len(lines) == len(img["polygons"])
        for line in lines:
            parts = line.split()
            class_id = int(parts[0])
            assert 0 <= class_id <= 4
            coords = [float(x) for x in parts[1:]]
            assert len(coords) >= 6, "Polygon requires at least 3 points (6 floats)"
            assert len(coords) % 2 == 0, "Polygon coordinates must be pairs (x, y)"
            for c in coords:
                assert 0.0 <= c <= 1.0, f"Normalized coordinate out of bounds: {c}"

def test_coco_json_structure():
    coco_path = os.path.join(BASE_DIR, "annotations", "coco_json", "heritage_dataset_coco.json")
    assert os.path.exists(coco_path)

    with open(coco_path, "r", encoding="utf-8") as f:
        coco = json.load(f)

    assert len(coco["images"]) == 28
    assert len(coco["annotations"]) == 53
    assert len(coco["categories"]) == 5

def test_physical_split_directories_counts():
    splits_dir = os.path.join(BASE_DIR, "splits")
    expected_counts = {
        "train": 19,
        "val": 2,
        "test": 6,
        "archive_documentation_only": 1
    }
    for split, count in expected_counts.items():
        img_dir = os.path.join(splits_dir, split, "images")
        lbl_dir = os.path.join(splits_dir, split, "labels")
        assert os.path.exists(img_dir), f"Missing split images dir: {img_dir}"
        assert os.path.exists(lbl_dir), f"Missing split labels dir: {lbl_dir}"
        assert len(os.listdir(img_dir)) == count, f"Split {split} has {len(os.listdir(img_dir))} images, expected {count}"
        assert len(os.listdir(lbl_dir)) == count, f"Split {split} has {len(os.listdir(lbl_dir))} labels, expected {count}"


