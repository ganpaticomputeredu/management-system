import { createPortal } from 'react-dom';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { X, CheckCircle2, AlertCircle, Search, SlidersHorizontal } from 'lucide-react';
import { initials } from '../lib/format';

export const cx = (...c) => c.filter(Boolean).join(' ');

/* ---------- Buttons ---------- */
const btnVariants = {
  primary: 'bg-brand-600 text-white hover:bg-brand-700 active:bg-brand-800',
  secondary: 'bg-white text-slate-800 border border-slate-300 hover:bg-slate-50 active:bg-slate-100',
  ghost: 'text-slate-600 hover:bg-slate-100',
  danger: 'bg-white text-brand-700 border border-brand-200 hover:bg-brand-50',
  success: 'bg-emerald-700 text-white hover:bg-emerald-800',
};
const btnSizes = { sm: 'h-7 px-2.5 text-xs gap-1.5', md: 'h-8 px-3 text-sm gap-1.5', lg: 'h-10 px-4 text-sm gap-2' };

export function Button({ variant = 'primary', size = 'md', icon: Icon, className, children, ...props }) {
  return (
    <button
      className={cx(
        'inline-flex items-center justify-center rounded-lg font-medium transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-500 whitespace-nowrap',
        btnVariants[variant],
        btnSizes[size],
        className,
      )}
      {...props}
    >
      {Icon && <Icon className={cx('shrink-0', size === 'sm' ? 'size-3.5' : 'size-4')} />}
      {children}
    </button>
  );
}

