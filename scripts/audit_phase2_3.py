import json
import hashlib
from pathlib import Path
from PIL import Image

def run_inventory():
    manifest_path = Path("data/heritage_dataset/metadata_manifest.json")
    if not manifest_path.exists():
        print("Manifest not found!")
        return

    data = json.load(open(manifest_path, encoding="utf-8"))
    root = manifest_path.parent

    images = data.get("images", [])
    print(f"Total images declared: {data.get('total_images')}, actual list length: {len(images)}")
    print(f"Total instances declared: {data.get('total_instances')}")

    missing_files = []
    dim_mismatches = []
    splits = {}
    buildings_per_split = {}
    licenses = {}
    provenances = {}
    locations = {}
    review_statuses = {}
    flagged_masks = []
    all_masks = []

    for img in images:
        img_id = img["image_id"]
        rel = img["relative_path"]
        full_p = root / rel

        if not full_p.exists():
            missing_files.append((img_id, rel))
        else:
            with Image.open(full_p) as im:
                w, h = im.size
                if w != img.get("resolution_width") or h != img.get("resolution_height"):
                    dim_mismatches.append((img_id, img.get("resolution_width"), img.get("resolution_height"), w, h))

        s = img.get("split_assignment", "unknown")
        splits[s] = splits.get(s, 0) + 1

        b = img.get("building_name", "Unknown")
        buildings_per_split.setdefault(s, set()).add(b)

        lic = img.get("license_type", "Unknown")
        licenses[lic] = licenses.get(lic, 0) + 1

        prov = img.get("source_origin", "Unknown")
        provenances[prov] = provenances.get(prov, 0) + 1

        loc = img.get("location_district", "Unknown")
        locations[loc] = locations.get(loc, 0) + 1

        rev_st = img.get("expert_review_status", "pending")
        review_statuses[rev_st] = review_statuses.get(rev_st, 0) + 1

        for poly in img.get("polygons", []):
            all_masks.append({
                "image_id": img_id,
                "building": b,
                "split": s,
                "polygon_id": poly.get("polygon_id"),
                "class_id": poly.get("class_id"),
                "class_name": poly.get("class_name"),
                "status": poly.get("annotation_status"),
                "is_ambiguous": poly.get("is_ambiguous", False),
                "is_visual_indicator_only": poly.get("is_visual_indicator_only", False),
                "points": poly.get("points_normalized", []),
                "notes": poly.get("notes", ""),
                "audit_notes": poly.get("audit_notes", ""),
                "history": poly.get("history", [])
            })
            if poly.get("is_ambiguous") or poly.get("is_visual_indicator_only") or "flagged" in poly.get("annotation_status", ""):
                flagged_masks.append((img_id, poly.get("polygon_id"), poly.get("class_name"), poly.get("annotation_status")))

    print("\n--- Summary Statistics ---")
    print(f"Missing image files: {len(missing_files)}")
    print(f"Dimension mismatches: {len(dim_mismatches)}")
    print(f"Total polygons collected: {len(all_masks)}")
    print(f"Splits distribution: {splits}")
    print("\nBuildings per split:")
    for s, b_set in buildings_per_split.items():
        print(f"  {s}: {len(b_set)} distinct buildings -> {sorted(list(b_set))}")

    # Check for data leakage across splits
    print("\n--- Building-Level Anti-Leakage Audit ---")
    train_b = buildings_per_split.get("train", set())
    val_b = buildings_per_split.get("val", set())
    test_b = buildings_per_split.get("test", set())

    train_val_overlap = train_b.intersection(val_b)
    train_test_overlap = train_b.intersection(test_b)
    val_test_overlap = val_b.intersection(test_b)

    print(f"Train / Val building overlap: {len(train_val_overlap)} -> {train_val_overlap}")
    print(f"Train / Test building overlap: {len(train_test_overlap)} -> {train_test_overlap}")
    print(f"Val / Test building overlap: {len(val_test_overlap)} -> {val_test_overlap}")

    print("\n--- Class Distribution Across Entire Dataset ---")
    class_counts = {}
    class_per_split = {"train": {}, "val": {}, "test": {}}
    for m in all_masks:
        c = m["class_name"]
        class_counts[c] = class_counts.get(c, 0) + 1
        s = m["split"]
        if s in class_per_split:
            class_per_split[s][c] = class_per_split[s].get(c, 0) + 1

    for c, cnt in class_counts.items():
        print(f"  {c}: {cnt} instances (train: {class_per_split['train'].get(c, 0)}, val: {class_per_split['val'].get(c, 0)}, test: {class_per_split['test'].get(c, 0)})")

    print(f"\n--- Flagged / Ambiguous Masks Count: {len(flagged_masks)} ---")
    for f in flagged_masks:
        print(f"  {f[0]} | {f[1]} | {f[2]} | status: {f[3]}")

    print("\n--- Image Licenses ---")
    for lic, cnt in licenses.items():
        print(f"  {lic}: {cnt} images")

    print("\n--- Documented Locations / Districts ---")
    for loc, cnt in locations.items():
        print(f"  {loc}: {cnt} images")

    print("\n--- Image Expert Review Statuses ---")
    for st, cnt in review_statuses.items():
        print(f"  {st}: {cnt} images")

