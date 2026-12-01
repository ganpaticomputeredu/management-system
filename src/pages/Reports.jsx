import { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { useData } from '../store/DataContext';
import { fmtShortDate, money, todayISO } from '../lib/format';
import { Button, Card, CardHeader, PageHeader, Select, Td, Th } from '../components/ui';
import { BarList, ColumnChart } from '../components/Charts';
import { downloadCSV } from './Students';

export default function Reports() {
  const { payments, students, courses, summaries, studentById } = useData();
  const months = useMemo(() => {
    const set = new Set(payments.map((p) => p.date.slice(0, 7)));
    set.add(todayISO().slice(0, 7));
    return [...set].sort().reverse();
  }, [payments]);
  const [month, setMonth] = useState(months[0]);
  const label = (k) => new Date(k + '-01T00:00:00').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  const inMonth = payments.filter((p) => p.date.startsWith(month));
  const total = inMonth.reduce((s, p) => s + p.amount, 0);
  const admissions = students.filter((s) => s.admissionDate.startsWith(month));

  const daily = useMemo(() => {
    const by = {};
    inMonth.forEach((p) => (by[p.date] = (by[p.date] || 0) + p.amount));
    return Object.entries(by)
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([date, amount]) => ({ date, amount, count: inMonth.filter((p) => p.date === date).length }));
  }, [inMonth]);

  const byCourse = courses
    .map((c) => ({
      label: c.name,
      value: inMonth.filter((p) => studentById[p.studentId]?.courseId === c.id).reduce((s, p) => s + p.amount, 0),
    }))
    .filter((d) => d.value > 0)
    .sort((a, b) => b.value - a.value);

  const pendingByCourse = courses
    .map((c) => {
      const list = students.filter((s) => s.courseId === c.id && s.status !== 'Dropped' && summaries[s.id].balance > 0);
      return { label: c.name, value: list.reduce((t, s) => t + summaries[s.id].balance, 0), sub: `${list.length} students` };
    })
    .filter((d) => d.value > 0)
    .sort((a, b) => b.value - a.value);

  const yearly = useMemo(() => {
    const out = [];
    const now = new Date(todayISO());
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      out.push({ label: d.toLocaleDateString('en-IN', { month: 'short' }), value: payments.filter((p) => p.date.startsWith(k)).reduce((s, p) => s + p.amount, 0), highlight: k === month });
    }
    return out;
  }, [payments, month]);

  return (
    <div className="animate-in space-y-6">
      <PageHeader
        title="Reports"
        subtitle="Monthly collection summary"
        actions={
          <>
            <Select value={month} onChange={(e) => setMonth(e.target.value)} className="w-44">
              {months.map((m) => (
                <option key={m} value={m}>
                  {label(m)}
                </option>
              ))}
            </Select>
            <Button
              variant="secondary"
              icon={Download}
              onClick={() => downloadCSV(`collection-${month}.csv`, [['Date', 'Receipts', 'Amount'], ...daily.map((d) => [d.date, d.count, d.amount]), ['Total', inMonth.length, total]])}
            >
              Export
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-sm font-medium text-slate-500">Collected in {label(month)}</p>
          <p className="mt-1 text-2xl font-semibold tabular text-slate-900">{money(total)}</p>
          <p className="mt-1 text-xs text-slate-500">{inMonth.length} receipts</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm font-medium text-slate-500">New admissions</p>
          <p className="mt-1 text-2xl font-semibold tabular text-slate-900">{admissions.length}</p>
          <p className="mt-1 text-xs text-slate-500">Fee booked {money(admissions.reduce((t, s) => t + summaries[s.id].netFee, 0))}</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm font-medium text-slate-500">Average receipt</p>
          <p className="mt-1 text-2xl font-semibold tabular text-slate-900">{money(inMonth.length ? total / inMonth.length : 0)}</p>
          <p className="mt-1 text-xs text-slate-500">per payment</p>
        </Card>
      </div>

      <Card>
        <CardHeader title="Collection — last 12 months" />
        <div className="p-5 pt-8">
          <ColumnChart data={yearly} height={220} />
        </div>
      </Card>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        <Card>
          <CardHeader title="By course" subtitle={label(month)} />
          <div className="p-5">{byCourse.length ? <BarList data={byCourse} format={money} /> : <p className="text-sm text-slate-500">No collection this month.</p>}</div>
        </Card>
        <Card>
          <CardHeader title="Pending balance by course" subtitle="All time, active + completed" />
          <div className="p-5">
            <BarList data={pendingByCourse} format={money} color="bg-brand-400" />
          </div>
        </Card>
        <Card>
          <CardHeader title="Day-wise collection" subtitle={label(month)} />
          <div className="scroll-thin max-h-80 overflow-y-auto">
            <table className="w-full">
              <thead className="sticky top-0 border-b border-slate-100 bg-slate-50">
                <tr>
                  <Th>Date</Th>
                  <Th className="text-right">Receipts</Th>
                  <Th className="text-right">Amount</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {daily.map((d) => (
                  <tr key={d.date}>
                    <Td>{fmtShortDate(d.date)}</Td>
                    <Td className="text-right tabular text-slate-500">{d.count}</Td>
                    <Td className="text-right font-medium tabular">{money(d.amount)}</Td>
                  </tr>
                ))}
                {daily.length === 0 && (
                  <tr>
                    <Td colSpan={3} className="text-center text-slate-500">
                      No payments
                    </Td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </div>
  );
}
