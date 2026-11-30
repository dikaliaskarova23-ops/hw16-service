// Заявки на платёж: статусы, статьи и проверка введённых данных.
// Файл без серверного кода: проверку используют и сервер (главная проверка), и страница.
import { formatDate } from "@/lib/calendar";

export const REQUEST_STATUSES = ["submitted", "accepted", "approved", "final", "rejected", "withdrawn"] as const;
export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const REQUEST_STATUS_LABELS: Record<RequestStatus, string> = {
  submitted: "Подана",
  accepted: "Принята казначейством",
  approved: "Согласована",
  final: "Утверждена",
  rejected: "Отклонена",
  withdrawn: "Отозвана",
};

export const ARTICLES = [
  "Подрядные работы",
  "Транспорт и логистика",
  "IT и связь",
  "Сырьё и материалы",
  "Аренда",
  "Прочее",
] as const;

export type RequestInput = {
  period_id: string;
  contractor: string;
  contract: string;
  article: string;
  amount: string;
  pay_date: string;
  basis: string;
  comment: string;
};
export type FieldErrors = Partial<Record<keyof RequestInput, string>>;

export function parseAmount(raw: string): number | null {
  const s = raw.replace(/\s/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const n = Number(s);
  return n > 0 ? n : null;
}

const isIsoDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

export function validateRequest(
  v: RequestInput,
  period: { starts_on: string; ends_on: string } | null
): FieldErrors {
  const e: FieldErrors = {};
  if (!v.period_id || !period) e.period_id = "Выберите календарь";
  if (!v.contractor.trim()) e.contractor = "Укажите контрагента";
  else if (v.contractor.trim().length > 120) e.contractor = "Не длиннее 120 символов";
  if (!v.contract.trim()) e.contract = "Укажите договор";
  else if (v.contract.trim().length > 120) e.contract = "Не длиннее 120 символов";
  if (!(ARTICLES as readonly string[]).includes(v.article)) e.article = "Выберите статью";

  if (!v.amount.trim()) e.amount = "Укажите сумму";
  else if (parseAmount(v.amount) === null) e.amount = "Сумма должна быть больше нуля, не более двух знаков после запятой";

  if (!v.pay_date) e.pay_date = "Укажите дату платежа";
  else if (!isIsoDate(v.pay_date)) e.pay_date = "Неверная дата";
  else if (period && (v.pay_date < period.starts_on || v.pay_date > period.ends_on)) {
    e.pay_date = `Дата вне периода календаря: ${formatDate(period.starts_on)} – ${formatDate(period.ends_on)}`;
  }

  if (!v.basis.trim()) e.basis = "Опишите основание платежа";
  else if (v.basis.trim().length > 2000) e.basis = "Не длиннее 2000 символов";
  if (v.comment.length > 2000) e.comment = "Не длиннее 2000 символов";
  return e;
}
