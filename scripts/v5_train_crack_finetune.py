"""
Najdiyah V5 - fine-tune the model behind the official 26.09% crack figure
(backend/models/experimental/najdiyah_heritage_yolo_v2_exp.pt, ultralytics 8.3.11)
on real train + augmented real + procedural cracks; validation = real val split only.
"""
import os, sys
from pathlib import Path
from ultralytics import YOLO

ROOT = Path(__file__).resolve().parents[1]
EPOCHS = int(os.environ.get("V5_EPOCHS", 18))

if __name__ == "__main__":
    model = YOLO(str(ROOT / "backend" / "models" / "experimental" / "najdiyah_heritage_yolo_v2_exp.pt"))
    model.train(
        data=str(ROOT / "data" / "najdiyah_crack_synth_v5" / "crack_synth_v5.yaml"),
        epochs=EPOCHS, imgsz=512, batch=16, device="cpu", workers=6,
        optimizer="AdamW", lr0=0.001, lrf=0.05, warmup_epochs=1, cos_lr=True,
        mosaic=0.5, close_mosaic=4, mixup=0.0, degrees=3, translate=0.1, scale=0.3,
        fliplr=0.5, hsv_h=0.015, hsv_s=0.5, hsv_v=0.35,
        box=7.5, cls=1.0, patience=100, cache="ram", seed=2026, deterministic=False,
        project=str(ROOT / "backend" / "models" / "training_runs"), name="v5_crack_synth",
        exist_ok=True, plots=True, verbose=True,
    )
