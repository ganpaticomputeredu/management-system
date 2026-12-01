import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronRight, Download, Search, UserPlus, Users } from 'lucide-react';
import { useData } from '../store/DataContext';
import { fmtDate, money } from '../lib/format';
import { Avatar, Button, Card, EmptyState, Input, MobileFilterBar, MobileList, PageHeader, ProgressBar, Select, StatusBadge, Tabs, Td, Th, cx } from '../components/ui';
import StudentFormModal from '../components/StudentFormModal';

// Text that starts with = + - @ (or tab/CR) would run as a formula when opened in Excel
// ("CSV injection"), so it is prefixed with an apostrophe. Real numbers are left as numbers.
const csvCell = (v) => {
  let s = String(v ?? '');
  if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
};

export function downloadCSV(filename, rows) {
  const csv = rows.map((r) => r.map(csvCell).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  a.click();
  URL.revokeObjectURL(url);
}

const FEE_OPTIONS = [
  { value: '', label: 'Any fee status' },
  { value: 'Overdue', label: 'Overdue' },
  { value: 'Partial', label: 'Partial' },
  { value: 'Pending', label: 'Pending' },
  { value: 'Paid', label: 'Paid' },
];
const SORT_OPTIONS = [
  { value: 'recent', label: 'Newest first' },
  { value: 'name', label: 'Name A–Z' },
  { value: 'balance', label: 'Highest balance' },
];

const tone = (sm) => (sm.feeStatus === 'Overdue' ? 'red' : sm.feeStatus === 'Paid' ? 'green' : 'brand');

export default function Students() {
  const { students, courses, courseById, summaries } = useData();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [course, setCourse] = useState(params.get('course') || '');
  const [fee, setFee] = useState('');
  const [sort, setSort] = useState('recent');
  const [addOpen, setAddOpen] = useState(false);
  const status = params.get('status') || 'Active';
  const setStatus = (v) => setParams(v === 'Active' ? {} : { status: v });

  const counts = useMemo(() => {
    const c = { All: students.length, Active: 0, Completed: 0, Dropped: 0 };
    students.forEach((s) => c[s.status]++);
    return c;
  }, [students]);

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    const list = students.filter(
      (s) =>
        (status === 'All' || s.status === status) &&
        (!course || s.courseId === course) &&
        (!fee || summaries[s.id].feeStatus === fee) &&
        (!t || s.name.toLowerCase().includes(t) || s.phone.includes(t) || s.id.toLowerCase().includes(t) || s.fatherName.toLowerCase().includes(t)),
    );
    const sorters = {
      recent: (a, b) => b.admissionDate.localeCompare(a.admissionDate),
      name: (a, b) => a.name.localeCompare(b.name),
      balance: (a, b) => summaries[b.id].balance - summaries[a.id].balance,
    };
    return list.sort(sorters[sort]);
  }, [students, status, course, fee, q, sort, summaries]);

  const totals = rows.reduce(
    (t, s) => ({ net: t.net + summaries[s.id].netFee, paid: t.paid + summaries[s.id].paid, bal: t.bal + summaries[s.id].balance }),
    { net: 0, paid: 0, bal: 0 },
  );

  const exportCSV = () =>
    downloadCSV('students.csv', [
      ['ID', 'Name', 'Father', 'Phone', 'Course', 'Batch', 'Admission', 'Status', 'Net Fee', 'Paid', 'Balance', 'Fee Status'],
      ...rows.map((s) => {
        const sm = summaries[s.id];
        return [s.id, s.name, s.fatherName, s.phone, courseById[s.courseId]?.name, s.batch, s.admissionDate, s.status, sm.netFee, sm.paid, sm.balance, sm.feeStatus];
      }),
    ]);

  return (
    <div className="animate-in">
      <PageHeader
        title="Students"
        subtitle={`${counts.Active} active · ${counts.All} total enrolled`}
        actions={
          <>
            <Button variant="secondary" icon={Download} onClick={exportCSV} className="max-sm:hidden">
              Export
            </Button>
            <Button icon={UserPlus} onClick={() => setAddOpen(true)} className="flex-1 sm:flex-none">
              New admission
            </Button>
          </>
        }
      />

      {/* Phone filters */}
      <MobileFilterBar
        className="mb-4"
        search={q}
        onSearch={setQ}
        placeholder="Name, phone or ID"
        groups={[
          {
            key: 'status',
            label: 'Student status',
            value: status,
            defaultValue: 'Active',
            onChange: setStatus,
            options: ['Active', 'Completed', 'Dropped', 'All'].map((v) => ({ value: v, label: v === 'All' ? 'All students' : v, count: counts[v] })),
          },
          { key: 'fee', label: 'Fee status', value: fee, defaultValue: '', onChange: setFee, options: FEE_OPTIONS },
          { key: 'course', label: 'Course', value: course, defaultValue: '', onChange: setCourse, options: [{ value: '', label: 'All courses' }, ...courses.map((c) => ({ value: c.id, label: c.name }))] },
          { key: 'sort', label: 'Sort by', value: sort, defaultValue: 'recent', onChange: setSort, options: SORT_OPTIONS },
        ]}
      />

      <Card>
        {/* Desktop filters */}
        <div className="hidden flex-col gap-3 border-b border-slate-100 p-4 md:flex xl:flex-row xl:items-center">
          <Tabs value={status} onChange={setStatus} tabs={['Active', 'Completed', 'Dropped', 'All'].map((v) => ({ value: v, label: v, count: counts[v] }))} />
          <div className="flex flex-1 gap-2 xl:justify-end">
            <div className="relative max-w-xs flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input className="pl-9" placeholder="Name, phone, ID…" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <Select className="w-40" value={course} onChange={(e) => setCourse(e.target.value)}>
              <option value="">All courses</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
            <Select className="w-40" value={fee} onChange={(e) => setFee(e.target.value)}>
              {FEE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
            <Select className="w-40" value={sort} onChange={(e) => setSort(e.target.value)}>
              {SORT_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </div>
        </div>

        {/* Phone summary strip */}
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 text-xs md:hidden">
          <span className="font-medium text-slate-600">{rows.length} students</span>
          <span className="tabular text-slate-500">
            <span className="font-semibold text-slate-900">{money(totals.bal)}</span> due
          </span>
        </div>

        {rows.length === 0 ? (
          <EmptyState icon={Users} title="No students found" text="Try changing the filters or search term." />
        ) : (
          <>
            {/* Phone: card list — everything important visible, tap to open */}
            <MobileList>
              {rows.map((s) => {
                const sm = summaries[s.id];
                return (
                  <li key={s.id}>
                    <Link to={`/students/${s.id}`} className="block px-4 py-3.5 active:bg-slate-50">
                      <div className="flex items-center gap-3">
                        <Avatar name={s.name} />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-[15px] font-semibold text-slate-900">{s.name}</p>
                            <StatusBadge status={sm.feeStatus} />
                          </div>
                          <p className="mt-0.5 truncate text-xs text-slate-500">
                            {courseById[s.courseId]?.name} · {s.batch}
                          </p>
                        </div>
                        <ChevronRight className="size-4 shrink-0 text-slate-300" />
                      </div>
                      <div className="mt-3 pl-12 pr-7">
                        <ProgressBar value={sm.progress} tone={tone(sm)} />
                        <div className="mt-1.5 flex justify-between text-xs tabular">
                          <span className="text-slate-500">
                            Paid <span className="font-medium text-emerald-700">{money(sm.paid)}</span> of {money(sm.netFee)}
                          </span>
                          <span className={cx('font-semibold', sm.balance ? (sm.overdueAmount ? 'text-brand-600' : 'text-slate-900') : 'text-emerald-600')}>
                            {sm.balance ? `${money(sm.balance)} due` : 'Cleared'}
                          </span>
                        </div>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </MobileList>

            {/* Tablet / desktop: table */}
            <div className="hidden md:block">
              <table className="w-full">
                <thead className="border-b border-slate-100 bg-slate-50/60">
                  <tr>
                    <Th>Student</Th>
                    <Th>Course</Th>
                    <Th className="hidden 2xl:table-cell">Admission</Th>
                    <Th className="hidden text-right xl:table-cell">Net fee</Th>
                    <Th className="w-56">Paid / Balance</Th>
                    <Th>Fee status</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((s) => {
                    const sm = summaries[s.id];
                    return (
                      <tr key={s.id} onClick={() => navigate(`/students/${s.id}`)} className="cursor-pointer hover:bg-slate-50/80">
                        <Td>
                          <div className="flex items-center gap-3">
                            <Avatar name={s.name} size="sm" />
                            <div>
                              <Link to={`/students/${s.id}`} className="font-medium text-slate-900 hover:text-brand-700" onClick={(e) => e.stopPropagation()}>
                                {s.name}
                              </Link>
                              <p className="text-xs text-slate-500">
                                {s.id} · {s.phone}
                              </p>
                            </div>
                          </div>
                        </Td>
                        <Td>
                          <p className="text-slate-800">{courseById[s.courseId]?.name}</p>
                          <p className="text-xs text-slate-500">{s.batch}</p>
                        </Td>
                        <Td className="hidden text-slate-600 2xl:table-cell">{fmtDate(s.admissionDate)}</Td>
                        <Td className="hidden text-right font-medium tabular text-slate-900 xl:table-cell">{money(sm.netFee)}</Td>
                        <Td>
                          <div className="mb-1.5 flex justify-between gap-3 text-xs tabular">
                            <span className="text-emerald-700">{money(sm.paid)}</span>
                            <span className={sm.balance ? 'font-medium text-slate-900' : 'text-slate-400'}>{sm.balance ? money(sm.balance) + ' due' : 'Cleared'}</span>
                          </div>
                          <ProgressBar value={sm.progress} tone={tone(sm)} />
                        </Td>
                        <Td>
                          <StatusBadge status={sm.feeStatus} />
                        </Td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="border-t border-slate-200 bg-slate-50/60 text-sm">
                  <tr>
                    <Td colSpan={2} className="font-medium text-slate-600">
                      {rows.length} students
                    </Td>
                    <Td className="hidden 2xl:table-cell" />
                    <Td className="hidden text-right font-semibold tabular xl:table-cell">{money(totals.net)}</Td>
                    <Td className="text-xs tabular">
                      <span className="text-emerald-700">{money(totals.paid)} paid</span> · <span className="font-semibold text-slate-900">{money(totals.bal)} due</span>
                    </Td>
                    <Td />
                  </tr>
                </tfoot>
              </table>
            </div>
          </>
        )}
      </Card>

      <StudentFormModal open={addOpen} onClose={() => setAddOpen(false)} onSaved={(id) => navigate(`/students/${id}`)} />
    </div>
  );
}
