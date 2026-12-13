#!/usr/bin/env node
// 명단 파일을 읽어 한 게임에 참여자를 넣는다. service 키로 데이터베이스에 직접 쓴다.
// 실제 이름은 저장소에 두지 않는다. 명단 파일은 저장소 밖(또는 git이 무시하는 roster.local.txt)에 둔다.
//
//   node scripts/load-roster.mjs --game main --file roster.local.txt \
//     [--title "2026 교사 마니또"] [--date 2026-12-27] [--gift "선물은 1만 원 안팎으로 준비해요"] \
//     [--admin-password '...'] [--replace] [--dry-run]
//
// 명단 파일: 한 줄에 한 명. `이름` 또는 `이름<TAB>호칭`(호칭 기본값 선생님). 빈 줄과 #로 시작하는 줄은 건너뛴다.
// --admin-password 를 주면 게임을 만들거나(이미 있으면 제목·날짜·암호를 고친다) 한다.
// --replace 를 주면 파일에 없는 참여자를 지운다. 추첨이 끝난 게임(phase=open)은 바꾸지 않는다.
// 접속 정보: 환경 변수 SUPABASE_URL, SUPABASE_SERVICE_KEY (없으면 .env.local 에서 읽는다).
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';

const { values: opt } = parseArgs({
  options: {
    game: { type: 'string' },
    file: { type: 'string' },
    title: { type: 'string', default: '2026 교사 마니또' },
    date: { type: 'string', default: '2026-12-27' },
    gift: { type: 'string', default: '선물은 1만 원 안팎으로 준비해요' },
    'admin-password': { type: 'string' },
    replace: { type: 'boolean', default: false },
    'dry-run': { type: 'boolean', default: false },
  },
});

function fail(msg) {
  console.error(msg);
  process.exit(1);
}

if (!opt.game || !/^[a-z0-9-]{2,32}$/.test(opt.game)) fail('--game <id> 가 필요합니다 (영문 소문자, 숫자, -).');
if (!opt.file) fail('--file <명단 파일> 이 필요합니다.');

function parseRoster(text) {
  const out = [];
  const seen = new Set();
  text.split(/\r?\n/).forEach((line, i) => {
    const t = line.trim();
    if (!t || t.startsWith('#')) return;
    const [rawName, rawHon] = line.split('\t');
    const name = (rawName ?? '').trim();
    const honorific = (rawHon ?? '').trim() || '선생님';
    if (!name || name.length > 20) fail(`${i + 1}번째 줄의 이름이 비었거나 너무 깁니다.`);
    if (honorific.length > 10) fail(`${i + 1}번째 줄의 호칭이 너무 깁니다.`);
    if (seen.has(name)) fail(`${i + 1}번째 줄: 같은 이름이 두 번 있습니다.`);
    seen.add(name);
    out.push({ name, honorific });
  });
  return out;
}

function loadEnv() {
  const env = { ...process.env };
  try {
    for (const line of readFileSync(new URL('../.env.local', import.meta.url), 'utf8').split('\n')) {
      const m = /^([A-Z_]+)=(.*)$/.exec(line.trim());
      if (m && !env[m[1]]) env[m[1]] = m[2];
    }
  } catch {
    /* 없어도 된다 */
  }
  return env;
}

const env = loadEnv();
const URL_ = env.SUPABASE_URL;
const KEY = env.SUPABASE_SERVICE_KEY;
if (!URL_ || !KEY) fail('SUPABASE_URL 과 SUPABASE_SERVICE_KEY 가 필요합니다.');

async function rest(path, init = {}) {
  const headers = {
    apikey: KEY,
    'Content-Type': 'application/json',
    Prefer: 'return=representation',
    ...(init.headers ?? {}),
  };
  if (KEY.startsWith('eyJ')) headers.Authorization = `Bearer ${KEY}`;
  const res = await fetch(`${URL_}/rest/v1/${path}`, { ...init, headers });
  const text = await res.text();
  if (!res.ok) fail(`${init.method ?? 'GET'} ${path} 실패 (${res.status}): ${text}`);
  return text ? JSON.parse(text) : null;
}

const roster = parseRoster(readFileSync(opt.file, 'utf8'));
if (roster.length < 3) fail('3명 이상이어야 추첨할 수 있습니다.');
const special = roster.filter((r) => r.honorific !== '선생님').length;
console.log(`명단 ${roster.length}명 (선생님 아닌 호칭 ${special}명)`);

if (opt['dry-run']) {
  console.log('--dry-run: 데이터베이스는 바꾸지 않았습니다.');
  process.exit(0);
}

if (opt['admin-password']) {
  await rest('rpc/svc_upsert_game', {
    method: 'POST',
    body: JSON.stringify({
      p_id: opt.game,
      p_title: opt.title,
      p_event_date: opt.date,
      p_gift_note: opt.gift,
      p_admin: opt['admin-password'],
    }),
  });
  console.log(`게임 ${opt.game} 을(를) 만들거나 고쳤습니다.`);
}

const games = await rest(`games?id=eq.${opt.game}&select=id,phase`);
if (!games.length) fail(`게임 ${opt.game} 이 없습니다. --admin-password 를 주어 만드세요.`);
if (games[0].phase === 'open') fail(`게임 ${opt.game} 은 이미 추첨했습니다. 명단을 바꾸지 않습니다.`);

await rest('players?on_conflict=game_id,name', {
  method: 'POST',
  headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
  body: JSON.stringify(roster.map((r) => ({ game_id: opt.game, name: r.name, honorific: r.honorific }))),
});

if (opt.replace) {
  const existing = await rest(`players?game_id=eq.${opt.game}&select=id,name`);
  const keep = new Set(roster.map((r) => r.name));
  const drop = existing.filter((p) => !keep.has(p.name));
  for (const p of drop) await rest(`players?id=eq.${p.id}`, { method: 'DELETE' });
  if (drop.length) console.log(`명단에 없는 ${drop.length}명을 지웠습니다.`);
}

const after = await rest(`players?game_id=eq.${opt.game}&select=id`);
console.log(`게임 ${opt.game}: 참여자 ${after.length}명`);
