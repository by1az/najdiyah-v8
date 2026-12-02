import os
import glob
import yaml
from PIL import Image

data_dir = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\data\cvat_dataset"
img_dir = r"C:\Users\sdfra\Desktop\byader\صور التلف في البيوت الطينية -1"

# 1. Read data.yaml
with open(os.path.join(data_dir, "data.yaml"), "r", encoding="utf-8") as f:
    cfg = yaml.safe_load(f)

classes = cfg.get("names", {})
print("=== CLASSES IN DATA.YAML ===")
for k, v in classes.items():
    print(f"  Class {k}: {v}")

# 2. Check label files
label_files = glob.glob(os.path.join(data_dir, "labels", "**", "*.txt"), recursive=True)
print(f"\nTotal label files found: {len(label_files)}")

class_counts = {k: 0 for k in classes.keys()}
img_stats = []

for lf in sorted(label_files):
    base_name = os.path.splitext(os.path.basename(lf))[0]
    
    # find corresponding image
    img_candidates = glob.glob(os.path.join(img_dir, base_name + ".*"))
    img_path = img_candidates[0] if img_candidates else None
    
    img_w, img_h = None, None
    if img_path:
        with Image.open(img_path) as im:
            img_w, img_h = im.size
            
    with open(lf, "r", encoding="utf-8") as f:
        lines = [line.strip() for line in f if line.strip()]
        
    poly_count = len(lines)
    file_classes = {}
    
    for line_idx, line in enumerate(lines):
        parts = line.split()
        cls_id = int(parts[0])
        coords = [float(x) for x in parts[1:]]
        
        # Validation checks
        assert len(coords) >= 6, f"{lf}:{line_idx} has < 6 coords"
        assert len(coords) % 2 == 0, f"{lf}:{line_idx} has odd number of coords"
        assert all(-0.01 <= c <= 1.05 for c in coords), f"{lf}:{line_idx} coords out of bounds"
        
        class_counts[cls_id] = class_counts.get(cls_id, 0) + 1
        file_classes[cls_id] = file_classes.get(cls_id, 0) + 1
        
    img_stats.append({
        "base": base_name,
        "img_found": bool(img_path),
        "img_path": img_path,
        "size": (img_w, img_h),
        "polygons": poly_count,
        "classes": file_classes
    })

print("\n=== PER-IMAGE SUMMARY ===")
for s in img_stats:
    print(f"  {s['base']}: Size={s['size']}, Polygons={s['polygons']}, Classes={s['classes']}")

print("\n=== DATASET-WIDE CLASS COUNTS ===")
total_polys = 0
for k, v in classes.items():
    cnt = class_counts.get(k, 0)
    total_polys += cnt
    print(f"  Class {k} ({v}): {cnt} polygons")
print(f"Total Polygons across dataset: {total_polys}")
