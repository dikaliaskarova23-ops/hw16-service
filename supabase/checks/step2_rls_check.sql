-- Проверка шага 2 (не миграция, ничего не сохраняет: всё в транзакции с откатом).
-- Как пользоваться: в Supabase SQL Editor замените четыре UUID на id пользователей из таблицы profiles
-- (роли holder, holder2, specialist, director; у director и holder должен быть один и тот же департамент)
-- и PERIOD_ID на id любого календаря. Запускайте блоки по одному.
-- Ожидание описано в комментариях к каждому блоку.

-- Блок A. Держатель подаёт заявку и видит только свою. Ожидание: 1 строка, статус submitted, номер R-1051 или больше.
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"HOLDER_ID","role":"authenticated"}', true);
insert into public.payment_requests (period_id, contractor, contract, article, amount, pay_date, basis)
values ('PERIOD_ID', 'ТОО «Проверка»', '№1', 'Прочее', 1000.50, (select starts_on from public.periods where id = 'PERIOD_ID'), 'проверка шага 2');
select number, status, is_late, department from public.payment_requests;
select action, actor_name from public.request_history;   -- ожидание: одна запись submitted
rollback;

-- Блок B. Нарушения должны давать ошибки (запускайте каждый запрос отдельно, каждый заканчивается ошибкой).
-- B1: дата вне периода → «Дата вне периода календаря»
-- B2: сумма 0 → нарушение check amount > 0
-- B3: статус approved при подаче → new row violates row-level security policy
-- B4: прямой update статуса → permission denied for table payment_requests
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"HOLDER_ID","role":"authenticated"}', true);
-- B1:
-- insert into public.payment_requests (period_id, contractor, contract, article, amount, pay_date, basis)
-- values ('PERIOD_ID', 'x', 'x', 'x', 10, '2000-01-01', 'x');
-- B2:
-- insert into public.payment_requests (period_id, contractor, contract, article, amount, pay_date, basis)
-- values ('PERIOD_ID', 'x', 'x', 'x', 0, (select starts_on from public.periods where id = 'PERIOD_ID'), 'x');
-- B3:
-- insert into public.payment_requests (period_id, contractor, contract, article, amount, pay_date, basis, status)
-- values ('PERIOD_ID', 'x', 'x', 'x', 10, (select starts_on from public.periods where id = 'PERIOD_ID'), 'x', 'approved');
-- B4:
-- update public.payment_requests set status = 'approved';
rollback;

-- Блок C. Чужие заявки не видны. Заявку создаёт HOLDER_ID, смотрит HOLDER2_ID. Ожидание: 0 строк.
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"HOLDER_ID","role":"authenticated"}', true);
insert into public.payment_requests (period_id, contractor, contract, article, amount, pay_date, basis)
values ('PERIOD_ID', 'ТОО «Чужая»', '№2', 'Прочее', 10, (select starts_on from public.periods where id = 'PERIOD_ID'), 'проверка');
select set_config('request.jwt.claims', '{"sub":"HOLDER2_ID","role":"authenticated"}', true);
select count(*) as holder2_sees from public.payment_requests;        -- ожидание: 0
select set_config('request.jwt.claims', '{"sub":"SPECIALIST_ID","role":"authenticated"}', true);
select count(*) as specialist_sees from public.payment_requests;     -- ожидание: 1 (специалист видит все)
select set_config('request.jwt.claims', '{"sub":"DIRECTOR_ID","role":"authenticated"}', true);
select count(*) as director_sees from public.payment_requests;       -- ожидание: 1 если департамент совпадает, иначе 0
rollback;

-- Блок D. Не держатель не может подавать. Ожидание: ошибка row-level security.
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"SPECIALIST_ID","role":"authenticated"}', true);
-- insert into public.payment_requests (period_id, contractor, contract, article, amount, pay_date, basis)
-- values ('PERIOD_ID', 'x', 'x', 'x', 10, (select starts_on from public.periods where id = 'PERIOD_ID'), 'x');
rollback;
