create table public.defences (
  id bigint generated always as identity primary key,
  person_id uuid not null references auth.users (id) on delete cascade,
  problem_id bigint not null references public.problems (id) on delete restrict,
  concept_answer text not null,
  walkthrough_answer text not null,
  complexity_answer text not null,
  code text not null,
  created_at timestamptz not null default now(),
  constraint defences_concept_min_length
    check (char_length(regexp_replace(concept_answer, '^[[:space:]]+|[[:space:]]+$', '', 'g')) >= 100),
  constraint defences_walkthrough_min_length
    check (char_length(regexp_replace(walkthrough_answer, '^[[:space:]]+|[[:space:]]+$', '', 'g')) >= 100),
  constraint defences_complexity_min_length
    check (char_length(regexp_replace(complexity_answer, '^[[:space:]]+|[[:space:]]+$', '', 'g')) >= 100),
  constraint defences_code_required
    check (char_length(regexp_replace(code, '^[[:space:]]+|[[:space:]]+$', '', 'g')) > 0),
  constraint defences_one_submission_per_person_problem
    unique (person_id, problem_id)
);

create index defences_person_problem_created_idx
  on public.defences (person_id, problem_id, created_at desc, id desc);

alter table public.defences enable row level security;

revoke all on table public.defences from anon, authenticated;
grant select on table public.defences to authenticated;
grant insert (person_id, problem_id, concept_answer, walkthrough_answer, complexity_answer, code)
  on table public.defences to authenticated;

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
grant usage on schema private to authenticated;

create or replace function private.can_read_defence(
  target_person_id uuid,
  target_problem_id bigint
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select target_person_id = (select auth.uid())
    or exists (
      select 1
      from public.defences own_defence
      where own_defence.person_id = (select auth.uid())
        and own_defence.problem_id = target_problem_id
    );
$$;

revoke all on function private.can_read_defence(uuid, bigint) from public, anon;
grant execute on function private.can_read_defence(uuid, bigint) to authenticated;

create policy "Users can read their own defence and unlock partner defence after submitting"
  on public.defences for select to authenticated
  using (private.can_read_defence(person_id, problem_id));

create policy "Users can submit defences for their own started problems"
  on public.defences for insert to authenticated
  with check (
    person_id = (select auth.uid())
    and exists (
      select 1
      from public.started own_start
      where own_start.person_id = (select auth.uid())
        and own_start.problem_id = defences.problem_id
    )
  );
