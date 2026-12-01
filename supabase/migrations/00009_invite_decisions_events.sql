-- VOYAQ 009: invite previews, member-safe decisions, normalized poll/date
-- persistence, squad activity events, and a one-time backfill of the legacy
-- polls_json / date_proposals_json columns.
--
-- Why:
--  * The join screen resolved invite codes against the caller's own squad
--    list, so non-members could never see or accept an invite.
--  * squads RLS only allows the creator to UPDATE. Locks, polls and date
--    proposals were written to the squads row, so every non-creator action
--    silently failed.
--  * polls_json / date_proposals_json were whole-array writes: two members
--    voting at once lost one of the votes.
--
-- This migration keeps the existing tables (they already had member-safe RLS)
-- and makes them the source of truth. A squad_events table gives clients one
-- realtime signal and the activity feed a durable log.

-- ── Invite preview ──────────────────────────────────────────────────────────
create or replace function public.get_invite_preview(p_code text)
returns jsonb
language sql
security definer
set search_path = public
stable
as $$
  select jsonb_build_object(
    'id', s.id::text,
    'name', s.name,
    'destination', coalesce(s.locked_destination, s.destination),
    'member_count', (select count(*)::int from public.squad_members sm where sm.squad_id = s.id),
    'member_limit', s.member_limit,
    'already_member', exists (
      select 1 from public.squad_members sm
      where sm.squad_id = s.id and sm.profile_id = auth.uid()
    ),
    'full', (
      select count(*) from public.squad_members sm where sm.squad_id = s.id
    ) >= s.member_limit
  )
  from public.squads s
  where s.invite_code = p_code
  limit 1;
$$;

revoke execute on function public.get_invite_preview(text) from public, anon;
grant execute on function public.get_invite_preview(text) to authenticated;

