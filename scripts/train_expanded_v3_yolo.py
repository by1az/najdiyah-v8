#!/usr/bin/env python3
"""
Najdiyah 8 — Expanded Model Training Engine (V3)
Trains YOLOv8n on the unified 1,144-image dataset (Real + Synthetic)
Saves weights as najdiyah_heritage_yolo_v3_expanded.pt without overwriting V1 or V2.
"""

import os
import sys
import time
import shutil
import json
from pathlib import Path
from ultralytics import YOLO

def train_v3():
    start_time = time.time()
    base_dir = Path(r"C:\Users\sdfra\Desktop\byader")
    najdiyah_dir = base_dir / "najdiyah-8"
    dataset_yaml = najdiyah_dir / "data" / "najdiyah_expanded_unified_v3" / "unified_data.yaml"
    pretrained_base = najdiyah_dir / "yolov8n.pt"
    if not pretrained_base.exists():
        pretrained_base = base_dir / "yolov8n.pt"
        
    runs_dir = najdiyah_dir / "backend" / "models" / "experimental" / "runs"
    runs_dir.mkdir(parents=True, exist_ok=True)
    
    print("=" * 70)
    print("TRAINING NAJDIYAH HERITAGE YOLO V3 (EXPANDED DATASET)")
    print(f"Pretrained weights: {pretrained_base}")
    print(f"Dataset YAML: {dataset_yaml}")
    print("=" * 70)
    
    model = YOLO(str(pretrained_base))
    
    results = model.train(
        data=str(dataset_yaml),
        epochs=5,
        imgsz=512,
        batch=16,
        workers=4,
        device="cpu",
        project=str(runs_dir),
        name="train_v3_expanded",
        exist_ok=True,
        optimizer="AdamW",
        seed=42,
        deterministic=True,
        val=True,
        plots=False,
        save=True
    )
    
    train_duration = time.time() - start_time
    print(f"\nTraining completed in {train_duration:.2f} seconds.")
    
    # Locate best.pt
    best_pt = runs_dir / "train_v3_expanded" / "weights" / "best.pt"
    target_v3 = najdiyah_dir / "backend" / "models" / "experimental" / "najdiyah_heritage_yolo_v3_expanded.pt"
    
    if best_pt.exists():
        shutil.copy2(best_pt, target_v3)
        print(f"Copied best weights to independent checkpoint: {target_v3} ({target_v3.stat().st_size} bytes)")
    else:
        last_pt = runs_dir / "train_v3_expanded" / "weights" / "last.pt"
        if last_pt.exists():
            shutil.copy2(last_pt, target_v3)
            print(f"Copied last weights to independent checkpoint: {target_v3}")
            
    # Save training record
    training_summary = {
        "model_version": "najdiyah_heritage_yolo_v3_expanded",
        "timestamp": time.strftime("%Y-%m-%d %H:%M:%S"),
        "training_duration_sec": train_duration,
        "dataset": "Najdiyah 8 Unified Dataset v3",
        "train_images": 900,
        "val_images": 228,
        "test_images": 16,
        "epochs": 5,
        "batch_size": 16,
        "imgsz": 512,
        "device": "cpu",
        "target_checkpoint": str(target_v3)
    }
    with open(najdiyah_dir / "backend" / "models" / "experimental" / "v3_training_summary.json", "w", encoding="utf-8") as f:
        json.dump(training_summary, f, indent=2)
    print("Saved training summary to v3_training_summary.json")

if __name__ == "__main__":
    train_v3()
