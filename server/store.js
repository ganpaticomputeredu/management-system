import { importEnquiries } from './office.js';
import { query, STUDENT_COLS, PAYMENT_COLS, COURSE_COLS, toStudent, toPayment, toCourse } from './db.js';
import { HttpError } from './http.js';
import { cleanCourse, cleanInstitute, cleanPayment, cleanStudent } from './validate.js';

/* ---------- Read ---------- */
export async function loadAll() {
  const [inst, courses, students, payments] = await Promise.all([
    query(`select data from institute where id = 1`),
    query(`select ${COURSE_COLS} from courses order by sort, name`),
    query(`select ${STUDENT_COLS} from students order by created_at`),
    query(`select ${PAYMENT_COLS} from payments order by date, id`),
  ]);
  return {
    institute: inst[0]?.data || {},
    courses: courses.map(toCourse),
    students: students.map(toStudent),
    payments: payments.map(toPayment),
  };
}

async function getStudent(id) {
  const rows = await query(`select ${STUDENT_COLS} from students where id = $1`, [id]);
  if (!rows[0]) throw new HttpError(404, 'Student not found');
  return toStudent(rows[0]);
}

async function paidFor(studentId) {
  const [{ paid }] = await query(`select coalesce(sum(amount), 0)::int as paid from payments where student_id = $1`, [studentId]);
  return paid;
}

async function assertCourse(courseId) {
  const rows = await query(`select 1 from courses where id = $1`, [courseId]);
  if (!rows[0]) throw new HttpError(400, 'Selected course does not exist');
}

const studentParams = (s) => [
  s.name, s.fatherName, s.gender, s.dob || null, s.phone, s.email, s.address, s.courseId, s.batch, s.admissionDate,
  s.status, s.totalFee, s.discount, s.discountType, s.discountValue, s.notes, JSON.stringify(s.installments),
];

/* ---------- Students ---------- */
export async function createStudent(body) {
  const s = cleanStudent(body);
  await assertCourse(s.courseId);
  const [{ n }] = await query(`select nextval('student_no')::int as n`);
  const id = `GCE${n}`;
  await query(
    `insert into students (id, name, father_name, gender, dob, phone, email, address, course_id, batch, admission_date,
       status, total_fee, discount, discount_type, discount_value, notes, installments)
     values ($18,$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17::jsonb)`,
    [...studentParams(s), id],
  );
  return getStudent(id);
}

export async function updateStudent(id, body) {
  const current = await getStudent(id);
  const s = cleanStudent({ ...current, ...body });
  await assertCourse(s.courseId);
  const paid = await paidFor(id);
  if (paid > s.totalFee - s.discount) throw new HttpError(400, `Net fee cannot be less than the ₹${paid} already paid`);
  await query(
    `update students set name=$1, father_name=$2, gender=$3, dob=$4, phone=$5, email=$6, address=$7, course_id=$8, batch=$9,
       admission_date=$10, status=$11, total_fee=$12, discount=$13, discount_type=$14, discount_value=$15, notes=$16,
       installments=$17::jsonb, updated_at=now()
     where id=$18`,
    [...studentParams(s), id],
  );
  return getStudent(id);
}

export async function deleteStudent(id) {
  const rows = await query(`delete from students where id = $1 returning id`, [id]);
  if (!rows[0]) throw new HttpError(404, 'Student not found');
}

/* ---------- Payments ---------- */
export async function createPayment(body) {
  const p = cleanPayment(body);
  const s = await getStudent(p.studentId);
  const balance = s.totalFee - s.discount - (await paidFor(s.id));
  if (p.amount > balance) throw new HttpError(400, `Amount is more than the balance of ₹${balance}`);
  const [{ n }] = await query(`select nextval('payment_no')::int as n`);
  const [{ prefix }] = await query(`select coalesce(data->>'receiptPrefix', '') as prefix from institute where id = 1`);
  const num = String(n).padStart(4, '0');
  const rows = await query(
    `insert into payments (id, receipt_no, student_id, amount, date, mode, note)
     values ($1,$2,$3,$4,$5,$6,$7) returning ${PAYMENT_COLS}`,
    [`P${num}`, `${prefix}${num}`, p.studentId, p.amount, p.date, p.mode, p.note],
  );
  return toPayment(rows[0]);
}

export async function deletePayment(id) {
  const rows = await query(`delete from payments where id = $1 returning id`, [id]);
  if (!rows[0]) throw new HttpError(404, 'Payment not found');
}

/* ---------- Courses & institute ---------- */
export async function saveCourse(body) {
  const c = cleanCourse(body);
  const rows = await query(
    `insert into courses (id, name, full_name, duration_months, fee, category, active, sort)
     values ($1,$2,$3,$4,$5,$6,$7, (select coalesce(max(sort), -1) + 1 from courses))
     on conflict (id) do update set name=excluded.name, full_name=excluded.full_name, duration_months=excluded.duration_months,
       fee=excluded.fee, category=excluded.category, active=excluded.active
     returning ${COURSE_COLS}`,
    [c.id, c.name, c.fullName, c.durationMonths, c.fee, c.category, c.active],
  );
  return toCourse(rows[0]);
}

