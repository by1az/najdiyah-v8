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

The system coordinates **Nine Specialized AI Agents** under **نَواة | NAJDIYAH CORE** (Master Orchestrator / المنسق الرئيسي للوكلاء) in a sequential, gated 10-step conservation pipeline:

```
[Field Photographic Capture] 
              │
              ▼
   1. رَصْد | RASD (وكيل الفحص الميداني)
              │
              ▼
   2. سِتْر | SITR (وكيل حماية الخصوصية)  ◄── [Local OpenCV Face Blurring]
              │
              ▼
   3. مِعْيار | MI’YAR (وكيل جودة الصور)           ◄── [Laplacian Sharpness & Exposure Gate]
              │  (Pass / Retake Rejection)
              ▼
   4. بَصيرة | BASEERAH (وكيل اكتشاف التلف)     ◄── [Multi-scale Ridge, HSV Dampness & Texture Voids]
              │
              ▼
   5. مِيزان | MIZAN (وكيل تحليل التلف)       ◄── [Area %, Crack Length, Multi-hazard Overlap]
              │
              ▼
   6. رِواق | RIWAQ (وكيل المعرفة والترميم) ◄── [RAG Citations: UNESCO & Saudi Standards]
              │
              ▼
   7. دَليل | DALEEL (وكيل الخرائط التراثية) ◄── [PostGIS / GeoJSON Standardized Color Layers]
              │
              ▼
   8. وَصْل | WASL (وكيل المراقبة الزمنية) ◄── [ORB Homography Keypoint Delta Progression]
              │
              ▼
   9. إتْقان | ITQAN (وكيل المراجعة والاعتماد)  ◄── [Specialist Override, Sign-off & Audit Log]
              │
              ▼
    [Signed PDF Conservation Report Generated]
```

### The 9 Specialized Agents:

1. **رَصْد | RASD (Field Intelligence Agent / وكيل الفحص الميداني):** Coordinates mobile field inspection intake, device camera capture, GPS coordinate logging, offline draft caching, and synchronization queue.
2. **سِتْر | SITR (Privacy Protection Agent / وكيل حماية الخصوصية):** Executes local face detection and selective Gaussian blurring strictly before external AI services or storage, ensuring compliance with the Saudi Personal Data Protection Law (PDPL) while preserving architectural masonry details.
3. **مِعْيار | MI’YAR (Image Quality Agent / وكيل جودة الصور):** Evaluates photographic sharpness via variance of the Laplacian, illumination distribution, shadow/highlight clipping, and resolution. Gates the pipeline: unsuitable photographs are halted with actionable retake recommendations.
4. **بَصيرة | BASEERAH (Damage Detection Agent / وكيل اكتشاف التلف):** Real computer vision segmentation pipeline detecting:
   - **Cracks:** Morphological Black Top-Hat transform and ridge filters.
   - **Visible Moisture Indicators:** HSV dampness thresholding (strictly labeled *“Visible Moisture Indicator”*).
   - **Erosion:** Sobel texture gradient magnitude and contour furrowing.
   - **Loss of Earthen Material:** Core void extraction and wall hollow detection.
   - **Surface Coating Deterioration:** High-frequency render delamination and flaking Nourah wash.
   - Includes extensible adapter interface for deep learning weights (YOLOv8-Seg / U-Net / DeepCrack).
5. **مِيزان | MIZAN (Damage Analysis Agent / وكيل تحليل التلف):** Quantifies defect boundaries, computes frame area percentages, estimates crack length in centimeters via medial axis transform, identifies compound hazards (e.g., moisture penetrating crack fissures), and assigns preliminary severity priorities (*Low, Moderate, High, Critical / Urgent Review Required*). Explicitly labeled as inspection triage priorities, not structural engineering declarations.
6. **رِواق | RIWAQ (Conservation Knowledge Agent / وكيل المعرفة والترميم):** Semantic RAG system querying verified At-Turaif UNESCO specifications and Saudi Heritage Commission manuals. Emits structured technical guidance: causes, methods, materials (alluvial clay, fermented tibn, nourah, tamarisk wood), tools, and mandatory precautions.
   - **Mandatory Conservation Mandate:** Strictly prohibits modern Ordinary Portland Cement (OPC) or impermeable resins.
7. **دَليل | DALEEL (Heritage Mapping Agent / وكيل الخرائط التراثية):** Generates standardized GeoJSON feature collections for Leaflet interactive mapping with official color coding:
   - **Cracks:** Red (`#E63946`)
   - **Moisture indicators:** Blue (`#1D3557`)
   - **Erosion:** Orange (`#E76F51`)
   - **Loss of earthen material:** Dark Orange (`#C85A17`)
   - **Surface coating deterioration:** Yellow (`#E9C46A`)
   - **Reviewed and resolved:** Green (`#2A9D8F`)
8. **وَصْل | WASL (Temporal Monitoring Agent / وكيل المراقبة الزمنية):** Aligns multi-temporal photographs of identical earthen walls using ORB feature keypoint matching and RANSAC homography. Calculates defect expansion velocity (delta area %) and flags non-comparable photo angles.
9. **إتْقان | ITQAN (Expert Review Agent / وكيل مراجعة المختص):** Enables qualified heritage specialists to review evidence, adjust bounding boxes, override classifications, change severities, approve or reject conservation approaches, and record an immutable audit trail.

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

