import { useEffect, useState } from 'react';
import { Database, Download, RotateCcw, Save } from 'lucide-react';
import { useData } from '../store/DataContext';
import { Button, Card, CardHeader, Field, Input, PageHeader, cx, useToast } from '../components/ui';

/** Edit every course's fee (rate) and duration in one place. Existing students keep the fee they were admitted at. */
function CourseRates() {
  const { courses, saveCourse } = useData();
  const toast = useToast();
  const [rows, setRows] = useState(() => courses.map((c) => ({ ...c })));
  useEffect(() => setRows(courses.map((c) => ({ ...c }))), [courses]);

  const changed = rows.filter((r) => {
    const c = courses.find((x) => x.id === r.id);
    return c && (Number(r.fee) !== c.fee || Number(r.durationMonths) !== c.durationMonths);
  });
  const update = (id, k, v) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, [k]: v } : r)));

  const save = () => {
    changed.forEach((r) => saveCourse({ ...r, fee: Math.max(0, Number(r.fee) || 0), durationMonths: Math.max(0, Number(r.durationMonths) || 0) }));
    toast(`${changed.length} course rate${changed.length > 1 ? 's' : ''} updated`);
  };

  return (
    <Card>
      <CardHeader title="Course fees (rates)" subtitle="Used automatically when admitting a new student. Students already admitted keep their old fee." />
      <div className="grid grid-cols-[1fr_5.75rem_4.25rem] sm:grid-cols-[1fr_7rem_5.5rem] gap-x-3 border-b border-slate-100 bg-slate-50/60 px-5 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
        <span>Course</span>
        <span>Fee (₹)</span>
        <span>Months</span>
      </div>
      <div className="divide-y divide-slate-100">
        {rows.map((r) => {
          const c = courses.find((x) => x.id === r.id);
          const dirty = c && (Number(r.fee) !== c.fee || Number(r.durationMonths) !== c.durationMonths);
          return (
            <div key={r.id} className={cx('grid grid-cols-[1fr_5.75rem_4.25rem] sm:grid-cols-[1fr_7rem_5.5rem] items-center gap-x-3 px-5 py-2', dirty && 'bg-brand-50/50')}>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-900">{r.name}</p>
                {!c?.fee && <p className="text-xs text-amber-700">Fee not set</p>}
              </div>
              <Input type="number" min="0" inputMode="numeric" className="tabular" value={r.fee || ''} placeholder="0" onChange={(e) => update(r.id, 'fee', e.target.value)} aria-label={`${r.name} fee`} />
              <Input type="number" min="0" inputMode="numeric" className="tabular" value={r.durationMonths || ''} placeholder="—" onChange={(e) => update(r.id, 'durationMonths', e.target.value)} aria-label={`${r.name} duration in months`} />
            </div>
          );
        })}
      </div>
      <div className="flex items-center justify-end gap-3 border-t border-slate-100 px-5 py-3">
        {changed.length > 0 && <span className="text-xs text-slate-500">{changed.length} unsaved</span>}
        <Button icon={Save} onClick={save} disabled={!changed.length}>
          Save rates
        </Button>
      </div>
    </Card>
  );
}

export default function Settings() {
  const { institute, updateInstitute, resetDemo, exportData } = useData();
  const toast = useToast();
  const [f, setF] = useState(institute);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  const backup = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(exportData(), null, 2)], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `ganpati-backup-${new Date().toISOString().slice(0, 10)}.json` });
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="animate-in max-w-3xl space-y-6">
      <PageHeader title="Settings" subtitle="Course rates and institute details used on receipts and reminders" />

      <CourseRates />

      <Card>
        <CardHeader title="Institute profile" />
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="Institute name" className="sm:col-span-2">
            <Input value={f.name} onChange={set('name')} />
          </Field>
          <Field label="Short name">
            <Input value={f.shortName} onChange={set('shortName')} />
          </Field>
          <Field label="Center code">
            <Input value={f.code} onChange={set('code')} />
          </Field>
          <Field label="Address" className="sm:col-span-2">
            <Input value={f.address} onChange={set('address')} />
          </Field>
          <Field label="Phone">
            <Input value={f.phone} onChange={set('phone')} />
          </Field>
          <Field label="Email">
            <Input value={f.email} onChange={set('email')} />
          </Field>
          <Field label="Website">
            <Input value={f.website} onChange={set('website')} />
          </Field>
          <Field label="Receipt number prefix" hint="New receipts: prefix + running number">
            <Input value={f.receiptPrefix} onChange={set('receiptPrefix')} />
          </Field>
        </div>
        <div className="flex justify-end border-t border-slate-100 px-5 py-3">
          <Button
            icon={Save}
            onClick={() => {
              updateInstitute(f);
              toast('Settings saved');
            }}
          >
            Save changes
          </Button>
        </div>
      </Card>

      <Card>
        <CardHeader title="Data" subtitle="Currently saved in this browser only. Will move to the Neon cloud database." />
        <div className="divide-y divide-slate-100">
          <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex gap-3">
              <Database className="mt-0.5 size-5 text-slate-400" />
              <div>
                <p className="text-sm font-medium text-slate-900">Download backup</p>
                <p className="text-sm text-slate-500">All students, courses and payments as a JSON file.</p>
              </div>
            </div>
            <Button variant="secondary" icon={Download} onClick={backup}>
              Download
            </Button>
          </div>
          <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex gap-3">
              <RotateCcw className="mt-0.5 size-5 text-slate-400" />
              <div>
                <p className="text-sm font-medium text-slate-900">Erase all data</p>
                <p className="text-sm text-slate-500">Delete every student and payment in this browser and restore the default course list. Download a backup first.</p>
              </div>
            </div>
            <Button
              variant="danger"
              onClick={() => {
                if (confirm('Erase ALL students and payments saved in this browser? This cannot be undone.')) {
                  resetDemo();
                  location.reload();
                }
              }}
            >
              Erase
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
