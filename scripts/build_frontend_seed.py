"""
Builds frontend/src/lib/data/inspections_seed.json from REAL model output.

Every seeded inspection is one At-Turaif photo that ships with the site
(frontend/public/dataset_images) run through the V5 detector with the
validation-calibrated thresholds, the same earthen-surface filter the browser
uses (BASEERAH), and the same quality metrics as RASD. Nothing is invented:
if the model finds nothing, the record says so.

Run from the repository root:
    python scripts/build_frontend_seed.py
"""
import json
import os
from datetime import datetime, timedelta

import cv2
import numpy as np
from ultralytics import YOLO

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
IMG_DIR = os.path.join(ROOT, "frontend", "public", "dataset_images")
CFG = json.load(open(os.path.join(ROOT, "frontend", "public", "models", "model_config.json"), encoding="utf8"))
WEIGHTS = os.path.join(ROOT, "backend", "models", "experimental", "najdiyah_heritage_yolo_v5.pt")
OUT = os.path.join(ROOT, "frontend", "src", "lib", "data", "inspections_seed.json")
WEB_DIR = os.path.join(IMG_DIR, "web")  # light copies shown by the site (originals stay for dataset review)
WEB_MAX = 1600

# building id -> photos of that monument (oldest first)
PLAN = {
    1: ["turaif_palace_perimeter_wall_07.jpg", "turaif_palace_ruins_wall_02.jpg"],
    2: ["turaif_saad_palace_quarter_08.jpg", "turaif_saad_palace_quarter_09.jpg"],
    3: ["turaif_interior_court_wall_03.jpg", "turaif_subalah_monument_12.jpg"],
    4: ["turaif_residential_lane_wall_06.jpg", "turaif_defensive_tower_wall_04.jpg"],
    5: ["turaif_wadi_monumental_facade_27.jpg", "turaif_monumental_gateway_05.jpg"],
    6: ["turaif_mosque_quarter_wall_10.jpg", "turaif_mosque_quarter_wall_11.jpg"],
}


def earthen_fraction(img_bgr, box):
    """Share of pixels inside the box that look like mud/stone (not sky, not vegetation)."""
    x, y, w, h = [int(round(v)) for v in box]
    crop = img_bgr[max(0, y):y + h, max(0, x):x + w]
    if crop.size == 0:
        return 0.0
    crop = crop[::4, ::4]
    hsv = cv2.cvtColor(crop, cv2.COLOR_BGR2HSV_FULL).reshape(-1, 3).astype(np.float32)
    hue = hsv[:, 0] * 360.0 / 255.0
    sat = hsv[:, 1] / 255.0
    val = hsv[:, 2] / 255.0
    earthen = (((hue >= 5) & (hue <= 55)) | (sat < 0.12)) & (val > 0.12) & (val < 0.97)
    sky = ((hue >= 180) & (hue <= 260) & (sat > 0.08)) | ((sat < 0.06) & (val > 0.9))
    veg = (hue > 60) & (hue < 175) & (sat > 0.15)
    ok = earthen & ~sky & ~veg
    return float(ok.mean())


def quality(img_bgr):
    gray = cv2.cvtColor(img_bgr, cv2.COLOR_BGR2GRAY)
    lap = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    mean = float(gray.mean())
    std = float(gray.std())
    h, w = gray.shape
    shadow = float((gray < 10).mean() * 100)
    highlight = float((gray > 245).mean() * 100)
    score = 100.0
    problems = []
    if lap < 50:
        score -= 40; problems.append("Blur detected")
    if mean < 50 or mean > 210:
        score -= 25; problems.append("Exposure out of range")
    if std < 25:
        score -= 15; problems.append("Low contrast")
    if w * h < 640 * 480:
        score -= 10; problems.append("Low resolution")
    score = max(0.0, score)
    cls = "Excellent" if score >= 85 else "Acceptable" if score >= 60 else "Poor" if score >= 40 else "Unusable"
    return {
        "score": round(score, 1),
        "classification": cls,
        "suitable_for_inference": score >= 40,
        "metrics": {
            "sharpness_laplacian_var": round(lap, 1),
            "mean_brightness": round(mean, 1),
            "contrast_std": round(std, 1),
            "resolution": f"{w}x{h}",
            "clipped_shadow_percentage": round(shadow, 2),
            "clipped_highlight_percentage": round(highlight, 2),
        },
        "detected_problems": problems,
    }


def main():
    model = YOLO(WEIGHTS)
    classes = CFG["classes"]
    min_th = min(c["threshold"] for c in classes)
    records = []
    base_date = datetime(2026, 3, 1, 9, 30)
    rid = 1
    for bid, files in PLAN.items():
        for k, fname in enumerate(files):
            path = os.path.join(IMG_DIR, fname)
            img = cv2.imread(path)
            h, w = img.shape[:2]
            res = model.predict(path, imgsz=CFG["imgsz"], conf=min_th, iou=0.5, verbose=False)[0]
            dets = []
            for b in res.boxes:
                cls = int(b.cls)
                conf = float(b.conf)
                c = classes[cls]
                if not c["is_damage"] or conf < c["threshold"]:
                    continue
                x1, y1, x2, y2 = [float(v) for v in b.xyxy[0]]
                box = [x1, y1, x2 - x1, y2 - y1]
                ef = earthen_fraction(img, box)
                if ef < 0.4:
                    continue
                dets.append({
                    "damage_class": c["en"],
                    "damage_class_ar": c["ar"],
                    "bbox": [round(v) for v in box],
                    "confidence": round(conf, 3),
                    "earthen_fraction": round(ef, 2),
                })
            # the site shows a light copy; boxes are scaled to it
            ks = min(1.0, WEB_MAX / max(w, h))
            os.makedirs(WEB_DIR, exist_ok=True)
            small = cv2.resize(img, (round(w * ks), round(h * ks)), interpolation=cv2.INTER_AREA)
            cv2.imwrite(os.path.join(WEB_DIR, fname), small, [cv2.IMWRITE_JPEG_QUALITY, 80])
            for dd in dets:
                dd["bbox"] = [round(v * ks) for v in dd["bbox"]]
            created = base_date + timedelta(days=150 * k + 9 * bid)
            records.append({
                "id": rid,
                "code": f"INSP-TUR-{1000 + rid}",
                "building_id": bid,
                "created_at": created.isoformat() + "Z",
                "image_url": f"/dataset_images/web/{fname}",
                "original_image_url": f"/dataset_images/{fname}",
                "image_width": small.shape[1],
                "image_height": small.shape[0],
                "engine": "trained_model_v5",
                "quality": quality(img),
                "detections": dets,
            })
            print(fname, len(dets), "detections")
            rid += 1
    json.dump(records, open(OUT, "w", encoding="utf8"), ensure_ascii=False, indent=1)
    print("wrote", OUT, len(records))


if __name__ == "__main__":
    main()
