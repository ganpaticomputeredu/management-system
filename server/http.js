import { readSession } from './auth.js';
import { ensureSchema } from './db.js';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function send(res, status, body, headers = {}) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
  res.end(JSON.stringify(body));
}

export async function readJson(req) {
  if (req.body && typeof req.body === 'object') return req.body; // Vercel already parsed it
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > 5_000_000) throw new HttpError(413, 'Request too large');
    chunks.push(c);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  try {
    return raw ? JSON.parse(raw) : {};
  } catch {
    throw new HttpError(400, 'Invalid JSON');
  }
}

export const queryParam = (req, name) => new URL(req.url, 'http://local').searchParams.get(name);

/** Cross-site request guard: if the browser says where the request came from, it must be this site. */
function sameOrigin(req) {
  const origin = req.headers.origin;
  if (!origin) return true; // same-origin GETs and non-browser clients omit it; cookies are SameSite=Lax anyway
  try {
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase();
    return new URL(origin).host.toLowerCase() === host;
  } catch {
    return false;
  }
}

const isJson = (req) => String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase() === 'application/json';

/** Never leak database internals (constraint/table names) to the browser. */
function publicError(e) {
  if (e instanceof HttpError || (e.status && e.status < 500)) return [e.status, e.message];
  if (e.status === 503) return [503, e.message];
  switch (e.code) {
    case '23505': return [409, 'This record already exists'];
    case '23503': return [400, 'This refers to a record that does not exist'];
    case '23514': return [400, 'A value is out of the allowed range'];
    case '22003': return [400, 'A number is too large'];
    case '22P02':
    case '22007':
    case '22008': return [400, 'Invalid value'];
    default: return [500, 'Server error — please try again'];
  }
}

/**
 * Wraps an API handler: method routing, auth check, CSRF guards (same-origin + strict JSON
 * content type for writes), schema bootstrap and uniform, non-leaky error responses.
 *   route({ GET: fn, POST: fn }, { auth: true })
 */
export function route(methods, { auth = true } = {}) {
  return async (req, res) => {
    try {
      const fn = methods[req.method];
      if (!fn) throw new HttpError(405, 'Method not allowed');
      const write = req.method !== 'GET' && req.method !== 'HEAD';
      if (write && !sameOrigin(req)) throw new HttpError(403, 'Cross-site request blocked');
      const user = readSession(req);
      if (auth && !user) throw new HttpError(401, 'Please sign in');
      if (write && !isJson(req)) throw new HttpError(415, 'Expected application/json');
      if (auth) await ensureSchema();
      await fn(req, res, user);
    } catch (e) {
      const [status, message] = publicError(e);
      if (status >= 500) console.error(e);
      send(res, status, { error: message });
    }
  };
}
