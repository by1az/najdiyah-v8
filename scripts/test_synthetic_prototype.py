import os
import sys
import math
import random
import json
from pathlib import Path
import numpy as np
import cv2
from PIL import Image

def generate_perlin_noise(width, height, scale=50.0, octaves=4):
    """Generate multi-octave gradient/value noise for natural mud textures."""
    noise = np.zeros((height, width), dtype=np.float32)
    for i in range(octaves):
        freq = scale / (2 ** i)
        if freq < 2:
            freq = 2
        nh, nw = max(2, int(height / freq)), max(2, int(width / freq))
        grid = np.random.uniform(-1.0, 1.0, (nh, nw)).astype(np.float32)
        resized = cv2.resize(grid, (width, height), interpolation=cv2.INTER_CUBIC)
        noise += resized * (0.5 ** i)
    # normalize to [0, 1]
    noise = (noise - noise.min()) / (noise.max() - noise.min() + 1e-6)
    return noise

def create_mud_base(width, height, palette_idx=0, sun_angle=45):
    """
    Synthesize authentic sun-baked mud wall base with alluvial clay tones,
    straw chaff fiber inclusions, and hand-rendered plaster surface variations.
    """
    palettes = [
        # At-Turaif warm ochre
        {'base': np.array([90, 145, 195], dtype=np.float32), 'var': 25},
        # Weathered desert red clay
        {'base': np.array([70, 115, 170], dtype=np.float32), 'var': 20},
        # Pale sun-bleached alluvial silt
        {'base': np.array([120, 175, 215], dtype=np.float32), 'var': 22},
        # Darker shaded clay
        {'base': np.array([65, 105, 150], dtype=np.float32), 'var': 18},
    ]
    pal = palettes[palette_idx % len(palettes)]
    base_color = pal['base']
    
    # 1. Broad undulating plaster coat
    macro_noise = generate_perlin_noise(width, height, scale=120.0, octaves=3)
    # 2. Granular mud texture
    micro_noise = generate_perlin_noise(width, height, scale=12.0, octaves=3)
    
    img = np.zeros((height, width, 3), dtype=np.float32)
    for c in range(3):
        img[:, :, c] = base_color[c] + (macro_noise - 0.5) * pal['var'] * 1.5 + (micro_noise - 0.5) * pal['var']
    
    # 3. Directional sun lighting gradient
    rad = math.radians(sun_angle)
    x_grad = np.linspace(-0.15, 0.15, width, dtype=np.float32) * math.cos(rad)
    y_grad = np.linspace(-0.15, 0.15, height, dtype=np.float32) * math.sin(rad)
    light_map = (1.0 + x_grad[np.newaxis, :] + y_grad[:, np.newaxis])
    img *= light_map[:, :, np.newaxis]
    
    # 4. Straw / Chaff fibers (التبن النجدي)
    num_straws = random.randint(150, 450)
    straw_color = np.array([60, 130, 185], dtype=np.float32) # golden straw
    for _ in range(num_straws):
        sx = random.randint(0, width - 1)
        sy = random.randint(0, height - 1)
        length = random.randint(5, 22)
        angle = random.uniform(0, 2 * math.pi)
        ex = int(sx + length * math.cos(angle))
        ey = int(sy + length * math.sin(angle))
        cv2.line(img, (sx, sy), (ex, ey), straw_color.tolist(), 1, cv2.LINE_AA)
        
    return np.clip(img, 0, 255).astype(np.uint8)

def add_bedding_joints(img, width, height):
    """Add natural masonry coursing seams (مداميك العروق النجدية) without damage."""
    num_courses = random.randint(2, 5)
    joint_ys = []
    step = height // (num_courses + 1)
    for c in range(1, num_courses + 1):
        base_y = c * step + random.randint(-15, 15)
        joint_ys.append(base_y)
        # draw subtle natural compaction seam
        pts = []
        for x in range(0, width, 20):
            y_offset = int(4 * math.sin(x * 0.05) + random.randint(-2, 2))
            pts.append((x, base_y + y_offset))
        pts.append((width - 1, base_y))
        pts = np.array(pts, dtype=np.int32)
        # Darker compaction shadow
        cv2.polylines(img, [pts], False, (35, 60, 85), 2, cv2.LINE_AA)
        # Lighter highlight ridge above it
        pts_high = pts.copy()
        pts_high[:, 1] -= 2
        cv2.polylines(img, [pts_high], False, (110, 160, 210), 1, cv2.LINE_AA)
    return joint_ys

