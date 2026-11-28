"""
Najdiyah V5 - faithful re-implementation of the official evaluation protocol.

Evaluation (same as scripts/execute_final_fixed_evaluation.py):
  predict at conf=0.010, imgsz=512, apply frozen per-class thresholds,
  greedy class-agnostic matching IoU >= 0.25 (a crack prediction matched to a
  non-crack GT counts as FP for crack and FN for the GT class).

Calibration (same as scripts/calibrate_val_thresholds.py):
  predict at conf=0.005 on VAL only, per-class matching, sweep the same
  threshold grid, pick max F1 per class.

Usage:
  python v5_eval_protocol.py eval  --model M --split test --thresholds T.json [--out O.json]
  python v5_eval_protocol.py calib --model M --out T.json          (VAL split only)
"""
import argparse, json, sys
from pathlib import Path
import cv2
from ultralytics import YOLO

ROOT = Path(__file__).resolve().parents[1]
DATASET = ROOT / "data" / "backups" / "dataset_pre_expansion_backup" / "task3_yolo_element_detection"
CLASSES = ["triangular_window", "najdi_wooden_door", "stone_foundation",
           "crenel_battlement", "gypsum_decor", "structural_crack"]
OFFICIAL_THRESHOLDS = {0: 0.25, 1: 0.25, 2: 0.15, 3: 0.10, 4: 0.20, 5: 0.015}
TH_RANGE = [0.005, 0.01, 0.015, 0.02, 0.025, 0.03, 0.04, 0.05, 0.08, 0.10, 0.12,
            0.15, 0.20, 0.25, 0.30, 0.40, 0.50]


def box_iou(b1, b2):
    xA, yA = max(b1[0], b2[0]), max(b1[1], b2[1])
    xB, yB = min(b1[2], b2[2]), min(b1[3], b2[3])
    inter = max(0, xB - xA) * max(0, yB - yA)
    union = max(0, b1[2]-b1[0])*max(0, b1[3]-b1[1]) + max(0, b2[2]-b2[0])*max(0, b2[3]-b2[1]) - inter
    return inter / union if union > 0 else 0.0


def load_gt(split):
    out = []
    for p in sorted((DATASET / "images" / split).glob("*.jpg")):
        img = cv2.imread(str(p))
        h, w = img.shape[:2]
        boxes = []
        lp = DATASET / "labels" / split / f"{p.stem}.txt"
        if lp.exists():
            for line in lp.read_text().strip().split("\n"):
                if not line.strip():
                    continue
                parts = line.split()
                cid = int(parts[0]); cx, cy, bw, bh = map(float, parts[1:5])
                boxes.append({"cls": cid, "box": [(cx-bw/2)*w, (cy-bh/2)*h, (cx+bw/2)*w, (cy+bh/2)*h]})
        out.append((p, img, boxes))
    return out


def predict(model, img, conf, imgsz):
    res = model.predict(img, imgsz=imgsz, conf=conf, device="cpu", verbose=False)[0]
    return [{"cls": int(b.cls[0]), "conf": float(b.conf[0]), "box": b.xyxy[0].tolist()} for b in res.boxes]


def prf(tp, fp, fn):
    p = tp / (tp + fp) if tp + fp else 0.0
    r = tp / (tp + fn) if tp + fn else 0.0
    f = 2 * p * r / (p + r) if p + r else 0.0
    return round(p * 100, 2), round(r * 100, 2), round(f * 100, 2)


