import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Printer, Search } from 'lucide-react';
import { useData } from '../store/DataContext';
import { money, todayISO, fmtDate } from '../lib/format';
import { Avatar, Button, Field, Input, Modal, Select, StatusBadge, Textarea, cx, useToast } from './ui';

const MODES = ['Cash', 'UPI', 'Bank Transfer', 'Cheque'];

/** Record a fee payment. Any amount is accepted — part payments are applied to the oldest due installment. */
export default function PaymentModal({ open, onClose, studentId: presetId }) {
  const { students, summaries, courseById, addPayment } = useData();
  const toast = useToast();
  const [studentId, setStudentId] = useState(presetId || '');
  const [query, setQuery] = useState('');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayISO());
  const [mode, setMode] = useState('Cash');
  const [note, setNote] = useState('');
  const [saved, setSaved] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setStudentId(presetId || '');
      setQuery('');
      setAmount('');
      setDate(todayISO());
      setMode('Cash');
      setNote('');
      setSaved(null);
      setError('');
    }
  }, [open, presetId]);

  const student = students.find((s) => s.id === studentId);
  const summary = student ? summaries[student.id] : null;

  const matches = useMemo(() => {
    const t = query.trim().toLowerCase();
    const pool = students.filter((s) => summaries[s.id]?.balance > 0);
    if (!t) return pool.sort((a, b) => summaries[b.id].overdueAmount - summaries[a.id].overdueAmount).slice(0, 6);
    return pool.filter((s) => s.name.toLowerCase().includes(t) || s.phone.includes(t) || s.id.toLowerCase().includes(t)).slice(0, 8);
  }, [query, students, summaries]);

  const quick = summary
    ? [
        summary.overdueAmount > 0 && { label: 'Overdue', value: summary.overdueAmount },
        summary.nextDue && summary.nextDue.remaining !== summary.overdueAmount && { label: `Inst. ${summary.nextDue.no}`, value: summary.nextDue.remaining },
        { label: 'Full balance', value: summary.balance },
      ].filter(Boolean)
    : [];

  const amt = Number(amount) || 0;

  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (busy) return;
    if (!student) return setError('Select a student');
    if (amt <= 0) return setError('Enter an amount');
    if (amt > summary.balance) return setError(`Amount is more than the balance of ${money(summary.balance)}`);
    setBusy(true);
    try {
      const rec = await addPayment({ studentId: student.id, amount: amt, date, mode, note: note.trim() });
      setSaved(rec);
      toast(`${money(amt)} received from ${student.name}`);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (saved) {
    const after = summaries[saved.studentId];
    return (
      <Modal open={open} onClose={onClose} title="Payment recorded" width="max-w-md">
        <div className="flex flex-col items-center py-2 text-center">
          <div className="mb-3 grid size-12 place-items-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="size-7" />
          </div>
          <p className="text-2xl font-semibold tabular text-slate-900">{money(saved.amount)}</p>
          <p className="mt-1 text-sm text-slate-500">
            Receipt <span className="font-medium text-slate-700">{saved.receiptNo}</span> · {saved.mode}
          </p>
          <div className="mt-5 w-full rounded-lg bg-slate-50 p-4 text-left text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Student</span>
              <span className="font-medium">{student?.name}</span>
            </div>
            <div className="mt-2 flex justify-between">
              <span className="text-slate-500">Remaining balance</span>
              <span className={cx('font-semibold tabular', after?.balance ? 'text-slate-900' : 'text-emerald-600')}>
                {after?.balance ? money(after.balance) : 'Fully paid'}
              </span>
            </div>
          </div>
        </div>
        <div className="mt-5 flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={onClose}>
            Done
          </Button>
          <Link to={`/receipt/${saved.id}`} target="_blank" className="flex-1">
            <Button icon={Printer} className="w-full">
              Print receipt
            </Button>
          </Link>
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Collect fee"
      subtitle="Full or part payment — it is adjusted against the oldest pending installment."
      width="max-w-xl"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="success" onClick={save} disabled={!student || busy}>
            {busy ? 'Saving…' : <>Save payment{amt > 0 && ` · ${money(amt)}`}</>}
          </Button>
        </>
      }
    >
      {!student ? (
        <div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input autoFocus className="pl-9" placeholder="Search student by name, phone or ID" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <p className="mb-2 mt-4 text-xs font-medium uppercase tracking-wider text-slate-500">{query ? 'Results' : 'Students with highest dues'}</p>
          <div className="divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200">
            {matches.length === 0 && <p className="px-4 py-6 text-center text-sm text-slate-500">No students with pending fees match.</p>}
            {matches.map((s) => {
              const sm = summaries[s.id];
              return (
                <button key={s.id} onClick={() => setStudentId(s.id)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50">
                  <Avatar name={s.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900">{s.name}</p>
                    <p className="truncate text-xs text-slate-500">
                      {s.id} · {courseById[s.courseId]?.name}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold tabular text-slate-900">{money(sm.balance)}</p>
                    <StatusBadge status={sm.feeStatus} />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 p-3">
            <Avatar name={student.name} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-slate-900">{student.name}</p>
              <p className="truncate text-xs text-slate-500">
                {student.id} · {courseById[student.courseId]?.name}
              </p>
            </div>
            {!presetId && (
              <button onClick={() => setStudentId('')} className="text-xs font-medium text-globe-600 hover:underline">
                Change
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            {[
              ['Net fee', summary.netFee, 'text-slate-900'],
              ['Paid', summary.paid, 'text-emerald-600'],
              ['Balance', summary.balance, summary.overdueAmount ? 'text-brand-600' : 'text-slate-900'],
            ].map(([l, v, c]) => (
              <div key={l} className="rounded-lg bg-slate-50 px-2 py-2.5">
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">{l}</p>
                <p className={cx('mt-0.5 text-sm font-semibold tabular', c)}>{money(v)}</p>
              </div>
            ))}
          </div>

          {summary.nextDue && (
            <p className="text-xs text-slate-500">
              Next: Installment {summary.nextDue.no} of {money(summary.nextDue.amount)} due {fmtDate(summary.nextDue.dueDate)}
              {summary.nextDue.paid > 0 && ` (${money(summary.nextDue.paid)} already paid)`}.
            </p>
          )}

          <Field label="Amount received (₹)" error={error}>
            <Input
              type="number"
              min="1"
              inputMode="numeric"
              autoFocus
              className="h-11 text-lg font-semibold tabular"
              placeholder="0"
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setError('');
              }}
            />
          </Field>
          <div className="-mt-3 flex flex-wrap gap-2">
            {quick.map((q) => (
              <button
                key={q.label}
                onClick={() => {
                  setAmount(String(q.value));
                  setError('');
                }}
                className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
              >
                {q.label} · {money(q.value)}
              </button>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Payment date">
              <Input type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} />
            </Field>
            <Field label="Payment mode">
              <Select value={mode} onChange={(e) => setMode(e.target.value)}>
                {MODES.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Note (optional)" hint="e.g. UPI ref no., cheque no., or who paid">
            <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>
      )}
    </Modal>
  );
}
