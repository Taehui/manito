#!/usr/bin/env node
// 연습용 게임(demo)으로 전 과정을 돌려 본다. 배포한 데이터베이스나 로컬 데이터베이스 어디에나 쓸 수 있다.
//   node scripts/verify-live.mjs            # .env.local 의 로컬 Supabase
//   SUPABASE_URL=... VITE_SUPABASE_ANON_KEY=... SUPABASE_SERVICE_KEY=... node scripts/verify-live.mjs
// 끝나면 demo 게임을 초기화해 둔다. 실제 행사 게임은 건드리지 않는다.
import { readFileSync } from 'node:fs';

const env = { ...process.env };
try {
  for (const line of readFileSync(new URL('../.env.local', import.meta.url), 'utf8').split('\n')) {
    const m = /^([A-Z_]+)=(.*)$/.exec(line.trim());
    if (m && !env[m[1]]) env[m[1]] = m[2];
  }
} catch {
  /* 없어도 된다 */
}
const URL_ = env.SUPABASE_URL ?? env.VITE_SUPABASE_URL;
const ANON = env.VITE_SUPABASE_ANON_KEY;
const SERVICE = env.SUPABASE_SERVICE_KEY;
const GAME = 'demo';
const ADMIN = env.DEMO_ADMIN ?? 'demo';
if (!URL_ || !ANON || !SERVICE) {
  console.error('SUPABASE_URL, VITE_SUPABASE_ANON_KEY, SUPABASE_SERVICE_KEY 가 필요합니다.');
  process.exit(1);
}

let failures = 0;
function check(cond, label) {
  console.log(`${cond ? 'ok  ' : 'FAIL'} ${label}`);
  if (!cond) failures++;
}

async function call(key, fn, args) {
  const headers = { apikey: key, 'Content-Type': 'application/json' };
  if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`;
  const res = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: 'POST', headers, body: JSON.stringify(args) });
  return { status: res.status, body: await res.json().catch(() => null) };
}
async function table(key, t) {
  const headers = { apikey: key };
  if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`;
  return (await fetch(`${URL_}/rest/v1/${t}?select=*`, { headers })).status;
}

check((await table(ANON, 'players')) >= 400, '익명 키로 players를 읽을 수 없다');
check((await table(ANON, 'games')) >= 400, '익명 키로 games를 읽을 수 없다');

await call(SERVICE, 'svc_reset_game', { p_game: GAME });
const st = (await call(ANON, 'public_state', { p_game: GAME })).body;
check(st?.ok && st.players.length >= 3, `public_state: ${st?.players?.length}명`);

const draw = (await call(ANON, 'admin_draw', { p_game: GAME, p_admin: ADMIN })).body;
check(draw?.ok && draw.changed === true, '추첨');
const again = (await call(ANON, 'admin_draw', { p_game: GAME, p_admin: ADMIN })).body;
check(again?.ok && again.changed === false, '두 번째 추첨은 아무것도 바꾸지 않는다');

const [a, b] = st.players;
const ca = (await call(ANON, 'claim', { p_game: GAME, p_player: a.id, p_pin: '1234' })).body;
const cb = (await call(ANON, 'claim', { p_game: GAME, p_player: b.id, p_pin: '5678' })).body;
check(ca?.ok && cb?.ok, '두 사람이 처음 확인');
const ma = (await call(ANON, 'my_manito', { p_token: ca.token })).body;
check(ma?.ok && typeof ma.manito?.name === 'string' && ma.manito.name !== a.name, 'my_manito는 다른 한 사람');
check(!JSON.stringify(ma).includes('ring_pos'), 'my_manito에 ring_pos 없음');
const stolen = (await call(ANON, 'login', { p_player: b.id, p_pin: '1234' })).body;
check(stolen?.ok === false, 'A의 비밀번호로 B에 들어갈 수 없다');
const forged = (await call(ANON, 'my_manito', { p_token: '0'.repeat(64) })).body;
check(forged?.ok === false, '지어낸 토큰으로는 아무것도 얻지 못한다');
const board = (await call(ANON, 'admin_board', { p_game: GAME, p_admin: ADMIN })).body;
check(board?.ok && !JSON.stringify(board).includes('ring_pos'), 'admin_board에 추첨 결과 없음');
const t0 = performance.now();
await call(ANON, 'login', { p_player: a.id, p_pin: '1234' });
const ms = performance.now() - t0;
check(ms < 1000, `login 응답 ${ms.toFixed(0)}ms`);

await call(SERVICE, 'svc_reset_game', { p_game: GAME });
console.log(failures ? `\n${failures}개 실패` : '\n모두 통과. demo 게임을 초기화했습니다.');
process.exit(failures ? 1 : 0);
