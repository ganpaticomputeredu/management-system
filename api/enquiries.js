import { HttpError, queryParam, readJson, route, send } from '../server/http.js';
import { addFollowUp, convertEnquiry, createEnquiry, deleteEnquiry, updateEnquiry } from '../server/office.js';

const idOf = (req) => {
  const id = queryParam(req, 'id');
  if (!id) throw new HttpError(400, 'Missing enquiry id');
  return id;
};

// POST   /api/enquiries                      → new enquiry
// PUT    /api/enquiries?id=..                → edit details / status
// POST   /api/enquiries?id=..&action=followup → log a call/visit and set next follow-up
// POST   /api/enquiries?id=..&action=convert  → link to an admitted student { studentId }
// DELETE /api/enquiries?id=..
export default route({
  POST: async (req, res) => {
    const action = queryParam(req, 'action');
    const body = await readJson(req);
    if (!action) return send(res, 201, await createEnquiry(body));
    if (action === 'followup') return send(res, 200, await addFollowUp(idOf(req), body));
    if (action === 'convert') return send(res, 200, await convertEnquiry(idOf(req), body.studentId));
    throw new HttpError(400, 'Unknown action');
  },
  PUT: async (req, res) => send(res, 200, await updateEnquiry(idOf(req), await readJson(req))),
  DELETE: async (req, res) => {
    await deleteEnquiry(idOf(req));
    send(res, 200, { ok: true });
  },
});
