import { HttpError, readJson, route, send } from '../server/http.js';
import { generateNotifications, listNotifications, logReminder, markNotificationsRead } from '../server/office.js';

// GET  /api/notifications                 → bring today's due/follow-up notifications up to date, then list them
// POST /api/notifications { read: [ids] | "all" }                 → mark as read
// POST /api/notifications { reminder: { studentId, installmentNo } } → record a WhatsApp fee reminder sent to a student
export default route({
  GET: async (req, res) => {
    await generateNotifications();
    send(res, 200, { notifications: await listNotifications() });
  },
  POST: async (req, res) => {
    const body = await readJson(req);
    if (body.reminder) return send(res, 200, { reminder: await logReminder(body.reminder) });
    if (body.read !== undefined) {
      await markNotificationsRead(body.read === 'all' ? 'all' : body.read);
      return send(res, 200, { ok: true });
    }
    throw new HttpError(400, 'Nothing to do');
  },
});
