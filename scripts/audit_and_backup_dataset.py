import os
import sys
import shutil
import hashlib
import json
from pathlib import Path
from collections import Counter
from PIL import Image

def main():
    base_dir = Path(r"C:\Users\sdfra\Desktop\byader")
    najdiyah_dir = base_dir / "najdiyah-8"
    v2_dir = base_dir / "data" / "najdiyah_turaif_v2"
    task3_dir = v2_dir / "03_task_datasets" / "task3_yolo_element_detection"

    # 1. Backup existing task3 dataset and heritage_dataset
    backup_root = najdiyah_dir / "data" / "backups" / "dataset_pre_expansion_backup"
    backup_root.mkdir(parents=True, exist_ok=True)

    print("=== 1. CREATING BACKUP ===")
    task3_backup = backup_root / "task3_yolo_element_detection"
    if task3_dir.exists():
        shutil.copytree(task3_dir, task3_backup, dirs_exist_ok=True)
        print(f"Backed up task3 to {task3_backup}")

    heritage_ds = najdiyah_dir / "data" / "heritage_dataset"
    heritage_backup = backup_root / "heritage_dataset"
    if heritage_ds.exists():
        shutil.copytree(heritage_ds, heritage_backup, dirs_exist_ok=True)
        print(f"Backed up heritage_dataset to {heritage_backup}")

    # 2. Audit all images across dataset directories
    print("\n=== 2. AUDITING EXISTING IMAGES & ANNOTATIONS ===")
    all_images = {}
    hashes = {}
    duplicates = []

    for split in ["train", "val", "test"]:
        img_dir = task3_dir / "images" / split
        lbl_dir = task3_dir / "labels" / split
        if not img_dir.exists():
            continue
        for f in img_dir.glob("*.*"):
            if f.suffix.lower() in [".jpg", ".jpeg", ".png"]:
                with open(f, "rb") as fp:
                    h = hashlib.md5(fp.read()).hexdigest()
                if h in hashes:
                    duplicates.append((f.name, hashes[h]))
                else:
                    hashes[h] = (split, f.name)
                
                try:
                    with Image.open(f) as im:
                        w, h_px = im.size
                except Exception:
                    w, h_px = 0, 0
                    
                lbl_file = lbl_dir / f"{f.stem}.txt"
                boxes = []
                if lbl_file.exists():
                    with open(lbl_file, "r") as lfp:
                        for line in lfp:
                            parts = line.strip().split()
                            if len(parts) >= 5:
                                cls_id = int(parts[0])
                                xc, yc, bw, bh = map(float, parts[1:5])
                                boxes.append({"class_id": cls_id, "bbox": [xc, yc, bw, bh]})
                all_images[f.stem] = {
                    "split": split,
                    "filename": f.name,
                    "width": w,
                    "height": h_px,
                    "box_count": len(boxes),
                    "boxes": boxes
                }

    print(f"Total images audited in Task 3: {len(all_images)}")
    print(f"  Train: {sum(1 for v in all_images.values() if v['split'] == 'train')}")
    print(f"  Val:   {sum(1 for v in all_images.values() if v['split'] == 'val')}")
    print(f"  Test:  {sum(1 for v in all_images.values() if v['split'] == 'test')}")
    print(f"Exact MD5 duplicates found in Task 3: {len(duplicates)}")
    for d in duplicates:
        print(f"  Duplicate: {d[0]} identical to {d[1]}")

    # Class box distribution
    class_names = {
        0: "triangular_window",
        1: "najdi_wooden_door",
        2: "stone_foundation",
        3: "crenel_battlement",
        4: "gypsum_decor",
        5: "structural_crack"
    }

    box_counts_per_split = {s: Counter() for s in ["train", "val", "test"]}
    for info in all_images.values():
        s = info["split"]
        for b in info["boxes"]:
            box_counts_per_split[s][b["class_id"]] += 1

    print("\n=== BOX COUNTS BY CLASS ===")
    for s in ["train", "val", "test"]:
        print(f"-- Split: {s} --")
        for cid in range(6):
            print(f"   Class {cid} ({class_names[cid]}): {box_counts_per_split[s][cid]} boxes")

    # Check bounding box validity: bounds [0, 1], non-zero area
    invalid_boxes = 0
    for name, info in all_images.items():
        for b in info["boxes"]:
            xc, yc, bw, bh = b["bbox"]
            if xc < 0 or xc > 1 or yc < 0 or yc > 1 or bw <= 0 or bw > 1 or bh <= 0 or bh > 1:
                invalid_boxes += 1
                print(f"Warning: Invalid box in {name}: {b['bbox']}")
    print(f"Total invalid / out-of-bounds bounding boxes: {invalid_boxes}")

    # Also check core corpus and heritage dataset for images
    corpus_dir = v2_dir / "01_core_corpus"
    corpus_imgs = {}
    if corpus_dir.exists():
        for f in corpus_dir.rglob("*.*"):
            if f.suffix.lower() in [".jpg", ".jpeg", ".png"]:
                with open(f, "rb") as fp:
                    h = hashlib.md5(fp.read()).hexdigest()
                corpus_imgs[f.name] = (h, str(f))
    print(f"\nCore Corpus images available: {len(corpus_imgs)}")

    # Check if any blind test image exists in training or corpus
    test_hashes = {h: fname for h, (s, fname) in hashes.items() if s == "test"}
    train_hashes = {h: fname for h, (s, fname) in hashes.items() if s == "train"}
    val_hashes = {h: fname for h, (s, fname) in hashes.items() if s == "val"}
    
    test_leak_train = set(test_hashes.keys()) & set(train_hashes.keys())
    test_leak_val = set(test_hashes.keys()) & set(val_hashes.keys())
    print(f"Blind Test exact hash overlaps with Train: {len(test_leak_train)}")
    print(f"Blind Test exact hash overlaps with Val: {len(test_leak_val)}")

    # Save audit summary
    audit_data = {
        "total_task3_images": len(all_images),
        "train_images": sum(1 for v in all_images.values() if v['split'] == 'train'),
        "val_images": sum(1 for v in all_images.values() if v['split'] == 'val'),
        "test_images": sum(1 for v in all_images.values() if v['split'] == 'test'),
        "class_names": class_names,
        "box_counts_per_split": {s: dict(box_counts_per_split[s]) for s in ["train", "val", "test"]},
        "duplicates": duplicates,
        "invalid_boxes": invalid_boxes
    }
    with open(backup_root / "audit_summary.json", "w", encoding="utf-8") as f:
        json.dump(audit_data, f, indent=2)
    print("Saved audit summary to", backup_root / "audit_summary.json")

if __name__ == "__main__":
    main()
