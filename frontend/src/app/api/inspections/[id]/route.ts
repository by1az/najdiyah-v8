import { NextRequest, NextResponse } from 'next/server';
import { inspectionsStore } from '../store';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const idNum = parseInt(params.id);
  const found = inspectionsStore.find(i => i.id === idNum);
  if (!found) {
    return NextResponse.json({ error: 'Inspection not found' }, { status: 404 });
  }
  return NextResponse.json(found);
}

