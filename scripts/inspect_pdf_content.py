import pypdf
import os

pdf_path = r"backend\storage\reports\Najdiyah_Audit_Report_AUDIT-E2E-F6C0B0.pdf"

if not os.path.exists(pdf_path):
    print(f"Error: {pdf_path} does not exist.")
    exit(1)

reader = pypdf.PdfReader(pdf_path)
print(f"Total Pages: {len(reader.pages)}")

full_text = ""
for i, page in enumerate(reader.pages):
    txt = page.extract_text()
    full_text += f"\n--- PAGE {i+1} ---\n" + txt

print("Extracted Length:", len(full_text))
print("First 1000 characters:")
print(full_text[:1000])

# Inspect key elements
elements_check = {
    "Document Header / Title": any(k in full_text for k in ["NAJDIYAH", "Conservation", "Report", "Turaif", "Salwa"]),
    "Inspection Metadata": any(k in full_text for k in ["AUDIT-E2E", "Code", "Building"]),
    "Damage Detections Table": any(k in full_text for k in ["Cracks", "Moisture", "Affected Area", "Severity"]),
    "Conservation Recommendations": any(k in full_text for k in ["Recommendation", "ICOMOS", "Saudi Heritage Commission", "Approach"]),
    "Materials & Tools": any(k in full_text for k in ["Materials", "Tools", "Precautions"]),
    "Specialist Sign-off & Status": any(k in full_text for k in ["Approved", "Reviewer", "Specialist"])
}

print("\n--- Key Elements Audit in PDF ---")
for k, v in elements_check.items():
    print(f"  {k}: {'PASS' if v else 'FAIL'}")

with open("pdf_text_extracted.txt", "w", encoding="utf-8") as f:
    f.write(full_text)
print("Saved extracted PDF text to pdf_text_extracted.txt")

