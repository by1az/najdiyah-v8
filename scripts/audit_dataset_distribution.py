import os
import sys
import csv
import json
from pathlib import Path
from collections import Counter, defaultdict
from PIL import Image

def main():
    base_dir = Path(r"C:\Users\sdfra\Desktop\byader\najdiyah-8")
    unified_dir = base_dir / "data" / "najdiyah_expanded_unified_v3"
    synth_dir = base_dir / "data" / "expanded_dataset_v3"
    
    classes = {
        0: "triangular_window",
        1: "najdi_wooden_door",
        2: "stone_foundation",
        3: "crenel_battlement",
        4: "gypsum_decor",
        5: "structural_crack"
    }
    
    records = []
    corrupt_images = []
    out_of_bounds_boxes = []
    corrupt_masks = []
    
    split_stats = defaultdict(lambda: {
        'total_images': 0,
        'real_images': 0,
        'synth_images': 0,
        'sound_images': 0,
        'damaged_images': 0,
        'boxes_per_class': Counter(),
        'images_with_class': Counter()
    })
    
    for split in ["train", "val", "test"]:
        img_dir = unified_dir / "images" / split
        lbl_dir = unified_dir / "labels" / split
        
        for img_file in sorted(img_dir.glob("*.*")):
            if not img_file.suffix.lower() in [".jpg", ".jpeg", ".png"]:
                continue
            is_synth = img_file.name.startswith("SYN_NAJDI_")
            is_real = not is_synth
            
            try:
                with Image.open(img_file) as im:
                    w, h = im.size
            except Exception as e:
                corrupt_images.append((str(img_file), str(e)))
                w, h = 0, 0
                
            lbl_file = lbl_dir / f"{img_file.stem}.txt"
            boxes = []
            if lbl_file.exists():
                with open(lbl_file, "r", encoding="utf-8") as f:
                    for line_idx, line in enumerate(f):
                        parts = line.strip().split()
                        if len(parts) >= 5:
                            cid = int(parts[0])
                            xc, yc, bw, bh = map(float, parts[1:5])
                            if xc < 0 or xc > 1 or yc < 0 or yc > 1 or bw <= 0 or bw > 1 or bh <= 0 or bh > 1:
                                out_of_bounds_boxes.append((str(lbl_file), line_idx, [xc, yc, bw, bh]))
                            boxes.append((cid, xc, yc, bw, bh))
                            
            cids_in_img = set(b[0] for b in boxes)
            has_damage = (5 in cids_in_img) # Class 5 is structural crack
            is_sound = (len(boxes) == 0 or not has_damage) # Sound with respect to damage
            is_empty = (len(boxes) == 0)
            
            st = split_stats[split]
            st['total_images'] += 1
            if is_real:
                st['real_images'] += 1
            else:
                st['synth_images'] += 1
                
            if is_empty:
                st['sound_images'] += 1
            else:
                st['damaged_images'] += 1
                
            for b in boxes:
                st['boxes_per_class'][b[0]] += 1
            for cid in cids_in_img:
                st['images_with_class'][cid] += 1
                
    # Also verify synthetic masks in masks/all
    mask_dir = synth_dir / "masks" / "all"
    if mask_dir.exists():
        for mf in mask_dir.glob("*.png"):
            try:
                with Image.open(mf) as mim:
                    mw, mh = mim.size
            except Exception as me:
                corrupt_masks.append((str(mf), str(me)))
                
    print("=== DATASET DISTRIBUTION AUDIT RESULTS ===")
    print(f"Total Corrupt Images: {len(corrupt_images)}")
    print(f"Total Corrupt Masks: {len(corrupt_masks)}")
    print(f"Total Out-of-Bounds Boxes: {len(out_of_bounds_boxes)}")
    
    csv_rows = []
    for split in ["train", "val", "test"]:
        st = split_stats[split]
        row = {
            "Split": split,
            "Total_Images": st['total_images'],
            "Real_Images": st['real_images'],
            "Synthetic_Images": st['synth_images'],
            "Zero_Box_Sound_Images": st['sound_images'],
            "Non_Zero_Box_Images": st['damaged_images'],
            "Total_Bounding_Boxes": sum(st['boxes_per_class'].values()),
            "Boxes_Class_0_Window": st['boxes_per_class'][0],
            "Boxes_Class_1_Door": st['boxes_per_class'][1],
            "Boxes_Class_2_Foundation": st['boxes_per_class'][2],
            "Boxes_Class_3_Crenel": st['boxes_per_class'][3],
            "Boxes_Class_4_Gypsum": st['boxes_per_class'][4],
            "Boxes_Class_5_Crack": st['boxes_per_class'][5],
            "Images_Containing_Crack": st['images_with_class'][5]
        }
        csv_rows.append(row)
        print(f"Split {split}: Total={st['total_images']}, Real={st['real_images']}, Synth={st['synth_images']}, Cracks={st['boxes_per_class'][5]}")
        
    out_csv = base_dir / "NAJDIYAH_8_DATASET_SPLIT_AUDIT.csv"
    with open(out_csv, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=csv_rows[0].keys())
        writer.writeheader()
        writer.writerows(csv_rows)
    print("Saved audit CSV to:", out_csv)

if __name__ == "__main__":
    main()
