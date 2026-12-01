import { readJson, route, send } from '../server/http.js';
import { importAll } from '../server/store.js';

// POST /api/import { data: {courses, students, payments, institute}, mode?: "replace" | "merge" }
//   replace → restore a backup file (overwrites students and payments)
//   merge   → add records (e.g. data saved in a browser by the old version), renumbering clashes
export default route({
  POST: async (req, res) => {
    const { data, mode } = await readJson(req);
    send(res, 200, await importAll(data || {}, { mode: mode === 'replace' || mode === 'merge' ? mode : undefined }));
  },
});
