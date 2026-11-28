"""
Najdiyah 8 - Experimental YOLOv2 Model Training Script
Targets:
- Resolution: imgsz=512 (balances spatial resolution for crack feature maps and CPU training speed)
- Optimizer: AdamW for faster convergence on subtle crack texture gradients
- Mosaic: reduced (0.2) to prevent small cracks from disappearing in 4-image composites
- Hyperparameters: elevated box (8.5) and cls (1.5) loss gains
- Target Destination: backend/models/experimental/najdiyah_heritage_yolo_v2_exp.pt
"""

import os
import sys
import time
import json
import shutil
from pathlib import Path
from ultralytics import YOLO

def train_experimental_v2():
    start_time = time.time()
    
    # Paths
    project_root = Path(r"C:\Users\sdfra\Desktop\byader\najdiyah-8")
    data_yaml = Path(r"C:\Users\sdfra\Desktop\byader\data\najdiyah_turaif_v2\03_task_datasets\task3_yolo_element_detection\yolo_data.yaml")
    output_dir = project_root / "backend" / "models" / "experimental"
    output_dir.mkdir(parents=True, exist_ok=True)
    
    exp_weights_dest = output_dir / "najdiyah_heritage_yolo_v2_exp.pt"
    
    print("=" * 70)
    print("NAJDIYAH 8 — EXPERIMENTAL MODEL V2 TRAINING")
    print("Objective: Resolve crack detection collapse (from 2.5% recall baseline)")
    print(f"Data config: {data_yaml}")
    print(f"Output destination: {exp_weights_dest}")
    print("=" * 70)
    
    # Verify baseline model is preserved
    baseline_path = project_root / "backend" / "models" / "najdiyah_heritage_yolo.pt"
    assert baseline_path.exists(), f"CRITICAL: Baseline model {baseline_path} missing!"
    baseline_size = baseline_path.stat().st_size
    print(f"[SAFETY CHECK] Production baseline model preserved: {baseline_size} bytes")
    
    # Initialize YOLOv8n
    # Use transfer learning starting from yolov8n.pt pretrained checkpoint
    model = YOLO("yolov8n.pt")
    
    # Training configuration optimized for small crack detection on CPU
    epochs = 12
    imgsz = 512
    batch = 8
    
    print(f"Starting training: epochs={epochs}, imgsz={imgsz}, batch={batch}, optimizer=AdamW...")
    
    results = model.train(
        data=str(data_yaml),
        epochs=epochs,
        imgsz=imgsz,
        batch=batch,
        device="cpu",
        optimizer="AdamW",
        lr0=0.0015,
        lrf=0.01,
        box=8.5,
        cls=1.5,
        dfl=1.5,
        mosaic=0.2,       # Low mosaic so thin cracks are not downscaled into sub-pixel range
        close_mosaic=3,   # Turn off mosaic completely for final 3 epochs
        val=True,
        save=True,
        save_period=1,
        plots=False,
        project=str(output_dir / "runs"),
        name="train_v2_exp",
        exist_ok=True,
        verbose=True
    )
    
    duration = time.time() - start_time
    print(f"Training completed in {duration:.1f} seconds ({duration/60:.2f} minutes).")
    
    # Locate best trained weights
    best_weights = output_dir / "runs" / "train_v2_exp" / "weights" / "best.pt"
    if not best_weights.exists():
        best_weights = output_dir / "runs" / "train_v2_exp" / "weights" / "last.pt"
        
    assert best_weights.exists(), "Trained weights not found!"
    
    # Copy to designated experimental artifact path
    shutil.copy2(best_weights, exp_weights_dest)
    print(f"Successfully saved experimental weights to: {exp_weights_dest} ({exp_weights_dest.stat().st_size} bytes)")
    
    # Save training metadata
    meta = {
        "model_name": "najdiyah_heritage_yolo_v2_exp",
        "base_model": "yolov8n.pt",
        "timestamp": time.strftime("%Y-%m-%d %H:%M:%S"),
        "training_duration_seconds": round(duration, 2),
        "hyperparameters": {
            "epochs": epochs,
            "imgsz": imgsz,
            "batch": batch,
            "optimizer": "AdamW",
            "lr0": 0.0015,
            "lrf": 0.01,
            "box": 8.5,
            "cls": 1.5,
            "mosaic": 0.2,
            "close_mosaic": 3
        },
        "target_weights_path": str(exp_weights_dest),
        "baseline_preserved_path": str(baseline_path)
    }
    
    meta_path = output_dir / "v2_exp_training_meta.json"
    with open(meta_path, "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2)
    print(f"Training metadata written to {meta_path}")

if __name__ == "__main__":
    train_experimental_v2()
