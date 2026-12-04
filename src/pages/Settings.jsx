import { useEffect, useRef, useState } from 'react';
import { Database, Download, Save, UploadCloud } from 'lucide-react';
import { LEGACY_KEY, readLegacyData, useData } from '../store/DataContext';
import { Button, Card, CardHeader, Field, Input, PageHeader, cx, useToast } from '../components/ui';
import AppSetup from '../components/AppSetup';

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

  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      for (const r of changed) await saveCourse({ ...r, fee: Math.max(0, Number(r.fee) || 0), durationMonths: Math.max(0, Number(r.durationMonths) || 0) });
      toast(`${changed.length} course rate${changed.length > 1 ? 's' : ''} updated`);
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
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
        <Button icon={Save} onClick={save} disabled={!changed.length || busy}>
          {busy ? 'Saving…' : 'Save rates'}
        </Button>
      </div>
    </Card>
  );
}

/** Backup download, restore from file, and one-time move of data saved in this browser by the old version. */
function DataTools() {
  const { exportData, importData, students } = useData();
  const toast = useToast();
  const [legacy, setLegacy] = useState(readLegacyData);
  const [busy, setBusy] = useState('');
  const fileRef = useRef(null);

  const backup = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(exportData(), null, 2)], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `gce-backup-${new Date().toISOString().slice(0, 10)}.json` });
    a.click();
    URL.revokeObjectURL(url);
  };

  // Backup files replace everything (after confirmation); browser data is merged in.
  const runImport = async (payload, label, { merge = false } = {}) => {
    let mode;
    if (merge) mode = 'merge';
    else if (students.length > 0) {
      if (!confirm(`The database already has ${students.length} students.\n\nReplace ALL students and payments with this ${label}? Download a backup first if unsure.`)) return false;
      mode = 'replace';
    }
    setBusy(label);
    try {
      const r = await importData(payload, { mode });
      toast(`Imported ${r.students} students and ${r.payments} payments`);
      return true;
    } catch (e) {
      toast(e.message, 'error');
      return false;
    } finally {
      setBusy('');
    }
  };

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const payload = JSON.parse(await file.text());
      await runImport(payload, 'backup file');
    } catch {
      toast('That file is not a valid GCE backup', 'error');
    }
  };

  const moveLegacy = async () => {
    if (await runImport(legacy, 'data saved in this browser', { merge: true })) {
      try {
        localStorage.setItem(LEGACY_KEY + '-imported', localStorage.getItem(LEGACY_KEY));
        localStorage.removeItem(LEGACY_KEY);
      } catch {
        /* ignore */
      }
      setLegacy(null);
    }
  };

  const row = (Icon, title, text, action) => (
    <div className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex gap-3">
        <Icon className="mt-0.5 size-5 shrink-0 text-slate-400" />
        <div>
          <p className="text-sm font-medium text-slate-900">{title}</p>
          <p className="text-sm text-slate-500">{text}</p>
        </div>
      </div>
      {action}
    </div>
  );

  return (
    <Card>
      <CardHeader title="Data" subtitle="Saved securely in the cloud database. Download a backup now and then." />
      <div className="divide-y divide-slate-100">
        {legacy && (
          <div className="bg-[#fff7d6]/60">
            {row(
              UploadCloud,
              'Data found in this browser',
              `${legacy.students.length} students and ${legacy.payments?.length || 0} payments were saved here by the old version. Add them to the database (nothing already there is changed).`,
              <Button onClick={moveLegacy} disabled={!!busy}>
                {busy === 'data saved in this browser' ? 'Moving…' : 'Move to database'}
              </Button>,
            )}
          </div>
        )}
        {row(Database, 'Download backup', 'All students, courses and payments as one file.', <Button variant="secondary" icon={Download} onClick={backup}>Download</Button>)}
        {row(
          UploadCloud,
          'Restore from backup',
          'Load a backup file downloaded earlier.',
          <>
            <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={onFile} />
            <Button variant="secondary" icon={UploadCloud} onClick={() => fileRef.current?.click()} disabled={!!busy}>
              {busy === 'backup file' ? 'Restoring…' : 'Choose file'}
            </Button>
          </>,
        )}
      </div>
    </Card>
  );
}

export default function Settings() {
  const { institute, updateInstitute } = useData();
  const toast = useToast();
  const [f, setF] = useState(institute);
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  const saveInstitute = async () => {
    setSaving(true);
    try {
      await updateInstitute(f);
      toast('Settings saved');
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="animate-in max-w-3xl space-y-6">
      <PageHeader title="Settings" subtitle="Course rates and institute details used on receipts and reminders" />

      <AppSetup />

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
          <Button icon={Save} onClick={saveInstitute} disabled={saving}>
            {saving ? 'Saving…' : 'Save changes'}
          </Button>
        </div>
      </Card>

      <DataTools />
    </div>
  );
}