if __name__ == "__main__":
    run_inventory()

def check_special_cases():
    manifest_path = Path("data/heritage_dataset/metadata_manifest.json")
    data = json.load(open(manifest_path, encoding="utf-8"))
    root = manifest_path.parent

    print("\n" + "="*70)
    print("SPECIAL CASES & DUPLICATE AUDIT")
    print("="*70)

    # 1. TURAIF_PANORAMA_27
    pano = next((img for img in data["images"] if img["image_id"] == "TURAIF_PANORAMA_27"), None)
    if pano:
        print(f"TURAIF_PANORAMA_27:")
        print(f"  split_assignment: {pano.get('split_assignment')}")
        print(f"  building_name: {pano.get('building_name')}")
        print(f"  location_district: {pano.get('location_district')}")
        print(f"  polygons count: {len(pano.get('polygons', []))}")
        for p in pano.get('polygons', []):
            print(f"    - {p.get('polygon_id')}: {p.get('class_name')} ({p.get('annotation_status')})")
    else:
        print("TURAIF_PANORAMA_27 not found in manifest!")

    # 2. Check for duplicate files or identical images
    raw_dir = root / "raw_images"
    hashes = {}
    for p in raw_dir.glob("*.*"):
        h = hashlib.sha256(p.read_bytes()).hexdigest()
        hashes.setdefault(h, []).append(p.name)

    dups = {h: files for h, files in hashes.items() if len(files) > 1}
    print(f"\nPhysical duplicate files in raw_images: {len(dups)}")
    for h, files in dups.items():
        print(f"  SHA-256 {h[:12]}...: {files}")

    # 3. Check Salwa palace images in manifest
    print("\nSalwa Palace references in manifest:")
    for img in data["images"]:
        if "salwa" in img["filename"].lower() or "salwa" in img.get("building_name", "").lower():
            print(f"  ID: {img['image_id']} | File: {img['filename']} | Building: {img['building_name']} | Split: {img.get('split_assignment')}")

if __name__ == "__main__":
    check_special_cases()

def audit_all_53_polygons():
    manifest_path = Path("data/heritage_dataset/metadata_manifest.json")
    data = json.load(open(manifest_path, encoding="utf-8"))

    print("\n" + "="*80)
    print("DETAILED AUDIT OF ALL 53 POLYGONS")
    print("="*80)

    for img in data["images"]:
        img_id = img["image_id"]
        b_name = img["building_name"]
        split = img.get("split_assignment")
        polygons = img.get("polygons", [])
        print(f"\nImage: {img_id} | Building: {b_name} | Split: {split} | Polygons: {len(polygons)}")
        for idx, p in enumerate(polygons):
            pid = p.get("polygon_id")
            cname = p.get("class_name")
            cid = p.get("class_id")
            status = p.get("annotation_status")
            pts = p.get("points_normalized", [])
            is_amb = p.get("is_ambiguous", False)
            is_vis = p.get("is_visual_indicator_only", False)
            notes = p.get("notes", "")
            audit = p.get("audit_notes", "")
            
            # Compute bbox
            xs = [pt[0] for pt in pts]
            ys = [pt[1] for pt in pts]
            min_x, max_x = min(xs) if xs else 0, max(xs) if xs else 0
            min_y, max_y = min(ys) if ys else 0, max(ys) if ys else 0
            area_approx = (max_x - min_x) * (max_y - min_y)

            print(f"  [{idx+1:02d}] {pid} | Class: {cname} (ID: {cid}) | Pts: {len(pts)} | Area: {area_approx:.4f} | Status: {status}")
            if is_amb or is_vis or "flagged" in status:
                print(f"       ⚠️ FLAG: is_ambiguous={is_amb}, is_vis_only={is_vis}")
            if audit:
                print(f"       Audit Notes: {audit[:100]}...")

if __name__ == "__main__":
    audit_all_53_polygons()
