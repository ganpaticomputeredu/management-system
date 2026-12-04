import { Link } from 'react-router-dom';
import { ArrowRight, ClipboardList, Phone } from 'lucide-react';
import { useData } from '../store/DataContext';
import { daysBetween, fmtShortDate, todayISO } from '../lib/format';
import { Avatar, Badge, Card, CardHeader, EmptyState } from './ui';

/** Dashboard card: enquiries whose follow-up date is today or already passed. */
export default function FollowUpsCard() {
  const { enquiries, courseById } = useData();
  const today = todayISO();
  const due = enquiries
    .filter((e) => (e.status === 'New' || e.status === 'Follow-up') && e.followUpDate && e.followUpDate <= today)
    .sort((a, b) => a.followUpDate.localeCompare(b.followUpDate));

  return (
    <Card>
      <CardHeader
        title="Enquiries to call today"
        subtitle="People who asked about a course and are due a follow-up"
        action={
          <Link to="/enquiries" className="inline-flex items-center gap-1 text-xs font-medium text-globe-600 hover:underline">
            All enquiries <ArrowRight className="size-3" />
          </Link>
        }
      />
      {due.length === 0 ? (
        <EmptyState icon={ClipboardList} title="No calls due today" text="New walk-ins can be added from the Enquiries page." />
      ) : (
        <ul className="divide-y divide-slate-100">
          {due.slice(0, 6).map((e) => (
            <li key={e.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
              <Avatar name={e.name} size="sm" />
              <Link to={`/enquiries?open=${e.id}`} className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-900 hover:text-brand-700">{e.name}</p>
                <p className="truncate text-xs text-slate-500">{courseById[e.courseId]?.name || 'Course not decided'} · {e.phone}</p>
              </Link>
              {e.followUpDate < today ? <Badge tone="red">{daysBetween(e.followUpDate, today)}d late</Badge> : <Badge tone="amber">Today</Badge>}
              <a href={`tel:${e.phone}`} aria-label={`Call ${e.name}`} title={`Call · due ${fmtShortDate(e.followUpDate)}`} className="grid size-9 place-items-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 md:size-8 md:border-0">
                <Phone className="size-4" />
              </a>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
