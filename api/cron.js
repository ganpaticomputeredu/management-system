import { createHmac, timingSafeEqual } from 'node:crypto';
import { readSession } from '../server/auth.js';
import { ensureSchema, query } from '../server/db.js';
import { HttpError, route, send } from '../server/http.js';
import { runDaily } from '../server/office.js';
import { indiaToday } from '../shared/fees.js';

const same = (a, b) => {
  const k = 'gce-cron';
  return timingSafeEqual(createHmac('sha256', k).update(String(a)).digest(), createHmac('sha256', k).update(String(b)).digest());
};

/**
 * GET /api/cron — the daily 9 AM job (Vercel Cron, see vercel.json).
 * Who may run it:
 *  - Vercel's scheduler (sends "Authorization: Bearer <CRON_SECRET>" when CRON_SECRET is set), or
 *  - the signed-in office user.
 * Without CRON_SECRET it still runs at most once per day, and it only ever creates
 * notifications that are already due — so an outside caller cannot cause spam or harm.
 */
export default route(
  {
    GET: async (req, res) => {
      const secret = process.env.CRON_SECRET;
      const bearer = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
      const isAdmin = Boolean(readSession(req));
      if (secret && !isAdmin && !(bearer && same(bearer, secret))) throw new HttpError(401, 'Not allowed');
      await ensureSchema();
      if (!isAdmin) {
        const today = indiaToday();
        const r = await query(
          `insert into app_meta (key, value) values ('last_daily', $1)
           on conflict (key) do update set value = excluded.value where app_meta.value <> excluded.value
           returning key`,
          [today],
        );
        if (!r.length) return send(res, 200, { skipped: 'already ran today' });
      }
      send(res, 200, await runDaily());
    },
  },
  { auth: false },
);
