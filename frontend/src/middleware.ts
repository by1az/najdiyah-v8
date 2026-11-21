import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const url = request.nextUrl.clone();
  const accept = request.headers.get('accept') || '';
  const isDoc = accept.includes('text/html') && !request.headers.get('rsc');
  const ref = request.headers.get('referer') || '';
  const internal = ref.startsWith(request.nextUrl.origin);

  if (
    isDoc &&
    (url.pathname === '/home' ||
      url.pathname === '/home/' ||
      (url.pathname === '/' && !internal && !url.searchParams.has('app')))
  ) {
    url.pathname = '/__theme/landing.html';
    return NextResponse.rewrite(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/', '/home', '/home/'],
};
