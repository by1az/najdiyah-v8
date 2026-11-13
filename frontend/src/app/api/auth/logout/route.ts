import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  const response = NextResponse.json({
    status: 'success',
    message: 'تم تسجيل الخروج بنجاح.'
  });

  // Delete HttpOnly session cookie
  response.cookies.delete('najdiyah_session_token');
  return response;
}

