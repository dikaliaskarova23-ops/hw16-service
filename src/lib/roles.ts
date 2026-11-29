// Роли сервиса. Файл без серверного кода: его можно импортировать и в серверных, и в клиентских компонентах.
export const ROLES = ["user", "holder", "specialist", "director", "fd", "admin"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABELS: Record<Role, string> = {
  user: "пользователь",
  holder: "держатель договора",
  specialist: "специалист казначейства",
  director: "директор департамента",
  fd: "финансовый директор",
  admin: "админ",
};

export function isRole(value: string): value is Role {
  return (ROLES as readonly string[]).includes(value);
}
