import os
import sys
import csv
import hashlib
from pathlib import Path
import numpy as np
from PIL import Image

def compute_dhash(image, hash_size=8):
    """Compute difference hash (dHash) for an image."""
    # Resize to (hash_size + 1, hash_size)
    resized = image.convert('L').resize((hash_size + 1, hash_size), Image.Resampling.BILINEAR)
    pixels = np.array(resized, dtype=np.float32)
    # Compare adjacent pixels
    diff = pixels[:, 1:] > pixels[:, :-1]
    # Convert bool array to bit string
    return ''.join(['1' if b else '0' for b in diff.flatten()])

def hamming_distance(h1, h2):
    """Calculate hamming distance between two bit strings."""
    return sum(c1 != c2 for c1, c2 in zip(h1, h2))

def compute_color_hist(image):
    """Compute normalized 3D RGB color histogram."""
    im = image.convert('RGB').resize((64, 64), Image.Resampling.BILINEAR)
    arr = np.array(im)
    r_hist, _ = np.histogram(arr[:, :, 0], bins=16, range=(0, 256), density=True)
    g_hist, _ = np.histogram(arr[:, :, 1], bins=16, range=(0, 256), density=True)
    b_hist, _ = np.histogram(arr[:, :, 2], bins=16, range=(0, 256), density=True)
    hist = np.concatenate([r_hist, g_hist, b_hist])
    norm = np.linalg.norm(hist)
    return hist / (norm + 1e-7)

def cosine_similarity(v1, v2):
    return float(np.dot(v1, v2))

