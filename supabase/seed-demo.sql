-- 연습용 게임 'demo'. 가짜 이름 40명이다. 실제 교사 이름은 저장소에 두지 않는다.
-- 성씨 분포는 실제 명단처럼 김씨와 이씨가 많다(김 10, 이 7, 박 4, 최 3, 정 3, ...).
-- 운영자 암호는 'demo'. 언제든 `supabase db reset` 또는 svc_reset_game('demo')로 초기화한다.

insert into public.games (id, title, event_date, gift_note, admin_hash)
values ('demo', '2026 교사 마니또 (연습)', '2026-12-27', '선물은 1만 원 안팎으로 준비해요',
        extensions.crypt('demo', extensions.gen_salt('bf', 8)))
on conflict (id) do nothing;

insert into public.players (game_id, name, honorific)
select 'demo', n, case when n = '한소망' then '전도사님' else '선생님' end
from unnest(array[
  '김하늘', '김다은', '김서진', '김민지', '김예린', '김도윤', '김은혜', '김주원', '김가온', '김나래',
  '이서연', '이하은', '이준서', '이수아', '이지민', '이은솔', '이다인',
  '박지우', '박소율', '박현우', '박채원',
  '최은별', '최유나', '최민호',
  '정다온', '정예준', '정하람',
  '강믿음', '강시온',
  '조아라', '조은찬',
  '윤가람', '윤서하',
  '장보람', '임사랑', '한소망', '오세린', '서윤아', '신나래', '권해솔'
]) as n
on conflict (game_id, name) do nothing;
