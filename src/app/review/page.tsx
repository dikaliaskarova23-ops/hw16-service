import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { REQUEST_ROW_FIELDS, RequestsTable, type RequestRow } from "@/components/requests-table";
import { RoleNotice } from "@/components/role-notice";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const FILTERS = [
  { key: "check", label: "На проверку" },
  { key: "all", label: "Все" },
] as const;

export default async function ReviewPage(props: PageProps<"/review">) {
  const user = await requireUser();
  if (user.role !== "specialist" && user.role !== "admin") {
    return <RoleNotice title="Раздел для специалиста казначейства" text="Здесь специалист проверяет поданные заявки. Роль назначает админ на странице «Админка»." />;
  }

  const { filter } = await props.searchParams;
  const current = filter === "all" ? "all" : "check";

  const supabase = await createClient();
  let query = supabase.from("payment_requests").select(REQUEST_ROW_FIELDS).order("created_at", { ascending: false });
  if (current === "check") query = query.eq("status", "submitted");
  const { data, error } = await query;
  const rows = (data ?? []) as unknown as RequestRow[];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Заявки</h1>
          <p className="text-muted-foreground">Проверьте суммы, даты и обоснование. Принятые заявки уходят директору департамента на согласование.</p>
        </div>
        <Button asChild variant="outline"><Link href="/periods">Создать календарь на период</Link></Button>
      </div>

      <div className="flex gap-2">
        {FILTERS.map((f) => (
          <Button key={f.key} asChild size="sm" variant={current === f.key ? "default" : "outline"}>
            <Link href={`/review?filter=${f.key}`}>{f.label}</Link>
          </Button>
        ))}
      </div>

      {error ? (
        <Card>
          <CardHeader>
            <CardTitle>Не удалось загрузить заявки</CardTitle>
            <CardDescription>Проверьте соединение. Ничего не потеряно.</CardDescription>
          </CardHeader>
          <CardContent><Button asChild><Link href={`/review?filter=${current}`}>Повторить</Link></Button></CardContent>
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>{current === "check" ? "Заявок на проверку нет" : "Заявок пока нет"}</CardTitle>
            <CardDescription>Когда держатели договоров подадут заявки, они появятся здесь.</CardDescription>
          </CardHeader>
          {current === "check" && (
            <CardContent><Button asChild variant="outline"><Link href="/review?filter=all">Показать все заявки</Link></Button></CardContent>
          )}
        </Card>
      ) : (
        <Card><CardContent className="overflow-x-auto pt-6"><RequestsTable rows={rows} showDepartment /></CardContent></Card>
      )}
    </div>
  );
}