def evaluate(model, split, thr, imgsz=512):
    import numpy as np
    per = {c: {"gt": 0, "pred": 0, "tp": 0, "fp": 0, "fn": 0} for c in range(6)}
    mat = np.zeros((7, 7), int)  # rows = GT (6 = background FP), cols = pred (6 = background FN)
    img_level = {"tp": 0, "fp": 0, "fn": 0, "tn": 0}
    for p, img, gts in load_gt(split):
        gts = [dict(g, matched=False) for g in gts]
        for g in gts:
            per[g["cls"]]["gt"] += 1
        preds = [d for d in predict(model, img, 0.010, imgsz) if d["conf"] >= thr[d["cls"]]]
        g_has = any(g["cls"] == 5 for g in gts); p_has = any(d["cls"] == 5 for d in preds)
        img_level[("tp" if p_has else "fn") if g_has else ("fp" if p_has else "tn")] += 1
        for d in preds:
            per[d["cls"]]["pred"] += 1
            best, bg = 0.0, -1
            for gi, g in enumerate(gts):
                if g["matched"]:
                    continue
                iou = box_iou(d["box"], g["box"])
                if iou > best:
                    best, bg = iou, gi
            if best >= 0.25 and bg != -1:
                g = gts[bg]; g["matched"] = True
                mat[g["cls"], d["cls"]] += 1
                if g["cls"] == d["cls"]:
                    per[d["cls"]]["tp"] += 1
                else:
                    per[d["cls"]]["fp"] += 1; per[g["cls"]]["fn"] += 1
            else:
                per[d["cls"]]["fp"] += 1
                mat[6, d["cls"]] += 1
        for g in gts:
            if not g["matched"]:
                per[g["cls"]]["fn"] += 1
                mat[g["cls"], 6] += 1
    out = {}
    T = {"tp": 0, "fp": 0, "fn": 0}
    for c in range(6):
        s = per[c]; P, R, F = prf(s["tp"], s["fp"], s["fn"])
        den = s["tp"] + s["fp"] + s["fn"]
        out[CLASSES[c]] = dict(s, threshold=thr[c], precision=P, recall=R, f1=F,
                               det_accuracy=round(100 * s["tp"] / den, 2) if den else 0.0)
        for k in T: T[k] += s[k]
    P, R, F = prf(T["tp"], T["fp"], T["fn"])
    out["_overall"] = dict(T, precision=P, recall=R, f1=F,
                           det_accuracy=round(100 * T["tp"] / max(1, sum(T.values())), 2))
    n = sum(img_level.values())
    out["_image_level_crack"] = dict(img_level, n_images=n,
                                    accuracy=round(100 * (img_level["tp"] + img_level["tn"]) / n, 2))
    out["_confusion_matrix"] = {"labels": CLASSES + ["background"], "rows_gt_cols_pred": mat.tolist()}
    return out


def save_confusion(res, png, csv, title):
    import numpy as np, matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt
    labels = res["_confusion_matrix"]["labels"]; mat = np.array(res["_confusion_matrix"]["rows_gt_cols_pred"])
    rows = ["Actual_Class,Predicted_Class,Count"] + [f"{labels[i]},{labels[j]},{mat[i, j]}" for i in range(7) for j in range(7)]
    Path(csv).write_text("\n".join(rows) + "\n", encoding="utf-8")
    norm = mat / np.maximum(mat.sum(1, keepdims=True), 1)
    fig, axs = plt.subplots(1, 2, figsize=(17, 7.5))
    for ax, m, fmt, t in [(axs[0], mat, "d", "raw counts"), (axs[1], norm, ".2f", "row-normalized (per GT class)")]:
        ax.imshow(m, cmap="Blues")
        for i in range(7):
            for j in range(7):
                v = m[i, j]
                ax.text(j, i, format(v, fmt), ha="center", va="center", fontsize=9,
                        color="white" if v > m.max() * 0.6 else "black")
        ax.set_xticks(range(7)); ax.set_xticklabels(labels, rotation=45, ha="right")
        ax.set_yticks(range(7)); ax.set_yticklabels(labels)
        ax.set_xlabel("Predicted (background column = missed GT)"); ax.set_ylabel("Ground truth (background row = false positive)")
        ax.set_title(t)
    fig.suptitle(title); fig.tight_layout(); fig.savefig(png, dpi=150); plt.close(fig)


