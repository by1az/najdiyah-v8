import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

const MANIFEST_PATH = path.resolve(process.cwd(), '..', 'data', 'heritage_dataset', 'metadata_manifest.json');
const ALT_MANIFEST_PATH = path.resolve(process.cwd(), 'data', 'heritage_dataset', 'metadata_manifest.json');

function getManifestPath(): string {
  if (fs.existsSync(MANIFEST_PATH)) return MANIFEST_PATH;
  if (fs.existsSync(ALT_MANIFEST_PATH)) return ALT_MANIFEST_PATH;
  return MANIFEST_PATH;
}

export async function GET(req: NextRequest) {
  try {
    const p = getManifestPath();
    if (!fs.existsSync(p)) {
      return NextResponse.json({ error: 'Manifest not found' }, { status: 404 });
    }
    const raw = fs.readFileSync(p, 'utf-8');
    const data = JSON.parse(raw);
    return NextResponse.json(data.images || []);
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

