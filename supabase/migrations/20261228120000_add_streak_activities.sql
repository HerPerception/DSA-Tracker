alter table public.reviews
  add column counted_while_blocked boolean not null default false;

create or replace function private.person_is_blocked(target_person_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  with current_topic as (
    select topic.slug
    from public.topics topic
    where exists (
      select 1
      from public.problems problem
      where problem.topic_slug = topic.slug
        and not exists (
          select 1
          from public.defences accepted_defence
          join public.reviews accepted_review
            on accepted_review.defence_id = accepted_defence.id
          where accepted_defence.person_id = target_person_id
            and accepted_defence.problem_id = problem.id
            and accepted_review.decision = 'accepted'
        )
    )
    order by topic.topic_order
    limit 1
  ),
  current_problems as (
    select problem.id
    from public.problems problem
    join current_topic topic on topic.slug = problem.topic_slug
  ),
  pending_latest_defences as (
    select defence.id, defence.problem_id
    from public.defences defence
    join current_problems problem on problem.id = defence.problem_id
    where defence.person_id = target_person_id
      and not exists (
        select 1
        from public.defences newer_defence
        where newer_defence.person_id = defence.person_id
          and newer_defence.problem_id = defence.problem_id
          and newer_defence.revision_number > defence.revision_number
      )
      and not exists (
        select 1
        from public.reviews review
        where review.defence_id = defence.id
      )
  )
  select coalesce(target_person_id = (select auth.uid()), false)
    and exists (select 1 from pending_latest_defences)
    and not exists (
      select 1
      from current_problems problem
      where not exists (
        select 1
        from public.defences accepted_defence
        join public.reviews accepted_review
          on accepted_review.defence_id = accepted_defence.id
        where accepted_defence.person_id = target_person_id
          and accepted_defence.problem_id = problem.id
          and accepted_review.decision = 'accepted'
      )
        and not exists (
          select 1
          from pending_latest_defences pending
          where pending.problem_id = problem.id
        )
    );
$$;

revoke all on function private.person_is_blocked(uuid) from public, anon;
grant execute on function private.person_is_blocked(uuid) to authenticated;

create or replace function private.capture_review_streak_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.counted_while_blocked := private.person_is_blocked(new.reviewer_id)
    and char_length(regexp_replace(coalesce(new.comment, ''), '^[[:space:]]+|[[:space:]]+$', '', 'g')) >= 100;
  return new;
end;
$$;

create trigger reviews_capture_streak_activity
  before insert on public.reviews
  for each row execute function private.capture_review_streak_activity();

create table public.practice_notes (
  id bigint generated always as identity primary key,
  person_id uuid not null references auth.users (id) on delete cascade,
  problem_id bigint not null references public.problems (id) on delete restrict,
  note text not null,
  re_solved_without_notes boolean not null check (re_solved_without_notes),
  counted_while_blocked boolean not null default false,
  created_at timestamptz not null default now(),
  constraint practice_notes_min_length check (
    char_length(regexp_replace(note, '^[[:space:]]+|[[:space:]]+$', '', 'g')) >= 100
  )
);

create index practice_notes_person_problem_created_idx
  on public.practice_notes (person_id, problem_id, created_at desc, id desc);

alter table public.practice_notes enable row level security;
revoke all on table public.practice_notes from anon, authenticated;
grant select on table public.practice_notes to authenticated;
grant insert (person_id, problem_id, note, re_solved_without_notes)
  on table public.practice_notes to authenticated;

create policy "Users can read their own practice notes"
  on public.practice_notes for select to authenticated
  using (person_id = (select auth.uid()));

create policy "Users can add notes to their accepted problems"
  on public.practice_notes for insert to authenticated
  with check (
    person_id = (select auth.uid())
    and re_solved_without_notes
    and exists (
      select 1
      from public.defences own_defence
      join public.reviews own_review on own_review.defence_id = own_defence.id
      where own_defence.person_id = (select auth.uid())
        and own_defence.problem_id = practice_notes.problem_id
        and own_review.decision = 'accepted'
    )
  );

create or replace function private.capture_note_streak_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.counted_while_blocked := private.person_is_blocked(new.person_id);
  return new;
end;
$$;

create trigger practice_notes_capture_streak_activity
  before insert on public.practice_notes
  for each row execute function private.capture_note_streak_activity();

create table public.comparisons (
  id bigint generated always as identity primary key,
  person_id uuid not null references auth.users (id) on delete cascade,
  problem_id bigint not null references public.problems (id) on delete restrict,
  comparison_text text not null,
  counted_while_blocked boolean not null default false,
  created_at timestamptz not null default now(),
  constraint comparisons_min_length check (
    char_length(regexp_replace(comparison_text, '^[[:space:]]+|[[:space:]]+$', '', 'g')) >= 100
  )
);

create index comparisons_person_problem_created_idx
  on public.comparisons (person_id, problem_id, created_at desc, id desc);

alter table public.comparisons enable row level security;
revoke all on table public.comparisons from anon, authenticated;
grant select on table public.comparisons to authenticated;
grant insert (person_id, problem_id, comparison_text)
  on table public.comparisons to authenticated;

create policy "Users can read their own comparisons"
  on public.comparisons for select to authenticated
  using (person_id = (select auth.uid()));

create policy "Users can compare problems both people submitted"
  on public.comparisons for insert to authenticated
  with check (
    person_id = (select auth.uid())
    and exists (
      select 1
      from public.defences own_defence
      where own_defence.person_id = (select auth.uid())
        and own_defence.problem_id = comparisons.problem_id
    )
    and exists (
      select 1
      from public.defences partner_defence
      where partner_defence.person_id <> (select auth.uid())
        and partner_defence.problem_id = comparisons.problem_id
    )
  );

create or replace function private.capture_comparison_streak_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.counted_while_blocked := private.person_is_blocked(new.person_id);
  return new;
end;
$$;

create trigger comparisons_capture_streak_activity
  before insert on public.comparisons
  for each row execute function private.capture_comparison_streak_activity();
