import { HttpError, queryParam, readJson, route, send } from '../server/http.js';
import { createPayment, deletePayment } from '../server/store.js';

// POST   /api/payments       → record a payment (server assigns receipt number)
// DELETE /api/payments?id=.. → delete a payment
export default route({
  POST: async (req, res) => send(res, 201, await createPayment(await readJson(req))),
  DELETE: async (req, res) => {
    const id = queryParam(req, 'id');
    if (!id) throw new HttpError(400, 'Missing payment id');
    await deletePayment(id);
    send(res, 200, { ok: true });
  },
});
