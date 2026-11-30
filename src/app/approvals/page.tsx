import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { REQUEST_ROW_FIELDS, RequestsTable, type RequestRow } from "@/components/requests-table";
import { RoleNotice } from "@/components/role-notice";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const FILTERS = [
  { key: "waiting", label: "Ждут моего решения", status: "accepted" },
  { key: "approved", label: "Согласованы", status: "approved" },
] as const;

export default async function ApprovalsPage(props: PageProps<"/approvals">) {
  const user = await requireUser();
  if (user.role !== "director" && user.role !== "admin") {
    return <RoleNotice title="Раздел для директора департамента" text="Здесь директор согласует заявки своего департамента. Роль назначает админ на странице «Админка»." />;
  }

  const { filter } = await props.searchParams;
  const current = FILTERS.find((f) => f.key === filter) ?? FILTERS[0];

  // Директор видит только заявки своего департамента: это решает база (права на чтение), а не страница.
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("payment_requests")
    .select(REQUEST_ROW_FIELDS)
    .eq("status", current.status)
    .order("created_at", { ascending: false });
  const rows = (data ?? []) as unknown as RequestRow[];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">На согласование</h1>
        <p className="text-muted-foreground">
          Заявки вашего департамента{user.department ? ` («${user.department}»)` : ""}, принятые казначейством.
        </p>
      </div>

      <div className="flex gap-2">
        {FILTERS.map((f) => (
          <Button key={f.key} asChild size="sm" variant={current.key === f.key ? "default" : "outline"}>
            <Link href={`/approvals?filter=${f.key}`}>{f.label}</Link>
          </Button>
        ))}
      </div>

      {error ? (
        <Card>
          <CardHeader>
            <CardTitle>Не удалось загрузить заявки</CardTitle>
            <CardDescription>Проверьте соединение. Ничего не потеряно.</CardDescription>
          </CardHeader>
          <CardContent><Button asChild><Link href={`/approvals?filter=${current.key}`}>Повторить</Link></Button></CardContent>
        </Card>
      ) : rows.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>{current.key === "waiting" ? "Заявок, ждущих вашего решения, нет" : "Согласованных заявок нет"}</CardTitle>
            <CardDescription>
              {current.key === "waiting"
                ? "Новые заявки появятся здесь после того, как казначейство их примет."
                : "Заявки, которые вы согласуете, будут здесь."}
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <Card><CardContent className="overflow-x-auto pt-6"><RequestsTable rows={rows} /></CardContent></Card>
      )}
    </div>
  );
}
