-- 운영자 화면의 "전체 초기화". 모든 기록(비밀번호, 로그인, 확인 시각, 잠금, 추첨 결과)을 지우고
-- 추첨 전으로 돌린다. 명단(이름, 호칭)과 사람 수는 건드리지 않는다.
-- 브라우저(anon)가 부를 수 있는 함수는 이제 아홉 개다.

create function public.admin_reset_game(p_game text, p_admin text)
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
  update public.players
     set ring_pos = null, pin_hash = null, session_hash = null,
         claimed_at = null, opened_at = null, fail_count = 0, locked_until = null
   where game_id = p_game;
  get diagnostics n = row_count;
  update public.games set phase = 'setup' where id = p_game;
  return jsonb_build_object('ok', true, 'cleared', n);
end;
$$;

revoke execute on function public.admin_reset_game(text, text) from public;
grant execute on function public.admin_reset_game(text, text) to anon, authenticated;
