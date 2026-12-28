alter table public.defences
  drop constraint defences_one_submission_per_person_problem;

alter table public.defences
  add column revision_number smallint not null default 1,
  add constraint defences_revision_number_positive check (revision_number > 0),
  add constraint defences_unique_revision unique (person_id, problem_id, revision_number);

create table public.reviews (
  id bigint generated always as identity primary key,
  reviewer_id uuid not null references auth.users (id) on delete cascade,
  defence_id bigint not null references public.defences (id) on delete restrict,
  decision text not null check (decision in ('accepted', 'needs_revision')),
  comment text,
  created_at timestamptz not null default now(),
  constraint reviews_one_per_defence unique (defence_id),
  constraint reviews_needs_revision_requires_comment check (
    decision <> 'needs_revision'
    or char_length(regexp_replace(coalesce(comment, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g')) > 0
  )
);

create index reviews_reviewer_created_idx
  on public.reviews (reviewer_id, created_at desc, id desc);

alter table public.reviews enable row level security;

revoke all on table public.reviews from anon, authenticated;
grant select on table public.reviews to authenticated;
grant insert (reviewer_id, defence_id, decision, comment)
  on table public.reviews to authenticated;

create policy "Users can read reviews they wrote or received"
  on public.reviews for select to authenticated
  using (
    reviewer_id = (select auth.uid())
    or exists (
      select 1
      from public.defences reviewed_defence
      where reviewed_defence.id = reviews.defence_id
        and reviewed_defence.person_id = (select auth.uid())
    )
  );

create policy "Users can review a partner defence after submitting their own"
  on public.reviews for insert to authenticated
  with check (
    reviewer_id = (select auth.uid())
    and exists (
      select 1
      from public.defences partner_defence
      where partner_defence.id = reviews.defence_id
        and partner_defence.person_id <> (select auth.uid())
        and exists (
          select 1
          from public.defences own_defence
          where own_defence.person_id = (select auth.uid())
            and own_defence.problem_id = partner_defence.problem_id
        )
        and not exists (
          select 1
          from public.defences newer_partner_defence
          where newer_partner_defence.person_id = partner_defence.person_id
            and newer_partner_defence.problem_id = partner_defence.problem_id
            and newer_partner_defence.revision_number > partner_defence.revision_number
        )
    )
  );

create or replace function private.next_defence_revision(
  target_person_id uuid,
  target_problem_id bigint
)
returns smallint
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  latest_defence_id bigint;
  latest_revision smallint;
  latest_decision text;
begin
  if target_person_id is distinct from auth.uid() then
    return null;
  end if;

  if not exists (
    select 1
    from public.started own_start
    where own_start.person_id = target_person_id
      and own_start.problem_id = target_problem_id
  ) then
    return null;
  end if;

  select defence.id, defence.revision_number
    into latest_defence_id, latest_revision
  from public.defences defence
  where defence.person_id = target_person_id
    and defence.problem_id = target_problem_id
  order by defence.revision_number desc, defence.created_at desc, defence.id desc
  limit 1;

  if not found then
    return 1;
  end if;

  select review.decision
    into latest_decision
  from public.reviews review
  where review.defence_id = latest_defence_id;

  if latest_decision = 'needs_revision' then
    return (latest_revision + 1)::smallint;
  end if;

  return null;
end;
$$;

revoke all on function private.next_defence_revision(uuid, bigint) from public, anon;
grant execute on function private.next_defence_revision(uuid, bigint) to authenticated;

drop policy "Users can submit defences for their own started problems" on public.defences;

create policy "Users can submit an initial or requested defence revision"
  on public.defences for insert to authenticated
  with check (
    person_id = (select auth.uid())
    and revision_number = private.next_defence_revision(person_id, problem_id)
  );

revoke all on table public.defences from anon, authenticated;
grant select on table public.defences to authenticated;
grant insert (person_id, problem_id, revision_number, concept_answer, walkthrough_answer, complexity_answer, code)
  on table public.defences to authenticated;
