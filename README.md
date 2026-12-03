# NAJDIYAH | نَجْدِيّة
### Master AI Heritage Preservation Platform
**Multi-Agent System:** NAJDIYAH Intelligence Network | منظومة نَجْدِيّة الذكية  
**Main Coordinator:** نَواة | NAWA (المنسق الرئيسي)  
**Primary Site:** At-Turaif District, Diriyah, Saudi Arabia (UNESCO World Heritage Site #1329)  
**Core Conservation Mandate:** *AI assists heritage specialists. It does not replace professional conservation judgment.*

---

## 1. Executive Summary & Purpose

**NAJDIYAH (نَجْدِيّة)** is an institutional-grade, multi-agent artificial intelligence platform developed to protect, document, and monitor the earthen architectural heritage of At-Turaif in Diriyah, the historic seat of the First Saudi State. 

Characterized by monumental sun-dried adobe mud-brick structures (*liben*), limestone rubble base foundations, traditional straw binder (*tibn*), and decorative gypsum plaster (*nourah*), At-Turaif is vulnerable to environmental weathering, unchanneled rain runoff, capillary ground moisture, and mechanical erosion. NAJDIYAH addresses these challenges through coordinated computer vision, local privacy-first de-identification, automated photographic quality gating, traceable UNESCO & Saudi Heritage Commission knowledge retrieval (RAG), PostGIS damage mapping, temporal evolution monitoring, and specialist review sign-off.

---

## 2. Multi-Agent AI Architecture — NAJDIYAH Intelligence Network

The system has **five agents**. **نَواة | NAWA** is the main coordinator: it receives each inspection request, routes it through the four specialist agents in a fixed order, passes each agent's output to the next, tracks the state of every stage (pending, running, completed, needs review, stopped) and assembles the unified result. Final results are shown only after all stages have run.

```
[Field Photographic Capture]
              │
              ▼
   1. نَواة | NAWA (المنسق الرئيسي)                    ◄── [Receives the request, routes and tracks the stages]
              │
              ▼
   2. رَصْد | RASD (الفحص الميداني والخصوصية)          ◄── [GPS intake + completeness, quality gate, face blurring]
              │  (Pass / Retake Rejection)
              ▼
   3. بَصيرة | BASEERAH (اكتشاف التلف)                  ◄── [Trained YOLO model on the anonymised photo]
              │
              ▼
   4. رِواق | RIWAQ (التفسير والقياس والترميم)          ◄── [Area %, crack extent, severity, cited guidance, consistency checks]
              │
              ▼
   5. دَليل | DALEEL (الربط المكاني والتوأم والسجل الزمني) ◄── [Map location, digital-twin façade, comparison with the previous inspection, alerts]
              │
              ▼
   NAWA assembles the record → specialist approval → PDF Conservation Report
```

### The 5 Agents

| Arabic | English | Role |
|---|---|---|
| نواة | NAWA | Main coordination |
| رصد | RASD | Field inspection and privacy |
| بصيرة | BASEERAH | Damage detection |
| رواق | RIWAQ | Damage interpretation, severity, measurements, restoration knowledge |
| دليل | DALEEL | Spatial mapping, damage locations, digital twin link, time record, alerts |

1. **نَواة | NAWA (Main Coordinator):** Opens the inspection, routes it to RASD, BASEERAH, RIWAQ and DALEEL in order, passes the data between them, shows each stage's state, assembles the unified record, hands it to the specialist (nothing is approved automatically) and issues the PDF report. It does not replace the specialists' work. Code: `frontend/src/lib/pipeline.ts` (browser) and `backend/app/orchestrator.py` (server).
2. **رَصْد | RASD (Field Inspection & Privacy Agent):** Field intake (inspection code, building, GPS, offline drafts) with a completeness check; photographic quality gate (variance of the Laplacian, illumination, clipping, resolution) that stops the pipeline with a retake request; and privacy protection: people and faces are detected (YOLOv8n person detector + browser FaceDetector in the browser; MediaPipe BlazeFace + Haar cascade on the server) and only head / face regions are blurred, before any analysis or storage, leaving wall surfaces and damage untouched. If no detector could run, the photo is marked as not verified. The original photo is not stored by the browser pipeline; on the server it stays in `storage/uploads` and analysis uses the anonymised copy.
3. **بَصيرة | BASEERAH (AI Damage Detection Agent):** Detects cracks, surface coating / plaster deterioration, erosion, loss of earthen material and visible moisture indicators with the trained Najdiyah YOLO model (in the browser via ONNX). Every detection keeps the model's real confidence; below 0.5 it is flagged for specialist confirmation. There is no rule-based fallback that invents findings. (The server version additionally reports OpenCV image-processing candidates, labelled `is_supervised_ai: false`.)
4. **رِواق | RIWAQ (Damage Assessment & Restoration Knowledge Agent):** Measures each region's share of the photo and crack extent, assigns preliminary severity (*Low, Moderate, High, Critical*) with its basis, and gives centimetres **only** when a scale reference (visible wall width) is provided. Shows the damage on the unified 2D map and the digital twin with one colour legend, compares a wall with its previous inspection, and links each damage class to conservation guidance (causes, treatment steps, traditional materials, tools, precautions, references) together with the severity of its regions and the reason for the choice. Portland cement and impermeable epoxy / sealers are never recommended. Severity is an inspection triage priority, not a structural engineering declaration.
5. **دَليل | DALEEL (Spatial Mapping, Digital Twin & Time Record Agent):** Links every result to its map location (inspection GPS or the monument's registry point) and to the photographed façade of the building's digital twin, compares the inspection with the building's previous one (new / increased / unchanged / not observed), keeps the building's time record and condition trend, and raises alerts to the specialist. Forecasts are shown only with at least three inspections, labelled as analytical projections with their reliability (R²). Code: `frontend/src/lib/agents/daleel.ts`.

### What is real and what is simulated

| Feature | Status |
|---|---|
| Photo inspection, damage detection, severity, guidance, twin placement | **Real** — trained models in the browser on the uploaded photo |
| Centimetre measurements | **Real only with a scale reference** (visible wall width); otherwise relative to the frame |
| 3D twin geometry | **Approximate** procedural massing of the building type, labelled as such; materials sampled from a real At-Turaif photo (`public/textures/SOURCE.md`). Measured dimensions only when a LiDAR scan is imported |
| NAJDIYAH VISION | **Simulation of the glasses** in the browser; findings come from the real engine |
| Thermal | **Real** for imported radiometric CSV / thermal images; **DEMO / SIMULATED** otherwise (labelled, no alerts). Never reports confirmed moisture |
| LiDAR, GPR, ultrasonic, InSAR, multispectral | **File-import interfaces**; no device connection |
| IoT sensors | **Import / gateway polling interface**; DEMO data labelled and never alerting |
| Forecasts | Only with ≥ 3 inspections, with an explicit reliability warning |
| Archive inspection records | Real model output on real At-Turaif photos (Wikimedia Commons, credited); attributing each photo to a specific monument is not documented |

> **Migration (five-agent structure, current).** SITR (privacy) merged into RASD; MIZAN (measurement, severity) merged into RIWAQ; the former ITQAN stage was redistributed — its consistency checks run inside RIWAQ (`lib/agents/itqan.ts` keeps the file name for stored records) and the specialist hand-off and PDF report are assembled by NAWA; stage 5 is DALEEL. None of the former names is shown as an agent. The browser pipeline is the one the site uses; the Python backend and the n8n workflow still describe the earlier server pipeline. Earlier merges: MI'YAR → RASD, WASL → MIZAN → RIWAQ, DALEEL → RIWAQ. The old names appear only in migration notes and in the hidden legacy endpoints `/api/agents/sitr/run` and `/api/agents/mizan/run`, which now answer as RASD and RIWAQ. Inspection records saved before the change are unchanged. Details: `AGENTS_5_RESTRUCTURE_REPORT.md`.

### Seeing the agents work (n8n)
The `n8n/` folder contains an importable workflow in which each agent is a separate node calling its own endpoint (`POST /api/agents/{rasd|baseerah|riwaq|itqan}/run`, plus `GET /api/agents/nawa/route`). See `n8n/README_AR.md`.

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

