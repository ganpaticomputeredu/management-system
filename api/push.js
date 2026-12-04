import { HttpError, queryParam, readJson, route, send } from '../server/http.js';
import { pushPublicKey, removeSubscription, saveSubscription, sendPush } from '../server/office.js';

// GET    /api/push                   → public key the phone needs to subscribe
// POST   /api/push { subscription }  → turn on notifications for this phone
// POST   /api/push?action=test       → send a test notification to all phones
// DELETE /api/push { endpoint }      → turn off for this phone
export default route({
  GET: async (req, res) => send(res, 200, { publicKey: await pushPublicKey() }),
  POST: async (req, res) => {
    const body = await readJson(req);
    if (queryParam(req, 'action') === 'test') {
      const r = await sendPush({ title: 'GCE Office', body: 'Notifications are working on this phone.', url: '/notifications', tag: 'gce-test' });
      if (!r.devices) throw new HttpError(400, 'No phone has notifications turned on yet');
      return send(res, 200, r);
    }
    await saveSubscription(body.subscription);
    send(res, 200, { ok: true });
  },
  DELETE: async (req, res) => {
    await removeSubscription(await readJson(req));
    send(res, 200, { ok: true });
  },
});
