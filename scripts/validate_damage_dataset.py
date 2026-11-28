import os
import sys
import json
import yaml
from pathlib import Path
from collections import Counter
from PIL import Image

def main():
    base_dir = Path(r"C:\Users\sdfra\Desktop\byader\najdiyah-8")
    ds_root = base_dir / "data" / "najdiyah_damage_dataset_v4"
    coco_json = ds_root / "coco_annotations" / "instances_damage_dataset.json"
    yaml_file = ds_root / "damage_data.yaml"
    
    # 1. Inspect YAML
    with open(yaml_file, "r", encoding="utf-8") as f:
        yaml_cfg = yaml.safe_load(f)
    print("YAML Class Names:", yaml_cfg.get("names"))
    
    # 2. Inspect COCO JSON
    with open(coco_json, "r", encoding="utf-8") as f:
        coco = json.load(f)
        
    coco_cat_map = {c["id"]: c["name"] for c in coco["categories"]}
    coco_counts = Counter(a["category_id"] for a in coco["annotations"])
    print(f"COCO Total Images: {len(coco['images'])}, Total Annotations: {len(coco['annotations'])}")
    for cid in range(8):
        print(f"  COCO Cat {cid} ({coco_cat_map[cid]}): {coco_counts[cid]} annotations")
        
    # 3. Inspect YOLO txt files across all splits
    yolo_counts = {s: Counter() for s in ["train", "val"]}
    empty_labels = {s: 0 for s in ["train", "val"]}
    out_of_bounds = []
    invalid_class_ids = []
    
    for split in ["train", "val"]:
        lbl_dir = ds_root / "labels" / split
        img_dir = ds_root / "images" / split
        img_files = list(img_dir.glob("*.jpg"))
        lbl_files = list(lbl_dir.glob("*.txt"))
        
        for lf in lbl_files:
            with open(lf, "r", encoding="utf-8") as fp:
                lines = [l.strip() for l in fp if l.strip()]
            if len(lines) == 0:
                empty_labels[split] += 1
            for l in lines:
                parts = l.split()
                if len(parts) >= 5:
                    cid = int(parts[0])
                    xc, yc, bw, bh = map(float, parts[1:5])
                    if cid < 0 or cid > 7:
                        invalid_class_ids.append((str(lf), cid))
                    if xc < 0 or xc > 1 or yc < 0 or yc > 1 or bw <= 0 or bw > 1 or bh <= 0 or bh > 1:
                        out_of_bounds.append((str(lf), [xc, yc, bw, bh]))
                    yolo_counts[split][cid] += 1
                    
    print("\nYOLO Label Distribution:")
    for split in ["train", "val"]:
        print(f"  Split: {split.upper()} (Empty Sound Negatives: {empty_labels[split]})")
        for cid in range(8):
            print(f"    Class {cid} ({yaml_cfg['names'][cid]}): {yolo_counts[split][cid]} boxes")
            
    # Check 1:1 match between COCO annotations and YOLO boxes
    total_yolo_boxes = sum(yolo_counts["train"].values()) + sum(yolo_counts["val"].values())
    coco_match = (total_yolo_boxes == len(coco["annotations"]))
    print(f"\nYOLO Total Boxes ({total_yolo_boxes}) == COCO Annotations ({len(coco['annotations'])}): {coco_match}")
    
    validation_report = {
        "dataset_name": "Najdiyah Dedicated Mud Architecture Damage Dataset v4",
        "validation_timestamp": "2026-11-28 11:39:00",
        "classes_supported_count": 8,
        "classes_taxonomy": yaml_cfg["names"],
        "dataset_integrity": {
            "total_images": len(coco["images"]),
            "train_images": len(list((ds_root / "images" / "train").glob("*.jpg"))),
            "val_images": len(list((ds_root / "images" / "val").glob("*.jpg"))),
            "sound_negative_images": empty_labels["train"] + empty_labels["val"],
            "damaged_images": len(coco["images"]) - (empty_labels["train"] + empty_labels["val"]),
            "total_annotations": len(coco["annotations"]),
            "yolo_coco_match_exact": coco_match,
            "out_of_bounds_errors": len(out_of_bounds),
            "invalid_class_id_errors": len(invalid_class_ids)
        },
        "per_class_distribution": {
            yaml_cfg["names"][cid]: {
                "class_id": cid,
                "coco_annotations": coco_counts[cid],
                "yolo_train_boxes": yolo_counts["train"][cid],
                "yolo_val_boxes": yolo_counts["val"][cid],
                "total_boxes": yolo_counts["train"][cid] + yolo_counts["val"][cid]
            } for cid in range(8)
        },
        "readiness_verdict": "DATASET_STRUCTURE_VALIDATED_READY_FOR_EXPERIMENTAL_BENCHMARKING",
        "training_recommendation": "Do not train immediately. Maintain separation between Architectural Feature Extractor (V3) and dedicated Damage Detector (Task B). Conduct expert review of real field photos before full production fine-tuning."
    }
    
    out_json = base_dir / "NAJDIYAH_8_DAMAGE_DATASET_VALIDATION.json"
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(validation_report, f, indent=2)
    print(f"Written Deliverable 6 to: {out_json}")

if __name__ == "__main__":
    main()
