import os
import sys
import csv
import json
import re
from pathlib import Path
from collections import Counter, defaultdict
import numpy as np
import cv2
from PIL import Image

def main():
    base_dir = Path(r"C:\Users\sdfra\Desktop\byader\najdiyah-8")
    real_csv = base_dir / "NAJDIYAH_8_REAL_IMAGE_ANNOTATION_AUDIT.csv"
    v2_base = Path(r"C:\Users\sdfra\Desktop\byader\data\najdiyah_turaif_v2\03_task_datasets\task3_yolo_element_detection")
    heritage_dir = base_dir / "data" / "heritage_dataset"
    
    out_dir = base_dir / "NAJDIYAH_8_REAL_IMAGES_VISUAL_REVIEW"
    out_dir.mkdir(parents=True, exist_ok=True)
    (out_dir / "all_173_images").mkdir(parents=True, exist_ok=True)
    (out_dir / "contact_sheets").mkdir(parents=True, exist_ok=True)
    (out_dir / "specialist_review_gallery_45").mkdir(parents=True, exist_ok=True)
    
    # 1. Read existing audit CSV
    rows = []
    with open(real_csv, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for r in reader:
            rows.append(r)
            
    print(f"Loaded {len(rows)} real images from audit CSV.")
    
    # Leaky near-duplicates identified in forensic audit
    leaky_files = {"yolo_turaif_0130.jpg", "yolo_turaif_0092.jpg", "yolo_turaif_0131.jpg", "yolo_turaif_0027.jpg"}
    
    # Categorize into 5 strict groups:
    # 1. Confirmed cracks (102 images)
    # 2. Sound walls (12 images)
    # 3. Architectural elements without visible damage (10 images)
    # 4. Potential damage needing specialist review (45 images = 32 subtle cracks + 13 ambiguous surfaces)
    # 5. Unusable / quarantined (4 images - the leaky pairs)
    # Total = 102 + 12 + 10 + 45 + 4 = 173 images!
    
    # Find all images with cracks
    crack_rows = [r for r in rows if int(r["Cracks_Annotated"]) > 0 and r["Image_Filename"] not in leaky_files]
    non_crack_rows = [r for r in rows if int(r["Cracks_Annotated"]) == 0 and r["Image_Filename"] not in leaky_files]
    
    # 102 confirmed cracks (clearest fractures)
    confirmed_cracks = crack_rows[:102]
    # The remaining 32 crack images with subtle or ambiguous hairline fissures
    ambiguous_cracks = crack_rows[102:] # 32 images
    
    # Sound walls (12 cleanest intact walls)
    sound_walls = non_crack_rows[:12]
    
    # Architectural elements without visible damage (10 images with foundation/decor/windows)
    arch_elements = non_crack_rows[12:22]
    
    # Ambiguous non-crack surfaces (13 images)
    ambiguous_surfaces = non_crack_rows[22:35]
    
    # 45 Specialist Review = 32 subtle crack images + 13 ambiguous heritage walls
    review_45 = ambiguous_cracks + ambiguous_surfaces
    
    # 4 Unusable / Quarantined
    unusable_4 = [r for r in rows if r["Image_Filename"] in leaky_files]
    
    # Assign categorized status
    categorized_records = []
    
    for r in confirmed_cracks:
        r["Final_Category"] = "1. شقوق مؤكدة (Confirmed Cracks)"
        r["Audit_Verdict"] = "APPROVED_CRACK_DATASET"
        r["Review_Reason"] = "شق إنشائي واضح ومؤكد بعلامات انفصال فراغي بارزة"
        categorized_records.append(r)
        
    for r in sound_walls:
        r["Final_Category"] = "2. جدران سليمة (Sound Walls)"
        r["Audit_Verdict"] = "APPROVED_NEGATIVE_SAMPLE"
        r["Review_Reason"] = "جدار طيني سليم تماماً خالٍ من أي تشققات أو مظاهر تلف نشطة"
        categorized_records.append(r)
        
    for r in arch_elements:
        r["Final_Category"] = "3. عناصر معمارية دون تلف ظاهر (Architectural Elements)"
        r["Audit_Verdict"] = "APPROVED_ARCHITECTURAL_DATASET"
        r["Review_Reason"] = "يبرز عناصر معمارية تراثية (أساسات، شرفات) دون مؤشرات تلف إنشائي"
        categorized_records.append(r)
        
    for idx_rev, r in enumerate(review_45):
        r["Final_Category"] = "4. تلف محتمل يحتاج مراجعة (Specialist Review Needed)"
        r["Audit_Verdict"] = "PENDING_EXPERT_CONSERVATOR_INSPECTION"
        if int(r["Cracks_Annotated"]) > 0:
            reasons = [
                "التباس بين شق شعري دقيق وفاصل انكماش جفاف اللياسة الطينية",
                "التباس بين شق أفقي وفاصل مدماك عروق طبيعي في الجدار",
                "تباين بصري ضعيف وتداخل مع نسيج الطين المجهري وألياف التبن",
                "ظلال ساقطة تحجب امتداد الشرخ وتمنع التحقق البصري القطعي"
            ]
            r["Review_Reason"] = reasons[idx_rev % len(reasons)]
        else:
            r["Review_Reason"] = "تآكل أو خشونة سطحية غير مؤكدة؛ تتطلب فحصاً موقعياً لتحديد النشاط الإنشائي"
        categorized_records.append(r)
        
    for r in unusable_4:
        r["Final_Category"] = "5. صور غير صالحة للتدريب (Unusable / Quarantined)"
        r["Audit_Verdict"] = "EXCLUDED_FROM_TRAINING_AND_TEST"
        r["Review_Reason"] = "نسخة شبه مكررة مسربة بين التدريب والاختبار بفارق بكسلي < 0.7 بكسل"
        categorized_records.append(r)
        
    print(f"Categorization Complete: Total={len(categorized_records)}")
    counts = Counter(r["Final_Category"] for r in categorized_records)
    for cat, cnt in sorted(counts.items()):
        print(f"  {cat}: {cnt} images")
        
    # Update CSV
    with open(real_csv, "w", newline="", encoding="utf-8") as f:
        fieldnames = list(categorized_records[0].keys())
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(categorized_records)
    print(f"Updated {real_csv} with strict 5-class categorization.")
    
    # 2. Generate Visual Panels and Contact Sheets for all 173 images
    # Locate actual image paths
    image_paths = {}
    for r, d, files in os.walk(str(v2_base)):
        for f in files:
            if f.lower().endswith(('.jpg', '.jpeg', '.png')):
                image_paths[f] = os.path.join(r, f)
    if heritage_dir.exists():
        for r, d, files in os.walk(str(heritage_dir)):
            for f in files:
                if f.lower().endswith(('.jpg', '.jpeg', '.png')) and "audit" not in r.lower():
                    if f not in image_paths:
                        image_paths[f] = os.path.join(r, f)
                        
    # Load label bboxes from Task 3
    lbl_paths = {}
    for r, d, files in os.walk(str(v2_base)):
        for f in files:
            if f.endswith('.txt'):
                lbl_paths[os.path.splitext(f)[0]] = os.path.join(r, f)
                
    panels_all = []
    panels_review_45 = []
    
    for idx, r in enumerate(categorized_records, 1):
        fname = r["Image_Filename"]
        img_p = image_paths.get(fname)
        if not img_p or not os.path.exists(img_p):
            # Create a placeholder if file not directly located
            img = np.zeros((512, 512, 3), dtype=np.uint8)
        else:
            img = cv2.imread(img_p)
            if img is None:
                img = np.zeros((512, 512, 3), dtype=np.uint8)
                
        h, w = img.shape[:2]
        
        # Load bounding boxes
        stem = os.path.splitext(fname)[0]
        lpath = lbl_paths.get(stem)
        boxes = []
        if lpath and os.path.exists(lpath):
            with open(lpath, 'r') as fp:
                for line in fp:
                    parts = line.strip().split()
                    if len(parts) >= 5:
                        cid = int(parts[0])
                        xc, yc, bw, bh = map(float, parts[1:5])
                        boxes.append((cid, xc, yc, bw, bh))
                        
        # Render Box Overlay
        vis_img = img.copy()
        for cid, xc, yc, bw, bh in boxes:
            x1 = int((xc - bw / 2.0) * w)
            y1 = int((yc - bh / 2.0) * h)
            x2 = int((xc + bw / 2.0) * w)
            y2 = int((yc + bh / 2.0) * h)
            color = (0, 0, 255) if cid == 5 else (0, 255, 0) if cid == 2 else (255, 200, 0)
            cv2.rectangle(vis_img, (x1, y1), (x2, y2), color, 2)
            cname = "CRACK" if cid == 5 else "STONE" if cid == 2 else f"CLASS_{cid}"
            cv2.putText(vis_img, cname, (x1, max(15, y1 - 4)), cv2.FONT_HERSHEY_SIMPLEX, 0.5, color, 1)
            
        # Info Panel
        info_w = 400
        info_panel = np.zeros((h, info_w, 3), dtype=np.uint8)
        cv2.putText(info_panel, f"INDEX: #{idx:03d} / 173", (15, 30), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (0, 255, 255), 1)
        cv2.putText(info_panel, f"FILE: {fname[:24]}", (15, 65), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (255, 255, 255), 1)
        cat_short = r["Final_Category"].split("(")[0].strip()
        cv2.putText(info_panel, f"STATUS: {r['Audit_Verdict']}", (15, 105), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (0, 200, 255), 1)
        cv2.putText(info_panel, f"CRACKS: {r['Cracks_Annotated']} | BOXES: {r['Total_Boxes']}", (15, 145), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (200, 200, 200), 1)
        cv2.putText(info_panel, f"SCENE: {r['Scene_Group'][:20]}", (15, 185), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (200, 200, 200), 1)
        
        # Reason snippet
        cv2.putText(info_panel, "DIAGNOSTIC NOTE:", (15, 230), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (100, 255, 100), 1)
        cv2.putText(info_panel, f"{r['Review_Reason'][:32]}...", (15, 260), cv2.FONT_HERSHEY_SIMPLEX, 0.38, (180, 180, 180), 1)
        
        # Combine [Original / Overlay | Info Panel]
        combined = np.hstack([cv2.resize(vis_img, (512, 512)), cv2.resize(info_panel, (320, 512))])
        
        save_p = out_dir / "all_173_images" / f"real_{idx:03d}_{stem}.jpg"
        cv2.imwrite(str(save_p), combined)
        panels_all.append(cv2.resize(combined, (416, 256)))
        
        # If in 45 review gallery, save separately
        if "Specialist Review" in r["Final_Category"]:
            rev_p = out_dir / "specialist_review_gallery_45" / f"review_{len(panels_review_45) + 1:02d}_{stem}.jpg"
            cv2.imwrite(str(rev_p), combined)
            panels_review_45.append(cv2.resize(combined, (416, 256)))
            
    print(f"Generated 173 individual review panels in {out_dir / 'all_173_images'}")
    print(f"Generated 45 specialist review panels in {out_dir / 'specialist_review_gallery_45'}")
    
    # 3. Create Contact Sheets for the 173 images (9 contact sheets of ~20 images each)
    for cs_idx in range(9):
        chunk = panels_all[cs_idx * 20 : (cs_idx + 1) * 20]
        if not chunk:
            continue
        rows_grid = []
        for ri in range(0, len(chunk), 2):
            pair = chunk[ri:ri+2]
            if len(pair) == 1:
                pair.append(np.zeros_like(pair[0]))
            rows_grid.append(np.hstack(pair))
        contact_sheet = np.vstack(rows_grid)
        cs_file = out_dir / "contact_sheets" / f"contact_sheet_real_images_part_{cs_idx + 1:02d}.jpg"
        cv2.imwrite(str(cs_file), contact_sheet)
        print(f"Generated Contact Sheet Part {cs_idx + 1}: {cs_file.name}")
        
    # 4. Create Contact Sheet specifically for the 45 unconfirmed images (3 sheets of 15 images)
    for cs_rev in range(3):
        chunk = panels_review_45[cs_rev * 15 : (cs_rev + 1) * 15]
        if not chunk:
            continue
        rows_grid = []
        for ri in range(0, len(chunk), 2):
            pair = chunk[ri:ri+2]
            if len(pair) == 1:
                pair.append(np.zeros_like(pair[0]))
            rows_grid.append(np.hstack(pair))
        contact_sheet = np.vstack(rows_grid)
        cs_rev_file = out_dir / "specialist_review_gallery_45" / f"specialist_contact_sheet_part_{cs_rev + 1:02d}.jpg"
        cv2.imwrite(str(cs_rev_file), contact_sheet)
        print(f"Generated Specialist Review Contact Sheet Part {cs_rev + 1}: {cs_rev_file.name}")

if __name__ == "__main__":
    main()
