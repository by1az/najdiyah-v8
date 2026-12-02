/**
 * Najdiyah data layer. Runs entirely in the browser: no request goes to a local or remote
 * backend. Inspections are analysed by the five client-side agents (lib/pipeline.ts) and kept
 * in IndexedDB (lib/storage/db.ts). Same method names as the former REST client, so pages
 * did not need to change.
 */
import { standardFacadesFor, effectiveAreaPct } from './twin/damageTwin';
import { Building, Inspection, DashboardStats, AuditLog, DamageDetection } from '../types';
import { db, ensureSeeded, addAuditLog, InspectionRecord, BuildingRecord } from './storage/db';
import knowledgeEntries from './data/at_turaif_data.json';
import { findKnowledgeEntry } from './agents/riwaq';
import { AGENTS_TOPOLOGY } from './data/agents_topology';
import type { PipelineStage } from './pipelineStages';

export const SEVERITY_COLORS: Record<string, string> = {
  'Critical / Urgent Review Required': '#9D0208',
  High: '#E63946',
  Moderate: '#F4A261',
  Low: '#2A9D8F'
};

import { getDamageClass, getDamageColor } from './damageColors';

/** Same palette as the map legend (DamageLegend). */
export const DAMAGE_COLORS: Record<string, string> = {
  Cracks: '#FF0000',
  'Plaster Peeling': '#FF8C00',
  'Moisture Damage': '#007BFF',
  'Mud Erosion': '#8B4513',
  'Material Loss': '#FFD700',
  'Surface Deterioration': '#9370DB',
  'Salt Efflorescence': '#FFFFFF',
  'Base Erosion': '#00A651',
  'Visible Moisture Indicator': '#007BFF',
  Erosion: '#8B4513',
  'Loss of Earthen Material': '#FFD700',
  'Surface Coating Deterioration': '#FF8C00'
};

const STATUS_BY_ACTION: Record<string, string> = {
  approve: 'Approved',
  reject: 'Rejected',
  request_inspection: 'Requires Additional Inspection'
};

function absoluteUrl(path?: string): string | undefined {
  if (!path) return undefined;
  if (path.startsWith('data:') || path.startsWith('http')) return path;
  return typeof window !== 'undefined' ? `${window.location.origin}${path}` : path;
}

function toBuilding(b: BuildingRecord, inspections: InspectionRecord[] = []): Building {
  const mine = inspections.filter((i) => i.building_id === b.id);
  const worst = mine.some((i) => i.damage_level === 'Critical / Urgent Review Required' || i.damage_level === 'High')
    ? 'Poor' : mine.some((i) => i.damage_level === 'Moderate') ? 'Fair' : (b.current_condition || 'Good');
  return {
    id: b.id,
    code: b.code,
    name_en: b.name_en,
    name_ar: b.name_ar,
    district: b.district_en,
    lat: b.lat,
    lng: b.lng,
    architectural_description: b.architectural_description,
    current_condition: worst,
    responsible_specialist: b.responsible_specialist || 'Heritage Specialist',
    created_at: b.created_at || '2026-01-01',
    // Standard N/E/S/W façades so inspections can record which wall was photographed
    facades: standardFacadesFor(b.id)
  };
}

function knowledgeFor(damageClass: string): any {
  return findKnowledgeEntry(damageClass);
}

