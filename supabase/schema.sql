-- TASBOLAT OS 2027: Supabase SQL Editor-ге толық көшіріп, "Run" басыңыз.
-- Барлық бөлім бір кестені пайдаланады: әр жазбаның бір ғана көшірмесі болады.
--   entry   : күнделік (id = entry:2027-01-15)
--   session : Kaizen Session (id = session:2027-01-15)
--   algorithm, goal, task, cycle (12+1), summary, habit, check, strategy, shist, node, edge, settings
create table if not exists public.records (
  user_id    uuid    not null default auth.uid() references auth.users(id) on delete cascade,
  id         text    not null,
  kind       text    not null,
  data       jsonb,
  deleted    boolean not null default false,
  updated_at bigint  not null,   -- құрылғыдағы өзгеріс уақыты (мс)
  seq        bigint  not null default 0,
  primary key (user_id, id)
);
alter table public.records drop constraint if exists records_kind_check; -- ескі нұсқадан жаңарту
create sequence if not exists public.records_seq;
create index if not exists records_user_seq on public.records (user_id, seq);

-- Серверлік тарих: басылып кеткен немесе кешігіп келген нұсқа да жоғалмайды
create table if not exists public.records_history (
  n          bigint generated always as identity primary key,
  user_id    uuid    not null references auth.users(id) on delete cascade,
  id         text    not null,
  kind       text    not null,
  data       jsonb,
  deleted    boolean not null,
  updated_at bigint  not null,
  saved_at   timestamptz not null default now()
);
alter table public.records_history enable row level security;
drop policy if exists "own history" on public.records_history;
create policy "own history" on public.records_history for select to authenticated using (user_id = auth.uid());
revoke all on public.records_history from anon, authenticated;
grant select on public.records_history to authenticated;

-- Ескі өзгеріс жаңасын баса алмайды; әр өзгеріске реттік нөмір беріледі
create or replace function public.records_stamp() returns trigger language plpgsql security definer set search_path = public as $$
declare v public.records;
begin
  if tg_op = 'UPDATE' and (new.data is distinct from old.data or new.deleted <> old.deleted) then
    if new.updated_at < old.updated_at then v := new; else v := old; end if;
    -- тек өз жолы ғана жазылады
    if v.user_id = auth.uid() then
      insert into public.records_history(user_id, id, kind, data, deleted, updated_at) values (v.user_id, v.id, v.kind, v.data, v.deleted, v.updated_at);
    end if;
  end if;
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then return null; end if;
  new.seq := nextval('public.records_seq');
  return new;
end $$;
drop trigger if exists records_stamp on public.records;
create trigger records_stamp before insert or update on public.records
  for each row execute function public.records_stamp();

alter table public.records enable row level security;
drop policy if exists "own select" on public.records;
drop policy if exists "own insert" on public.records;
drop policy if exists "own update" on public.records;
create policy "own select" on public.records for select to authenticated using (user_id = auth.uid());
create policy "own insert" on public.records for insert to authenticated with check (user_id = auth.uid());
create policy "own update" on public.records for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

revoke all on public.records from anon;
grant select, insert, update on public.records to authenticated;
grant usage on sequence public.records_seq to authenticated;
