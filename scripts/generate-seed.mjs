// Generates demo JSON data in src/data/. Run: node scripts/generate-seed.mjs
// Only needed to regenerate demo data — the app reads the JSON files directly.
import { writeFileSync } from 'node:fs';

let s = 42;
const rnd = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const TODAY = new Date('2026-11-14');
const iso = (d) => d.toISOString().slice(0, 10);
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const addMonths = (d, n) => { const x = new Date(d); x.setMonth(x.getMonth() + n); return x; };

const courses = [
  { id: 'rscit', name: 'RS-CIT', fullName: 'Rajasthan State Certificate in Information Technology', durationMonths: 3, fee: 4500, category: 'Certificate' },
  { id: 'ccc', name: 'CCC', fullName: 'Course on Computer Concepts (NIELIT)', durationMonths: 3, fee: 3500, category: 'Certificate' },
  { id: 'tally', name: 'Tally Prime + GST', fullName: 'Tally Prime with GST & Accounting', durationMonths: 3, fee: 6000, category: 'Accounting' },
  { id: 'dca', name: 'DCA', fullName: 'Diploma in Computer Applications', durationMonths: 6, fee: 9000, category: 'Diploma' },
  { id: 'adca', name: 'ADCA', fullName: 'Advanced Diploma in Computer Applications', durationMonths: 12, fee: 15000, category: 'Diploma' },
  { id: 'pgdca', name: 'PGDCA', fullName: 'Post Graduate Diploma in Computer Applications', durationMonths: 12, fee: 18000, category: 'Diploma' },
  { id: 'typing', name: 'Typing (Hindi/English)', fullName: 'Hindi & English Typing (Krutidev / Mangal)', durationMonths: 2, fee: 2500, category: 'Skill' },
  { id: 'accounts12', name: 'Accounts Class 12', fullName: 'Class 12 Accountancy Coaching (RBSE/CBSE)', durationMonths: 10, fee: 12000, category: 'Coaching' },
].map((c) => ({ ...c, active: true }));

const female = ['Priya', 'Sneha', 'Anjali', 'Pooja', 'Neha', 'Kavita', 'Ritu', 'Sonal', 'Komal', 'Nisha', 'Divya', 'Payal', 'Simran', 'Meena', 'Khushi'];
const first = ['Aarav', 'Priya', 'Rohit', 'Sneha', 'Vikram', 'Anjali', 'Karan', 'Pooja', 'Manish', 'Neha', 'Deepak', 'Kavita', 'Suresh', 'Ritu', 'Ajay', 'Sonal', 'Mahesh', 'Komal', 'Rakesh', 'Nisha', 'Harsh', 'Divya', 'Lokesh', 'Payal', 'Yash', 'Simran', 'Gaurav', 'Meena', 'Tarun', 'Khushi'];
const last = ['Sharma', 'Agarwal', 'Jain', 'Mehta', 'Soni', 'Rathore', 'Gupta', 'Kumawat', 'Choudhary', 'Prajapat', 'Mali', 'Singhal', 'Verma', 'Khandelwal', 'Saini'];
const fathers = ['Ramesh', 'Mahendra', 'Suresh', 'Dinesh', 'Rajendra', 'Prakash', 'Mukesh', 'Ashok', 'Satish', 'Om Prakash', 'Kailash', 'Gopal'];
const areas = ['Ajmeri Gate', 'Chang Gate', 'Mewari Gate', 'Surajpole', 'Delwara Road', 'Nehru Nagar', 'Shanti Nagar', 'Sendra Road', 'Pali Bazar', 'Kishanpura'];
const batches = ['08:00 – 09:00 AM', '09:00 – 10:00 AM', '11:00 AM – 12:00 PM', '02:00 – 03:00 PM', '04:00 – 05:00 PM', '05:00 – 06:00 PM'];
const modes = ['Cash', 'Cash', 'UPI', 'UPI', 'UPI', 'Bank Transfer'];

const students = [];
const payments = [];
const addPay = (studentId, amount, date, mode, note = '') => {
  if (date > TODAY) date = TODAY;
  payments.push({ studentId, amount, date: iso(date), mode, note });
};

