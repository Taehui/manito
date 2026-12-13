-- 마니또 데이터와 규칙.
-- 브라우저(anon)는 테이블을 직접 읽거나 쓸 수 없고, 아래 아홉 함수만 부른다.
-- 추첨 결과는 players.ring_pos 한 칸이다. ring_pos가 i인 사람은 (i+1) mod n인 사람에게 준다.

create extension if not exists pgcrypto with schema extensions;

create table public.games (
  id          text primary key check (id ~ '^[a-z0-9-]{2,32}$'),
  title       text not null,
  event_date  date not null,
  gift_note   text not null default '선물은 1만 원 안팎으로 준비해요',
  phase       text not null default 'setup' check (phase in ('setup', 'open')),
  admin_hash  text not null,
  created_at  timestamptz not null default now()
);

create table public.players (
  id            uuid primary key default gen_random_uuid(),
  game_id       text not null references public.games(id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 20),
  honorific     text not null default '선생님' check (char_length(honorific) between 1 and 10),
  ring_pos      int check (ring_pos >= 0),
  pin_hash      text,
  session_hash  text,
  wish          text check (wish is null or char_length(wish) <= 100),
  claimed_at    timestamptz,
  opened_at     timestamptz,
  fail_count    int not null default 0,
  locked_until  timestamptz,
  unique (game_id, name),
  constraint players_game_ring_unique unique (game_id, ring_pos) deferrable initially deferred
);

create index players_session_idx on public.players (session_hash) where session_hash is not null;

alter table public.games enable row level security;
alter table public.players enable row level security;
-- 정책은 두지 않는다. anon과 authenticated는 어떤 행도 볼 수 없다.

revoke all on table public.games, public.players from public, anon, authenticated;
grant all on table public.games, public.players to service_role;

-- ---------------------------------------------------------------------------
-- 공용 도우미: 응답은 언제나 jsonb {ok:true,...} 또는 {ok:false,error:'...'}.
-- 오류를 raise 하면 실패 횟수 갱신이 되돌려지므로 raise 대신 값으로 돌려준다.
-- ---------------------------------------------------------------------------

create function public.public_state(p_game text)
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
  if not found then
    return jsonb_build_object('ok', false, 'error', 'no_game');
  end if;
  return jsonb_build_object(
    'ok', true,
    'game', jsonb_build_object(
      'id', g.id, 'title', g.title, 'event_date', g.event_date,
      'gift_note', g.gift_note, 'phase', g.phase),
    'players', coalesce((
      select jsonb_agg(jsonb_build_object(
               'id', p.id, 'name', p.name, 'honorific', p.honorific,
               'claimed', p.pin_hash is not null)
             order by p.name)
      from public.players p where p.game_id = g.id), '[]'::jsonb));
end;
$$;

create function public.claim(p_game text, p_player uuid, p_pin text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_token text;
  v_id uuid;
begin
  if p_pin is null or p_pin !~ '^[0-9]{4}$' then
    return jsonb_build_object('ok', false, 'error', 'bad_pin_format');
  end if;
  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  update public.players
     set pin_hash = extensions.crypt(p_pin, extensions.gen_salt('bf')),
         session_hash = encode(extensions.digest(v_token, 'sha256'), 'hex'),
         claimed_at = now(),
         fail_count = 0,
         locked_until = null
   where id = p_player and game_id = p_game and pin_hash is null
  returning id into v_id;
  if v_id is null then
    if exists (select 1 from public.players where id = p_player and game_id = p_game) then
      return jsonb_build_object('ok', false, 'error', 'already_claimed');
    end if;
    return jsonb_build_object('ok', false, 'error', 'no_player');
  end if;
  return jsonb_build_object('ok', true, 'token', v_token);
end;
$$;

create function public.login(p_player uuid, p_pin text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  p public.players;
  v_token text;
  v_fails int;
begin
  select * into p from public.players where id = p_player for update;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'no_player');
  end if;
  if p.pin_hash is null then
    return jsonb_build_object('ok', false, 'error', 'not_claimed');
  end if;
  if p.locked_until is not null and p.locked_until > now() then
    return jsonb_build_object('ok', false, 'error', 'locked', 'locked_until', p.locked_until);
  end if;
  if p_pin is not null and p_pin ~ '^[0-9]{4}$'
     and extensions.crypt(p_pin, p.pin_hash) = p.pin_hash then
    v_token := encode(extensions.gen_random_bytes(32), 'hex');
    update public.players
       set session_hash = encode(extensions.digest(v_token, 'sha256'), 'hex'),
           fail_count = 0, locked_until = null
     where id = p.id;
    return jsonb_build_object('ok', true, 'token', v_token);
  end if;
  v_fails := p.fail_count + 1;
  if v_fails >= 5 then
    update public.players
       set fail_count = 0, locked_until = now() + interval '10 minutes'
     where id = p.id;
    return jsonb_build_object('ok', false, 'error', 'locked',
                              'locked_until', now() + interval '10 minutes');
  end if;
  update public.players set fail_count = v_fails where id = p.id;
  return jsonb_build_object('ok', false, 'error', 'wrong_pin', 'remaining', 5 - v_fails);
end;
$$;

create function public.my_manito(p_token text)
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
    return jsonb_build_object('ok', false, 'error', 'not_drawn', 'my_wish', me.wish);
  end if;
  select count(*) into n from public.players where game_id = me.game_id;
  select * into r from public.players
   where game_id = me.game_id and ring_pos = (me.ring_pos + 1) % n;
  update public.players set opened_at = coalesce(opened_at, now()) where id = me.id;
  return jsonb_build_object(
    'ok', true,
    'manito', jsonb_build_object('name', r.name, 'honorific', r.honorific, 'wish', r.wish),
    'my_wish', me.wish);
end;
$$;

create function public.set_wish(p_token text, p_text text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_wish text := nullif(btrim(coalesce(p_text, '')), '');
  v_id uuid;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('ok', false, 'error', 'bad_session');
  end if;
  if v_wish is not null and char_length(v_wish) > 100 then
    return jsonb_build_object('ok', false, 'error', 'too_long');
  end if;
  update public.players set wish = v_wish
   where session_hash = encode(extensions.digest(p_token, 'sha256'), 'hex')
  returning id into v_id;
  if v_id is null then
    return jsonb_build_object('ok', false, 'error', 'bad_session');
  end if;
  return jsonb_build_object('ok', true, 'wish', v_wish);
end;
$$;

-- ---------------------------------------------------------------------------
-- 운영자 함수. 운영자 암호를 매번 받아 games.admin_hash와 맞춘다.
-- ---------------------------------------------------------------------------

create function public.admin_board(p_game text, p_admin text)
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
               'has_wish', p.wish is not null,
               'locked', p.locked_until is not null and p.locked_until > now())
             order by p.name)
      from public.players p where p.game_id = g.id), '[]'::jsonb));
