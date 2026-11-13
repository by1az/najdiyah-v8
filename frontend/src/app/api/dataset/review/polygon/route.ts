import { NextRequest, NextResponse } from 'next/server';

const BACKEND_URL = process.env.BACKEND_API_URL || 'http://127.0.0.1:8000';

export async function POST(req: NextRequest) {
  try {
    // 0. CSRF Protection: Verify Origin header if present
    const origin = req.headers.get('origin');
    if (origin && origin !== req.nextUrl.origin) {
      return NextResponse.json(
        { detail: 'Cross-Site Request Forgery (CSRF) detected: Origin mismatch.' },
        { status: 403 }
      );
    }

    // 1. Check for incoming Authorization header or read HttpOnly session cookie
    let authHeader = req.headers.get('authorization');
    if (!authHeader) {
      const cookie = req.cookies.get('najdiyah_session_token');
      if (cookie && cookie.value) {
        authHeader = `Bearer ${cookie.value}`;
      }
    }

    if (!authHeader) {
      return NextResponse.json(
        { detail: 'Authentication credentials were not provided. Missing Bearer token or session cookie.' },
        { status: 401 }
      );
    }

    const body = await req.json();

    const backendRes = await fetch(`${BACKEND_URL}/api/dataset/review/polygon`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': authHeader
      },
      body: JSON.stringify(body)
    });

    const data = await backendRes.json();
    return NextResponse.json(data, { status: backendRes.status });
  } catch (error: any) {
    return NextResponse.json({ detail: error.message }, { status: 500 });
  }
}
