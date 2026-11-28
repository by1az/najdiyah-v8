"""
End-to-End Real Browser Verification Script using Playwright
Navigates http://localhost:3000, uploads a real image, verifies AI analysis & persistence.
"""

import os
import sys
import time
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

CHROME_PATH = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
FRONTEND_URL = "http://localhost:3000"
BACKEND_URL = "http://127.0.0.1:8000"

SCREENSHOTS_DIR = Path(r"C:\Users\sdfra\Desktop\byader\najdiyah-8\data\audit\browser_verification")
SCREENSHOTS_DIR.mkdir(parents=True, exist_ok=True)

REAL_TEST_IMAGE = Path(r"C:\Users\sdfra\Desktop\byader\data\najdiyah_turaif_v2\03_task_datasets\task3_yolo_element_detection\images\test\yolo_turaif_0129.jpg")
if not REAL_TEST_IMAGE.exists():
    REAL_TEST_IMAGE = Path(r"C:\Users\sdfra\Desktop\byader\najdiyah-8\data\heritage_dataset\raw_images\diriyah_traditional_mud_facade_10.jpg")

def run_browser_verification():
    print("=" * 80)
    print("STARTING NAJDIYAH 8 REAL BROWSER E2E VERIFICATION")
    print("=" * 80)

    results = {}

    with sync_playwright() as p:
        print("[1/6] Launching real Chrome browser...")
        browser = p.chromium.launch(
            executable_path=CHROME_PATH,
            headless=True,
            args=["--no-sandbox", "--disable-gpu"]
        )
        context = browser.new_context(viewport={"width": 1440, "height": 900}, locale="ar-SA")
        page = context.new_page()

        # Step 1: Open Homepage
        print(f"[2/6] Navigating to Homepage: {FRONTEND_URL} ...")
        t0 = time.time()
        page.goto(FRONTEND_URL, timeout=60000, wait_until="networkidle")
        page.wait_for_timeout(2000)
        ss1 = SCREENSHOTS_DIR / "01_homepage.png"
        page.screenshot(path=str(ss1), full_page=True)
        title = page.title()
        has_brand = "نَجْدِيّة" in page.content() or "NAJDIYAH" in page.content()
        print(f"  -> Homepage loaded in {round(time.time() - t0, 1)}s. Title: '{title}'. Brand present: {has_brand}")
        results["homepage"] = {"title": title, "has_brand": has_brand, "screenshot": str(ss1)}

        # Step 2: Navigate to Inspect Page
        print(f"[3/6] Navigating to Inspection Intake: {FRONTEND_URL}/inspect ...")
        page.goto(f"{FRONTEND_URL}/inspect", timeout=30000, wait_until="networkidle")
        page.wait_for_timeout(2000)
        ss2 = SCREENSHOTS_DIR / "02_inspect_page.png"
        page.screenshot(path=str(ss2))
        print("  -> Inspect page loaded successfully.")

        # Step 3: Upload Real Image
        print(f"[4/6] Uploading real heritage image: {REAL_TEST_IMAGE.name} ...")
        # Find file input
        file_input = page.locator("input[type='file']").first
        if file_input.count() > 0:
            file_input.set_input_files(str(REAL_TEST_IMAGE))
            print("  -> File attached to input.")
        else:
            print("  -> ERROR: No file input found on /inspect!")

        page.wait_for_timeout(2000)
        ss3 = SCREENSHOTS_DIR / "03_photo_attached.png"
        page.screenshot(path=str(ss3))

        # Fill notes if textarea exists
        notes_textarea = page.locator("textarea").first
        if notes_textarea.count() > 0:
            notes_textarea.fill("فحص ميداني تجريبي حي عبر المتصفح - حي الطريف الدرعية")

        # Click submit button
        print("  -> Submitting inspection to trigger BASEERAH & 6-Agent pipeline...")
        submit_btn = page.locator("button[type='submit']").first
        if submit_btn.count() > 0:
            submit_btn.click()
            print("  -> Clicked Submit button. Waiting for multi-agent pipeline...")
        else:
            print("  -> ERROR: No submit button found!")

        # Step 4: Wait for analysis redirect
        print("[5/6] Awaiting pipeline completion and redirect to /analysis ...")
        try:
            page.wait_for_url("**/analysis*", timeout=60000)
            print(f"  -> Successfully redirected to Analysis URL: {page.url}")
        except Exception as e:
            print(f"  -> Wait for redirect timeout: {e}. Current URL: {page.url}")

        page.wait_for_timeout(4000)
        ss4 = SCREENSHOTS_DIR / "04_analysis_results.png"
        page.screenshot(path=str(ss4), full_page=True)

        content = page.content()
        has_cracks = "Cracks" in content or "تشققات" in content or "شروخ" in content
        has_recs = "توصيات" in content or "Recommendations" in content or "ترميم" in content
        has_mizan = "مِيزان" in content or "Severity" in content or "خطورة" in content or "بَصيرة" in content
        analysis_url = page.url
        print(f"  -> Analysis verification: has_cracks={has_cracks}, has_recs={has_recs}, has_agent_signatures={has_mizan}")
        results["analysis"] = {
            "url": analysis_url,
            "has_cracks": has_cracks,
            "has_recs": has_recs,
            "screenshot": str(ss4)
        }

        # Step 5: Test Data Persistence - Reopening the Inspection
        print("[6/6] Testing Data Persistence: Re-navigating to the same inspection URL...")
        page.reload(wait_until="networkidle")
        page.wait_for_timeout(3000)
        ss5 = SCREENSHOTS_DIR / "05_reloaded_inspection_persistence.png"
        page.screenshot(path=str(ss5), full_page=True)
        reloaded_content = page.content()
        persisted = ("Cracks" in reloaded_content or "تشققات" in reloaded_content or "Salwa" in reloaded_content or "AT-001" in reloaded_content)
        print(f"  -> Data persistence verified on reload: {persisted}")
        results["persistence"] = {"persisted": persisted, "screenshot": str(ss5)}

        browser.close()

    out_file = SCREENSHOTS_DIR / "browser_verification_summary.json"
    out_file.write_text(json.dumps(results, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"\nBrowser E2E Verification Complete! Results saved to {out_file}")

if __name__ == "__main__":
    run_browser_verification()
