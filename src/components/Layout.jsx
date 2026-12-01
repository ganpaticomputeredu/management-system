import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { LayoutDashboard, Users, IndianRupee, BellRing, BookOpen, Settings, LogOut, Menu, X, Search, Plus, BarChart3 } from 'lucide-react';
import { useData } from '../store/DataContext';
import { useAuth } from '../store/AuthContext';
import { Avatar, Button, cx } from './ui';
import PaymentModal from './PaymentModal';

const nav = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/students', label: 'Students', icon: Users },
  { to: '/fees', label: 'Fee Collection', icon: IndianRupee },
  { to: '/dues', label: 'Dues & Reminders', icon: BellRing, badge: 'dues' },
  { to: '/courses', label: 'Courses', icon: BookOpen },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
];

export function Logo({ dark }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="grid size-9 place-items-center rounded-lg bg-gradient-to-br from-brand-500 to-brand-700 text-base font-bold text-white shadow-sm">G</div>
      <div className="leading-tight">
        <div className={cx('text-sm font-semibold', dark ? 'text-white' : 'text-slate-900')}>Ganpati Computer</div>
        <div className={cx('text-[11px]', dark ? 'text-slate-400' : 'text-slate-500')}>Education Center · Beawar</div>
      </div>
    </div>
  );
}

function Sidebar({ onNavigate }) {
  const { summaries, students } = useData();
  const { logout } = useAuth();
  const overdueCount = students.filter((s) => s.status === 'Active' && summaries[s.id]?.feeStatus === 'Overdue').length;

  return (
    <div className="flex h-full flex-col bg-ink-900">
      <div className="px-5 py-5">
        <Logo dark />
      </div>
      <nav className="flex-1 space-y-0.5 px-3 py-2">
        <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Menu</p>
        {nav.map(({ to, label, icon: Icon, end, badge }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              cx(
                'group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition',
                isActive ? 'bg-white/10 text-white' : 'text-slate-400 hover:bg-white/5 hover:text-slate-200',
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon className={cx('size-[18px]', isActive ? 'text-brand-400' : 'text-slate-500 group-hover:text-slate-300')} />
                <span className="flex-1">{label}</span>
                {badge === 'dues' && overdueCount > 0 && (
                  <span className="rounded-full bg-red-500/90 px-1.5 py-0.5 text-[10px] font-semibold text-white tabular">{overdueCount}</span>
                )}
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="space-y-0.5 border-t border-white/5 px-3 py-3">
        <NavLink
          to="/settings"
          onClick={onNavigate}
          className={({ isActive }) =>
            cx('flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium', isActive ? 'bg-white/10 text-white' : 'text-slate-400 hover:bg-white/5 hover:text-slate-200')
          }
        >
          <Settings className="size-[18px] text-slate-500" /> Settings
        </NavLink>
        <button onClick={logout} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-400 hover:bg-white/5 hover:text-slate-200">
          <LogOut className="size-[18px] text-slate-500" /> Sign out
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
        className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-14 text-sm placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-3 focus:ring-brand-500/15"
      />
      <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] font-medium text-slate-400 sm:block">Ctrl K</kbd>
      {open && q && (
        <div className="animate-in absolute left-0 right-0 top-11 z-40 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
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

export default function Layout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const location = useLocation();
  const { user } = useAuth();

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
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setMobileOpen(false)} />
          <div className="animate-in absolute inset-y-0 left-0 w-72">
            <Sidebar onNavigate={() => setMobileOpen(false)} />
            <button onClick={() => setMobileOpen(false)} className="absolute right-3 top-5 rounded-lg p-1.5 text-slate-400 hover:bg-white/10" aria-label="Close menu">
              <X className="size-5" />
            </button>
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="no-print sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/85 px-4 backdrop-blur sm:px-6">
          <button onClick={() => setMobileOpen(true)} className="-ml-1 rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden" aria-label="Open menu">
            <Menu className="size-5" />
          </button>
          <GlobalSearch />
          <div className="ml-auto flex items-center gap-3">
            <Button icon={Plus} onClick={() => setPayOpen(true)} className="max-sm:hidden">
              Collect Fee
            </Button>
            <Button icon={Plus} size="sm" onClick={() => setPayOpen(true)} className="sm:hidden" aria-label="Collect fee" />
            <div className="hidden items-center gap-2.5 border-l border-slate-200 pl-3 md:flex">
              <Avatar name={user?.name || 'Admin'} size="sm" />
              <div className="leading-tight">
                <p className="text-sm font-medium text-slate-900">{user?.name}</p>
                <p className="text-xs text-slate-500">Administrator</p>
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:py-8">
          <Outlet />
        </main>
      </div>

      <PaymentModal open={payOpen} onClose={() => setPayOpen(false)} />
    </div>
  );
}
