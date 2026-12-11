"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ConfirmDeleteButton({
  action,
  label = "Удалить",
}: {
  action: () => Promise<{ error?: string }>;
  label?: string;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState("");

  function remove() {
    setError("");
    startTransition(async () => {
      try {
        const result = await action();
        if (result?.error) setError(result.error);
      } catch (err) {
        if (err && typeof err === "object" && "digest" in err && String(err.digest).startsWith("NEXT_REDIRECT")) throw err;
        setError("Нет связи с сервером, повторите.");
      }
    });
  }

  return (
    <>
    <Button
      variant="ghost"
      size="icon"
      aria-label={label}
      title={label}
      disabled={pending}
      onClick={() => {
        if (confirm("Точно удалить?")) remove();
      }}
    >
      <Trash2 className="text-destructive" />
    </Button>
    {error && <span role="alert" className="text-sm text-destructive">Не удалено. {error}</span>}
    </>
  );
}
