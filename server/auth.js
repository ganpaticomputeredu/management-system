import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Single-admin login.
 *   ADMIN_PASSWORD  (required) – the office password, set in Vercel → Settings → Environment Variables
 *   SESSION_SECRET  (optional) – signs the login cookie; derived from DATABASE_URL if not set
 *   ADMIN_USERNAME  (optional, default "admin")
 *   ADMIN_NAME      (optional, default "Shailendra Gupta") – shown in the app
 *
 * Security notes
 *  - The cookie signing key also mixes in ADMIN_PASSWORD, so changing the password in Vercel
 *    immediately signs out every device (stolen cookies stop working).
 *  - Credentials are compared as fixed-length HMAC digests in constant time, so response time
 *    reveals nothing about the password (not even its length).
 */
const COOKIE = 'gce_session';
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

const b64url = (buf) => Buffer.from(buf).toString('base64url');

const baseSecret = () => {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  const db = process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
  return db ? createHmac('sha256', db).update('gce-session-signing-key').digest('hex') : '';
};
const signingKey = () => createHmac('sha256', baseSecret()).update('pw:' + (process.env.ADMIN_PASSWORD || '')).digest();

export const authConfigured = () => Boolean(process.env.ADMIN_PASSWORD && baseSecret().length >= 16);

export const currentUser = () => ({
  username: process.env.ADMIN_USERNAME || 'admin',
  name: process.env.ADMIN_NAME || 'Shailendra Gupta',
});

const sign = (payload) => b64url(createHmac('sha256', signingKey()).update(payload).digest());

/** Constant-time compare of any two strings (via fixed-length HMAC digests). */
const safeEqual = (a, b) => {
  const k = 'gce-compare';
  const x = createHmac('sha256', k).update(String(a)).digest();
  const y = createHmac('sha256', k).update(String(b)).digest();
  return timingSafeEqual(x, y);
};

export function checkCredentials(username, password) {
  if (typeof username !== 'string' || typeof password !== 'string') return false;
  const u = currentUser();
  const okUser = safeEqual(username.trim().toLowerCase(), u.username.toLowerCase());
  const okPass = safeEqual(password, process.env.ADMIN_PASSWORD || '\0');
  return okUser && okPass; // both always evaluated
}

export function createSessionCookie(req) {
  const payload = b64url(JSON.stringify({ u: currentUser().username, exp: Math.floor(Date.now() / 1000) + MAX_AGE }));
  return cookie(req, `${payload}.${sign(payload)}`, MAX_AGE);
}

export const clearSessionCookie = (req) => cookie(req, '', 0);

function cookie(req, value, maxAge) {
  const secure = (req.headers['x-forwarded-proto'] || '').includes('https') || process.env.VERCEL ? '; Secure' : '';
  return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

/** Returns the signed-in user, or null. */
export function readSession(req) {
  if (!authConfigured()) return null;
  const raw = String(req.headers.cookie || '')
    .split(';')
    .map((s) => s.trim())
    .find((s) => s.startsWith(COOKIE + '='));
  if (!raw) return null;
  const value = raw.slice(COOKIE.length + 1);
  if (value.length > 512) return null;
  const [payload, sig, extra] = value.split('.');
  if (!payload || !sig || extra !== undefined || !safeEqual(sig, sign(payload))) return null;
  try {
    const { u, exp } = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (typeof exp !== 'number' || exp < Date.now() / 1000 || u !== currentUser().username) return null;
    return currentUser();
  } catch {
    return null;
  }
}

/** Best-effort client IP. On Vercel, x-real-ip / x-forwarded-for are set by the platform (not the client). */
export function clientIp(req) {
  const h = req.headers;
  return String(h['x-real-ip'] || String(h['x-forwarded-for'] || '').split(',')[0] || req.socket?.remoteAddress || 'unknown')
    .trim()
    .slice(0, 64);
}
