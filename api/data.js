import { route, send } from '../server/http.js';
import { loadAll } from '../server/store.js';
import { listEnquiries, listReminders } from '../server/office.js';

// GET /api/data → everything the app needs (institute, courses, students, payments, enquiries, reminders)
export default route({
  GET: async (req, res) => {
    const [all, enquiries, reminders] = await Promise.all([loadAll(), listEnquiries(), listReminders()]);
    send(res, 200, { ...all, enquiries, reminders });
  },
});
