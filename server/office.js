import webpush from 'web-push';
import { query, ENQUIRY_COLS, STUDENT_COLS, PAYMENT_COLS, toEnquiry, toStudent, toPayment } from './db.js';
import { HttpError } from './http.js';
import { cleanEnquiry, cleanFollowUp, cleanSubscription } from './validate.js';
import { feeSummary, indiaToday, daysBetween } from '../shared/fees.js';

const fmtDate = (iso) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const rupees = (n) => '₹' + Number(n).toLocaleString('en-IN');

/* ======================= Enquiries ======================= */
async function getEnquiry(id) {
  const rows = await query(`select ${ENQUIRY_COLS} from enquiries where id = $1`, [id]);
  if (!rows[0]) throw new HttpError(404, 'Enquiry not found');
  return toEnquiry(rows[0]);
}

async function assertCourseOrEmpty(courseId) {
  if (!courseId) return null;
  const rows = await query(`select 1 from courses where id = $1`, [courseId]);
  if (!rows[0]) throw new HttpError(400, 'Selected course does not exist');
  return courseId;
}

export async function listEnquiries() {
  return (await query(`select ${ENQUIRY_COLS} from enquiries order by created_at desc limit 5000`)).map(toEnquiry);
}

export async function createEnquiry(body) {
  const e = cleanEnquiry(body);
  await assertCourseOrEmpty(e.courseId);
  const [{ n }] = await query(`select nextval('enquiry_no')::int as n`);
  const id = `ENQ${n}`;
  const history = [{ date: indiaToday(), outcome: 'Enquiry', note: e.notes ? e.notes.slice(0, 200) : 'Enquiry recorded' }];
  await query(
    `insert into enquiries (id, name, phone, course_id, source, notes, enquiry_date, follow_up_date, status, history)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb)`,
    [id, e.name, e.phone, e.courseId || null, e.source, e.notes, e.enquiryDate, e.followUpDate || null, e.status, JSON.stringify(history)],
  );
  return getEnquiry(id);
}

export async function updateEnquiry(id, body) {
  const cur = await getEnquiry(id);
  const e = cleanEnquiry({ ...cur, ...body });
  await assertCourseOrEmpty(e.courseId);
  await query(
    `update enquiries set name=$2, phone=$3, course_id=$4, source=$5, notes=$6, enquiry_date=$7, follow_up_date=$8,
       status=$9, updated_at=now() where id=$1`,
    [id, e.name, e.phone, e.courseId || null, e.source, e.notes, e.enquiryDate, e.followUpDate || null, e.status],
  );
  return getEnquiry(id);
}

/** Record a call / visit / WhatsApp with the enquirer, and set the next follow-up date. */
export async function addFollowUp(id, body) {
  const cur = await getEnquiry(id);
  const f = cleanFollowUp(body);
  const entry = { date: indiaToday(), outcome: f.outcome, note: f.note };
  const history = [...(cur.history || []), entry].slice(-100);
  await query(`update enquiries set history=$2::jsonb, status=$3, follow_up_date=$4, updated_at=now() where id=$1`, [
    id,
    JSON.stringify(history),
    f.status,
    f.status === 'Follow-up' || f.status === 'New' ? f.followUpDate || null : null,
  ]);
  return getEnquiry(id);
}

/** Mark an enquiry as converted into an admitted student. */
export async function convertEnquiry(id, studentId) {
  const cur = await getEnquiry(id);
  const s = await query(`select 1 from students where id = $1`, [String(studentId || '').slice(0, 40)]);
  if (!s[0]) throw new HttpError(400, 'Student not found');
  const history = [...(cur.history || []), { date: indiaToday(), outcome: 'Admitted', note: `Admitted as ${studentId}` }].slice(-100);
  await query(`update enquiries set status='Converted', student_id=$2, follow_up_date=null, history=$3::jsonb, updated_at=now() where id=$1`, [id, studentId, JSON.stringify(history)]);
  return getEnquiry(id);
}

export async function deleteEnquiry(id) {
  const rows = await query(`delete from enquiries where id = $1 returning id`, [id]);
  if (!rows[0]) throw new HttpError(404, 'Enquiry not found');
}

/* ======================= Fee reminders (sent to students) ======================= */
export async function listReminders() {
  const rows = await query(
    `select student_id, installment_no, count(*)::int as times, max(sent_at) as last_at
       from reminders group by student_id, installment_no`,
  );
  return rows.map((r) => ({ studentId: r.student_id, installmentNo: r.installment_no, times: r.times, lastAt: new Date(r.last_at).toISOString() }));
}

