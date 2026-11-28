# NAJDIYAH | نَجْدِيّة
### Master AI Heritage Preservation Platform
**Multi-Agent System:** NAJDIYAH Intelligence Network | منظومة نَجْدِيّة الذكية  
**Central Orchestrator:** نَواة | NAJDIYAH CORE (Master Orchestrator | المنسق الرئيسي للوكلاء)  
**Primary Site:** At-Turaif District, Diriyah, Saudi Arabia (UNESCO World Heritage Site #1329)  
**Core Conservation Mandate:** *AI assists heritage specialists. It does not replace professional conservation judgment.*

---

## 1. Executive Summary & Purpose

**NAJDIYAH (نَجْدِيّة)** is an institutional-grade, multi-agent artificial intelligence platform developed to protect, document, and monitor the earthen architectural heritage of At-Turaif in Diriyah, the historic seat of the First Saudi State. 

Characterized by monumental sun-dried adobe mud-brick structures (*liben*), limestone rubble base foundations, traditional straw binder (*tibn*), and decorative gypsum plaster (*nourah*), At-Turaif is vulnerable to environmental weathering, unchanneled rain runoff, capillary ground moisture, and mechanical erosion. NAJDIYAH addresses these challenges through coordinated computer vision, local privacy-first de-identification, automated photographic quality gating, traceable UNESCO & Saudi Heritage Commission knowledge retrieval (RAG), PostGIS damage mapping, temporal evolution monitoring, and specialist review sign-off.

---

## 2. Multi-Agent AI Architecture — NAJDIYAH Intelligence Network

The system coordinates **Six Specialized AI Agents** under **نَواة | NAJDIYAH CORE** (Master Orchestrator / المنسق الرئيسي للوكلاء) in a sequential, gated conservation pipeline:

```
[Field Photographic Capture]
              │
              ▼
   1. رَصْد | RASD (وكيل الفحص الميداني وجودة الصورة) ◄── [GPS intake + Laplacian sharpness & exposure gate]
              │  (Pass / Retake Rejection)
              ▼
   2. سِتْر | SITR (وكيل حماية الخصوصية)             ◄── [Local face detection & blurring]
              │
              ▼
   3. بَصيرة | BASEERAH (وكيل اكتشاف التلف)            ◄── [Trained YOLO model + image morphology]
              │
              ▼
   4. مِيزان | MIZAN (وكيل تحليل التلف والمتابعة الزمنية) ◄── [Severity, area %, crack length, change vs. previous inspection]
              │  (Critical → urgent alert)
              ▼
   5. رِواق | RIWAQ (وكيل المعرفة والترميم)            ◄── [RAG citations: UNESCO & Saudi Heritage Commission]
              │
              ▼
   6. إتْقان | ITQAN (وكيل المراجعة والخرائط والتقرير)   ◄── [Specialist sign-off, GeoJSON map, audit log, PDF report]
              │
              ▼
    [Signed PDF Conservation Report Generated]
```

### The 6 Specialized Agents:

1. **رَصْد | RASD (Field Intelligence & Image Quality Agent / وكيل الفحص الميداني وجودة الصورة):** Mobile field inspection intake, camera capture, GPS logging and offline drafts, followed by a photographic quality gate (variance of the Laplacian, illumination, clipping, resolution). Unsuitable photographs stop the pipeline with a retake recommendation.
2. **سِتْر | SITR (Privacy Protection Agent / وكيل حماية الخصوصية):** Local face detection and selective blurring before any analysis or storage, in line with the Saudi Personal Data Protection Law (PDPL), while preserving masonry details.
3. **بَصيرة | BASEERAH (Damage Detection Agent / وكيل اكتشاف التلف):** Detects cracks, visible moisture indicators, erosion, loss of earthen material and surface coating deterioration, using the trained Najdiyah YOLO model (also runs in the browser via ONNX) together with morphological image analysis.
4. **مِيزان | MIZAN (Damage Analysis & Temporal Monitoring Agent / وكيل تحليل التلف والمتابعة الزمنية):** Measures affected area and crack length, detects compound hazards, assigns preliminary severity (*Low, Moderate, High, Critical*), and compares each wall with its previous inspection (ORB keypoints + RANSAC homography) to track deterioration over time. Severity is an inspection triage priority, not a structural engineering declaration.
5. **رِواق | RIWAQ (Conservation Knowledge Agent / وكيل المعرفة والترميم):** RAG over UNESCO At-Turaif specifications and Saudi Heritage Commission manuals, returning causes, methods, traditional materials, tools and mandatory precautions with citations. Strictly prohibits Ordinary Portland Cement (OPC) and impermeable resins.
6. **إتْقان | ITQAN (Specialist Review, Mapping & Reporting Agent / وكيل مراجعة المختص والخرائط والتقرير):** Routes every result to a heritage specialist to approve, correct or reject, records an immutable audit trail, publishes approved findings as GeoJSON map layers with the standard colour legend (cracks red `#E63946`, moisture blue `#1D3557`, erosion orange `#E76F51`, material loss dark orange `#C85A17`, coating deterioration yellow `#E9C46A`, resolved green `#2A9D8F`), and issues the unified PDF report.

> Earlier versions described nine agents. Image quality (MI’YAR) is now part of RASD, temporal monitoring (WASL) part of MIZAN, and mapping (DALEEL) part of ITQAN; the old names remain only as internal aliases in the code.

### Seeing the agents work (n8n)
The `n8n/` folder contains an importable workflow in which each agent is a separate node calling its own endpoint (`POST /api/agents/{rasd|sitr|baseerah|mizan|riwaq|itqan}/run`). See `n8n/README_AR.md`.

---

## 3. Comparative Benchmarks with Existing Heritage Systems

| Heritage System | Operational Scope | Technical Capabilities | NAJDIYAH Complementary Advantage |
|---|---|---|---|
| **Move Solutions (MyMove At-Turaif)** | Local Geotechnical IoT | Continuous foundation tiltmeters, triaxial accelerometers, wireless geotechnical sensors. | Adds high-resolution photographic computer vision, surface plaster delamination tracking, and cited conservation guidance. |
| **CyArk Digital Documentation** | Global 3D Heritage | Millimeter-accurate 3D terrestrial LiDAR and photogrammetry. | Lightweight, rapid smartphone field inspection triage between periodic high-cost LiDAR campaigns. |
| **ArcGIS Survey123** | Global GIS Surveying | Configurable mobile GIS inspection forms. | Native multi-agent AI pipeline, local face de-identification before upload, and Najdi earthen defect segmentation. |

---

## 4. Technical Architecture & Tech Stack

- **Backend:** Python 3.12, FastAPI, SQLAlchemy (SQLite / PostgreSQL with PostGIS support), Pydantic v2.
- **Computer Vision & AI:** OpenCV 4.10, PyTorch, Ultralytics YOLOv8 segmentation hook, NumPy, Scikit-learn.
- **PDF Report Generation:** ReportLab institutional document engine with Najdi heritage branding palette.
- **Frontend:** Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS, Lucide React, Leaflet GIS.
- **Security & Privacy:** Local Haar Cascade / DNN face de-identification, JWT tokens, Role-Based Access Control (RBAC: *Field Employee, Heritage Specialist, Supervisor, Administrator*).

---

## 5. Local Setup & Execution Guide

### Prerequisites
- Python 3.10+ (Tested on Python 3.12)
- Node.js 18+ and npm

### Step 1: Backend Setup
```bash
# Navigate to backend directory
cd backend

# Install dependencies
python -m pip install -r requirements.txt

# Seed database and run backend server
python run.py
```
*The FastAPI backend will start at `http://127.0.0.1:8000`. Interactive OpenAPI documentation is available at `http://127.0.0.1:8000/docs`.*

### Step 2: Frontend Setup
```bash
# Navigate to frontend directory
cd frontend

# Install npm packages
npm install

# Start Next.js development server
npm run dev
```
*The web platform will be available at `http://localhost:3000`.*

### Step 3: Run Automated Verification Tests
```bash
# Run complete test suite (Unit tests + Multi-agent pipeline + E2E Acceptance Workflow)
python -m pytest backend/tests -v -o pythonpath=backend
```

---

## 6. Official Navigation & Platform Pages

1. **`/` (Overview Dashboard):** Live statistics on registered buildings, total inspections, awaiting review queue, and deterioration breakdown.
2. **`/buildings` (Buildings Registry):** Architectural records for Salwa Palace, Saad bin Saud Palace, Subalah of Moudhi, At-Turaif Bathhouse, Prince Omar Palace, and Imam Mohammad Mosque.
3. **`/inspect` (Field Inspection):** Mobile-first capture, camera intake, GPS logging, and offline queue synchronization.
4. **`/analysis` (AI Damage Analysis):** Side-by-side original vs. privacy-anonymized vs. computer vision segmentation mask overlay with quantitative area %.
5. **`/map` (Heritage Damage Map):** Interactive Leaflet GIS map with PostGIS GeoJSON layers and damage color legend.
6. **`/conservation` (Conservation Guidance):** RAG searchable UNESCO & Saudi Heritage standards with material formulations and precautions.
7. **`/monitoring` (Historical Monitoring):** ORB keypoint alignment, multi-temporal photo comparison, and defect growth velocity.
8. **`/review` (Specialist Review):** Specialist override portal, classification modification, recommendation approval, and audit trail.
9. **`/reports` (Reports & Analytics):** One-click institutional PDF report generation and download.
10. **`/knowledge` (Knowledge Base):** UNESCO dossiers, Saudi Heritage Commission manuals, and comparative benchmarks.
11. **`/users` (User Management):** RBAC permissions matrix and staff directory.
12. **`/settings` (System Settings):** Agent health, PDPL privacy settings, and computer vision thresholds.

---

## 7. Known Limitations & Future Roadmap

1. **Photographic Scope:** 2D photographic inspection cannot evaluate internal void depth inside multi-leaf mudbrick walls; physical acoustic sounding and core testing remain essential.
2. **Thermal Imaging:** Thermal camera intake is designed as an optional future adapter for capillary moisture depth tracing.
3. **IoT Sensor Integration:** Future integrations with At-Turaif geotechnical tiltmeter networks (e.g., Move Solutions MyMove) will be enabled when authorized REST APIs become available.

---

*NAJDIYAH | نَجْدِيّة — Protecting the Past Through Intelligent Technology.*

