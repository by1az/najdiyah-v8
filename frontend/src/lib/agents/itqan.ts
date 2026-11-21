/**
 * AGENT 6: إتْقان | ITQAN
 * Specialist Review, Heritage Mapping & PDF Reporting Agent
 * Converts findings to GeoJSON feature collections and issues institutional conservation reports in PDF format.
 */

import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import { BuildingRecord, InspectionRecord } from '../storage/db';

export function generateGeoJSONFeatures(
  buildings: BuildingRecord[],
  inspections: InspectionRecord[]
) {
  const features: any[] = [];

  for (const b of buildings) {
    const buildingInspections = inspections.filter(i => i.building_id === b.id);
    const hasCritical = buildingInspections.some(
      i => i.damage_level === 'Critical' || i.damage_level === 'High'
    );

    features.push({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [b.lng, b.lat]
      },
      properties: {
        id: b.id,
        code: b.code,
        name_ar: b.name_ar,
        name_en: b.name_en,
        district_ar: b.district_ar,
        district_en: b.district_en,
        historical_period_ar: b.historical_period_ar,
        total_inspections: buildingInspections.length,
        status: hasCritical ? 'Requires Immediate Triage' : 'Stable Condition',
        marker_color: hasCritical ? '#E63946' : '#10B981'
      }
    });
  }

  return {
    type: 'FeatureCollection',
    features
  };
}

export async function generateClientSidePDF(inspection: InspectionRecord, building?: BuildingRecord): Promise<void> {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4'
  });

  const primaryDark = [27, 67, 50]; // #1B4332
  const goldAccent = [198, 146, 20]; // #C69214

  // Top header banner
  doc.setFillColor(primaryDark[0], primaryDark[1], primaryDark[2]);
  doc.rect(0, 0, 210, 32, 'F');

  // Title
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text('NAJDIYAH | منظومة نَجْدِيّة لحفظ التراث المعماري', 105, 14, { align: 'center' });
  doc.setFontSize(10);
  doc.text('At-Turaif District in Ad-Diriyah (UNESCO World Heritage Site #1329)', 105, 22, { align: 'center' });

  // Inspection Metadata Table
  doc.setTextColor(30, 30, 30);
  doc.setFontSize(12);
  doc.text('1. Institutional Inspection Dossier | بيانات الفحص الميداني', 14, 42);

  const metaRows = [
    ['Inspection Reference Code', inspection.code || 'INSP-TUR-1001'],
    ['Heritage Building', building ? `${building.name_en} (${building.name_ar})` : 'Historic Mudbrick Façade'],
    ['District / Location', building ? `${building.district_en} - At-Turaif` : 'At-Turaif District, Diriyah'],
    ['Inspection Date & Timestamp', new Date(inspection.created_at || Date.now()).toLocaleString()],
    ['Inspector Name', inspection.inspector_name || 'Saudi Heritage Commission Specialist'],
    ['Overall Condition Classification', inspection.damage_level_ar ? `${inspection.damage_level_ar} (${inspection.damage_level})` : 'Under Specialist Review'],
    ['Total Affected Surface Area', `${inspection.affected_area_percentage || 0}% of examined façade`]
  ];

  (doc as any).autoTable({
    startY: 46,
    head: [['Field', 'Technical Specification']],
    body: metaRows,
    theme: 'striped',
    headStyles: { fillColor: primaryDark, textColor: [255, 255, 255] },
    styles: { fontSize: 9, cellPadding: 2.5 }
  });

  let currentY = (doc as any).lastAutoTable.finalY + 10;

  // Add Mask Image if available
  if (inspection.mask_data_url || inspection.image_data_url) {
    const imgData = inspection.mask_data_url || inspection.image_data_url;
    doc.setFontSize(12);
    doc.text('2. Computer Vision Detection Mask | قناع الرصد والتحليل البصري', 14, currentY);
    currentY += 4;
    try {
      doc.addImage(imgData as string, 'JPEG', 14, currentY, 90, 60);
      doc.setDrawColor(primaryDark[0], primaryDark[1], primaryDark[2]);
      doc.setLineWidth(0.5);
      doc.rect(14, currentY, 90, 60);
      
      // Legend alongside image
      doc.setFontSize(9);
      doc.text('Defect Classification Legend:', 110, currentY + 8);
      doc.setTextColor(230, 57, 70); doc.text('■ Cracks (الشروخ والتشققات)', 110, currentY + 16);
      doc.setTextColor(37, 99, 235); doc.text('■ Moisture Indicators (آثار الرطوبة)', 110, currentY + 24);
      doc.setTextColor(147, 51, 234); doc.text('■ Erosion & Voids (التآكل والتجويف)', 110, currentY + 32);
      doc.setTextColor(249, 115, 22); doc.text('■ Coating Delamination (تساقط النورة)', 110, currentY + 40);
      doc.setTextColor(16, 185, 129); doc.text('■ Sound Surface (سطح طيني مستقر)', 110, currentY + 48);

      currentY += 68;
    } catch (e) {
      currentY += 10;
    }
  }

  // Recommendations and Prohibitions
  doc.setTextColor(30, 30, 30);
  doc.setFontSize(12);
  doc.text('3. UNESCO Conservation Directives | توجيهات الحفظ والترميم المعتمدة', 14, currentY);
  currentY += 6;

  const recRows = (inspection.recommendations && inspection.recommendations.length > 0)
    ? inspection.recommendations.map(r => [
        r.damage_class || 'Defect',
        r.treatment_rationale_ar || r.treatment_rationale || 'المعالجة بالمونة الطينية التقليدية',
        r.strict_precautions_ar || 'يحظر استخدام الأسمنت البورتلاندي'
      ])
    : [
        ['Earthen Mudbrick Courses', 'تجديد اللياسة الطينية المخمرة (طين وتبن)', 'يحظر استخدام الأسمنت أو العوازل غير المنفذة'],
        ['Capillary Dampness Area', 'معالجة تصريف مياه الأمطار العلوية والتهوية الطبيعية', 'يحظر حقن الراتنجات الكيميائية الكتيمة']
      ];

  (doc as any).autoTable({
    startY: currentY,
    head: [['Defect Typology', 'Approved Traditional Intervention', 'Strict Prohibitions']],
    body: recRows,
    theme: 'grid',
    headStyles: { fillColor: goldAccent, textColor: [255, 255, 255] },
    styles: { fontSize: 8.5, cellPadding: 2.5 }
  });

  // Footer Disclaimer
  const pageHeight = doc.internal.pageSize.height;
  doc.setFontSize(7.5);
  doc.setTextColor(120, 120, 120);
  doc.text(
    'Notice: Automated preliminary inspection report generated by NAJDIYAH Intelligence Network. Requires certified conservator sign-off before structural intervention.',
    105,
    pageHeight - 8,
    { align: 'center' }
  );

  // Trigger download
  doc.save(`Najdiyah_Conservation_Report_${inspection.code || 'INSP'}.pdf`);
}
