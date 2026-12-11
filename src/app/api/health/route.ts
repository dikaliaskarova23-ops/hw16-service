import { createClient } from "@supabase/supabase-js";

// Проверка здоровья: отвечает ли приложение и доступна ли база. Без входа и без данных в ответе.
export const dynamic = "force-dynamic";

export async function GET() {
  let database: "ok" | "error" = "error";
  try {
    const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    // Гость по правам RLS не видит ни одной строки; важен только сам ответ базы.
    const { error } = await supabase.from("periods").select("id").limit(1).abortSignal(AbortSignal.timeout(5000));
    if (!error) database = "ok";
    else console.error("health:", error.message);
  } catch (err) {
    console.error("health:", err);
  }
  const ok = database === "ok";
  return Response.json(
    { status: ok ? "ok" : "error", database, time: new Date().toISOString() },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } }
  );
}