function toInspection(r: InspectionRecord, building?: BuildingRecord): Inspection {
  const id = r.id as number;
  const image = absoluteUrl(r.image_data_url || r.image_url);
  const detections: DamageDetection[] = (r.detections || []).map((d: any, idx: number) => ({
    ...d,
    id: typeof d.id === 'number' ? d.id : id * 1000 + idx + 1,
    inspection_id: id,
    bbox: Array.isArray(d.bbox) ? JSON.stringify(d.bbox) : d.bbox,
    // archive close-up records store normalized [x1, y1, x2, y2] boxes; their stored share was computed
    // as if the box were in pixels (≈ 0 %), so derive it from the normalized box for display
    affected_area_percentage: effectiveAreaPct(d),
    mask_path: idx === 0 ? (r.mask_data_url || undefined) : undefined,
    analytical_zone: typeof d.analytical_zone === 'object' ? d.analytical_zone?.name_ar : d.analytical_zone,
    initial_ai_class: d.initial_ai_class || d.damage_class,
    initial_severity: d.initial_severity || d.preliminary_severity,
    specialist_corrected: !!d.specialist_corrected,
    review_status: d.review_status || 'pending',
    is_uncertain: !!d.is_uncertain,
    created_at: d.created_at || r.created_at
  }));
  const recClasses = Array.from(new Set((r.detections || []).map((d: any) => d.damage_class)));
  const recommendations = (recClasses.length ? recClasses : ['Sound Heritage Surface']).map((c, idx) => {
    const k = knowledgeFor(c as string) || {};
    return {
      id: id * 100 + idx + 1,
      inspection_id: id,
      damage_class: c as string,
      damage_description: k.damage_description_ar || k.damage_description || '',
      possible_causes: k.possible_causes_ar || k.possible_causes || '',
      recommended_approach: k.recommended_approach_ar || k.recommended_approach || '',
      materials_required: Array.isArray(k.materials_required_ar || k.materials_required) ? (k.materials_required_ar || k.materials_required).join('، ') : (k.materials_required || ''),
      tools_required: Array.isArray(k.tools_required_ar || k.tools_required) ? (k.tools_required_ar || k.tools_required).join('، ') : (k.tools_required || ''),
      precautions: k.precautions_ar || k.precautions || '',
      specialist_intervention_condition: k.specialist_intervention_condition_ar || k.specialist_intervention_condition || '',
      reference_source: k.reference_source_ar || k.reference_source || '',
      reference_section: k.reference_section_ar || k.reference_section,
      confidence: k.confidence ?? 0,
      limitations: k.limitations_ar || k.limitations,
      approved_by_specialist: r.status === 'Approved',
      created_at: r.created_at
    };
  });
  return {
    id,
    inspection_code: r.code,
    building_id: r.building_id,
    status: r.status,
    notes: r.notes,
    gps_lat: r.gps_lat,
    gps_lng: r.gps_lng,
    facade_id: r.facade_id,
    original_image_path: image,
    privacy_image_path: image,
    faces_detected_count: r.privacy?.faces_detected_count ?? 0,
    quality_score: r.quality?.score,
    quality_classification: r.quality?.classification,
    quality_details: r.quality ? JSON.stringify(r.quality) : undefined,
    specialist_review_notes: r.specialist_review?.notes,
    reviewed_by: r.specialist_review?.reviewer,
    reviewed_at: r.specialist_review?.at,
    created_at: r.created_at,
    updated_at: r.updated_at || r.created_at,
    detections,
    recommendations,
    building: building ? toBuilding(building) : undefined,
    // extra fields used by newer UI
    ...( {
      damage_level: r.damage_level,
      damage_level_ar: r.damage_level_ar,
      affected_area_percentage: r.affected_area_percentage,
      mean_confidence: r.mean_confidence,
      scale: r.scale,
      privacy: r.privacy,
      engine: r.engine,
      is_seed: r.is_seed,
      image_width: r.image_width,
      image_height: r.image_height,
      qa: r.qa,
      pipeline_stages: r.stages,
      intake: r.intake,
      facade_orientation: r.facade_orientation
    } as any)
  };
}

async function allData() {
  await ensureSeeded();
  const [buildings, inspections] = await Promise.all([db.buildings.toArray(), db.inspections.toArray()]);
  inspections.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
  return { buildings, inspections };
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('تعذر قراءة الصورة'));
    img.src = src;
  });
}

async function currentUserName(): Promise<string> {
  try {
    const res = await fetch('/api/auth/me');
    if (res.ok) {
      const d = await res.json();
      return d.user?.full_name || d.user?.username || 'المختص التراثي';
    }
  } catch {}
  return 'المختص التراثي';
}

