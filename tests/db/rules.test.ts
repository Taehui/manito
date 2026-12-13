import { afterAll, describe, expect, it } from 'vitest';
import type { Result } from '../../src/api/client';
import { ADMIN, ANON, SERVICE, api, dropGame, makeGame, rawRpc, rest, ringPositions } from './helpers';

const created: string[] = [];
async function game(id: string, n: number) {
  created.push(id);
  return makeGame(id, n);
}
afterAll(async () => {
  for (const id of created) await dropGame(id);
});

function ok<T>(r: Result<T>): asserts r is { ok: true } & T {
  if (!r.ok) throw new Error(`expected ok, got ${JSON.stringify(r)}`);
}

describe('anon 권한', () => {
  it('두 테이블을 읽을 수 없다', async () => {
    for (const t of ['games', 'players']) {
      const res = await rest(ANON, `${t}?select=*`);
      expect(res.status, t).toBe(401);
      const body = (await res.json()) as { code: string };
      expect(body.code).toBe('42501');
    }
  });

  it('두 테이블에 쓰거나 고치거나 지울 수 없다', async () => {
    const ins = await rest(ANON, 'players', { method: 'POST', body: JSON.stringify({ game_id: 'demo', name: '침입자' }) });
    expect(ins.status).toBe(401);
    const upd = await rest(ANON, 'games?id=eq.demo', { method: 'PATCH', body: JSON.stringify({ phase: 'open' }) });
    expect(upd.status).toBe(401);
    const del = await rest(ANON, 'players?game_id=eq.demo', { method: 'DELETE' });
    expect(del.status).toBe(401);
  });

  it('운영 도구 함수(svc_*)를 부를 수 없다', async () => {
    const r1 = await rawRpc(ANON, 'svc_reset_game', { p_game: 'demo' });
    expect(r1.status).toBe(401);
    const r2 = await rawRpc(ANON, 'svc_upsert_game', {
      p_id: 'evil',
      p_title: 'x',
      p_event_date: '2026-12-27',
      p_gift_note: null,
      p_admin: 'x',
    });
    expect(r2.status).toBe(401);
  });

  it('anon이 실행할 수 있는 함수는 정확히 아홉 개다', async () => {
    const res = await fetch(`${process.env.VITE_SUPABASE_URL ?? 'http://127.0.0.1:54321'}/rest/v1/`, {
      headers: { apikey: ANON, Authorization: `Bearer ${ANON}`, Accept: 'application/openapi+json' },
    });
    const spec = (await res.json()) as { paths: Record<string, unknown> };
    const rpcs = Object.keys(spec.paths)
      .filter((p) => p.startsWith('/rpc/'))
      .map((p) => p.slice(5))
      .sort();
    expect(rpcs).toEqual([
      'admin_board',
      'admin_draw',
      'admin_reset_game',
      'admin_reset_player',
      'claim',
      'login',
      'my_manito',
      'public_state',
      'stage_ring',
    ]);
    const tables = Object.keys(spec.paths).filter((p) => p !== '/' && !p.startsWith('/rpc/'));
    expect(tables).toEqual([]);
  });

  it('틀린 운영자 암호는 거절한다', async () => {
    const r = await api.adminBoard('demo', 'wrong');
    expect(r).toEqual({ ok: false, error: 'bad_admin' });
    const s = await api.stageRing('demo', 'wrong');
    expect(s).toEqual({ ok: false, error: 'bad_admin' });
  });
});

