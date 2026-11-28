import os
import sys
import random
import json
from pathlib import Path
import numpy as np
import cv2
from PIL import Image

def main():
    random.seed(42)
    base_dir = Path(r"C:\Users\sdfra\Desktop\byader\najdiyah-8")
    synth_dir = base_dir / "data" / "expanded_dataset_v3"
    audit_dir = base_dir / "NAJDIYAH_8_SYNTHETIC_VISUAL_AUDIT"
    audit_dir.mkdir(parents=True, exist_ok=True)
    (audit_dir / "individual_audits").mkdir(parents=True, exist_ok=True)
    (audit_dir / "contact_sheets").mkdir(parents=True, exist_ok=True)
    
    classes = {
        0: ("triangular_window", (255, 200, 50)),
        1: ("najdi_wooden_door", (50, 100, 200)),
        2: ("stone_foundation", (180, 180, 180)),
        3: ("crenel_battlement", (200, 100, 50)),
        4: ("gypsum_decor", (240, 240, 240)),
        5: ("structural_crack", (0, 0, 255))
    }
    
    # Select 100 images evenly across the 1000 images
    indices = sorted(random.sample(range(1, 1001), 100))
    print(f"Auditing {len(indices)} synthetic images...")
    
    individual_panels = []
    
    for count, idx in enumerate(indices):
        img_id = f"SYN_NAJDI_{idx:04d}"
        img_p = synth_dir / "images" / "all" / f"{img_id}.jpg"
        lbl_p = synth_dir / "labels" / "all" / f"{img_id}.txt"
        mask_p = synth_dir / "masks" / "all" / f"{img_id}_mask.png"
        meta_p = synth_dir / "metadata" / "all" / f"{img_id}.json"
        
        if not img_p.exists():
            continue
            
        img = cv2.imread(str(img_p))
        h, w = img.shape[:2]
        
        # Load mask
        mask = cv2.imread(str(mask_p), cv2.IMREAD_GRAYSCALE) if mask_p.exists() else np.zeros((h, w), dtype=np.uint8)
        
        # Panel 1: Original
        p1 = img.copy()
        
        # Panel 2: Ground Truth Bboxes
        p2 = img.copy()
        boxes = []
        if lbl_p.exists():
            with open(lbl_p, "r") as fp:
                for line in fp:
                    parts = line.strip().split()
                    if len(parts) >= 5:
                        cid = int(parts[0])
                        xc, yc, bw, bh = map(float, parts[1:5])
                        x1 = int((xc - bw / 2.0) * w)
                        y1 = int((yc - bh / 2.0) * h)
                        x2 = int((xc + bw / 2.0) * w)
                        y2 = int((yc + bh / 2.0) * h)
                        cname, color = classes.get(cid, (str(cid), (0, 255, 0)))
                        cv2.rectangle(p2, (x1, y1), (x2, y2), color, 2)
                        cv2.putText(p2, cname, (x1, max(15, y1 - 4)), cv2.FONT_HERSHEY_SIMPLEX, 0.45, color, 1, cv2.LINE_AA)
                        boxes.append((cid, cname))
                        
        if len(boxes) == 0:
            cv2.putText(p2, "SOUND WALL [NEGATIVE]", (20, 40), cv2.FONT_HERSHEY_SIMPLEX, 0.7, (0, 255, 0), 2)
            
        # Panel 3: Mask Overlay
        p3 = img.copy()
        mask_color = np.zeros_like(img)
        mask_color[mask > 0] = [0, 255, 255] # Cyan overlay
        p3 = cv2.addWeighted(p3, 0.7, mask_color, 0.3, 0)
        
        # Combine horizontally: Original | Boxes | Mask Overlay
        combined = np.hstack([p1, p2, p3])
        # Add header banner
        header = np.zeros((35, combined.shape[1], 3), dtype=np.uint8)
        cond_str = "SOUND" if len(boxes) == 0 else f"DAMAGED ({len(boxes)} boxes)"
        cv2.putText(header, f"{img_id} | Condition: {cond_str} | Res: {w}x{h}", (15, 24), cv2.FONT_HERSHEY_SIMPLEX, 0.6, (255, 255, 255), 1)
        full_panel = np.vstack([header, combined])
        
        save_p = audit_dir / "individual_audits" / f"{img_id}_audit.jpg"
        cv2.imwrite(str(save_p), full_panel)
        individual_panels.append((img_id, cv2.resize(full_panel, (720, 240))))
        
    print(f"Generated 100 individual audit sheets in {audit_dir / 'individual_audits'}")
    
    # Generate 5 Contact Sheets (20 images each)
    for sheet_idx in range(5):
        chunk = individual_panels[sheet_idx * 20 : (sheet_idx + 1) * 20]
        # Arrange in 5 rows of 4 images or 10 rows of 2 images
        rows = []
        for r in range(0, len(chunk), 2):
            pair = chunk[r:r+2]
            p_imgs = [item[1] for item in pair]
            if len(p_imgs) == 1:
                p_imgs.append(np.zeros_like(p_imgs[0]))
            rows.append(np.hstack(p_imgs))
        contact_sheet = np.vstack(rows)
        cs_path = audit_dir / "contact_sheets" / f"contact_sheet_0{sheet_idx + 1}.jpg"
        cv2.imwrite(str(cs_path), contact_sheet)
        print(f"Generated Contact Sheet {sheet_idx + 1}: {cs_path}")

if __name__ == "__main__":
    main()
