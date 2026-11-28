"""
Najdiyah V5 - procedural crack synthesis on REAL TRAIN-SPLIT backgrounds only.

Output: data/najdiyah_crack_synth_v5/
  images/train/*.jpg, labels/train/*.txt (YOLO polygons; every line is a polygon,
  existing GT boxes of the background image are carried over as 4-point polygons)
  images/val -> real val split is referenced by yaml, nothing is copied from test.
  masks/train/*.png  (instance id mask of rendered cracks)
  qa_samples/*.jpg   (20 images with drawn labels)
  manifest.json

Blind-test images are never read: the script only lists images/train of the
task3 dataset and asserts no stem overlaps with images/test or images/val.
"""
import json, math, random, shutil
from pathlib import Path
import cv2
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "data" / "backups" / "dataset_pre_expansion_backup" / "task3_yolo_element_detection"
OUT = ROOT / "data" / "najdiyah_crack_synth_v5"
N_SYNTH = int(__import__("os").environ.get("N_SYNTH", 1600))
AUG_COPIES = 4
CRACK = 5
rng = random.Random(2026)
nrng = np.random.default_rng(2026)


def read_labels(p, w, h):
    out = []
    if p.exists():
        for line in p.read_text().split("\n"):
            if line.strip():
                v = line.split(); c = int(v[0]); cx, cy, bw, bh = map(float, v[1:5])
                out.append((c, np.array([[cx-bw/2, cy-bh/2], [cx+bw/2, cy-bh/2], [cx+bw/2, cy+bh/2], [cx-bw/2, cy+bh/2]]) * [w, h]))
    return out


def mud_mask(img):
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    m = ((hsv[..., 0] >= 5) & (hsv[..., 0] <= 28) & (hsv[..., 1] >= 35) & (hsv[..., 1] <= 210) & (hsv[..., 2] >= 70)).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8))
    return m


# ---------------------------------------------------------------- geometry
def random_walk(start, angle, length, step, wiggle):
    """jagged random walk: persistent heading + high-frequency zig-zag + rare kinks"""
    pts = [np.array(start, float)]
    a = angle
    n = max(3, int(length / step))
    for _ in range(n):
        a += rng.gauss(0, wiggle)
        if rng.random() < 0.04:
            a += rng.choice([-1, 1]) * rng.uniform(0.4, 0.9)   # sharp kink (brick edge)
        a = 0.88 * a + 0.12 * angle
        nxt = pts[-1] + step * np.array([math.cos(a), math.sin(a)])
        perp = np.array([-math.sin(a), math.cos(a)])
        pts.append(nxt + perp * rng.gauss(0, 0.45 * step))
    return np.array(pts)


def crack_tree(start, angle, length, width, depth=0):
    """returns list of (points, widths, opacity) segments: fractal branching random walk"""
    step = rng.uniform(1.8, 3.2)
    pts = random_walk(start, angle, length, step, rng.uniform(0.2, 0.5))
    n = len(pts)
    t = np.linspace(0, 1, n)
    taper = np.minimum(1.0, (1 - t) * 1.6) * np.minimum(1.0, 0.35 + t * 4) if depth == 0 else (1 - 0.8 * t)
    wn = cv2.GaussianBlur(nrng.normal(0, 1, (n, 1)).astype(np.float32), (1, 9), 0).ravel()
    prof = width * taper * np.clip(1 + 0.45 * wn, 0.35, 1.8)
    op = np.clip(0.8 + 0.35 * cv2.GaussianBlur(nrng.normal(0, 1, (n, 1)).astype(np.float32), (1, 15), 0).ravel(), 0.35, 1.0)
    segs = [(pts, np.maximum(prof, 0.5), op)]
    if depth < 3:
        nb = rng.choice([0, 1, 1, 2, 2, 3]) if depth == 0 else rng.choice([0, 0, 1, 1, 2])
        for _ in range(nb):
            i = rng.randint(int(n * 0.15), max(int(n * 0.15) + 1, n - 2))
            da = rng.choice([-1, 1]) * rng.uniform(0.35, 1.1)
            segs += crack_tree(pts[i], angle + da, length * rng.uniform(0.2, 0.55), prof[i] * rng.uniform(0.45, 0.8), depth + 1)
    return segs


