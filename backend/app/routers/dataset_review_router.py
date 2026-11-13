from datetime import datetime, timezone
import json
import os
from pathlib import Path
from typing import List, Optional, Dict, Any
from fastapi import APIRouter, HTTPException, Depends, Body, status
from pydantic import BaseModel, Field

from ..database import User
from ..auth import require_roles_strict, get_current_user_strict

router = APIRouter(prefix="/api/dataset/review", tags=["Dataset Expert Review & Audit"])

DATASET_DIR = Path(__file__).resolve().parent.parent.parent.parent / "data" / "heritage_dataset"
MANIFEST_PATH = DATASET_DIR / "metadata_manifest.json"
FROZEN_RELEASE_DIR = DATASET_DIR / "releases" / "v2.2_frozen"

# Define authorized roles explicitly
# Only certified heritage specialists, supervisors, and administrators can perform review actions
ALLOWED_REVIEW_ROLES = ["heritage_specialist", "supervisor", "admin"]

class PolygonReviewSubmission(BaseModel):
    image_id: str
    polygon_id: str
    action: str = Field(..., description="approved | needs_correction | uncertain | rejected")
    class_id: Optional[int] = None
    points_normalized: Optional[List[List[float]]] = None
    reviewer_name: Optional[str] = Field(None, description="Client-submitted name (ignored in favor of verified JWT user)")
    reviewer_notes: str = Field(..., min_length=1, description="Mandatory technical justification notes")

class ImageReviewSubmission(BaseModel):
    image_id: str
    image_status: Optional[str] = None
    provenance_status: Optional[str] = None
    license_status: Optional[str] = None
    expert_review_status: str = Field(..., description="approved | needs_review | rejected | conditional")
    reviewer_name: Optional[str] = Field(None, description="Client-submitted name (ignored in favor of verified JWT user)")
    reviewer_notes: str = Field(..., min_length=1, description="Mandatory provenance review notes")

def _load_manifest() -> Dict[str, Any]:
    if not MANIFEST_PATH.exists():
        raise HTTPException(status_code=404, detail="Dataset manifest not found")
    with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
        return json.load(f)

def _save_manifest(data: Dict[str, Any]):
    # Safety assertion: never allow manifest path to point inside the frozen releases directory
    resolved = MANIFEST_PATH.resolve()
    frozen_resolved = FROZEN_RELEASE_DIR.resolve()
    if frozen_resolved in resolved.parents or resolved == frozen_resolved:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="CRITICAL SECURITY VIOLATION: Write operation to frozen release directory is permanently blocked."
        )

    with open(MANIFEST_PATH, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)

# Public / Read-Only Endpoints (No Bearer token strictly required for viewing, but can be viewed by all)
@router.get("/summary")
def get_dataset_summary():
    """Public viewer summary of dataset status."""
    data = _load_manifest()
    total_images = len(data.get("images", []))
    total_polygons = sum(len(img.get("polygons", [])) for img in data.get("images", []))
    
    img_status_counts = {}
    poly_status_counts = {}
    
    for img in data.get("images", []):
        ist = img.get("expert_review_status", "pending_human_expert")
        img_status_counts[ist] = img_status_counts.get(ist, 0) + 1
        for p in img.get("polygons", []):
            pst = p.get("annotation_status", "pending_review")
            poly_status_counts[pst] = poly_status_counts.get(pst, 0) + 1
            
    return {
        "dataset_version": data.get("dataset_version", "v2.2-frozen-review-ready"),
        "total_images": total_images,
        "total_polygons": total_polygons,
        "image_statuses": img_status_counts,
        "polygon_statuses": poly_status_counts,
        "classes": data.get("damage_classes_yolo_order", []),
        "class_instance_counts": data.get("class_instance_counts", {})
    }

@router.get("/images")
def list_review_images():
    """Public viewer list of dataset images and polygons."""
    data = _load_manifest()
    return data.get("images", [])

@router.get("/images/{image_id}")
def get_image_details(image_id: str):
    """Public viewer single image details."""
    data = _load_manifest()
    for img in data.get("images", []):
        if img["image_id"] == image_id:
            return img
    raise HTTPException(status_code=404, detail=f"Image {image_id} not found")