export async function logReminder(body) {
  const studentId = String(body?.studentId || '').slice(0, 40);
  const installmentNo = Math.max(0, Math.min(99, Math.round(Number(body?.installmentNo) || 0)));
  const s = await query(`select 1 from students where id = $1`, [studentId]);
  if (!s[0]) throw new HttpError(404, 'Student not found');
  await query(`insert into reminders (student_id, installment_no, channel) values ($1,$2,'WhatsApp')`, [studentId, installmentNo]);
  return (await listReminders()).find((r) => r.studentId === studentId && r.installmentNo === installmentNo);
}

/* ======================= Notifications (to the office) =======================
 * Each fee installment and each enquiry follow-up date creates ONE notification, ever:
 * a unique key makes repeats impossible, and each is pushed to the phone at most once. */
export async function generateNotifications() {
  const today = indiaToday();
  const [students, payments, enquiries] = await Promise.all([
    query(`select ${STUDENT_COLS} from students where status <> 'Dropped'`).then((r) => r.map(toStudent)),
    query(`select ${PAYMENT_COLS} from payments`).then((r) => r.map(toPayment)),
    query(`select ${ENQUIRY_COLS} from enquiries where status in ('New','Follow-up') and follow_up_date is not null and follow_up_date <= $1`, [today]).then((r) => r.map(toEnquiry)),
  ]);

  const items = [];
  for (const s of students) {
    const sm = feeSummary(s, payments, today);
    for (const i of sm.installments) {
      if (i.remaining <= 0 || i.dueDate > today) continue;
      const late = daysBetween(i.dueDate, today);
      items.push({
        key: `due:${s.id}:${i.no}:${i.dueDate}`,
        kind: 'due',
        title: `Fee ${late > 0 ? 'overdue' : 'due today'}: ${s.name}`,
        body: `${rupees(i.remaining)} · Installment ${i.no} · ${late > 0 ? `due ${fmtDate(i.dueDate)} (${late} day${late > 1 ? 's' : ''} late)` : 'due today'}`,
        url: `/students/${s.id}`,
      });
    }
  }
  for (const e of enquiries) {
    items.push({
      key: `enq:${e.id}:${e.followUpDate}`,
      kind: 'enquiry',
      title: `Follow up: ${e.name}`,
      body: `Call ${e.phone}${e.followUpDate < today ? ` · was due ${fmtDate(e.followUpDate)}` : ' today'}`,
      url: `/enquiries?open=${e.id}`,
    });
  }

  let created = 0;
  for (const it of items) {
    const r = await query(
      `insert into notifications (key, kind, title, body, url) values ($1,$2,$3,$4,$5) on conflict (key) do nothing returning id`,
      [it.key, it.kind, it.title.slice(0, 200), it.body.slice(0, 300), it.url],
    );
    created += r.length;
  }
  return created;
}

export async function listNotifications() {
  const rows = await query(`select id, kind, title, body, url, created_at, read_at from notifications order by created_at desc, id desc limit 100`);
  return rows.map((r) => ({ id: r.id, kind: r.kind, title: r.title, body: r.body, url: r.url, createdAt: new Date(r.created_at).toISOString(), read: Boolean(r.read_at) }));
}

export async function markNotificationsRead(ids) {
  if (ids === 'all') await query(`update notifications set read_at = now() where read_at is null`);
  else {
    const list = (Array.isArray(ids) ? ids : []).map((x) => Math.round(Number(x))).filter((x) => x > 0).slice(0, 500);
    if (list.length) await query(`update notifications set read_at = now() where id = any($1::int[]) and read_at is null`, [list]);
  }
}

/* ======================= Phone notifications (Web Push) ======================= */
let vapidCache;
/** VAPID keys are created once and kept in the database (server-only), so no extra setup is needed. */
async function vapidKeys() {
  if (vapidCache) return vapidCache;
  let rows = await query(`select key, value from app_meta where key in ('vapid_public','vapid_private')`);
  if (rows.length < 2) {
    const k = webpush.generateVAPIDKeys();
    await query(`insert into app_meta (key, value) values ('vapid_public',$1),('vapid_private',$2) on conflict (key) do nothing`, [k.publicKey, k.privateKey]);
    rows = await query(`select key, value from app_meta where key in ('vapid_public','vapid_private')`);
  }
  const m = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  vapidCache = { publicKey: m.vapid_public, privateKey: m.vapid_private };
  return vapidCache;
}

export const pushPublicKey = async () => (await vapidKeys()).publicKey;

export async function saveSubscription(body) {
  const s = cleanSubscription(body);
  const [{ n }] = await query(`select count(*)::int as n from push_subscriptions`);
  if (n >= 20) await query(`delete from push_subscriptions where endpoint in (select endpoint from push_subscriptions order by created_at asc limit 1)`);
  await query(
    `insert into push_subscriptions (endpoint, p256dh, auth, device) values ($1,$2,$3,$4)
     on conflict (endpoint) do update set p256dh=excluded.p256dh, auth=excluded.auth, device=excluded.device`,
    [s.endpoint, s.p256dh, s.auth, s.device],
  );
}

