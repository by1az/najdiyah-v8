import { NextRequest, NextResponse } from 'next/server';

const BACKEND_URL = process.env.BACKEND_API_URL || 'http://127.0.0.1:8000';

export async function GET(req: NextRequest) {
  try {
    const sessionCookie = req.cookies.get('najdiyah_session_token');
    if (!sessionCookie || !sessionCookie.value) {
      return NextResponse.json(
        { detail: 'غير مصادق (No active session cookie).' },
        { status: 401 }
      );
    }

    const token = sessionCookie.value;

    // Validate with backend /api/auth/me using real JWT
    const backendRes = await fetch(`${BACKEND_URL}/api/auth/me`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });

    if (!backendRes.ok) {
      const err = await backendRes.json().catch(() => ({ detail: 'Session expired' }));
      const resp = NextResponse.json(
        { detail: err.detail || 'انتهت صلاحية الجلسة.' },
        { status: backendRes.status }
      );
      // Delete stale cookie
      resp.cookies.delete('najdiyah_session_token');
      return resp;
    }

    const user = await backendRes.json();
    return NextResponse.json({
      authenticated: true,
      user: {
        id: user.id,
        username: user.username,
        full_name: user.full_name,
        role: user.role,
        email: user.email
      }
    });
  } catch (error: any) {
    return NextResponse.json({ detail: error.message || 'خطأ في التحقق من الجلسة.' }, { status: 500 });
  }
}

