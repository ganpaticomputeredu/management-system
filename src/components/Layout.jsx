import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Users, IndianRupee, BellRing, BookOpen, Settings, LogOut, Menu, X, Search, Plus, BarChart3, Bell, ClipboardList, MoreHorizontal, CheckCheck } from 'lucide-react';
import { useData } from '../store/DataContext';
import { useAuth } from '../store/AuthContext';
import { useNotifications } from '../store/NotificationContext';
import { todayISO } from '../lib/format';
import { NotificationList } from '../pages/Notifications';
import { Avatar, Button, cx } from './ui';
import PaymentModal from './PaymentModal';

const navGroups = [
  {
    label: 'Daily work',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/enquiries', label: 'Enquiries', icon: ClipboardList, badge: 'enquiries' },
      { to: '/fees', label: 'Fee register', icon: IndianRupee },
      { to: '/dues', label: 'Dues & reminders', icon: BellRing, badge: 'dues' },
      { to: '/notifications', label: 'Notifications', icon: Bell, badge: 'notifications' },
    ],
  },
  {
    label: 'Records',
    items: [
      { to: '/students', label: 'Students', icon: Users },
      { to: '/courses', label: 'Courses', icon: BookOpen },
      { to: '/reports', label: 'Reports', icon: BarChart3 },
    ],
  },
  {
    label: 'Office',
    items: [{ to: '/settings', label: 'Settings', icon: Settings }],
  },
];

/** The institute's real logo. variant="full" (wordmark) or "mark" (G + globe icon). */
export function Logo({ variant = 'full', className }) {
  return variant === 'mark' ? (
    <img src="/logo-mark.png" alt="Ganpati Computer Education" className={cx('h-9 w-9 object-contain', className)} />
  ) : (
    <img src="/logo.png" alt="GCE — Ganpati Computer Education" className={cx('h-auto w-full max-w-[200px] object-contain', className)} />
  );
}

/** Counts used for the menu badges */
function useBadges() {
  const { summaries, students, enquiries } = useData();
  const { unread } = useNotifications();
  const today = todayISO();
  return {
    overdueCount: students.filter((s) => s.status === 'Active' && summaries[s.id]?.feeStatus === 'Overdue').length,
    followUpsDue: enquiries.filter((e) => (e.status === 'New' || e.status === 'Follow-up') && e.followUpDate && e.followUpDate <= today).length,
    unread,
  };
}

