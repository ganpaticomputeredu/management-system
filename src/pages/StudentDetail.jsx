import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Phone, MessageCircle, Plus, Printer, Trash2, Mail, MapPin, Calendar, Clock, User, BookOpen, CheckCircle2 } from 'lucide-react';
import { useData } from '../store/DataContext';
import { fmtDate, money } from '../lib/format';
import { whatsappLink } from '../lib/fees';
import RemindButton from '../components/RemindButton';
import { Avatar, Button, Card, CardHeader, EmptyState, MobileList, ProgressBar, StatusBadge, Td, Th, cx, useToast } from '../components/ui';
import PaymentModal from '../components/PaymentModal';
import StudentFormModal from '../components/StudentFormModal';

function Info({ icon: Icon, label, value }) {
  return (
    <div className="flex gap-3 py-2.5">
      <Icon className="mt-0.5 size-4 shrink-0 text-slate-400" />
      <div className="min-w-0">
        <p className="text-xs text-slate-500">{label}</p>
        <p className="break-words text-sm text-slate-900">{value || '—'}</p>
      </div>
    </div>
  );
}

export default function StudentDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { studentById, summaries, courseById, institute, deletePayment, deleteStudent, updateStudent } = useData();
  const [payOpen, setPayOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  const s = studentById[id];
  if (!s)
    return (
      <Card>
        <EmptyState icon={User} title="Student not found" action={<Button onClick={() => navigate('/students')}>Back to students</Button>} />
      </Card>
    );

  const sm = summaries[s.id];
  const course = courseById[s.courseId];

  const attempt = async (fn, okMsg) => {
    try {
      await fn();
      toast(okMsg);
      return true;
    } catch (e) {
      toast(e.message, 'error');
      return false;
    }
  };

  const removePayment = (p) => {
    if (confirm(`Delete payment ${p.receiptNo} of ${money(p.amount)}? This cannot be undone.`)) {
      attempt(() => deletePayment(p.id), 'Payment deleted');
    }
  };

  const removeStudent = async () => {
    if (confirm(`Delete ${s.name} and all their payment records? This cannot be undone.`)) {
      if (await attempt(() => deleteStudent(s.id), 'Student deleted')) navigate('/students');
    }
  };

  return (
    <div className="animate-in">
      <Link to="/students" className="mb-4 inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft className="size-4" /> Students
      </Link>

      {/* Header */}
      <Card className="mb-6 p-5">
        <div className="flex flex-col gap-5 md:flex-row md:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-4">
            <Avatar name={s.name} size="lg" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-semibold tracking-tight text-slate-900">{s.name}</h1>
                <StatusBadge status={s.status} />
              </div>
              <p className="mt-0.5 text-sm text-slate-500">
                {s.id} · {course?.name} · {s.batch}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2 md:flex md:flex-wrap">
            <a href={`tel:${s.phone}`}>
              <Button variant="secondary" icon={Phone} className="w-full">
                Call
              </Button>
            </a>
            {sm.balance > 0 ? (
              <RemindButton student={s} summary={sm} className="w-full" />
            ) : (
              <a href={whatsappLink(s.phone, `Namaste ${s.name}, `)} target="_blank" rel="noreferrer">
                <Button variant="secondary" icon={MessageCircle} className="w-full">
                  WhatsApp
                </Button>
              </a>
            )}
            <Button variant="secondary" icon={Pencil} onClick={() => setEditOpen(true)}>
              Edit
            </Button>
            {sm.balance > 0 && (
              <Button icon={Plus} size="lg" className="col-span-3 md:h-9" onClick={() => setPayOpen(true)}>
                Collect fee
              </Button>
            )}
          </div>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Fee summary */}
          <Card>
            <CardHeader title="Fee summary" action={<StatusBadge status={sm.feeStatus} />} />
            <div className="p-5">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {[
                  ['Course fee', money(s.totalFee), 'text-slate-900', s.discount ? `− ${money(s.discount)} discount${s.discountType === 'percent' ? ` (${s.discountValue}%)` : ''}` : 'No discount'],
                  ['Net payable', money(sm.netFee), 'text-slate-900', `${s.installments.length} installment${s.installments.length > 1 ? 's' : ''}`],
                  ['Paid', money(sm.paid), 'text-emerald-600', `${sm.payments.length} payment${sm.payments.length === 1 ? '' : 's'}`],
                  ['Balance', money(sm.balance), sm.overdueAmount ? 'text-brand-600' : 'text-slate-900', sm.overdueAmount ? `${money(sm.overdueAmount)} overdue` : sm.balance ? 'On track' : 'Fully paid'],
                ].map(([l, v, c, foot]) => (
                  <div key={l}>
                    <p className="text-xs font-medium text-slate-500">{l}</p>
                    <p className={cx('mt-1 text-lg font-semibold tabular', c)}>{v}</p>
                    <p className="text-xs text-slate-500">{foot}</p>
                  </div>
                ))}
              </div>
              <div className="mt-5">
                <div className="mb-1.5 flex justify-between text-xs">
                  <span className="text-slate-500">Payment progress</span>
                  <span className="font-medium tabular text-slate-700">{sm.progress}%</span>
                </div>
                <ProgressBar value={sm.progress} tone={sm.feeStatus === 'Overdue' ? 'red' : sm.feeStatus === 'Paid' ? 'green' : 'brand'} />
              </div>
            </div>
          </Card>

          {/* Installments */}
          <Card>
            <CardHeader title="Installment schedule" subtitle="Payments are adjusted against the earliest installment first" />
            <MobileList>
              {sm.installments.map((i) => (
                <li key={i.no} className={cx('flex items-center gap-3 px-4 py-3', i.overdue && 'bg-brand-50/50')}>
                  <div className={cx('grid size-8 shrink-0 place-items-center rounded-full text-xs font-semibold', i.remaining ? 'bg-slate-100 text-slate-600' : 'bg-emerald-100 text-emerald-700')}>{i.no}</div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold tabular text-slate-900">{money(i.amount)}</p>
                    <p className="text-xs text-slate-500">Due {fmtDate(i.dueDate)}</p>
                    {i.paid > 0 && i.remaining > 0 && (
                      <p className="text-xs tabular">
                        <span className="text-emerald-700">{money(i.paid)} paid</span>
                        <span className="text-slate-400"> · </span>
                        <span className="font-medium text-slate-700">{money(i.remaining)} left</span>
                      </p>
                    )}
                  </div>
                  <StatusBadge status={i.status} />
                </li>
              ))}
            </MobileList>
            <div className="hidden md:block">
              <table className="w-full">
                <thead className="border-b border-slate-100 bg-slate-50/60">
                  <tr>
                    <Th>#</Th>
                    <Th>Due date</Th>
                    <Th className="text-right">Amount</Th>
                    <Th className="text-right">Paid</Th>
                    <Th className="text-right">Remaining</Th>
                    <Th>Status</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sm.installments.map((i) => (
                    <tr key={i.no} className={i.overdue ? 'bg-brand-50/40' : ''}>
                      <Td className="text-slate-500">{i.no}</Td>
                      <Td>{fmtDate(i.dueDate)}</Td>
                      <Td className="text-right tabular">{money(i.amount)}</Td>
                      <Td className="text-right tabular text-emerald-700">{i.paid ? money(i.paid) : '—'}</Td>
                      <Td className={cx('text-right font-medium tabular', i.remaining ? 'text-slate-900' : 'text-slate-400')}>{i.remaining ? money(i.remaining) : '—'}</Td>
                      <Td>
                        <StatusBadge status={i.status} />
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Payments */}
          <Card>
            <CardHeader title="Payment history" subtitle="Every amount received, including part payments" />
            {sm.payments.length === 0 ? (
              <EmptyState icon={CheckCircle2} title="No payments yet" action={<Button icon={Plus} onClick={() => setPayOpen(true)}>Collect first payment</Button>} />
            ) : (
              <>
              <MobileList>
                {[...sm.payments].reverse().map((p) => (
                  <li key={p.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold tabular text-slate-900">{money(p.amount)}</p>
                        <StatusBadge status={p.mode} />
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        {fmtDate(p.date)} · {p.receiptNo}
                      </p>
                      {p.note && <p className="truncate text-xs text-slate-400">{p.note}</p>}
                    </div>
                    <Link to={`/receipt/${p.id}`} target="_blank" aria-label="Print receipt" className="rounded-md p-2 text-slate-400 active:bg-slate-100">
                      <Printer className="size-4" />
                    </Link>
                    <button onClick={() => removePayment(p)} aria-label="Delete payment" className="-mr-2 rounded-md p-2 text-slate-300 active:bg-brand-50 active:text-brand-600">
                      <Trash2 className="size-4" />
                    </button>
                  </li>
                ))}
              </MobileList>
              <div className="hidden md:block">
                <table className="w-full">
                  <thead className="border-b border-slate-100 bg-slate-50/60">
                    <tr>
                      <Th>Receipt</Th>
                      <Th>Date</Th>
                      <Th>Mode</Th>
                      <Th className="hidden md:table-cell">Note</Th>
                      <Th className="text-right">Amount</Th>
                      <Th />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {[...sm.payments].reverse().map((p) => (
                      <tr key={p.id} className="group">
                        <Td className="font-medium text-slate-700">{p.receiptNo}</Td>
                        <Td className="text-slate-600">{fmtDate(p.date)}</Td>
                        <Td>
                          <StatusBadge status={p.mode} />
                        </Td>
                        <Td className="hidden max-w-56 truncate text-slate-500 md:table-cell">{p.note || '—'}</Td>
                        <Td className="text-right font-semibold tabular text-slate-900">{money(p.amount)}</Td>
                        <Td className="text-right">
                          <div className="flex justify-end gap-1">
                            <Link to={`/receipt/${p.id}`} target="_blank" title="Print receipt" className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                              <Printer className="size-4" />
                            </Link>
                            <button onClick={() => removePayment(p)} title="Delete payment" className="rounded-md p-1.5 text-slate-400 hover:bg-brand-50 hover:text-brand-600">
                              <Trash2 className="size-4" />
                            </button>
                          </div>
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </Card>
        </div>

        {/* Side */}
        <div className="space-y-6">
          <Card>
            <CardHeader title="Student details" />
            <div className="divide-y divide-slate-100 px-5 py-1">
              <Info icon={User} label="Father's / Guardian name" value={s.fatherName} />
              <Info icon={Phone} label="Mobile" value={s.phone} />
              <Info icon={Mail} label="Email" value={s.email} />
              <Info icon={MapPin} label="Address" value={s.address} />
              <Info icon={Calendar} label="Date of birth" value={`${fmtDate(s.dob)} · ${s.gender}`} />
            </div>
          </Card>
          <Card>
            <CardHeader title="Course" />
            <div className="divide-y divide-slate-100 px-5 py-1">
              <Info icon={BookOpen} label="Course" value={course ? `${course.name} — ${course.fullName}` : s.courseId} />
              <Info icon={Clock} label="Batch timing" value={s.batch} />
              <Info icon={Calendar} label="Admission date" value={fmtDate(s.admissionDate)} />
              <Info icon={Calendar} label="Duration" value={course?.durationMonths ? `${course.durationMonths} months` : '—'} />
            </div>
            {s.status === 'Active' && (
              <div className="border-t border-slate-100 px-5 py-3">
                <Button
                  size="sm"
                  variant="secondary"
                  className="w-full"
                  onClick={() => attempt(() => updateStudent(s.id, { status: 'Completed' }), 'Marked as completed')}
                >
                  Mark course completed
                </Button>
              </div>
            )}
          </Card>
          {s.notes && (
            <Card className="p-5">
              <p className="mb-1 text-xs font-medium text-slate-500">Notes</p>
              <p className="whitespace-pre-wrap text-sm text-slate-700">{s.notes}</p>
            </Card>
          )}
          <button onClick={removeStudent} className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-brand-600">
            <Trash2 className="size-3.5" /> Delete this student
          </button>
        </div>
      </div>

      <PaymentModal open={payOpen} onClose={() => setPayOpen(false)} studentId={s.id} />
      <StudentFormModal open={editOpen} onClose={() => setEditOpen(false)} student={s} />
    </div>
  );
}
