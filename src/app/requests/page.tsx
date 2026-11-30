import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { REQUEST_ROW_FIELDS, RequestsTable, type RequestRow } from "@/components/requests-table";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default async function RequestsPage(props: PageProps<"/requests">) {
  const user = await requireUser();
  const { created } = await props.searchParams;

  if (user.role !== "holder") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Раздел для держателей договоров</CardTitle>
          <CardDescription>
            Здесь держатель договора подаёт заявки на платёж и следит за ними. Ваша роль: другая. Роль назначает админ на странице «Админка».
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("payment_requests")
    .select(REQUEST_ROW_FIELDS)
    .eq("author_id", user.id)
    .order("created_at", { ascending: false });
  const rows = (data ?? []) as unknown as RequestRow[];

  return (
    <div className="space-y-6">
      {typeof created === "string" && (
        <p className="rounded-md bg-primary/10 p-3 text-sm text-primary">
          Заявка {created} подана. Статус: «Подана». Дальше её проверит казначейство.
        </p>
      )}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Мои заявки</h1>
          <p className="text-muted-foreground">Заявки на платёж в платёжный календарь. Срок подачи: до 25 числа месяца перед началом периода.</p>
        </div>
        <Button asChild>
          <Link href="/requests/new">+ Подать новую заявку</Link>
        </Button>
      </div>

      <div className="rounded-lg border bg-primary/5 p-4 text-sm">
        <div className="font-semibold">Как подать заявку на платёж</div>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>Нажмите «+ Подать новую заявку».</li>
          <li>Заполните контрагента, договор, статью, сумму, дату и обоснование.</li>
          <li>Нажмите «Подать заявку». Статус станет «Подана», дальше её проверит казначейство.</li>
        </ol>
      </div>

      {error ? (
        <Card>
          <CardHeader>
            <CardTitle>Не удалось загрузить заявки</CardTitle>
            <CardDescription>Проверьте соединение. Ничего не потеряно, данные на сервере целы.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild><Link href="/requests">Повторить</Link></Button>
          </CardContent>
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>Заявок пока нет</CardTitle>
            <CardDescription>Подайте первую заявку на платёж. Успейте до 25 числа: после срока заявка получит пометку «просрочена».</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild><Link href="/requests/new">Подать заявку</Link></Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="overflow-x-auto pt-6">
            <RequestsTable rows={rows} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
