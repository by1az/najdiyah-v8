import { NextRequest, NextResponse } from 'next/server';
import { verifyToken, SESSION_COOKIE } from '../../../../lib/server/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = verifyToken(req.cookies.get(SESSION_COOKIE)?.value);
  if (!user) {
    const resp = NextResponse.json({ detail: 'غير مصادق.' }, { status: 401 });
    if (req.cookies.get(SESSION_COOKIE)) resp.cookies.delete(SESSION_COOKIE);
    return resp;
  }
  return NextResponse.json({ authenticated: true, user });
}
