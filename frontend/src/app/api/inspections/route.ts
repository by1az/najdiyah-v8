import { NextRequest, NextResponse } from 'next/server';
import { inspectionsStore } from './store';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const status = searchParams.get('status');
    const buildingId = searchParams.get('building_id');

    let filtered = [...inspectionsStore];

    if (status) {
      filtered = filtered.filter(i => i.status.toLowerCase() === status.toLowerCase());
    }
    if (buildingId) {
      filtered = filtered.filter(i => i.building_id === parseInt(buildingId));
    }

    return NextResponse.json(filtered);
  } catch (err: any) {
    return NextResponse.json(inspectionsStore);
  }
}
