import { useState } from 'react';
import { Database, Download, RotateCcw, Save } from 'lucide-react';
import { useData } from '../store/DataContext';
import { Button, Card, CardHeader, Field, Input, PageHeader, useToast } from '../components/ui';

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
      <PageHeader title="Settings" subtitle="Institute details used on receipts and reminders" />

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
