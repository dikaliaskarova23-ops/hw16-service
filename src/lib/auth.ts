import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isRole, type Role } from "@/lib/roles";

export type { Role };

// Текущий пользователь + его роль из таблицы profiles. Роль читается на сервере из БД,
// поэтому подделать её в браузере нельзя.
export async function getCurrentUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, full_name, department")
    .eq("id", user.id)
    .single();

  const rawRole = String(profile?.role ?? "user");

  return {
    id: user.id,
    email: user.email ?? "",
    name: (profile?.full_name as string | null) ?? user.email ?? "",
    role: (isRole(rawRole) ? rawRole : "user") as Role,
    department: (profile?.department as string | null) ?? null,
    providers: (user.identities ?? []).map((i) => i.provider),
  };
}

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/periods?error=forbidden");
  return user;
}
