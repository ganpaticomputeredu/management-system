import { route, send } from '../server/http.js';
import { loadAll } from '../server/store.js';

// GET /api/data → everything the app needs (institute, courses, students, payments)
export default route({
  GET: async (req, res) => send(res, 200, await loadAll()),
});
