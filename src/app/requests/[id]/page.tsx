import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { RequestActions } from "@/components/request-actions";
import { RequestStatusBadge } from "@/components/request-status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, money } from "@/lib/calendar";

type Request = {
  id: string;
  number: string;
  author_id: string;
  contractor: string;
  contract: string;
  article: string;
  amount: number | string;
  pay_date: string;
  basis: string;
  comment: string | null;
  status: string;
  reject_reason: string | null;
  is_late: boolean;
  department: string | null;
  periods: { name: string; currency: string } | { name: string; currency: string }[] | null;
  request_history: { action: string; actor_name: string | null; note: string | null; created_at: string }[];
};

const ACTION_LABELS: Record<string, string> = {
  submitted: "Подана",
  accepted: "Принята казначейством",
  approved: "Согласована",
  rejected: "Отклонена",
  withdrawn: "Отозвана автором",
};

const when = (iso: string) =>
  new Date(iso).toLocaleString("ru-RU", { timeZone: "Asia/Almaty", dateStyle: "short", timeStyle: "short" });

export default async function RequestPage(props: PageProps<"/requests/[id]">) {
  const user = await requireUser();
  const { id } = await props.params;

  // Чужую или несуществующую заявку база не отдаёт: покажем «не найдена» без подсказок, есть ли она вообще.
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuid.test(id)) notFound();

  const supabase = await createClient();
  const { data } = await supabase
    .from("payment_requests")
    .select(
      "id, number, author_id, contractor, contract, article, amount, pay_date, basis, comment, status, reject_reason, is_late, department, periods(name, currency), request_history(action, actor_name, note, created_at)"
    )
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();

  const r = data as unknown as Request;
  const period = Array.isArray(r.periods) ? r.periods[0] : r.periods;
  const history = [...r.request_history].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const back =
    user.role === "specialist" ? "/review" : user.role === "director" ? "/approvals" : user.role === "fd" ? "/calendar" : "/requests";

  return (
    <div className="space-y-4">
      <Link href={back} className="text-sm text-muted-foreground hover:text-primary">← Назад</Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{r.contractor}</h1>
          <p className="text-muted-foreground">{r.number} · {r.contract}</p>
        </div>
        <div className="space-x-2">
          <RequestStatusBadge status={r.status} />
          {r.is_late && <span className="text-xs text-amber-700">просрочена</span>}
        </div>
      </div>

      {r.status === "rejected" && r.reject_reason && (
        <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
          <b>Причина отклонения:</b> {r.reject_reason}
        </p>
      )}

      <Card>
        <CardContent className="space-y-6 pt-6">
          <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[180px_1fr]">
            <dt className="text-muted-foreground">Календарь</dt><dd>{period?.name ?? "—"}</dd>
            <dt className="text-muted-foreground">Статья</dt><dd>{r.article}</dd>
            <dt className="text-muted-foreground">Сумма</dt><dd className="font-semibold">{money(r.amount, period?.currency ?? "KZT")}</dd>
            <dt className="text-muted-foreground">Дата платежа</dt><dd>{formatDate(r.pay_date)}</dd>
            <dt className="text-muted-foreground">Департамент</dt><dd>{r.department ?? "—"}</dd>
            <dt className="text-muted-foreground">Обоснование</dt><dd className="whitespace-pre-wrap">{r.basis}</dd>
            {r.comment && (<><dt className="text-muted-foreground">Комментарий</dt><dd className="whitespace-pre-wrap">{r.comment}</dd></>)}
          </dl>

          <RequestActions id={r.id} role={user.role} status={r.status} isAuthor={r.author_id === user.id} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>История</CardTitle></CardHeader>
        <CardContent>
          <ul className="space-y-3 border-l-2 pl-4 text-sm">
            {history.map((h, i) => (
              <li key={i}>
                <div>
                  {ACTION_LABELS[h.action] ?? h.action}
                  {h.note ? <span className="text-muted-foreground">: {h.note}</span> : null}
                </div>
                <div className="text-xs text-muted-foreground">{when(h.created_at)} · {h.actor_name ?? "—"}</div>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
