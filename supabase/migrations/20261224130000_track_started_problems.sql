create table public.started (
  id bigint generated always as identity primary key,
  person_id uuid not null references auth.users (id) on delete cascade,
  problem_id bigint not null references public.problems (id) on delete restrict,
  created_at timestamptz not null default now(),
  unique (person_id, problem_id)
);

alter table public.started enable row level security;

revoke all on table public.started from anon, authenticated;
grant select on table public.started to authenticated;
grant insert (person_id, problem_id) on table public.started to authenticated;

create policy "Users can read their own problem starts"
  on public.started for select to authenticated
  using ((select auth.uid()) = person_id);

create policy "Users can start their own problems"
  on public.started for insert to authenticated
  with check ((select auth.uid()) = person_id);
