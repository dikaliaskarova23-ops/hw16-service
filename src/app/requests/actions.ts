"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { parseAmount, validateRequest, type FieldErrors, type RequestInput } from "@/lib/requests";

export type RequestFormState = { errors?: FieldErrors; formError?: string };
export type TransitionAction = "accept" | "reject" | "approve" | "withdraw";
export type TransitionResult = { ok: true } | { ok: false; message: string };

const text = (fd: FormData, key: string) => String(fd.get(key) ?? "");

function readInput(fd: FormData): RequestInput {
  return {
    period_id: text(fd, "period_id"),
    contractor: text(fd, "contractor"),
    contract: text(fd, "contract"),
    article: text(fd, "article"),
    amount: text(fd, "amount"),
    pay_date: text(fd, "pay_date"),
    basis: text(fd, "basis"),
    comment: text(fd, "comment"),
  };
}

// Подача заявки. Главная проверка здесь, на сервере, а в базе её дублируют ограничения и права (шаг 2).
// Статус «Подана» появляется только после того, как база подтвердила запись.
export async function createRequest(formData: FormData): Promise<RequestFormState> {
  const user = await requireUser();
  if (user.role !== "holder") {
    return { formError: "Подавать заявки может только держатель договора." };
  }

  const v = readInput(formData);
  const supabase = await createClient();

  let period: { starts_on: string; ends_on: string } | null = null;
  if (v.period_id) {
    const { data } = await supabase.from("periods").select("starts_on, ends_on").eq("id", v.period_id).maybeSingle();
    period = data;
  }

  const errors = validateRequest(v, period);
  if (Object.keys(errors).length > 0) return { errors };

  const { data, error } = await supabase
    .from("payment_requests")
    .insert({
      period_id: v.period_id,
      contractor: v.contractor.trim(),
      contract: v.contract.trim(),
      article: v.article,
      amount: parseAmount(v.amount),
      pay_date: v.pay_date,
      basis: v.basis.trim(),
      comment: v.comment.trim() || null,
    })
    .select("number")
    .single();

  if (error || !data) {
    const message = error?.message ?? "нет ответа от базы";
    if (message.includes("Дата вне периода")) return { errors: { pay_date: message } };
    return { formError: `Заявка не отправлена: ${message}. Данные сохранены в форме, повторите отправку.` };
  }

  revalidatePath("/requests");
  redirect(`/requests?created=${encodeURIComponent(data.number)}`);
}

const STATUS_NAMES: Record<string, string> = {
  submitted: "Подана",
  accepted: "Принята казначейством",
  approved: "Согласована",
  final: "Утверждена",
  rejected: "Отклонена",
  withdrawn: "Отозвана",
};

// Переход статуса: принять, отклонить, согласовать, отозвать. Права и порядок проверяет база (функция request_transition),
// страница только показывает результат. Если решение уже принял кто-то другой, ничего не меняется.
export async function transitionRequest(id: string, action: TransitionAction, reason?: string): Promise<TransitionResult> {
  await requireUser();
  if (!["accept", "reject", "approve", "withdraw"].includes(action)) return { ok: false, message: "Неизвестное действие" };
  if (action === "reject" && !(reason ?? "").trim()) return { ok: false, message: "Укажите причину, автор заявки её увидит" };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("request_transition", {
    p_id: id,
    p_action: action,
    p_reason: reason ?? null,
  });
  if (error) return { ok: false, message: error.message };

  const res = data as { ok: boolean; reason?: string; status?: string; by?: string | null; at?: string | null };
  if (res.ok) {
    for (const p of ["/requests", `/requests/${id}`, "/review", "/approvals", "/calendar"]) revalidatePath(p);
    return { ok: true };
  }
  if (res.reason === "conflict") {
    const when = res.at
      ? new Date(res.at).toLocaleString("ru-RU", { timeZone: "Asia/Almaty", dateStyle: "short", timeStyle: "short" })
      : "";
    return {
      ok: false,
      message: `Заявка уже обработана. Статус: «${STATUS_NAMES[res.status ?? ""] ?? res.status}»${res.by ? `, решение принял ${res.by}` : ""}${when ? `, ${when}` : ""}. Ваше действие не применено.`,
    };
  }
  if (res.reason === "forbidden") return { ok: false, message: "Недостаточно прав для этого действия." };
  return { ok: false, message: "Заявка не найдена." };
}
