import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { saveUserAccess } from "@/app/actions";
import { ROLES, ROLE_LABELS, isRole } from "@/lib/roles";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate, money } from "@/lib/calendar";

// Страница админа. requireAdmin() проверяет роль на сервере:
// обычный пользователь, открывший /admin по прямой ссылке, будет перенаправлен.
export default async function AdminPage(props: PageProps<"/admin">) {
  const me = await requireAdmin();
  const { error, saved } = await props.searchParams;
  const supabase = await createClient();

  const [{ data: profiles }, { data: periods }] = await Promise.all([
    supabase.from("profiles").select("id, email, full_name, role, department, created_at").order("created_at"),
    supabase
      .from("periods")
      .select("id, user_id, name, starts_on, ends_on, opening_balance, currency, operations(count)")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);
  const emailById = new Map((profiles ?? []).map((p) => [p.id, p.email]));

  return (
    <div className="space-y-8">
      {typeof error === "string" && (
        <p className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{error}</p>
      )}
      {typeof saved === "string" && (
        <p className="rounded-md bg-primary/10 p-3 text-sm text-primary">Сохранено: {saved}</p>
      )}
      <div>
        <h1 className="text-2xl font-bold">Админка</h1>
        <p className="text-muted-foreground">Пользователи сервиса и их платёжные календари.</p>
      </div>

      <Card>
        <CardHeader><CardTitle>Пользователи ({profiles?.length ?? 0})</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Почта</TableHead>
                <TableHead>Роль</TableHead>
                <TableHead>Департамент</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {(profiles ?? []).map((p) => {
                const role = isRole(String(p.role)) ? (p.role as keyof typeof ROLE_LABELS) : "user";
                const formId = `access-${p.id}`;
                return (
                  <TableRow key={p.id}>
                    <TableCell>
                      {p.email}
                      {p.full_name ? <div className="text-xs text-muted-foreground">{p.full_name}</div> : null}
                    </TableCell>
                    {p.id === me.id ? (
                      <>
                        <TableCell>
                          <Badge variant="default">{ROLE_LABELS[role]}</Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{p.department ?? "—"}</TableCell>
                        <TableCell className="text-right text-xs text-muted-foreground">это вы</TableCell>
                      </>
                    ) : (
                      <>
                        <TableCell>
                          <NativeSelect form={formId} name="role" defaultValue={role} aria-label={`Роль ${p.email}`}>
                            {ROLES.map((r) => (
                              <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                            ))}
                          </NativeSelect>
                        </TableCell>
                        <TableCell>
                          <Input
                            form={formId}
                            name="department"
                            defaultValue={p.department ?? ""}
                            maxLength={80}
                            placeholder="например, Закупки"
                            aria-label={`Департамент ${p.email}`}
                          />
                        </TableCell>
                        <TableCell className="text-right">
                          <form id={formId} action={saveUserAccess.bind(null, p.id)}>
                            <Button size="sm" variant="outline" type="submit">Сохранить</Button>
                          </form>
                        </TableCell>
                      </>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Календари всех пользователей</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Кто</TableHead>
                <TableHead>Календарь</TableHead>
                <TableHead>Период</TableHead>
                <TableHead className="text-right">Остаток на начало</TableHead>
                <TableHead className="text-right">Операций</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(periods ?? []).map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="text-xs">{emailById.get(p.user_id) ?? "—"}</TableCell>
                  <TableCell><Link href={`/periods/${p.id}`} className="hover:text-primary">{p.name}</Link></TableCell>
                  <TableCell className="whitespace-nowrap">{formatDate(p.starts_on)} — {formatDate(p.ends_on)}</TableCell>
                  <TableCell className="text-right whitespace-nowrap">{money(p.opening_balance, p.currency)}</TableCell>
                  <TableCell className="text-right">{(p.operations as unknown as { count: number }[])?.[0]?.count ?? 0}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
