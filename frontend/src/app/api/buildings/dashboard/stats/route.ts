import { NextResponse } from 'next/server';
import buildings from '../../../../../lib/data/buildings_seed.json';
import inspections from '../../../../../lib/data/inspections_seed.json';

export const dynamic = 'force-static';

/**
 * Counts for the landing page computed from the shipped seed data (real V5 outputs).
 * The app pages read the visitor's own data from the browser (IndexedDB), not from here.
 */
export async function GET() {
  const insp = inspections as any[];
  return NextResponse.json({
    total_buildings: (buildings as any[]).length,
    total_inspections: insp.length,
    inspections_awaiting_review: insp.filter((i) => (i.detections || []).length > 0).length,
    total_damages_detected: insp.reduce((a, i) => a + (i.detections || []).length, 0),
    source: 'seed'
  });
}
