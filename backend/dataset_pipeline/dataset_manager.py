"""
NAJDIYAH Heritage Preservation Platform | منصة نَجْدِيّة
Dataset Manager & Annotation Tooling Pipeline
"""

import os
import json
from typing import List, Dict, Any, Optional
from datetime import datetime
from .dataset_schema import HeritageImageMetadata, SegmentationPolygon, DatasetManifest, HERITAGE_DAMAGE_CLASSES

BASE_DATASET_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "data", "heritage_dataset"))

def initialize_dataset_directories(base_dir: str = BASE_DATASET_DIR) -> Dict[str, str]:
    """
    Initializes a structured directory hierarchy for raw heritage images,
    annotations, and building-stratified splits.
    """
    dirs = {
        "base": base_dir,
        "raw_images": os.path.join(base_dir, "raw_images"),
        "annotations_cvat": os.path.join(base_dir, "annotations", "cvat_xml"),
        "annotations_coco": os.path.join(base_dir, "annotations", "coco_json"),
        "annotations_yolo": os.path.join(base_dir, "annotations", "yolo_seg"),
        "train_images": os.path.join(base_dir, "splits", "train", "images"),
        "train_labels": os.path.join(base_dir, "splits", "train", "labels"),
        "val_images": os.path.join(base_dir, "splits", "val", "images"),
        "val_labels": os.path.join(base_dir, "splits", "val", "labels"),
        "test_images": os.path.join(base_dir, "splits", "test", "images"),
        "test_labels": os.path.join(base_dir, "splits", "test", "labels")
    }
    for p in dirs.values():
        os.makedirs(p, exist_ok=True)
    return dirs

def split_by_building_entity(
    images: List[HeritageImageMetadata],
    train_ratio: float = 0.70,
    val_ratio: float = 0.15,
    test_ratio: float = 0.15,
    seed: int = 42
) -> List[HeritageImageMetadata]:
    """
    Strict Entity-Level Holdout Splitter:
    Groups images by `building_name` so that no building's images or textures
    leak between Train, Validation, and Test partitions.
    """
    import random
    rng = random.Random(seed)

    # Group images by unique building/facade entity
    building_groups: Dict[str, List[HeritageImageMetadata]] = {}
    for img in images:
        b_name = img.building_name.strip() or "General_Najdi_Unknown"
        building_groups.setdefault(b_name, []).append(img)

    unique_buildings = sorted(list(building_groups.keys()))
    rng.shuffle(unique_buildings)

    total_images_target = len(images)
    train_target = int(total_images_target * train_ratio)
    val_target = int(total_images_target * val_ratio)

    current_train = 0
    current_val = 0

    for b in unique_buildings:
        b_imgs = building_groups[b]
        b_count = len(b_imgs)

        if current_train + b_count <= train_target or current_train == 0:
            assigned_split = "train"
            current_train += b_count
        elif current_val + b_count <= val_target or current_val == 0:
            assigned_split = "val"
            current_val += b_count
        else:
            assigned_split = "test"

        for img in b_imgs:
            img.split_assignment = assigned_split

    return images

def export_to_yolo_seg_format(image_meta: HeritageImageMetadata, output_label_path: str) -> None:
    """
    Exports normalized segmentation polygon masks to YOLOv8-Seg format:
    <class_id> x1 y1 x2 y2 ... xn yn
    One text file per image.
    """
    lines = []
    for poly in image_meta.polygons:
        coords_str = " ".join([f"{pt[0]:.6f} {pt[1]:.6f}" for pt in poly.points_normalized])
        lines.append(f"{poly.class_id} {coords_str}")

    os.makedirs(os.path.dirname(output_label_path), exist_ok=True)
    with open(output_label_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))

def generate_manifest_summary(images: List[HeritageImageMetadata]) -> DatasetManifest:
    """
    Produces complete statistical breakdown of images, classes, instances,
    and At-Turaif vs general Najdi attribution.
    """
    manifest = DatasetManifest(
        created_at=datetime.now().isoformat(),
        total_images=len(images),
        images=images
    )

    class_counts: Dict[str, int] = {}
    building_counts: Dict[str, int] = {}
    total_instances = 0
    at_turaif_count = 0

    for img in images:
        if img.is_at_turaif_ground_truth:
            at_turaif_count += 1
        b_name = img.building_name.strip()
        building_counts[b_name] = building_counts.get(b_name, 0) + 1

        for poly in img.polygons:
            total_instances += 1
            class_counts[poly.class_name] = class_counts.get(poly.class_name, 0) + 1

    manifest.total_instances = total_instances
    manifest.class_instance_counts = class_counts
    manifest.building_entity_counts = building_counts
    manifest.at_turaif_images_count = at_turaif_count
    manifest.general_heritage_images_count = len(images) - at_turaif_count
    return manifest

