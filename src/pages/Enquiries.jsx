import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarClock, ChevronRight, MessageCircle, NotebookPen, Pencil, Phone, Plus, Search, Trash2, UserCheck, UserPlus, Users } from 'lucide-react';
import { useData } from '../store/DataContext';
import { addMonthsISO, fmtDate, fmtShortDate, todayISO, daysBetween } from '../lib/format';
import { enquiryMessage, whatsappLink } from '../lib/fees';
import { Avatar, Badge, Button, Card, EmptyState, Field, Input, MobileFilterBar, MobileList, Modal, PageHeader, Select, StatusBadge, Tabs, Td, Textarea, Th, cx, useToast } from '../components/ui';
import StudentFormModal from '../components/StudentFormModal';

const SOURCES = ['Walk-in', 'Phone call', 'Reference', 'Social media', 'Website', 'Other'];
const OPEN = (e) => e.status === 'New' || e.status === 'Follow-up';
const addDays = (n) => {
  const d = new Date(todayISO() + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

/** Quick date picker: Tomorrow / 3 days / 1 week / custom */
function FollowUpDate({ value, onChange, label = 'Next follow-up' }) {
  const options = [
    ['Tomorrow', addDays(1)],
    ['In 3 days', addDays(3)],
    ['In a week', addDays(7)],
  ];
  return (
    <Field label={label} hint={value ? fmtDate(value) : 'No follow-up planned'}>
      <div className="flex flex-wrap gap-2">
        {options.map(([l, v]) => (
          <button
            type="button"
            key={l}
            onClick={() => onChange(v)}
            className={cx('rounded-md border px-3 py-1.5 text-sm font-medium', value === v ? 'border-globe-600 bg-globe-50 text-globe-700' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50')}
          >
            {l}
          </button>
        ))}
        <Input type="date" min={todayISO()} value={value} onChange={(e) => onChange(e.target.value)} className="h-[34px] w-40" />
        {value && (
          <button type="button" onClick={() => onChange('')} className="text-xs font-medium text-slate-500 hover:text-slate-800">
            Clear
          </button>
        )}
      </div>
    </Field>
  );
}

/* ---------------- New / edit enquiry ---------------- */
function EnquiryFormModal({ open, onClose, enquiry, onSaved }) {
  const { courses, addEnquiry, updateEnquiry } = useData();
  const toast = useToast();
  const blank = () => ({ name: '', phone: '', courseId: '', source: 'Walk-in', notes: '', enquiryDate: todayISO(), followUpDate: addDays(1), status: 'New' });
  const [f, setF] = useState(blank);
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setF(enquiry ? { ...enquiry } : blank());
      setErr({});
    }
  }, [open, enquiry]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));

  const save = async () => {
    const e = {};
    if (!f.name.trim()) e.name = 'Required';
    if (!/^\d{10}$/.test(f.phone)) e.phone = 'Enter a 10-digit mobile number';
    setErr(e);
    if (Object.keys(e).length || busy) return;
    setBusy(true);
    try {
      const payload = { ...f, name: f.name.trim(), status: enquiry ? f.status : f.followUpDate ? 'Follow-up' : 'New' };
      const saved = enquiry ? await updateEnquiry(enquiry.id, payload) : await addEnquiry(payload);
      toast(enquiry ? 'Enquiry updated' : `Enquiry saved for ${saved.name}`);
      onSaved?.(saved);
      onClose();
    } catch (x) {
      setErr({ form: x.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={enquiry ? 'Edit enquiry' : 'New enquiry'}
      subtitle={enquiry ? `${enquiry.id} · ${enquiry.name}` : 'Someone asked about a course — note it down to follow up'}
      footer={
        <>
          {err.form && <p className="mr-auto self-center text-xs text-brand-700">{err.form}</p>}
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={busy}>
            {busy ? 'Saving…' : enquiry ? 'Save changes' : 'Save enquiry'}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name *" error={err.name}>
          <Input value={f.name} onChange={set('name')} placeholder="Full name" autoFocus />
        </Field>
        <Field label="Mobile number *" error={err.phone}>
          <Input value={f.phone} inputMode="numeric" placeholder="10-digit number" onChange={(e) => setF((p) => ({ ...p, phone: e.target.value.replace(/\D/g, '').slice(0, 10) }))} />
        </Field>
        <Field label="Interested in">
          <Select value={f.courseId} onChange={set('courseId')}>
            <option value="">Not decided yet</option>
            {courses.filter((c) => c.active).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="How did they find us?">
          <Select value={f.source} onChange={set('source')}>
            {SOURCES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </Select>
        </Field>
        <div className="sm:col-span-2">
          <FollowUpDate value={f.followUpDate} onChange={(v) => setF((p) => ({ ...p, followUpDate: v }))} label="Call back on" />
        </div>
        <Field label="Notes" className="sm:col-span-2">
          <Textarea rows={2} value={f.notes} onChange={set('notes')} placeholder="e.g. wants evening batch, will bring friend, asked about fees in parts" />
        </Field>
      </div>
    </Modal>
  );
}

/* ---------------- Log a call / visit ---------------- */
function FollowUpModal({ open, onClose, enquiry, presetOutcome }) {
  const { followUpEnquiry } = useData();
  const toast = useToast();
  const [outcome, setOutcome] = useState('Called');
  const [note, setNote] = useState('');
  const [status, setStatus] = useState('Follow-up');
  const [date, setDate] = useState(addDays(3));
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) {
      setOutcome(presetOutcome || 'Called');
      setNote('');
      setStatus('Follow-up');
      setDate(addDays(3));
    }
  }, [open, presetOutcome]);
  if (!enquiry) return null;

  const save = async () => {
    setBusy(true);
    try {
      await followUpEnquiry(enquiry.id, { outcome, note: note.trim(), status, followUpDate: status === 'Follow-up' ? date : '' });
      toast('Follow-up saved');
      onClose();
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const chip = (val, cur, setter, label = val) => (
    <button
      type="button"
      key={val}
      onClick={() => setter(val)}
      className={cx('rounded-md border px-3 py-1.5 text-sm font-medium', cur === val ? 'border-globe-600 bg-globe-50 text-globe-700' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50')}
    >
      {label}
    </button>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Log follow-up"
      subtitle={`${enquiry.name} · ${enquiry.phone}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={busy}>
            {busy ? 'Saving…' : 'Save'}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <Field label="What happened?">
          <div className="flex flex-wrap gap-2">{['Called', 'No answer', 'WhatsApp', 'Visited'].map((o) => chip(o, outcome, setOutcome))}</div>
        </Field>
        <Field label="Note">
          <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. will join next month, asked for discount" autoFocus />
        </Field>
        <Field label="Status">
          <div className="flex flex-wrap gap-2">
            {chip('Follow-up', status, setStatus, 'Call again')}
            {chip('Not interested', status, setStatus)}
          </div>
        </Field>
        {status === 'Follow-up' && <FollowUpDate value={date} onChange={setDate} />}
      </div>
    </Modal>
  );
}

/* ---------------- Enquiry detail ---------------- */
function EnquiryDetail({ enquiry, onClose, onEdit, onFollowUp, onConvert }) {
  const { courseById, institute, deleteEnquiry, updateEnquiry } = useData();
  const toast = useToast();
  if (!enquiry) return null;
  const e = enquiry;
  const course = courseById[e.courseId];
  const today = todayISO();
  const due = OPEN(e) && e.followUpDate && e.followUpDate <= today;

  const remove = async () => {
    if (!confirm(`Delete the enquiry from ${e.name}? This cannot be undone.`)) return;
    try {
      await deleteEnquiry(e.id);
      toast('Enquiry deleted');
      onClose();
    } catch (x) {
      toast(x.message, 'error');
    }
  };
  const reopen = async () => {
    try {
      await updateEnquiry(e.id, { status: 'Follow-up', followUpDate: addDays(1) });
      toast('Moved back to follow-up');
    } catch (x) {
      toast(x.message, 'error');
    }
  };

  return (
    <Modal open onClose={onClose} title={e.name} subtitle={`${e.id} · enquired ${fmtDate(e.enquiryDate)} · ${e.source}`} width="max-w-xl">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={e.status} />
          {course && <Badge tone="brand">{course.name}</Badge>}
          {e.followUpDate && OPEN(e) && (
            <Badge tone={due ? 'red' : 'blue'}>
              {due ? (e.followUpDate < today ? `Follow-up ${daysBetween(e.followUpDate, today)}d late` : 'Follow-up today') : `Follow-up ${fmtShortDate(e.followUpDate)}`}
            </Badge>
          )}
          {e.studentId && (
            <Link to={`/students/${e.studentId}`} className="text-xs font-medium text-globe-600 hover:underline" onClick={onClose}>
              Student {e.studentId} →
            </Link>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <a href={`tel:${e.phone}`} onClick={() => setTimeout(() => onFollowUp('Called'), 600)}>
            <Button variant="secondary" icon={Phone} className="w-full">
              Call
            </Button>
          </a>
          <a href={whatsappLink(e.phone, enquiryMessage(e, course?.name, institute))} target="_blank" rel="noreferrer" onClick={() => setTimeout(() => onFollowUp('WhatsApp'), 600)}>
            <Button variant="secondary" icon={MessageCircle} className="w-full">
              WhatsApp
            </Button>
          </a>
          <Button variant="secondary" icon={NotebookPen} onClick={() => onFollowUp()}>
            Log
          </Button>
          <Button variant="secondary" icon={Pencil} onClick={onEdit}>
            Edit
          </Button>
          {OPEN(e) && (
            <Button icon={UserPlus} size="lg" className="col-span-2 sm:col-span-4 sm:h-9" onClick={onConvert}>
              Convert to admission
            </Button>
          )}
          {e.status === 'Not interested' && (
            <Button variant="secondary" className="col-span-2 sm:col-span-4" onClick={reopen}>
              Follow up again
            </Button>
          )}
        </div>

        {e.notes && (
          <div className="rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-700">
            <p className="eyebrow mb-1">Notes</p>
            <p className="whitespace-pre-wrap">{e.notes}</p>
          </div>
        )}

        <div>
          <p className="eyebrow mb-2">History</p>
          <ol className="relative space-y-3 border-l border-slate-200 pl-4">
            {[...(e.history || [])].reverse().map((h, i) => (
              <li key={i} className="relative">
                <span className={cx('absolute -left-[21px] top-1.5 size-2.5 rounded-full ring-2 ring-white', h.outcome === 'Admitted' ? 'bg-emerald-600' : h.outcome === 'No answer' ? 'bg-slate-400' : 'bg-globe-600')} />
                <p className="text-sm">
                  <span className="font-medium text-slate-900">{h.outcome}</span>
                  <span className="text-slate-500"> · {fmtDate(h.date)}</span>
                </p>
                {h.note && <p className="text-sm text-slate-600">{h.note}</p>}
              </li>
            ))}
          </ol>
        </div>

        <button onClick={remove} className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-brand-700">
          <Trash2 className="size-3.5" /> Delete enquiry
        </button>
      </div>
    </Modal>
  );
}

/* ---------------- Page ---------------- */
export default function Enquiries() {
  const { enquiries, courses, courseById, convertEnquiry } = useData();
  const toast = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [view, setView] = useState('today');
  const [course, setCourse] = useState('');
  const [q, setQ] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [followUp, setFollowUp] = useState(null); // { outcome }
  const [converting, setConverting] = useState(null);
  const openId = params.get('open');
  const selected = enquiries.find((e) => e.id === openId) || null;
  const select = (id) => setParams(id ? { open: id } : {}, { replace: !id });
  const today = todayISO();

  // App shortcut "New enquiry" opens the form straight away
  useEffect(() => {
    if (params.get('new')) {
      setFormOpen(true);
      setParams({}, { replace: true });
    }
  }, [params, setParams]);

  const groups = useMemo(() => {
    const open = enquiries.filter(OPEN);
    return {
      today: open.filter((e) => e.followUpDate && e.followUpDate <= today).sort((a, b) => a.followUpDate.localeCompare(b.followUpDate)),
      open: open.sort((a, b) => (a.followUpDate || '9999').localeCompare(b.followUpDate || '9999')),
      converted: enquiries.filter((e) => e.status === 'Converted'),
      lost: enquiries.filter((e) => e.status === 'Not interested'),
      all: enquiries,
    };
  }, [enquiries, today]);

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return groups[view].filter((e) => (!course || e.courseId === course) && (!t || e.name.toLowerCase().includes(t) || e.phone.includes(t) || e.id.toLowerCase().includes(t)));
  }, [groups, view, course, q]);

  const monthStart = today.slice(0, 8) + '01';
  const thisMonth = enquiries.filter((e) => e.enquiryDate >= monthStart);
  const convertedMonth = thisMonth.filter((e) => e.status === 'Converted').length;
  const VIEWS = [
    { value: 'today', label: 'Call today', count: groups.today.length },
    { value: 'open', label: 'Open', count: groups.open.length },
    { value: 'converted', label: 'Admitted', count: groups.converted.length },
    { value: 'lost', label: 'Not interested', count: groups.lost.length },
    { value: 'all', label: 'All', count: groups.all.length },
  ];

  const followLabel = (e) => {
    if (!OPEN(e) || !e.followUpDate) return null;
    if (e.followUpDate < today) return <Badge tone="red">{daysBetween(e.followUpDate, today)}d late</Badge>;
    if (e.followUpDate === today) return <Badge tone="amber">Today</Badge>;
    return <span className="text-xs text-slate-500">{fmtShortDate(e.followUpDate)}</span>;
  };

  return (
    <div className="animate-in">
      <PageHeader
        title="Enquiries"
        subtitle="People who asked about a course — follow up until they join"
        actions={
          <Button icon={Plus} onClick={() => setFormOpen(true)} className="flex-1 sm:flex-none">
            New enquiry
          </Button>
        }
      />

      <div className="mb-5 grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200">
        {[
          ['Call today', groups.today.length, groups.today.length ? 'text-brand-700' : 'text-slate-900', () => setView('today')],
          ['Open enquiries', groups.open.length, 'text-slate-900', () => setView('open')],
          [`Joined this month`, `${convertedMonth}/${thisMonth.length}`, 'text-emerald-700', () => setView('converted')],
        ].map(([l, v, c, on]) => (
          <button key={l} onClick={on} className="bg-white px-4 py-3 text-left hover:bg-slate-50">
            <p className="eyebrow">{l}</p>
            <p className={cx('mt-1 text-xl font-semibold tabular sm:text-2xl', c)}>{v}</p>
          </button>
        ))}
      </div>

      <MobileFilterBar
        className="mb-4"
        search={q}
        onSearch={setQ}
        placeholder="Name or phone"
        groups={[
          { key: 'view', label: 'Show', value: view, defaultValue: 'today', onChange: setView, options: VIEWS },
          { key: 'course', label: 'Course', value: course, defaultValue: '', onChange: setCourse, options: [{ value: '', label: 'All courses' }, ...courses.map((c) => ({ value: c.id, label: c.name }))] },
        ]}
      />

      <Card>
        <div className="hidden flex-col gap-3 border-b border-slate-100 p-4 md:flex xl:flex-row xl:items-center">
          <Tabs value={view} onChange={setView} tabs={VIEWS} />
          <div className="flex flex-1 gap-2 xl:justify-end">
            <div className="relative max-w-xs flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <Input className="pl-9" placeholder="Name, phone…" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <Select className="w-44" value={course} onChange={(e) => setCourse(e.target.value)}>
              <option value="">All courses</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>
        </div>

        {rows.length === 0 ? (
          <EmptyState
            icon={view === 'today' ? CalendarClock : Users}
            title={view === 'today' ? 'No calls due today' : 'No enquiries here'}
            text={enquiries.length ? 'Try another tab or search.' : 'When someone asks about a course, add them with “New enquiry”.'}
            action={!enquiries.length && <Button icon={Plus} onClick={() => setFormOpen(true)}>New enquiry</Button>}
          />
        ) : (
          <>
            <MobileList>
              {rows.map((e) => (
                <li key={e.id}>
                  <button onClick={() => select(e.id)} className="flex w-full items-center gap-3 px-4 py-3.5 text-left active:bg-slate-50">
                    <Avatar name={e.name} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-[15px] font-semibold text-slate-900">{e.name}</p>
                        {followLabel(e) || <StatusBadge status={e.status} />}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-500">
                        {courseById[e.courseId]?.name || 'Course not decided'} · {e.phone}
                      </p>
                      {e.history?.length > 1 && <p className="mt-0.5 truncate text-xs text-slate-400">Last: {e.history[e.history.length - 1].outcome} {fmtShortDate(e.history[e.history.length - 1].date)}</p>}
                    </div>
                    <ChevronRight className="size-4 shrink-0 text-slate-300" />
                  </button>
                </li>
              ))}
            </MobileList>
            <div className="hidden md:block">
              <table className="w-full">
                <thead className="border-b border-slate-100 bg-slate-50/60">
                  <tr>
                    <Th>Name</Th>
                    <Th>Course</Th>
                    <Th className="hidden lg:table-cell">Enquired</Th>
                    <Th className="hidden xl:table-cell">Last contact</Th>
                    <Th>Follow-up</Th>
                    <Th>Status</Th>
                    <Th className="text-right">Actions</Th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((e) => {
                    const last = e.history?.[e.history.length - 1];
                    return (
                      <tr key={e.id} className="cursor-pointer hover:bg-slate-50/80" onClick={() => select(e.id)}>
                        <Td>
                          <div className="flex items-center gap-3">
                            <Avatar name={e.name} size="sm" />
                            <div>
                              <p className="font-medium text-slate-900">{e.name}</p>
                              <p className="text-xs text-slate-500">{e.phone}</p>
                            </div>
                          </div>
                        </Td>
                        <Td className="text-slate-700">{courseById[e.courseId]?.name || '—'}</Td>
                        <Td className="hidden text-slate-500 lg:table-cell">{fmtShortDate(e.enquiryDate)}</Td>
                        <Td className="hidden max-w-56 truncate text-slate-500 xl:table-cell">{last ? `${last.outcome} · ${fmtShortDate(last.date)}` : '—'}</Td>
                        <Td>{followLabel(e) || <span className="text-slate-300">—</span>}</Td>
                        <Td>
                          <StatusBadge status={e.status} />
                        </Td>
                        <Td className="text-right" onClick={(ev) => ev.stopPropagation()}>
                          <div className="flex justify-end gap-1">
                            <a href={`tel:${e.phone}`} title="Call" className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100">
                              <Phone className="size-4" />
                            </a>
                            {OPEN(e) && (
                              <Button size="sm" variant="secondary" icon={UserCheck} onClick={() => setConverting(e)}>
                                Admit
                              </Button>
                            )}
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

      <EnquiryFormModal open={formOpen || !!editing} enquiry={editing} onClose={() => { setFormOpen(false); setEditing(null); }} onSaved={(s) => !editing && select(s.id)} />
      {selected && !editing && !followUp && !converting && (
        <EnquiryDetail
          enquiry={selected}
          onClose={() => select(null)}
          onEdit={() => setEditing(selected)}
          onFollowUp={(outcome) => setFollowUp({ outcome })}
          onConvert={() => setConverting(selected)}
        />
      )}
      <FollowUpModal open={!!followUp} enquiry={selected} presetOutcome={followUp?.outcome} onClose={() => setFollowUp(null)} />
      <StudentFormModal
        open={!!converting}
        onClose={() => setConverting(null)}
        prefill={converting ? { name: converting.name, phone: converting.phone, courseId: converting.courseId, notes: converting.notes } : undefined}
        onSaved={async (studentId) => {
          const enq = converting;
          try {
            await convertEnquiry(enq.id, studentId);
            toast(`${enq.name} admitted — enquiry closed`);
          } catch (e) {
            toast(e.message, 'error');
          }
          navigate(`/students/${studentId}`);
        }}
      />
    </div>
  );
}
