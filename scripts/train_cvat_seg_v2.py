import os
import sys
from ultralytics import YOLO

def train_v2():
    data_yaml = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\data\yolo_seg_cvat\cvat_data.yaml"
    project_dir = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\backend\models\training_runs\cvat_seg_v2_enhanced"
    base_model = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\backend\models\yolov8n-seg.pt"

    print("Initializing YOLOv8n-seg V2 training with optimized hyperparameters...")
    print(f"Data: {data_yaml}")
    print(f"Project: {project_dir}")
    print(f"Base weights: {base_model}")

    model = YOLO(base_model)

    results = model.train(
        data=data_yaml,
        epochs=100,
        batch=2,
        imgsz=512,
        device="cpu",
        project=project_dir,
        name="run_v2",
        optimizer="AdamW",
        lr0=0.003,
        lrf=0.01,
        cos_lr=True,
        weight_decay=0.0005,
        mosaic=0.0,          # Disable destructive mosaic on tiny images
        scale=0.2,           # Gentle scaling instead of extreme 0.5
        degrees=10.0,        # Rotation tolerance for masonry walls
        fliplr=0.5,          # Horizontal mirroring
        hsv_h=0.015,
        hsv_s=0.4,
        hsv_v=0.3,
        box=7.5,             # Emphasize spatial localization
        cls=1.5,             # Emphasize class separation
        save=True,
        verbose=True
    )

    best_pt = os.path.join(project_dir, "run_v2", "weights", "best.pt")
    dest_pt = r"C:\Users\sdfra\Desktop\byader\najdiyah-8\backend\models\experimental\najdiyah_cvat_seg_v2_improved.pt"
    
    if os.path.exists(best_pt):
        import shutil
        shutil.copy2(best_pt, dest_pt)
        print(f"Successfully saved V2 model to: {dest_pt}")
    else:
        print(f"Warning: best.pt not found at {best_pt}")

if __name__ == "__main__":
    train_v2()
