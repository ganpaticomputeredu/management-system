import { readJson, route, send } from '../server/http.js';
import { saveCourse } from '../server/store.js';

// PUT /api/courses → create or update a course (fee, duration, name…)
export default route({
  PUT: async (req, res) => send(res, 200, await saveCourse(await readJson(req))),
});
