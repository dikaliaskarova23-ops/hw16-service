import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { RequestForm } from "@/components/request-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default async function NewRequestPage() {
  const user = await requireUser();

  if (user.role !== "holder") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Подать заявку нельзя</CardTitle>
          <CardDescription>Заявки на платёж подаёт держатель договора. Вашу роль админ может изменить на странице «Админка».</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const supabase = await createClient();
  const today = new Date().toISOString().slice(0, 10);
  const { data: periods, error } = await supabase
    .from("periods")
    .select("id, name, starts_on, ends_on")
    .gte("ends_on", today)
    .order("starts_on", { ascending: true });

  return (
    <div className="space-y-4">
      <Link href="/requests" className="text-sm text-muted-foreground hover:text-primary">← Назад к заявкам</Link>
      <Card>
        <CardHeader>
          <CardTitle>Новая заявка на платёж</CardTitle>
          <CardDescription>
            Все поля, кроме комментария, обязательны. Срок подачи: до 25 числа месяца перед началом периода, заявка после срока получит пометку «просрочена».
          </CardDescription>
        </CardHeader>
        <CardContent>
          {error ? (
            <p className="text-sm text-destructive">Не удалось загрузить календари: {error.message}. Обновите страницу.</p>
          ) : !periods || periods.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Открытых календарей пока нет. Попросите специалиста казначейства создать календарь на период.
            </p>
          ) : (
            <RequestForm periods={periods} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
