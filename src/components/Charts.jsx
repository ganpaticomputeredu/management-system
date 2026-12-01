import { compactMoney, money } from '../lib/format';
import { cx } from './ui';

/** Simple column chart. data: [{ label, value, highlight? }] */
export function ColumnChart({ data, height = 200 }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const nice = Math.ceil(max / 5000) * 5000 || 5000;
  const ticks = [nice, nice * 0.5, 0];
  return (
    <div className="flex gap-3">
      <div className="flex flex-col justify-between pb-6 text-right text-[11px] tabular text-slate-400" style={{ height }}>
        {ticks.map((t) => (
          <span key={t}>{compactMoney(t)}</span>
        ))}
      </div>
      <div className="relative min-w-0 flex-1">
        <div className="absolute inset-x-0 top-0 flex flex-col justify-between" style={{ height: height - 24 }}>
          {ticks.map((t) => (
            <div key={t} className="border-t border-dashed border-slate-200" />
          ))}
        </div>
        <div className={cx('relative flex items-end sm:gap-4', data.length > 8 ? 'gap-1' : 'gap-2')} style={{ height: height - 24 }}>
          {data.map((d, i) => (
            <div key={d.label} className="group relative flex h-full flex-1 flex-col justify-end">
              <div className="pointer-events-none absolute -top-8 left-1/2 z-10 -translate-x-1/2 translate-y-1 whitespace-nowrap rounded-md bg-slate-800 px-2 py-1 text-xs font-medium text-white opacity-0 transition duration-150 group-hover:translate-y-0 group-hover:opacity-100">
                {money(d.value)}
              </div>
              <div
                className={cx('anim-grow-y mx-auto w-full max-w-12 rounded-t-[3px] transition-colors duration-150', d.highlight ? 'bg-saffron-500' : 'bg-saffron-200 group-hover:bg-saffron-300')}
                style={{ height: `${(d.value / nice) * 100}%`, minHeight: d.value ? 3 : 0, animationDelay: `${i * 45}ms` }}
              />
            </div>
          ))}
        </div>
        <div className={cx('flex pt-2 sm:gap-4', data.length > 8 ? 'gap-1' : 'gap-2')}>
          {data.map((d, i) => (
            <span
              key={d.label}
              className={cx(
                'min-w-0 flex-1 overflow-hidden text-center text-[11px]',
                d.highlight ? 'font-semibold text-slate-700' : 'text-slate-500',
                data.length > 8 && i % 2 === 1 && !d.highlight && 'invisible sm:visible',
              )}
            >
              {d.label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Horizontal bars with labels. data: [{ label, value, sub? }] */
export function BarList({ data, format = (v) => v, color = 'bg-saffron-500' }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="space-y-3">
      {data.map((d) => (
        <div key={d.label}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate text-slate-700">{d.label}</span>
            <span className="font-medium tabular text-slate-900">
              {format(d.value)}
              {d.sub && <span className="ml-1.5 text-xs font-normal text-slate-500">{d.sub}</span>}
            </span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-100">
            <div className={cx('h-full rounded-full', color)} style={{ width: `${(d.value / max) * 100}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Donut for proportions. data: [{ label, value, color }] (color = hex) */
export function Donut({ data, size = 132, center }) {
  const total = data.reduce((s, d) => s + d.value, 0) || 1;
  const r = 52;
  const c = 2 * Math.PI * r;
  let offset = 0;
  return (
    <div className="flex items-center gap-5">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg viewBox="0 0 132 132" className="-rotate-90">
          <circle cx="66" cy="66" r={r} fill="none" stroke="#f1f5f9" strokeWidth="16" />
          {data.map((d) => {
            const len = (d.value / total) * c;
            const el = <circle key={d.label} cx="66" cy="66" r={r} fill="none" stroke={d.color} strokeWidth="16" strokeDasharray={`${Math.max(0, len - 2)} ${c}`} strokeDashoffset={-offset} />;
            offset += len;
            return el;
          })}
        </svg>
        {center && <div className="absolute inset-0 grid place-items-center text-center">{center}</div>}
      </div>
      <ul className="min-w-0 flex-1 space-y-2">
        {data.map((d) => (
          <li key={d.label} className="flex items-center gap-2 text-sm">
            <span className="size-2.5 shrink-0 rounded-sm" style={{ background: d.color }} />
            <span className="flex-1 truncate text-slate-600">{d.label}</span>
            <span className="font-medium tabular text-slate-900">{Math.round((d.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