end;
$$;

create function public.admin_reset_player(p_game text, p_admin text, p_player uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  g public.games;
  v_id uuid;
begin
  select * into g from public.games where id = p_game;
  if not found or p_admin is null or extensions.crypt(p_admin, g.admin_hash) <> g.admin_hash then
    return jsonb_build_object('ok', false, 'error', 'bad_admin');
  end if;
  update public.players
     set pin_hash = null, session_hash = null, claimed_at = null, opened_at = null,
         fail_count = 0, locked_until = null
   where id = p_player and game_id = p_game
  returning id into v_id;
  if v_id is null then
    return jsonb_build_object('ok', false, 'error', 'no_player');
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

create function public.admin_draw(p_game text, p_admin text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  g public.games;
  n int;
begin
  select * into g from public.games where id = p_game for update;
  if not found or p_admin is null or extensions.crypt(p_admin, g.admin_hash) <> g.admin_hash then
    return jsonb_build_object('ok', false, 'error', 'bad_admin');
  end if;
  if g.phase = 'open' then
    return jsonb_build_object('ok', true, 'phase', 'open', 'changed', false);
  end if;
  select count(*) into n from public.players where game_id = p_game;
  if n < 3 then
    return jsonb_build_object('ok', false, 'error', 'too_few');
  end if;
  -- 균등한 무작위 고리: 암호학적 난수로 섞은 순서가 곧 ring_pos다.
  update public.players p set ring_pos = s.pos
    from (select id, (row_number() over (order by extensions.gen_random_bytes(16)) - 1)::int as pos
            from public.players where game_id = p_game) s
   where p.id = s.id;
  update public.games set phase = 'open' where id = p_game;
  return jsonb_build_object('ok', true, 'phase', 'open', 'changed', true);
end;
$$;

create function public.stage_ring(p_game text, p_admin text)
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
    'ring', (select jsonb_agg(jsonb_build_object('name', p.name, 'honorific', p.honorific, 'wish', p.wish)
                              order by p.ring_pos)
               from public.players p where p.game_id = g.id));
end;
$$;

-- ---------------------------------------------------------------------------
-- 운영 도구(service_role 전용). 명단 넣기 스크립트와 검사에서 쓴다. 브라우저는 못 부른다.
-- ---------------------------------------------------------------------------

create function public.svc_upsert_game(p_id text, p_title text, p_event_date date,
                                       p_gift_note text, p_admin text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  insert into public.games (id, title, event_date, gift_note, admin_hash)
  values (p_id, p_title, p_event_date,
          coalesce(p_gift_note, '선물은 1만 원 안팎으로 준비해요'),
          extensions.crypt(p_admin, extensions.gen_salt('bf', 8)))
  on conflict (id) do update
     set title = excluded.title, event_date = excluded.event_date,
         gift_note = excluded.gift_note, admin_hash = excluded.admin_hash;
  return jsonb_build_object('ok', true);
end;
$$;

create function public.svc_reset_game(p_game text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  update public.players
     set ring_pos = null, pin_hash = null, session_hash = null, wish = null,
         claimed_at = null, opened_at = null, fail_count = 0, locked_until = null
   where game_id = p_game;
  update public.games set phase = 'setup' where id = p_game;
  return jsonb_build_object('ok', true);
end;
$$;

-- ---------------------------------------------------------------------------
-- 실행 권한. anon은 아홉 함수만 실행할 수 있다.
-- ---------------------------------------------------------------------------

revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function
  public.public_state(text),
  public.claim(text, uuid, text),
  public.login(uuid, text),
  public.my_manito(text),
  public.set_wish(text, text),
  public.admin_board(text, text),
  public.admin_reset_player(text, text, uuid),
  public.admin_draw(text, text),
  public.stage_ring(text, text)
to anon, authenticated;

grant execute on function
  public.svc_upsert_game(text, text, date, text, text),
  public.svc_reset_game(text)
to service_role;