function Sidebar({ onNavigate }) {
  const { institute } = useData();
  const { user, logout } = useAuth();
  const { overdueCount, followUpsDue, unread } = useBadges();

  return (
    <div className="flex h-full flex-col border-r border-slate-200 bg-white">
      <div className="border-b border-slate-200 px-5 pb-4 pt-5">
        <Logo />
        <p className="mt-2.5 text-[11px] text-slate-500">
          Beawar · Centre code <span className="font-medium text-slate-700">{institute.code}</span>
        </p>
      </div>

      <nav className="scroll-thin flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {navGroups.map((g) => (
          <div key={g.label}>
            <p className="eyebrow px-3 pb-1.5">{g.label}</p>
            <div className="space-y-px">
              {g.items.map(({ to, label, icon: Icon, end, badge }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    cx(
                      'relative flex items-center gap-3 rounded-md px-3 py-[7px] text-sm transition-colors',
                      isActive ? 'bg-brand-50 font-semibold text-brand-700' : 'font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900',
                    )
                  }
                >
                  {({ isActive }) => (
                    <>
                      {isActive && <span className="absolute inset-y-1.5 left-0 w-[3px] rounded-r bg-brand-600" />}
                      <Icon className={cx('size-[17px]', isActive ? 'text-brand-600' : 'text-slate-400')} strokeWidth={isActive ? 2.2 : 1.8} />
                      <span className="flex-1">{label}</span>
                      {badge === 'dues' && overdueCount > 0 && (
                        <span className="min-w-5 rounded bg-brand-600 px-1 py-px text-center text-[11px] font-semibold text-white tabular">{overdueCount}</span>
                      )}
                      {badge === 'enquiries' && followUpsDue > 0 && (
                        <span className="min-w-5 rounded bg-saffron-500 px-1 py-px text-center text-[11px] font-semibold text-white tabular">{followUpsDue}</span>
                      )}
                      {badge === 'notifications' && unread > 0 && (
                        <span className="min-w-5 rounded bg-globe-600 px-1 py-px text-center text-[11px] font-semibold text-white tabular">{unread}</span>
                      )}
                    </>
                  )}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="flex items-center gap-3 border-t border-slate-200 px-4 py-3">
        <Avatar name={user?.name || 'Admin'} size="sm" />
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-sm font-medium text-slate-900">{user?.name}</p>
          <p className="text-xs text-slate-500">Director</p>
        </div>
        <button onClick={logout} title="Sign out" aria-label="Sign out" className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
          <LogOut className="size-4" />
        </button>
      </div>
    </div>
  );
}

function GlobalSearch() {
  const { students, courseById } = useData();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const ref = useRef(null);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        ref.current?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const results = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return [];
    return students
      .filter((s) => s.name.toLowerCase().includes(t) || s.phone.includes(t) || s.id.toLowerCase().includes(t) || s.fatherName.toLowerCase().includes(t))
      .slice(0, 6);
  }, [q, students]);

  const go = (id) => {
    setQ('');
    setOpen(false);
    ref.current?.blur();
    navigate(`/students/${id}`);
  };

  return (
    <div className="relative w-full max-w-md">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
      <input
        ref={ref}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => e.key === 'Enter' && results[0] && go(results[0].id)}
        placeholder="Search students…"
        className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm placeholder:text-slate-400 focus:border-brand-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-600/15 sm:pr-14"
      />
      <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-400 sm:block">Ctrl K</kbd>
      {open && q && (
        <div className="anim-pop absolute left-0 right-0 top-11 z-40 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-[0_8px_24px_rgba(9,30,66,0.18)]">
          {results.length === 0 ? (
            <p className="px-4 py-3 text-sm text-slate-500">No students match “{q}”</p>
          ) : (
            results.map((s) => (
              <button key={s.id} onMouseDown={() => go(s.id)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-slate-50">
                <Avatar name={s.name} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900">{s.name}</p>
                  <p className="truncate text-xs text-slate-500">
                    {s.id} · {courseById[s.courseId]?.name} · {s.phone}
                  </p>
                </div>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

/** Bell with unread count. Desktop: drop-down panel. Phone: opens the Notifications page. */
function NotificationBell() {
  const { items, unread, markRead } = useNotifications();
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const close = (e) => !ref.current?.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);
  const go = (n) => {
    if (!n.read) markRead([n.id]);
    setOpen(false);
    navigate(n.url);
  };
  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => (window.innerWidth < 1024 ? navigate('/notifications') : setOpen((o) => !o))}
        aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
        className="relative grid size-9 place-items-center rounded-md text-slate-600 hover:bg-slate-100"
      >
        <Bell className="size-5" />
        {unread > 0 && <span className="absolute right-0.5 top-0.5 min-w-4 rounded-full bg-brand-600 px-1 text-center text-[10px] font-bold leading-4 text-white tabular">{unread > 99 ? '99+' : unread}</span>}
      </button>
      {open && (
        <div className="anim-pop absolute right-0 top-11 z-40 w-96 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-[0_8px_24px_rgba(9,30,66,0.18)]">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5">
            <p className="text-sm font-semibold text-slate-900">Notifications</p>
            {unread > 0 && (
              <button onClick={() => markRead('all')} className="inline-flex items-center gap-1 text-xs font-medium text-globe-600 hover:underline">
                <CheckCheck className="size-3.5" /> Mark all read
              </button>
            )}
          </div>
          <div className="scroll-thin max-h-[420px] overflow-y-auto">
            <NotificationList items={items.slice(0, 20)} onOpen={go} compact />
          </div>
          <button onClick={() => { setOpen(false); navigate('/notifications'); }} className="block w-full border-t border-slate-200 py-2.5 text-center text-xs font-medium text-globe-600 hover:bg-slate-50">
            See all
          </button>
        </div>
      )}
    </div>
  );
}

/** Phone bottom tab bar — like a native app */
function BottomTabs({ onMore }) {
  const { overdueCount, followUpsDue } = useBadges();
  const tabs = [
    { to: '/', label: 'Home', icon: LayoutDashboard, end: true },
    { to: '/enquiries', label: 'Enquiry', icon: ClipboardList, count: followUpsDue },
    { to: '/students', label: 'Students', icon: Users },
    { to: '/dues', label: 'Dues', icon: BellRing, count: overdueCount },
  ];
  return (
    <nav className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur lg:hidden" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <div className="grid grid-cols-5">
        {tabs.map(({ to, label, icon: Icon, end, count }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => cx('relative flex flex-col items-center gap-0.5 pb-1.5 pt-2 text-[11px] font-medium', isActive ? 'text-brand-700' : 'text-slate-500')}>
            {({ isActive }) => (
              <>
                {isActive && <span className="absolute inset-x-5 top-0 h-0.5 rounded-b bg-brand-600" />}
                <span className="relative">
                  <Icon className="size-[22px]" strokeWidth={isActive ? 2.2 : 1.8} />
                  {count > 0 && <span className="absolute -right-2.5 -top-1.5 min-w-4 rounded-full bg-brand-600 px-1 text-center text-[10px] font-bold leading-4 text-white">{count > 99 ? '99+' : count}</span>}
                </span>
                {label}
              </>
            )}
          </NavLink>
        ))}
        <button onClick={onMore} className="flex flex-col items-center gap-0.5 pb-1.5 pt-2 text-[11px] font-medium text-slate-500">
          <MoreHorizontal className="size-[22px]" strokeWidth={1.8} />
          More
        </button>
      </div>
    </nav>
  );
}

export default function Layout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const location = useLocation();

  useEffect(() => setMobileOpen(false), [location.pathname]);

  return (
    <div className="flex min-h-full">
      {/* Desktop sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
        <Sidebar />
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="anim-fade absolute inset-0 bg-slate-900/50" onClick={() => setMobileOpen(false)} />
          <div className="anim-drawer absolute inset-y-0 left-0 w-72 shadow-[8px_0_24px_rgba(9,30,66,0.2)]">
            <Sidebar onNavigate={() => setMobileOpen(false)} />
            <button onClick={() => setMobileOpen(false)} className="absolute right-2 top-2 rounded-md p-1.5 text-slate-400 hover:bg-slate-100" aria-label="Close menu">
              <X className="size-5" />
            </button>
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="no-print sticky top-0 z-20 border-b border-slate-200 bg-white" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
          <div className="flex h-14 items-center gap-2 px-3 sm:gap-3 sm:px-6">
            <button onClick={() => setMobileOpen(true)} className="hidden rounded-md p-2 text-slate-600 hover:bg-slate-100 md:block lg:hidden" aria-label="Open menu">
              <Menu className="size-5" />
            </button>
            <Logo variant="mark" className="size-8 lg:hidden" />
            <GlobalSearch />
            <div className="ml-auto flex items-center gap-1.5 sm:gap-2">
              <NotificationBell />
              <Button icon={Plus} onClick={() => setPayOpen(true)} className="max-sm:hidden">
                Receive fee
              </Button>
              <Button icon={IndianRupee} size="sm" onClick={() => setPayOpen(true)} className="h-9 sm:hidden" aria-label="Receive fee">
                Fee
              </Button>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 pb-28 pt-6 sm:px-6 lg:py-8">
          <Outlet />
        </main>
      </div>

      <BottomTabs onMore={() => setMobileOpen(true)} />
      <PaymentModal open={payOpen} onClose={() => setPayOpen(false)} />
    </div>
  );
}
