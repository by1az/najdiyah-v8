import { NextRequest, NextResponse } from 'next/server';
import { verifyToken, SESSION_COOKIE } from './auth';

/**
 * Validates the specialist's session and role and returns the signed-off decision.
 * The decision is then stored in the reviewer's browser (no server-side files).
 */
export async function handleReviewDecision(req: NextRequest, kind: 'polygon' | 'image') {
  const origin = req.headers.get('origin');
  if (origin && origin !== req.nextUrl.origin) {
    return NextResponse.json({ detail: 'Origin mismatch.' }, { status: 403 });
  }
  const user = verifyToken(req.cookies.get(SESSION_COOKIE)?.value);
  if (!user) return NextResponse.json({ detail: 'يجب تسجيل الدخول.' }, { status: 401 });
  if (!['heritage_specialist', 'supervisor', 'admin'].includes(user.role)) {
    return NextResponse.json({ detail: 'هذا الدور لا يملك صلاحية المراجعة.' }, { status: 403 });
  }
  const body = await req.json().catch(() => null);
  if (!body || !body.image_id) return NextResponse.json({ detail: 'بيانات ناقصة.' }, { status: 400 });
  return NextResponse.json({
    status: 'recorded',
    kind,
    ...body,
    reviewed_by: user.full_name,
    reviewed_by_username: user.username,
    reviewed_at: new Date().toISOString()
  });
}