def generate_procedural_crack(width, height, crack_type='vertical'):
    """
    Synthesize physical crack using stochastic midpoint displacement fracture model.
    Returns: crack_mask (binary 255), crack_points, bbox_yolo
    """
    mask = np.zeros((height, width), dtype=np.uint8)
    
    if crack_type == 'vertical':
        x_start = random.randint(int(width * 0.2), int(width * 0.8))
        y_start = random.randint(0, int(height * 0.3))
        total_len = random.randint(int(height * 0.35), int(height * 0.8))
        dx_bias = random.uniform(-0.3, 0.3)
        dy_bias = 1.0
    elif crack_type == 'horizontal':
        x_start = random.randint(0, int(width * 0.3))
        y_start = random.randint(int(height * 0.2), int(height * 0.8))
        total_len = random.randint(int(width * 0.35), int(width * 0.85))
        dx_bias = 1.0
        dy_bias = random.uniform(-0.25, 0.25)
    elif crack_type == 'diagonal':
        x_start = random.randint(int(width * 0.1), int(width * 0.6))
        y_start = random.randint(int(height * 0.1), int(height * 0.5))
        total_len = random.randint(int(height * 0.4), int(height * 0.85))
        direction = 1 if random.random() > 0.5 else -1
        dx_bias = direction * random.uniform(0.6, 1.2)
        dy_bias = random.uniform(0.7, 1.1)
    else: # branching
        x_start = random.randint(int(width * 0.25), int(width * 0.75))
        y_start = random.randint(int(height * 0.1), int(height * 0.5))
        total_len = random.randint(int(height * 0.4), int(height * 0.75))
        dx_bias = random.uniform(-0.4, 0.4)
        dy_bias = 1.0
        
    # Generate main fracture path
    curr_x, curr_y = float(x_start), float(y_start)
    path = [(int(curr_x), int(curr_y))]
    step_size = 6
    num_steps = total_len // step_size
    
    for s in range(num_steps):
        # random angular perturbation
        jitter_x = random.gauss(0, 2.5)
        jitter_y = random.gauss(0, 1.5)
        curr_x += dx_bias * step_size + jitter_x
        curr_y += dy_bias * step_size + jitter_y
        curr_x = max(0, min(width - 1, curr_x))
        curr_y = max(0, min(height - 1, curr_y))
        path.append((int(curr_x), int(curr_y)))
        
    pts = np.array(path, dtype=np.int32)
    crack_width = random.randint(2, 6)
    cv2.polylines(mask, [pts], False, 255, crack_width)
    
    # If branching, add 1-2 branch fissures
    if crack_type in ['branching', 'diagonal'] and len(path) > 15:
        num_branches = random.randint(1, 3)
        for _ in range(num_branches):
            b_idx = random.randint(len(path) // 4, 3 * len(path) // 4)
            bx, by = path[b_idx]
            b_path = [(bx, by)]
            b_len = random.randint(25, 70)
            b_angle = random.uniform(-math.pi / 2, math.pi / 2)
            b_curr_x, b_curr_y = float(bx), float(by)
            for _ in range(b_len // step_size):
                b_curr_x += step_size * math.cos(b_angle) + random.gauss(0, 1.5)
                b_curr_y += step_size * math.sin(b_angle) + random.gauss(0, 1.5)
                b_curr_x = max(0, min(width - 1, b_curr_x))
                b_curr_y = max(0, min(height - 1, b_curr_y))
                b_path.append((int(b_curr_x), int(b_curr_y)))
            b_pts = np.array(b_path, dtype=np.int32)
            cv2.polylines(mask, [b_pts], False, 255, max(1, crack_width - 1))
            
    # Calculate bounding box
    ys, xs = np.where(mask > 0)
    if len(xs) == 0:
        return mask, None
    xmin, xmax = int(np.min(xs)), int(np.max(xs))
    ymin, ymax = int(np.min(ys)), int(np.max(ys))
    
    # Add minimal 2px padding
    xmin, xmax = max(0, xmin - 2), min(width - 1, xmax + 2)
    ymin, ymax = max(0, ymin - 2), min(height - 1, ymax + 2)
    
    # YOLO format: class_id xc yc bw bh
    xc = ((xmin + xmax) / 2.0) / width
    yc = ((ymin + ymax) / 2.0) / height
    bw = (xmax - xmin) / width
    bh = (ymax - ymin) / height
    
    return mask, [xc, yc, bw, bh]

def apply_crack_to_image(img, mask):
    """Render physical crack with depth, shadowed fissure cavity, and spalled lip."""
    # Dark fissure cavity
    fissure = (mask > 0)
    # Edge dilation for crumbling plaster lip
    kernel = np.ones((3, 3), np.uint8)
    dilated = cv2.dilate(mask, kernel, iterations=1)
    lip = (dilated > 0) & (~fissure)
    
    # Fissure color: deep dark shadow cavity
    img[fissure] = [20, 25, 35] # deep dark void
    # Lip color: chipped lighter plaster highlight
    for c in range(3):
        img[lip, c] = np.clip(img[lip, c].astype(np.int32) + 25, 0, 255).astype(np.uint8)
    return img

print('Prototype test script ready.')
