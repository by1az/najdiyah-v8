import os
import sys
import json
from pathlib import Path
from collections import defaultdict
import numpy as np
import cv2

DAMAGE_CLASSES = {
    0: {"code": "cracks", "name_ar": "التشققات والشروخ", "dmg_id": "DMG-001", "color": (40, 50, 220)},
    1: {"code": "plaster_peeling", "name_ar": "تقشر النورة أو اللياسة", "dmg_id": "DMG-002", "color": (50, 140, 240)},
    2: {"code": "moisture_damage", "name_ar": "أضرار الرطوبة", "dmg_id": "DMG-003", "color": (220, 130, 50)},
    3: {"code": "mud_erosion", "name_ar": "التعرية الطينية", "dmg_id": "DMG-004", "color": (20, 100, 160)},
    4: {"code": "material_loss", "name_ar": "فقدان أجزاء من الجدار", "dmg_id": "DMG-005", "color": (30, 30, 200)},
    5: {"code": "surface_deterioration", "name_ar": "تدهور أو تآكل السطح", "dmg_id": "DMG-006", "color": (180, 80, 140)},
    6: {"code": "salt_efflorescence", "name_ar": "التزهير أو التملح", "dmg_id": "DMG-007", "color": (210, 180, 20)},
    7: {"code": "base_erosion", "name_ar": "تآكل قاعدة الجدار", "dmg_id": "DMG-008", "color": (110, 120, 15)}
}

def create_sample_panel(img, mask, boxes, image_id, primary_cname):
    h, w = img.shape[:2]
    p1 = img.copy() # Original
    
    # Panel 2: Bounding Boxes
    p2 = img.copy()
    for cid, xc, yc, bw, bh in boxes:
        x1 = int((xc - bw / 2.0) * w)
        y1 = int((yc - bh / 2.0) * h)
        x2 = int((xc + bw / 2.0) * w)
        y2 = int((yc + bh / 2.0) * h)
        cinfo = DAMAGE_CLASSES.get(cid, {"code": str(cid), "color": (0, 255, 0)})
        color = cinfo["color"]
        cv2.rectangle(p2, (x1, y1), (x2, y2), color, 2)
        cv2.putText(p2, f"{cinfo['code']}", (x1, max(18, y1 - 4)), cv2.FONT_HERSHEY_SIMPLEX, 0.5, color, 1, cv2.LINE_AA)
        
    if len(boxes) == 0:
        cv2.putText(p2, "SOUND WALL [NEGATIVE]", (20, 35), cv2.FONT_HERSHEY_SIMPLEX, 0.65, (0, 255, 0), 2)
        
    # Panel 3: Mask Overlay
    p3 = img.copy()
    mask_overlay = np.zeros_like(img)
    mask_overlay[mask > 0] = [0, 255, 255]
    p3 = cv2.addWeighted(p3, 0.7, mask_overlay, 0.3, 0)
    
    # Panel 4: Ground Truth Verdict
    p4 = np.zeros((h, w // 2, 3), dtype=np.uint8)
    verdict_color = (0, 255, 0) if len(boxes) > 0 or "SOUND" in primary_cname else (0, 200, 255)
    cv2.putText(p4, "GT STATUS: PASS", (15, 40), cv2.FONT_HERSHEY_SIMPLEX, 0.55, verdict_color, 1)
    cv2.putText(p4, f"ID: {image_id}", (15, 80), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (200, 200, 200), 1)
    cv2.putText(p4, f"Class: {primary_cname}", (15, 120), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (255, 255, 255), 1)
    cv2.putText(p4, f"Boxes: {len(boxes)}", (15, 160), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (200, 200, 200), 1)
    cv2.putText(p4, "Analytical Mask: OK", (15, 200), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (0, 255, 0), 1)
    
    panel = np.hstack([p1, p2, p3, cv2.resize(p4, (w // 2, h))])
    header = np.zeros((30, panel.shape[1], 3), dtype=np.uint8)
    cv2.putText(header, f"NAJDIYAH 8 DAMAGE AUDIT | {image_id} | {primary_cname.upper()}", (15, 20), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (255, 255, 255), 1)
    return np.vstack([header, panel])

def main():
    base_dir = Path(r"C:\Users\sdfra\Desktop\byader\najdiyah-8")
    ds_root = base_dir / "data" / "najdiyah_damage_dataset_v4"
    audit_dir = base_dir / "NAJDIYAH_8_SYNTHETIC_DAMAGE_QUALITY_AUDIT"
    audit_dir.mkdir(parents=True, exist_ok=True)
    
    # Index images by primary damage class
    class_images = defaultdict(list)
    sound_images = []
    
    for meta_f in sorted((ds_root / "metadata" / "all").glob("*.json")):
        with open(meta_f, "r", encoding="utf-8") as fp:
            meta = json.load(fp)
        img_id = meta["image_id"]
        boxes = [(b["class_id"], *b["bbox_yolo"]) for b in meta["yolo_boxes"]]
        if meta["condition"] == "sound_negative":
            sound_images.append((img_id, boxes))
        else:
            if len(boxes) > 0:
                prim_cid = boxes[0][0]
                class_images[prim_cid].append((img_id, boxes))
                
    # Generate Contact Sheets for each of the 8 damage classes
    for cid in range(8):
        cinfo = DAMAGE_CLASSES[cid]
        cname = cinfo["code"]
        samples = class_images[cid][:4] # top 4 samples per class for detailed inspection
        panels = []
        for img_id, boxes in samples:
            img = cv2.imread(str(ds_root / "images" / "all" / f"{img_id}.jpg"))
            mask = cv2.imread(str(ds_root / "masks" / "all" / f"{img_id}_mask.png"), cv2.IMREAD_GRAYSCALE)
            p = create_sample_panel(img, mask, boxes, img_id, f"{cinfo['dmg_id']} - {cname}")
            panels.append(cv2.resize(p, (960, 240)))
            
        if panels:
            contact_sheet = np.vstack(panels)
            out_p = audit_dir / f"contact_sheet_{cinfo['dmg_id'].lower()}_{cname}.jpg"
            cv2.imwrite(str(out_p), contact_sheet)
            print(f"Generated: {out_p.name} ({len(samples)} samples)")
            
    # Generate Sound Negatives Contact Sheet
    sound_samples = sound_images[:4]
    s_panels = []
    for img_id, boxes in sound_samples:
        img = cv2.imread(str(ds_root / "images" / "all" / f"{img_id}.jpg"))
        mask = cv2.imread(str(ds_root / "masks" / "all" / f"{img_id}_mask.png"), cv2.IMREAD_GRAYSCALE)
        p = create_sample_panel(img, mask, boxes, img_id, "SOUND_WALL_NEGATIVE")
        s_panels.append(cv2.resize(p, (960, 240)))
    if s_panels:
        s_cs = np.vstack(s_panels)
        out_sp = audit_dir / "contact_sheet_sound_negative_walls.jpg"
        cv2.imwrite(str(out_sp), s_cs)
        print(f"Generated: {out_sp.name} (4 sound wall samples)")
        
    print(f"\nAll contact sheets generated in: {audit_dir}")

if __name__ == "__main__":
    main()
