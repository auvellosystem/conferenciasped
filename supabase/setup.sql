begin;
create table if not exists public.auvello_reports (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 created_at timestamptz not null default now(),
 period text not null check(period ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
 movement text not null check(movement in ('E','S')),
 matched integer not null check(matched>=0),
 pending integer not null check(pending>=0),
 missing integer not null check(missing>=0)
);
create index if not exists auvello_history_idx on public.auvello_reports(owner_id,created_at desc);
alter table public.auvello_reports enable row level security;
revoke all on public.auvello_reports from public,anon,authenticated;
grant select,delete on public.auvello_reports to authenticated;
grant insert(period,movement,matched,pending,missing) on public.auvello_reports to authenticated;
drop policy if exists auvello_read on public.auvello_reports;
drop policy if exists auvello_write on public.auvello_reports;
drop policy if exists auvello_remove on public.auvello_reports;
create policy auvello_read on public.auvello_reports for select to authenticated using ((select auth.uid())=owner_id);
create policy auvello_write on public.auvello_reports for insert to authenticated with check ((select auth.uid())=owner_id);
create policy auvello_remove on public.auvello_reports for delete to authenticated using ((select auth.uid())=owner_id);
commit;