# Privileged Write Endpoints: Strict JWT Verification & RBAC Authorization Required
@router.post("/polygon")
def submit_polygon_review(
    review: PolygonReviewSubmission,
    current_user: User = Depends(require_roles_strict(ALLOWED_REVIEW_ROLES))
):
    """
    Submits an expert review action for a polygon instance.
    Requires verified JWT token belonging to heritage_specialist, supervisor, or admin.
    Forces reviewer identity from the cryptographically verified JWT user object.
    """
    data = _load_manifest()
    target_img = None
    target_poly = None
    
    for img in data.get("images", []):
        if img["image_id"] == review.image_id:
            target_img = img
            for p in img.get("polygons", []):
                if p["polygon_id"] == review.polygon_id:
                    target_poly = p
                    break
            break
            
    if not target_img:
        raise HTTPException(status_code=404, detail=f"Image {review.image_id} not found")
    if not target_poly:
        raise HTTPException(status_code=404, detail=f"Polygon {review.polygon_id} not found")
        
    # Strictly extract reviewer identity from authenticated JWT User, NOT from client body
    authenticated_reviewer = current_user.full_name or current_user.username
    now_str = datetime.now(timezone.utc).isoformat()

    # Append to polygon audit history with full cryptographic traceability
    if "history" not in target_poly or target_poly["history"] is None:
        target_poly["history"] = []
        
    history_entry = {
        "version": target_poly.get("version", 1),
        "user_id": current_user.id,
        "username": current_user.username,
        "user_role": current_user.role,
        "previous_status": target_poly.get("annotation_status"),
        "previous_class_id": target_poly.get("class_id"),
        "previous_points": target_poly.get("points_normalized"),
        "modified_by": authenticated_reviewer,
        "timestamp": now_str,
        "reviewer_notes": review.reviewer_notes,
        "action_taken": review.action
    }
    target_poly["history"].append(history_entry)
    target_poly["version"] = target_poly.get("version", 1) + 1
    
    # Update polygon status and details
    status_map = {
        "approved": "expert_approved",
        "needs_correction": "expert_correction_required",
        "uncertain": "expert_uncertain_sample",
        "rejected": "expert_rejected"
    }
    target_poly["annotation_status"] = status_map.get(review.action, review.action)
    target_poly["audit_notes"] = f"[{authenticated_reviewer} ({current_user.role}) @ {now_str}] {review.reviewer_notes}"
    
    if review.class_id is not None:
        target_poly["class_id"] = review.class_id
        yolo_classes = data.get("damage_classes_yolo_order", [])
        if 0 <= review.class_id < len(yolo_classes):
            target_poly["class_name"] = yolo_classes[review.class_id]
            
    if review.points_normalized is not None and len(review.points_normalized) >= 3:
        target_poly["points_normalized"] = review.points_normalized

    _save_manifest(data)
    return {
        "status": "success",
        "message": f"Polygon {review.polygon_id} updated by authenticated specialist {authenticated_reviewer}",
        "authenticated_user": {
            "id": current_user.id,
            "username": current_user.username,
            "role": current_user.role,
            "full_name": current_user.full_name
        },
        "polygon": target_poly
    }

@router.post("/image")
def submit_image_review(
    review: ImageReviewSubmission,
    current_user: User = Depends(require_roles_strict(ALLOWED_REVIEW_ROLES))
):
    """
    Submits independent image-level authenticity and provenance sign-off.
    Requires verified JWT token belonging to heritage_specialist, supervisor, or admin.
    Forces reviewer identity from the cryptographically verified JWT user object.
    """
    data = _load_manifest()
    target_img = None
    for img in data.get("images", []):
        if img["image_id"] == review.image_id:
            target_img = img
            break
            
    if not target_img:
        raise HTTPException(status_code=404, detail=f"Image {review.image_id} not found")
        
    authenticated_reviewer = current_user.full_name or current_user.username
    now_str = datetime.now(timezone.utc).isoformat()

    target_img["expert_review_status"] = review.expert_review_status
    target_img["expert_reviewer_notes"] = f"[{authenticated_reviewer} ({current_user.role}) @ {now_str}] {review.reviewer_notes}"
    
    if review.image_status:
        target_img["image_status"] = review.image_status
    if review.provenance_status:
        target_img["provenance_status"] = review.provenance_status
    if review.license_status:
        target_img["license_status"] = review.license_status
        
    _save_manifest(data)
    return {
        "status": "success",
        "message": f"Image {review.image_id} review recorded by authenticated specialist {authenticated_reviewer}",
        "authenticated_user": {
            "id": current_user.id,
            "username": current_user.username,
            "role": current_user.role,
            "full_name": current_user.full_name
        },
        "image": target_img
    }
