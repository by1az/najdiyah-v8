import { NextResponse } from 'next/server';
import manifest from '../../../../../lib/data/dataset_manifest.json';

export const dynamic = 'force-static';

export async function GET() {
  return NextResponse.json((manifest as any).images || []);
}
