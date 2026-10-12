-- VOYAQ 008: Harden RLS and the create_squad RPC.
--
-- H3 — create_squad was SECURITY DEFINER with no auth check, trusted the
--      caller-supplied p_created_by, and kept default PUBLIC EXECUTE (so anon
--      could create squads owned by arbitrary users).
-- H4 — squads INSERT only checked auth.role() = 'authenticated', so any
--      authenticated user could insert a row claiming created_by = someone else.
-- M1 — profiles SELECT let every authenticated user read every row, exposing
--      phone/username PII. The app only ever reads display_name/avatar_color
--      (embedded inside squad_members selects), so we narrow row visibility to
--      self + fellow squad members and restrict the exposed columns.

-- ── M1: membership helper (SECURITY DEFINER avoids RLS recursion) ──────────
-- True when the caller shares a squad with p_profile_id, or p_profile_id
-- created a squad the caller belongs to.
create or replace function public.shares_squad_with(p_profile_id uuid)
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select
    exists (
      select 1
      from public.squad_members mine
      join public.squad_members theirs on theirs.squad_id = mine.squad_id
      where mine.profile_id = auth.uid()
        and theirs.profile_id = p_profile_id
    )
    or exists (
      select 1
      from public.squads s
      join public.squad_members sm on sm.squad_id = s.id
      where s.created_by = p_profile_id
        and sm.profile_id = auth.uid()
    );
$$;

grant execute on function public.shares_squad_with(uuid) to authenticated;

-- ── M1: narrow profiles row visibility ────────────────────────────────────
drop policy if exists "Profiles are viewable by authenticated users" on public.profiles;
drop policy if exists "Profiles are viewable by self or squad members" on public.profiles;
create policy "Profiles are viewable by self or squad members"
  on public.profiles for select
  using (
    id = auth.uid()
    or public.shares_squad_with(id)
  );

-- Column-level hardening: the app never reads phone/username from the DB, so
-- anon loses all access and authenticated is limited to the columns the app
-- actually needs (id is required for FK joins, display_name/avatar_color for
-- the embedded squad_members select, avatar_initial/username/created_at are
-- kept in case of profile UI needs). Revoking from authenticated is required
-- too: grants are additive, so a table-level grant would defeat the columns.
revoke select on public.profiles from anon;
revoke select on public.profiles from authenticated;
grant select (id, username, display_name, avatar_initial, avatar_color, created_at)
  on public.profiles to authenticated;

-- ── H4: bind squads.created_by to the caller ──────────────────────────────
drop policy if exists "Authenticated users can create squads" on public.squads;
create policy "Authenticated users can create squads"
  on public.squads for insert
  with check (auth.role() = 'authenticated' and created_by = auth.uid());

-- ── H3: secure create_squad ───────────────────────────────────────────────
create or replace function public.create_squad(
  p_id text,
  p_name text,
  p_invite_code text,
  p_created_by uuid,
  p_member_limit int default 8
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_squad_id uuid;
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Not authenticated';
  end if;

  -- Never trust the caller-supplied owner; bind it to the authenticated user
  -- so a caller cannot create a squad owned by someone else.
  p_created_by := v_uid;

  begin
    v_squad_id := p_id::uuid;
  exception when others then
    v_squad_id := gen_random_uuid();
  end;

  insert into public.profiles (id) values (p_created_by) on conflict (id) do nothing;

  insert into public.squads (id, name, invite_code, created_by, member_limit)
  values (v_squad_id, p_name, p_invite_code, p_created_by, p_member_limit);

  insert into public.squad_members (squad_id, profile_id, verified)
  values (v_squad_id, p_created_by, true);

  return jsonb_build_object(
    'id', v_squad_id::text,
    'name', p_name,
    'invite_code', p_invite_code
  );
end;
$$;

-- The RPC is only callable by authenticated users (default PUBLIC EXECUTE
-- allowed anon to invoke it).
revoke execute on function public.create_squad(text, text, text, uuid, int) from public, anon;
grant execute on function public.create_squad(text, text, text, uuid, int) to authenticated;
