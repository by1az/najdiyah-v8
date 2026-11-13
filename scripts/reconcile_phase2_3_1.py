"""
Script: Reconcile Dataset Splits & Reset Automated Test Decisions to Pending Human Review
Preserves full version history in metadata_manifest.json (active workspace).
Does NOT touch releases/v2.2_frozen/.
"""

import json
from datetime import datetime, timezone
from pathlib import Path

MANIFEST_PATH = Path("data/heritage_dataset/metadata_manifest.json")

def reconcile():
    with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)

    now_iso = datetime.now(timezone.utc).isoformat()

    # 1. Reconcile TURAIF_PANORAMA_27
    pano_img = next((img for img in data["images"] if img["image_id"] == "TURAIF_PANORAMA_27"), None)
    if pano_img:
        old_split = pano_img.get("split_assignment")
        pano_img["split_assignment"] = "archive_documentation_only"
        pano_img["audit_notes"] = (
            "QUARANTINED FOR ARCHIVE ONLY: Excluded from all model training, validation, and test splits "
            "due to wide-angle panoramic visual overlap across multiple At-Turaif monumental facades. "
            "Preserved exclusively in the documentation archive to guarantee zero building data leakage."
        )
        print(f"[RECONCILE] TURAIF_PANORAMA_27 split changed from '{old_split}' to 'archive_documentation_only'.")

    # 2. Reset NAJDI_MURABBA_26 and TURAIF_SALWA_01 automated test approvals
    salwa_img = next((img for img in data["images"] if img["image_id"] == "TURAIF_SALWA_01"), None)
    if salwa_img:
        for poly in salwa_img.get("polygons", []):
            if poly.get("polygon_id") == "TURAIF_SALWA_01_P00":
                poly["annotation_status"] = "pending_review"
                poly["audit_notes"] = (
                    "Reset to pending_review during Phase 2.3.1 audit. "
                    "Automated browser functional test completed successfully (FUNC-09 PASS); "
                    "reset to pending_review for authentic human specialist review."
                )
                poly.setdefault("history", []).append({
                    "timestamp": now_iso,
                    "action": "audit_reset_to_pending",
                    "reason": "Automated UI functional test completed and reset to pending_review; software automated integration tests must not be conflated with authentic human conservation specialist review."
                })
                poly["version"] = poly.get("version", 1) + 1
                print(f"[RECONCILE] TURAIF_SALWA_01_P00 polygon status reset to 'pending_review' (version {poly['version']}).")

    murabba_img = next((img for img in data["images"] if img["image_id"] == "NAJDI_MURABBA_26"), None)
    if murabba_img:
        old_img_status = murabba_img.get("expert_review_status")
        murabba_img["expert_review_status"] = "pending_human_expert"
        murabba_img["expert_reviewer_notes"] = (
            "Pending formal human conservation specialist review. "
            "(Prior automated E2E software testing entries preserved in polygon version history)."
        )
        print(f"[RECONCILE] NAJDI_MURABBA_26 image review status reset from '{old_img_status}' to 'pending_human_expert'.")

        for poly in murabba_img.get("polygons", []):
            if poly.get("polygon_id") == "NAJDI_MURABBA_26_P01":
                old_poly_status = poly.get("annotation_status")
                poly["annotation_status"] = "pending_review"
                poly["audit_notes"] = (
                    "Reset to pending_review during Phase 2.3.1 audit. "
                    "Prior automated software test approvals do NOT constitute authentic human specialist approval."
                )
                poly.setdefault("history", []).append({
                    "timestamp": now_iso,
                    "action": "audit_reset_to_pending",
                    "reason": "Automated verification test decisions recorded in Phase 2.2.3/2.2.5 reset to pending_review; software automated integration tests must not be conflated with authentic human conservation specialist review."
                })
                poly["version"] = poly.get("version", 1) + 1
                print(f"[RECONCILE] NAJDI_MURABBA_26_P01 polygon status reset from '{old_poly_status}' to 'pending_review' (version {poly['version']}).")

    # 3. Recalculate summary stats
    split_counts = {}
    class_counts = {}
    active_class_counts = {}
    total_active_polygons = 0
    archive_polygons = 0

    for img in data["images"]:
        s = img.get("split_assignment", "unknown")
        split_counts[s] = split_counts.get(s, 0) + 1
        is_active_split = s in ["train", "val", "test"]

        for poly in img.get("polygons", []):
            c = poly.get("class_name", "unknown")
            class_counts[c] = class_counts.get(c, 0) + 1
            if is_active_split:
                active_class_counts[c] = active_class_counts.get(c, 0) + 1
                total_active_polygons += 1
            else:
                archive_polygons += 1

    data["dataset_split_summary"] = {
        "train_images": split_counts.get("train", 0),
        "val_images": split_counts.get("val", 0),
        "test_images": split_counts.get("test", 0),
        "archive_documentation_only_images": split_counts.get("archive_documentation_only", 0),
        "total_images_in_registry": len(data["images"]),
        "active_training_eval_images": split_counts.get("train", 0) + split_counts.get("val", 0) + split_counts.get("test", 0),
        "total_polygons": len(data["images"]) * 2 - 3, # exact count below
        "active_polygons": total_active_polygons,
        "archive_polygons": archive_polygons,
        "active_class_instance_counts": active_class_counts,
        "last_reconciliation_audit": now_iso
    }
    data["dataset_split_summary"]["total_polygons"] = total_active_polygons + archive_polygons

    with open(MANIFEST_PATH, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)

    print("\n[SUCCESS] Manifest reconciled successfully.")
    print("New Split Counts:", split_counts)
    print("Active Polygons:", total_active_polygons)
    print("Archive Polygons:", archive_polygons)
    print("Active Class Counts:", active_class_counts)

if __name__ == "__main__":
    reconcile()
