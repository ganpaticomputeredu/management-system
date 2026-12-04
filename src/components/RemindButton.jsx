import { useState } from 'react';
import { MessageCircle, CheckCheck } from 'lucide-react';
import { useData } from '../store/DataContext';
import { fmtShortDate } from '../lib/format';
import { reminderMessage, whatsappLink } from '../lib/fees';
import { Button, cx, useToast } from './ui';

/**
 * WhatsApp fee reminder that is sent ONCE per installment.
 * After sending, it shows "Reminded 3 Dec" and asks before sending again.
 * variant: "button" (labelled) | "icon" (compact, for lists)
 */
export default function RemindButton({ student, summary, variant = 'button', className }) {
  const { institute, reminders, logReminder } = useData();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const inst = summary.installments.find((i) => i.remaining > 0 && i.overdue) || summary.nextDue;
  const instNo = inst?.no || 0;
  const sent = reminders.find((r) => r.studentId === student.id && r.installmentNo === instNo);

  if (summary.balance <= 0) return null;

  const send = async () => {
    if (busy) return;
    if (sent && !confirm(`A reminder for installment ${instNo} was already sent on ${fmtShortDate(sent.lastAt.slice(0, 10))}.\n\nSend it again?`)) return;
    // open WhatsApp first (must happen in the click for phones to allow it), then record it
    window.open(whatsappLink(student.phone, reminderMessage(student, summary, institute)), '_blank', 'noopener');
    setBusy(true);
    try {
      await logReminder(student.id, instNo);
    } catch (e) {
      toast(e.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const label = sent ? `Reminded ${fmtShortDate(sent.lastAt.slice(0, 10))}` : 'Remind';
  if (variant === 'icon') {
    return (
      <button
        onClick={send}
        title={sent ? `${label} — tap to send again` : 'Send WhatsApp reminder'}
        aria-label={label}
        className={cx(
          'grid size-9 place-items-center rounded-lg border md:size-8 md:border-0',
          sent ? 'border-slate-200 text-slate-400 hover:bg-slate-50' : 'border-emerald-200 text-emerald-600 hover:bg-emerald-50',
          className,
        )}
      >
        {sent ? <CheckCheck className="size-4" /> : <MessageCircle className="size-4" />}
      </button>
    );
  }
  return (
    <Button variant="secondary" icon={sent ? CheckCheck : MessageCircle} onClick={send} disabled={busy} className={cx(sent && 'text-slate-500', className)}>
      {label}
    </Button>
  );
}
