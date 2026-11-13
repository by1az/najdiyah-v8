import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    const presetType = formData.get('preset_type') as string | null;

    if (!file && !presetType) {
      return NextResponse.json(
        { error: 'No image file or preset provided for analysis' },
        { status: 400 }
      );
    }

    const backendUrl = process.env.BACKEND_API_URL || 'http://127.0.0.1:8000';

    if (file) {
      // Validate file extension
      const fileName = file.name;
      const ext = fileName.toLowerCase().split('.').pop();
      if (!['jpg', 'jpeg', 'png', 'webp'].includes(ext || '')) {
        return NextResponse.json(
          { error: 'Invalid file format. Supported formats: JPG, JPEG, PNG, WEBP' },
          { status: 400 }
        );
      }

      // Forward directly to the real FastAPI Preservaton Engine (BASEERAH + SITR + MI'YAR + MIZAN + RIWAQ + DALEEL)
      try {
        const forwardForm = new FormData();
        forwardForm.append('file', file);
        forwardForm.append('building_id', '1');
        forwardForm.append('notes', 'Real-time analysis via NAJDIYAH Live Lab');

        const fastApiRes = await fetch(`${backendUrl}/api/inspections/analyze-direct`, {
          method: 'POST',
          body: forwardForm,
        });

        if (fastApiRes.ok) {
          const result = await fastApiRes.json();
          return NextResponse.json({
            source: 'fastapi_orchestrator',
            ...result
          });
        } else {
          const errData = await fastApiRes.json().catch(() => ({ detail: 'FastAPI Analysis Failed' }));
          return NextResponse.json(
            { error: errData.detail || 'Analysis failed on backend preservation engine' },
            { status: fastApiRes.status }
          );
        }
      } catch (err: any) {
        return NextResponse.json(
          {
            error: `محرك التحليل والذكاء الاصطناعي غير متصل (${backendUrl}). يرجى تشغيل الباك إند عبر الأمر 'python run.py' لتنفيذ خوارزميات الرؤية الحاسوبية على محتوى الصورة الفعلي وتجنب المحاكاة.`,
            backend_status: 'offline',
            details: err.message
          },
          { status: 503 }
        );
      }
    }

    // If preset without file was selected, fetch the preset image from its URL and analyze it
    return NextResponse.json(
      {
        error: 'يرجى رفع أو التقاط صورة فوتوغرافية لتحليلها حاسوبياً عبر منظومة نَجْدِيّة.',
        status: 'file_required'
      },
      { status: 400 }
    );

  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Internal server error during image analysis' },
      { status: 500 }
    );
  }
}
