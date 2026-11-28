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
    v2_yolo = base_dir / "data" / "najdiyah_turaif_v2" / "03_task_datasets" / "task3_yolo_element_detection"
    synth_dir = najdiyah_dir / "data" / "expanded_dataset_v3"
    
    unified_dir = najdiyah_dir / "data" / "najdiyah_expanded_unified_v3"
    
    for split in ["train", "val", "test"]:
        (unified_dir / "images" / split).mkdir(parents=True, exist_ok=True)
        (unified_dir / "labels" / split).mkdir(parents=True, exist_ok=True)
        
    print("=" * 70)
    print("ASSEMBLING UNIFIED NAJDIYAH 8 EXPANDED DATASET (V3)")
    print("=" * 70)
    
    hashes = {}
    leakage_detected = []
    
    # 1. Copy CANONICAL REAL BLIND TEST (16 images) - STRICTLY UNTOUCHED
    real_test_imgs = list((v2_yolo / "images" / "test").glob("*.*"))
    print(f"1. Populating Real Blind Test Set: {len(real_test_imgs)} images...")
    for f in real_test_imgs:
        dest_img = unified_dir / "images" / "test" / f.name
        shutil.copy2(f, dest_img)
        lbl = v2_yolo / "labels" / "test" / f"{f.stem}.txt"
        if lbl.exists():
            shutil.copy2(lbl, unified_dir / "labels" / "test" / lbl.name)
        with open(f, "rb") as fp:
            h = hashlib.md5(fp.read()).hexdigest()
        hashes[h] = ("test", f.name)
        
    # 2. Copy REAL TRAIN (100 images)
    real_train_imgs = list((v2_yolo / "images" / "train").glob("*.*"))
    print(f"2. Populating Real Train Set: {len(real_train_imgs)} images...")
    for f in real_train_imgs:
        dest_img = unified_dir / "images" / "train" / f.name
        shutil.copy2(f, dest_img)
        lbl = v2_yolo / "labels" / "train" / f"{f.stem}.txt"
        if lbl.exists():
            shutil.copy2(lbl, unified_dir / "labels" / "train" / lbl.name)
        with open(f, "rb") as fp:
            h = hashlib.md5(fp.read()).hexdigest()
        if h in hashes and hashes[h][0] == "test":
            leakage_detected.append(("train", f.name, hashes[h]))
        hashes[h] = ("train_real", f.name)
        
    # 3. Copy REAL VAL (28 images)
    real_val_imgs = list((v2_yolo / "images" / "val").glob("*.*"))
    print(f"3. Populating Real Val Set: {len(real_val_imgs)} images...")
    for f in real_val_imgs:
        dest_img = unified_dir / "images" / "val" / f.name
        shutil.copy2(f, dest_img)
        lbl = v2_yolo / "labels" / "val" / f"{f.stem}.txt"
        if lbl.exists():
            shutil.copy2(lbl, unified_dir / "labels" / "val" / lbl.name)
        with open(f, "rb") as fp:
            h = hashlib.md5(fp.read()).hexdigest()
        if h in hashes and hashes[h][0] == "test":
            leakage_detected.append(("val", f.name, hashes[h]))
        hashes[h] = ("val_real", f.name)
        
    # 4. Copy SYNTHETIC TRAIN (800 images)
    synth_train_imgs = list((synth_dir / "images" / "train").glob("*.*"))
    print(f"4. Populating Synthetic Train Set: {len(synth_train_imgs)} images...")
    for f in synth_train_imgs:
        dest_img = unified_dir / "images" / "train" / f.name
        shutil.copy2(f, dest_img)
        lbl = synth_dir / "labels" / "train" / f"{f.stem}.txt"
        if lbl.exists():
            shutil.copy2(lbl, unified_dir / "labels" / "train" / lbl.name)
        with open(f, "rb") as fp:
            h = hashlib.md5(fp.read()).hexdigest()
        if h in hashes and hashes[h][0] == "test":
            leakage_detected.append(("synth_train", f.name, hashes[h]))
        hashes[h] = ("train_synth", f.name)
        
    # 5. Copy SYNTHETIC VAL (200 images)
    synth_val_imgs = list((synth_dir / "images" / "val").glob("*.*"))
    print(f"5. Populating Synthetic Val Set: {len(synth_val_imgs)} images...")
    for f in synth_val_imgs:
        dest_img = unified_dir / "images" / "val" / f.name
        shutil.copy2(f, dest_img)
        lbl = synth_dir / "labels" / "val" / f"{f.stem}.txt"
        if lbl.exists():
            shutil.copy2(lbl, unified_dir / "labels" / "val" / lbl.name)
        with open(f, "rb") as fp:
            h = hashlib.md5(fp.read()).hexdigest()
        if h in hashes and hashes[h][0] == "test":
            leakage_detected.append(("synth_val", f.name, hashes[h]))
        hashes[h] = ("val_synth", f.name)
        
    print("\n" + "=" * 70)
    print("DATA LEAKAGE AUDIT VERIFICATION")
    print("=" * 70)
    print(f"Total Unique Images indexed by MD5: {len(hashes)}")
    print(f"Leakage into Test Set detected: {len(leakage_detected)}")
    if leakage_detected:
        for leak in leakage_detected:
            print(f"  CRITICAL LEAK: {leak}")
    else:
        print("  [PASSED] ZERO DATA LEAKAGE: Blind Test is 100% isolated and pure!")
        
    # Class Distribution by Split
    class_names = {
        0: "triangular_window",
        1: "najdi_wooden_door",
        2: "stone_foundation",
        3: "crenel_battlement",
        4: "gypsum_decor",
        5: "structural_crack"
    }
    
    split_stats = {}
    for split in ["train", "val", "test"]:
        imgs = list((unified_dir / "images" / split).glob("*.*"))
        lbls = list((unified_dir / "labels" / split).glob("*.txt"))
        class_counter = Counter()
        total_boxes = 0
        empty_label_files = 0
        
        for lf in lbls:
            with open(lf, "r") as fp:
                lines = [l.strip() for l in fp.readlines() if l.strip()]
            if len(lines) == 0:
                empty_label_files += 1
            for l in lines:
                parts = l.split()
                if len(parts) >= 5:
                    cid = int(parts[0])
                    class_counter[cid] += 1
                    total_boxes += 1
                    
        split_stats[split] = {
            "image_count": len(imgs),
            "label_file_count": len(lbls),
            "empty_negative_images": empty_label_files,
            "total_boxes": total_boxes,
            "classes": dict(class_counter)
        }
        
    print("\n" + "=" * 70)
    print("UNIFIED DATASET SPLIT SUMMARY")
    print("=" * 70)
    for s in ["train", "val", "test"]:
        st = split_stats[s]
        print(f"Split: {s.upper()}")
        print(f"  Images: {st['image_count']} (Empty/Negative Sound Walls: {st['empty_negative_images']})")
        print(f"  Total Boxes: {st['total_boxes']}")
        for cid in range(6):
            cname = class_names[cid]
            cnt = st["classes"].get(cid, 0)
            print(f"    Class {cid} ({cname}): {cnt} boxes")
            
    # Write YOLO dataset.yaml
    yaml_path = unified_dir / "unified_data.yaml"
    yaml_content = f"""# Najdiyah 8 Unified Dataset v3 (Real + Synthetic)
path: {str(unified_dir).replace('\\', '/')}
train: images/train
val: images/val
test: images/test

nc: 6
names:
  0: triangular_window
  1: najdi_wooden_door
  2: stone_foundation
  3: crenel_battlement
  4: gypsum_decor
  5: structural_crack
"""
    with open(yaml_path, "w", encoding="utf-8") as f:
        f.write(yaml_content)
    print(f"\nWritten YAML to: {yaml_path}")
    
    with open(unified_dir / "quality_audit.json", "w", encoding="utf-8") as f:
        json.dump(split_stats, f, indent=2)
    print(f"Written Quality Audit to: {unified_dir / 'quality_audit.json'}")

if __name__ == "__main__":
    main()
