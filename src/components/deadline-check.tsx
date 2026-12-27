"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatDate } from "@/lib/calendar";
import { deadlineFor, isLate } from "@/lib/deadline";

// Подсказка без входа: успевает ли заявка на выбранный месяц.
export function DeadlineCheck() {
  const [month, setMonth] = useState("");
  const deadline = deadlineFor(month);
  const late = deadline ? isLate(month, new Date()) : null;

  return (
    <div className="mx-auto mt-12 max-w-md rounded-xl border bg-card p-5">
      <h2 className="font-semibold">Успеваю подать заявку?</h2>
      <p className="mt-1 text-sm text-muted-foreground">Выберите месяц, в котором нужно оплатить.</p>
      <div className="mt-3 space-y-2">
        <Label htmlFor="pay_month">Месяц платежа</Label>
        <Input id="pay_month" type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
      </div>
      <p role="status" className={`mt-3 text-sm ${late ? "text-destructive" : "text-primary"}`}>
        {deadline &&
          (late
            ? `Срок подачи прошёл ${formatDate(deadline)}: заявка получит пометку «просрочена».`
            : `Успеваете: подайте до ${formatDate(deadline)} включительно.`)}
      </p>
    </div>
  );
}
