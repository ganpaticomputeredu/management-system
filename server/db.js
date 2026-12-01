import { neon } from '@neondatabase/serverless';
import { DEFAULT_COURSES, DEFAULT_INSTITUTE } from '../shared/defaults.js';

/**
 * query(text, params) -> rows
 * Production: Neon over HTTP (DATABASE_URL, set by the Vercel ↔ Neon integration).
 * Local dev: the Vite dev server injects an in-process Postgres (PGlite) as globalThis.__gceQuery,
 * so this file never imports the dev database and the deployed bundle stays small.
 */
let sql;
export async function query(text, params = []) {
  if (globalThis.__gceQuery) return globalThis.__gceQuery(text, params);
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) {
    const err = new Error('Database is not connected. Add the Neon integration (DATABASE_URL) in Vercel.');
    err.status = 503;
    throw err;
  }
  sql ??= neon(url);
  return sql.query(text, params);
}

const SCHEMA = [
  `create table if not exists institute (
     id int primary key default 1 check (id = 1),
     data jsonb not null
   )`,
  `create table if not exists courses (
     id text primary key,
     name text not null,
     full_name text not null default '',
     duration_months int not null default 0 check (duration_months >= 0),
     fee int not null default 0 check (fee >= 0),
     category text not null default 'Other',
     active boolean not null default true,
     sort int not null default 0
   )`,
  `create table if not exists students (
     id text primary key,
     name text not null,
     father_name text not null default '',
     gender text not null default '',
     dob date,
     phone text not null,
     email text not null default '',
     address text not null default '',
     course_id text references courses(id),
     batch text not null default '',
     admission_date date not null,
     status text not null default 'Active',
     total_fee int not null default 0 check (total_fee >= 0),
     discount int not null default 0 check (discount >= 0),
     discount_type text not null default 'amount',
     discount_value numeric not null default 0,
     notes text not null default '',
     installments jsonb not null default '[]',
     created_at timestamptz not null default now(),
     updated_at timestamptz not null default now()
   )`,
  `create table if not exists payments (
     id text primary key,
     receipt_no text not null unique,
     student_id text not null references students(id) on delete cascade,
     amount int not null check (amount > 0),
     date date not null,
     mode text not null,
     note text not null default '',
     created_at timestamptz not null default now()
   )`,
  `create index if not exists payments_student_idx on payments(student_id)`,
  `create table if not exists login_attempts (
     ip text not null,
     at timestamptz not null default now()
   )`,
  `create index if not exists login_attempts_ip_at_idx on login_attempts(ip, at)`,
  `create sequence if not exists student_no start 1001`,
  `create sequence if not exists payment_no start 1`,
];

let ready;
/** Creates tables on first use and fills in the default courses/institute. Safe to run repeatedly. */
export function ensureSchema() {
  ready ??= (async () => {
    for (const stmt of SCHEMA) await query(stmt);
    await query(`insert into institute (id, data) values (1, $1::jsonb) on conflict (id) do nothing`, [JSON.stringify(DEFAULT_INSTITUTE)]);
    const [{ n }] = await query(`select count(*)::int as n from courses`);
    if (n === 0) {
      for (const [i, c] of DEFAULT_COURSES.entries()) {
        await query(
          `insert into courses (id, name, full_name, duration_months, fee, category, active, sort)
           values ($1,$2,$3,$4,$5,$6,$7,$8) on conflict (id) do nothing`,
          [c.id, c.name, c.fullName, c.durationMonths, c.fee, c.category, c.active, i],
        );
      }
    }
  })().catch((e) => {
    ready = undefined; // retry on next request
    throw e;
  });
  return ready;
}

/* ---------- Row <-> app object mapping (DB is snake_case, app is camelCase) ---------- */
export const STUDENT_COLS = `id, name, father_name, gender, dob::text as dob, phone, email, address, course_id, batch,
  admission_date::text as admission_date, status, total_fee, discount, discount_type, discount_value::float8 as discount_value,
  notes, installments`;
export const PAYMENT_COLS = `id, receipt_no, student_id, amount, date::text as date, mode, note`;
export const COURSE_COLS = `id, name, full_name, duration_months, fee, category, active`;

export const toStudent = (r) => ({
  id: r.id,
  name: r.name,
  fatherName: r.father_name,
  gender: r.gender,
  dob: r.dob || '',
  phone: r.phone,
  email: r.email,
  address: r.address,
  courseId: r.course_id,
  batch: r.batch,
  admissionDate: r.admission_date,
  status: r.status,
  totalFee: r.total_fee,
  discount: r.discount,
  discountType: r.discount_type,
  discountValue: Number(r.discount_value) || 0,
  notes: r.notes,
  installments: typeof r.installments === 'string' ? JSON.parse(r.installments) : r.installments,
});

export const toPayment = (r) => ({
  id: r.id,
  receiptNo: r.receipt_no,
  studentId: r.student_id,
  amount: r.amount,
  date: r.date,
  mode: r.mode,
  note: r.note,
});

export const toCourse = (r) => ({
  id: r.id,
  name: r.name,
  fullName: r.full_name,
  durationMonths: r.duration_months,
  fee: r.fee,
  category: r.category,
  active: r.active,
});
