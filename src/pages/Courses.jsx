import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Clock, Pencil, Plus, Users } from 'lucide-react';
import { useData } from '../store/DataContext';
import { money } from '../lib/format';
import { Badge, Button, Card, Field, Input, Modal, PageHeader, Select, useToast } from '../components/ui';

const CATEGORIES = ['Certificate', 'Accounting', 'Computer Basics', 'Office', 'Typing', 'Design', 'Programming', 'AI', 'Other'];

function CourseModal({ open, onClose, course }) {
  const { saveCourse, courses } = useData();
  const toast = useToast();
  const [f, setF] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    setErr('');
    setF(open ? (course ? { ...course } : { id: '', name: '', fullName: '', durationMonths: 3, fee: 0, category: 'Certificate', active: true }) : null);
  }, [open, course]);
  if (!open || !f) return null;

  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  const save = async () => {
    if (f.busy) return;
    if (!f.name.trim()) return setErr('Course name is required');
    const id = course?.id || f.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    if (!course && courses.some((c) => c.id === id)) return setErr('A course with this name already exists');
    setF((p) => ({ ...p, busy: true }));
    try {
      const { busy, ...rest } = f; // eslint-disable-line no-unused-vars
      await saveCourse({ ...rest, id, name: f.name.trim(), fee: Number(f.fee), durationMonths: Number(f.durationMonths) });
      toast(course ? 'Course updated' : 'Course added');
      onClose();
    } catch (e) {
      setErr(e.message);
      setF((p) => p && { ...p, busy: false });
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={course ? 'Edit course' : 'Add course'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={f.busy}>
            {f.busy ? 'Saving…' : 'Save course'}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Short name *" error={err}>
          <Input value={f.name} onChange={set('name')} placeholder="e.g. RS-CIT" autoFocus />
        </Field>
        <Field label="Category">
          <Select value={f.category} onChange={set('category')}>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        </Field>
        <Field label="Full name" className="sm:col-span-2">
          <Input value={f.fullName} onChange={set('fullName')} />
        </Field>
        <Field label="Fee (₹)" hint="Changing this does not affect already admitted students">
          <Input type="number" value={f.fee} onChange={set('fee')} />
        </Field>
        <Field label="Duration (months)">
          <Input type="number" value={f.durationMonths} onChange={set('durationMonths')} />
        </Field>
        <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2">
          <input type="checkbox" checked={f.active} onChange={set('active')} className="size-4 rounded accent-brand-600" />
          Open for new admissions
        </label>
      </div>
    </Modal>
  );
}

export default function Courses() {
  const { courses, students, summaries } = useData();
  const [editing, setEditing] = useState(undefined);

  return (
    <div className="animate-in">
      <PageHeader
        title="Courses"
        subtitle={`${courses.filter((c) => c.active).length} courses open for admission`}
        actions={
          <Button icon={Plus} onClick={() => setEditing(null)}>
            Add course
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {courses.map((c) => {
          const enrolled = students.filter((s) => s.courseId === c.id);
          const active = enrolled.filter((s) => s.status === 'Active').length;
          const collected = enrolled.reduce((t, s) => t + summaries[s.id].paid, 0);
          const due = enrolled.filter((s) => s.status !== 'Dropped').reduce((t, s) => t + summaries[s.id].balance, 0);
          return (
            <Card key={c.id} className="flex flex-col">
              <div className="flex items-start gap-3 p-5">
                <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600">
                  <BookOpen className="size-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="truncate font-semibold text-slate-900">{c.name}</h3>
                    {!c.active && <Badge>Closed</Badge>}
                  </div>
                  <p className="truncate text-xs text-slate-500">{c.fullName}</p>
                </div>
                <button onClick={() => setEditing(c)} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" title="Edit">
                  <Pencil className="size-4" />
                </button>
              </div>
              <div className="flex items-center gap-4 px-5 pb-4 text-sm">
                {c.fee ? (
                  <span className="text-lg font-semibold tabular text-slate-900">{money(c.fee)}</span>
                ) : (
                  <button onClick={() => setEditing(c)} className="text-sm font-medium text-amber-700 hover:underline">
                    Set fee
                  </button>
                )}
                <span className="flex items-center gap-1 text-slate-500">
                  <Clock className="size-3.5" /> {c.durationMonths ? `${c.durationMonths} months` : 'Duration —'}
                </span>
                <Badge tone="brand" className="ml-auto">
                  {c.category}
                </Badge>
              </div>
              <div className="mt-auto grid grid-cols-3 divide-x divide-slate-100 border-t border-slate-100 text-center">
                <Link to={`/students?course=${c.id}`} className="px-2 py-3 hover:bg-slate-50">
                  <p className="flex items-center justify-center gap-1 text-sm font-semibold tabular text-slate-900">
                    <Users className="size-3.5 text-slate-400" />
                    {active}
                  </p>
                  <p className="text-[11px] text-slate-500">Active</p>
                </Link>
                <div className="px-2 py-3">
                  <p className="text-sm font-semibold tabular text-emerald-700">{money(collected)}</p>
                  <p className="text-[11px] text-slate-500">Collected</p>
                </div>
                <div className="px-2 py-3">
                  <p className="text-sm font-semibold tabular text-slate-900">{money(due)}</p>
                  <p className="text-[11px] text-slate-500">Pending</p>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      <CourseModal open={editing !== undefined} onClose={() => setEditing(undefined)} course={editing} />
    </div>
  );
}
