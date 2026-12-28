create or replace function private.topic_is_unlocked(
  target_person_id uuid,
  target_topic_slug text
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select target_person_id = (select auth.uid())
    and exists (
      select 1
      from public.topics target_topic
      where target_topic.slug = target_topic_slug
    )
    and not exists (
      select 1
      from public.topics earlier_topic
      join public.problems earlier_problem
        on earlier_problem.topic_slug = earlier_topic.slug
      where earlier_topic.topic_order < (
        select target_topic.topic_order
        from public.topics target_topic
        where target_topic.slug = target_topic_slug
      )
        and not exists (
          select 1
          from public.defences own_defence
          join public.reviews own_review
            on own_review.defence_id = own_defence.id
          where own_defence.person_id = target_person_id
            and own_defence.problem_id = earlier_problem.id
            and own_review.decision = 'accepted'
        )
    );
$$;

revoke all on function private.topic_is_unlocked(uuid, text) from public, anon;
grant execute on function private.topic_is_unlocked(uuid, text) to authenticated;

drop policy "Users can start their own problems" on public.started;

create policy "Users can start problems in unlocked topics"
  on public.started for insert to authenticated
  with check (
    person_id = (select auth.uid())
    and exists (
      select 1
      from public.problems problem
      where problem.id = started.problem_id
        and private.topic_is_unlocked(person_id, problem.topic_slug)
    )
  );

drop policy "Users can submit an initial or requested defence revision" on public.defences;

create policy "Users can submit defence revisions in unlocked topics"
  on public.defences for insert to authenticated
  with check (
    person_id = (select auth.uid())
    and revision_number = private.next_defence_revision(person_id, problem_id)
    and exists (
      select 1
      from public.problems problem
      where problem.id = defences.problem_id
        and private.topic_is_unlocked(person_id, problem.topic_slug)
    )
  );
