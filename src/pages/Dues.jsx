import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BellRing, MessageCircle, Phone, Search } from 'lucide-react';
import { useData } from '../store/DataContext';
import { daysBetween, fmtDate, fmtShortDate, money, todayISO } from '../lib/format';
import { reminderMessage, whatsappLink } from '../lib/fees';
import { Avatar, Badge, Button, Card, EmptyState, Input, MobileList, PageHeader, StatusBadge, Td, Th, cx } from '../components/ui';
import PaymentModal from '../components/PaymentModal';

export default function Dues() {
  const { students, summaries, courseById, institute } = useData();
  const [tab, setTab] = useState('overdue');
  const [q, setQ] = useState('');
  const [payFor, setPayFor] = useState(null);
  const today = todayISO();

  const pending = useMemo(() => students.filter((s) => s.status !== 'Dropped' && summaries[s.id].balance > 0), [students, summaries]);

  const groups = useMemo(
    () => ({
      overdue: pending.filter((s) => summaries[s.id].overdueAmount > 0),
      week: pending.filter((s) => {
        const n = summaries[s.id].nextDue;
        return summaries[s.id].overdueAmount === 0 && n && daysBetween(today, n.dueDate) <= 7;
      }),
      all: pending,
    }),
    [pending, summaries, today],
  );

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return groups[tab]
      .filter((s) => !t || s.name.toLowerCase().includes(t) || s.phone.includes(t))
      .sort((a, b) => summaries[b.id].overdueDays - summaries[a.id].overdueDays || summaries[b.id].balance - summaries[a.id].balance);
  }, [groups, tab, q, summaries]);

  const sum = (list, key) => list.reduce((t, s) => t + summaries[s.id][key], 0);

  // The three summary cards double as the view switcher (works the same on phone and desktop)
  const views = [
    { value: 'overdue', label: 'Overdue', amount: sum(groups.overdue, 'overdueAmount'), count: groups.overdue.length, danger: true },
    { value: 'week', label: 'Due in 7 days', amount: groups.week.reduce((t, s) => t + summaries[s.id].nextDue.remaining, 0), count: groups.week.length },
    { value: 'all', label: 'All pending', amount: sum(groups.all, 'balance'), count: groups.all.length },
  ];

  const actions = (s, sm) => (
    <>
      <a href={`tel:${s.phone}`} aria-label="Call" className="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 md:size-8 md:border-0">
        <Phone className="size-4" />
      </a>
      <a
        href={whatsappLink(s.phone, reminderMessage(s, sm, institute))}
        target="_blank"
        rel="noreferrer"
        aria-label="WhatsApp reminder"
        className="grid size-9 place-items-center rounded-lg border border-emerald-200 text-emerald-600 hover:bg-emerald-50 md:size-8 md:border-0"
      >
        <MessageCircle className="size-4" />
      </a>
    </>
  );

  return (
    <div className="animate-in">
      <PageHeader title="Dues & reminders" subtitle="Who needs to pay, how much, and since when" />

      <div className="mb-4 grid grid-cols-3 gap-2 sm:mb-6 sm:gap-4">
        {views.map((v) => {
          const on = tab === v.value;
          return (
            <button
              key={v.value}
              onClick={() => setTab(v.value)}
              className={cx(
                'rounded-xl border bg-white p-3 text-left shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition sm:p-5',
                on ? (v.danger ? 'border-brand-300 ring-2 ring-brand-500/20' : 'border-brand-300 ring-2 ring-brand-500/20') : 'border-slate-200 hover:border-slate-300',
              )}
            >
              <p className={cx('text-xs font-medium sm:text-sm', v.danger ? 'text-brand-600' : 'text-slate-500')}>{v.label}</p>
              <p className={cx('mt-1 text-sm font-semibold tabular sm:text-2xl', v.danger ? 'text-brand-700' : 'text-slate-900')}>{money(v.amount)}</p>
              <p className="mt-0.5 text-[11px] text-slate-500 sm:text-xs">{v.count} {v.count === 1 ? 'student' : 'students'}</p>
            </button>
          );
        })}
      </div>

      <Card>
        <div className="border-b border-slate-100 p-3 sm:p-4">
          <div className="relative sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input className="h-10 pl-9 sm:h-9" placeholder="Search name or phone…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
        </div>

        {rows.length === 0 ? (
          <EmptyState icon={BellRing} title="Nothing here" text={tab === 'overdue' ? 'No student is overdue right now.' : 'No pending dues match.'} />
        ) : (
          <>
            {/* Phone cards */}
            <MobileList>
              {rows.map((s) => {
                const sm = summaries[s.id];
                const n = sm.nextDue;
                return (
                  <li key={s.id} className="px-4 py-3.5">
                    <Link to={`/students/${s.id}`} className="flex items-start gap-3">
                      <Avatar name={s.name} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="truncate text-[15px] font-semibold text-slate-900">{s.name}</p>
                          <p className={cx('shrink-0 text-[15px] font-semibold tabular', sm.overdueAmount ? 'text-brand-600' : 'text-slate-900')}>
                            {money(sm.overdueAmount || n?.remaining || sm.balance)}
                          </p>
                        </div>
                        <div className="mt-0.5 flex items-center justify-between gap-2 text-xs text-slate-500">
                          <span className="truncate">{courseById[s.courseId]?.name}</span>
                          <span className="shrink-0">{sm.overdueAmount ? 'overdue' : 'due'}</span>
                        </div>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          {sm.overdueDays > 0 ? (
                            <Badge tone={sm.overdueDays > 30 ? 'red' : 'amber'}>{sm.overdueDays} days late</Badge>
                          ) : (
                            n && <StatusBadge status={n.status} />
                          )}
                          {n && <span className="text-xs text-slate-500">Inst. {n.no} · {fmtShortDate(n.dueDate)}</span>}
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          Total balance <span className="font-medium text-slate-700">{money(sm.balance)}</span>
                          {sm.lastPayment && ` · last paid ${fmtShortDate(sm.lastPayment.date)}`}
                        </p>
                      </div>
                    </Link>
                    <div className="mt-3 flex gap-2 pl-12">
                      {actions(s, sm)}
                      <Button size="md" className="flex-1" onClick={() => setPayFor(s.id)}>
                        Collect fee
                      </Button>
                    </div>
                  </li>
                );
              })}
            </MobileList>

            {/* Desktop table */}
            <div className="hidden md:block">
              <table className="w-full">
                <thead className="border-b border-slate-100 bg-slate-50/60">
                  <tr>
                    <Th>Student</Th>
                    <Th className="hidden xl:table-cell">Course</Th>
                    <Th>Next due</Th>
                    <Th className="text-right">Overdue</Th>
                    <Th className="text-right">Balance</Th>
                    <Th className="hidden 2xl:table-cell">Last paid</Th>
                    <Th className="text-right">Actions</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((s) => {
                    const sm = summaries[s.id];
                    const n = sm.nextDue;
                    return (
                      <tr key={s.id} className="hover:bg-slate-50/60">
                        <Td>
                          <Link to={`/students/${s.id}`} className="flex items-center gap-3">
                            <Avatar name={s.name} size="sm" />
                            <div>
                              <p className="font-medium text-slate-900 hover:text-brand-700">{s.name}</p>
                              <p className="text-xs text-slate-500">{s.phone}</p>
                            </div>
                          </Link>
                        </Td>
                        <Td className="hidden text-slate-600 xl:table-cell">{courseById[s.courseId]?.name}</Td>
                        <Td>
                          {n && (
                            <div>
                              <p className="text-slate-700">
                                Inst. {n.no} · {fmtShortDate(n.dueDate)}
                              </p>
                              <div className="mt-1">
                                {sm.overdueDays > 0 ? <Badge tone={sm.overdueDays > 30 ? 'red' : 'amber'}>{sm.overdueDays}d late</Badge> : <StatusBadge status={n.status} />}
                              </div>
                            </div>
                          )}
                        </Td>
                        <Td className={cx('text-right font-semibold tabular', sm.overdueAmount ? 'text-brand-600' : 'text-slate-300')}>{sm.overdueAmount ? money(sm.overdueAmount) : '—'}</Td>
                        <Td className="text-right font-medium tabular text-slate-900">{money(sm.balance)}</Td>
                        <Td className="hidden text-slate-500 2xl:table-cell">{sm.lastPayment ? fmtDate(sm.lastPayment.date) : 'Never'}</Td>
                        <Td>
                          <div className="flex items-center justify-end gap-1">
                            {actions(s, sm)}
                            <Button size="sm" variant="secondary" className="ml-1" onClick={() => setPayFor(s.id)}>
                              Collect
                            </Button>
                          </div>
                        </Td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>

      <PaymentModal open={payFor !== null} onClose={() => setPayFor(null)} studentId={payFor || undefined} />
    </div>
  );
}
