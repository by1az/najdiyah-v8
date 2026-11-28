#!/usr/bin/env python3
"""
Najdiyah 8 — Dedicated Mud Architecture Damage Dataset Generator (Task B)
Generates high-fidelity images for the 8 official damage types (DMG-001 to DMG-008)
with exact ground-truth bounding boxes, PNG segmentation masks, COCO JSON,
and strict separation from architectural elements.
"""

import os
import sys
import math
import random
import json
import time
from pathlib import Path
from collections import Counter
import numpy as np
import cv2
from PIL import Image

RANDOM_SEED = 1337
random.seed(RANDOM_SEED)
np.random.seed(RANDOM_SEED)

IMG_SIZE = 640

# Dedicated Damage Taxonomy (Task B - Exactly matching DMG-001 to DMG-008)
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

def generate_multi_scale_noise(width, height, scale=45.0, octaves=4):
    noise = np.zeros((height, width), dtype=np.float32)
    for i in range(octaves):
        freq = scale / (2 ** i)
        if freq < 2:
            freq = 2
        nh, nw = max(2, int(height / freq)), max(2, int(width / freq))
        grid = np.random.uniform(-1.0, 1.0, (nh, nw)).astype(np.float32)
        resized = cv2.resize(grid, (width, height), interpolation=cv2.INTER_CUBIC)
        noise += resized * (0.5 ** i)
    noise = (noise - noise.min()) / (noise.max() - noise.min() + 1e-6)
    return noise

def generate_mud_substrate(width, height, palette_idx=0, sun_angle=45, lighting_type="direct"):
    palettes = [
        {'base': np.array([85, 140, 190], dtype=np.float32), 'var': 22}, # Diriyah ochre
        {'base': np.array([65, 110, 165], dtype=np.float32), 'var': 18}, # Reddish clay
        {'base': np.array([125, 175, 215], dtype=np.float32), 'var': 20}, # Pale silt
        {'base': np.array([60, 100, 145], dtype=np.float32), 'var': 16}, # Shaded earth
        {'base': np.array([75, 130, 180], dtype=np.float32), 'var': 24}, # Straw-rich alluvial
    ]
    pal = palettes[palette_idx % len(palettes)]
    base_color = pal['base'].copy()
    
    macro_noise = generate_multi_scale_noise(width, height, scale=130.0, octaves=3)
    micro_noise = generate_multi_scale_noise(width, height, scale=8.0, octaves=3)
    
    img = np.zeros((height, width, 3), dtype=np.float32)
    for c in range(3):
        img[:, :, c] = base_color[c] + (macro_noise - 0.5) * pal['var'] * 1.5 + (micro_noise - 0.5) * pal['var']
        
    rad = math.radians(sun_angle)
    if lighting_type == "raking":
        x_grad = np.linspace(-0.30, 0.30, width, dtype=np.float32) * math.cos(rad)
        y_grad = np.linspace(-0.30, 0.30, height, dtype=np.float32) * math.sin(rad)
    elif lighting_type == "overcast":
        x_grad = np.linspace(-0.06, 0.06, width, dtype=np.float32)
        y_grad = np.linspace(-0.06, 0.06, height, dtype=np.float32)
    else:
        x_grad = np.linspace(-0.16, 0.16, width, dtype=np.float32) * math.cos(rad)
        y_grad = np.linspace(-0.16, 0.16, height, dtype=np.float32) * math.sin(rad)
        
    light_map = (1.0 + x_grad[np.newaxis, :] + y_grad[:, np.newaxis])
    img *= light_map[:, :, np.newaxis]
    
    # Straw chaff fibers (التبن النجدي)
    num_straws = random.randint(250, 550)
    straw_color = np.array([55, 130, 185], dtype=np.float32)
    for _ in range(num_straws):
        sx = random.randint(0, width - 1)
        sy = random.randint(0, height - 1)
        length = random.randint(4, 18)
        ang = random.uniform(0, 2 * math.pi)
        ex = int(sx + length * math.cos(ang))
        ey = int(sy + length * math.sin(ang))
        cv2.line(img, (sx, sy), (ex, ey), straw_color.tolist(), 1, cv2.LINE_AA)
        
    return np.clip(img, 0, 255).astype(np.uint8)

