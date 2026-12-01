import { HttpError, queryParam, readJson, route, send } from '../server/http.js';
import { createStudent, deleteStudent, updateStudent } from '../server/store.js';

const idOf = (req) => {
  const id = queryParam(req, 'id');
  if (!id) throw new HttpError(400, 'Missing student id');
  return id;
};

// POST   /api/students        → admit a student (server assigns the GCE id)
// PUT    /api/students?id=..  → update details / fee plan / status
// DELETE /api/students?id=..  → delete student and their payments
export default route({
  POST: async (req, res) => send(res, 201, await createStudent(await readJson(req))),
  PUT: async (req, res) => send(res, 200, await updateStudent(idOf(req), await readJson(req))),
  DELETE: async (req, res) => {
    await deleteStudent(idOf(req));
    send(res, 200, { ok: true });
  },
});