def calibrate(model, imgsz=512):
    data = load_gt("val")
    preds = {p.stem: predict(model, img, 0.005, imgsz) for p, img, _ in data}
    result = {}
    for cid in [2, 3, 4, 5]:
        best = (-1, None, None)
        sweep = []
        for th in TH_RANGE:
            tp = fp = fn = 0
            for p, _, gts in data:
                gc = [g["box"] for g in gts if g["cls"] == cid]
                pc = [d["box"] for d in preds[p.stem] if d["cls"] == cid and d["conf"] >= th]
                mg, mp = set(), set()
                for pi, pb in enumerate(pc):
                    bi, bg = 0.0, -1
                    for gi, gb in enumerate(gc):
                        if gi in mg:
                            continue
                        iou = box_iou(pb, gb)
                        if iou > bi:
                            bi, bg = iou, gi
                    if bi >= 0.25 and bg != -1:
                        mg.add(bg); mp.add(pi)
                tp += len(mg); fp += len(pc) - len(mp); fn += len(gc) - len(mg)
            P, R, F = prf(tp, fp, fn)
            sweep.append({"th": th, "tp": tp, "fp": fp, "fn": fn, "precision": P, "recall": R, "f1": F})
            if F > best[0]:
                best = (F, th, sweep[-1])
        result[CLASSES[cid]] = {"class_id": cid, "optimal_threshold": best[1], "val_metrics": best[2], "sweep": sweep}
    result["triangular_window"] = {"class_id": 0, "optimal_threshold": 0.25}
    result["najdi_wooden_door"] = {"class_id": 1, "optimal_threshold": 0.25}
    return result


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("mode", choices=["eval", "calib", "map"])
    ap.add_argument("--model", required=True)
    ap.add_argument("--split", default="test")
    ap.add_argument("--thresholds", default=None)
    ap.add_argument("--imgsz", type=int, default=512)
    ap.add_argument("--out", default=None)
    ap.add_argument("--cm", default=None, help="prefix for confusion matrix png/csv")
    ap.add_argument("--title", default="")
    a = ap.parse_args()
    m = YOLO(a.model)
    if a.mode == "map":
        y = Path(a.out).with_suffix(".yaml")
        y.write_text(f"path: {DATASET.as_posix()}\ntrain: images/train\nval: images/val\ntest: images/test\nnc: 6\nnames: {CLASSES}\n")
        v = m.val(data=str(y), split=a.split, imgsz=a.imgsz, device="cpu", verbose=False, plots=False)
        res = {"mAP50": round(float(v.box.map50) * 100, 2), "mAP50_95": round(float(v.box.map) * 100, 2), "per_class": {}}
        for i, c in enumerate(v.box.ap_class_index):
            res["per_class"][CLASSES[int(c)]] = {"AP50": round(float(v.box.ap50[i]) * 100, 2), "AP50_95": round(float(v.box.ap[i]) * 100, 2)}
        print(res)
    elif a.mode == "calib":
        res = calibrate(m, a.imgsz)
        for k, v in res.items():
            print(k, v["optimal_threshold"], v.get("val_metrics"))
    else:
        thr = dict(OFFICIAL_THRESHOLDS)
        if a.thresholds:
            j = json.loads(Path(a.thresholds).read_text())
            for v in j.values():
                thr[v["class_id"]] = v["optimal_threshold"]
        res = evaluate(m, a.split, thr, a.imgsz)
        if a.cm:
            save_confusion(res, a.cm + ".png", a.cm + ".csv", a.title)
        print("overall", res["_overall"]); print("image-level", res["_image_level_crack"])
        for k, v in res.items():
            if k.startswith("_"): continue
            print(f"{k:20s} th={v['threshold']:.3f} gt={v['gt']:3d} pred={v['pred']:3d} TP={v['tp']:3d} FP={v['fp']:3d} FN={v['fn']:3d} P={v['precision']:6.2f} R={v['recall']:6.2f} F1={v['f1']:6.2f} Acc={v['det_accuracy']:6.2f}")
    if a.out:
        Path(a.out).write_text(json.dumps(res, indent=2), encoding="utf-8")
