import { readFileSync } from 'node:fs';
import { createApi } from '../../src/api/client';

function loadEnv(): Record<string, string> {
  const out: Record<string, string> = {};
  try {
    for (const line of readFileSync(new URL('../../.env.local', import.meta.url), 'utf8').split('\n')) {
      const m = /^([A-Z_]+)=(.*)$/.exec(line.trim());
      if (m?.[1]) out[m[1]] = m[2] ?? '';
    }
  } catch {
    // 없으면 환경 변수만 쓴다.
  }
  return { ...out, ...(process.env as Record<string, string>) };
}

export const env = loadEnv();
export const URL_ = env.VITE_SUPABASE_URL ?? 'http://127.0.0.1:54321';
export const ANON = env.VITE_SUPABASE_ANON_KEY ?? '';
export const SERVICE = env.SUPABASE_SERVICE_KEY ?? '';

if (!ANON || !SERVICE) throw new Error('.env.local 이 없습니다. `pnpm env:local` 을 먼저 실행하세요.');

export const api = createApi({ url: URL_, key: ANON });

export async function rest(key: string, path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${URL_}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
      ...(init.headers ?? {}),
    },
  });
}

export async function rawRpc(
  key: string,
  fn: string,
  args: Record<string, unknown>,
): Promise<{ status: number; body: unknown; text: string }> {
  const res = await rest(key, `rpc/${fn}`, { method: 'POST', body: JSON.stringify(args) });
  const text = await res.text();
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }
  return { status: res.status, body, text };
}

export const ADMIN = 'test-admin';

/** n명짜리 검사용 게임을 새로 만든다. 이미 있으면 지우고 다시 만든다. */
export async function makeGame(id: string, n: number): Promise<{ id: string; names: string[] }> {
  await rest(SERVICE, `games?id=eq.${id}`, { method: 'DELETE' });
  const g = await rawRpc(SERVICE, 'svc_upsert_game', {
    p_id: id,
    p_title: `검사 ${id}`,
    p_event_date: '2026-12-27',
    p_gift_note: null,
    p_admin: ADMIN,
  });
  if (g.status !== 200) throw new Error(`svc_upsert_game 실패: ${g.text}`);
  const names = Array.from({ length: n }, (_, i) => `사람${String(i).padStart(2, '0')}`);
  const res = await rest(SERVICE, 'players', {
    method: 'POST',
    body: JSON.stringify(names.map((name) => ({ game_id: id, name }))),
  });
  if (res.status !== 201) throw new Error(`players 넣기 실패: ${await res.text()}`);
  return { id, names };
}

export async function ringPositions(game: string): Promise<{ id: string; name: string; ring_pos: number | null }[]> {
  const res = await rest(SERVICE, `players?game_id=eq.${game}&select=id,name,ring_pos&order=name`);
  return (await res.json()) as { id: string; name: string; ring_pos: number | null }[];
}

export async function dropGame(id: string): Promise<void> {
  await rest(SERVICE, `games?id=eq.${id}`, { method: 'DELETE' });
}
