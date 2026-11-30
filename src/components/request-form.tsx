"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";
import { createRequest } from "@/app/requests/actions";
import { ARTICLES, type FieldErrors } from "@/lib/requests";
import { formatDate } from "@/lib/calendar";

type PeriodOption = { id: string; name: string; starts_on: string; ends_on: string };

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return <p id={`${id}-error`} className="text-sm text-destructive">{message}</p>;
}

// Форма подачи заявки. Поля не очищаются при ошибке: форма не перерисовывается, пока не будет успеха.
export function RequestForm({ periods }: { periods: PeriodOption[] }) {
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [periodId, setPeriodId] = useState(periods[0]?.id ?? "");
  const period = periods.find((p) => p.id === periodId);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return; // двойное нажатие не создаёт вторую заявку
    const fd = new FormData(e.currentTarget);
    setErrors({});
    setFormError("");
    startTransition(async () => {
      try {
        const result = await createRequest(fd);
        if (result?.errors) setErrors(result.errors);
        if (result?.formError) setFormError(result.formError);
      } catch (err) {
        if (err && typeof err === "object" && "digest" in err && String(err.digest).startsWith("NEXT_REDIRECT")) throw err;
        setFormError(
          "Заявка не отправлена. Данные сохранены в форме, повторите отправку. Статус «Подана» ставится только после подтверждения записи."
        );
      }
    });
  }

  const invalid = (k: keyof FieldErrors) => (errors[k] ? true : undefined);

  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2" noValidate>
      {formError && (
        <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive sm:col-span-2">
          <b>Заявка не отправлена.</b> {formError}
        </p>
      )}

      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor="period_id">Календарь (период)</Label>
        <NativeSelect
          id="period_id"
          name="period_id"
          value={periodId}
          onChange={(e) => setPeriodId(e.target.value)}
          aria-invalid={invalid("period_id")}
        >
          {periods.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({formatDate(p.starts_on)} – {formatDate(p.ends_on)})
            </option>
          ))}
        </NativeSelect>
        <FieldError id="period_id" message={errors.period_id} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="contractor">Контрагент</Label>
        <Input id="contractor" name="contractor" maxLength={120} aria-invalid={invalid("contractor")} />
        <FieldError id="contractor" message={errors.contractor} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="contract">Договор</Label>
        <Input id="contract" name="contract" maxLength={120} placeholder="№45/К от 02.03.2026" aria-invalid={invalid("contract")} />
        <FieldError id="contract" message={errors.contract} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="article">Статья</Label>
        <NativeSelect id="article" name="article" defaultValue="" aria-invalid={invalid("article")}>
          <option value="" disabled>Выберите статью</option>
          {ARTICLES.map((a) => (
            <option key={a} value={a}>{a}</option>
          ))}
        </NativeSelect>
        <FieldError id="article" message={errors.article} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="amount">Сумма, ₸</Label>
        <Input id="amount" name="amount" inputMode="decimal" placeholder="1250000,50" aria-invalid={invalid("amount")} />
        <FieldError id="amount" message={errors.amount} />
      </div>
      <div className="space-y-2">
        <Label htmlFor="pay_date">Дата платежа</Label>
        <Input
          id="pay_date"
          name="pay_date"
          type="date"
          min={period?.starts_on}
          max={period?.ends_on}
          aria-invalid={invalid("pay_date")}
        />
        <FieldError id="pay_date" message={errors.pay_date} />
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor="basis">Обоснование платежа</Label>
        <Textarea id="basis" name="basis" maxLength={2000} rows={3} aria-invalid={invalid("basis")} />
        <FieldError id="basis" message={errors.basis} />
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor="comment">Комментарий (необязательно)</Label>
        <Input id="comment" name="comment" maxLength={2000} aria-invalid={invalid("comment")} />
        <FieldError id="comment" message={errors.comment} />
      </div>

      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <Button type="submit" disabled={pending}>{pending ? "Отправляем…" : "Подать заявку"}</Button>
        <Button asChild variant="ghost">
          <Link href="/requests">Отмена</Link>
        </Button>
      </div>
    </form>
  );
}
