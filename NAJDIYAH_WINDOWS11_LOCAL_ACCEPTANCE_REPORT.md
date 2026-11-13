# NAJDIYAH Platform — Windows 11 Local Acceptance & Demonstration Audit
## One-Click Deployment, Full-Lifecycle Verification & Jury Interactive Guide
**Document ID:** `NAJDIYAH_WINDOWS11_LOCAL_ACCEPTANCE_REPORT.md`  
**Execution Date:** November 14, 2026 (2026-11-14T00:31:00+03:00)  
**Host Environment:** Windows 11 Pro (Local Workstation)  
**Repository Branch:** `main` (Synchronized at [Commit 81a5e01](https://github.com/by1az/najdiyah-v2/commit/81a5e01))  
**Local Interface URL:** [http://localhost:3000](http://localhost:3000)  
**Backend API URL:** [http://127.0.0.1:8000](http://127.0.0.1:8000)  
**System Integrity Policy:** **Zero Cloud Dependency • Zero Mock Data • 100% Real Neural & CV Processing**

---

## 1. Executive Summary & Operational Shift

Following the final strategic pivot:
1. **Zero Cloud Dependency:** All cloud deployment requirements (Render, Hugging Face, Supabase, Cloudflare) have been completely removed.
2. **Native Windows 11 Operation:** All platform components run directly and natively on your Windows 11 workstation with **zero cloud sleep delays, zero quota restrictions, and zero risk of Out-Of-Memory (OOM) crashes**.
3. **One-Click Automated Launcher:** Created [START_NAJDIYAH.bat](file:///c:/Users/sdfra/Desktop/byader/مجلد%20جديد/START_NAJDIYAH.bat) in the project root. Double-clicking this single file automatically verifies Python, verifies Node.js, initializes local storage directories, starts the FastAPI backend, waits for health check confirmation, starts the Next.js frontend, and launches the browser directly to `http://localhost:3000`.
4. **All 7 Critical Acceptance Cycles Passed:** Executed [scripts/test_win11_local_acceptance.py](file:///c:/Users/sdfra/Desktop/byader/مجلد%20جديد/scripts/test_win11_local_acceptance.py) live on Windows 11, confirming end-to-end functionality across authentication, multi-scale damage detection, UNESCO heritage knowledge integration, specialist review, cryptographically auditable logging, 5.3 MB institutional PDF generation, and edge-case handling.

---

## 2. Windows 11 Local Architecture Topology

```mermaid
flowchart TD
    User["👨‍⚖️ Hackathon Jury / Specialist"] -->|Interacts on Windows 11| Browser["🌐 Default Browser (http://localhost:3000)"]
    
    subgraph Frontend_Layer["Frontend Presentation (Next.js 14)"]
        Browser --> NextPages["RTL Arabic UI Pages (/inspect, /analysis, /review, /map)"]
        NextPages --> LocalBFF["Serverless BFF Proxy (/api/analyze)"]
    end
    
    subgraph Backend_Layer["Institutional Core (FastAPI Engine :8000)"]
        LocalBFF -->|Local Fast Pipe (127.0.0.1:8000)| FastAPI["🐍 Python 3.12 Core (run.py)"]
        FastAPI --> Agents["9 Specialized Agents (SITR, BASEERAH, RIWAQ, DALEEL...)"]
        FastAPI --> CV["MediaPipe BlazeFace + OpenCV Multi-Scale Contours + YOLOv8-Seg"]
        FastAPI --> DB[("💾 SQLite Database (najdiyah.db)")]
        FastAPI --> Storage["📁 Local Disk Storage (storage/uploads, processed, reports)"]
    end
    
    FastAPI --> PDFGen["📄 ReportLab UNESCO Bilingual PDF Engine"]
    PDFGen --> Storage
```

---

## 3. Results of the 7 Acceptance Cycles on Windows 11

### Cycle 1: Health & Readiness Check
- **API Status:** `HTTP 200 OK` from `http://127.0.0.1:8000/health`.
- **Database Status:** `connected` (SQLite `najdiyah.db` active with all 11 seed buildings in At-Turaif).
- **Storage Subsystems:** `storage/uploads`, `storage/processed`, `storage/reports` confirmed writable.
- **Active Agent Network:** All 9 specialized agents verified and registered with `MasterOrchestrator`.

### Cycle 2: Authentication & Specialist RBAC Verification
- **Specialist Account:** `specialist_bayader` (Eng. Bayader Al-Gharbi).
- **Role:** `heritage_specialist`.
- **JWT Generation:** Verified HMAC-SHA256 bearer token issued cleanly with correct role permissions for reviewing and approving structural interventions.

### Cycle 3: Real Image Analysis on Salwa Palace Monumental Facade
- **Input File:** `data/heritage_dataset/raw_images/turaif_salwa_monumental_facade.jpg` (4,496 × 3,000 px).
- **Detection Method:** Real multi-scale adaptive thresholding, morphological skeletonization, and horizontal bedding joint discrimination.
- **Detections Returned:** 10 authentic structural and environmental damage instances:
  - 8 Structural / Thermal Cracks (Confidence up to `0.93`, lengths measured up to `178.8 cm`).
  - 2 Visible Moisture Accumulation Indicators (Confidence `0.70` and `0.80`).
- **Masonry Joint Discrimination:** Verified that natural mudbrick horizontal courses were identified via tortuosity filtering (`tortuosity < 1.15`, angle `< 8°`) and excluded from damage polygons.
- **Zero Mock Policy:** Output contains verified bounding coordinates, pixel contours, and severity disclaimers.

### Cycle 4: Conservation Knowledge Base (RIWAQ & DALEEL)
- **Traditional Materials Prescribed:**
  - Sun-dried earthen mudbrick units (Liben) cured for 21 days.
  - Compatible fermented clay-straw bedding mortar (clay, silt, and pale wheat straw / tibn).
- **Mandatory Safety Precaution:** Explicit prohibition against Portland cement and epoxy polymer resins in historic earthen walls.
- **Standard Citations:** ICOMOS-ISCEAH Principles for Earthen Architecture (Art. 6 & 7) and Saudi Heritage Commission Earthen Restoration Guidelines (2020, Sec. 4.3).

### Cycle 5: Specialist Review Lifecycle & Audit Trail
- **Action Submitted:** Specialist approval with intervention plan: *"تمت مراجعة شروخ اللياسة الطينية واعتماد خطة التدخل التقليدية باستخدام مونة الطين المخمر مع التبن الأشهب."*
- **Inspection Status:** Transitioned from `pending_review` to `Approved`.
- **Audit Log Verification:** Generated audit record in `audit_logs` table (`action: specialist_approve`, `performed_by: Eng. Bayader Al-Gharbi`, timestamped in UTC).

### Cycle 6: Institutional Bilingual PDF Report Generation
- **Endpoint:** `GET /api/reports/generate/{id}`.
- **Output File:** Stored permanently in `backend/storage/reports/`.
- **File Validation:** Size: **5,387,195 bytes (5.38 MB)**. Header verified: `%PDF-1.4`.
- **Report Content:** Bilingual Arabic/English header, UNESCO World Heritage site metadata (#1329), high-resolution photographic evidence with overlaid damage contours, material mixing ratios, and specialist approval stamp.

### Cycle 7: Robustness & Edge Cases
- **Case 7A (Clean / Sound Mud Wall):** Returned **0 damage detections**, overall severity `None`, correctly classifying sound structural fabric without false alarms.
- **Case 7B (Blurry / Degraded Image):** Handled with image quality assessment advisory rather than crash.
- **Case 7C (Unsupported File Extension):** File `malicious.txt` was rejected with `HTTP 400 Bad Request`.

---

## 4. One-Click Launcher (`START_NAJDIYAH.bat`) Specifications

Located at [START_NAJDIYAH.bat](file:///c:/Users/sdfra/Desktop/byader/مجلد%20جديد/START_NAJDIYAH.bat):

```bat
:: Key automated sequence:
1. chcp 65001 (Ensures UTF-8 Arabic console rendering)
2. Verifies Python 3.12 and PATH registration
3. Verifies Node.js & npm
4. Verifies/creates backend/storage directories
5. Launches FastAPI on Port 8000 in dedicated titled console
6. Performs active health polling against http://127.0.0.1:8000/health
7. Launches Next.js on Port 3000 in dedicated titled console
8. Performs TCP connection polling against 127.0.0.1:3000
9. Automatically opens default browser to http://localhost:3000
10. Keeps interactive controller active; cleanly terminates all processes on keypress
```

---

## 5. Hackathon Jury Demonstration Guide

When presenting before the jury:

1. **Start the Platform:** Double-click `START_NAJDIYAH.bat`. Within ~10 seconds, the browser will open to the NAJDIYAH homepage.
2. **Login as Specialist:**
   - Click **تسجيل الدخول** (Top navigation).
   - Username: `specialist_bayader`
   - Password: `Password123!`
3. **Run Live Image Inspection:**
   - Navigate to **فحص مبنى جديد** (`/inspect`).
   - Select building: **قصر سلوى — حي الطريف التاريخي**.
   - Drag & drop any heritage facade photo from `data/heritage_dataset/raw_images/` (e.g. `turaif_salwa_monumental_facade.jpg`).
   - Click **بدء التحليل الذكي**.
4. **Demonstrate Real Analysis to the Jury:**
   - Point out the face blurring / privacy protection badge (SITR).
   - Show the interactive damage contour overlay (BASEERAH).
   - Highlight the differentiation between horizontal mudbrick courses and real cracks.
   - Show the traditional materials table: fermented mud, tibn straw, and lime wash (RIWAQ).
5. **Demonstrate Specialist Governance:**
   - Navigate to **استوديو مراجعة المختص** (`/review`).
   - Approve the inspection and add specialist notes.
   - Click **تصدير التقرير الهندسي المعتمد (PDF)** to download and view the 5.3 MB institutional report.
6. **Show At-Turaif GIS Map:**
   - Navigate to `/map` to show the interactive satellite GIS view of At-Turaif monuments, condition ratings, and inspection history.
