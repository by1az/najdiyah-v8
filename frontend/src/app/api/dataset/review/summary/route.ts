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

    const total_images = (data.images || []).length;
    let total_polygons = 0;
    const img_status_counts: Record<string, number> = {};
    const poly_status_counts: Record<string, number> = {};

    for (const img of (data.images || [])) {
      const ist = img.expert_review_status || 'pending_human_expert';
      img_status_counts[ist] = (img_status_counts[ist] || 0) + 1;
      for (const poly of (img.polygons || [])) {
        total_polygons++;
        const pst = poly.annotation_status || 'pending_review';
        poly_status_counts[pst] = (poly_status_counts[pst] || 0) + 1;
      }
    }

    return NextResponse.json({
      dataset_version: data.dataset_version || 'v2.2-frozen-review-ready',
      freeze_status: data.freeze_status || 'LOCKED_FOR_EXPERT_REVIEW',
      freeze_timestamp: data.freeze_timestamp || '2026-11-13T21:30:00Z',
      total_images,
      total_polygons,
      image_statuses: img_status_counts,
      polygon_statuses: poly_status_counts,
      classes: data.damage_classes_yolo_order || [
        'sound_surface',
        'crack',
        'surface_coating_deterioration',
        'erosion_and_material_loss',
        'moisture_indicator'
      ],
      class_instance_counts: data.class_instance_counts || {}
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