export async function updateInstitute(body) {
  const patch = cleanInstitute(body);
  const rows = await query(`update institute set data = data || $1::jsonb where id = 1 returning data`, [JSON.stringify(patch)]);
  return rows[0].data;
}

/* ---------- Import (from a backup file or data saved in a browser) ----------
 * mode "replace": wipe students+payments, then load the file as-is (restoring a backup).
 * mode "merge":   keep what's in the database and add the file's records; any id / receipt
 *                 number that already exists gets the next free number instead.
 * no mode:        only allowed into an empty database. */
export async function importAll(body, { mode } = {}) {
  const replace = mode === 'replace';
  const merge = mode === 'merge';
  const students = Array.isArray(body.students) ? body.students : [];
  const payments = Array.isArray(body.payments) ? body.payments : [];
  const courses = Array.isArray(body.courses) ? body.courses : [];
  if (students.length > 5000 || payments.length > 50000 || courses.length > 200) throw new HttpError(413, 'Backup file is too large');

  const [{ n }] = await query(`select count(*)::int as n from students`);
  if (n > 0 && !replace && !merge) throw new HttpError(409, `The database already has ${n} students. Choose "replace" or "merge".`);

  // Validate everything before touching the database
  const cleanCourses = courses.map(cleanCourse);
  const cleanStudents = students.map((s) => {
    if (!s.id) throw new HttpError(400, 'Every student in the backup needs an id');
    return { id: String(s.id).slice(0, 40), ...cleanStudent(s) };
  });
  const ids = new Set(cleanStudents.map((s) => s.id));
  const cleanPayments = payments.map((p) => {
    const c = cleanPayment(p);
    if (!ids.has(c.studentId)) throw new HttpError(400, `Payment ${p.receiptNo || p.id} belongs to an unknown student`);
    if (!p.id || !p.receiptNo) throw new HttpError(400, 'Every payment in the backup needs an id and receipt number');
    return { ...c, id: String(p.id).slice(0, 40), receiptNo: String(p.receiptNo).slice(0, 60) };
  });

  if (replace) {
    await query(`delete from payments`);
    await query(`delete from students`);
  }

  if (merge) {
    // Add courses the database doesn't know yet (never overwrite existing fees)
    const haveC = new Set((await query(`select id from courses`)).map((r) => r.id));
    for (const c of cleanCourses) if (!haveC.has(c.id)) await saveCourse(c);
    // Re-number anything that would clash with records already in the database
    const takenS = new Set((await query(`select id from students`)).map((r) => r.id));
    const pr = await query(`select id, receipt_no from payments`);
    const takenP = new Set(pr.map((r) => r.id));
    const takenR = new Set(pr.map((r) => r.receipt_no));
    const incomingS = new Set(cleanStudents.map((s) => s.id));
    const incomingP = new Set(cleanPayments.map((p) => p.id));
    const incomingR = new Set(cleanPayments.map((p) => p.receiptNo));
    const [{ prefix }] = await query(`select coalesce(data->>'receiptPrefix', '') as prefix from institute where id = 1`);
    const renamed = {};
    for (const s of cleanStudents) {
      if (!takenS.has(s.id)) continue;
      let id;
      do id = `GCE${(await query(`select nextval('student_no')::int as n`))[0].n}`;
      while (takenS.has(id) || incomingS.has(id));
      renamed[s.id] = id;
      s.id = id;
    }
    for (const p of cleanPayments) {
      if (renamed[p.studentId]) p.studentId = renamed[p.studentId];
      if (!takenP.has(p.id) && !takenR.has(p.receiptNo)) continue;
      let num;
      do num = String((await query(`select nextval('payment_no')::int as n`))[0].n).padStart(4, '0');
      while (takenP.has(`P${num}`) || incomingP.has(`P${num}`) || takenR.has(`${prefix}${num}`) || incomingR.has(`${prefix}${num}`));
      p.id = `P${num}`;
      p.receiptNo = `${prefix}${num}`;
    }
  } else {
    for (const c of cleanCourses) await saveCourse(c);
    if (body.institute && typeof body.institute === 'object') await updateInstitute(body.institute);
  }
  for (const s of cleanStudents) {
    await assertCourse(s.courseId);
    await query(
      `insert into students (id, name, father_name, gender, dob, phone, email, address, course_id, batch, admission_date,
         status, total_fee, discount, discount_type, discount_value, notes, installments)
       values ($18,$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17::jsonb)`,
      [...studentParams(s), s.id],
    );
  }
  for (const p of cleanPayments) {
    await query(`insert into payments (id, receipt_no, student_id, amount, date, mode, note) values ($1,$2,$3,$4,$5,$6,$7)`, [
      p.id, p.receiptNo, p.studentId, p.amount, p.date, p.mode, p.note,
    ]);
  }
  // keep new numbers after the imported ones
  await query(`select setval('student_no', greatest(1001, coalesce((select max(substring(id from '[0-9]+')::int) from students), 1000) + 1), false)`);
  await query(`select setval('payment_no', greatest(1, coalesce((select max(substring(id from '[0-9]+')::int) from payments), 0) + 1), false)`);
  const enquiries = await importEnquiries(body.enquiries, { replace });
  return { students: cleanStudents.length, payments: cleanPayments.length, courses: cleanCourses.length, enquiries };
}