def rasterize(segs, shape, ss=2, min_w=None):
    h, w = shape
    m = np.zeros((h * ss, w * ss), np.uint8)
    for pts, wid, op in segs:
        for k in range(len(pts) - 1):
            th = wid[k] if min_w is None else max(wid[k], min_w)
            val = 255 if min_w is not None else int(255 * op[k])
            p1 = tuple(int(v) for v in (pts[k] * ss)); p2 = tuple(int(v) for v in (pts[k+1] * ss))
            cv2.line(m, p1, p2, val, max(1, int(round(th * ss))), cv2.LINE_AA)
    return cv2.resize(m, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255.0


def render_crack(img, segs):
    h, w = img.shape[:2]
    core = rasterize(segs, (h, w))
    # ragged edges: modulate with noise
    noise = cv2.GaussianBlur(nrng.random((h, w)).astype(np.float32), (0, 0), 1.2)
    core = np.clip(core * (0.7 + 0.6 * noise), 0, 1)
    core = cv2.GaussianBlur(core, (0, 0), rng.uniform(0.4, 0.9))
    halo = cv2.GaussianBlur(core, (0, 0), rng.uniform(1.5, 3.0))
    # shadow on one edge, highlight on the other (light from a random direction)
    la = rng.uniform(0, 2 * math.pi); d = rng.uniform(1.0, 2.2)
    M = np.float32([[1, 0, d * math.cos(la)], [0, 1, d * math.sin(la)]])
    shadow = np.clip(cv2.warpAffine(core, M, (w, h)) - core, 0, 1)
    M2 = np.float32([[1, 0, -d * math.cos(la)], [0, 1, -d * math.sin(la)]])
    hi = np.clip(cv2.warpAffine(core, M2, (w, h)) - core, 0, 1)
    f = img.astype(np.float32)
    local = cv2.GaussianBlur(f, (0, 0), 6)
    dark = rng.uniform(0.2, 0.55)
    crack_col = local * dark * np.array([rng.uniform(0.7, 0.9), rng.uniform(0.85, 0.97), 1.0], np.float32)
    a = core[..., None]
    f = f * (1 - a) + crack_col * a
    f *= (1 - 0.25 * halo[..., None] * rng.uniform(0.4, 1.0))
    f *= (1 - 0.35 * shadow[..., None])
    f *= (1 + 0.12 * hi[..., None])
    return np.clip(f, 0, 255), core


def label_mask(segs, shape):
    m = (rasterize(segs, shape, ss=1, min_w=2.0) > 0.25).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
    return m


def mask_to_polygon(m):
    cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    if not cs:
        return None
    if len(cs) > 1:  # should not happen (tree is connected); merge components via closing
        m = cv2.dilate(m, np.ones((5, 5), np.uint8))
        cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_NONE)
    c = max(cs, key=cv2.contourArea)
    c = cv2.approxPolyDP(c, 0.8, True).reshape(-1, 2)
    return c.astype(np.float32) if len(c) >= 3 else None


# ---------------------------------------------------------------- photometric / geometric
def jitter(img):
    f = img.astype(np.float32)
    hsv = cv2.cvtColor(np.clip(f, 0, 255).astype(np.uint8), cv2.COLOR_BGR2HSV).astype(np.float32)
    hsv[..., 0] = (hsv[..., 0] + rng.uniform(-4, 4)) % 180
    hsv[..., 1] *= rng.uniform(0.75, 1.25)
    hsv[..., 2] = hsv[..., 2] * rng.uniform(0.75, 1.2) + rng.uniform(-12, 12)
    return cv2.cvtColor(np.clip(hsv, 0, 255).astype(np.uint8), cv2.COLOR_HSV2BGR)


def finish(img):
    f = img.astype(np.float32)
    if rng.random() < 0.6:
        f = cv2.GaussianBlur(f, (0, 0), rng.uniform(0.3, 0.8))
    f += nrng.normal(0, rng.uniform(1.5, 5.0), f.shape).astype(np.float32)
    return np.clip(f, 0, 255).astype(np.uint8)


