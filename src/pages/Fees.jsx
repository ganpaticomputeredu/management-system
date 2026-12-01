import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Plus, Printer, Receipt, Search } from 'lucide-react';
import { useData } from '../store/DataContext';
import { fmtDate, fmtShortDate, money, todayISO } from '../lib/format';
import { Avatar, Button, Card, EmptyState, Input, MobileFilterBar, MobileList, PageHeader, Select, StatusBadge, Tabs, Td, Th } from '../components/ui';

const RANGES = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'Last 7 days' },
  { value: 'month', label: 'This month' },
  { value: 'last', label: 'Last month' },
  { value: 'all', label: 'All time' },
];
const MODES = [
  { value: '', label: 'All modes' },
  { value: 'Cash', label: 'Cash' },
  { value: 'UPI', label: 'UPI' },
  { value: 'Bank Transfer', label: 'Bank Transfer' },
  { value: 'Cheque', label: 'Cheque' },
];
import PaymentModal from '../components/PaymentModal';
import { downloadCSV } from './Students';

function rangeFor(key) {
  const t = todayISO();
  const d = new Date(t + 'T00:00:00');
  const iso = (x) => new Date(x.getTime() - x.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  if (key === 'today') return [t, t];
  if (key === 'week') {
    const s = new Date(d);
    s.setDate(d.getDate() - 6);
    return [iso(s), t];
  }
  if (key === 'month') return [t.slice(0, 8) + '01', t];
  if (key === 'last') {
    const s = new Date(d.getFullYear(), d.getMonth() - 1, 1);
    const e = new Date(d.getFullYear(), d.getMonth(), 0);
    return [iso(s), iso(e)];
  }
  return ['0000-00-00', '9999-12-31'];
}

export default function Fees() {
  const { payments, studentById, courseById } = useData();
  const [range, setRange] = useState('month');
  const [mode, setMode] = useState('');
  const [q, setQ] = useState('');
  const [payOpen, setPayOpen] = useState(false);

  const [from, to] = rangeFor(range);
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return payments
      .filter((p) => p.date >= from && p.date <= to && (!mode || p.mode === mode))
      .filter((p) => {
        if (!t) return true;
        const s = studentById[p.studentId];
        return p.receiptNo.toLowerCase().includes(t) || s?.name.toLowerCase().includes(t) || s?.phone.includes(t);
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  }, [payments, from, to, mode, q, studentById]);

  const total = rows.reduce((s, p) => s + p.amount, 0);
  const byMode = rows.reduce((m, p) => ({ ...m, [p.mode]: (m[p.mode] || 0) + p.amount }), {});

  const exportCSV = () =>
    downloadCSV('payments.csv', [
      ['Receipt No', 'Date', 'Student ID', 'Student', 'Course', 'Mode', 'Amount', 'Note'],
      ...rows.map((p) => {
        const s = studentById[p.studentId];
        return [p.receiptNo, p.date, p.studentId, s?.name, courseById[s?.courseId]?.name, p.mode, p.amount, p.note];
      }),
    ]);

  return (
    <div className="animate-in">
      <PageHeader
        title="Fee collection"
        subtitle="All fee receipts — full and part payments"
        actions={
          <>
            <Button variant="secondary" icon={Download} onClick={exportCSV} className="max-sm:hidden">
              Export
            </Button>
            <Button icon={Plus} onClick={() => setPayOpen(true)} className="flex-1 sm:flex-none">
              Collect fee
            </Button>
          </>
        }
      />

      <div className="mb-6 grid grid-cols-3 gap-3 sm:gap-4 lg:grid-cols-4">
        <Card className="col-span-3 p-4 sm:p-5 lg:col-span-1">
          <p className="text-sm font-medium text-slate-500">Total collected</p>
          <p className="mt-1 text-2xl font-semibold tabular text-slate-900">{money(total)}</p>
          <p className="mt-1 text-xs text-slate-500">{rows.length} receipts</p>
        </Card>
        {['Cash', 'UPI', 'Bank Transfer'].map((m) => (
          <Card key={m} className="p-3 sm:p-5">
            <p className="truncate text-xs font-medium text-slate-500 sm:text-sm">{m === 'Bank Transfer' ? 'Bank' : m}</p>
            <p className="mt-1 text-sm font-semibold tabular text-slate-900 sm:text-xl">{money(byMode[m] || 0)}</p>
            <p className="mt-0.5 text-[11px] text-slate-500 sm:text-xs">{total ? Math.round(((byMode[m] || 0) / total) * 100) : 0}%</p>
          </Card>
        ))}
      </div>

      <MobileFilterBar
        className="mb-4"
        search={q}
        onSearch={setQ}
        placeholder="Student or receipt no."
        groups={[
          { key: 'range', label: 'Period', value: range, defaultValue: 'month', onChange: setRange, options: RANGES },
          { key: 'mode', label: 'Payment mode', value: mode, defaultValue: '', onChange: setMode, options: MODES },
        ]}
      />

      <Card>
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 text-xs md:hidden">
          <span className="font-medium text-slate-600">
            {RANGES.find((r) => r.value === range).label} · {rows.length} receipts
          </span>
          <span className="font-semibold tabular text-slate-900">{money(total)}</span>
        </div>
        <div className="hidden flex-col gap-3 border-b border-slate-100 p-4 md:flex xl:flex-row xl:items-center">
          <Tabs value={range} onChange={setRange} tabs={RANGES} />
          <div className="flex flex-1 flex-col gap-2 sm:flex-row xl:justify-end">
            <div className="relative sm:max-w-xs sm:flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input className="pl-9" placeholder="Student or receipt no…" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <Select className="sm:w-44" value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="">All modes</option>
              <option>Cash</option>
              <option>UPI</option>
              <option>Bank Transfer</option>
              <option>Cheque</option>
            </Select>
          </div>
        </div>

        {rows.length === 0 ? (
          <EmptyState icon={Receipt} title="No payments in this period" text="Collected fees will appear here." />
        ) : (
          <>
          <MobileList>
            {rows.map((p) => {
              const s = studentById[p.studentId];
              return (
                <li key={p.id} className="flex items-center gap-3 px-4 py-3">
                  <Link to={`/students/${p.studentId}`} className="flex min-w-0 flex-1 items-center gap-3">
                    <Avatar name={s?.name} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">{s?.name || p.studentId}</p>
                      <p className="truncate text-xs text-slate-500">
                        {fmtShortDate(p.date)} · {p.mode} · {courseById[s?.courseId]?.name}
                      </p>
                    </div>
                  </Link>
                  <div className="text-right">
                    <p className="text-sm font-semibold tabular text-slate-900">{money(p.amount)}</p>
                    <p className="text-[11px] text-slate-400">#{p.receiptNo.split('/').pop()}</p>
                  </div>
                  <Link to={`/receipt/${p.id}`} target="_blank" aria-label="Print receipt" className="-mr-1 rounded-md p-2 text-slate-400 active:bg-slate-100">
                    <Printer className="size-4" />
                  </Link>
                </li>
              );
            })}
          </MobileList>
          <div className="hidden md:block">
            <table className="w-full">
              <thead className="border-b border-slate-100 bg-slate-50/60">
                <tr>
                  <Th>Student / receipt</Th>
                  <Th className="hidden xl:table-cell">Course</Th>
                  <Th>Date</Th>
                  <Th>Mode</Th>
                  <Th className="hidden 2xl:table-cell">Note</Th>
                  <Th className="text-right">Amount</Th>
                  <Th />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((p) => {
                  const s = studentById[p.studentId];
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/60">
                      <Td>
                        <Link to={`/students/${p.studentId}`} className="flex items-center gap-2.5 hover:text-brand-700">
                          <Avatar name={s?.name} size="sm" />
                          <span>
                            <span className="block font-medium">{s?.name || p.studentId}</span>
                            <span className="block text-xs text-slate-500">{p.receiptNo}</span>
                          </span>
                        </Link>
                      </Td>
                      <Td className="hidden text-slate-600 xl:table-cell">{courseById[s?.courseId]?.name}</Td>
                      <Td className="text-slate-600">{fmtDate(p.date)}</Td>
                      <Td>
                        <StatusBadge status={p.mode} />
                      </Td>
                      <Td className="hidden max-w-60 truncate text-slate-500 2xl:table-cell">{p.note || '—'}</Td>
                      <Td className="text-right font-semibold tabular text-slate-900">{money(p.amount)}</Td>
                      <Td className="text-right">
                        <Link to={`/receipt/${p.id}`} target="_blank" title="Print receipt" className="inline-flex rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                          <Printer className="size-4" />
                        </Link>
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

      <PaymentModal open={payOpen} onClose={() => setPayOpen(false)} />
    </div>
  );
}
