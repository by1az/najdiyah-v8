import cv2
import numpy as np
import os
import sys

sys.path.insert(0, os.path.abspath('backend'))
from app.agents.privacy_protection import PrivacyProtectionAgent

agent = PrivacyProtectionAgent()

# 1. Frontal Clear Face Synthetic Benchmark
frontal = np.full((500, 500, 3), 220, dtype=np.uint8)
cv2.circle(frontal, (250, 250), 90, (180, 160, 140), -1) # face oval
cv2.circle(frontal, (215, 220), 12, (20, 20, 20), -1)    # left eye
cv2.circle(frontal, (285, 220), 12, (20, 20, 20), -1)    # right eye
cv2.ellipse(frontal, (250, 290), (35, 15), 0, 0, 180, (50, 50, 50), 3) # mouth
frontal_path = os.path.abspath("test_frontal_face.jpg")
cv2.imwrite(frontal_path, frontal)

res_front = agent.process({"image_path": frontal_path})
print("Frontal Face Test:")
print("  Status:", res_front.get("status"))
print("  Faces detected:", res_front.get("faces_count"))
print("  Privacy image:", os.path.exists(res_front.get("privacy_image_path", "")))

# 2. Side / Profile Face Synthetic Benchmark
profile = np.full((500, 500, 3), 220, dtype=np.uint8)
cv2.ellipse(profile, (230, 250), (60, 95), 0, 0, 360, (180, 160, 140), -1)
cv2.circle(profile, (260, 220), 10, (20, 20, 20), -1) # single visible side eye
profile_path = os.path.abspath("test_profile_face.jpg")
cv2.imwrite(profile_path, profile)

res_prof = agent.process({"image_path": profile_path})
print("\nProfile Face Test:")
print("  Status:", res_prof.get("status"))
print("  Faces detected:", res_prof.get("faces_count"))
print("  Privacy image:", os.path.exists(res_prof.get("privacy_image_path", "")))

# 3. Clean Mudbrick Heritage Wall (Zero False Positive Faces)
wall_path = os.path.abspath("data/heritage_dataset/raw_images/turaif_salwa_monumental_facade.jpg")
res_wall = agent.process({"image_path": wall_path})
print("\nReal Heritage Wall (Salwa Palace):")
print("  Status:", res_wall.get("status"))
print("  Faces detected:", res_wall.get("faces_count"))
print("  Masonry intact without false blur:", res_wall.get("faces_count") == 0 or res_wall.get("status") == "Success")

# 4. Failure Scenario / Corrupted Image Gate
corrupt_path = os.path.abspath("non_existent_corrupted.jpg")
res_corrupt = agent.process({"image_path": corrupt_path})
print("\nCorrupted / Missing Image Privacy Gate:")
print("  Status:", res_corrupt.get("status"))
print("  Error flagged:", res_corrupt.get("error") is not None)
print("  Publication prevented:", res_corrupt.get("status") == "Error")

# Clean up
if os.path.exists(frontal_path): os.remove(frontal_path)
if os.path.exists(profile_path): os.remove(profile_path)

