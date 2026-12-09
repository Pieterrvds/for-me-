// Access protection for a single-person app: one password in APP_PASSWORD,
// one signed cookie. Uses Web Crypto only so it also runs inside proxy.ts.

export const SESSION_COOKIE = 'daybook_session';
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30;

const encoder = new TextEncoder();

/** The cookie holds an HMAC of a fixed label, keyed by the password. */
export async function sessionToken(password: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    {name: 'HMAC', hash: 'SHA-256'},
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    encoder.encode('daybook-session-v1'),
  );
  return [...new Uint8Array(signature)]
    .map(byte => byte.toString(16).padStart(2, '0'))
    .join('');
}

/** Compares without leaking where two strings first differ. */
export function safeEqual(a: string, b: string): boolean {
  const left = encoder.encode(a);
  const right = encoder.encode(b);
  let diff = left.length ^ right.length;
  for (let i = 0; i < left.length; i++) {
    diff |= left[i] ^ (right[i % Math.max(right.length, 1)] ?? 0);
  }
  return diff === 0;
}

export function isProtected(): boolean {
  return Boolean(process.env.APP_PASSWORD);
}

/**
 * Calendar, tasks and the food diary are only ever served from a deployment that is behind
 * the password. Local development is the one exception.
 */
export function personalDataAllowed(): boolean {
  return process.env.NODE_ENV !== 'production' || isProtected();
}