def main():
    base_dir = Path(r"C:\Users\sdfra\Desktop\byader\najdiyah-8")
    unified_dir = base_dir / "data" / "najdiyah_expanded_unified_v3"
    
    print("=" * 70)
    print("PERCEPTUAL HASH & SIMILARITY AUDIT ACROSS SPLITS")
    print("=" * 70)
    
    records = []
    # Collect all images across splits
    all_imgs = []
    for split in ["test", "train", "val"]:
        img_dir = unified_dir / "images" / split
        for f in sorted(img_dir.glob("*.*")):
            if f.suffix.lower() in [".jpg", ".jpeg", ".png"]:
                all_imgs.append((split, f.name, f))
                
    print(f"Total images to index: {len(all_imgs)}")
    
    # Compute signatures
    signatures = []
    for split, name, path in all_imgs:
        with open(path, "rb") as fp:
            md5 = hashlib.md5(fp.read()).hexdigest()
        try:
            with Image.open(path) as im:
                dh = compute_dhash(im, hash_size=8)
                ch = compute_color_hist(im)
        except Exception:
            dh = "0" * 64
            ch = np.zeros(48, dtype=np.float32)
        signatures.append({
            "split": split,
            "filename": name,
            "path": path,
            "md5": md5,
            "dhash": dh,
            "chist": ch,
            "is_real": not name.startswith("SYN_NAJDI_")
        })
        
    print("Computed hashes and color descriptors for all images.")
    
    test_sigs = [s for s in signatures if s["split"] == "test"]
    non_test_sigs = [s for s in signatures if s["split"] != "test"]
    real_train_sigs = [s for s in signatures if s["split"] == "train" and s["is_real"]]
    
    audit_findings = []
    
    # 1. Check TEST against ALL TRAIN and VAL
    print("\n1. Cross-Split Test Leakage Audit:")
    for ts in test_sigs:
        for nts in non_test_sigs:
            # MD5 exact
            if ts["md5"] == nts["md5"]:
                audit_findings.append({
                    "Comparison_Type": "Cross-Split (Test vs Non-Test)",
                    "Image_A_Split": ts["split"],
                    "Image_A_File": ts["filename"],
                    "Image_B_Split": nts["split"],
                    "Image_B_File": nts["filename"],
                    "MD5_Match": "EXACT_MATCH",
                    "dHash_Hamming_Distance": 0,
                    "Color_Cosine_Similarity": 1.0,
                    "Similarity_Verdict": "CRITICAL_LEAKAGE",
                    "Audit_Notes": "Exact duplicate file found across test and train/val!"
                })
            else:
                h_dist = hamming_distance(ts["dhash"], nts["dhash"])
                c_sim = cosine_similarity(ts["chist"], nts["chist"])
                # If very close perceptual hash (distance <= 4 out of 64 bits)
                if h_dist <= 6 and c_sim >= 0.90:
                    audit_findings.append({
                        "Comparison_Type": "Cross-Split (Test vs Non-Test)",
                        "Image_A_Split": ts["split"],
                        "Image_A_File": ts["filename"],
                        "Image_B_Split": nts["split"],
                        "Image_B_File": nts["filename"],
                        "MD5_Match": "NO",
                        "dHash_Hamming_Distance": h_dist,
                        "Color_Cosine_Similarity": round(c_sim, 4),
                        "Similarity_Verdict": "SUSPECTED_NEAR_DUPLICATE_LEAK",
                        "Audit_Notes": f"High perceptual similarity (dHash dist={h_dist}, color sim={c_sim:.2f})"
                    })
                    
    # 2. Check Intra-Split Real Train & Val for multi-angle / same-scene crops
    print("2. Intra-Split Scene & Multi-angle Audit:")
    real_imgs = [s for s in signatures if s["is_real"]]
    for i in range(len(real_imgs)):
        for j in range(i + 1, len(real_imgs)):
            s1 = real_imgs[i]
            s2 = real_imgs[j]
            h_dist = hamming_distance(s1["dhash"], s2["dhash"])
            c_sim = cosine_similarity(s1["chist"], s2["chist"])
            # Prefix scene match check
            prefix1 = s1["filename"].split("_0")[0]
            prefix2 = s2["filename"].split("_0")[0]
            is_same_prefix = (prefix1 == prefix2 and len(prefix1) > 8)
            
            if h_dist <= 8 and c_sim >= 0.92:
                audit_findings.append({
                    "Comparison_Type": f"Intra-Real ({s1['split']} vs {s2['split']})",
                    "Image_A_Split": s1["split"],
                    "Image_A_File": s1["filename"],
                    "Image_B_Split": s2["split"],
                    "Image_B_File": s2["filename"],
                    "MD5_Match": "EXACT_MATCH" if s1["md5"] == s2["md5"] else "NO",
                    "dHash_Hamming_Distance": h_dist,
                    "Color_Cosine_Similarity": round(c_sim, 4),
                    "Similarity_Verdict": "SAME_SCENE_OR_NEAR_DUPLICATE",
                    "Audit_Notes": f"Perceptually similar scene/viewpoint (dHash dist={h_dist}, color sim={c_sim:.2f})"
                })
            elif is_same_prefix and s1["split"] != s2["split"]:
                audit_findings.append({
                    "Comparison_Type": f"Scene-Name-Match ({s1['split']} vs {s2['split']})",
                    "Image_A_Split": s1["split"],
                    "Image_A_File": s1["filename"],
                    "Image_B_Split": s2["split"],
                    "Image_B_File": s2["filename"],
                    "MD5_Match": "NO",
                    "dHash_Hamming_Distance": h_dist,
                    "Color_Cosine_Similarity": round(c_sim, 4),
                    "Similarity_Verdict": "SHARED_SCENE_PREFIX",
                    "Audit_Notes": f"Shared naming prefix '{prefix1}' across splits {s1['split']} and {s2['split']}"
                })
                
    print(f"\nTotal audit findings logged: {len(audit_findings)}")
    cross_test_leaks = [f for f in audit_findings if "Test" in f["Comparison_Type"]]
    print(f"Cross-Split Test Leaks / Suspects: {len(cross_test_leaks)}")
    for cl in cross_test_leaks:
        print(f"  {cl['Image_A_File']} ({cl['Image_A_Split']}) vs {cl['Image_B_File']} ({cl['Image_B_Split']}): {cl['Similarity_Verdict']} (dist={cl['dHash_Hamming_Distance']}, sim={cl['Color_Cosine_Similarity']})")
        
    out_csv = base_dir / "NAJDIYAH_8_DUPLICATE_AND_LEAKAGE_AUDIT.csv"
    fieldnames = [
        "Comparison_Type", "Image_A_Split", "Image_A_File", "Image_B_Split", "Image_B_File",
        "MD5_Match", "dHash_Hamming_Distance", "Color_Cosine_Similarity", "Similarity_Verdict", "Audit_Notes"
    ]
    with open(out_csv, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(audit_findings)
    print(f"Saved duplicate and leakage audit CSV to: {out_csv}")

if __name__ == "__main__":
    main()
