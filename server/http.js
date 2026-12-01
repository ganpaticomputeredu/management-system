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

/**
 * Wraps an API handler: method routing, auth check, JSON-only writes (CSRF guard),
 * schema bootstrap and uniform error responses.
 *   route({ GET: fn, POST: fn }, { auth: true })
 */
export function route(methods, { auth = true } = {}) {
  return async (req, res) => {
    try {
      const fn = methods[req.method];
      if (!fn) throw new HttpError(405, 'Method not allowed');
      const user = readSession(req);
      if (auth && !user) throw new HttpError(401, 'Please sign in');
      if (req.method !== 'GET' && req.method !== 'HEAD' && !String(req.headers['content-type'] || '').includes('application/json')) {
        throw new HttpError(415, 'Expected application/json');
      }
      if (auth) await ensureSchema();
      await fn(req, res, user);
    } catch (e) {
      const status = e.status || (e.code === '23505' ? 409 : e.code === '23503' ? 400 : 500);
      if (status >= 500) console.error(e);
      send(res, status, { error: status >= 500 && !e.status ? 'Server error — please try again' : e.message });
    }
  };
}
