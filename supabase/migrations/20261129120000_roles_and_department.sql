-- Шаг 1 плана: роли заявок на платёж и департамент.
-- Роли: holder (держатель договора), specialist (специалист казначейства),
-- director (директор департамента), fd (финансовый директор), admin, а также прежняя 'user'.

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles
  add constraint profiles_role_check
  check (role in ('user', 'holder', 'specialist', 'director', 'fd', 'admin'));

-- Департамент нужен держателю договора и директору: директор видит заявки только своего департамента.
alter table public.profiles
  add column if not exists department text
  check (department is null or char_length(department) between 1 and 80);

-- Роль текущего пользователя для проверок в других политиках (security definer, чтобы не зациклиться на RLS).
create or replace function public.current_role_name()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.current_department()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select department from public.profiles where id = auth.uid();
$$;

-- Менять роль и департамент по-прежнему может только админ: политика
-- "Только админ меняет профили" из первой миграции остаётся без изменений.
