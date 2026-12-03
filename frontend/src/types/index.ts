export interface User {
  id: number;
  username: string;
  email: string;
  full_name: string;
  role: 'field_employee' | 'heritage_specialist' | 'supervisor' | 'admin';
  is_active: boolean;
}

export interface Facade {
  id: number;
  building_id: number;
  name: string;
  orientation: string;
  material_type: string;
  notes?: string;
}

export interface Building {
  id: number;
  code: string;
  name_en: string;
  name_ar: string;
  district: string;
  lat: number;
  lng: number;
  architectural_description?: string;
  current_condition: string;
  responsible_specialist: string;
  created_at: string;
  facades?: Facade[];
}

export interface DamageDetection {
  id: number;
  inspection_id: number;
  damage_class: string;
  confidence: number;
  bbox?: string; // JSON: [x, y, w, h]
  polygon?: [number, number][];
  mask_path?: string;
  polygon_points?: [number, number][]; // optional polygon boundary points [[x, y], ...]
  affected_area_percentage: number;
  estimated_crack_length_cm?: number;
  preliminary_severity: 'Low' | 'Moderate' | 'High' | 'Critical / Urgent Review Required';
  is_uncertain: boolean;
  is_supervised_ai?: boolean;
  specialist_corrected: boolean;
  specialist_notes?: string;
  region_id?: string;
  analytical_zone?: string;
  initial_ai_class?: string;
  initial_severity?: string;
  review_status?: 'pending' | 'accepted' | 'rejected' | 'modified';
  source_agent?: 'BASEERAH' | 'RIWAQ' | 'MIZAN' | 'Specialist' | 'Audited AI'; // MIZAN: records saved before the merge into RIWAQ
  detection_modality?: 'Supervised AI' | 'Visual Morphological' | 'Expert Annotated';
  depth_estimate_mm?: number | null; // null if unmeasured
  created_at: string;
}

export interface ConservationRecommendation {
  id: number;
  inspection_id: number;
  damage_class: string;
  damage_description: string;
  possible_causes: string;
  recommended_approach: string;
  materials_required: string;
  tools_required: string;
  precautions: string;
  specialist_intervention_condition: string;
  reference_source: string;
  reference_section?: string;
  confidence: number;
  limitations?: string;
  approved_by_specialist: boolean;
  created_at: string;
}

export interface Inspection {
  id: number;
  /** RIWAQ consistency-check result (named after the former ITQAN stage in older records) */
  qa?: {
    qa_status: 'passed' | 'needs_review' | 'incomplete' | 'blocked';
    issues: { code: string; level: string; region_id?: string; message_ar: string; message_en: string }[];
    requires_human_review: boolean;
    result_state: 'automated';
    result_state_ar: string;
  };
  /** نَواة | NAWA stage states of the run that produced this record */
  pipeline_stages?: import('../lib/pipelineStages').PipelineStage[];
  inspection_code: string;
  building_id: number;
  facade_id?: number;
  inspector_id?: number;
  status: string;
  notes?: string;
  gps_lat?: number;
  gps_lng?: number;
  original_image_path?: string;
  privacy_image_path?: string;
  faces_detected_count: number;
  quality_score?: number;
  quality_classification?: string;
  quality_details?: string;
  specialist_review_notes?: string;
  reviewed_by?: string;
  reviewed_at?: string;
  created_at: string;
  updated_at: string;
  twin_metadata?: {
    is_geometrically_calibrated: boolean;
    calibration_method?: string;
    wall_dimensions_m?: { width: number; height: number; thickness: number };
    point_cloud_available?: boolean;
    geometric_notes?: string;
  };
  detections: DamageDetection[];
  recommendations: ConservationRecommendation[];
  building?: Building;
}

export interface DashboardStats {
  total_buildings: number;
  total_inspections: number;
  inspections_awaiting_review: number;
  total_damages_detected: number;
  damage_by_category: Record<string, number>;
  high_priority_cases: number;
  critical_defects_count?: number;
  critical_deteriorations?: number;
  total_facades?: number;
  average_image_quality_score?: number;
  face_anonymization_rate?: number;
  recent_inspections: Array<{
    id: number;
    code: string;
    building_name: string;
    building_name_ar: string;
    status: string;
    date: string;
    quality: string;
  }>;
  is_demo_data: boolean;
}

export interface AuditLog {
  id: number;
  entity_type: string;
  entity_id: number;
  action: string;
  performed_by: string;
  previous_state?: string;
  new_state?: string;
  remarks?: string;
  timestamp: string;
}

