import os
from pathlib import Path
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from sqlalchemy import text
from .config import STORAGE_DIR, UPLOAD_DIR, PROCESSED_DIR, REPORT_DIR, PROJECT_NAME, SITE_NAME, ALLOWED_ORIGINS
from .database import init_db, SessionLocal
from .sample_data.seed_turaif import seed_database
from .routers import (
    auth_router,
    buildings_router,
    inspections_router,
    agents_router,
    agent_steps_router,
    maps_router,
    knowledge_router,
    review_router,
    reports_router,
    dataset_review_router,
    evaluation_router
)

from .orchestrator import najdiyah_orchestrator

app = FastAPI(
    title=PROJECT_NAME,
    description="Institutional AI heritage conservation platform for At-Turaif District, Diriyah, Saudi Arabia (UNESCO World Heritage Site #1329).",
    version="1.0.0"
)

# CORS configuration hardened for specified frontend origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)

# Mount storage directory for image previews and mask inspection
STORAGE_DIR.mkdir(parents=True, exist_ok=True)


@app.get("/storage/{filename}", include_in_schema=False)
def storage_flat_lookup(filename: str):
    """The frontend requests images as /storage/<file>, while the pipeline saves them
    under storage/processed, storage/uploads or storage/reports. Resolve the bare
    file name in those folders (sub-paths keep going to the static mount below)."""
    from fastapi import HTTPException
    from fastapi.responses import FileResponse
    if "/" in filename or "\\" in filename or ".." in filename:
        raise HTTPException(status_code=404)
    for folder in (STORAGE_DIR, PROCESSED_DIR, UPLOAD_DIR, REPORT_DIR):
        candidate = (folder / filename).resolve()
        if candidate.is_file() and STORAGE_DIR.resolve() in candidate.parents:
            return FileResponse(str(candidate))
    raise HTTPException(status_code=404, detail="File not found")


app.mount("/storage", StaticFiles(directory=str(STORAGE_DIR)), name="storage")

# Include Routers
app.include_router(auth_router.router)
app.include_router(buildings_router.router)
app.include_router(inspections_router.router)
app.include_router(agents_router.router)
app.include_router(agent_steps_router.router)
app.include_router(maps_router.router)
app.include_router(knowledge_router.router)
app.include_router(review_router.router)
app.include_router(reports_router.router)
app.include_router(dataset_review_router.router)
app.include_router(evaluation_router.router)

@app.get("/health")
def health_check():
    import psutil
    db_status = "connected"
    try:
        db = SessionLocal()
        db.execute(text("SELECT 1"))
        db.close()
    except Exception as e:
        db_status = f"error: {str(e)}"

    process = psutil.Process(os.getpid())
    rss_mb = round(process.memory_info().rss / 1024 / 1024, 2)

    storage_writable = all(d.exists() and os.access(d, os.W_OK) for d in [UPLOAD_DIR, PROCESSED_DIR, REPORT_DIR])

    return {
        "status": "healthy" if db_status == "connected" and storage_writable else "degraded",
        "service": PROJECT_NAME,
        "site": SITE_NAME,
        "environment": os.getenv("ENVIRONMENT", "development"),
        "database": db_status,
        "storage": {
            "root": str(STORAGE_DIR),
            "writable": storage_writable
        },
        "agents_available": 1 + len(najdiyah_orchestrator.agents),  # NAWA + RASD, BASEERAH, RIWAQ, ITQAN
        "agents": [najdiyah_orchestrator.english_name] + [a.english_name for a in najdiyah_orchestrator.agents],
        "memory_rss_mb": rss_mb
    }

@app.on_event("startup")
def on_startup():
    init_db()
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()

@app.get("/")
def root():
    return {
        "platform": PROJECT_NAME,
        "location": SITE_NAME,
        "unesco_site_id": 1329,
        "status": "Operational",
        "api_docs": "/docs",
        "core_principle": "AI assists heritage specialists. It does not replace professional conservation judgment."
    }

@app.get("/api/health")
def health_check():
    return {
        "status": "healthy",
        "database": "connected",
        "orchestrator": "ready"
    }

