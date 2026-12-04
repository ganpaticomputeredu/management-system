import { HttpError } from './http.js';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const isDate = (v) => typeof v === 'string' && ISO.test(v) && !Number.isNaN(Date.parse(v + 'T00:00:00Z'));
const str = (v, max = 200) => String(v ?? '').trim().slice(0, max);
export const MAX_MONEY = 10_000_000; // ₹1 crore — far above any real fee; keeps values inside Postgres int range
const int = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n) : NaN;
};
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
const bad = (msg) => {
  throw new HttpError(400, msg);
};

export const STATUSES = ['Active', 'Completed', 'Dropped'];
export const MODES = ['Cash', 'UPI', 'Bank Transfer', 'Cheque'];

/** Validates and normalises a student coming from the app. */
export function cleanStudent(input) {
  const b = obj(input);
  const s = {
    name: str(b.name, 100),
    fatherName: str(b.fatherName, 100),
    gender: str(b.gender, 20),
    dob: b.dob ? str(b.dob, 10) : '',
    phone: str(b.phone, 10),
    email: str(b.email, 120),
    address: str(b.address, 300),
    courseId: str(b.courseId, 60),
    batch: str(b.batch, 60),
    admissionDate: str(b.admissionDate, 10),
    status: STATUSES.includes(b.status) ? b.status : 'Active',
    totalFee: int(b.totalFee),
    discount: int(b.discount || 0),
    discountType: b.discountType === 'percent' ? 'percent' : 'amount',
    discountValue: Math.min(100000, Math.max(0, Number(b.discountValue) || 0)),
    notes: str(b.notes, 1000),
    installments: Array.isArray(b.installments) ? b.installments : [],
  };
  if (!s.name) bad('Student name is required');
  if (!/^\d{10}$/.test(s.phone)) bad('Mobile number must be 10 digits');
  if (!s.courseId) bad('Select a course');
  if (!isDate(s.admissionDate)) bad('Admission date is invalid');
  if (s.dob && !isDate(s.dob)) bad('Date of birth is invalid');
  if (!(s.totalFee >= 0 && s.totalFee <= MAX_MONEY)) bad('Course fee is invalid');
  if (!(s.discount >= 0) || s.discount > s.totalFee) bad('Discount cannot be more than the fee');
  if (s.discountType === 'percent' && (s.discountValue < 0 || s.discountValue > 100)) bad('Discount percent must be 0–100');
  if (s.installments.length < 1 || s.installments.length > 24) bad('Fee plan must have 1–24 installments');
  s.installments = s.installments.map((i, k) => {
    const it = obj(i);
    const inst = { no: k + 1, dueDate: str(it.dueDate, 10), amount: int(it.amount) };
    if (!isDate(inst.dueDate)) bad(`Installment ${k + 1}: due date is invalid`);
    if (!(inst.amount >= 0 && inst.amount <= MAX_MONEY)) bad(`Installment ${k + 1}: amount is invalid`);
    return inst;
  });
  const planTotal = s.installments.reduce((t, i) => t + i.amount, 0);
  if (planTotal !== s.totalFee - s.discount) bad(`Installments add up to ₹${planTotal} but net fee is ₹${s.totalFee - s.discount}`);
  return s;
}

export function cleanPayment(input) {
  const b = obj(input);
  const p = {
    studentId: str(b.studentId, 40),
    amount: int(b.amount),
    date: str(b.date, 10),
    mode: MODES.includes(b.mode) ? b.mode : '',
    note: str(b.note, 300),
  };
  if (!p.studentId) bad('Select a student');
  if (!(p.amount > 0)) bad('Enter an amount');
  if (p.amount > MAX_MONEY) bad('Amount is too large');
  if (!isDate(p.date)) bad('Payment date is invalid');
  if (!p.mode) bad('Select a payment mode');
  return p;
}

