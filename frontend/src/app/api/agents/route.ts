import { NextResponse } from 'next/server';
import { AGENTS_TOPOLOGY } from '../../../lib/data/agents_topology';

export const dynamic = 'force-static';

export async function GET() {
  return NextResponse.json(AGENTS_TOPOLOGY);
}
