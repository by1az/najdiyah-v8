import { NextRequest, NextResponse } from 'next/server';

const BACKEND_URL = process.env.BACKEND_API_URL || 'http://127.0.0.1:8000';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { username, password } = body;

    if (!username || !password) {
      return NextResponse.json(
        { detail: 'اسم المستخدم وكلمة المرور مطلوبان.' },
        { status: 400 }
      );
    }

    // Call real backend authentication endpoint
    const backendRes = await fetch(`${BACKEND_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });

    const data = await backendRes.json();

    if (!backendRes.ok) {
      return NextResponse.json(
        { detail: data.detail || 'اسم المستخدم أو كلمة المرور غير صحيحة.' },
        { status: backendRes.status }
      );
    }

    // Return sanitized user profile and set HttpOnly session cookie
    const token = data.access_token;
    const user = data.user;

    const response = NextResponse.json({
      status: 'success',
      user: {
        id: user.id,
        username: user.username,
        full_name: user.full_name,
        role: user.role,
        email: user.email
      }
    });

    // Set secure HttpOnly cookie (never exposed to client javascript)
    const isProd = process.env.NODE_ENV === 'production';
    response.cookies.set('najdiyah_session_token', token, {
      httpOnly: true,
      secure: isProd && req.nextUrl.protocol === 'https:',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 // 24 hours
    });

    return response;
  } catch (error: any) {
    return NextResponse.json({ detail: error.message || 'فشل الاتصال بخادم المصادقة.' }, { status: 500 });
  }
}