export function cleanCourse(input) {
  const b = obj(input);
  const c = {
    id: str(b.id, 60)
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-|-$/g, ''),
    name: str(b.name, 80),
    fullName: str(b.fullName, 200),
    durationMonths: int(b.durationMonths || 0),
    fee: int(b.fee || 0),
    category: str(b.category, 40) || 'Other',
    active: b.active !== false,
  };
  if (!c.name) bad('Course name is required');
  if (!c.id) c.id = c.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (!(c.fee >= 0 && c.fee <= MAX_MONEY)) bad('Fee is invalid');
  if (!(c.durationMonths >= 0 && c.durationMonths <= 120)) bad('Duration is invalid');
  return c;
}

const INSTITUTE_KEYS = ['name', 'shortName', 'code', 'address', 'phone', 'email', 'website', 'receiptPrefix'];
export function cleanInstitute(input) {
  const b = obj(input);
  const out = {};
  for (const k of INSTITUTE_KEYS) if (b[k] !== undefined) out[k] = str(b[k], 300);
  if (out.name === '') bad('Institute name is required');
  return out;
}

/* ---------- Enquiries ---------- */
export const ENQUIRY_STATUSES = ['New', 'Follow-up', 'Converted', 'Not interested'];
export const ENQUIRY_SOURCES = ['Walk-in', 'Phone call', 'Reference', 'Social media', 'Website', 'Other'];

export function cleanEnquiry(input) {
  const b = obj(input);
  const e = {
    name: str(b.name, 100),
    phone: str(b.phone, 10),
    courseId: str(b.courseId, 60),
    source: ENQUIRY_SOURCES.includes(b.source) ? b.source : 'Walk-in',
    notes: str(b.notes, 1000),
    enquiryDate: str(b.enquiryDate, 10),
    followUpDate: b.followUpDate ? str(b.followUpDate, 10) : '',
    status: ENQUIRY_STATUSES.includes(b.status) ? b.status : 'New',
  };
  if (!e.name) bad('Name is required');
  if (!/^\d{10}$/.test(e.phone)) bad('Mobile number must be 10 digits');
  if (!isDate(e.enquiryDate)) bad('Enquiry date is invalid');
  if (e.followUpDate && !isDate(e.followUpDate)) bad('Follow-up date is invalid');
  return e;
}

/** A follow-up entry: what happened on the call/visit, and when to call next. */
export function cleanFollowUp(input) {
  const b = obj(input);
  const f = {
    note: str(b.note, 500),
    outcome: ['Called', 'Visited', 'WhatsApp', 'No answer'].includes(b.outcome) ? b.outcome : 'Called',
    status: ENQUIRY_STATUSES.includes(b.status) ? b.status : 'Follow-up',
    followUpDate: b.followUpDate ? str(b.followUpDate, 10) : '',
  };
  if (f.followUpDate && !isDate(f.followUpDate)) bad('Next follow-up date is invalid');
  return f;
}

/* ---------- Phone notifications (Web Push) ----------
 * The server will make HTTP requests to the subscription endpoint, so only the
 * official browser push services are accepted (prevents SSRF to internal hosts). */
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^android\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /^updates\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/, /^web\.push\.apple\.com$/, /\.push\.apple\.com$/];
export function cleanSubscription(input) {
  const b = obj(input);
  const keys = obj(b.keys);
  const endpoint = str(b.endpoint, 1000);
  let url;
  try {
    url = new URL(endpoint);
  } catch {
    bad('Invalid push subscription');
  }
  if (url.protocol !== 'https:' || url.port || !PUSH_HOSTS.some((re) => re.test(url.hostname))) bad('Push service not allowed');
  const p256dh = str(keys.p256dh, 200);
  const auth = str(keys.auth, 100);
  if (!/^[A-Za-z0-9_-]{40,}$/.test(p256dh) || !/^[A-Za-z0-9_-]{10,}$/.test(auth)) bad('Invalid push subscription keys');
  return { endpoint, p256dh, auth, device: str(b.device, 120) };
}
