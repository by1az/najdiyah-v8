import { Building, Inspection, DashboardStats, AuditLog } from '../types';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '';

export const api = {
  // Buildings & Stats
  async getStats(): Promise<DashboardStats> {
    const res = await fetch(`${API_BASE}/api/buildings/dashboard/stats`);
    if (!res.ok) throw new Error('Failed to fetch dashboard stats');
    return res.json();
  },

  async getBuildings(): Promise<Building[]> {
    const res = await fetch(`${API_BASE}/api/buildings/`);
    if (!res.ok) throw new Error('Failed to fetch buildings registry');
    return res.json();
  },

  async getBuilding(id: number): Promise<Building> {
    const res = await fetch(`${API_BASE}/api/buildings/${id}`);
    if (!res.ok) throw new Error('Failed to fetch building detail');
    return res.json();
  },

  // Inspections
  async getInspections(status?: string, buildingId?: number): Promise<Inspection[]> {
    let url = `${API_BASE}/api/inspections/?`;
    if (status) url += `status=${encodeURIComponent(status)}&`;
    if (buildingId) url += `building_id=${buildingId}&`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Failed to fetch inspections');
    return res.json();
  },

  async getInspection(id: number): Promise<Inspection> {
    const res = await fetch(`${API_BASE}/api/inspections/${id}`);
    if (!res.ok) throw new Error('Failed to fetch inspection details');
    return res.json();
  },

  async submitInspection(formData: FormData): Promise<Inspection> {
    const res = await fetch(`${API_BASE}/api/inspections/submit`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Failed to submit inspection' }));
      throw new Error(err.detail || 'Submission failed');
    }
    return res.json();
  },

  // Specialist Review
  async submitReview(inspectionId: number, action: 'approve' | 'reject' | 'request_inspection', notes: string, correctedDetections?: any[]) {
    const res = await fetch(`${API_BASE}/api/review/${inspectionId}/action`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action,
        notes,
        corrected_detections: correctedDetections,
      }),
    });
    if (!res.ok) throw new Error('Failed to submit specialist review');
    return res.json();
  },

  async getAuditLogs(entityId?: number): Promise<AuditLog[]> {
    let url = `${API_BASE}/api/review/audit-logs`;
    if (entityId) url += `?entity_id=${entityId}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Failed to fetch audit logs');
    return res.json();
  },

  // Knowledge & Maps
  async searchKnowledge(query?: string, damageClass?: string) {
    let url = `${API_BASE}/api/knowledge/search?`;
    if (query) url += `q=${encodeURIComponent(query)}&`;
    if (damageClass) url += `damage_class=${encodeURIComponent(damageClass)}&`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Failed to query knowledge base');
    return res.json();
  },

  async getGeoJson(category?: string, severity?: string) {
    let url = `${API_BASE}/api/maps/geojson?`;
    if (category) url += `category=${encodeURIComponent(category)}&`;
    if (severity) url += `severity=${encodeURIComponent(severity)}&`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('Failed to fetch heritage map GeoJSON');
    return res.json();
  },

  async getAgents() {
    const res = await fetch(`${API_BASE}/api/agents/`);
    if (!res.ok) throw new Error('Failed to query agent orchestration status');
    return res.json();
  },

  getReportDownloadUrl(inspectionId: number) {
    return `${API_BASE}/api/reports/generate/${inspectionId}`;
  },

  // Specialist Benchmark & Evaluation
  async getEvaluationMetrics() {
    const res = await fetch(`${API_BASE}/api/evaluation/metrics`);
    if (!res.ok) throw new Error('Failed to fetch evaluation metrics');
    return res.json();
  },

  async getInspectionBenchmark(inspectionId: number) {
    const res = await fetch(`${API_BASE}/api/evaluation/inspection/${inspectionId}`);
    if (!res.ok) throw new Error('Failed to fetch inspection benchmark');
    return res.json();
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

