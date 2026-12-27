// Срок подачи заявки: 25 число месяца перед началом периода, включительно, по времени Астаны.
// То же правило считает база (триггер payment_request_before_write); здесь только подсказка на странице.
export function deadlineFor(periodMonth: string): string | null {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(periodMonth);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  return `${prevYear}-${String(prevMonth).padStart(2, "0")}-25`;
}

export function todayInAlmaty(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Almaty" }).format(now);
}

export function isLate(periodMonth: string, now: Date): boolean | null {
  const deadline = deadlineFor(periodMonth);
  return deadline ? todayInAlmaty(now) > deadline : null;
}
