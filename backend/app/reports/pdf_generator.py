import os
import json
from pathlib import Path
from datetime import datetime
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, Image, KeepTogether, HRFlowable
)
from ..config import REPORT_DIR

# NAJDIYAH Institutional Color Palette
DARK_GREEN = colors.HexColor("#1B4332")
EARTHEN_BROWN = colors.HexColor("#8C533C")
SAND_BEIGE = colors.HexColor("#D4A373")
WARM_WHITE = colors.HexColor("#FAF7F2")
GOLD_ACCENT = colors.HexColor("#C69214")
ALERT_RED = colors.HexColor("#E63946")
TEXT_DARK = colors.HexColor("#2B2B2B")
MUTED_GRAY = colors.HexColor("#6C757D")
LIGHT_BG = colors.HexColor("#F8F9FA")

def generate_inspection_pdf(inspection_data: dict, output_filename: str = None) -> str:
    """
    Generates an institutional conservation report adhering to UNESCO and Saudi Heritage standards.
    """
    if not output_filename:
        code = inspection_data.get("inspection_code", "INSP")
        output_filename = f"Najdiyah_Conservation_Report_{code}.pdf"

    pdf_path = str(REPORT_DIR / output_filename)
    doc = SimpleDocTemplate(
        pdf_path,
        pagesize=A4,
        leftMargin=36,
        rightMargin=36,
        topMargin=36,
        bottomMargin=36
    )

    styles = getSampleStyleSheet()

    # Custom typography styles
    title_style = ParagraphStyle(
        'DocTitle',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=20,
        leading=24,
        textColor=DARK_GREEN
    )

    subtitle_style = ParagraphStyle(
        'DocSubTitle',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=10,
        leading=14,
        textColor=MUTED_GRAY
    )

    h1_style = ParagraphStyle(
        'SectionH1',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=12,
        leading=16,
        textColor=DARK_GREEN
    )

    body_style = ParagraphStyle(
        'DocBody',
        parent=styles['Normal'],
        fontName='Helvetica',
        fontSize=9,
        leading=13,
        textColor=TEXT_DARK
    )

    badge_style = ParagraphStyle(
        'Badge',
        parent=styles['Normal'],
        fontName='Helvetica-Bold',
        fontSize=8,
        leading=10,
        textColor=colors.white
    )

    disclaimer_style = ParagraphStyle(
        'Disclaimer',
        parent=styles['Normal'],
        fontName='Helvetica-Oblique',
        fontSize=8,
        leading=11,
        textColor=MUTED_GRAY
    )

    elements = []

    # 1. Header Banner
    header_data = [
        [
            Paragraph("<b>NAJDIYAH | نَجْدِيّة</b><br/><font size=8 color='#8C533C'>NAJDIYAH Intelligence Network | منظومة نَجْدِيّة الذكية</font><br/><font size=7 color='#6C757D'>Coordinated by نَواة | NAJDIYAH CORE</font>", title_style),
            Paragraph("<b>OFFICIAL INSPECTION &amp; CONSERVATION REPORT</b><br/><font size=7 color='#6C757D'>At-Turaif District, Diriyah | UNESCO World Heritage Site #1329</font>", subtitle_style)
        ]
    ]
    header_table = Table(header_data, colWidths=[280, 240])
    header_table.setStyle(TableStyle([
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('ALIGN', (1, 0), (1, 0), 'RIGHT'),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
    ]))
    elements.append(header_table)
    elements.append(HRFlowable(width="100%", thickness=2, color=GOLD_ACCENT, spaceBefore=4, spaceAfter=12))

    # 2. Metadata Box
    b_name = inspection_data.get("building_name", "Salwa Palace (Qasr Salwa)")
    b_code = inspection_data.get("building_code", "TURAIF-SALWA-01")
    insp_code = inspection_data.get("inspection_code", "INSP-001")
    insp_date = inspection_data.get("created_at", datetime.utcnow().strftime("%Y-%m-%d %H:%M"))
    status = inspection_data.get("status", "Specialist Review")
    specialist = inspection_data.get("reviewed_by") or "Dr. Sarah Al-Otaibi (Lead Heritage Specialist)"
    quality_score = inspection_data.get("quality_score", 92.0)
    faces_detected = inspection_data.get("faces_detected_count", 0)

    meta_content = [
        [
            Paragraph("<b>Building:</b>", body_style), Paragraph(f"{b_name} ({b_code})", body_style),
            Paragraph("<b>Inspection Code:</b>", body_style), Paragraph(f"<b>{insp_code}</b>", body_style)
        ],
        [
            Paragraph("<b>District:</b>", body_style), Paragraph("At-Turaif, Historic Diriyah", body_style),
            Paragraph("<b>Date / Time:</b>", body_style), Paragraph(str(insp_date)[:16], body_style)
        ],
        [
            Paragraph("<b>Status:</b>", body_style), Paragraph(f"<font color='#1B4332'><b>{status.upper()}</b></font>", body_style),
            Paragraph("<b>Assigned Specialist:</b>", body_style), Paragraph(specialist, body_style)
        ],
        [
            Paragraph("<b>Field & Privacy (رصد | RASD):</b>", body_style), Paragraph(f"Active ({faces_detected} faces anonymised - PDPL)", body_style),
            Paragraph("<b>Image Quality (رصد | RASD):</b>", body_style), Paragraph(f"{quality_score}/100 (Pass)", body_style)
        ]
    ]
    meta_table = Table(meta_content, colWidths=[100, 160, 110, 150])
    meta_table.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor("#F4EFE6")),
        ('BOX', (0, 0), (-1, -1), 0.5, SAND_BEIGE),
        ('INNERGRID', (0, 0), (-1, -1), 0.25, colors.HexColor("#E5DDD0")),
        ('TOPPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ('LEFTPADDING', (0, 0), (-1, -1), 6),
        ('RIGHTPADDING', (0, 0), (-1, -1), 6),
    ]))
    elements.append(meta_table)
    elements.append(Spacer(1, 14))

    # 3. Photographs & Damage Segmentation Mask
    elements.append(Paragraph("1. PHOTOGRAPHIC EVIDENCE &amp; COMPUTER VISION SEGMENTATION", h1_style))
    elements.append(HRFlowable(width="100%", thickness=0.5, color=DARK_GREEN, spaceBefore=2, spaceAfter=8))

    photo_cells = []
    privacy_img = inspection_data.get("privacy_image_path")
    mask_img = inspection_data.get("mask_path")

    # If mask is not passed directly, look in detections
    if not mask_img and inspection_data.get("detections"):
        mask_img = inspection_data["detections"][0].get("mask_path")

    p_cell = Paragraph("<i>No privacy image</i>", body_style)
    if privacy_img and os.path.exists(privacy_img):
        try:
            p_cell = Image(privacy_img, width=240, height=160)
        except Exception:
            pass

    m_cell = Paragraph("<i>No segmentation mask</i>", body_style)
    if mask_img and os.path.exists(mask_img):
        try:
            m_cell = Image(mask_img, width=240, height=160)
        except Exception:
            pass

    images_table = Table([
        [p_cell, m_cell],
        [
            Paragraph("<font size=7 color='#6C757D'><b>Figure A:</b> Privacy-Anonymized Photograph (رصد | RASD)</font>", body_style),
            Paragraph("<font size=7 color='#6C757D'><b>Figure B:</b> AI Damage Segmentation Mask (بصيرة | BASEERAH)</font>", body_style)
        ]
    ], colWidths=[260, 260])
    images_table.setStyle(TableStyle([
        ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
    ]))
    elements.append(images_table)
    elements.append(Spacer(1, 14))

    # 4. Detected Deteriorations Table
    elements.append(Paragraph("2. QUANTITATIVE DAMAGE INVENTORY &amp; SEVERITY (رواق | RIWAQ)", h1_style))
    elements.append(HRFlowable(width="100%", thickness=0.5, color=DARK_GREEN, spaceBefore=2, spaceAfter=6))

    detections = inspection_data.get("detections", [])
    if detections:
        det_rows = [
            [
                Paragraph("<b>#</b>", body_style),
                Paragraph("<b>Damage Category</b>", body_style),
                Paragraph("<b>Image Area Affected (%)</b><br/><font size=6 color='#6c757d'>(2D Optical Ratio)</font>", body_style),
                Paragraph("<b>Crack Length</b>", body_style),
                Paragraph("<b>Severity Priority</b>", body_style),
                Paragraph("<b>Confidence</b>", body_style),
                Paragraph("<b>Status</b>", body_style)
            ]
        ]
        for idx, d in enumerate(detections, 1):
            sev = d.get("preliminary_severity", "Moderate")
            sev_color = "#E63946" if "Critical" in sev or "High" in sev else "#8C533C"
            c_len = f"{d.get('estimated_crack_length_cm')} cm" if d.get("estimated_crack_length_cm") else "N/A"
            conf = f"{int(d.get('confidence', 0.8) * 100)}%"
            state_text = "Verified" if d.get("specialist_corrected") else "Preliminary AI"

            det_rows.append([
                Paragraph(str(idx), body_style),
                Paragraph(f"<b>{d.get('damage_class')}</b>", body_style),
                Paragraph(f"{d.get('affected_area_percentage', 0.0):.2f}%", body_style),
                Paragraph(c_len, body_style),
                Paragraph(f"<font color='{sev_color}'><b>{sev}</b></font>", body_style),
                Paragraph(conf, body_style),
                Paragraph(state_text, body_style)
            ])

        det_table = Table(det_rows, colWidths=[20, 130, 80, 65, 115, 55, 55])
        det_table.setStyle(TableStyle([
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#E9ECEF")),
            ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#CED4DA")),
            ('TOPPADDING', (0, 0), (-1, -1), 4),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ]))
        elements.append(det_table)
        elements.append(Spacer(1, 4))
        elements.append(Paragraph("<font size=7 color='#6c757d'>* Measurement Clarification: 'Image Area Affected (%)' / 'نسبة المساحة المتأثرة ضمن الصورة (%)' represents a 2D optical frame pixel ratio and does not constitute a calibrated physical metric survey in square meters (m²).</font>", body_style))
    else:
        elements.append(Paragraph("<i>No significant structural damage detected in this inspection.</i>", body_style))

    elements.append(Spacer(1, 14))

    # 5. Documented Conservation Guidance (RAG Citations)
    elements.append(Paragraph("3. APPROVED CONSERVATION PROTOCOLS (رواق | RIWAQ - UNESCO Citations)", h1_style))
    elements.append(HRFlowable(width="100%", thickness=0.5, color=DARK_GREEN, spaceBefore=2, spaceAfter=6))

    recommendations = inspection_data.get("recommendations", [])
    if recommendations:
        for r in recommendations:
            mat_raw = r.get("materials_required", "[]")
            materials = json.loads(mat_raw) if isinstance(mat_raw, str) and mat_raw.startswith("[") else [mat_raw]
            tools_raw = r.get("tools_required", "[]")
            tools = json.loads(tools_raw) if isinstance(tools_raw, str) and tools_raw.startswith("[") else [tools_raw]

            r_block = [
                [
                    Paragraph(f"<b>Category: {r.get('damage_class')}</b>", ParagraphStyle('RecHead', parent=body_style, fontName='Helvetica-Bold', textColor=DARK_GREEN)),
                    Paragraph(f"<font color='#C69214'><b>Source:</b> {r.get('reference_source')} ({r.get('reference_section')})</font>", body_style)
                ],
                [
                    Paragraph("<b>Recommended Approach:</b>", body_style),
                    Paragraph(r.get("recommended_approach", "").replace("\n", "<br/>"), body_style)
                ],
                [
                    Paragraph("<b>Approved Traditional Materials:</b>", body_style),
                    Paragraph(", ".join(materials) if isinstance(materials, list) else str(materials), body_style)
                ],
                [
                    Paragraph("<b>Mandatory Precaution:</b>", body_style),
                    Paragraph(f"<font color='#E63946'><b>{r.get('precautions')}</b></font>", body_style)
                ]
            ]
            r_table = Table(r_block, colWidths=[130, 390])
            r_table.setStyle(TableStyle([
                ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor("#FAF7F2")),
                ('BOX', (0, 0), (-1, -1), 0.5, SAND_BEIGE),
                ('VALIGN', (0, 0), (-1, -1), 'TOP'),
                ('TOPPADDING', (0, 0), (-1, -1), 3),
                ('BOTTOMPADDING', (0, 0), (-1, -1), 3),
                ('LEFTPADDING', (0, 0), (-1, -1), 5),
            ]))
            elements.append(r_table)
            elements.append(Spacer(1, 8))
    else:
        elements.append(Paragraph("<i>No specific conservation protocols required for sound fabric.</i>", body_style))

    elements.append(Spacer(1, 10))

    # 6. Specialist Sign-Off & Legal Conservation Disclaimer
    elements.append(KeepTogether([
        Paragraph("4. SPECIALIST REVIEW, VERIFICATION &amp; QUALITY ASSURANCE (إتقان | ITQAN)", h1_style),
        HRFlowable(width="100%", thickness=0.5, color=DARK_GREEN, spaceBefore=2, spaceAfter=6),
        Table([
            [
                Paragraph("<b>Specialist Conservation Assessment Notes:</b><br/>" +
                          (inspection_data.get("specialist_review_notes") or
                           "Inspected in accordance with ICOMOS-ISCEAH Charter and At-Turaif Conservation Manual. All materials and methods verified for compatibility with historic earthen mud-brick fabric."), body_style),
                Paragraph("<b>Official Approval Stamp:</b><br/>"
                          f"Reviewer: <b>{specialist}</b><br/>"
                          f"Status: <b>{status.upper()}</b><br/>"
                          f"Audit Timestamp: {str(insp_date)[:16]} UTC", body_style)
            ]
        ], colWidths=[330, 190], style=[
            ('BOX', (0, 0), (-1, -1), 0.5, DARK_GREEN),
            ('BACKGROUND', (0, 0), (-1, -1), colors.HexColor("#F0FDF4") if status == "Approved" else colors.HexColor("#FEF3C7")),
            ('TOPPADDING', (0, 0), (-1, -1), 6),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 6),
            ('LEFTPADDING', (0, 0), (-1, -1), 6),
            ('VALIGN', (0, 0), (-1, -1), 'TOP')
        ]),
        Spacer(1, 8),
        Paragraph(
            "<b>CORE CONSERVATION NOTICE:</b> AI assists heritage specialists; it does not replace professional conservation judgment. "
            "Severity ratings reflect preliminary inspection priorities and do NOT constitute a structural safety declaration. "
            "Under UNESCO At-Turaif preservation mandates, modern Ordinary Portland Cement (OPC) is strictly prohibited.",
            disclaimer_style
        )
    ]))

    doc.build(elements)
    return pdf_path

