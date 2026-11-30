"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { transitionRequest, type TransitionAction } from "@/app/requests/actions";

type Props = { id: string; role: string; status: string; isAuthor: boolean };

// Кнопки действий над заявкой. Какие кнопки показывать, зависит от роли и статуса, но решает всё равно база:
// если действие недоступно или заявку уже обработали, человек увидит сообщение и ничего не изменится.
export function RequestActions({ id, role, status, isAuthor }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [ask, setAsk] = useState<"withdraw" | "reject" | null>(null);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");

  const canWithdraw = isAuthor && ["submitted", "accepted", "approved"].includes(status);
  const canAccept = role === "specialist" && status === "submitted";
  const canApprove = role === "director" && status === "accepted";
  const canReject = canAccept || canApprove;

  if (!canWithdraw && !canAccept && !canApprove) {
    return <p className="text-sm text-muted-foreground">Действий над этой заявкой нет.</p>;
  }

  function run(action: TransitionAction) {
    if (pending) return;
    setMessage("");
    startTransition(async () => {
      let res;
      try {
        res = await transitionRequest(id, action, action === "reject" ? reason : undefined);
      } catch {
        setMessage("Не удалось выполнить действие: нет связи. Ничего не изменилось, повторите.");
        return;
      }
      if (res.ok) {
        setAsk(null);
        setReason("");
        router.refresh();
      } else {
        setMessage(res.message);
        router.refresh(); // при конфликте покажем актуальный статус
      }
    });
  }

  return (
    <div className="space-y-3">
      {message && <p role="alert" className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">{message}</p>}

      {ask === null && (
        <div className="flex flex-wrap gap-2">
          {canAccept && <Button disabled={pending} onClick={() => run("accept")}>Принять</Button>}
          {canApprove && <Button disabled={pending} onClick={() => run("approve")}>Согласовать</Button>}
          {canReject && <Button variant="outline" disabled={pending} onClick={() => setAsk("reject")}>Отклонить</Button>}
          {canWithdraw && <Button variant="outline" disabled={pending} onClick={() => setAsk("withdraw")}>Отозвать заявку</Button>}
        </div>
      )}

      {ask === "reject" && (
        <div className="space-y-2 rounded-md bg-muted p-3">
          <Label htmlFor="reason">Причина отклонения (видна автору заявки)</Label>
          <Textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={1000} />
          <div className="flex gap-2">
            <Button variant="destructive" disabled={pending} onClick={() => run("reject")}>Отклонить заявку</Button>
            <Button variant="ghost" disabled={pending} onClick={() => { setAsk(null); setMessage(""); }}>Отмена</Button>
          </div>
        </div>
      )}

      {ask === "withdraw" && (
        <div className="space-y-2 rounded-md bg-muted p-3 text-sm">
          <p>Отозвать заявку? Она пропадёт из платёжного календаря. Вернуть её нельзя: придётся подать новую.</p>
          <div className="flex gap-2">
            <Button variant="destructive" disabled={pending} onClick={() => run("withdraw")}>Да, отозвать</Button>
            <Button variant="ghost" disabled={pending} onClick={() => { setAsk(null); setMessage(""); }}>Не отзывать</Button>
          </div>
        </div>
      )}
    </div>
  );
}
