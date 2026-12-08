import {NextResponse} from 'next/server';
import type {NextRequest} from 'next/server';
import {SESSION_COOKIE, safeEqual, sessionToken} from '@/lib/auth';

// When APP_PASSWORD is set, every page sits behind the sign-in screen.
// Without it the app stays open, and shows no calendar or mail in production.
export async function proxy(request: NextRequest) {
  const password = process.env.APP_PASSWORD;
  if (!password) return NextResponse.next();

  const cookie = request.cookies.get(SESSION_COOKIE)?.value ?? '';
  if (cookie && safeEqual(cookie, await sessionToken(password))) {
    return NextResponse.next();
  }
  const login = new URL('/login', request.url);
  const from = request.nextUrl.pathname;
  if (from !== '/') login.searchParams.set('from', from);
  return NextResponse.redirect(login);
}

export const config = {
  // Everything except the sign-in screen itself and static assets.
  matcher: ['/((?!login|_next/static|_next/image|favicon.ico).*)'],
};
