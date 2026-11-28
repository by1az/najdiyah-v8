import { NextRequest, NextResponse } from 'next/server';
import { authenticate, createToken, SESSION_COOKIE, SESSION_MAX_AGE } from '../../../../lib/server/auth';

export async function POST(req: NextRequest) {
  try {
    const { username, password } = await req.json();
    if (!username || !password) {
      return NextResponse.json({ detail: 'اسم المستخدم وكلمة المرور مطلوبان.' }, { status: 400 });
    }
    const user = authenticate(username, password);
    if (!user) {
      return NextResponse.json({ detail: 'اسم المستخدم أو كلمة المرور غير صحيحة.' }, { status: 401 });
    }
    const response = NextResponse.json({ status: 'success', user });
    response.cookies.set(SESSION_COOKIE, createToken(user), {
      httpOnly: true,
      secure: req.nextUrl.protocol === 'https:',
      sameSite: 'lax',
      path: '/',
      maxAge: SESSION_MAX_AGE
    });
    return response;
  } catch {
    return NextResponse.json({ detail: 'طلب غير صالح.' }, { status: 400 });
  }
}
