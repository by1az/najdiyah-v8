import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { verifyToken, SESSION_COOKIE } from '../../../../lib/server/auth';
import { Result, SYSTEM, VISION_MODEL } from '../../../../lib/server/visionPrompt';

/**
 * BASEERAH vision engine: reads one (already anonymised) wall photo with Claude and returns the
 * damage regions for the 8 classes of the project's annotation key, as polygons in normalised
 * coordinates. Requires ANTHROPIC_API_KEY on the server (Netlify environment variable) and a
 * signed-in user, so the key cannot be spent by anonymous traffic.
 */

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ code: 'not_configured', detail: 'محرك الرؤية غير مفعّل على الخادم.' }, { status: 503 });
  }
  const origin = req.headers.get('origin');
  if (origin && origin !== req.nextUrl.origin) {
    return NextResponse.json({ detail: 'Origin mismatch.' }, { status: 403 });
  }
  if (!verifyToken(req.cookies.get(SESSION_COOKIE)?.value)) {
    return NextResponse.json({ code: 'login_required', detail: 'يجب تسجيل الدخول لاستخدام محرك الرؤية.' }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const image: string | undefined = body?.image;
  if (!image || typeof image !== 'string' || image.length > 7_000_000) {
    return NextResponse.json({ detail: 'صورة غير صالحة أو كبيرة جداً.' }, { status: 400 });
  }
  const data = image.replace(/^data:image\/jpeg;base64,/, '');

  const client = new Anthropic();
  try {
    const response = await client.beta.messages.parse({
      model: VISION_MODEL,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium', format: betaZodOutputFormat(Result) },
      system: SYSTEM,
      messages: [{
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } },
          { type: 'text', text: 'Mark every damage region in this wall photo.' }
        ]
      }]
    });

    if (response.stop_reason === 'refusal') {
      return NextResponse.json({ code: 'refused', detail: 'تعذر تحليل هذه الصورة.' }, { status: 422 });
    }
    const parsed = response.parsed_output;
    if (!parsed) {
      return NextResponse.json({ code: 'unparsed', detail: 'لم يرجع المحرك نتيجة صالحة.' }, { status: 502 });
    }
    // keep only well-formed polygons inside the frame
    const detections = parsed.detections
      .map((d) => ({
        ...d,
        confidence: Math.min(1, Math.max(0, d.confidence)),
        polygon: d.polygon
          .filter((p) => p.length >= 2)
          .map((p) => [Math.min(1, Math.max(0, p[0])), Math.min(1, Math.max(0, p[1]))] as [number, number])
      }))
      .filter((d) => d.polygon.length >= 3);
    return NextResponse.json({ engine: 'vision_llm', model: response.model, wall_visible: parsed.wall_visible, detections });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) {
      return NextResponse.json({ code: 'bad_key', detail: 'مفتاح محرك الرؤية غير صحيح.' }, { status: 503 });
    } else if (error instanceof Anthropic.RateLimitError) {
      return NextResponse.json({ code: 'rate_limited', detail: 'المحرك مشغول، يرجى المحاولة بعد قليل.' }, { status: 429 });
    } else if (error instanceof Anthropic.APIError) {
      return NextResponse.json({ code: 'api_error', detail: `خطأ من محرك الرؤية (${error.status}).` }, { status: 502 });
    }
    return NextResponse.json({ code: 'network', detail: 'تعذر الاتصال بمحرك الرؤية.' }, { status: 502 });
  }
}