def geo_transform(img, polys, out=640, mode="full"):
    """random crop (mode crop) + flip + mild perspective; polys = list of (cls, Nx2 px)"""
    h, w = img.shape[:2]
    if mode == "crop":
        s = rng.uniform(0.45, 0.8)
        cw, ch = int(w * s), int(h * s)
        x0, y0 = rng.randint(0, w - cw), rng.randint(0, h - ch)
        src = np.float32([[x0, y0], [x0+cw, y0], [x0+cw, y0+ch], [x0, y0+ch]])
    else:
        src = np.float32([[0, 0], [w, 0], [w, h], [0, h]])
    j = 0.04 * out
    dst = np.float32([[0, 0], [out, 0], [out, out], [0, out]]) + nrng.uniform(-j, j, (4, 2)).astype(np.float32)
    if rng.random() < 0.5:
        dst = dst[[1, 0, 3, 2]].copy(); dst[:, 0] = dst[:, 0]  # horizontal flip by corner swap
    M = cv2.getPerspectiveTransform(src, dst)
    warped = cv2.warpPerspective(img, M, (out, out), borderMode=cv2.BORDER_REFLECT_101)
    res = []
    for c, p in polys:
        q = cv2.perspectiveTransform(p.reshape(-1, 1, 2).astype(np.float32), M).reshape(-1, 2)
        area0 = cv2.contourArea(q) if len(q) > 2 else 0
        qc = np.clip(q, 0, out - 1)
        # visibility check by bbox overlap
        x1, y1 = q.min(0); x2, y2 = q.max(0)
        cx1, cy1 = qc.min(0); cx2, cy2 = qc.max(0)
        full = max(1e-6, (x2-x1)*(y2-y1)); vis = max(0, cx2-cx1)*max(0, cy2-cy1)
        if vis / full >= 0.4 and (cx2-cx1) >= 4 and (cy2-cy1) >= 4:
            res.append((c, qc))
    return warped, res, M


def write_label(path, polys, size=640):
    lines = []
    for c, p in polys:
        coords = " ".join(f"{v:.5f}" for v in (p / size).clip(0, 1).ravel())
        lines.append(f"{c} {coords}")
    path.write_text("\n".join(lines) + ("\n" if lines else ""))


def draw_qa(img, polys):
    im = img.copy()
    col = {2: (255, 0, 0), 3: (0, 255, 0), 4: (255, 0, 255), 5: (0, 0, 255)}
    for c, p in polys:
        cv2.polylines(im, [p.astype(np.int32)], True, col.get(c, (0, 255, 255)), 1)
        x1, y1 = p.min(0).astype(int); x2, y2 = p.max(0).astype(int)
        if c == CRACK:
            cv2.rectangle(im, (x1, y1), (x2, y2), (0, 255, 255), 1)
    return im


