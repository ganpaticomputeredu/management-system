import { readJson, route, send } from '../server/http.js';
import { updateInstitute } from '../server/store.js';

// PUT /api/institute → update institute details shown on receipts
export default route({
  PUT: async (req, res) => send(res, 200, await updateInstitute(await readJson(req))),
});
