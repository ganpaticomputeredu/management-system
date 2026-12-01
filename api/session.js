import { authConfigured, checkCredentials, clearSessionCookie, clientIp, createSessionCookie, currentUser, readSession } from '../server/auth.js';
import { ensureSchema } from '../server/db.js';
import { HttpError, readJson, route, send } from '../server/http.js';
import { clearAttempts, recordAttemptOrBlock } from '../server/ratelimit.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// GET    /api/session → who is signed in
// POST   /api/session → sign in { username, password }  (rate-limited)
// DELETE /api/session → sign out
export default route(
  {
    GET: (req, res) => send(res, 200, { user: readSession(req), configured: authConfigured() }),
    POST: async (req, res) => {
      if (!authConfigured()) throw new HttpError(503, 'Login is not set up yet: add ADMIN_PASSWORD in Vercel → Settings → Environment Variables, then redeploy.');
      const { username, password } = await readJson(req);
      await ensureSchema();
      const ip = clientIp(req);
      await recordAttemptOrBlock(ip); // throws 429 when over the limit (password is not even checked)
      if (!checkCredentials(username, password)) {
        await wait(400);
        throw new HttpError(401, 'Wrong username or password');
      }
      await clearAttempts(ip);
      send(res, 200, { user: currentUser() }, { 'Set-Cookie': createSessionCookie(req) });
    },
    DELETE: (req, res) => send(res, 200, { ok: true }, { 'Set-Cookie': clearSessionCookie(req) }),
  },
  { auth: false },
);