/* ---------- Surfaces ---------- */
export function Card({ className, children, ...props }) {
  return (
    <div className={cx('rounded-xl border border-slate-200 bg-white', className)} {...props}>
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action, className }) {
  return (
    <div className={cx('flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-3.5', className)}>
      <div className="min-w-0">
        <h3 className="text-[15px] font-semibold text-slate-900">{title}</h3>
        {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
      </div>
      {action && <div className="shrink-0 whitespace-nowrap">{action}</div>}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions, back }) {
  return (
    <div className="mb-5 flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back}
        <h1 className="text-xl font-semibold text-slate-900 sm:text-[22px]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/* ---------- Badges ---------- */
/* Status "lozenges": small, uppercase, flat — the style used by enterprise work-tracking tools */
const tones = {
  gray: 'bg-slate-100 text-slate-600',
  green: 'bg-[#dcfff1] text-[#216e4e]',
  red: 'bg-brand-50 text-brand-700',
  amber: 'bg-[#fff7d6] text-[#a54800]',
  blue: 'bg-globe-50 text-globe-700',
  brand: 'bg-saffron-50 text-saffron-700',
  violet: 'bg-[#f3f0ff] text-[#5e4db2]',
};

export function Badge({ tone = 'gray', dot, children, className }) {
  return (
    <span className={cx('inline-flex items-center rounded-md px-1 py-px text-[11px] font-bold uppercase leading-4 tracking-[0.02em] whitespace-nowrap', tones[tone], className)}>
      {dot && <span className="size-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

const statusTone = {
  New: 'blue',
  'Follow-up': 'amber',
  Converted: 'green',
  'Not interested': 'gray',
  Paid: 'green',
  Partial: 'amber',
  'Partial · Overdue': 'red',
  Pending: 'gray',
  Overdue: 'red',
  'Due soon': 'amber',
  Upcoming: 'blue',
  Active: 'green',
  Completed: 'blue',
  Dropped: 'gray',
  Cash: 'gray',
  UPI: 'violet',
  'Bank Transfer': 'blue',
  Cheque: 'amber',
};

export const StatusBadge = ({ status }) => <Badge tone={statusTone[status] || 'gray'}>{status}</Badge>;

/* ---------- Avatar (initials) ---------- */
export function Avatar({ name, size = 'md' }) {
  const sz = { sm: 'size-8 text-xs', md: 'size-9 text-[13px]', lg: 'size-14 text-lg' }[size];
  return <div className={cx('grid shrink-0 place-items-center rounded-full bg-slate-100 font-semibold text-slate-600 ring-1 ring-slate-200', sz)}>{initials(name)}</div>;
}

/* ---------- Form controls ---------- */
const control =
  'block rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-brand-600 focus:ring-2 focus:ring-brand-600/15 focus:outline-none disabled:bg-slate-50 disabled:text-slate-500';

export function Field({ label, hint, error, children, className }) {
  return (
    <label className={cx('block', className)}>
      {label && <span className="mb-1.5 block text-xs font-medium text-slate-700">{label}</span>}
      {children}
      {error ? <span className="mt-1 block text-xs text-brand-700">{error}</span> : hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

// Full width by default, unless the caller sets its own width (e.g. "w-40", "sm:w-44")
const width = (className = '') => (/(^|\s)([a-z0-9-]+:)*w-/.test(className) ? '' : 'w-full');
export const Input = ({ className, ...p }) => <input className={cx(control, width(className), 'h-9', className)} {...p} />;
export const Textarea = ({ className, ...p }) => <textarea className={cx(control, width(className), 'py-2', className)} rows={3} {...p} />;
export const Select = ({ className, children, ...p }) => (
  <select className={cx(control, width(className), 'h-9 pr-8', className)} {...p}>
    {children}
  </select>
);

/* ---------- Modal ---------- */
export function Modal({ open, onClose, title, subtitle, children, footer, width = 'max-w-lg' }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open) return null;
  // Rendered at the end of <body> so no page animation or sticky bar can sit on top of it
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4">
      <div className="anim-fade absolute inset-0 bg-slate-900/50" onClick={onClose} />
      <div className={cx('max-sm:anim-sheet sm:anim-pop relative flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-white shadow-[0_8px_32px_rgba(9,30,66,0.25)] sm:rounded-xl', width)}>
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">{title}</h2>
            {subtitle && <p className="mt-0.5 text-sm text-slate-500">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="-mr-2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600" aria-label="Close">
            <X className="size-5" />
          </button>
        </div>
        <div className="scroll-thin overflow-y-auto px-6 py-5">{children}</div>
        {footer && (
          <div className="flex justify-end gap-2 rounded-b-2xl border-t border-slate-100 bg-slate-50/60 px-6 py-3.5" style={{ paddingBottom: "max(0.875rem, env(safe-area-inset-bottom))" }}>
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

/* ---------- Misc ---------- */

/** Animated number: counts up from the previous value (or 0) whenever `value` changes. */
export function CountUp({ value, format = (n) => n, duration = 700 }) {
  const [shown, setShown] = useState(value);
  const from = useRef(0);
  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const start = from.current;
    if (reduce || start === value) {
      setShown(value);
      from.current = value;
      return;
    }
    let raf;
    const t0 = performance.now();
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / duration);
      const eased = 1 - Math.pow(1 - k, 4);
      setShown(Math.round(start + (value - start) * eased));
      if (k < 1) raf = requestAnimationFrame(tick);
      else from.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      from.current = value;
    };
  }, [value, duration]);
  return <>{format(shown)}</>;
}

export function ProgressBar({ value, tone = 'brand' }) {
  // "brand" here means in-progress → logo orange; red is reserved for overdue
  const color = { brand: 'bg-saffron-500', green: 'bg-emerald-600', red: 'bg-brand-600', amber: 'bg-amber-500' }[tone];
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/70">
      <div className={cx('anim-grow-x h-full rounded-full transition-[width] duration-500', color)} style={{ width: `${value}%` }} />
    </div>
  );
}

export function EmptyState({ icon: Icon, title, text, action }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {Icon && <Icon className="mb-3 size-6 text-slate-300" strokeWidth={1.5} />}
      <p className="text-sm font-medium text-slate-900">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-slate-500">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/* Button group with a "selected" state (blue tint), as in enterprise work-management tools */
export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="scroll-thin inline-flex overflow-x-auto rounded-lg border border-slate-200 bg-white p-0.5">
      {tabs.map((t) => (
        <button
          key={t.value}
          onClick={() => onChange(t.value)}
          className={cx(
            'flex items-center gap-1.5 rounded-md px-2.5 py-1 text-sm font-medium whitespace-nowrap transition-colors duration-150',
            value === t.value ? 'bg-globe-50 text-globe-700' : 'text-slate-600 hover:bg-slate-100',
          )}
        >
          {t.label}
          {t.count != null && <span className={cx('text-xs tabular', value === t.value ? 'text-globe-600' : 'text-slate-400')}>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

/* ---------- Mobile filter bar ----------
   Phones: search + "Filters" button that opens a bottom sheet of tap-able chips.
   Active (non-default) filters show as removable chips under the search box.
   groups: [{ key, label, value, defaultValue, options: [{ value, label }], onChange }] */
export function MobileFilterBar({ search, onSearch, placeholder = 'Search…', groups = [], className }) {
  const [open, setOpen] = useState(false);
  const active = groups.filter((g) => g.value !== g.defaultValue);
  const labelOf = (g, v) => g.options.find((o) => o.value === v)?.label ?? v;

  return (
    <div className={cx('md:hidden', className)}>
      <div className="flex gap-2">
        {onSearch && (
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <Input className="h-10 pl-9" placeholder={placeholder} value={search} onChange={(e) => onSearch(e.target.value)} />
          </div>
        )}
        {groups.length > 0 && (
          <button
            onClick={() => setOpen(true)}
            className={cx(
              'relative inline-flex h-10 shrink-0 items-center gap-2 rounded-lg border px-3 text-sm font-medium shadow-sm',
              active.length ? 'border-globe-600 bg-globe-50 text-globe-700' : 'border-slate-300 bg-white text-slate-700',
              !onSearch && 'w-full justify-center',
            )}
          >
            <SlidersHorizontal className="size-4" />
            Filters
            {active.length > 0 && <span className="grid size-5 place-items-center rounded-full bg-globe-600 text-[11px] font-semibold text-white">{active.length}</span>}
          </button>
        )}
      </div>

      {active.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {active.map((g) => (
            <button
              key={g.key}
              onClick={() => g.onChange(g.defaultValue)}
              className="inline-flex items-center gap-1 rounded-full bg-slate-900 py-1 pl-3 pr-2 text-xs font-medium text-white"
            >
              {labelOf(g, g.value)}
              <X className="size-3.5 opacity-70" />
            </button>
          ))}
        </div>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Filters"
        footer={
          <>
            <Button variant="secondary" onClick={() => groups.forEach((g) => g.onChange(g.defaultValue))}>
              Reset
            </Button>
            <Button onClick={() => setOpen(false)} className="flex-1 sm:flex-none">
              Show results
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          {groups.map((g) => (
            <div key={g.key}>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">{g.label}</p>
              <div className="flex flex-wrap gap-2">
                {g.options.map((o) => (
                  <button
                    key={o.value}
                    onClick={() => g.onChange(o.value)}
                    className={cx(
                      'rounded-full border px-3.5 py-1.5 text-sm font-medium transition',
                      g.value === o.value ? 'border-globe-600 bg-globe-50 text-globe-700' : 'border-slate-300 bg-white text-slate-700 active:bg-slate-50',
                    )}
                  >
                    {o.label}
                    {o.count != null && <span className="ml-1.5 opacity-70">{o.count}</span>}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </Modal>
    </div>
  );
}

/* ---------- Mobile list row (card) ---------- */
export function MobileList({ children, className }) {
  return <ul className={cx('divide-y divide-slate-100 md:hidden', className)}>{children}</ul>;
}

/* ---------- Table helpers ---------- */
export const Th = ({ className, children, ...p }) => (
  <th className={cx('px-4 py-2 text-left text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500 whitespace-nowrap', className)} {...p}>
    {children}
  </th>
);
export const Td = ({ className, children, ...p }) => (
  <td className={cx('px-4 py-3 text-sm whitespace-nowrap', className)} {...p}>
    {children}
  </td>
);

/* ---------- Toasts ---------- */
const ToastCtx = createContext(() => {});
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const push = useCallback((message, type = 'success') => {
    const id = Math.random();
    setToasts((t) => [...t, { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="no-print pointer-events-none fixed bottom-4 right-4 z-[60] flex flex-col gap-2">
        {toasts.map((t) => (
          <div key={t.id} className="anim-toast pointer-events-auto flex items-center gap-2.5 rounded-lg bg-slate-800 px-4 py-3 text-sm text-white shadow-[0_8px_24px_rgba(9,30,66,0.3)]">
            {t.type === 'error' ? <AlertCircle className="size-4 text-red-400" /> : <CheckCircle2 className="size-4 text-emerald-400" />}
            {t.message}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);
