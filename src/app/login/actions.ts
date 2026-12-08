'use server';

import {cookies} from 'next/headers';
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE,
  safeEqual,
  sessionToken,
} from '@/lib/auth';

export async function signIn(password: string): Promise<{ok: boolean}> {
  const expected = process.env.APP_PASSWORD;
  if (!expected) return {ok: true};

  if (!safeEqual(password, expected)) {
    // Slow guessing down a little; there is one account and no lockout.
    await new Promise(resolve => setTimeout(resolve, 800));
    return {ok: false};
  }
  (await cookies()).set(SESSION_COOKIE, await sessionToken(expected), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  });
  return {ok: true};
}

export async function signOut(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}