for (let i = 0; i < 32; i++) {
  const course = pick(courses);
  const fn = first[i % first.length];
  const adm = addDays(new Date('2026-04-01'), Math.floor(rnd() * 220));
  const discount = rnd() < 0.25 ? pick([250, 500, 1000]) : 0;
  const net = course.fee - discount;
  const n = course.fee <= 3500 ? pick([1, 2]) : pick([1, 2, 3, 3, 4]);
  const base = Math.floor(net / n / 100) * 100;
  const installments = Array.from({ length: n }, (_, k) => ({
    no: k + 1,
    dueDate: iso(addMonths(adm, k)),
    amount: k === n - 1 ? net - base * (n - 1) : base,
  }));
  const end = addMonths(adm, course.durationMonths);
  const status = end < TODAY ? (rnd() < 0.85 ? 'Completed' : 'Dropped') : 'Active';
  const id = `GCE${1001 + i}`;
  const year = 2000 + Math.floor(rnd() * 8);

  students.push({
    id,
    name: `${fn} ${pick(last)}`,
    fatherName: `${pick(fathers)} ${pick(last)}`,
    gender: female.includes(fn) ? 'Female' : 'Male',
    dob: `${year}-${String(1 + Math.floor(rnd() * 12)).padStart(2, '0')}-${String(1 + Math.floor(rnd() * 28)).padStart(2, '0')}`,
    phone: `9${Math.floor(100000000 + rnd() * 899999999)}`,
    email: rnd() < 0.5 ? `${fn.toLowerCase()}${Math.floor(rnd() * 99)}@gmail.com` : '',
    address: `${pick(areas)}, Beawar, Rajasthan`,
    courseId: course.id,
    batch: pick(batches),
    admissionDate: iso(adm),
    status,
    totalFee: course.fee,
    discount,
    installments,
    notes: '',
  });

  const behaviour = status === 'Completed' ? 'good' : status === 'Dropped' ? 'stopped' : pick(['good', 'good', 'good', 'late', 'partial', 'partial', 'behind']);
  installments.forEach((inst, k) => {
    const due = new Date(inst.dueDate);
    if (due > TODAY) return;
    const mode = pick(modes);
    if (behaviour === 'good') addPay(id, inst.amount, addDays(due, Math.floor(rnd() * 4)), mode, `Installment ${inst.no}`);
    else if (behaviour === 'late') addPay(id, inst.amount, addDays(due, 6 + Math.floor(rnd() * 10)), mode, `Installment ${inst.no} (late)`);
    else if (behaviour === 'partial') {
      const part = Math.round((inst.amount * 0.5) / 100) * 100;
      addPay(id, part, addDays(due, 1), mode, `Part payment – Inst. ${inst.no}`);
      if (addDays(due, 20) < TODAY) addPay(id, inst.amount - part, addDays(due, 20), pick(modes), `Balance – Inst. ${inst.no}`);
    } else if (behaviour === 'stopped' && k === 0) addPay(id, inst.amount, due, mode, `Installment ${inst.no}`);
    else if (behaviour === 'behind' && k === 0) addPay(id, Math.round((inst.amount * 0.6) / 100) * 100, due, mode, 'Part payment');
  });
}

payments.sort((a, b) => a.date.localeCompare(b.date));
const numbered = payments.map((p, i) => ({
  id: `P${String(i + 1).padStart(4, '0')}`,
  receiptNo: `GCE/26-27/${String(i + 1).padStart(4, '0')}`,
  ...p,
}));

const institute = {
  name: 'Ganpati Computer Education Center',
  shortName: 'Ganpati Computer',
  code: 'GAN026',
  address: 'Old Cinema Street, Gopal Ji Mohalla, Near Ajmeri Gate, Beawar, Rajasthan 305901',
  phone: '7014939998',
  email: 'gcecbeawar@gmail.com',
  website: 'ganpaticomputer.co.in',
  receiptPrefix: 'GCE/26-27/',
};

const out = (f, d) => writeFileSync(new URL(`../src/data/${f}`, import.meta.url), JSON.stringify(d, null, 2) + '\n');
out('courses.json', courses);
out('students.json', students);
out('payments.json', numbered);
out('institute.json', institute);
console.log(`courses ${courses.length}, students ${students.length}, payments ${numbered.length}`);