describe('추첨', () => {
  it('n이 3부터 60일 때 언제나 고리 하나다', async () => {
    for (let n = 3; n <= 60; n++) {
      const g = await game(`t-ring-${n}`, n);
      const r = await api.adminDraw(g.id, ADMIN);
      expect(r).toEqual({ ok: true, changed: true });
      const rows = await ringPositions(g.id);
      const pos = rows.map((p) => p.ring_pos).sort((a, b) => (a ?? -1) - (b ?? -1));
      // ring_pos가 0..n-1의 순열이면 i → (i+1) mod n 은 길이 n인 고리 하나다.
      expect(pos, `n=${n}`).toEqual(Array.from({ length: n }, (_, i) => i));
      const ring = await api.stageRing(g.id, ADMIN);
      ok(ring);
      if (n === 3) {
        const raw = await rawRpc(ANON, 'stage_ring', { p_game: g.id, p_admin: ADMIN });
        const members = (raw.body as { ring: Record<string, unknown>[] }).ring;
        for (const m of members) expect(Object.keys(m).sort()).toEqual(['honorific', 'name']);
      }
      expect(new Set(ring.ring.map((m) => m.name)).size).toBe(n);
      await dropGame(g.id);
    }
  });

  it('교사 함수만으로 따라가도 모두가 한 번 주고 한 번 받는 고리 하나다', async () => {
    const n = 9;
    const g = await game('t-chain', n);
    ok(await api.adminDraw(g.id, ADMIN));
    const st = await api.publicState(g.id);
    ok(st);
    const giverToReceiver = new Map<string, string>();
    for (const p of st.players) {
      const c = await api.claim(g.id, p.id, '1234');
      ok(c);
      const m = await api.myManito(c.token);
      ok(m);
      giverToReceiver.set(p.name, m.manito.name);
    }
    expect(giverToReceiver.size).toBe(n);
    expect(new Set(giverToReceiver.values()).size).toBe(n);
    for (const [a, b] of giverToReceiver) expect(a).not.toBe(b);
    let cur = st.players[0]!.name;
    const seen = new Set<string>();
    for (let i = 0; i < n; i++) {
      seen.add(cur);
      cur = giverToReceiver.get(cur)!;
    }
    expect(seen.size).toBe(n);
    expect(cur).toBe(st.players[0]!.name);
  });

  it('두 번 불러도 고리가 같다', async () => {
    const g = await game('t-idem', 12);
    expect(await api.adminDraw(g.id, ADMIN)).toEqual({ ok: true, changed: true });
    const first = await ringPositions(g.id);
    expect(await api.adminDraw(g.id, ADMIN)).toEqual({ ok: true, changed: false });
    const second = await ringPositions(g.id);
    expect(second).toEqual(first);
  });

  it('3명 미만이면 추첨하지 않는다', async () => {
    const g = await game('t-few', 2);
    expect(await api.adminDraw(g.id, ADMIN)).toEqual({ ok: false, error: 'too_few' });
  });

  it('고리 모양이 고르게 나온다 (n=4, 가능한 고리 6가지)', async () => {
    const g = await game('t-uniform', 4);
    const counts = new Map<string, number>();
    const trials = 360;
    for (let t = 0; t < trials; t++) {
      await rawRpc(SERVICE, 'svc_reset_game', { p_game: g.id });
      ok(await api.adminDraw(g.id, ADMIN));
      const rows = await ringPositions(g.id);
      const byPos = [...rows].sort((a, b) => a.ring_pos! - b.ring_pos!).map((r) => r.name);
      // 회전을 없애 사람00에서 시작하는 고리로 맞춘다.
      const start = byPos.indexOf('사람00');
      const key = [...byPos.slice(start), ...byPos.slice(0, start)].join('>');
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    expect(counts.size).toBe(6);
    // 기대값 60. 카이제곱(자유도 5) 20.5는 p≈0.001.
    const chi = [...counts.values()].reduce((s, c) => s + (c - 60) ** 2 / 60, 0);
    expect(chi).toBeLessThan(20.5);
  });
});

describe('교사 확인', () => {
  it('처음 확인, 같은 이름 두 번 확인은 거절, 재방문 로그인', async () => {
    const g = await game('t-claim', 5);
    ok(await api.adminDraw(g.id, ADMIN));
    const st = await api.publicState(g.id);
    ok(st);
    const p = st.players[0]!;
    expect(await api.claim(g.id, p.id, '12a4')).toEqual({ ok: false, error: 'bad_pin_format' });
    const c = await api.claim(g.id, p.id, '4321');
    ok(c);
    expect(c.token).toMatch(/^[0-9a-f]{64}$/);
    expect(await api.claim(g.id, p.id, '0000')).toEqual({ ok: false, error: 'already_claimed' });
    const st2 = await api.publicState(g.id);
    ok(st2);
    expect(st2.players.find((x) => x.id === p.id)?.claimed).toBe(true);
    const l = await api.login(p.id, '4321');
    ok(l);
    // 새 토큰이 나오면 이전 토큰은 더 이상 쓸 수 없다.
    expect(await api.myManito(c.token)).toEqual({ ok: false, error: 'bad_session' });
    ok(await api.myManito(l.token));
  });

  it('비밀번호를 5번 틀리면 10분 잠긴다', async () => {
    const g = await game('t-lock', 4);
    ok(await api.adminDraw(g.id, ADMIN));
    const st = await api.publicState(g.id);
    ok(st);
    const p = st.players[1]!;
    ok(await api.claim(g.id, p.id, '2468'));
    for (let i = 1; i <= 4; i++) {
      expect(await api.login(p.id, '1111')).toEqual({ ok: false, error: 'wrong_pin', remaining: 5 - i });
    }
    const fifth = await api.login(p.id, '1111');
    expect(fifth.ok).toBe(false);
    if (fifth.ok) return;
    expect(fifth.error).toBe('locked');
    const until = Date.parse(fifth.locked_until!);
    expect(until - Date.now()).toBeGreaterThan(9 * 60_000);
    expect(until - Date.now()).toBeLessThan(11 * 60_000);
    // 잠긴 동안에는 맞는 비밀번호도 거절한다.
    const right = await api.login(p.id, '2468');
    expect(right.ok).toBe(false);
    if (!right.ok) expect(right.error).toBe('locked');
    // 운영자가 초기화하면 잠금도 풀리고 다시 처음 확인할 수 있다.
    ok(await api.adminResetPlayer(g.id, ADMIN, p.id));
    ok(await api.claim(g.id, p.id, '1357'));
  });

  it('my_manito는 한 사람의 이름과 호칭만 돌려준다', async () => {
    const g = await game('t-one', 6);
    ok(await api.adminDraw(g.id, ADMIN));
    const st = await api.publicState(g.id);
    ok(st);
    const c = await api.claim(g.id, st.players[2]!.id, '1234');
    ok(c);
    const raw = await rawRpc(ANON, 'my_manito', { p_token: c.token });
    const body = raw.body as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual(['manito', 'ok']);
    expect(Object.keys(body.manito as object).sort()).toEqual(['honorific', 'name']);
    expect(raw.text).not.toContain('ring_pos');
    const others = st.players.map((p) => p.name).filter((n) => n !== (body.manito as { name: string }).name);
    for (const n of others) expect(raw.text).not.toContain(n);
  });

  it('추첨 전에는 마니또가 없다고 답한다', async () => {
    const g = await game('t-early', 4);
    const st = await api.publicState(g.id);
    ok(st);
    const c = await api.claim(g.id, st.players[0]!.id, '1234');
    ok(c);
    const m = await api.myManito(c.token);
    expect(m.ok).toBe(false);
    if (!m.ok) expect(m.error).toBe('not_drawn');
  });

  it('login 응답은 1초 안에 온다', async () => {
    const g = await game('t-perf', 4);
    const st = await api.publicState(g.id);
    ok(st);
    const p = st.players[0]!;
    ok(await api.claim(g.id, p.id, '1234'));
    const times: number[] = [];
    for (let i = 0; i < 5; i++) {
      const t0 = performance.now();
      ok(await api.login(p.id, '1234'));
      times.push(performance.now() - t0);
    }
    console.log('login ms', times.map((t) => t.toFixed(0)).join(', '));
    expect(Math.max(...times)).toBeLessThan(1000);
  });
});

describe('전체 초기화', () => {
  it('기록과 추첨 결과를 모두 지우고 명단은 그대로 둔다', async () => {
    const g = await game('t-wipe', 7);
    const roster = async () => {
      const res = await rest(SERVICE, `players?game_id=eq.${g.id}&select=id,name,honorific&order=name`);
      return (await res.json()) as { id: string; name: string; honorific: string }[];
    };
    // 호칭 하나를 바꿔 두어 그대로 남는지 본다.
    await rest(SERVICE, `players?game_id=eq.${g.id}&name=eq.사람03`, {
      method: 'PATCH',
      body: JSON.stringify({ honorific: '전도사님' }),
    });
    const before = await roster();
    ok(await api.adminDraw(g.id, ADMIN));
    const st = await api.publicState(g.id);
    ok(st);
    const c = await api.claim(g.id, st.players[0]!.id, '1234');
    ok(c);
    ok(await api.myManito(c.token));
    ok(await api.claim(g.id, st.players[1]!.id, '5678'));
    for (let i = 0; i < 5; i++) await api.login(st.players[1]!.id, '0000');

    expect(await api.adminResetGame(g.id, 'wrong')).toEqual({ ok: false, error: 'bad_admin' });
    expect(await api.adminResetGame('t-no-such-game', ADMIN)).toEqual({ ok: false, error: 'bad_admin' });
    const still = await api.adminBoard(g.id, ADMIN);
    ok(still);
    expect(still.game.phase).toBe('open');

    expect(await api.adminResetGame(g.id, ADMIN)).toEqual({ ok: true, cleared: 7 });

    const res = await rest(
      SERVICE,
      `players?game_id=eq.${g.id}&select=ring_pos,pin_hash,session_hash,claimed_at,opened_at,fail_count,locked_until`,
    );
    const rows = (await res.json()) as Record<string, unknown>[];
    expect(rows).toHaveLength(7);
    for (const r of rows) {
      expect(r).toEqual({
        ring_pos: null,
        pin_hash: null,
        session_hash: null,
        claimed_at: null,
        opened_at: null,
        fail_count: 0,
        locked_until: null,
      });
    }
    expect(await roster()).toEqual(before);
    expect(before.find((p) => p.name === '사람03')?.honorific).toBe('전도사님');
    const board = await api.adminBoard(g.id, ADMIN);
    ok(board);
    expect(board.game.phase).toBe('setup');
    expect(board.players).toHaveLength(7);
    // 이전 토큰은 더 이상 쓸 수 없고, 다시 처음부터 확인하고 추첨할 수 있다.
    expect(await api.myManito(c.token)).toEqual({ ok: false, error: 'bad_session' });
    ok(await api.claim(g.id, st.players[0]!.id, '4321'));
    expect(await api.adminDraw(g.id, ADMIN)).toEqual({ ok: true, changed: true });
  });
});

describe('운영자 화면 응답', () => {
  it('admin_board와 admin_draw 응답에 ring_pos와 받는 사람이 없다', async () => {
    const g = await game('t-board', 8);
    const draw = await rawRpc(ANON, 'admin_draw', { p_game: g.id, p_admin: ADMIN });
    expect(Object.keys(draw.body as object).sort()).toEqual(['changed', 'ok', 'phase']);
    const board = await rawRpc(ANON, 'admin_board', { p_game: g.id, p_admin: ADMIN });
    expect(board.text).not.toMatch(/ring_pos|receiver|manito|gives/);
    const body = board.body as { players: Record<string, unknown>[] };
    for (const p of body.players) {
      expect(Object.keys(p).sort()).toEqual(['claimed_at', 'honorific', 'id', 'locked', 'name', 'opened_at']);
    }
    // 이름순이다. 고리 순서가 드러나지 않는다.
    const names = body.players.map((p) => p.name as string);
    expect(names).toEqual([...names].sort());
    const reset = await rawRpc(ANON, 'admin_reset_player', { p_game: g.id, p_admin: ADMIN, p_player: body.players[0]!.id });
    expect(reset.body).toEqual({ ok: true });
  });

  it('public_state에 추첨 결과가 없다', async () => {
    const g = await game('t-public', 6);
    ok(await api.adminDraw(g.id, ADMIN));
    const raw = await rawRpc(ANON, 'public_state', { p_game: g.id });
    expect(raw.text).not.toMatch(/ring_pos|pin|session/);
  });
});
