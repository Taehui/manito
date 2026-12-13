-- 교사가 남기던 한 줄 메모 기능을 없앤다. 브라우저(anon)가 부를 수 있는 함수는 이제 여덟 개다.

drop function public.set_wish(text, text);

create or replace function public.my_manito(p_token text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me public.players;
  g public.games;
  r public.players;
  n int;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('ok', false, 'error', 'bad_session');
  end if;
  select * into me from public.players
   where session_hash = encode(extensions.digest(p_token, 'sha256'), 'hex');
  if not found then
    return jsonb_build_object('ok', false, 'error', 'bad_session');
  end if;
  select * into g from public.games where id = me.game_id;
  if g.phase <> 'open' or me.ring_pos is null then
    return jsonb_build_object('ok', false, 'error', 'not_drawn');
  end if;
  select count(*) into n from public.players where game_id = me.game_id;
  select * into r from public.players
   where game_id = me.game_id and ring_pos = (me.ring_pos + 1) % n;
  update public.players set opened_at = coalesce(opened_at, now()) where id = me.id;
  return jsonb_build_object(
    'ok', true,
    'manito', jsonb_build_object('name', r.name, 'honorific', r.honorific));
end;
$$;

create or replace function public.admin_board(p_game text, p_admin text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  g public.games;
begin
  select * into g from public.games where id = p_game;
  if not found or p_admin is null or extensions.crypt(p_admin, g.admin_hash) <> g.admin_hash then
    return jsonb_build_object('ok', false, 'error', 'bad_admin');
  end if;
  return jsonb_build_object(
    'ok', true,
    'game', jsonb_build_object('id', g.id, 'title', g.title, 'event_date', g.event_date, 'phase', g.phase),
    'players', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', p.id, 'name', p.name, 'honorific', p.honorific,
               'claimed_at', p.claimed_at, 'opened_at', p.opened_at,
               'locked', p.locked_until is not null and p.locked_until > now())
             order by p.name)
      from public.players p where p.game_id = g.id), '[]'::jsonb));
end;
$$;

create or replace function public.stage_ring(p_game text, p_admin text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  g public.games;
begin
  select * into g from public.games where id = p_game;
  if not found or p_admin is null or extensions.crypt(p_admin, g.admin_hash) <> g.admin_hash then
    return jsonb_build_object('ok', false, 'error', 'bad_admin');
  end if;
  if g.phase <> 'open' then
    return jsonb_build_object('ok', false, 'error', 'not_drawn');
  end if;
  return jsonb_build_object(
    'ok', true,
    'game', jsonb_build_object('id', g.id, 'title', g.title, 'event_date', g.event_date),
    'ring', (select jsonb_agg(jsonb_build_object('name', p.name, 'honorific', p.honorific)
                              order by p.ring_pos)
               from public.players p where p.game_id = g.id));
end;
$$;

create or replace function public.svc_reset_game(p_game text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  update public.players
     set ring_pos = null, pin_hash = null, session_hash = null,
         claimed_at = null, opened_at = null, fail_count = 0, locked_until = null
   where game_id = p_game;
  update public.games set phase = 'setup' where id = p_game;
  return jsonb_build_object('ok', true);
end;
$$;

-- 함수 본문이 더는 이 칸을 읽지 않으므로 마지막에 지운다.
alter table public.players drop column wish;

-- 실행 권한. create or replace는 기존 권한을 그대로 두지만, 같은 상태를 다시 못 박아 둔다.
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function
  public.public_state(text),
  public.claim(text, uuid, text),
  public.login(uuid, text),
  public.my_manito(text),
  public.admin_board(text, text),
  public.admin_reset_player(text, text, uuid),
  public.admin_draw(text, text),
  public.stage_ring(text, text)
to anon, authenticated;

grant execute on function
  public.svc_upsert_game(text, text, date, text, text),
  public.svc_reset_game(text)
to service_role;
