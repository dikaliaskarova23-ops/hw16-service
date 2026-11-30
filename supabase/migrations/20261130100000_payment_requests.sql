-- Шаг 2 плана: таблица заявок на платёж, история и права чтения/подачи.
-- Переходы статусов (принять, согласовать, отозвать и т.д.) появятся позже как функции базы:
-- прямых UPDATE и DELETE у клиентов нет, поэтому статус нельзя поменять в обход правил.

-- 1. Номер заявки: R-1051, R-1052, ...
create sequence if not exists public.payment_request_number_seq start 1051;
grant usage on sequence public.payment_request_number_seq to authenticated;

-- 2. Заявки ---------------------------------------------------------------
create table public.payment_requests (
  id uuid primary key default gen_random_uuid(),
  number text not null unique default ('R-' || nextval('public.payment_request_number_seq')),
  author_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  period_id uuid not null references public.periods (id) on delete restrict,
  department text check (department is null or char_length(department) between 1 and 80),
  contractor text not null check (char_length(btrim(contractor)) between 1 and 120),
  contract text not null check (char_length(btrim(contract)) between 1 and 120),
  article text not null check (char_length(btrim(article)) between 1 and 80),
  amount numeric(14, 2) not null check (amount > 0),
  pay_date date not null,
  basis text not null check (char_length(btrim(basis)) between 1 and 2000),
  comment text check (comment is null or char_length(comment) <= 2000),
  status text not null default 'submitted'
    check (status in ('submitted', 'accepted', 'approved', 'final', 'rejected', 'withdrawn')),
  reject_reason text check (reject_reason is null or char_length(reject_reason) <= 1000),
  is_late boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- отклонённая заявка всегда с причиной
  check (status <> 'rejected' or (reject_reason is not null and char_length(btrim(reject_reason)) > 0))
);

create index payment_requests_author_idx on public.payment_requests (author_id, created_at desc);
create index payment_requests_period_status_idx on public.payment_requests (period_id, status);
create index payment_requests_dup_idx on public.payment_requests (contractor, amount, pay_date);

-- 3. История заявки -----------------------------------------------------------
create table public.request_history (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.payment_requests (id) on delete cascade,
  action text not null,            -- submitted, edited, accepted, rejected, approved, withdrawn, finalized
  actor_id uuid references auth.users (id) on delete set null,
  actor_name text,
  note text,
  created_at timestamptz not null default now()
);

create index request_history_request_idx on public.request_history (request_id, created_at);

-- 4. Проверки при записи заявки: дата в периоде, пометка «просрочена», департамент автора ---------
create or replace function public.payment_request_before_write()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  p record;
begin
  select starts_on, ends_on into p from public.periods where id = new.period_id;
  if not found then
    raise exception 'Календарь не найден' using errcode = 'P0001';
  end if;
  if new.pay_date < p.starts_on or new.pay_date > p.ends_on then
    raise exception 'Дата вне периода календаря: % – %', to_char(p.starts_on, 'DD.MM.YYYY'), to_char(p.ends_on, 'DD.MM.YYYY')
      using errcode = 'P0001';
  end if;

  if tg_op = 'INSERT' then
    -- срок подачи: 25 число месяца, предшествующего месяцу начала периода (включительно)
    new.is_late := (now() at time zone 'Asia/Almaty')
      >= (date_trunc('month', p.starts_on)::timestamp - interval '1 month' + interval '25 days');
    new.department := (select department from public.profiles where id = new.author_id);
  end if;
  return new;
end;
$$;

create trigger payment_requests_before_write
  before insert or update on public.payment_requests
  for each row execute function public.payment_request_before_write();

create trigger payment_requests_touch
  before update on public.payment_requests
  for each row execute function public.touch_updated_at();

-- Запись «Подана» в историю при создании заявки.
create or replace function public.payment_request_after_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.request_history (request_id, action, actor_id, actor_name, note)
  values (
    new.id, 'submitted', new.author_id,
    (select coalesce(full_name, email) from public.profiles where id = new.author_id),
    case when new.is_late then 'Подана после срока: просрочена' else null end
  );
  return new;
end;
$$;

create trigger payment_requests_after_insert
  after insert on public.payment_requests
  for each row execute function public.payment_request_after_insert();

-- 5. Права ----------------------------------------------------------------
alter table public.payment_requests enable row level security;
alter table public.request_history enable row level security;

revoke all on public.payment_requests from anon;
revoke all on public.request_history from anon;
-- Клиенты только читают и создают заявки. Менять и удалять они не могут.
revoke update, delete, truncate on public.payment_requests from authenticated;
revoke insert, update, delete, truncate on public.request_history from authenticated;

-- Чтение: автор свои; специалист, финансовый директор и админ все; директор заявки своего департамента.
create policy "Читать заявки по роли"
  on public.payment_requests for select
  using (
    author_id = auth.uid()
    or public.current_role_name() in ('specialist', 'fd', 'admin')
    or (public.current_role_name() = 'director'
        and department is not null
        and department = public.current_department())
  );

-- Подача: только держатель договора, только от своего имени, только в статусе «Подана»
-- и только в существующий календарь.
create policy "Держатель подаёт свои заявки"
  on public.payment_requests for insert
  with check (
    public.current_role_name() = 'holder'
    and author_id = auth.uid()
    and status = 'submitted'
    and reject_reason is null
    and exists (select 1 from public.periods p where p.id = period_id)
  );

-- История видна тем, кто видит саму заявку.
create policy "Читать историю видимых заявок"
  on public.request_history for select
  using (exists (select 1 from public.payment_requests r where r.id = request_id));

-- Календари (периоды) должны видеть все роли заявок: держатель выбирает календарь при подаче,
-- директор и финансовый директор открывают календарь. Менять период по-прежнему может только владелец или админ.
create policy "Роли заявок видят календари"
  on public.periods for select
  using (public.current_role_name() in ('holder', 'specialist', 'director', 'fd'));
