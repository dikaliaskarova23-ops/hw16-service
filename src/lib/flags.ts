// Фича-флаги. Вне продакшена (локально и в превью Vercel) новая функция всегда включена: там её проверяют.
// В продакшене она включается только переменной окружения со значением "on" (Vercel → Settings → Environment Variables).
const FLAGS = { deadline_check: "FEATURE_DEADLINE_CHECK" } as const;

export type Flag = keyof typeof FLAGS;

export function isEnabled(flag: Flag, env: Record<string, string | undefined> = process.env): boolean {
  if (env.VERCEL_ENV !== "production") return true;
  return env[FLAGS[flag]] === "on";
}
