/**
 * Fee engine — shared by the app (screens) and the server (daily notifications).
 * A student has a fee plan (installments with due dates). Payments can be any amount
 * at any time — they are applied to installments oldest-first, so part payments
 * ("fees in breaks") are handled automatically.
 */

/** Today's date in India (YYYY-MM-DD), independent of the device/server time zone. */
export const indiaToday = () => new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);

export const daysBetween = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);

export function feeSummary(student, payments, today = indiaToday()) {
  const myPayments = payments.filter((p) => p.studentId === student.id).sort((a, b) => a.date.localeCompare(b.date));

  const netFee = (student.totalFee || 0) - (student.discount || 0);
  const paid = myPayments.reduce((s, p) => s + p.amount, 0);
  const balance = Math.max(0, netFee - paid);

  let pool = paid;
  const installments = [...student.installments]
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .map((inst) => {
      const applied = Math.min(pool, inst.amount);
      pool -= applied;
      const remaining = inst.amount - applied;
      let status;
      if (remaining <= 0) status = 'Paid';
      else if (inst.dueDate < today) status = applied > 0 ? 'Partial · Overdue' : 'Overdue';
      else if (applied > 0) status = 'Partial';
      else if (daysBetween(today, inst.dueDate) <= 7) status = 'Due soon';
      else status = 'Upcoming';
      return { ...inst, paid: applied, remaining, status, overdue: remaining > 0 && inst.dueDate < today };
    });

  const overdueAmount = installments.filter((i) => i.overdue).reduce((s, i) => s + i.remaining, 0);
  const nextDue = installments.find((i) => i.remaining > 0) || null;
  const oldestOverdue = installments.find((i) => i.overdue);

  let feeStatus;
  if (balance <= 0) feeStatus = 'Paid';
  else if (overdueAmount > 0) feeStatus = 'Overdue';
  else if (paid > 0) feeStatus = 'Partial';
  else feeStatus = 'Pending';

  return {
    netFee,
    paid,
    balance,
    overdueAmount,
    overdueDays: oldestOverdue ? daysBetween(oldestOverdue.dueDate, today) : 0,
    installments,
    nextDue,
    feeStatus,
    payments: myPayments,
    lastPayment: myPayments[myPayments.length - 1] || null,
    progress: netFee ? Math.min(100, Math.round((paid / netFee) * 100)) : 100,
  };
}

/** Split a net fee into n monthly installments, rounded to ₹100 with the remainder on the last one. */
export function buildInstallments(netFee, count, firstDueISO, addMonths) {
  const n = Math.max(1, count);
  const base = Math.floor(netFee / n / 100) * 100;
  return Array.from({ length: n }, (_, k) => ({
    no: k + 1,
    dueDate: addMonths(firstDueISO, k),
    amount: k === n - 1 ? netFee - base * (n - 1) : base,
  }));
}

export function reminderMessage(student, summary, institute) {
  const amt = summary.overdueAmount || summary.nextDue?.remaining || summary.balance;
  return (
    `Namaste ${student.name},\n` +
    `This is a gentle reminder from ${institute.name} that a fee of ₹${amt.toLocaleString('en-IN')} ` +
    `is pending (total balance ₹${summary.balance.toLocaleString('en-IN')}). ` +
    `Kindly deposit at the earliest. Thank you!\n– ${institute.shortName}, ${institute.phone}`
  );
}

export function enquiryMessage(enquiry, courseName, institute) {
  return (
    `Namaste ${enquiry.name},\n` +
    `Thank you for visiting ${institute.name}` +
    (courseName ? ` and enquiring about ${courseName}` : '') +
    `. Admissions are open — we'd be happy to answer any questions or help you join.\n` +
    `– ${institute.shortName}, ${institute.phone}`
  );
}

export const whatsappLink = (phone, text) => `https://wa.me/91${phone}?text=${encodeURIComponent(text)}`;
