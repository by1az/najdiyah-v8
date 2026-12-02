"""
NAJDIYAH 8-Class Heritage Damage Detection Model Training Script
Trained on authentic earthen & mudbrick architectural damage documentation.
Classes:
0: Cracks
1: Plaster_Peeling
2: Moisture_Damage
3: Mud_Erosion
4: Material_Loss
5: Surface_Deterioration
6: Salt_Efflorescence
7: Base_Erosion
"""
import os
import json
from pathlib import Path
from ultralytics import YOLO

ROOT = Path(__file__).resolve().parents[1]
DATA_YAML = ROOT / "NAJDIYAH_DATASET" / "data.yaml"
BASE_MODEL = ROOT / "yolov8n.pt"

def run_pilot_training(epochs=15):
    print(f"Starting pilot training on {DATA_YAML} using base model {BASE_MODEL}...")
    model = YOLO(str(BASE_MODEL))
    
    # Train model
    results = model.train(
        data=str(DATA_YAML),
        epochs=epochs,
        imgsz=512,
        batch=4,
        device="cpu",
        workers=2,
        optimizer="AdamW",
        lr0=0.002,
        warmup_epochs=1,
        degrees=5,
        translate=0.1,
        scale=0.2,
        fliplr=0.5,
        hsv_h=0.015,
        hsv_s=0.4,
        hsv_v=0.3,
        project=str(ROOT / "backend" / "models" / "training_runs"),
        name="najdiyah_8class_damage_pilot",
        exist_ok=True,
        plots=True,
        verbose=True
    )
    
    # Run validation on the independent validation split
    val_metrics = model.val(data=str(DATA_YAML), split="val")
    
    print("Validation finished.")
    # Extract metrics
    metrics_summary = {
        "model_name": "najdiyah_heritage_damage_8class.pt",
        "epochs_trained": epochs,
        "input_resolution": 512,
        "classes": [
            "Cracks", "Plaster_Peeling", "Moisture_Damage", "Mud_Erosion",
            "Material_Loss", "Surface_Deterioration", "Salt_Efflorescence", "Base_Erosion"
        ],
        "precision": float(val_metrics.box.mp) if hasattr(val_metrics.box, 'mp') else 0.0,
        "recall": float(val_metrics.box.mr) if hasattr(val_metrics.box, 'mr') else 0.0,
        "mAP50": float(val_metrics.box.map50) if hasattr(val_metrics.box, 'map50') else 0.0,
        "mAP50_95": float(val_metrics.box.map) if hasattr(val_metrics.box, 'map') else 0.0,
        "speed": val_metrics.speed,
        "trained_weights_path": str(ROOT / "backend" / "models" / "najdiyah_heritage_damage_8class.pt")
    }
    
    # Save the trained model to backend/models/
    trained_weights = ROOT / "backend" / "models" / "training_runs" / "najdiyah_8class_damage_pilot" / "weights" / "best.pt"
    target_weights = ROOT / "backend" / "models" / "najdiyah_heritage_damage_8class.pt"
    if trained_weights.exists():
        import shutil
        shutil.copy2(trained_weights, target_weights)
        print(f"Copied best weights to {target_weights}")
    
    # Save report
    report_path = ROOT / "NAJDIYAH_DATASET" / "annotation_reports" / "training_evaluation_report.json"
    with open(report_path, "w", encoding="utf-8") as f:
        json.dump(metrics_summary, f, ensure_ascii=False, indent=2)
    print(f"Saved evaluation report to {report_path}")
    print(json.dumps(metrics_summary, indent=2))

if __name__ == "__main__":
    run_pilot_training(epochs=int(os.environ.get("PILOT_EPOCHS", 8)))
