import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE, readSession } from './lib/session';

export async function middleware(req: NextRequest) {
  const uid = await readSession(req.cookies.get(SESSION_COOKIE)?.value);
  if (!uid) {
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    url.search = '';
    return NextResponse.redirect(url);
  }
  const headers = new Headers(req.headers);
  headers.set('x-pathname', req.nextUrl.pathname);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ['/((?!login|_next|favicon.ico|icon.svg|apple-icon|icons/|manifest.webmanifest).*)'],
};