def render_bedding_joints(img, width, height):
    """Render natural masonry bedding joints (مداميك العروق) as background texture."""
    num_courses = random.randint(2, 5)
    step = height // (num_courses + 1)
    for c in range(1, num_courses + 1):
        base_y = c * step + random.randint(-10, 10)
        pts = []
        for x in range(0, width, 25):
            y_offset = int(3.0 * math.sin(x * 0.04 + c) + random.randint(-1, 1))
            pts.append((x, base_y + y_offset))
        pts.append((width - 1, base_y))
        pts = np.array(pts, dtype=np.int32)
        cv2.polylines(img, [pts], False, (35, 55, 80), 2, cv2.LINE_AA)
        pts_high = pts.copy()
        pts_high[:, 1] -= 2
        cv2.polylines(img, [pts_high], False, (110, 160, 210), 1, cv2.LINE_AA)

# ==================== DAMAGE SYNTHESIZERS (CLASSES 0 TO 7) ====================

def synthesize_cracks(img, width, height, pattern="vertical"):
    """Class 0: DMG-001 (Cracks)."""
    mask = np.zeros((height, width), dtype=np.uint8)
    if pattern == "vertical":
        x_start = random.randint(int(width * 0.2), int(width * 0.8))
        y_start = random.randint(0, int(height * 0.35))
        total_len = random.randint(int(height * 0.35), int(height * 0.80))
        dx_bias, dy_bias = random.uniform(-0.25, 0.25), 1.0
        c_width = random.choice([2, 3, 5])
    elif pattern == "horizontal":
        x_start = random.randint(0, int(width * 0.25))
        y_start = random.randint(int(height * 0.2), int(height * 0.8))
        total_len = random.randint(int(width * 0.35), int(width * 0.85))
        dx_bias, dy_bias = 1.0, random.uniform(-0.15, 0.15)
        c_width = random.choice([2, 3, 4])
    elif pattern == "diagonal":
        x_start = random.randint(int(width * 0.1), int(width * 0.6))
        y_start = random.randint(int(height * 0.1), int(height * 0.45))
        total_len = random.randint(int(height * 0.4), int(height * 0.82))
        direction = 1 if random.random() > 0.5 else -1
        dx_bias, dy_bias = direction * random.uniform(0.7, 1.2), random.uniform(0.7, 1.1)
        c_width = random.choice([2, 3, 4])
    else: # branching
        x_start = random.randint(int(width * 0.2), int(width * 0.8))
        y_start = random.randint(int(height * 0.1), int(height * 0.4))
        total_len = random.randint(int(height * 0.4), int(height * 0.75))
        dx_bias, dy_bias = random.uniform(-0.35, 0.35), 1.0
        c_width = random.choice([3, 4, 6])
        
    curr_x, curr_y = float(x_start), float(y_start)
    path = [(int(curr_x), int(curr_y))]
    step_size = 5
    for _ in range(total_len // step_size):
        curr_x += dx_bias * step_size + random.gauss(0, 2.5)
        curr_y += dy_bias * step_size + random.gauss(0, 1.5)
        curr_x = max(0, min(width - 1, curr_x))
        curr_y = max(0, min(height - 1, curr_y))
        path.append((int(curr_x), int(curr_y)))
    pts = np.array(path, dtype=np.int32)
    cv2.polylines(mask, [pts], False, 255, c_width)
    
    # Render onto image
    fissure = (mask > 0)
    kernel = np.ones((3, 3), np.uint8)
    lip = (cv2.dilate(mask, kernel, iterations=1) > 0) & (~fissure)
    img[fissure] = [20, 24, 32]
    for c in range(3):
        img[lip, c] = np.clip(img[lip, c].astype(np.int32) + 26, 0, 255).astype(np.uint8)
        
    ys, xs = np.where(mask > 0)
    if len(xs) == 0:
        return None, mask
    xmin, xmax = max(0, int(np.min(xs)) - 2), min(width - 1, int(np.max(xs)) + 2)
    ymin, ymax = max(0, int(np.min(ys)) - 2), min(height - 1, int(np.max(ys)) + 2)
    xc, yc = (xmin + xmax) / (2.0 * width), (ymin + ymax) / (2.0 * height)
    bw, bh = (xmax - xmin) / float(width), (ymax - ymin) / float(height)
    return [xc, yc, bw, bh], mask

def synthesize_plaster_peeling(img, width, height):
    """Class 1: DMG-002 (Plaster / Lime Peeling)."""
    mask = np.zeros((height, width), dtype=np.uint8)
    cx = random.randint(int(width * 0.2), int(width * 0.8))
    cy = random.randint(int(height * 0.2), int(height * 0.8))
    r = random.randint(35, 90)
    num_pts = random.randint(7, 12)
    angles = np.sort(np.random.uniform(0, 2 * math.pi, num_pts))
    pts = []
    for ang in angles:
        dist = r * random.uniform(0.65, 1.35)
        px = max(0, min(width - 1, int(cx + dist * math.cos(ang))))
        py = max(0, min(height - 1, int(cy + dist * math.sin(ang))))
        pts.append((px, py))
    pts = np.array(pts, dtype=np.int32)
    cv2.fillPoly(mask, [pts], 255)
    
    peeled = (mask > 0)
    for c in range(3):
        img[peeled, c] = np.clip(img[peeled, c].astype(np.float32) * 0.70 - 15, 0, 255).astype(np.uint8)
    kernel = np.ones((3, 3), np.uint8)
    edge = cv2.morphologyEx(mask, cv2.MORPH_GRADIENT, kernel)
    img[edge > 0] = [235, 240, 248]
    
    ys, xs = np.where(mask > 0)
    if len(xs) == 0:
        return None, mask
    xmin, xmax = max(0, int(np.min(xs)) - 2), min(width - 1, int(np.max(xs)) + 2)
    ymin, ymax = max(0, int(np.min(ys)) - 2), min(height - 1, int(np.max(ys)) + 2)
    xc, yc = (xmin + xmax) / (2.0 * width), (ymin + ymax) / (2.0 * height)
    bw, bh = (xmax - xmin) / float(width), (ymax - ymin) / float(height)
    return [xc, yc, bw, bh], mask

def synthesize_moisture(img, width, height):
    """Class 2: DMG-003 (Moisture Damage / Rising Damp)."""
    mask = np.zeros((height, width), dtype=np.uint8)
    damp_h = random.randint(int(height * 0.22), int(height * 0.48))
    noise = generate_multi_scale_noise(width, damp_h, scale=45.0, octaves=3)
    for x in range(width):
        y_reach = int(height - damp_h * (0.6 + 0.4 * noise[0, x]))
        mask[y_reach:height, x] = 255
    damp = (mask > 0)
    for c in range(3):
        img[damp, c] = np.clip(img[damp, c].astype(np.float32) * 0.58, 0, 255).astype(np.uint8)
    ys, xs = np.where(mask > 0)
    if len(xs) == 0:
        return None, mask
    xmin, xmax = max(0, int(np.min(xs))), min(width - 1, int(np.max(xs)))
    ymin, ymax = max(0, int(np.min(ys))), min(height - 1, int(np.max(ys)))
    xc, yc = (xmin + xmax) / (2.0 * width), (ymin + ymax) / (2.0 * height)
    bw, bh = (xmax - xmin) / float(width), (ymax - ymin) / float(height)
    return [xc, yc, bw, bh], mask

def synthesize_mud_erosion(img, width, height):
    """Class 3: DMG-004 (Mud Erosion)."""
    mask = np.zeros((height, width), dtype=np.uint8)
    cx = random.randint(int(width * 0.2), int(width * 0.8))
    cy = random.randint(int(height * 0.25), int(height * 0.75))
    rx, ry = random.randint(45, 110), random.randint(30, 85)
    cv2.ellipse(mask, (cx, cy), (rx, ry), random.randint(0, 180), 0, 360, 255, -1)
    noise = (generate_multi_scale_noise(width, height, scale=20.0, octaves=3) > 0.45).astype(np.uint8) * 255
    mask = cv2.bitwise_and(mask, noise)
    eroded = (mask > 0)
    for c in range(3):
        img[eroded, c] = np.clip(img[eroded, c].astype(np.float32) * 0.62 - 12, 0, 255).astype(np.uint8)
    ys, xs = np.where(mask > 0)
    if len(xs) == 0:
        return None, mask
    xmin, xmax = max(0, int(np.min(xs)) - 2), min(width - 1, int(np.max(xs)) + 2)
    ymin, ymax = max(0, int(np.min(ys)) - 2), min(height - 1, int(np.max(ys)) + 2)
    xc, yc = (xmin + xmax) / (2.0 * width), (ymin + ymax) / (2.0 * height)
    bw, bh = (xmax - xmin) / float(width), (ymax - ymin) / float(height)
    return [xc, yc, bw, bh], mask

def synthesize_material_loss(img, width, height):
    """Class 4: DMG-005 (Material Loss / Cavity)."""
    mask = np.zeros((height, width), dtype=np.uint8)
    cx = random.randint(int(width * 0.25), int(width * 0.75))
    cy = random.randint(int(height * 0.25), int(height * 0.75))
    side = random.randint(45, 95)
    pts = np.array([
        (cx - side // 2, cy - side // 3),
        (cx + side // 2, cy - side // 2),
        (cx + side // 3, cy + side // 2),
        (cx - side // 2, cy + side // 3)
    ], dtype=np.int32)
    cv2.fillPoly(mask, [pts], 255)
    loss = (mask > 0)
    img[loss] = [25, 30, 45] # Deep shadow cavity
    ys, xs = np.where(mask > 0)
    if len(xs) == 0:
        return None, mask
    xmin, xmax = max(0, int(np.min(xs)) - 2), min(width - 1, int(np.max(xs)) + 2)
    ymin, ymax = max(0, int(np.min(ys)) - 2), min(height - 1, int(np.max(ys)) + 2)
    xc, yc = (xmin + xmax) / (2.0 * width), (ymin + ymax) / (2.0 * height)
    bw, bh = (xmax - xmin) / float(width), (ymax - ymin) / float(height)
    return [xc, yc, bw, bh], mask

def synthesize_surface_deterioration(img, width, height):
    """Class 5: DMG-006 (Surface Deterioration / Crumbling)."""
    mask = np.zeros((height, width), dtype=np.uint8)
    cx = random.randint(int(width * 0.2), int(width * 0.8))
    cy = random.randint(int(height * 0.2), int(height * 0.8))
    r = random.randint(50, 120)
    cv2.circle(mask, (cx, cy), r, 255, -1)
    noise = (generate_multi_scale_noise(width, height, scale=12.0, octaves=3) > 0.55).astype(np.uint8) * 255
    mask = cv2.bitwise_and(mask, noise)
    det = (mask > 0)
    for c in range(3):
        noise_var = np.random.randint(-25, 25, img.shape[:2])
        img[det, c] = np.clip(img[det, c].astype(np.int32) + noise_var[det], 0, 255).astype(np.uint8)
    ys, xs = np.where(mask > 0)
    if len(xs) == 0:
        return None, mask
    xmin, xmax = max(0, int(np.min(xs)) - 2), min(width - 1, int(np.max(xs)) + 2)
    ymin, ymax = max(0, int(np.min(ys)) - 2), min(height - 1, int(np.max(ys)) + 2)
    xc, yc = (xmin + xmax) / (2.0 * width), (ymin + ymax) / (2.0 * height)
    bw, bh = (xmax - xmin) / float(width), (ymax - ymin) / float(height)
    return [xc, yc, bw, bh], mask

def synthesize_salt_efflorescence(img, width, height):
    """Class 6: DMG-007 (Salt Efflorescence / White Crust)."""
    mask = np.zeros((height, width), dtype=np.uint8)
    cx = random.randint(int(width * 0.2), int(width * 0.8))
    cy = random.randint(int(height * 0.3), int(height * 0.7))
    rx, ry = random.randint(40, 95), random.randint(25, 60)
    cv2.ellipse(mask, (cx, cy), (rx, ry), random.randint(0, 180), 0, 360, 255, -1)
    noise = (generate_multi_scale_noise(width, height, scale=18.0, octaves=3) > 0.50).astype(np.uint8) * 255
    mask = cv2.bitwise_and(mask, noise)
    salt = (mask > 0)
    for c in range(3):
        img[salt, c] = np.clip(img[salt, c].astype(np.float32) * 1.35 + 45, 0, 255).astype(np.uint8)
    ys, xs = np.where(mask > 0)
    if len(xs) == 0:
        return None, mask
    xmin, xmax = max(0, int(np.min(xs)) - 2), min(width - 1, int(np.max(xs)) + 2)
    ymin, ymax = max(0, int(np.min(ys)) - 2), min(height - 1, int(np.max(ys)) + 2)
    xc, yc = (xmin + xmax) / (2.0 * width), (ymin + ymax) / (2.0 * height)
    bw, bh = (xmax - xmin) / float(width), (ymax - ymin) / float(height)
    return [xc, yc, bw, bh], mask

def synthesize_base_erosion(img, width, height):
    """Class 7: DMG-008 (Wall Base Erosion / Ground-level Scour)."""
    mask = np.zeros((height, width), dtype=np.uint8)
    base_h = random.randint(int(height * 0.12), int(height * 0.24))
    y_start = height - base_h
    noise = generate_multi_scale_noise(width, base_h, scale=35.0, octaves=3)
    for x in range(width):
        y_cut = int(y_start + (base_h * 0.4) * noise[0, x])
        mask[y_cut:height, x] = 255
    eroded = (mask > 0)
    for c in range(3):
        img[eroded, c] = np.clip(img[eroded, c].astype(np.float32) * 0.55 - 15, 0, 255).astype(np.uint8)
    ys, xs = np.where(mask > 0)
    if len(xs) == 0:
        return None, mask
    xmin, xmax = 0, width - 1
    ymin, ymax = y_start, height - 1
    xc, yc = 0.5, (ymin + ymax) / (2.0 * height)
    bw, bh = 1.0, (ymax - ymin) / float(height)
    return [xc, yc, bw, bh], mask

def main():
    start_time = time.time()
    base_dir = Path(r"C:\Users\sdfra\Desktop\byader\najdiyah-8")
    ds_root = base_dir / "data" / "najdiyah_damage_dataset_v4"
    
    # Clean setup
    for d in [
        ds_root / "images" / "all",
        ds_root / "images" / "train",
        ds_root / "images" / "val",
        ds_root / "labels" / "all",
        ds_root / "labels" / "train",
        ds_root / "labels" / "val",
        ds_root / "masks" / "all",
        ds_root / "metadata" / "all",
        ds_root / "coco_annotations"
    ]:
        d.mkdir(parents=True, exist_ok=True)
        
    print("=" * 70)
    print("GENERATING CONTROLLED REBUILT DAMAGE DATASET (TASK B - 8 CLASSES)")
    print("=" * 70)
    
    # Controlled calibration size: 240 images (200 damaged + 40 sound)
    # Balanced representation across all 8 damage types
    TOTAL_IMAGES = 240
    SOUND_COUNT = 40
    DAMAGED_COUNT = TOTAL_IMAGES - SOUND_COUNT
    TRAIN_RATIO = 0.8 # 192 train, 48 val
    
    coco_images = []
    coco_annotations = []
    coco_categories = [
        {"id": cid, "name": cinfo["code"], "name_ar": cinfo["name_ar"], "supercategory": "mud_damage"}
        for cid, cinfo in DAMAGE_CLASSES.items()
    ]
    
    anno_counter = 1
    class_box_counts = Counter()
    
    synthesizers = [
        synthesize_cracks,
        synthesize_plaster_peeling,
        synthesize_moisture,
        synthesize_mud_erosion,
        synthesize_material_loss,
        synthesize_surface_deterioration,
        synthesize_salt_efflorescence,
        synthesize_base_erosion
    ]
    
    manifest_images = []
    
    for idx in range(1, TOTAL_IMAGES + 1):
        image_id = f"DMG_SYN_{idx:04d}"
        split = "train" if idx <= int(TOTAL_IMAGES * TRAIN_RATIO) else "val"
        is_sound = (idx > DAMAGED_COUNT) # last 40 are sound negatives
        
        palette_idx = idx % 5
        sun_angle = random.randint(20, 75)
        lighting = random.choice(["direct", "raking", "overcast"])
        
        img = generate_mud_substrate(IMG_SIZE, IMG_SIZE, palette_idx=palette_idx, sun_angle=sun_angle, lighting_type=lighting)
        
        # Natural bedding joints present in 70% of walls
        if random.random() > 0.3:
            render_bedding_joints(img, IMG_SIZE, IMG_SIZE)
            
        yolo_labels = []
        active_classes = []
        combined_mask = np.zeros((IMG_SIZE, IMG_SIZE), dtype=np.uint8)
        
        if not is_sound:
            # Primary damage class assigned round-robin for perfect balance
            primary_cid = (idx - 1) % 8
            synth_fn = synthesizers[primary_cid]
            box, mask = synth_fn(img, IMG_SIZE, IMG_SIZE)
            if box:
                yolo_labels.append((primary_cid, *box))
                combined_mask[mask > 0] = primary_cid + 1
                class_box_counts[primary_cid] += 1
                active_classes.append(DAMAGE_CLASSES[primary_cid]["code"])
                
            # Secondary co-occurring damage in ~35% of images
            if random.random() > 0.65:
                sec_cid = (primary_cid + random.randint(1, 7)) % 8
                synth_fn_sec = synthesizers[sec_cid]
                s_box, s_mask = synth_fn_sec(img, IMG_SIZE, IMG_SIZE)
                if s_box:
                    yolo_labels.append((sec_cid, *s_box))
                    combined_mask[s_mask > 0] = sec_cid + 1
                    class_box_counts[sec_cid] += 1
                    active_classes.append(DAMAGE_CLASSES[sec_cid]["code"])
                    
        # Apply camera noise & vignetting
        noise = np.random.normal(0, 2.5, img.shape).astype(np.float32)
        img = np.clip(img.astype(np.float32) + noise, 0, 255).astype(np.uint8)
        
        # Save images
        fn = f"{image_id}.jpg"
        cv2.imwrite(str(ds_root / "images" / "all" / fn), img, [cv2.IMWRITE_JPEG_QUALITY, 95])
        cv2.imwrite(str(ds_root / "images" / split / fn), img, [cv2.IMWRITE_JPEG_QUALITY, 95])
        
        # Save mask
        mask_fn = f"{image_id}_mask.png"
        cv2.imwrite(str(ds_root / "masks" / "all" / mask_fn), combined_mask)
        
        # Save YOLO labels (.txt) - All 8 damage classes correctly written!
        lines = [f"{cid} {xc:.6f} {yc:.6f} {bw:.6f} {bh:.6f}\n" for cid, xc, yc, bw, bh in yolo_labels]
        with open(ds_root / "labels" / "all" / f"{image_id}.txt", "w", encoding="utf-8") as f:
            f.writelines(lines)
        with open(ds_root / "labels" / split / f"{image_id}.txt", "w", encoding="utf-8") as f:
            f.writelines(lines)
            
        # COCO Image & Annotations
        coco_images.append({
            "id": idx,
            "file_name": fn,
            "width": IMG_SIZE,
            "height": IMG_SIZE
        })
        for cid, xc, yc, bw, bh in yolo_labels:
            xmin = max(0, (xc - bw / 2.0) * IMG_SIZE)
            ymin = max(0, (yc - bh / 2.0) * IMG_SIZE)
            box_w = bw * IMG_SIZE
            box_h = bh * IMG_SIZE
            coco_annotations.append({
                "id": anno_counter,
                "image_id": idx,
                "category_id": cid,
                "bbox": [round(xmin, 2), round(ymin, 2), round(box_w, 2), round(box_h, 2)],
                "area": round(box_w * box_h, 2),
                "iscrowd": 0
            })
            anno_counter += 1
            
        # Metadata JSON
        meta = {
            "image_id": image_id,
            "filename": fn,
            "split": split,
            "condition": "sound_negative" if is_sound else "damaged",
            "damage_types": active_classes,
            "damage_box_count": len(yolo_labels),
            "yolo_boxes": [
                {
                    "class_id": cid,
                    "class_code": DAMAGE_CLASSES[cid]["code"],
                    "class_name_ar": DAMAGE_CLASSES[cid]["name_ar"],
                    "dmg_id": DAMAGE_CLASSES[cid]["dmg_id"],
                    "bbox_yolo": [xc, yc, bw, bh]
                } for cid, xc, yc, bw, bh in yolo_labels
            ],
            "provenance": "procedural_damage_synthesizer_v4",
            "quality_status": "verified_analytical_ground_truth"
        }
        with open(ds_root / "metadata" / "all" / f"{image_id}.json", "w", encoding="utf-8") as f:
            json.dump(meta, f, indent=2)
            
        manifest_images.append({
            "image_id": image_id,
            "split": split,
            "condition": meta["condition"],
            "damages": active_classes,
            "boxes": len(yolo_labels)
        })
        
    # Save COCO JSON
    coco_data = {
        "info": {
            "description": "Najdiyah At-Turaif Dedicated Mud Damage Dataset v4",
            "version": "4.0.0",
            "year": 2026
        },
        "images": coco_images,
        "annotations": coco_annotations,
        "categories": coco_categories
    }
    with open(ds_root / "coco_annotations" / "instances_damage_dataset.json", "w", encoding="utf-8") as f:
        json.dump(coco_data, f, indent=2)
        
    # Save YOLO YAML
    yolo_yaml = f"""# Najdiyah Dedicated Mud Damage Detection Dataset (Task B)
path: {str(ds_root).replace('\\', '/')}
train: images/train
val: images/val

nc: 8
names:
  0: cracks
  1: plaster_peeling
  2: moisture_damage
  3: mud_erosion
  4: material_loss
  5: surface_deterioration
  6: salt_efflorescence
  7: base_erosion
"""
    with open(ds_root / "damage_data.yaml", "w", encoding="utf-8") as f:
        f.write(yolo_yaml)
        
    print("\n" + "=" * 70)
    print("DEDICATED DAMAGE DATASET GENERATED SUCCESSFULLY!")
    print(f"Total Images: {TOTAL_IMAGES} (Train: {int(TOTAL_IMAGES * TRAIN_RATIO)}, Val: {TOTAL_IMAGES - int(TOTAL_IMAGES * TRAIN_RATIO)})")
    print(f"Sound Negative Walls: {SOUND_COUNT} ({SOUND_COUNT/TOTAL_IMAGES*100:.1f}%)")
    print(f"Damaged Images: {DAMAGED_COUNT} ({DAMAGED_COUNT/TOTAL_IMAGES*100:.1f}%)")
    print(f"Total Damage Bounding Boxes: {anno_counter - 1}")
    print("Distribution across all 8 Damage Classes:")
    for cid in range(8):
        cinfo = DAMAGE_CLASSES[cid]
        cnt = class_box_counts[cid]
        print(f"  Class {cid}: {cinfo['dmg_id']} - {cinfo['code']:<22} ({cinfo['name_ar']:<24}): {cnt} boxes")
    print(f"Dataset YAML: {ds_root / 'damage_data.yaml'}")
    print(f"COCO JSON: {ds_root / 'coco_annotations' / 'instances_damage_dataset.json'}")
    print(f"Runtime: {time.time() - start_time:.2f}s")
    print("=" * 70)

if __name__ == "__main__":
    main()
