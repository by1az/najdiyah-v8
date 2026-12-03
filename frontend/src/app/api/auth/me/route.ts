import { NextRequest, NextResponse } from 'next/server';
import { verifyToken, SESSION_COOKIE } from '../../../../lib/server/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = verifyToken(req.cookies.get(SESSION_COOKIE)?.value);
  if (!user) {
    // No session is a normal state for visitors, not an error: answer 200 with user: null so the
    // browser does not log a failed request on every page. Protected actions verify the token themselves.
    const resp = NextResponse.json({ authenticated: false, user: null, detail: 'غير مصادق.' });
    if (req.cookies.get(SESSION_COOKIE)) resp.cookies.delete(SESSION_COOKIE);
    return resp;
  }
  return NextResponse.json({ authenticated: true, user });
}
