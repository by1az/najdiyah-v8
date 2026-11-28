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

    const backendUrl = process.env.BACKEND_API_URL;

    if (file && backendUrl) {
      try {
        const forwardForm = new FormData();
        forwardForm.append('file', file);
        forwardForm.append('building_id', '1');
        forwardForm.append('notes', 'Analysis via NAJDIYAH API');

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 60000);
        const fastApiRes = await fetch(`${backendUrl}/api/inspections/analyze-direct`, {
          method: 'POST',
          body: forwardForm,
          signal: controller.signal
        });
        clearTimeout(timeout);

        if (fastApiRes.ok) {
          const result = await fastApiRes.json();
          return NextResponse.json({
            source: 'fastapi_orchestrator',
            ...result
          });
        }
      } catch (e) {
        // Fallback to client/serverless intelligence
      }
    }

    // No simulated results: if the analysis engine is unavailable, say so clearly.
    return NextResponse.json(
      {
        error: 'محرك التحليل غير متاح حالياً، ويمكن التحليل مباشرة من المتصفح في صفحة المعمل',
        error_en: 'Analysis engine unavailable. Use the in-browser analysis in the AI Lab.',
        backend_status: backendUrl ? 'unreachable' : 'not_configured'
      },
      { status: 503 }
    );

  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Internal server error during analysis' },
      { status: 500 }
    );
  }
}
