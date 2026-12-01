import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Single-admin login.
 *   ADMIN_PASSWORD  (required) – the office password, set in Vercel → Settings → Environment Variables
 *   SESSION_SECRET  (optional) – signs the login cookie; derived from DATABASE_URL if not set
 *   ADMIN_USERNAME  (optional, default "admin")
 *   ADMIN_NAME      (optional, default "Shailendra Gupta") – shown in the app
 */
const COOKIE = 'gce_session';
const MAX_AGE = 60 * 60 * 24 * 30; // 30 days

const b64url = (buf) => Buffer.from(buf).toString('base64url');
// SESSION_SECRET is optional: if it isn't set, a signing key is derived from the database
// connection string (already a server-only secret), so only ADMIN_PASSWORD has to be added.
const secret = () => {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  const db = process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
  return db ? createHmac('sha256', db).update('gce-session-signing-key').digest('hex') : '';
};

export const authConfigured = () => Boolean(process.env.ADMIN_PASSWORD && secret().length >= 16);

export const currentUser = () => ({
  username: process.env.ADMIN_USERNAME || 'admin',
  name: process.env.ADMIN_NAME || 'Shailendra Gupta',
});

const sign = (payload) => b64url(createHmac('sha256', secret()).update(payload).digest());

const safeEqual = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
};

export function checkCredentials(username, password) {
  const u = currentUser();
  // compare both fields every time so timing doesn't reveal which one was wrong
  const okUser = safeEqual(String(username || '').trim().toLowerCase(), u.username.toLowerCase());
  const okPass = safeEqual(password || '', process.env.ADMIN_PASSWORD || '\0');
  return okUser && okPass;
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
  const [payload, sig] = raw.slice(COOKIE.length + 1).split('.');
  if (!payload || !sig || !safeEqual(sig, sign(payload))) return null;
  try {
    const { u, exp } = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!exp || exp < Date.now() / 1000 || u !== currentUser().username) return null;
    return currentUser();
  } catch {
    return null;
  }
}
