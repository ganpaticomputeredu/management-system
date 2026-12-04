import { useEffect, useState } from 'react';
import { useData } from '../store/DataContext';
import { addMonthsISO, money, todayISO } from '../lib/format';
import { buildInstallments } from '../lib/fees';
import { Button, Field, Input, Modal, Select, Textarea, cx, useToast } from './ui';

const BATCHES = ['08:00 – 09:00 AM', '09:00 – 10:00 AM', '11:00 AM – 12:00 PM', '02:00 – 03:00 PM', '04:00 – 05:00 PM', '05:00 – 06:00 PM'];

const empty = () => ({
  name: '',
  fatherName: '',
  gender: 'Male',
  dob: '',
  phone: '',
  email: '',
  address: '',
  courseId: '',
  batch: BATCHES[0],
  admissionDate: todayISO(),
  status: 'Active',
  totalFee: 0,
  discount: 0,
  notes: '',
});

function Section({ step, title, children }) {
  return (
    <section>
      <div className="mb-3 flex items-center gap-2">
        <span className="grid size-5 place-items-center rounded-full bg-brand-100 text-[11px] font-semibold text-brand-700">{step}</span>
        <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

/** Add / edit a student, including their fee installment plan. */
export default function StudentFormModal({ open, onClose, student, onSaved, prefill }) {
  const { courses, courseById, addStudent, updateStudent, summaries } = useData();
  const toast = useToast();
  const editing = Boolean(student);
  const [f, setF] = useState(empty);
  const [count, setCount] = useState(1);
  const [plan, setPlan] = useState([]);
  const [errors, setErrors] = useState({});
  // Discount can be entered as a fixed amount (₹) or a percentage of the course fee (%)
  const [discType, setDiscType] = useState('amount');
  const [discValue, setDiscValue] = useState('');

  useEffect(() => {
    if (!open) return;
    if (student) {
      setF({ ...empty(), ...student });
      setCount(student.installments.length);
      setPlan(student.installments);
      const type = student.discountType === 'percent' ? 'percent' : 'amount';
      setDiscType(type);
      setDiscValue(String(type === 'percent' ? student.discountValue ?? '' : student.discount || ''));
    } else {
      // prefill comes from an enquiry being converted into an admission
      const c = prefill?.courseId ? courses.find((x) => x.id === prefill.courseId) : null;
      const base = { ...empty(), ...(prefill || {}), totalFee: c?.fee || 0 };
      setF(base);
      setPlan(c?.fee ? buildInstallments(c.fee, 1, base.admissionDate, addMonthsISO) : []);
      setCount(1);
      setDiscType('amount');
      setDiscValue('');
    }
    setErrors({});
  }, [open, student]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  const discountFor = (fee, type, value) => {
    const v = Math.max(0, Number(value) || 0);
    return type === 'percent' ? Math.round((Number(fee) || 0) * Math.min(v, 100) / 100) : v;
  };
  const discount = discountFor(f.totalFee, discType, discValue);
  const netFee = Math.max(0, Number(f.totalFee || 0) - discount);
  const planTotal = plan.reduce((s, i) => s + Number(i.amount || 0), 0);

  const regenerate = (n = count, fee = netFee, start = f.admissionDate) => {
    setPlan(fee > 0 ? buildInstallments(fee, n, start || todayISO(), addMonthsISO) : []);
  };

  // Whenever fee or discount changes, rebuild the installment plan so totals always match
  const applyFee = ({ totalFee = f.totalFee, type = discType, value = discValue }) => {
    regenerate(count, Math.max(0, Number(totalFee || 0) - discountFor(totalFee, type, value)));
  };

  const onCourse = (e) => {
    const c = courseById[e.target.value];
    const fee = c?.fee || 0;
    setF((p) => ({ ...p, courseId: e.target.value, totalFee: fee }));
    applyFee({ totalFee: fee });
  };

  const recalc = () => regenerate();

  const validate = () => {
    const e = {};
    if (!f.name.trim()) e.name = 'Required';
    if (!/^\d{10}$/.test(f.phone)) e.phone = 'Enter a 10-digit mobile number';
    if (!f.courseId) e.courseId = 'Select a course';
    if (!Number(f.totalFee)) e.totalFee = 'Enter the course fee (or set it in Settings)';
    if (discType === 'percent' && Number(discValue) > 100) e.discount = 'Percent cannot be more than 100';
    if (discType === 'amount' && Number(discValue) > Number(f.totalFee)) e.discount = 'Discount cannot be more than the fee';
    if (plan.length === 0) e.plan = 'Create a fee plan';
    else if (planTotal !== netFee) e.plan = `Installments add up to ${money(planTotal)} but net fee is ${money(netFee)}`;
    if (editing && summaries[student.id]?.paid > netFee) e.discount = 'Net fee cannot be less than amount already paid';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (busy || !validate()) return;
    const payload = {
      ...f,
      name: f.name.trim(),
      totalFee: Number(f.totalFee),
      discount,
      discountType: discType,
      discountValue: Number(discValue) || 0,
      installments: plan.map((i, k) => ({ no: k + 1, dueDate: i.dueDate, amount: Number(i.amount) })),
    };
    setBusy(true);
    try {
      if (editing) {
        await updateStudent(student.id, payload);
        toast('Student details updated');
        onSaved?.(student.id);
      } else {
        const id = await addStudent(payload);
        toast(`${payload.name} admitted (${id})`);
        onSaved?.(id);
      }
      onClose();
    } catch (e) {
      setErrors({ form: e.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      width="max-w-3xl"
      title={editing ? 'Edit student' : 'New admission'}
      subtitle={editing ? `${student.id} · ${student.name}` : 'Add student details, course and fee plan'}
      footer={
        <>
          {errors.form && <p className="mr-auto self-center text-xs text-brand-700">{errors.form}</p>}
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={busy}>
            {busy ? 'Saving…' : editing ? 'Save changes' : 'Admit student'}
          </Button>
        </>
      }
    >
      <div className="space-y-7">
        <Section step="1" title="Personal details">
          <Field label="Student name *" error={errors.name}>
            <Input value={f.name} onChange={set('name')} placeholder="Full name" autoFocus />
          </Field>
          <Field label="Father's / Guardian name">
            <Input value={f.fatherName} onChange={set('fatherName')} />
          </Field>
          <Field label="Mobile number *" error={errors.phone}>
            <Input value={f.phone} onChange={(e) => setF((p) => ({ ...p, phone: e.target.value.replace(/\D/g, '').slice(0, 10) }))} inputMode="numeric" placeholder="10-digit number" />
          </Field>
          <Field label="Email">
            <Input type="email" value={f.email} onChange={set('email')} placeholder="Optional" />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Gender">
              <Select value={f.gender} onChange={set('gender')}>
                <option>Male</option>
                <option>Female</option>
                <option>Other</option>
              </Select>
            </Field>
            <Field label="Date of birth">
              <Input type="date" value={f.dob} onChange={set('dob')} />
            </Field>
          </div>
          <Field label="Address">
            <Input value={f.address} onChange={set('address')} placeholder="Area, City" />
          </Field>
        </Section>

        <Section step="2" title="Course & batch">
          <Field label="Course *" error={errors.courseId}>
            <Select value={f.courseId} onChange={onCourse}>
              <option value="">Select course…</option>
              {courses
                .filter((c) => c.active || c.id === f.courseId)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.fee ? ` — ${money(c.fee)}` : ' — fee not set'}
                    {c.durationMonths ? ` · ${c.durationMonths} mo` : ''}
                  </option>
                ))}
            </Select>
          </Field>
          <Field label="Batch timing">
            <Select value={f.batch} onChange={set('batch')}>
              {BATCHES.map((b) => (
                <option key={b}>{b}</option>
              ))}
            </Select>
          </Field>
          <Field label="Admission date">
            <Input type="date" value={f.admissionDate} onChange={set('admissionDate')} />
          </Field>
          {editing && (
            <Field label="Status">
              <Select value={f.status} onChange={set('status')}>
                <option>Active</option>
                <option>Completed</option>
                <option>Dropped</option>
              </Select>
            </Field>
          )}
        </Section>

        <section>
          <div className="mb-3 flex items-center gap-2">
            <span className="grid size-5 place-items-center rounded-full bg-brand-100 text-[11px] font-semibold text-brand-700">3</span>
            <h3 className="text-sm font-semibold text-slate-900">Fee plan</h3>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="Course fee (₹)" error={errors.totalFee}>
              <Input
                type="number"
                min="0"
                value={f.totalFee}
                onChange={(e) => {
                  setF((p) => ({ ...p, totalFee: e.target.value }));
                  applyFee({ totalFee: e.target.value });
                }}
                className="tabular"
              />
            </Field>
            <Field
              label="Discount"
              error={errors.discount}
              hint={
                discount > 0
                  ? discType === 'percent'
                    ? `= ${money(discount)} off`
                    : Number(f.totalFee)
                      ? `= ${Math.round((discount / Number(f.totalFee)) * 1000) / 10}% off`
                      : ''
                  : 'Optional'
              }
            >
              <div className="flex">
                <div className="flex shrink-0 rounded-l-lg border border-r-0 border-slate-200 bg-slate-50 p-0.5" role="group" aria-label="Discount type">
                  {[
                    ['amount', '₹'],
                    ['percent', '%'],
                  ].map(([t, l]) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        if (t === discType) return;
                        // convert the current value so the discount stays the same when switching
                        const fee = Number(f.totalFee) || 0;
                        const next = !discValue ? '' : t === 'percent' ? (fee ? String(Math.round((discount / fee) * 1000) / 10) : '') : String(discount);
                        setDiscType(t);
                        setDiscValue(next);
                        applyFee({ type: t, value: next });
                      }}
                      className={cx(
                        'w-8 rounded-md text-sm font-semibold transition',
                        discType === t ? 'bg-white text-brand-700 shadow-sm ring-1 ring-slate-200' : 'text-slate-500 hover:text-slate-700',
                      )}
                      aria-pressed={discType === t}
                    >
                      {l}
                    </button>
                  ))}
                </div>
                <Input
                  type="number"
                  min="0"
                  max={discType === 'percent' ? 100 : undefined}
                  step={discType === 'percent' ? '0.5' : '1'}
                  placeholder={discType === 'percent' ? 'e.g. 10' : 'e.g. 500'}
                  value={discValue}
                  onChange={(e) => {
                    setDiscValue(e.target.value);
                    applyFee({ value: e.target.value });
                  }}
                  className="rounded-l-none tabular"
                />
              </div>
            </Field>
            <Field label="Net payable" hint={discount > 0 ? `${money(f.totalFee)} − ${money(discount)}` : undefined}>
              <div className="flex h-9 items-center rounded-lg bg-slate-100 px-3 text-sm font-semibold tabular text-slate-900">{money(netFee)}</div>
            </Field>
            <Field label="Installments">
              <Select
                value={count}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  setCount(n);
                  if (netFee) regenerate(n);
                }}
              >
                {[1, 2, 3, 4, 5, 6, 8, 10, 12].map((n) => (
                  <option key={n} value={n}>
                    {n === 1 ? 'One-time (full)' : `${n} monthly`}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          <div className="mt-4 overflow-hidden rounded-lg border border-slate-200">
            <div className="flex items-center justify-between bg-slate-50 px-4 py-2.5">
              <p className="text-xs font-medium text-slate-600">Installment schedule — you can edit dates and amounts</p>
              <Button size="sm" variant="secondary" onClick={recalc} disabled={!netFee}>
                {plan.length ? 'Recalculate' : 'Generate plan'}
              </Button>
            </div>
            {plan.length === 0 ? (
              <p className="px-4 py-5 text-center text-sm text-slate-500">Choose a course (or enter the fee) and the plan appears here.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {plan.map((inst, k) => (
                  <div key={k} className="grid grid-cols-[auto_1fr_1fr] items-center gap-3 px-4 py-2">
                    <span className="w-16 text-xs font-medium text-slate-500">Inst. {k + 1}</span>
                    <Input type="date" value={inst.dueDate} onChange={(e) => setPlan((p) => p.map((x, j) => (j === k ? { ...x, dueDate: e.target.value } : x)))} />
                    <Input
                      type="number"
                      className="tabular"
                      value={inst.amount}
                      onChange={(e) => setPlan((p) => p.map((x, j) => (j === k ? { ...x, amount: e.target.value } : x)))}
                    />
                  </div>
                ))}
                <div className={cx('flex justify-between px-4 py-2.5 text-sm', planTotal === netFee ? 'bg-emerald-50/60 text-emerald-800' : 'bg-brand-50 text-brand-700')}>
                  <span className="font-medium">Total</span>
                  <span className="font-semibold tabular">
                    {money(planTotal)} {planTotal !== netFee && `(should be ${money(netFee)})`}
                  </span>
                </div>
              </div>
            )}
          </div>
          {errors.plan && <p className="mt-2 text-xs text-brand-600">{errors.plan}</p>}
        </section>

        <Field label="Notes">
          <Textarea rows={2} value={f.notes} onChange={set('notes')} placeholder="Anything to remember about this student" />
        </Field>
      </div>
    </Modal>
  );
}
