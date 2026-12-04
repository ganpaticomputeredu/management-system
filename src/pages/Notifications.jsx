import { Link, useNavigate } from 'react-router-dom';
import { Bell, CalendarClock, CheckCheck, IndianRupee } from 'lucide-react';
import { useNotifications } from '../store/NotificationContext';
import { Button, Card, EmptyState, PageHeader, cx } from '../components/ui';

export function timeAgo(iso) {
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  const d = Math.floor(s / 86400);
  return d === 1 ? 'yesterday' : `${d} days ago`;
}

export function NotificationList({ items, onOpen, compact }) {
  if (!items.length) return <EmptyState icon={Bell} title="You're all caught up" text="Fee dues and enquiry follow-ups will appear here — each one only once." />;
  return (
    <ul className="divide-y divide-slate-100">
      {items.map((n) => (
        <li key={n.id}>
          <button onClick={() => onOpen(n)} className={cx('flex w-full gap-3 px-4 py-3 text-left hover:bg-slate-50', !n.read && 'bg-globe-50/40')}>
            <span className={cx('mt-0.5 grid size-8 shrink-0 place-items-center rounded-full', n.kind === 'due' ? 'bg-brand-50 text-brand-600' : 'bg-globe-50 text-globe-600')}>
              {n.kind === 'due' ? <IndianRupee className="size-4" /> : <CalendarClock className="size-4" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className={cx('block text-sm', n.read ? 'text-slate-700' : 'font-semibold text-slate-900')}>{n.title}</span>
              <span className={cx('block text-xs text-slate-500', compact && 'truncate')}>{n.body}</span>
              <span className="mt-0.5 block text-[11px] text-slate-400">{timeAgo(n.createdAt)}</span>
            </span>
            {!n.read && <span className="mt-2 size-2 shrink-0 rounded-full bg-globe-600" aria-label="unread" />}
          </button>
        </li>
      ))}
    </ul>
  );
}

export default function Notifications() {
  const { items, unread, markRead } = useNotifications();
  const navigate = useNavigate();
  const open = (n) => {
    if (!n.read) markRead([n.id]);
    navigate(n.url);
  };
  return (
    <div className="animate-in">
      <PageHeader
        title="Notifications"
        subtitle="Fees due and enquiries to call back. Each alert is sent only once."
        actions={
          unread > 0 && (
            <Button variant="secondary" icon={CheckCheck} onClick={() => markRead('all')}>
              Mark all read
            </Button>
          )
        }
      />
      <Card>
        <NotificationList items={items} onOpen={open} />
      </Card>
      <p className="mt-4 text-center text-xs text-slate-500">
        Want these on your phone? <Link to="/settings#phone" className="font-medium text-globe-600 hover:underline">Turn on phone notifications</Link>
      </p>
    </div>
  );
}
