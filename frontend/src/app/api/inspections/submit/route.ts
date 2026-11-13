import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const buildingId = formData.get('building_id') as string || '1';
    const facadeId = formData.get('facade_id') as string || '';
    const notes = (formData.get('notes') as string) || 'Field Inspection intake via Najdiyah Platform';

    if (!file) {
      return NextResponse.json({ error: 'No image file uploaded' }, { status: 400 });
    }

    const backendUrl = process.env.BACKEND_API_URL || 'http://127.0.0.1:8000';

    // 1. Forward directly to real FastAPI preservation backend
    try {
      const fastApiFormData = new FormData();
      fastApiFormData.append('file', file);
      fastApiFormData.append('building_id', buildingId);
      if (facadeId) fastApiFormData.append('facade_id', facadeId);
      if (notes) fastApiFormData.append('notes', notes);

      const gpsLat = formData.get('gps_lat');
      const gpsLng = formData.get('gps_lng');
      if (gpsLat) fastApiFormData.append('gps_lat', gpsLat as string);
      if (gpsLng) fastApiFormData.append('gps_lng', gpsLng as string);

      const fastApiRes = await fetch(`${backendUrl}/api/inspections/submit`, {
        method: 'POST',
        body: fastApiFormData,
      });

      if (fastApiRes.ok) {
        const result = await fastApiRes.json();
        return NextResponse.json(result);
      } else {
        const errJson = await fastApiRes.json().catch(() => ({ detail: 'FastAPI Backend Error' }));
        return NextResponse.json(
          { error: errJson.detail || 'Backend preservation pipeline failed' },
          { status: fastApiRes.status }
        );
      }
    } catch (netErr: any) {
      // Backend is unreachable: report error transparently rather than fabricating mock detections
      return NextResponse.json(
        {
          error: `تعذر الاتصال بمحرك التحليل الخلفي (FastAPI Orchestrator على ${backendUrl}). يرجى التأكد من تشغيل الباك إند عبر 'python run.py' لمعالجة الصورة حاسوبياً وعدم الاعتماد على محاكاة مسبقة البرمجة.`,
          backend_status: 'unreachable',
          details: netErr.message
        },
        { status: 503 }
      );
    }
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Inspection submission failed' }, { status: 500 });
  }
}