def main():
    train = sorted((SRC / "images" / "train").glob("*.jpg"))
    blocked = {p.stem for s in ("test", "val") for p in (SRC / "images" / s).glob("*.jpg")}
    assert not ({p.stem for p in train} & blocked), "train/val/test overlap"
    if OUT.exists():
        shutil.rmtree(OUT)
    for d in ("images/train", "labels/train", "masks/train", "qa_samples"):
        (OUT / d).mkdir(parents=True, exist_ok=True)

    # background pool: train images with enough mud-wall pixels
    pool = []
    for p in train:
        img = cv2.imread(str(p)); mm = mud_mask(img)
        if mm.mean() >= 0.35:
            pool.append((p, img, mm))
    print(f"train images: {len(train)}, mud-wall backgrounds: {len(pool)}")

    stats = {"synthetic_images": 0, "synthetic_cracks": 0, "carried_gt": 0, "aug_copies": 0, "real_originals": 0}
    qa_done = 0
    for i in range(N_SYNTH):
        p, img, mm = rng.choice(pool)
        h, w = img.shape[:2]
        base = jitter(img)
        polys = [(c, q) for c, q in read_labels(SRC / "labels" / "train" / f"{p.stem}.txt", w, h)]
        stats["carried_gt"] += len(polys)
        inst = np.zeros((h, w), np.uint8)
        ys, xs = np.nonzero(mm)
        n_cr = rng.choice([1, 1, 2, 2, 2, 3, 3, 4])
        f = base.astype(np.float32); added = 0
        for k in range(n_cr):
            j = rng.randrange(len(xs)); start = (xs[j], ys[j])
            orient = rng.random()
            if orient < 0.4:   ang = rng.uniform(-0.35, 0.35) + math.pi / 2 * rng.choice([1, -1])  # vertical settlement
            elif orient < 0.7: ang = rng.choice([1, -1]) * rng.uniform(0.5, 1.1) + rng.choice([0, math.pi])  # diagonal shear
            else:              ang = rng.uniform(-0.25, 0.25) + rng.choice([0, math.pi])  # horizontal
            length = rng.uniform(60, 380); width = rng.uniform(1.0, 4.5) if rng.random() < 0.85 else rng.uniform(4.5, 7.0)
            segs = crack_tree(start, ang, length, width)
            lm = label_mask(segs, (h, w)) & (mm | (cv2.dilate(mm, np.ones((15, 15), np.uint8))))
            if lm.sum() < 40:
                continue
            poly = mask_to_polygon(lm)
            if poly is None:
                continue
            f, _ = render_crack(np.clip(f, 0, 255).astype(np.uint8), segs)
            inst[lm > 0] = k + 1
            polys.append((-1, poly)); added += 1  # -1 = synthetic crack marker, re-derived from warped mask below
        if added == 0:
            continue
        mode = "crop" if rng.random() < 0.35 else "full"
        out, tp, M = geo_transform(np.clip(f, 0, 255).astype(np.uint8), polys, 640, mode)
        inst_w = cv2.warpPerspective(inst, M, (640, 640), flags=cv2.INTER_NEAREST)
        # re-derive crack polygons from the warped instance mask (exact w.r.t. final pixels)
        tp = [(c, q) for c, q in tp if c != -1]  # keep carried real GT (incl. real crack boxes)
        for k in range(1, inst_w.max() + 1):
            m = (inst_w == k).astype(np.uint8)
            if m.sum() >= 30:
                q = mask_to_polygon(m)
                if q is not None and np.ptp(q[:, 0]) >= 4 and np.ptp(q[:, 1]) >= 4:
                    tp.append((CRACK, q)); stats["synthetic_cracks"] += 1
        out = finish(out)
        stem = f"synth_{i:05d}_{p.stem}"
        cv2.imwrite(str(OUT / "images" / "train" / f"{stem}.jpg"), out, [cv2.IMWRITE_JPEG_QUALITY, rng.randint(80, 95)])
        cv2.imwrite(str(OUT / "masks" / "train" / f"{stem}.png"), inst_w)
        write_label(OUT / "labels" / "train" / f"{stem}.txt", tp)
        stats["synthetic_images"] += 1
        if qa_done < 20 and i % 7 == 0:
            cv2.imwrite(str(OUT / "qa_samples" / f"{stem}.jpg"), np.hstack([out, draw_qa(out, tp)]))
            qa_done += 1

    # real train originals + classic augmentation copies of real crack images
    for p in train:
        img = cv2.imread(str(p)); h, w = img.shape[:2]
        lp = SRC / "labels" / "train" / f"{p.stem}.txt"
        shutil.copy(p, OUT / "images" / "train" / p.name)
        if lp.exists():
            shutil.copy(lp, OUT / "labels" / "train" / lp.name)
        stats["real_originals"] += 1
        polys = read_labels(lp, w, h)
        if not any(c == CRACK for c, _ in polys):
            continue
        for k in range(AUG_COPIES):
            out, tp, _ = geo_transform(jitter(img), polys, 640, "crop" if rng.random() < 0.3 else "full")
            out = finish(out)
            stem = f"aug{k}_{p.stem}"
            cv2.imwrite(str(OUT / "images" / "train" / f"{stem}.jpg"), out, [cv2.IMWRITE_JPEG_QUALITY, 92])
            write_label(OUT / "labels" / "train" / f"{stem}.txt", tp)
            stats["aug_copies"] += 1

    yaml = f"""# Najdiyah V5 crack fine-tuning set (real train + augmented real + procedural cracks)
# val/test point to the untouched real task3 splits
path: {OUT.as_posix()}
train: images/train
val: {(SRC / 'images' / 'val').as_posix()}
test: {(SRC / 'images' / 'test').as_posix()}
nc: 6
names:
  0: triangular_window
  1: najdi_wooden_door
  2: stone_foundation
  3: crenel_battlement
  4: gypsum_decor
  5: structural_crack
"""
    (OUT / "crack_synth_v5.yaml").write_text(yaml, encoding="utf-8")
    stats["background_pool_images"] = len(pool)
    stats["total_train_images"] = len(list((OUT / "images" / "train").glob("*.jpg")))
    (OUT / "manifest.json").write_text(json.dumps(stats, indent=2))
    print(stats)


if __name__ == "__main__":
    main()
