-- Шаги 7–9 и 12 плана: переходы статусов заявки функцией базы.
-- Статус меняется только условным обновлением «если сейчас статус X»: второе одновременное решение
-- ничего не меняет и получает описание первого решения. Прямых UPDATE у клиентов нет (шаг 2).

-- Правило «только один раз» в базе: каждое решение по заявке записывается в историю не более одного раза.
create unique index if not exists request_history_one_decision
  on public.request_history (request_id, action)
  where action in ('accepted', 'approved', 'rejected', 'withdrawn');

create or replace function public.request_transition(p_id uuid, p_action text, p_reason text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_role text := public.current_role_name();
  v_dept text := public.current_department();
  r public.payment_requests;
  v_from text[];
  v_to text;
  v_hist text;
  v_name text;
  v_n int;
  v_by text;
  v_at timestamptz;
begin
  if v_uid is null then
    raise exception 'Нужно войти в сервис' using errcode = 'P0001';
  end if;
  if p_action not in ('accept', 'reject', 'approve', 'withdraw') then
    raise exception 'Неизвестное действие' using errcode = 'P0001';
  end if;

  select * into r from public.payment_requests where id = p_id;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;

  -- Видимость как в политике чтения: чужую заявку не раскрываем.
  if not (
    r.author_id = v_uid
    or v_role in ('specialist', 'fd', 'admin')
    or (v_role = 'director' and r.department is not null and r.department = v_dept)
  ) then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;

  if p_action = 'accept' then
    if v_role <> 'specialist' then return jsonb_build_object('ok', false, 'reason', 'forbidden'); end if;
    v_from := array['submitted']; v_to := 'accepted'; v_hist := 'accepted';
  elsif p_action = 'reject' then
    if v_role = 'specialist' then
      v_from := array['submitted'];
    elsif v_role = 'director' and r.department is not distinct from v_dept then
      v_from := array['accepted'];
    else
      return jsonb_build_object('ok', false, 'reason', 'forbidden');
    end if;
    if p_reason is null or btrim(p_reason) = '' then
      raise exception 'Укажите причину отклонения' using errcode = 'P0001';
    end if;
    v_to := 'rejected'; v_hist := 'rejected';
  elsif p_action = 'approve' then
    if not (v_role = 'director' and r.department is not distinct from v_dept) then
      return jsonb_build_object('ok', false, 'reason', 'forbidden');
    end if;
    v_from := array['accepted']; v_to := 'approved'; v_hist := 'approved';
  else -- withdraw
    if r.author_id <> v_uid then return jsonb_build_object('ok', false, 'reason', 'forbidden'); end if;
    v_from := array['submitted', 'accepted', 'approved']; v_to := 'withdrawn'; v_hist := 'withdrawn';
  end if;

  update public.payment_requests
     set status = v_to,
         reject_reason = case when p_action = 'reject' then btrim(p_reason) else reject_reason end
   where id = p_id and status = any (v_from);
  get diagnostics v_n = row_count;

  if v_n = 0 then
    -- Кто-то решил раньше: возвращаем его решение, ничего не меняем.
    select * into r from public.payment_requests where id = p_id;
    select h.actor_name, h.created_at into v_by, v_at
      from public.request_history h where h.request_id = p_id order by h.created_at desc limit 1;
    return jsonb_build_object('ok', false, 'reason', 'conflict', 'status', r.status, 'by', v_by, 'at', v_at);
  end if;

  select coalesce(full_name, email) into v_name from public.profiles where id = v_uid;
  insert into public.request_history (request_id, action, actor_id, actor_name, note)
  values (p_id, v_hist, v_uid, v_name, case when p_action = 'reject' then btrim(p_reason) else null end);

  return jsonb_build_object('ok', true, 'status', v_to);
end;
$$;

revoke all on function public.request_transition(uuid, text, text) from public, anon;
grant execute on function public.request_transition(uuid, text, text) to authenticated;
