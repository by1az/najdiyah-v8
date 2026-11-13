import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
STORAGE_DIR = BASE_DIR / "storage"
UPLOAD_DIR = STORAGE_DIR / "uploads"
PROCESSED_DIR = STORAGE_DIR / "processed"
REPORT_DIR = STORAGE_DIR / "reports"

for d in [STORAGE_DIR, UPLOAD_DIR, PROCESSED_DIR, REPORT_DIR]:
    d.mkdir(parents=True, exist_ok=True)

DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{BASE_DIR}/najdiyah.db")
SECRET_KEY = os.getenv("SECRET_KEY", "najdiyah-heritage-secret-key-at-turaif-2026")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24

# Site context
PROJECT_NAME = "NAJDIYAH | نَجْدِيّة"
SITE_NAME = "At-Turaif District, Diriyah, Saudi Arabia"
DEFAULT_LAT = 24.7335
DEFAULT_LNG = 46.5750

