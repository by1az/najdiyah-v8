import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
STORAGE_PATH = os.getenv("STORAGE_DIR", str(BASE_DIR / "storage"))
STORAGE_DIR = Path(STORAGE_PATH)
UPLOAD_DIR = STORAGE_DIR / "uploads"
PROCESSED_DIR = STORAGE_DIR / "processed"
REPORT_DIR = STORAGE_DIR / "reports"

for d in [STORAGE_DIR, UPLOAD_DIR, PROCESSED_DIR, REPORT_DIR]:
    d.mkdir(parents=True, exist_ok=True)

DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{BASE_DIR}/najdiyah.db")

ENVIRONMENT = os.getenv("ENVIRONMENT", "development").lower().strip()
DEFAULT_DEV_SECRET = "najdiyah-heritage-secret-key-at-turaif-2026"
SECRET_KEY = os.getenv("SECRET_KEY", DEFAULT_DEV_SECRET)

if ENVIRONMENT == "production":
    if SECRET_KEY == DEFAULT_DEV_SECRET or len(SECRET_KEY) < 32:
        raise ValueError(
            "CRITICAL SECURITY CONFIGURATION ERROR: "
            "In production mode, SECRET_KEY must be provided via environment variable "
            "and must be at least 32 characters long."
        )

ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", str(60 * 24)))

# CORS Allowed Origins
default_origins = "http://localhost:3000,http://127.0.0.1:3000,https://najdiyah-ksa.netlify.app"
raw_origins = os.getenv("ALLOWED_ORIGINS", default_origins)
ALLOWED_ORIGINS = [o.strip() for o in raw_origins.split(",") if o.strip()]
if "https://najdiyah-ksa.netlify.app" not in ALLOWED_ORIGINS:
    ALLOWED_ORIGINS.append("https://najdiyah-ksa.netlify.app")

# Site context
PROJECT_NAME = "NAJDIYAH | نَجْدِيّة"
SITE_NAME = "At-Turaif District, Diriyah, Saudi Arabia"
DEFAULT_LAT = 24.7335
DEFAULT_LNG = 46.5750

