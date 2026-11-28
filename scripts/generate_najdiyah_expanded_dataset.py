#!/usr/bin/env python3
"""
Najdiyah 8 — Procedural High-Fidelity Synthetic Dataset Generator
Generates 1,000 diverse, physically-grounded images of Najdi mud architecture
(At-Turaif District, Diriyah) with exact mathematical ground-truth bounding boxes,
segmentation masks, COCO annotations, and metadata.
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

# Fixed random seed for deterministic reproducibility
RANDOM_SEED = 42
random.seed(RANDOM_SEED)
np.random.seed(RANDOM_SEED)

IMG_SIZE = 640

# YOLO Class Mapping (Matches BASEERAH Model Checkpoints)
YOLO_CLASSES = {
    0: "triangular_window",
    1: "najdi_wooden_door",
    2: "stone_foundation",
    3: "crenel_battlement",
    4: "gypsum_decor",
    5: "structural_crack"
}

# Damage Taxonomy Mapping (User-Provided DMG Schema)
DAMAGE_TAXONOMY = {
    "DMG-001": {"code": "cracks", "name_ar": "التشققات والشروخ", "yolo_class": 5},
    "DMG-002": {"code": "plaster_peeling", "name_ar": "تقشر النورة أو اللياسة", "yolo_class": None},
    "DMG-003": {"code": "moisture_damage", "name_ar": "أضرار الرطوبة", "yolo_class": None},
    "DMG-004": {"code": "mud_erosion", "name_ar": "التعرية الطينية", "yolo_class": None},
    "DMG-005": {"code": "material_loss", "name_ar": "فقدان أجزاء من الجدار", "yolo_class": None},
    "DMG-006": {"code": "surface_deterioration", "name_ar": "تدهور أو تآكل السطح", "yolo_class": None},
    "DMG-007": {"code": "salt_efflorescence", "name_ar": "التزهير أو التملح", "yolo_class": None},
    "DMG-008": {"code": "base_erosion", "name_ar": "تآكل قاعدة الجدار", "yolo_class": 2}
}

def generate_multi_octave_noise(width, height, scale=40.0, octaves=4):
    """Procedural multi-octave value noise for organic mud textures."""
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

def generate_base_mud_wall(width, height, palette_idx=0, sun_angle=45, lighting_type="direct"):
    """
    Synthesize authentic sun-baked mud wall with alluvial clay tones,
    straw chaff fiber inclusions, and hand-rendered plaster surface variations.
    """
    palettes = [
        # At-Turaif warm ochre (Diriyah alluvial clay)
        {'base': np.array([85, 140, 190], dtype=np.float32), 'var': 24},
        # Weathered desert red clay
        {'base': np.array([65, 110, 165], dtype=np.float32), 'var': 20},
        # Pale sun-bleached alluvial silt
        {'base': np.array([125, 175, 215], dtype=np.float32), 'var': 22},
        # Deep shaded clay
        {'base': np.array([60, 100, 145], dtype=np.float32), 'var': 18},
        # Golden clay with high straw density
        {'base': np.array([75, 135, 185], dtype=np.float32), 'var': 25},
    ]
    pal = palettes[palette_idx % len(palettes)]
    base_color = pal['base'].copy()
    
    # Plaster undulation & granular mud texture
    macro_noise = generate_multi_octave_noise(width, height, scale=140.0, octaves=3)
    micro_noise = generate_multi_octave_noise(width, height, scale=10.0, octaves=3)
    
    img = np.zeros((height, width, 3), dtype=np.float32)
    for c in range(3):
        img[:, :, c] = base_color[c] + (macro_noise - 0.5) * pal['var'] * 1.6 + (micro_noise - 0.5) * pal['var']
        
    # Directional sun lighting
    rad = math.radians(sun_angle)
    if lighting_type == "raking":
        # Strong relief lighting
        x_grad = np.linspace(-0.35, 0.35, width, dtype=np.float32) * math.cos(rad)
        y_grad = np.linspace(-0.35, 0.35, height, dtype=np.float32) * math.sin(rad)
    elif lighting_type == "overcast":
        # Diffuse skylight
        x_grad = np.linspace(-0.05, 0.05, width, dtype=np.float32)
        y_grad = np.linspace(-0.08, 0.08, height, dtype=np.float32)
    else: # direct sun
        x_grad = np.linspace(-0.18, 0.18, width, dtype=np.float32) * math.cos(rad)
        y_grad = np.linspace(-0.18, 0.18, height, dtype=np.float32) * math.sin(rad)
        
    light_map = (1.0 + x_grad[np.newaxis, :] + y_grad[:, np.newaxis])
    img *= light_map[:, :, np.newaxis]
    
    # Straw & Chaff fibers (التبن النجدي)
    num_straws = random.randint(200, 600)
    straw_color = np.array([55, 130, 185], dtype=np.float32)
    for _ in range(num_straws):
        sx = random.randint(0, width - 1)
        sy = random.randint(0, height - 1)
        length = random.randint(4, 20)
        angle = random.uniform(0, 2 * math.pi)
        ex = int(sx + length * math.cos(angle))
        ey = int(sy + length * math.sin(angle))
        cv2.line(img, (sx, sy), (ex, ey), straw_color.tolist(), 1, cv2.LINE_AA)
        
    return np.clip(img, 0, 255).astype(np.uint8)

def add_bedding_joints(img, width, height):
    """
    Render traditional Najdi coursed mud bedding joints (مداميك العروق).
    Natural structural feature - NOT a defect.
    """
    num_courses = random.randint(2, 6)
    step = height // (num_courses + 1)
    joint_data = []
    for c in range(1, num_courses + 1):
        base_y = c * step + random.randint(-12, 12)
        pts = []
        for x in range(0, width, 25):
            y_offset = int(3.5 * math.sin(x * 0.04 + c) + random.randint(-2, 2))
            pts.append((x, base_y + y_offset))
        pts.append((width - 1, base_y))
        pts = np.array(pts, dtype=np.int32)
        # Dark compaction seam
        cv2.polylines(img, [pts], False, (35, 55, 80), 2, cv2.LINE_AA)
        # Highlight ridge
        pts_high = pts.copy()
        pts_high[:, 1] -= 2
        cv2.polylines(img, [pts_high], False, (115, 165, 215), 1, cv2.LINE_AA)
        joint_data.append(base_y)
    return joint_data

def synthesize_stone_foundation(img, width, height):
    """
    Synthesize limestone ashlar / rubble masonry foundation at the base of the wall.
    YOLO Class: 2 (stone_foundation).
    Returns: bbox_yolo, mask
    """
    foundation_height = random.randint(int(height * 0.18), int(height * 0.35))
    y_start = height - foundation_height
    mask = np.zeros((height, width), dtype=np.uint8)
    mask[y_start:height, :] = 255
    
    # Limestone color palette (greyish-cream with mineral variation)
    stone_base = np.array([140, 165, 185], dtype=np.float32)
    stone_noise = generate_multi_octave_noise(width, foundation_height, scale=20.0, octaves=3)
    
    for c in range(3):
        img[y_start:height, :, c] = np.clip(stone_base[c] + (stone_noise - 0.5) * 45, 0, 255)
        
    # Draw individual limestone ashlar blocks & mortar joints
    num_rows = random.randint(2, 4)
    row_height = foundation_height // num_rows
    for r in range(num_rows):
        ry = y_start + r * row_height
        # Horizontal mortar line
        cv2.line(img, (0, ry), (width, ry), (60, 75, 90), 2, cv2.LINE_AA)
        # Vertical mortar joints
        x = random.randint(15, 45)
        while x < width:
            block_w = random.randint(40, 95)
            next_x = min(width, x + block_w)
            cv2.line(img, (next_x, ry), (next_x, ry + row_height), (60, 75, 90), 2, cv2.LINE_AA)
            # Internal stone texture highlight
            cv2.rectangle(img, (x + 2, ry + 2), (next_x - 2, ry + row_height - 2), (160, 185, 205), 1)
            x = next_x
            
    # Calculate exact YOLO bbox
    xc = 0.5
    yc = (y_start + height) / (2.0 * height)
    bw = 1.0
    bh = foundation_height / float(height)
    return [xc, yc, bw, bh], mask

def synthesize_crenel_battlements(img, width, height):
    """
    Synthesize stepped triangular or rectangular battlements (شرفات الطريف المسننة).
    YOLO Class: 3 (crenel_battlement).
    Returns: list of bboxes, mask
    """
    crenel_height = random.randint(int(height * 0.12), int(height * 0.22))
    num_crenels = random.randint(3, 6)
    crenel_w = width // (num_crenels * 2)
    mask = np.zeros((height, width), dtype=np.uint8)
    bboxes = []
    
    sky_color = (210, 180, 140) if random.random() > 0.5 else (225, 205, 170)
    
    for i in range(num_crenels):
        cx = i * 2 * crenel_w + crenel_w // 2
        # Carve sky void between crenels
        void_start_x = cx + crenel_w
        void_end_x = min(width, void_start_x + crenel_w)
        img[0:crenel_height, void_start_x:void_end_x] = sky_color
        
        # Mark crenel mask
        c_end_x = min(width, cx + crenel_w)
        mask[0:crenel_height, cx:c_end_x] = 255
        
        # Exact YOLO bbox
        xc = (cx + c_end_x) / (2.0 * width)
        yc = (crenel_height) / (2.0 * height)
        bw = (c_end_x - cx) / float(width)
        bh = crenel_height / float(height)
        bboxes.append([xc, yc, bw, bh])
        
    return bboxes, mask

def synthesize_triangular_window(img, width, height):
    """
    Synthesize authentic Najdi triangular ventilation window (الفرجات المثلثية).
    YOLO Class: 0 (triangular_window).
    Returns: bbox_yolo, mask
    """
    mask = np.zeros((height, width), dtype=np.uint8)
    base_size = random.randint(35, 75)
    center_x = random.randint(int(width * 0.2), int(width * 0.8))
    center_y = random.randint(int(height * 0.2), int(height * 0.55))
    
    pt1 = (center_x, center_y - base_size // 2)
    pt2 = (center_x - base_size // 2, center_y + base_size // 2)
    pt3 = (center_x + base_size // 2, center_y + base_size // 2)
    pts = np.array([pt1, pt2, pt3], dtype=np.int32)
    
    # White gypsum border around window
    cv2.polylines(img, [pts], True, (240, 240, 245), 4, cv2.LINE_AA)
    # Dark aperture interior
    cv2.fillPoly(img, [pts], (25, 25, 30))
    cv2.fillPoly(mask, [pts], 255)
    
    xmin = min(pt1[0], pt2[0], pt3[0]) - 2
    xmax = max(pt1[0], pt2[0], pt3[0]) + 2
    ymin = min(pt1[1], pt2[1], pt3[1]) - 2
    ymax = max(pt1[1], pt2[1], pt3[1]) + 2
    
    xc = (xmin + xmax) / (2.0 * width)
    yc = (ymin + ymax) / (2.0 * height)
    bw = (xmax - xmin) / float(width)
    bh = (ymax - ymin) / float(height)
    return [xc, yc, bw, bh], mask

def synthesize_gypsum_decor(img, width, height):
    """
    Synthesize decorative gypsum band (حليات وزخارف جصية بيضاء).
    YOLO Class: 4 (gypsum_decor).
    Returns: bbox_yolo, mask
    """
    mask = np.zeros((height, width), dtype=np.uint8)
    band_y = random.randint(int(height * 0.15), int(height * 0.45))
    band_h = random.randint(25, 55)
    band_w = random.randint(int(width * 0.35), int(width * 0.85))
    band_x = random.randint(int(width * 0.05), width - band_w - 10)
    
    # Gypsum base rectangle
    sub = img[band_y:band_y + band_h, band_x:band_x + band_w]
    gypsum_white = np.array([235, 240, 245], dtype=np.uint8)
    cv2.rectangle(img, (band_x, band_y), (band_x + band_w, band_y + band_h), (235, 240, 245), -1)
    
    # Carved chevron / triangular relief patterns
    triangle_w = 20
    for tx in range(band_x + 5, band_x + band_w - 20, triangle_w):
        pts = np.array([
            (tx, band_y + band_h - 5),
            (tx + triangle_w // 2, band_y + 5),
            (tx + triangle_w, band_y + band_h - 5)
        ], dtype=np.int32)
        cv2.polylines(img, [pts], True, (160, 165, 175), 2, cv2.LINE_AA)
        
    mask[band_y:band_y + band_h, band_x:band_x + band_w] = 255
    xc = (band_x + band_w / 2.0) / width
    yc = (band_y + band_h / 2.0) / height
    bw = band_w / float(width)
    bh = band_h / float(height)
    return [xc, yc, bw, bh], mask

def synthesize_wooden_door(img, width, height):
    """
    Synthesize traditional Najdi carved wooden door with tamarisk lintel.
    YOLO Class: 1 (najdi_wooden_door).
    Returns: bbox_yolo, mask
    """
    door_w = random.randint(int(width * 0.22), int(width * 0.38))
    door_h = random.randint(int(height * 0.45), int(height * 0.70))
    door_x = random.randint(int(width * 0.1), width - door_w - 20)
    door_y = height - door_h
    mask = np.zeros((height, width), dtype=np.uint8)
    
    # Tamarisk dark wood color (brown/dark bronze with grain)
    wood_color = (25, 45, 70) # BGR
    cv2.rectangle(img, (door_x, door_y), (door_x + door_w, height), wood_color, -1)
    
    # Lintel beam (أعتاب الأثل)
    lintel_h = 22
    cv2.rectangle(img, (door_x - 15, door_y - lintel_h), (door_x + door_w + 15, door_y), (15, 30, 50), -1)
    
    # Decorative iron stud nails and frame
    cv2.rectangle(img, (door_x + 5, door_y + 5), (door_x + door_w - 5, height - 5), (45, 65, 95), 2)
    for sy in range(door_y + 20, height - 20, 35):
        for sx in [door_x + 18, door_x + door_w // 2, door_x + door_w - 18]:
            cv2.circle(img, (sx, sy), 3, (15, 15, 20), -1)
            cv2.circle(img, (sx, sy), 4, (85, 105, 135), 1)
            
    mask[door_y - lintel_h:height, door_x - 15:door_x + door_w + 15] = 255
    xmin = max(0, door_x - 15)
    xmax = min(width, door_x + door_w + 15)
    ymin = max(0, door_y - lintel_h)
    ymax = height
    
    xc = (xmin + xmax) / (2.0 * width)
    yc = (ymin + ymax) / (2.0 * height)
    bw = (xmax - xmin) / float(width)
    bh = (ymax - ymin) / float(height)
    return [xc, yc, bw, bh], mask

def synthesize_structural_crack(img, width, height, crack_pattern="vertical"):
    """
    Synthesize authentic structural crack with fracture mechanics:
    tensile, shear, settlement, branching, hairline, or deep fissure.
    YOLO Class: 5 (structural_crack).
    Returns: bbox_yolo, mask
    """
    mask = np.zeros((height, width), dtype=np.uint8)
    
    if crack_pattern == "vertical":
        x_start = random.randint(int(width * 0.15), int(width * 0.85))
        y_start = random.randint(0, int(height * 0.35))
        total_len = random.randint(int(height * 0.35), int(height * 0.82))
        dx_bias = random.uniform(-0.25, 0.25)
        dy_bias = 1.0
        crack_width = random.choice([2, 3, 4, 6])
    elif crack_pattern == "horizontal":
        x_start = random.randint(0, int(width * 0.3))
        y_start = random.randint(int(height * 0.2), int(height * 0.8))
        total_len = random.randint(int(width * 0.35), int(width * 0.85))
        dx_bias = 1.0
        dy_bias = random.uniform(-0.2, 0.2)
        crack_width = random.choice([2, 3, 4])
    elif crack_pattern == "diagonal":
        x_start = random.randint(int(width * 0.1), int(width * 0.6))
        y_start = random.randint(int(height * 0.05), int(height * 0.5))
        total_len = random.randint(int(height * 0.4), int(height * 0.85))
        direction = 1 if random.random() > 0.5 else -1
        dx_bias = direction * random.uniform(0.6, 1.2)
        dy_bias = random.uniform(0.7, 1.1)
        crack_width = random.choice([2, 3, 5])
    elif crack_pattern == "near_foundation":
        x_start = random.randint(int(width * 0.15), int(width * 0.85))
        y_start = random.randint(int(height * 0.55), int(height * 0.75))
        total_len = random.randint(int(height * 0.25), int(height * 0.4))
        dx_bias = random.uniform(-0.35, 0.35)
        dy_bias = 1.0
        crack_width = random.choice([3, 5, 7]) # wider near base settlement
    else: # branching
        x_start = random.randint(int(width * 0.2), int(width * 0.8))
        y_start = random.randint(int(height * 0.1), int(height * 0.45))
        total_len = random.randint(int(height * 0.4), int(height * 0.78))
        dx_bias = random.uniform(-0.35, 0.35)
        dy_bias = 1.0
        crack_width = random.choice([3, 4, 6])
        
    curr_x, curr_y = float(x_start), float(y_start)
    path = [(int(curr_x), int(curr_y))]
    step_size = 5
    num_steps = total_len // step_size
    
    for _ in range(num_steps):
        jitter_x = random.gauss(0, 2.8)
        jitter_y = random.gauss(0, 1.8)
        curr_x += dx_bias * step_size + jitter_x
        curr_y += dy_bias * step_size + jitter_y
        curr_x = max(0, min(width - 1, curr_x))
        curr_y = max(0, min(height - 1, curr_y))
        path.append((int(curr_x), int(curr_y)))
        
    pts = np.array(path, dtype=np.int32)
    cv2.polylines(mask, [pts], False, 255, crack_width)
    
    # Dendritic branch fissures
    if crack_pattern in ["branching", "diagonal"] and len(path) > 15:
        num_branches = random.randint(1, 3)
        for _ in range(num_branches):
            b_idx = random.randint(len(path) // 4, 3 * len(path) // 4)
            bx, by = path[b_idx]
            b_path = [(bx, by)]
            b_len = random.randint(25, 75)
            b_angle = random.uniform(-math.pi / 2.2, math.pi / 2.2)
            b_curr_x, b_curr_y = float(bx), float(by)
            for _ in range(b_len // step_size):
                b_curr_x += step_size * math.cos(b_angle) + random.gauss(0, 1.8)
                b_curr_y += step_size * math.sin(b_angle) + random.gauss(0, 1.8)
                b_curr_x = max(0, min(width - 1, b_curr_x))
                b_curr_y = max(0, min(height - 1, b_curr_y))
                b_path.append((int(b_curr_x), int(b_curr_y)))
            b_pts = np.array(b_path, dtype=np.int32)
            cv2.polylines(mask, [b_pts], False, 255, max(1, crack_width - 1))
            
    # Apply physical render to image
    fissure = (mask > 0)
    kernel = np.ones((3, 3), np.uint8)
    dilated = cv2.dilate(mask, kernel, iterations=1)
    lip = (dilated > 0) & (~fissure)
    
    # Dark cavity void
    img[fissure] = [20, 24, 32]
    # Spalled chipped plaster highlight on one edge
    for c in range(3):
        img[lip, c] = np.clip(img[lip, c].astype(np.int32) + 28, 0, 255).astype(np.uint8)
        
    # Calculate exact YOLO bbox
    ys, xs = np.where(mask > 0)
    if len(xs) == 0:
        return None, mask
    xmin, xmax = int(np.min(xs)), int(np.max(xs))
    ymin, ymax = int(np.min(ys)), int(np.max(ys))
    xmin, xmax = max(0, xmin - 2), min(width - 1, xmax + 2)
    ymin, ymax = max(0, ymin - 2), min(height - 1, ymax + 2)
    
    xc = ((xmin + xmax) / 2.0) / width
    yc = ((ymin + ymax) / 2.0) / height
    bw = (xmax - xmin) / float(width)
    bh = (ymax - ymin) / float(height)
    return [xc, yc, bw, bh], mask

def synthesize_plaster_peeling(img, width, height):
    """
    Synthesize delaminating plaster flaking polygons (تقشر النورة واللياسة).
    Taxonomy: DMG-002 (plaster_peeling).
    Returns: mask, bbox
    """
    mask = np.zeros((height, width), dtype=np.uint8)
    cx = random.randint(int(width * 0.15), int(width * 0.85))
    cy = random.randint(int(height * 0.15), int(height * 0.85))
    r = random.randint(35, 95)
    
    num_pts = random.randint(6, 11)
    angles = np.sort(np.random.uniform(0, 2 * math.pi, num_pts))
    pts = []
    for ang in angles:
        dist = r * random.uniform(0.65, 1.35)
        px = int(cx + dist * math.cos(ang))
        py = int(cy + dist * math.sin(ang))
        pts.append((max(0, min(width - 1, px)), max(0, min(height - 1, py))))
    pts = np.array(pts, dtype=np.int32)
    cv2.fillPoly(mask, [pts], 255)
    
    # Substrate color: darker raw internal mud exposed under peeled coat
    peeled = (mask > 0)
    for c in range(3):
        img[peeled, c] = np.clip(img[peeled, c].astype(np.float32) * 0.72 - 15, 0, 255).astype(np.uint8)
    # Highlight curl on edges
    kernel = np.ones((3, 3), np.uint8)
    edge = cv2.morphologyEx(mask, cv2.MORPH_GRADIENT, kernel)
    img[edge > 0] = [230, 235, 245] # white/light flaking lime curl
    
    ys, xs = np.where(mask > 0)
    if len(xs) == 0:
        return mask, None
    xmin, xmax = int(np.min(xs)), int(np.max(xs))
    ymin, ymax = int(np.min(ys)), int(np.max(ys))
    xc = ((xmin + xmax) / 2.0) / width
    yc = ((ymin + ymax) / 2.0) / height
    bw = (xmax - xmin) / float(width)
    bh = (ymax - ymin) / float(height)
    return mask, [xc, yc, bw, bh]

def synthesize_moisture_damage(img, width, height):
    """
    Synthesize capillary rising damp and moisture staining front.
    Taxonomy: DMG-003 (moisture_damage).
    Returns: mask, bbox
    """
    mask = np.zeros((height, width), dtype=np.uint8)
    damp_h = random.randint(int(height * 0.2), int(height * 0.5))
    noise = generate_multi_octave_noise(width, damp_h, scale=50.0, octaves=3)
    
    # Rising damp line from bottom
    for x in range(width):
        y_reach = int(height - damp_h * (0.6 + 0.4 * noise[0, x]))
        mask[y_reach:height, x] = 255
        
    damp = (mask > 0)
    # Moisture damp darkening (40-50% luminance drop + slight desaturation)
    for c in range(3):
        img[damp, c] = np.clip(img[damp, c].astype(np.float32) * 0.58, 0, 255).astype(np.uint8)
        
    # Salt efflorescence fringe (DMG-007) along upper damp boundary
    kernel = np.ones((5, 5), np.uint8)
    fringe = cv2.morphologyEx(mask, cv2.MORPH_GRADIENT, kernel)
    fringe_pts = (fringe > 0)
    if random.random() > 0.4:
        for c in range(3):
            img[fringe_pts, c] = np.clip(img[fringe_pts, c].astype(np.float32) * 1.35 + 40, 0, 255).astype(np.uint8)
            
    ys, xs = np.where(mask > 0)
    if len(xs) == 0:
        return mask, None
    xmin, xmax = int(np.min(xs)), int(np.max(xs))
    ymin, ymax = int(np.min(ys)), int(np.max(ys))
    xc = ((xmin + xmax) / 2.0) / width
    yc = ((ymin + ymax) / 2.0) / height
    bw = (xmax - xmin) / float(width)
    bh = (ymax - ymin) / float(height)
    return mask, [xc, yc, bw, bh]

def synthesize_mud_erosion(img, width, height):
    """
    Synthesize concave mud wall erosion and material loss (تعرية الطين وفقدان المادة).
    Taxonomy: DMG-004 / DMG-005.
    Returns: mask, bbox
    """
    mask = np.zeros((height, width), dtype=np.uint8)
    cx = random.randint(int(width * 0.2), int(width * 0.8))
    cy = random.randint(int(height * 0.25), int(height * 0.75))
    rx = random.randint(40, 110)
    ry = random.randint(30, 85)
    
    cv2.ellipse(mask, (cx, cy), (rx, ry), random.randint(0, 180), 0, 360, 255, -1)
    # Add roughness
    noise = (generate_multi_octave_noise(width, height, scale=25.0, octaves=3) > 0.5).astype(np.uint8) * 255
    mask = cv2.bitwise_and(mask, noise)
    
    eroded = (mask > 0)
    for c in range(3):
        # Dark hollow cavity
        img[eroded, c] = np.clip(img[eroded, c].astype(np.float32) * 0.65 - 10, 0, 255).astype(np.uint8)
        
    ys, xs = np.where(mask > 0)
    if len(xs) == 0:
        return mask, None
    xmin, xmax = int(np.min(xs)), int(np.max(xs))
    ymin, ymax = int(np.min(ys)), int(np.max(ys))
    xc = ((xmin + xmax) / 2.0) / width
    yc = ((ymin + ymax) / 2.0) / height
    bw = (xmax - xmin) / float(width)
    bh = (ymax - ymin) / float(height)
    return mask, [xc, yc, bw, bh]

def apply_optical_artifacts(img):
    """Apply realistic camera sensor noise, mild vignetting, and optical blur."""
    h, w = img.shape[:2]
    # Sensor noise
    noise = np.random.normal(0, 3.5, img.shape).astype(np.float32)
    img_f = np.clip(img.astype(np.float32) + noise, 0, 255)
    
    # Subtle Vignetting
    x = np.linspace(-1, 1, w)
    y = np.linspace(-1, 1, h)
    X, Y = np.meshgrid(x, y)
    radius = np.sqrt(X ** 2 + Y ** 2)
    vignette = 1.0 - 0.18 * (radius ** 2)
    vignette = np.clip(vignette, 0.7, 1.0)[:, :, np.newaxis]
    img_f *= vignette
    
    return np.clip(img_f, 0, 255).astype(np.uint8)

def main():
    start_time = time.time()
    base_dir = Path(r"C:\Users\sdfra\Desktop\byader\najdiyah-8")
    dataset_root = base_dir / "data" / "expanded_dataset_v3"
    
    # Prepare folder hierarchy
    for d in [
        dataset_root / "images" / "all",
        dataset_root / "images" / "train",
        dataset_root / "images" / "val",
        dataset_root / "labels" / "all",
        dataset_root / "labels" / "train",
        dataset_root / "labels" / "val",
        dataset_root / "masks" / "all",
        dataset_root / "metadata" / "all",
        dataset_root / "coco_annotations"
    ]:
        d.mkdir(parents=True, exist_ok=True)
        
    print("=" * 70)
    print("NAJDIYAH 8 — PROCEDURAL SYNTHETIC DATASET GENERATION (TARGET: 1000 IMAGES)")
    print("=" * 70)
    
    NUM_IMAGES = 1000
    TRAIN_RATIO = 0.8 # 800 train, 200 val
    
    # Condition distribution:
    # ~25% completely sound walls (negative training cases)
    # ~75% damaged walls with varied defects and architectural elements
    
    coco_images = []
    coco_annotations = []
    coco_categories = [
        {"id": 0, "name": "triangular_window", "supercategory": "architectural_element"},
        {"id": 1, "name": "najdi_wooden_door", "supercategory": "architectural_element"},
        {"id": 2, "name": "stone_foundation", "supercategory": "architectural_element"},
        {"id": 3, "name": "crenel_battlement", "supercategory": "architectural_element"},
        {"id": 4, "name": "gypsum_decor", "supercategory": "architectural_element"},
        {"id": 5, "name": "structural_crack", "supercategory": "structural_defect"},
        {"id": 6, "name": "plaster_peeling", "supercategory": "pathology_defect"},
        {"id": 7, "name": "moisture_damage", "supercategory": "pathology_defect"},
        {"id": 8, "name": "mud_erosion", "supercategory": "pathology_defect"}
    ]
    
    anno_id_counter = 1
    manifest = {
        "dataset_name": "Najdiyah_At_Turaif_Expanded_v3",
        "created_at": time.strftime("%Y-%m-%d %H:%M:%S"),
        "total_images": NUM_IMAGES,
        "train_images": int(NUM_IMAGES * TRAIN_RATIO),
        "val_images": NUM_IMAGES - int(NUM_IMAGES * TRAIN_RATIO),
        "resolution": f"{IMG_SIZE}x{IMG_SIZE}",
        "class_counts": Counter(),
        "damage_taxonomy_counts": Counter(),
        "sound_wall_count": 0,
        "damaged_wall_count": 0,
        "images": []
    }
    
    for idx in range(1, NUM_IMAGES + 1):
        image_id = f"SYN_NAJDI_{idx:04d}"
        split = "train" if idx <= int(NUM_IMAGES * TRAIN_RATIO) else "val"
        
        # Decide condition: ~24% sound walls
        is_sound = (idx % 4 == 0) # 250 sound images, 750 damaged
        
        palette_idx = idx % 5
        sun_angle = random.randint(15, 80)
        lighting_type = random.choice(["direct", "raking", "overcast"])
        
        img = generate_base_mud_wall(IMG_SIZE, IMG_SIZE, palette_idx=palette_idx, sun_angle=sun_angle, lighting_type=lighting_type)
        
        # Bedding joints present in 70% of walls
        has_bedding = (random.random() > 0.3)
        if has_bedding:
            add_bedding_joints(img, IMG_SIZE, IMG_SIZE)
            
        yolo_labels = [] # format: (class_id, xc, yc, bw, bh)
        active_dmg_types = []
        combined_mask = np.zeros((IMG_SIZE, IMG_SIZE), dtype=np.uint8)
        
        # 1. Architectural background elements (can appear on both sound and damaged walls)
        has_foundation = (random.random() > 0.5)
        if has_foundation:
            f_box, f_mask = synthesize_stone_foundation(img, IMG_SIZE, IMG_SIZE)
            yolo_labels.append((2, *f_box))
            combined_mask[f_mask > 0] = 2
            manifest["class_counts"][2] += 1
            
        has_crenels = (random.random() > 0.7) and not has_foundation
        if has_crenels:
            c_boxes, c_mask = synthesize_crenel_battlements(img, IMG_SIZE, IMG_SIZE)
            for c_box in c_boxes:
                yolo_labels.append((3, *c_box))
                manifest["class_counts"][3] += 1
            combined_mask[c_mask > 0] = 3
            
        has_gypsum = (random.random() > 0.75)
        if has_gypsum:
            g_box, g_mask = synthesize_gypsum_decor(img, IMG_SIZE, IMG_SIZE)
            yolo_labels.append((4, *g_box))
            combined_mask[g_mask > 0] = 4
            manifest["class_counts"][4] += 1
            
        has_window = (random.random() > 0.75)
        if has_window:
            w_box, w_mask = synthesize_triangular_window(img, IMG_SIZE, IMG_SIZE)
            yolo_labels.append((0, *w_box))
            combined_mask[w_mask > 0] = 1
            manifest["class_counts"][0] += 1
            
        has_door = (random.random() > 0.85) and not has_foundation and not has_crenels
        if has_door:
            d_box, d_mask = synthesize_wooden_door(img, IMG_SIZE, IMG_SIZE)
            yolo_labels.append((1, *d_box))
            combined_mask[d_mask > 0] = 1
            manifest["class_counts"][1] += 1
            
        # 2. Pathologies / Defects (ONLY for non-sound walls)
        if not is_sound:
            manifest["damaged_wall_count"] += 1
            # Decide defect combination
            # ~60% have cracks
            if random.random() > 0.4:
                crack_pattern = random.choice(["vertical", "horizontal", "diagonal", "branching", "near_foundation"])
                c_box, c_mask = synthesize_structural_crack(img, IMG_SIZE, IMG_SIZE, crack_pattern=crack_pattern)
                if c_box:
                    yolo_labels.append((5, *c_box))
                    combined_mask[c_mask > 0] = 5
                    manifest["class_counts"][5] += 1
                    active_dmg_types.append("DMG-001")
                    manifest["damage_taxonomy_counts"]["DMG-001"] += 1
                    
            # ~40% have plaster peeling
            if random.random() > 0.6:
                p_mask, p_box = synthesize_plaster_peeling(img, IMG_SIZE, IMG_SIZE)
                if p_box:
                    combined_mask[p_mask > 0] = 6
                    active_dmg_types.append("DMG-002")
                    manifest["damage_taxonomy_counts"]["DMG-002"] += 1
                    
            # ~35% have moisture damage
            if random.random() > 0.65:
                m_mask, m_box = synthesize_moisture_damage(img, IMG_SIZE, IMG_SIZE)
                if m_box:
                    combined_mask[m_mask > 0] = 7
                    active_dmg_types.append("DMG-003")
                    manifest["damage_taxonomy_counts"]["DMG-003"] += 1
                    
            # ~30% have mud erosion / material loss
            if random.random() > 0.70:
                e_mask, e_box = synthesize_mud_erosion(img, IMG_SIZE, IMG_SIZE)
                if e_box:
                    combined_mask[e_mask > 0] = 8
                    active_dmg_types.append("DMG-004")
                    manifest["damage_taxonomy_counts"]["DMG-004"] += 1
                    
            # Ensure non-sound walls have at least one defect
            if len(active_dmg_types) == 0:
                c_box, c_mask = synthesize_structural_crack(img, IMG_SIZE, IMG_SIZE, crack_pattern="vertical")
                if c_box:
                    yolo_labels.append((5, *c_box))
                    combined_mask[c_mask > 0] = 5
                    manifest["class_counts"][5] += 1
                    active_dmg_types.append("DMG-001")
                    manifest["damage_taxonomy_counts"]["DMG-001"] += 1
        else:
            manifest["sound_wall_count"] += 1
            
        # Final optical pass
        img = apply_optical_artifacts(img)
        
        # Save image file
        filename = f"{image_id}.jpg"
        save_path_all = dataset_root / "images" / "all" / filename
        save_path_split = dataset_root / "images" / split / filename
        cv2.imwrite(str(save_path_all), img, [cv2.IMWRITE_JPEG_QUALITY, 95])
        cv2.imwrite(str(save_path_split), img, [cv2.IMWRITE_JPEG_QUALITY, 95])
        
        # Save mask file
        mask_filename = f"{image_id}_mask.png"
        cv2.imwrite(str(dataset_root / "masks" / "all" / mask_filename), combined_mask)
        
        # Save YOLO labels (.txt)
        label_filename = f"{image_id}.txt"
        lbl_path_all = dataset_root / "labels" / "all" / label_filename
        lbl_path_split = dataset_root / "labels" / split / label_filename
        
        lines = [f"{cls_id} {xc:.6f} {yc:.6f} {bw:.6f} {bh:.6f}\n" for cls_id, xc, yc, bw, bh in yolo_labels]
        with open(lbl_path_all, "w", encoding="utf-8") as f:
            f.writelines(lines)
        with open(lbl_path_split, "w", encoding="utf-8") as f:
            f.writelines(lines)
            
        # Per-image Metadata JSON
        meta = {
            "image_id": image_id,
            "filename": filename,
            "type": "Synthetic",
            "provenance": "procedural_fractal_physics_synthesis_v3",
            "split": split,
            "condition": "sound" if is_sound else "damaged",
            "damage_taxonomy_types": active_dmg_types,
            "yolo_box_count": len(yolo_labels),
            "yolo_boxes": [
                {
                    "class_id": int(cls_id),
                    "class_name": YOLO_CLASSES[int(cls_id)],
                    "bbox_yolo": [float(xc), float(yc), float(bw), float(bh)]
                } for cls_id, xc, yc, bw, bh in yolo_labels
            ],
            "capture_environment": {
                "lighting_type": lighting_type,
                "sun_elevation_deg": sun_angle,
                "has_natural_bedding_joints": has_bedding,
                "resolution": [IMG_SIZE, IMG_SIZE]
            },
            "quality_status": "verified_procedural_ground_truth"
        }
        with open(dataset_root / "metadata" / "all" / f"{image_id}.json", "w", encoding="utf-8") as f:
            json.dump(meta, f, indent=2)
            
        manifest["images"].append({
            "image_id": image_id,
            "filename": filename,
            "split": split,
            "condition": meta["condition"],
            "damages": active_dmg_types,
            "box_count": len(yolo_labels)
        })
        
        # COCO Image entry
        coco_images.append({
            "id": idx,
            "file_name": filename,
            "width": IMG_SIZE,
            "height": IMG_SIZE
        })
        for cls_id, xc, yc, bw, bh in yolo_labels:
            xmin = max(0, (xc - bw / 2.0) * IMG_SIZE)
            ymin = max(0, (yc - bh / 2.0) * IMG_SIZE)
            box_w = bw * IMG_SIZE
            box_h = bh * IMG_SIZE
            coco_annotations.append({
                "id": anno_id_counter,
                "image_id": idx,
                "category_id": int(cls_id),
                "bbox": [round(xmin, 2), round(ymin, 2), round(box_w, 2), round(box_h, 2)],
                "area": round(box_w * box_h, 2),
                "iscrowd": 0
            })
            anno_id_counter += 1
            
        if idx % 100 == 0 or idx == NUM_IMAGES:
            elapsed = time.time() - start_time
            print(f"Generated {idx}/{NUM_IMAGES} images ({elapsed:.1f}s) - Sound: {manifest['sound_wall_count']}, Damaged: {manifest['damaged_wall_count']}")

    # Save COCO JSON
    coco_dataset = {
        "info": {
            "description": "Najdiyah At-Turaif Expanded Synthetic Dataset v3",
            "version": "3.0.0",
            "year": 2026,
            "contributor": "Najdiyah 8 AI Engineering Team"
        },
        "images": coco_images,
        "annotations": coco_annotations,
        "categories": coco_categories
    }
    with open(dataset_root / "coco_annotations" / "instances_synthetic_1000.json", "w", encoding="utf-8") as f:
        json.dump(coco_dataset, f, indent=2)
        
    # Save dataset_manifest.json
    manifest["class_counts"] = dict(manifest["class_counts"])
    manifest["damage_taxonomy_counts"] = dict(manifest["damage_taxonomy_counts"])
    manifest["total_bounding_boxes"] = anno_id_counter - 1
    with open(dataset_root / "dataset_manifest.json", "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)
        
    # Generate YOLO dataset YAML configuration
    yolo_yaml_content = f"""# Najdiyah At-Turaif Expanded Dataset v3 (1,000 Procedural Images)
