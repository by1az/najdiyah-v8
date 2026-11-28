import os
import sys
import csv
import re
from pathlib import Path
from collections import defaultdict, Counter
from PIL import Image

def infer_scene_group(filename):
    """Infer building/scene group from filename patterns."""
    fn = filename.lower()
    if "salwa" in fn:
        return "Qasr_Salwa"
    elif "saad" in fn:
        return "Qasr_Saad"
    elif "defensive_tower" in fn:
        return "Defensive_Tower"
    elif "interior_court" in fn:
        return "Interior_Courtyard"
    elif "gateway" in fn:
        return "Monumental_Gateway"
    elif "mosque" in fn:
        return "Mosque_Quarter"
    elif "perimeter" in fn:
        return "Perimeter_Wall"
    elif "ruins" in fn:
        return "Palace_Ruins"
    elif "residential_lane" in fn or "lane" in fn:
        return "Residential_Lane"
    elif "subalah" in fn:
        return "Subalah_Monument"
    elif "wadi" in fn:
        return "Wadi_Facade"
    elif "masmak" in fn:
        return "Masmak_External_Reference"
    elif fn.startswith("yolo_turaif_"):
        # Group by numeric blocks (shooting sessions)
        num_part = re.findall(r'\d+', fn)
        if num_part:
            val = int(num_part[0])
            # Session grouping
            session_id = val // 15
            return f"Turaif_Survey_Session_{session_id:02d}"
        return "Turaif_Survey_Unclassified"
    else:
        return "General_Turaif_Corpus"

