import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { RoleNotice } from "@/components/role-notice";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate, money } from "@/lib/calendar";

type Period = { id: string; name: string; starts_on: string; ends_on: string; opening_balance: number | string; currency: string };
type Item = {
  id: string;
  number: string;
  contractor: string;
  article: string;
  amount: number | string;
  pay_date: string;
  request_history: { action: string; actor_name: string | null; created_at: string }[];
};

const day = (iso: string) =>
  new Date(iso).toLocaleDateString("ru-RU", { timeZone: "Asia/Almaty", day: "2-digit", month: "2-digit" });

// Платёжный календарь по согласованным заявкам: платежи по датам, остаток после каждого, кассовые разрывы.
export default async function CalendarPage(props: PageProps<"/calendar">) {
  const user = await requireUser();
  if (!["specialist", "director", "fd", "admin"].includes(user.role)) {
    return <RoleNotice title="Календарь по заявкам" text="Календарь собирает согласованные заявки. Он доступен специалисту, директору и финансовому директору." />;
  }

  const { period: periodParam } = await props.searchParams;
  const supabase = await createClient();
  const { data: periodsData } = await supabase
    .from("periods")
    .select("id, name, starts_on, ends_on, opening_balance, currency")
    .order("starts_on", { ascending: true });
  const periods = (periodsData ?? []) as Period[];

  const today = new Date().toISOString().slice(0, 10);
  const period =
    periods.find((p) => p.id === periodParam) ?? periods.find((p) => p.ends_on >= today) ?? periods[periods.length - 1];

  if (!period) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Календарей пока нет</CardTitle>
          <CardDescription>Специалист казначейства создаёт календарь на период.</CardDescription>
        </CardHeader>
        <CardContent><Button asChild><Link href="/periods">Создать календарь на период</Link></Button></CardContent>
      </Card>
    );
  }

  const { data, error } = await supabase
    .from("payment_requests")
    .select("id, number, contractor, article, amount, pay_date, request_history(action, actor_name, created_at)")
    .eq("period_id", period.id)
    .in("status", ["approved", "final"])
    .order("pay_date", { ascending: true })
    .order("number", { ascending: true });
  const items = (data ?? []) as unknown as Item[];

  const rows = items.reduce<(Item & { balance: number; approved?: Item["request_history"][number] })[]>((acc, it) => {
    const before = acc.length > 0 ? acc[acc.length - 1].balance : Number(period.opening_balance);
    const balance = Math.round((before - Number(it.amount)) * 100) / 100;
    acc.push({ ...it, balance, approved: it.request_history.find((h) => h.action === "approved") });
    return acc;
  }, []);
  const balance = rows.length > 0 ? rows[rows.length - 1].balance : Number(period.opening_balance);
  const hasGap = rows.some((r) => r.balance < 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Платёжный календарь</h1>
          <p className="text-muted-foreground">
            {period.name} · {formatDate(period.starts_on)} – {formatDate(period.ends_on)} · {period.currency}. В календарь попадают согласованные заявки.
          </p>
        </div>
        {user.role === "specialist" && (
          <Button asChild variant="outline"><Link href="/periods">Создать календарь на период</Link></Button>
        )}
      </div>

      {periods.length > 1 && (
        <form method="get" className="flex flex-wrap items-center gap-2 text-sm">
          <label htmlFor="period" className="text-muted-foreground">Период:</label>
          <select id="period" name="period" defaultValue={period.id} className="h-9 rounded-md border bg-card px-3">
            {periods.map((p) => (
              <option key={p.id} value={p.id}>{p.name} ({formatDate(p.starts_on)} – {formatDate(p.ends_on)})</option>
            ))}
          </select>
          <Button type="submit" size="sm" variant="outline">Показать</Button>
        </form>
      )}

      {error ? (
        <Card>
          <CardHeader>
            <CardTitle>Не удалось загрузить календарь</CardTitle>
            <CardDescription>Проверьте соединение. Данные на сервере целы.</CardDescription>
          </CardHeader>
          <CardContent><Button asChild><Link href={`/calendar?period=${period.id}`}>Повторить</Link></Button></CardContent>
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>В календаре пока нет платежей</CardTitle>
            <CardDescription>
              Платежи появятся здесь после того, как директор департамента согласует заявки. Остаток на начало периода: {money(period.opening_balance, period.currency)}.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <Card>
          <CardContent className="space-y-4 overflow-x-auto pt-6">
            <div className="flex flex-wrap gap-x-8 gap-y-1 text-sm">
              <span>Остаток на начало: <b>{money(period.opening_balance, period.currency)}</b></span>
              <span>Платежей: <b>{rows.length}</b></span>
              <span>Остаток на конец: <b className={balance < 0 ? "text-destructive" : undefined}>{money(balance, period.currency)}</b></span>
            </div>
            {hasGap && <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">В календаре есть кассовый разрыв: остаток уходит ниже нуля.</p>}
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="text-right">Дата</TableHead>
                  <TableHead>Платёж</TableHead>
                  <TableHead>Согласовал</TableHead>
                  <TableHead className="text-right">Сумма</TableHead>
                  <TableHead className="text-right">Остаток</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id} className={r.balance < 0 ? "bg-destructive/10" : undefined}>
                    <TableCell className="whitespace-nowrap text-right">{formatDate(r.pay_date)}</TableCell>
                    <TableCell>
                      <Link href={`/requests/${r.id}`} className="font-medium hover:text-primary">{r.contractor}</Link>
                      <div className="text-xs text-muted-foreground">{r.number} · {r.article}</div>
                    </TableCell>
                    <TableCell>
                      {r.approved ? (
                        <>
                          {r.approved.actor_name ?? "—"}
                          <div className="text-xs text-muted-foreground">согласовано {day(r.approved.created_at)}</div>
                        </>
                      ) : "—"}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right">−{money(r.amount, period.currency)}</TableCell>
                    <TableCell className="whitespace-nowrap text-right">
                      <b>{money(r.balance, period.currency)}</b>
                      {r.balance < 0 && <div className="text-xs text-destructive">кассовый разрыв</div>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