export async function removeSubscription(body) {
  const endpoint = String(body?.endpoint || '').slice(0, 1000);
  await query(`delete from push_subscriptions where endpoint = $1`, [endpoint]);
}

export async function sendPush(payload) {
  const subs = await query(`select endpoint, p256dh, auth from push_subscriptions`);
  if (!subs.length) return { sent: 0, devices: 0 };
  const { publicKey, privateKey } = await vapidKeys();
  const [inst] = await query(`select coalesce(data->>'email','') as email from institute where id = 1`);
  const subject = inst?.email && /^[^@\s]+@[^@\s]+$/.test(inst.email) ? `mailto:${inst.email}` : 'mailto:office@example.com';
  let sent = 0;
  for (const s of subs) {
    try {
      // the endpoint was validated against the official push services when it was saved
      cleanSubscription({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } });
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), {
        vapidDetails: { subject, publicKey, privateKey },
        TTL: 60 * 60 * 24,
        timeout: 8000,
      });
      sent++;
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410 || e.status === 400) await query(`delete from push_subscriptions where endpoint = $1`, [s.endpoint]);
      else console.error('push failed', e.statusCode || e.message);
    }
  }
  return { sent, devices: subs.length };
}

/** Daily job: create today's notifications and push the new ones to the phone(s) — once. */
export async function runDaily() {
  const created = await generateNotifications();
  const pending = await query(`select id, kind, title from notifications where pushed_at is null and read_at is null order by created_at limit 200`);
  if (!pending.length) return { created, pushed: 0 };
  const dues = pending.filter((n) => n.kind === 'due').length;
  const follows = pending.filter((n) => n.kind === 'enquiry').length;
  const parts = [dues && `${dues} fee due${dues > 1 ? 's' : ''}`, follows && `${follows} follow-up${follows > 1 ? 's' : ''}`].filter(Boolean);
  const result = await sendPush({
    title: `GCE Office: ${parts.join(', ') || 'updates'}`,
    body: pending.slice(0, 3).map((n) => n.title).join('\n') + (pending.length > 3 ? `\n+${pending.length - 3} more` : ''),
    url: '/notifications',
    tag: 'gce-daily',
  });
  // mark as pushed even if no phone is subscribed yet, so the same item is never pushed later
  await query(`update notifications set pushed_at = now() where id = any($1::int[])`, [pending.map((n) => n.id)]);
  return { created, pushed: pending.length, ...result };
}

/* ======================= Restore enquiries from a backup ======================= */
export async function importEnquiries(list, { replace = false } = {}) {
  if (!Array.isArray(list) || !list.length) return 0;
  if (list.length > 5000) throw new HttpError(413, 'Backup file is too large');
  const rows = list.map((raw) => {
    const e = cleanEnquiry(raw);
    const history = (Array.isArray(raw?.history) ? raw.history : []).slice(-100).map((h) => ({
      date: /^\d{4}-\d{2}-\d{2}$/.test(String(h?.date)) ? h.date : e.enquiryDate,
      outcome: String(h?.outcome ?? '').slice(0, 20),
      note: String(h?.note ?? '').slice(0, 500),
    }));
    return { e, wantedId: /^ENQ\d{1,9}$/.test(String(raw?.id)) ? raw.id : '', studentId: String(raw?.studentId || '').slice(0, 40), history };
  });
  if (replace) await query(`delete from enquiries`);
  const taken = new Set((await query(`select id from enquiries`)).map((r) => r.id));
  const courses = new Set((await query(`select id from courses`)).map((r) => r.id));
  const students = new Set((await query(`select id from students`)).map((r) => r.id));
  const wanted = new Set(rows.map((r) => r.wantedId).filter(Boolean));
  for (const r of rows) {
    let id = r.wantedId;
    if (!id || taken.has(id)) {
      do id = `ENQ${(await query(`select nextval('enquiry_no')::int as n`))[0].n}`;
      while (taken.has(id) || wanted.has(id));
    }
    taken.add(id);
    await query(
      `insert into enquiries (id, name, phone, course_id, source, notes, enquiry_date, follow_up_date, status, student_id, history)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb)`,
      [id, r.e.name, r.e.phone, courses.has(r.e.courseId) ? r.e.courseId : null, r.e.source, r.e.notes, r.e.enquiryDate, r.e.followUpDate || null, r.e.status, students.has(r.studentId) ? r.studentId : null, JSON.stringify(r.history)],
    );
  }
  await query(`select setval('enquiry_no', greatest(1001, coalesce((select max(substring(id from '[0-9]+')::int) from enquiries), 1000) + 1), false)`);
  return rows.length;
}
