-- VOYAQ 007: Keep profiles in sync with auth.users.
-- Every FK in the schema points at profiles(id), but nothing created the row
-- for users who signed up via auth -> FK violation (HTTP 409) on first create_squad.

create or replace function handle_new_user()
returns trigger
language plpgsql security definer
set search_path = public
as $$
begin
  insert into public.profiles (id)
  values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill existing users who signed up before this migration
insert into public.profiles (id)
select id from auth.users
on conflict (id) do nothing;

-- Re-issue create_squadran/join_squad with the profile upsert guard, so they
-- cannot FK-fail even if the trigger above is not present.
create or replace function create_squad(
  p_id text,
  p_name text,
  p_invite_code text,
  p_created_by uuid,
  p_member_limit int default 8
) returns jsonb
language plpgsql security definer
as $$
declare
  v_squad_id uuid;
  v_result jsonb;
begin
  begin
    v_squad_id := p_id::uuid;
  exception when others then
    v_squad_id := gen_random_uuid();
  end;

  insert into profiles (id) values (p_created_by) on conflict (id) do nothing;

  insert into squads (id, name, invite_code, created_by, member_limit)
  values (v_squad_id, p_name, p_invite_code, p_created_by, p_member_limit);

  insert into squad_members (squad_id, profile_id, verified)
  values (v_squad_id, p_created_by, true);

  select jsonb_build_object(
    'id', v_squad_id::text,
    'name', p_name,
    'invite_code', p_invite_code
  ) into v_result;

  return v_result;
end;
$$;

create or replace function join_squad(p_invite_code text)
returns jsonb
language plpgsql security definer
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
  from squads
  where invite_code = p_invite_code;

  if v_squad_id is null then
    raise exception 'Squad not found';
  end if;

  select count(*) into v_member_count
  from squad_members
  where squad_id = v_squad_id;

  if v_member_count >= v_member_limit then
    raise exception 'Squad is full';
  end if;

  insert into profiles (id) values (v_profile_id) on conflict (id) do nothing;

  insert into squad_members (squad_id, profile_id, verified)
  values (v_squad_id, v_profile_id, false)
  on conflict (squad_id, profile_id) do nothing;

  return jsonb_build_object('id', v_squad_id::text);
end;
$$;