def main():
    base_dir = Path(r"C:\Users\sdfra\Desktop\byader")
    najdiyah_dir = base_dir / "najdiyah-8"
    v2_dir = base_dir / "data" / "najdiyah_turaif_v2"
    task3_dir = v2_dir / "03_task_datasets" / "task3_yolo_element_detection"
    heritage_dir = najdiyah_dir / "data" / "heritage_dataset"
    
    # 1. Collect all real images
    real_images = {}
    
    # Task 3 images
    for split in ["train", "val", "test"]:
        s_dir = task3_dir / "images" / split
        l_dir = task3_dir / "labels" / split
        if s_dir.exists():
            for f in s_dir.glob("*.*"):
                if f.suffix.lower() in [".jpg", ".jpeg", ".png"]:
                    lbl_p = l_dir / f"{f.stem}.txt"
                    boxes = []
                    if lbl_p.exists():
                        with open(lbl_p, "r", encoding="utf-8") as lfp:
                            for line in lfp:
                                p = line.strip().split()
                                if len(p) >= 5:
                                    boxes.append(int(p[0]))
                    real_images[f.name] = {
                        "filename": f.name,
                        "path": str(f),
                        "source": f"task3_element_detection/{split}",
                        "current_split": split,
                        "boxes": boxes
                    }
                    
    # Heritage dataset images
    if heritage_dir.exists():
        for f in heritage_dir.rglob("*.*"):
            if f.suffix.lower() in [".jpg", ".jpeg", ".png"] and "audit" not in str(f).lower():
                if f.name not in real_images:
                    real_images[f.name] = {
                        "filename": f.name,
                        "path": str(f),
                        "source": "data/heritage_dataset",
                        "current_split": "heritage_pool",
                        "boxes": []
                    }
                    
    # Known leaky pairs from perceptual audit
    leaky_files = {"yolo_turaif_0130.jpg", "yolo_turaif_0092.jpg", "yolo_turaif_0131.jpg", "yolo_turaif_0027.jpg"}
    
    audit_rows = []
    scene_groups = defaultdict(list)
    
    for fname, info in sorted(real_images.items()):
        scene = infer_scene_group(fname)
        scene_groups[scene].append(fname)
        boxes = info["boxes"]
        has_cracks = (5 in boxes)
        has_foundation = (2 in boxes)
        box_count = len(boxes)
        
        # Determine audit status
        is_leaky = fname in leaky_files
        
        if is_leaky:
            status = "NEEDS_SPECIALIST_REVIEW"
            notes = "Identified as cross-split near-duplicate in forensic audit (pixel diff < 0.7px); excluded from clean test"
            dmg_types = ["DMG-001 (cracks)"] if has_cracks else []
        elif has_cracks:
            status = "VERIFIED_CLEAR"
            notes = f"Ground truth contains {boxes.count(5)} annotated structural cracks"
            dmg_types = ["DMG-001 (cracks)"]
        elif box_count == 0:
            status = "SOUND_WALL"
            notes = "No damage boxes annotated; represents intact/sound mud surface or unannotated heritage scene"
            dmg_types = []
        elif has_foundation and not has_cracks:
            status = "ARCHITECTURAL_FEATURE_ONLY"
            notes = "Contains stone foundation annotation but zero damage annotations"
            dmg_types = ["DMG-008 (base/foundation interface)"]
        else:
            status = "NEEDS_SPECIALIST_REVIEW"
            notes = "Ambiguous pathology; requires expert heritage conservator inspection on-site"
            dmg_types = []
            
        audit_rows.append({
            "Image_Filename": fname,
            "Scene_Group": scene,
            "Current_Source_Split": info["current_split"],
            "Annotation_Status": status,
            "Identified_Damage_Types": "; ".join(dmg_types) if dmg_types else "None",
            "Cracks_Annotated": boxes.count(5),
            "Total_Boxes": box_count,
            "Leakage_Risk": "CRITICAL_NEAR_DUPLICATE" if is_leaky else "LOW",
            "Audit_Notes": notes
        })
        
    out_audit_csv = najdiyah_dir / "NAJDIYAH_8_REAL_IMAGE_ANNOTATION_AUDIT.csv"
    with open(out_audit_csv, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=audit_rows[0].keys())
        writer.writeheader()
        writer.writerows(audit_rows)
    print(f"Generated {out_audit_csv} with {len(audit_rows)} audited real images.")
    
    # 2. Build Scene-Level Leakage-Free Splitting (Deliverable 4)
    # Group entire scene groups into single splits
    print("\n=== SCENE GROUP DISTRIBUTION ===")
    split_assignment = {}
    
    # Fixed assignment of scene groups:
    # Test set: 2-3 isolated distinct scenes with ZERO overlap into train
    # Val set: 2 distinct scenes
    # Train set: Remaining scenes
    
    test_scenes = {"Qasr_Saad", "Subalah_Monument", "Turaif_Survey_Session_09"}
    val_scenes = {"Interior_Courtyard", "Monumental_Gateway", "Turaif_Survey_Session_01"}
    
    scene_split_rows = []
    split_counts = Counter()
    
    for row in audit_rows:
        fname = row["Image_Filename"]
        scene = row["Scene_Group"]
        is_leaky = (row["Leakage_Risk"] == "CRITICAL_NEAR_DUPLICATE")
        
        if is_leaky:
            # Exclude leaky files from clean benchmark test
            target_split = "train_quarantined"
            leak_action = "EXCLUDED_FROM_EVALUATION"
        elif scene in test_scenes:
            target_split = "clean_test"
            leak_action = "ISOLATED_SCENE_TEST"
        elif scene in val_scenes:
            target_split = "clean_val"
            leak_action = "ISOLATED_SCENE_VAL"
        else:
            target_split = "clean_train"
            leak_action = "ISOLATED_SCENE_TRAIN"
            
        split_counts[target_split] += 1
        scene_split_rows.append({
            "Image_Filename": fname,
            "Scene_Group": scene,
            "Proposed_Clean_Split": target_split,
            "Leakage_Isolation_Action": leak_action,
            "Annotation_Status": row["Annotation_Status"],
            "Identified_Damages": row["Identified_Damage_Types"]
        })
        
    out_split_csv = najdiyah_dir / "NAJDIYAH_8_SCENE_GROUP_SPLIT.csv"
    with open(out_split_csv, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=scene_split_rows[0].keys())
        writer.writeheader()
        writer.writerows(scene_split_rows)
        
    print(f"Generated {out_split_csv}")
    print("Clean Split Allocations (by Scene Group):")
    for s, count in split_counts.items():
        print(f"  {s}: {count} real images")

if __name__ == "__main__":
    main()