path: {str(dataset_root).replace('\\', '/')}
train: images/train
val: images/val

# Classes
nc: 6
names:
  0: triangular_window
  1: najdi_wooden_door
  2: stone_foundation
  3: crenel_battlement
  4: gypsum_decor
  5: structural_crack
"""
    with open(dataset_root / "dataset.yaml", "w", encoding="utf-8") as f:
        f.write(yolo_yaml_content)
        
    print("\n" + "=" * 70)
    print("DATASET GENERATION COMPLETE!")
    print(f"Total Images: {NUM_IMAGES} (Train: {int(NUM_IMAGES * TRAIN_RATIO)}, Val: {NUM_IMAGES - int(NUM_IMAGES * TRAIN_RATIO)})")
    print(f"Sound Walls (Negatives): {manifest['sound_wall_count']} ({manifest['sound_wall_count']/NUM_IMAGES*100:.1f}%)")
    print(f"Damaged Walls: {manifest['damaged_wall_count']} ({manifest['damaged_wall_count']/NUM_IMAGES*100:.1f}%)")
    print(f"Total Bounding Boxes: {manifest['total_bounding_boxes']}")
    print("Class Distribution:")
    for cid in range(6):
        cname = YOLO_CLASSES[cid]
        cnt = manifest["class_counts"].get(cid, 0)
        print(f"  Class {cid} ({cname}): {cnt} boxes")
    print("Damage Taxonomy Distribution:")
    for code, cnt in manifest["damage_taxonomy_counts"].items():
        print(f"  {code} ({DAMAGE_TAXONOMY[code]['name_ar']}): {cnt} instances")
    print(f"Manifest written to: {dataset_root / 'dataset_manifest.json'}")
    print(f"COCO JSON written to: {dataset_root / 'coco_annotations' / 'instances_synthetic_1000.json'}")
    print(f"YOLO YAML written to: {dataset_root / 'dataset.yaml'}")
    print(f"Total runtime: {time.time() - start_time:.2f} seconds")
    print("=" * 70)

if __name__ == "__main__":
    main()
