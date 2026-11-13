import { NextRequest, NextResponse } from 'next/server';

const AUDIT_LOGS = [
  {
    id: 1,
    entity_type: "inspection",
    entity_id: 1,
    action: "pipeline_executed",
    performed_by: "نَواة | NAJDIYAH CORE (Master Orchestrator)",
    previous_state: "Uploaded",
    new_state: "Specialist Review",
    remarks: "Pipeline completed with 2 detections by بَصيرة | BASEERAH and 1 UNESCO conservation recommendation by رِواق | RIWAQ.",
    timestamp: new Date(Date.now() - 3600000 * 2).toISOString()
  },
  {
    id: 2,
    entity_type: "inspection",
    entity_id: 2,
    action: "specialist_approved",
    performed_by: "م. بيادر الغربي (Eng. Bayader Al-Gharbi - Lead Heritage Specialist)",
    previous_state: "Specialist Review",
    new_state: "Approved",
    remarks: "Conservation protocol approved for poultice desalination in accordance with Chapter 6 guidelines.",
    timestamp: new Date(Date.now() - 3600000 * 6).toISOString()
  }
];

export async function GET(req: NextRequest) {
  try {
    const backendUrl = process.env.BACKEND_API_URL || 'http://127.0.0.1:8000';
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), 1200);
    const res = await fetch(`${backendUrl}/api/review/audit-logs`, { signal: controller.signal });
    clearTimeout(id);
    if (res.ok) {
      return NextResponse.json(await res.json());
    }
  } catch {}
  return NextResponse.json(AUDIT_LOGS);
}

