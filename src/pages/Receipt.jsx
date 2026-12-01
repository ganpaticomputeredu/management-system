import { useParams } from 'react-router-dom';
import { Printer } from 'lucide-react';
import { useData } from '../store/DataContext';
import { amountInWords, fmtDate, money } from '../lib/format';
import { feeSummary } from '../lib/fees';
import { Button } from '../components/ui';

export default function Receipt() {
  const { id } = useParams();
  const { payments, studentById, courseById, institute } = useData();
  const p = payments.find((x) => x.id === id);
  const s = p && studentById[p.studentId];

  if (!p || !s) return <p className="p-10 text-center text-slate-500">Receipt not found.</p>;

  // Balance as of this receipt (payments up to and including this one)
  const upto = payments.filter((x) => x.studentId === s.id && (x.date < p.date || (x.date === p.date && x.id <= p.id)));
  const sm = feeSummary(s, upto, p.date);
  const course = courseById[s.courseId];

  const Row = ({ l, v }) => (
    <div className="flex gap-2 py-1">
      <span className="w-32 shrink-0 text-slate-500">{l}</span>
      <span className="font-medium text-slate-900">{v}</span>
    </div>
  );

  return (
    <div className="min-h-full bg-slate-100 px-4 py-8 print:bg-white print:p-0">
      <div className="no-print mx-auto mb-4 flex max-w-3xl justify-end gap-2">
        <Button variant="secondary" onClick={() => window.close()}>
          Close
        </Button>
        <Button icon={Printer} onClick={() => window.print()}>
          Print receipt
        </Button>
      </div>

      <div className="mx-auto max-w-3xl overflow-hidden rounded-xl bg-white ring-1 ring-slate-200 print:rounded-none print:ring-0">
        <div className="h-1.5 bg-gradient-to-r from-brand-600 via-brand-600 to-saffron-500 print:[-webkit-print-color-adjust:exact]" />
        <div className="flex flex-col gap-5 border-b border-slate-200 px-8 py-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <img src="/logo.png" alt={institute.name} className="h-auto w-56 print:w-52" />
            <p className="mt-3 max-w-md text-xs leading-relaxed text-slate-500">{institute.address}</p>
            <p className="text-xs text-slate-500">
              Ph: {institute.phone} · {institute.email}
              {institute.code && ` · Centre code ${institute.code}`}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs font-semibold uppercase tracking-widest text-brand-700">Fee Receipt</p>
            <p className="mt-1 text-sm font-semibold text-slate-900">{p.receiptNo}</p>
            <p className="text-xs text-slate-500">{fmtDate(p.date)}</p>
          </div>
        </div>

        <div className="grid gap-x-8 px-8 py-5 text-sm sm:grid-cols-2">
          <div>
            <Row l="Student name" v={s.name} />
            <Row l="Father's name" v={s.fatherName || '—'} />
            <Row l="Student ID" v={s.id} />
          </div>
          <div>
            <Row l="Course" v={course?.name} />
            <Row l="Batch" v={s.batch} />
            <Row l="Mobile" v={s.phone} />
          </div>
        </div>

        <div className="px-8">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-y border-slate-200 bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="px-3 py-2 font-semibold">Description</th>
                <th className="px-3 py-2 font-semibold">Mode</th>
                <th className="px-3 py-2 text-right font-semibold">Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-b border-slate-200">
                <td className="px-3 py-3">
                  Course fee — {course?.name}
                  {p.note && <span className="block text-xs text-slate-500">{p.note}</span>}
                </td>
                <td className="px-3 py-3">{p.mode}</td>
                <td className="px-3 py-3 text-right font-semibold tabular">{money(p.amount)}</td>
              </tr>
            </tbody>
          </table>
          <p className="mt-3 text-sm">
            <span className="text-slate-500">Amount in words: </span>
            <span className="font-medium italic">{amountInWords(p.amount)}</span>
          </p>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-px border-y border-slate-200 bg-slate-200 text-center text-sm">
          {[
            ['Total fee', sm.netFee],
            ['Paid till date', sm.paid],
            ['Balance', sm.balance],
          ].map(([l, v]) => (
            <div key={l} className="bg-white px-3 py-3">
              <p className="text-xs text-slate-500">{l}</p>
              <p className="font-semibold tabular">{money(v)}</p>
            </div>
          ))}
        </div>

        <div className="flex items-end justify-between px-8 pb-6 pt-10 text-xs text-slate-500">
          <p>
            Fee once paid is non-refundable.
            <br />
            This is a computer generated receipt.
          </p>
          <div className="text-center">
            <div className="mb-1 h-8 w-40 border-b border-slate-300" />
            Authorised signatory
          </div>
        </div>
      </div>
    </div>
  );
}
