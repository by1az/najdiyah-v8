"""Scores the vision engine's polygons (scripts/vision_eval_run.ts output) against the CVAT labels.

usage: python scripts/vision_eval_score.py <predictions.json> [overlay_dir]

Reports, per class:
- IoU of the union of predicted regions with the union of labelled regions (pixel level),
- image-level presence: precision / recall of "this class is in the photo".
"""
import json, sys, os, glob
import numpy as np, cv2

LABELS = os.path.join(os.path.dirname(__file__), "..", "data", "cvat_manual_v1")
NAMES = ["Cracks", "Plaster Peeling", "Moisture Damage", "Mud Erosion", "Material Loss",
         "Surface Deterioration", "Salt Efflorescence", "Base Erosion"]
COLORS = ["#E53935", "#F28C28", "#2F80ED", "#8B5A3C", "#F2C94C", "#8E6CC8", "#F4F4F4", "#2E9D5B"]

pred = json.load(open(sys.argv[1], encoding="utf8"))
over = sys.argv[2] if len(sys.argv) > 2 else None
if over: os.makedirs(over, exist_ok=True)

inter = np.zeros(8); union = np.zeros(8)
tp = np.zeros(8); fp = np.zeros(8); fn = np.zeros(8)
for f in sorted(glob.glob(os.path.join(LABELS, "images", "*.png"))):
    stem = os.path.splitext(os.path.basename(f))[0]
    img = cv2.imread(f); H, W = img.shape[:2]
    gt = np.zeros((8, H, W), np.uint8); pr = np.zeros((8, H, W), np.uint8)
    for l in open(os.path.join(LABELS, "labels", stem + ".txt")).read().splitlines():
        v = l.split()
        if len(v) < 7: continue
        pts = np.array([[float(v[k]) * W, float(v[k + 1]) * H] for k in range(1, len(v) - 1, 2)], np.int32)
        cv2.fillPoly(gt[int(v[0])], [pts], 1)
    p = pred.get(stem) or {}
    for d in p.get("detections", []):
        c = NAMES.index(d["damage_class"])
        pts = np.array([[x * W, y * H] for x, y in d["polygon"]], np.int32)
        if len(pts) >= 3: cv2.fillPoly(pr[c], [pts], 1)
    for c in range(8):
        g, q = gt[c] > 0, pr[c] > 0
        inter[c] += (g & q).sum(); union[c] += (g | q).sum()
        tp[c] += g.any() and q.any(); fp[c] += (not g.any()) and q.any(); fn[c] += g.any() and not q.any()
    if over:
        big = cv2.resize(img, (W * 3, H * 3), interpolation=cv2.INTER_CUBIC)
        for c in range(8):
            col = tuple(int(COLORS[c][i:i + 2], 16) for i in (5, 3, 1))
            for src, th in ((gt[c], 1), (pr[c], 3)):
                cs, _ = cv2.findContours(cv2.resize(src, (W * 3, H * 3), interpolation=cv2.INTER_NEAREST), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
                cv2.drawContours(big, cs, -1, col, th)
        cv2.imwrite(os.path.join(over, stem + ".jpg"), big)

rows = {}
for c in range(8):
    rows[NAMES[c]] = {
        "IoU": round(float(inter[c] / union[c]), 3) if union[c] else None,
        "presence_precision": round(float(tp[c] / (tp[c] + fp[c])), 2) if tp[c] + fp[c] else None,
        "presence_recall": round(float(tp[c] / (tp[c] + fn[c])), 2) if tp[c] + fn[c] else None,
    }
ious = [r["IoU"] for n, r in rows.items() if r["IoU"] is not None and (tp + fn)[NAMES.index(n)] > 0]
print(json.dumps({"mIoU": round(float(np.mean(ious)), 3), "per_class": rows}, ensure_ascii=False, indent=1))
