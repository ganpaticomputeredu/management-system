import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, ArrowDownRight, IndianRupee, AlertTriangle, UserPlus, Plus, MessageCircle, CalendarClock } from 'lucide-react';
import { useData } from '../store/DataContext';
import { useAuth } from '../store/AuthContext';
import { money, fmtShortDate, todayISO, daysBetween } from '../lib/format';
import { reminderMessage, whatsappLink } from '../lib/fees';
import { Avatar, Button, Card, CardHeader, CountUp, EmptyState, StatusBadge, cx } from '../components/ui';
import { ColumnChart, Donut } from '../components/Charts';
import PaymentModal from '../components/PaymentModal';
import StudentFormModal from '../components/StudentFormModal';

const monthKey = (iso) => iso.slice(0, 7);

function Stat({ label, value, foot, valueClass }) {
  return (
    <div className="bg-white px-4 py-4 sm:px-5">
      <p className="eyebrow">{label}</p>
      <p className={cx('mt-1.5 text-xl font-semibold tabular text-slate-900 sm:text-[26px] sm:leading-8', valueClass)}>{value}</p>
      <div className="mt-1 text-xs text-slate-500">{foot}</div>
    </div>
  );
}

export default function Dashboard() {
  const { students, payments, summaries, courseById, studentById, institute } = useData();
  const { user } = useAuth();
  const [payFor, setPayFor] = useState(null);
  const [admitOpen, setAdmitOpen] = useState(false);
  const today = todayISO();
  const thisMonth = monthKey(today);
  const lastMonthDate = new Date(today);
  lastMonthDate.setMonth(lastMonthDate.getMonth() - 1);
  const lastMonth = lastMonthDate.toISOString().slice(0, 7);

  const stats = useMemo(() => {
    const collectedThis = payments.filter((p) => monthKey(p.date) === thisMonth).reduce((s, p) => s + p.amount, 0);
    const collectedLast = payments.filter((p) => monthKey(p.date) === lastMonth).reduce((s, p) => s + p.amount, 0);
    const collectedToday = payments.filter((p) => p.date === today).reduce((s, p) => s + p.amount, 0);
    const enrolled = students.filter((s) => s.status !== 'Dropped');
    const outstanding = enrolled.reduce((s, st) => s + summaries[st.id].balance, 0);
    const overdueStudents = enrolled.filter((s) => summaries[s.id].overdueAmount > 0);
    const overdue = overdueStudents.reduce((s, st) => s + summaries[st.id].overdueAmount, 0);
    const active = students.filter((s) => s.status === 'Active');
    const newThisMonth = students.filter((s) => monthKey(s.admissionDate) === thisMonth).length;
    return { collectedThis, collectedLast, collectedToday, outstanding, overdue, overdueStudents, active, newThisMonth };
  }, [payments, students, summaries, thisMonth, lastMonth, today]);

  const change = stats.collectedLast ? Math.round(((stats.collectedThis - stats.collectedLast) / stats.collectedLast) * 100) : null;

  const monthly = useMemo(() => {
    const out = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(1);
      d.setMonth(d.getMonth() - i);
      const k = d.toISOString().slice(0, 7);
      out.push({
        label: d.toLocaleDateString('en-IN', { month: 'short' }),
        value: payments.filter((p) => monthKey(p.date) === k).reduce((s, p) => s + p.amount, 0),
        highlight: i === 0,
      });
    }
    return out;
  }, [payments, today]);

  const modes = useMemo(() => {
    const colors = { Cash: '#e2711f', UPI: '#2a6fc2', 'Bank Transfer': '#5b5651', Cheque: '#c4271d' };
    const by = {};
    payments.forEach((p) => (by[p.mode] = (by[p.mode] || 0) + p.amount));
    return Object.entries(by)
      .map(([label, value]) => ({ label, value, color: colors[label] || '#94a3b8' }))
      .sort((a, b) => b.value - a.value);
  }, [payments]);

  const overdueList = [...stats.overdueStudents].sort((a, b) => summaries[b.id].overdueAmount - summaries[a.id].overdueAmount).slice(0, 6);

  const upcoming = useMemo(() => {
    const rows = [];
    students
      .filter((s) => s.status === 'Active')
      .forEach((s) =>
        summaries[s.id].installments.forEach((i) => {
          const d = daysBetween(today, i.dueDate);
          if (i.remaining > 0 && d >= 0 && d <= 14) rows.push({ student: s, inst: i, days: d });
        }),
      );
    return rows.sort((a, b) => a.days - b.days).slice(0, 6);
  }, [students, summaries, today]);

  const recent = [...payments].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)).slice(0, 6);
  const monthName = new Date().toLocaleDateString('en-IN', { month: 'long' });

  return (
    <div className="stagger space-y-6">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 sm:text-[22px]">Dashboard</h1>
          <p className="mt-0.5 text-sm text-slate-500">
            {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
            {user?.name && <span className="hidden sm:inline"> · {user.name}</span>}
          </p>
        </div>
        <Button variant="secondary" icon={UserPlus} onClick={() => setAdmitOpen(true)} className="max-sm:w-full">
          New admission
        </Button>
      </div>

      {/* Summary strip */}
      <Card className="grid grid-cols-2 gap-px overflow-hidden bg-slate-200 xl:grid-cols-4">
        <Stat
          label={`Received in ${monthName}`}
          value={<CountUp value={stats.collectedThis} format={money} />}
          foot={
            <>
              {money(stats.collectedToday)} today
              {change != null && stats.collectedThis > 0 && (
                <span className={cx('ml-1.5 inline-flex items-center font-medium', change >= 0 ? 'text-emerald-700' : 'text-brand-700')}>
                  {change >= 0 ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
                  {Math.abs(change)}%
                </span>
              )}
            </>
          }
        />
        <Stat label="Balance to receive" value={<CountUp value={stats.outstanding} format={money} />} foot="From all enrolled students" />
        <Stat
          label="Overdue"
          value={<CountUp value={stats.overdue} format={money} />}
          valueClass={stats.overdue ? 'text-brand-700' : undefined}
          foot={
            stats.overdueStudents.length ? (
              <Link to="/dues" className="font-medium text-brand-700 hover:underline">
                {stats.overdueStudents.length} {stats.overdueStudents.length === 1 ? 'student' : 'students'} late →
              </Link>
            ) : (
              'Nobody is late'
            )
          }
        />
        <Stat label="Active students" value={<CountUp value={stats.active.length} />} foot={`${stats.newThisMonth} admitted in ${monthName}`} />
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Fee collection" subtitle="Last 6 months" action={<Link to="/reports" className="text-xs font-medium text-globe-600 hover:underline">View reports</Link>} />
          <div className="p-5 pt-8">
            <ColumnChart data={monthly} height={220} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Payment modes" subtitle="Share of total amount collected" />
          <div className="p-5">
            <Donut
              data={modes}
              center={
                <div>
                  <p className="text-[11px] text-slate-500">Total</p>
                  <p className="text-sm font-semibold tabular">{money(modes.reduce((s, m) => s + m.value, 0))}</p>
                </div>
              }
            />
          </div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader
            title="Overdue — follow up"
            subtitle="Students who missed an installment date"
            action={
              <Link to="/dues" className="inline-flex items-center gap-1 text-xs font-medium text-globe-600 hover:underline">
                All dues <ArrowRight className="size-3" />
              </Link>
            }
          />
          {overdueList.length === 0 ? (
            <EmptyState icon={AlertTriangle} title="No overdue fees" text="All installments are paid on time." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {overdueList.map((s) => {
                const sm = summaries[s.id];
                return (
                  <li key={s.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                    <Avatar name={s.name} size="sm" />
                    <Link to={`/students/${s.id}`} className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-slate-900 hover:text-brand-700">{s.name}</p>
                      <p className="truncate text-xs text-slate-500">
                        {courseById[s.courseId]?.name} · {sm.overdueDays} days late
                      </p>
                    </Link>
                    <span className="text-sm font-semibold tabular text-brand-600">{money(sm.overdueAmount)}</span>
                    <a href={whatsappLink(s.phone, reminderMessage(s, sm, institute))} target="_blank" rel="noreferrer" title="Send WhatsApp reminder" className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50">
                      <MessageCircle className="size-4" />
                    </a>
                    <Button size="sm" variant="secondary" className="max-sm:hidden" onClick={() => setPayFor(s.id)}>
                      Collect
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader title="Upcoming installments" subtitle="Due in the next 14 days" />
          {upcoming.length === 0 ? (
            <EmptyState icon={CalendarClock} title="Nothing due in the next 2 weeks" />
          ) : (
            <ul className="divide-y divide-slate-100">
              {upcoming.map(({ student: s, inst, days }) => (
                <li key={s.id + inst.no} className="flex items-center gap-3 px-5 py-3">
                  <div className="w-12 shrink-0 rounded-lg border border-slate-200 py-1 text-center">
                    <p className="text-[10px] font-medium uppercase text-brand-600">{fmtShortDate(inst.dueDate).split(' ')[1]}</p>
                    <p className="text-sm font-semibold leading-tight text-slate-900">{fmtShortDate(inst.dueDate).split(' ')[0]}</p>
                  </div>
                  <Link to={`/students/${s.id}`} className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900 hover:text-brand-700">{s.name}</p>
                    <p className="truncate text-xs text-slate-500">
                      Installment {inst.no} · {courseById[s.courseId]?.name}
                    </p>
                  </Link>
                  <div className="text-right">
                    <p className="text-sm font-semibold tabular text-slate-900">{money(inst.remaining)}</p>
                    <p className="text-xs text-slate-500">{days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `in ${days} days`}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Recent payments"
          action={
            <Link to="/fees" className="inline-flex items-center gap-1 text-xs font-medium text-globe-600 hover:underline">
              View all <ArrowRight className="size-3" />
            </Link>
          }
        />
        {recent.length === 0 && (
          <EmptyState
            icon={IndianRupee}
            title="No payments yet"
            text={students.length ? 'Payments you collect will show here.' : 'Start by adding your first student with “New admission”.'}
          />
        )}
        <ul className="divide-y divide-slate-100">
          {recent.map((p) => {
            const s = studentById[p.studentId];
            return (
              <li key={p.id} className="hover:bg-slate-50/60">
                <Link to={`/students/${p.studentId}`} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <Avatar name={s?.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900">{s?.name}</p>
                    <p className="truncate text-xs text-slate-500">
                      {fmtShortDate(p.date)} · <span className="sm:hidden">{p.mode}</span>
                      <span className="hidden sm:inline">{p.receiptNo}</span>
                    </p>
                  </div>
                  <p className="hidden min-w-0 flex-1 truncate text-sm text-slate-500 lg:block">{p.note || '—'}</p>
                  <span className="hidden sm:block">
                    <StatusBadge status={p.mode} />
                  </span>
                  <span className="w-20 text-right text-sm font-semibold tabular text-slate-900">{money(p.amount)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </Card>

      <PaymentModal open={payFor !== null} onClose={() => setPayFor(null)} studentId={payFor || undefined} />
      <StudentFormModal open={admitOpen} onClose={() => setAdmitOpen(false)} />
    </div>
  );
}
