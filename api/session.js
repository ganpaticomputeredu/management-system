import { authConfigured, checkCredentials, clearSessionCookie, createSessionCookie, readSession } from '../server/auth.js';
import { HttpError, readJson, route, send } from '../server/http.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// GET  /api/session  → who is signed in
// POST /api/session  → sign in   { username, password }
// DELETE /api/session → sign out
export default route(
  {
    GET: (req, res) => send(res, 200, { user: readSession(req), configured: authConfigured() }),
    POST: async (req, res) => {
      if (!authConfigured()) throw new HttpError(503, 'Login is not set up yet: add ADMIN_PASSWORD in Vercel → Settings → Environment Variables, then redeploy.');
      const { username, password } = await readJson(req);
      if (!checkCredentials(username, password)) {
        await wait(700); // slow down password guessing
        throw new HttpError(401, 'Wrong username or password');
      }
      send(res, 200, { user: { username: String(username).trim().toLowerCase(), name: process.env.ADMIN_NAME || 'Shailendra Gupta' } }, { 'Set-Cookie': createSessionCookie(req) });
    },
    DELETE: (req, res) => send(res, 200, { ok: true }, { 'Set-Cookie': clearSessionCookie(req) }),
  },
  { auth: false },
);