-- ── Decision locks ──────────────────────────────────────────────────────────
-- Any squad member can lock or unlock a decision. The RPC only touches the
-- three decision columns, so a member cannot rename the squad or rotate the
-- invite code through the same path.
create or replace function public.set_squad_decision(
  p_squad_id uuid,
  p_kind text,
  p_value jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_status text;
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;
  if not public.is_squad_member(p_squad_id) then
    raise exception 'Not a squad member';
  end if;
  if p_kind not in ('destination', 'budget', 'dates') then
    raise exception 'Unknown decision kind: %', p_kind;
  end if;

  if p_kind = 'destination' then
    update public.squads
       set locked_destination = nullif(p_value #>> '{}', '')
     where id = p_squad_id;

  elsif p_kind = 'budget' then
    if p_value is null or p_value = 'null'::jsonb then
      update public.squads set locked_budget = null where id = p_squad_id;
    else
      update public.squads
         set locked_budget = (p_value #>> '{}')::numeric,
             budget_per_person = (p_value #>> '{}')::numeric
       where id = p_squad_id;
    end if;

  else
    if p_value is null or p_value = 'null'::jsonb then
      update public.squads
         set locked_dates = null,
             locked_start_date = null,
             locked_end_date = null
       where id = p_squad_id;
    else
      if (p_value ->> 'start') is null or (p_value ->> 'end') is null then
        raise exception 'Dates need a start and an end';
      end if;
      if (p_value ->> 'end')::date < (p_value ->> 'start')::date then
        raise exception 'End date must be on or after the start date';
      end if;
      update public.squads
         set locked_dates = jsonb_build_object(
               'start', p_value ->> 'start',
               'end', p_value ->> 'end'
             ),
             locked_start_date = (p_value ->> 'start')::date,
             locked_end_date = (p_value ->> 'end')::date
       where id = p_squad_id;
    end if;
  end if;

  -- Derive the phase from the locks. Booked / pending / cancelled are left
  -- alone: those are explicit trip states, not planning states.
  select status into v_status from public.squads where id = p_squad_id;
  if v_status in ('planning', 'voting', 'ready') then
    if exists (
      select 1 from public.squads
      where id = p_squad_id
        and locked_destination is not null
        and locked_budget is not null
        and locked_dates is not null
    ) then
      update public.squads set status = 'ready' where id = p_squad_id;
    else
      update public.squads
         set status = case when status = 'ready' then 'planning' else status end
       where id = p_squad_id;
    end if;
  end if;

  return (
    select jsonb_build_object('status', status)
    from public.squads
    where id = p_squad_id
  );
end;
$$;

revoke execute on function public.set_squad_decision(uuid, text, jsonb) from public, anon;
grant execute on function public.set_squad_decision(uuid, text, jsonb) to authenticated;

-- ── Atomic votes ────────────────────────────────────────────────────────────
create or replace function public.set_poll_vote(p_poll_id uuid, p_option_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_squad_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  select squad_id into v_squad_id from public.polls where id = p_poll_id;
  if v_squad_id is null then
    raise exception 'Poll not found';
  end if;
  if not public.is_squad_member(v_squad_id) then
    raise exception 'Not a squad member';
  end if;
  if p_option_id is not null and not exists (
    select 1 from public.poll_options where id = p_option_id and poll_id = p_poll_id
  ) then
    raise exception 'Option does not belong to this poll';
  end if;

  delete from public.poll_votes pv
  using public.poll_options po
  where pv.poll_option_id = po.id
    and po.poll_id = p_poll_id
    and pv.member_id = auth.uid();

  if p_option_id is not null then
    insert into public.poll_votes (poll_option_id, member_id)
    values (p_option_id, auth.uid())
    on conflict do nothing;
  end if;
end;
$$;

revoke execute on function public.set_poll_vote(uuid, uuid) from public, anon;
grant execute on function public.set_poll_vote(uuid, uuid) to authenticated;

create or replace function public.set_date_vote(p_proposal_id uuid, p_vote boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_squad_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Not authenticated';
  end if;

  select squad_id into v_squad_id from public.date_proposals where id = p_proposal_id;
  if v_squad_id is null then
    raise exception 'Date proposal not found';
  end if;
  if not public.is_squad_member(v_squad_id) then
    raise exception 'Not a squad member';
  end if;

  if p_vote then
    insert into public.date_proposal_votes (date_proposal_id, member_id)
    values (p_proposal_id, auth.uid())
    on conflict do nothing;
  else
    delete from public.date_proposal_votes
    where date_proposal_id = p_proposal_id and member_id = auth.uid();
  end if;
end;
$$;

revoke execute on function public.set_date_vote(uuid, boolean) from public, anon;
grant execute on function public.set_date_vote(uuid, boolean) to authenticated;

-- ── Activity events ─────────────────────────────────────────────────────────
create table if not exists public.squad_events (
  id uuid primary key default gen_random_uuid(),
  squad_id uuid not null references public.squads(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null,
  kind text not null,
  meta jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_squad_events_squad_created
  on public.squad_events (squad_id, created_at desc);

alter table public.squad_events enable row level security;

drop policy if exists "Squad members can view events" on public.squad_events;
create policy "Squad members can view events"
  on public.squad_events for select
  using (public.is_squad_member(squad_id));

-- Events are written by SECURITY DEFINER trigger functions only.
revoke insert, update, delete on public.squad_events from anon, authenticated;
grant select on public.squad_events to authenticated;

-- Locks and explicit trip states on the squad row.
create or replace function public.log_squad_row_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.locked_destination is distinct from old.locked_destination then
    insert into public.squad_events (squad_id, actor_id, kind, meta)
    values (
      new.id, auth.uid(),
      case when new.locked_destination is null then 'destination_unlocked' else 'destination_locked' end,
      jsonb_build_object('destination', new.locked_destination)
    );
  end if;

  if new.locked_budget is distinct from old.locked_budget then
    insert into public.squad_events (squad_id, actor_id, kind, meta)
    values (
      new.id, auth.uid(),
      case when new.locked_budget is null then 'budget_unlocked' else 'budget_locked' end,
      '{}'::jsonb
    );
  end if;

  if new.locked_dates is distinct from old.locked_dates then
    insert into public.squad_events (squad_id, actor_id, kind, meta)
    values (
      new.id, auth.uid(),
      case when new.locked_dates is null then 'dates_unlocked' else 'dates_locked' end,
      coalesce(new.locked_dates, old.locked_dates, '{}'::jsonb)
    );
  end if;

  if new.status is distinct from old.status and new.status in ('booked', 'pending', 'cancelled') then
    insert into public.squad_events (squad_id, actor_id, kind, meta)
    values (new.id, auth.uid(), 'trip_status', jsonb_build_object('status', new.status));
  end if;

  return new;
end;
$$;

drop trigger if exists trg_squad_row_event on public.squads;
create trigger trg_squad_row_event
  after update on public.squads
  for each row execute function public.log_squad_row_event();

-- Membership changes.
create or replace function public.log_squad_member_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.squad_events (squad_id, actor_id, kind, meta)
    values (new.squad_id, auth.uid(), 'member_joined', jsonb_build_object('member_id', new.profile_id));
    return new;
  end if;

  insert into public.squad_events (squad_id, actor_id, kind, meta)
  values (old.squad_id, auth.uid(), 'member_left', jsonb_build_object('member_id', old.profile_id));
  return old;
end;
$$;

drop trigger if exists trg_squad_member_event on public.squad_members;
create trigger trg_squad_member_event
  after insert or delete on public.squad_members
  for each row execute function public.log_squad_member_event();

-- Destination votes.
create or replace function public.log_destination_vote_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    insert into public.squad_events (squad_id, actor_id, kind, meta)
    values (old.squad_id, auth.uid(), 'destination_vote', jsonb_build_object('destination', old.destination));
    return old;
  end if;

  insert into public.squad_events (squad_id, actor_id, kind, meta)
  values (new.squad_id, auth.uid(), 'destination_vote', jsonb_build_object('destination', new.destination));
  return new;
end;
$$;

drop trigger if exists trg_destination_vote_event on public.destination_votes;
create trigger trg_destination_vote_event
  after insert or update or delete on public.destination_votes
  for each row execute function public.log_destination_vote_event();

-- Budget preferences (amount intentionally omitted: budgets stay anonymous).
create or replace function public.log_budget_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    insert into public.squad_events (squad_id, actor_id, kind)
    values (old.squad_id, auth.uid(), 'budget_set');
    return old;
  end if;

  insert into public.squad_events (squad_id, actor_id, kind)
  values (new.squad_id, auth.uid(), 'budget_set');
  return new;
end;
$$;

drop trigger if exists trg_budget_event on public.budget_preferences;
create trigger trg_budget_event
  after insert or update or delete on public.budget_preferences
  for each row execute function public.log_budget_event();

-- Date proposals and their votes.
create or replace function public.log_date_proposal_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    insert into public.squad_events (squad_id, actor_id, kind, meta)
    values (
      old.squad_id, auth.uid(), 'date_proposal_deleted',
      jsonb_build_object('start', old.start_date, 'end', old.end_date)
    );
    return old;
  end if;

  insert into public.squad_events (squad_id, actor_id, kind, meta)
  values (
    new.squad_id, auth.uid(), 'date_proposed',
    jsonb_build_object('start', new.start_date, 'end', new.end_date)
  );
  return new;
end;
$$;

drop trigger if exists trg_date_proposal_event on public.date_proposals;
create trigger trg_date_proposal_event
  after insert or delete on public.date_proposals
  for each row execute function public.log_date_proposal_event();

create or replace function public.log_date_vote_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_squad_id uuid;
  v_meta jsonb;
begin
  if tg_op = 'DELETE' then
    select squad_id, jsonb_build_object('start', start_date, 'end', end_date)
      into v_squad_id, v_meta
    from public.date_proposals where id = old.date_proposal_id;

    insert into public.squad_events (squad_id, actor_id, kind, meta)
    values (v_squad_id, auth.uid(), 'date_vote', coalesce(v_meta, '{}'::jsonb));
    return old;
  end if;

  select squad_id, jsonb_build_object('start', start_date, 'end', end_date)
    into v_squad_id, v_meta
  from public.date_proposals where id = new.date_proposal_id;

  insert into public.squad_events (squad_id, actor_id, kind, meta)
  values (v_squad_id, auth.uid(), 'date_vote', coalesce(v_meta, '{}'::jsonb));
  return new;
end;
$$;

drop trigger if exists trg_date_vote_event on public.date_proposal_votes;
create trigger trg_date_vote_event
  after insert or delete on public.date_proposal_votes
  for each row execute function public.log_date_vote_event();

-- Polls and their votes.
create or replace function public.log_poll_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    insert into public.squad_events (squad_id, actor_id, kind, meta)
    values (old.squad_id, auth.uid(), 'poll_deleted', jsonb_build_object('question', old.question));
    return old;
  end if;

  insert into public.squad_events (squad_id, actor_id, kind, meta)
  values (new.squad_id, auth.uid(), 'poll_created', jsonb_build_object('question', new.question));
  return new;
end;
$$;

drop trigger if exists trg_poll_event on public.polls;
create trigger trg_poll_event
  after insert or delete on public.polls
  for each row execute function public.log_poll_event();

create or replace function public.log_poll_vote_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_squad_id uuid;
  v_meta jsonb;
begin
  if tg_op = 'DELETE' then
    select p.squad_id, jsonb_build_object('question', p.question, 'label', po.label)
      into v_squad_id, v_meta
    from public.poll_options po
    join public.polls p on p.id = po.poll_id
    where po.id = old.poll_option_id;

    insert into public.squad_events (squad_id, actor_id, kind, meta)
    values (v_squad_id, auth.uid(), 'poll_vote', coalesce(v_meta, '{}'::jsonb));
    return old;
  end if;

  select p.squad_id, jsonb_build_object('question', p.question, 'label', po.label)
    into v_squad_id, v_meta
  from public.poll_options po
  join public.polls p on p.id = po.poll_id
  where po.id = new.poll_option_id;

  insert into public.squad_events (squad_id, actor_id, kind, meta)
  values (v_squad_id, auth.uid(), 'poll_vote', coalesce(v_meta, '{}'::jsonb));
  return new;
end;
$$;

drop trigger if exists trg_poll_vote_event on public.poll_votes;
create trigger trg_poll_vote_event
  after insert or delete on public.poll_votes
  for each row execute function public.log_poll_vote_event();

-- Publish the event table for realtime subscribers.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'squad_events'
    ) then
      execute 'alter publication supabase_realtime add table public.squad_events';
    end if;
  end if;
end $$;

-- ── Harden join_squad ───────────────────────────────────────────────────────
create or replace function public.join_squad(p_invite_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_squad_id uuid;
  v_member_count int;
  v_member_limit int;
  v_profile_id uuid := auth.uid();
begin
  if v_profile_id is null then
    raise exception 'Not authenticated';
  end if;

  select id, member_limit into v_squad_id, v_member_limit
  from public.squads
  where invite_code = p_invite_code;

  if v_squad_id is null then
    raise exception 'Squad not found';
  end if;

  select count(*) into v_member_count
  from public.squad_members
  where squad_id = v_squad_id;

  if v_member_count >= v_member_limit then
    raise exception 'Squad is full';
  end if;

  insert into public.profiles (id) values (v_profile_id) on conflict (id) do nothing;

  insert into public.squad_members (squad_id, profile_id, verified)
  values (v_squad_id, v_profile_id, false)
  on conflict (squad_id, profile_id) do nothing;

  return jsonb_build_object('id', v_squad_id::text);
end;
$$;

revoke execute on function public.join_squad(text) from public, anon;
grant execute on function public.join_squad(text) to authenticated;

-- ── Legacy JSONB backfill ───────────────────────────────────────────────────
-- Backfilled rows are historical; do not turn them into fresh activity events.
alter table public.polls disable trigger trg_poll_event;
alter table public.poll_votes disable trigger trg_poll_vote_event;
alter table public.date_proposals disable trigger trg_date_proposal_event;
alter table public.date_proposal_votes disable trigger trg_date_vote_event;

do $$
declare
  s record;
  p record;
  o record;
  v_poll_id uuid;
  v_option_id uuid;
  v_creator uuid;
  v_prop_id uuid;
  v_proposer uuid;
  v_member uuid;
begin
  for s in
    select * from public.squads
    where polls_json is not null or date_proposals_json is not null
  loop
    -- Polls
    if s.polls_json is not null
       and jsonb_typeof(s.polls_json) = 'array'
       and not exists (select 1 from public.polls where squad_id = s.id) then
      for p in select value from jsonb_array_elements(s.polls_json) loop
        v_creator := s.created_by;
        if (p.value ->> 'createdBy') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
          v_creator := (p.value ->> 'createdBy')::uuid;
        end if;

        v_poll_id := gen_random_uuid();
        insert into public.polls (id, squad_id, question, created_by)
        values (v_poll_id, s.id, coalesce(p.value ->> 'question', 'Untitled poll'), v_creator);

        for o in
          select value from jsonb_array_elements(coalesce(p.value -> 'options', '[]'::jsonb))
        loop
          v_option_id := gen_random_uuid();
          insert into public.poll_options (id, poll_id, label)
          values (v_option_id, v_poll_id, coalesce(o.value ->> 'label', 'Option'));

          for v_member in
            select (case
              when value ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              then value::uuid end)
            from jsonb_array_elements_text(coalesce(o.value -> 'votes', '[]'::jsonb)) as t(value)
          loop
            continue when v_member is null;
            insert into public.poll_votes (poll_option_id, member_id)
            select v_option_id, v_member
            where exists (
              select 1 from public.squad_members sm
              where sm.squad_id = s.id and sm.profile_id = v_member
            )
            on conflict do nothing;
          end loop;
        end loop;
      end loop;
    end if;

    -- Date proposals
    if s.date_proposals_json is not null
       and jsonb_typeof(s.date_proposals_json) = 'array'
       and not exists (select 1 from public.date_proposals where squad_id = s.id) then
      for p in select value from jsonb_array_elements(s.date_proposals_json) loop
        continue when (p.value ->> 'startDate') is null or (p.value ->> 'endDate') is null;
        continue when (p.value ->> 'startDate') !~ '^\d{4}-\d{2}-\d{2}$'
                   or (p.value ->> 'endDate') !~ '^\d{4}-\d{2}-\d{2}$';
        continue when (p.value ->> 'endDate')::date < (p.value ->> 'startDate')::date;

        v_proposer := s.created_by;
        if (p.value ->> 'proposedBy') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
          v_proposer := (p.value ->> 'proposedBy')::uuid;
        end if;

        v_prop_id := gen_random_uuid();
        insert into public.date_proposals (id, squad_id, start_date, end_date, proposed_by)
        values (
          v_prop_id, s.id,
          (p.value ->> 'startDate')::date,
          (p.value ->> 'endDate')::date,
          v_proposer
        );

        for v_member in
          select (case
            when value ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
            then value::uuid end)
          from jsonb_array_elements_text(coalesce(p.value -> 'votes', '[]'::jsonb)) as t(value)
        loop
          continue when v_member is null;
          insert into public.date_proposal_votes (date_proposal_id, member_id)
          select v_prop_id, v_member
          where exists (
            select 1 from public.squad_members sm
            where sm.squad_id = s.id and sm.profile_id = v_member
          )
          on conflict do nothing;
        end loop;
      end loop;
    end if;
  end loop;

  -- The normalized tables are authoritative now. Clearing the legacy blobs
  -- prevents deleted polls/proposals from reappearing through the fallback.
  update public.squads
     set polls_json = null,
         date_proposals_json = null
   where polls_json is not null or date_proposals_json is not null;
end $$;

alter table public.polls enable trigger trg_poll_event;
alter table public.poll_votes enable trigger trg_poll_vote_event;
alter table public.date_proposals enable trigger trg_date_proposal_event;
alter table public.date_proposal_votes enable trigger trg_date_vote_event;