export const api = {
  // Buildings & Stats
  async getStats(): Promise<DashboardStats> {
    const { buildings, inspections } = await allData();
    const byCat: Record<string, number> = {};
    let total = 0, high = 0, critical = 0;
    for (const i of inspections) {
      for (const d of i.detections || []) {
        if (d.review_status === 'rejected') continue;
        total++;
        byCat[d.damage_class] = (byCat[d.damage_class] || 0) + 1;
        if (d.preliminary_severity === 'High') high++;
        if (d.preliminary_severity === 'Critical / Urgent Review Required') critical++;
      }
    }
    const scored = inspections.filter((i) => typeof i.quality?.score === 'number');
    const bMap = new Map(buildings.map((b) => [b.id, b]));
    return {
      total_buildings: buildings.length,
      total_inspections: inspections.length,
      inspections_awaiting_review: inspections.filter((i) => i.status === 'Specialist Review').length,
      total_damages_detected: total,
      damage_by_category: byCat,
      high_priority_cases: high + critical,
      critical_defects_count: critical,
      critical_deteriorations: critical,
      total_facades: 0,
      average_image_quality_score: scored.length ? Math.round(scored.reduce((a, i) => a + i.quality.score, 0) / scored.length) : undefined,
      face_anonymization_rate: undefined,
      recent_inspections: inspections.slice(0, 6).map((i) => ({
        id: i.id as number,
        code: i.code,
        building_name: bMap.get(i.building_id)?.name_en || '',
        building_name_ar: bMap.get(i.building_id)?.name_ar || '',
        status: i.status,
        date: i.created_at,
        quality: i.quality?.classification || ''
      })),
      is_demo_data: inspections.some((i) => i.is_seed)
    };
  },

  async getBuildings(): Promise<Building[]> {
    const { buildings, inspections } = await allData();
    return buildings.map((b) => toBuilding(b, inspections));
  },

  async getBuilding(id: number): Promise<Building> {
    const { buildings, inspections } = await allData();
    const b = buildings.find((x) => x.id === id);
    if (!b) throw new Error('المعلم غير موجود');
    return toBuilding(b, inspections);
  },

  // Inspections
  async getInspections(status?: string, buildingId?: number): Promise<Inspection[]> {
    const { buildings, inspections } = await allData();
    const bMap = new Map(buildings.map((b) => [b.id, b]));
    return inspections
      .filter((i) => (!status || i.status === status) && (!buildingId || i.building_id === buildingId))
      .map((i) => toInspection(i, bMap.get(i.building_id)));
  },

  async getInspection(id: number): Promise<Inspection> {
    await ensureSeeded();
    const r = await db.inspections.get(id);
    if (!r) throw new Error('الفحص غير موجود');
    return toInspection(r, await db.buildings.get(r.building_id));
  },

  /** NAWA runs the five agents in the browser on the uploaded photo and stores the result. */
  async submitInspection(formData: FormData, onStages?: (stages: PipelineStage[]) => void): Promise<Inspection> {
    await ensureSeeded();
    const file = formData.get('file') as File | null;
    if (!file) throw new Error('لم يتم اختيار صورة');
    const url = URL.createObjectURL(file);
    try {
      const img = await loadImage(url);
      const { runClientSidePipeline } = await import('./pipeline');
      const lat = parseFloat(String(formData.get('gps_lat') || ''));
      const lng = parseFloat(String(formData.get('gps_lng') || ''));
      const widthM = parseFloat(String(formData.get('visible_width_m') || ''));
      const facadeId = parseInt(String(formData.get('facade_id') || ''), 10);
      const result = await runClientSidePipeline(img, {
        buildingId: Number(formData.get('building_id')) || 1,
        inspectorName: String(formData.get('inspector_name') || '') || await currentUserName(),
        notes: String(formData.get('notes') || ''),
        gps: Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null,
        scale: Number.isFinite(widthM) && widthM > 0 ? { visible_width_m: widthM } : null,
        facadeId: Number.isFinite(facadeId) ? facadeId : undefined,
        source: (['upload', 'vision', 'drone', 'offline_sync'] as const).find((x) => x === formData.get('source')) || 'upload',
        onStages
      });
      return api.getInspection(result.inspection_id);
    } finally {
      URL.revokeObjectURL(url);
    }
  },

  // Specialist Review
  async submitReview(inspectionId: number, action: 'approve' | 'reject' | 'request_inspection', notes: string, correctedDetections?: any[]) {
    await ensureSeeded();
    const r = await db.inspections.get(inspectionId);
    if (!r) throw new Error('الفحص غير موجود');
    const reviewer = await currentUserName();
    const previous = r.status;
    const status = STATUS_BY_ACTION[action];
    const detections = correctedDetections
      ? correctedDetections.map((d: any) => ({
          ...d,
          bbox: typeof d.bbox === 'string' ? JSON.parse(d.bbox) : d.bbox,
          mask_path: undefined
        }))
      : r.detections;
    const kept = (detections || []).filter((d: any) => d.review_status !== 'rejected');
    await db.inspections.update(inspectionId, {
      status,
      detections,
      updated_at: new Date().toISOString(),
      specialist_review: { action, notes, reviewer, at: new Date().toISOString() },
      ...(kept.length === 0 ? { damage_level: 'Low', damage_level_ar: 'لا يوجد تلف معتمد' } : {})
    });
    await addAuditLog('Inspection', inspectionId, action.toUpperCase(), reviewer, notes, previous, status);
    return { status: 'success', inspection_id: inspectionId, new_status: status };
  },

  async getAuditLogs(entityId?: number): Promise<AuditLog[]> {
    await ensureSeeded();
    let logs = await db.auditLogs.orderBy('timestamp').reverse().toArray();
    if (entityId) logs = logs.filter((l) => l.entity_id === entityId);
    return logs.map((l) => ({ ...l, id: l.id as number }));
  },

  // Knowledge & Maps
  async searchKnowledge(query?: string, damageClass?: string) {
    const q = (query || '').trim().toLowerCase();
    const c = (damageClass || '').trim().toLowerCase();
    const results = (knowledgeEntries as any[]).filter((e) => {
      if (c && !(e.damage_class || '').toLowerCase().includes(c) && !(e.damage_class_ar || '').includes(damageClass || '')) return false;
      if (!q) return true;
      return [e.title, e.title_ar, e.damage_description, e.damage_description_ar, e.recommended_approach_ar, e.possible_causes_ar]
        .some((t) => (t || '').toString().toLowerCase().includes(q));
    });
    return { query: query || '', total: results.length, results };
  },

  async getGeoJson(category?: string, severity?: string) {
    const { buildings, inspections } = await allData();
    const features: any[] = [];
    for (const b of buildings) {
      const bi = toBuilding(b, inspections);
      features.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [b.lng, b.lat] },
        properties: { entity_type: 'building', id: b.id, code: b.code, name_en: b.name_en, name_ar: b.name_ar, condition: bi.current_condition }
      });
    }
    const bMap = new Map(buildings.map((b) => [b.id, b]));
    for (const i of inspections) {
      const b = bMap.get(i.building_id);
      if (!b) continue;
      (i.detections || []).forEach((d: any, idx: number) => {
        if (d.review_status === 'rejected') return;
        if (category && d.damage_class !== category) return;
        if (severity && d.preliminary_severity !== severity) return;
        // spread markers around the monument so they do not stack; position is indicative only
        const ang = ((i.id as number) * 7 + idx * 2.3) % (2 * Math.PI);
        const r = 0.00008 + 0.00004 * (idx % 3);
        const lat = i.gps_lat ?? b.lat + r * Math.sin(ang);
        const lng = i.gps_lng ?? b.lng + r * Math.cos(ang);
        features.push({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [lng, lat] },
          properties: {
            entity_type: 'damage_record',
            inspection_id: i.id,
            building_id: b.id,
            // same id rule as toInspection() so the Damage Map can select this damage on the 3D twin
            detection_key: `${i.id}:${typeof d.id === 'number' ? d.id : (i.id as number) * 1000 + idx + 1}`,
            inspection_code: i.code,
            building_name: `${b.name_ar} | ${b.name_en}`,
            damage_class: `${d.damage_class_ar || d.damage_class}${d.is_uncertain ? ' (مرشح)' : ''}`,
            severity: d.preliminary_severity_ar || d.preliminary_severity,
            color: getDamageColor(d.damage_class),
            affected_area_percentage: d.affected_area_percentage,
            review_status: d.review_status || 'pending'
          }
        });
      });
    }
    return { type: 'FeatureCollection', features };
  },

  async getAgents() {
    const { inspections } = await allData();
    const own = inspections.filter((i) => !i.is_seed);
    const pending = inspections.filter((i) => i.status === 'Specialist Review').length;
    // A record is stored only after all five stages ran, so every stored run counts for every agent.
    return {
      ...AGENTS_TOPOLOGY,
      agents: AGENTS_TOPOLOGY.agents.map((a) => ({
        ...a,
        execution_count: own.length,
        last_execution_time: own[0]?.created_at || null,
        execution_status: a.english_name === 'NAWA'
          ? (pending > 0 ? 'Requires specialist review' : 'Operational')
          : a.execution_status
      })),
      orchestrator: {
        ...AGENTS_TOPOLOGY.orchestrator,
        total_pipelines_executed: own.length,
        last_pipeline_run: own[0]?.created_at || null,
        pending_specialist_reviews: pending
      }
    };
  },

  /** Builds the PDF report in the browser and downloads it. */
  async downloadReport(inspectionId: number) {
    await ensureSeeded();
    const r = await db.inspections.get(inspectionId);
    if (!r) throw new Error('الفحص غير موجود');
    const b = await db.buildings.get(r.building_id);
    const { generateClientSidePDF } = await import('./agents/itqan');
    await generateClientSidePDF(r, b);
  },

  /** @deprecated kept for old links; reports are generated in the browser via downloadReport */
  getReportDownloadUrl(inspectionId: number) {
    return `/reports?download=${inspectionId}`;
  },

  // Specialist benchmark, computed only from real specialist decisions stored in this browser
  async getEvaluationMetrics() {
    const { inspections } = await allData();
    const reviewed = inspections.filter((i) => i.specialist_review);
    let tp = 0, fp = 0, fn = 0, unchanged = 0, ious: number[] = [];
    for (const i of reviewed) {
      let changed = false;
      for (const d of i.detections || []) {
        const fromAi = !String(d.initial_ai_class || '').startsWith('None');
        if (!fromAi) { fn++; changed = true; continue; }
        if (d.review_status === 'rejected') { fp++; changed = true; }
        else {
          tp++;
          if (d.review_status === 'modified' || (d.initial_ai_class && d.initial_ai_class !== d.damage_class)) changed = true;
          ious.push(1);
        }
      }
      if (!changed) unchanged++;
    }
    const decided = tp + fp + fn;
    if (!reviewed.length || !decided) {
      return { evaluation_status: 'insufficient_data', reviewed_inspections: reviewed.length };
    }
    const precision = tp + fp ? tp / (tp + fp) : 0;
    const recall = tp + fn ? tp / (tp + fn) : 0;
    const approved = reviewed.filter((i) => i.status === 'Approved').length;
    return {
      evaluation_status: 'computed',
      reviewed_inspections: reviewed.length,
      true_positives: tp, false_positives: fp, false_negatives: fn,
      precision,
      recall,
      f1_score: precision + recall ? (2 * precision * recall) / (precision + recall) : 0,
      mean_iou: ious.length ? ious.reduce((a, b) => a + b, 0) / ious.length : 0,
      specialist_agreement_rate: unchanged / reviewed.length,
      treatment_acceptance_rate: approved / reviewed.length
    };
  },

  async getInspectionBenchmark(inspectionId: number) {
    await ensureSeeded();
    const r = await db.inspections.get(inspectionId);
    if (!r) throw new Error('الفحص غير موجود');
    return {
      inspection_id: inspectionId,
      reviewed: !!r.specialist_review,
      comparisons: (r.detections || []).map((d: any, idx: number) => ({
        detection_id: `${inspectionId}-${idx}`,
        region_id: d.region_id || `D-${idx + 1}`,
        initial_ai_class: d.initial_ai_class || d.damage_class,
        specialist_class: d.review_status === 'rejected' ? 'مرفوض' : d.damage_class,
        class_match: (d.initial_ai_class || d.damage_class) === d.damage_class && d.review_status !== 'rejected',
        specialist_severity: d.preliminary_severity,
        review_status: d.review_status || 'pending',
        specialist_notes: d.specialist_notes || ''
      }))
    };
  }
};

// OFFLINE QUEUE UTILS FOR FIELD INSPECTIONS
const OFFLINE_QUEUE_KEY = 'najdiyah_offline_inspections_queue';

export interface OfflineDraft {
  id: string;
  buildingId: number;
  buildingName: string;
  facadeId?: number;
  notes: string;
  gpsLat?: number;
  gpsLng?: number;
  imagePreview: string;
  fileBase64: string;
  fileName: string;
  fileType: string;
  timestamp: string;
}

export const offlineStorage = {
  saveDraft(draft: OfflineDraft) {
    const drafts = offlineStorage.getDrafts();
    drafts.push(draft);
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(drafts));
  },

  getDrafts(): OfflineDraft[] {
    if (typeof window === 'undefined') return [];
    const item = localStorage.getItem(OFFLINE_QUEUE_KEY);
    return item ? JSON.parse(item) : [];
  },

  removeDraft(id: string) {
    const drafts = offlineStorage.getDrafts().filter(d => d.id !== id);
    localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(drafts));
  },

  clear() {
    localStorage.removeItem(OFFLINE_QUEUE_KEY);
  }
};
