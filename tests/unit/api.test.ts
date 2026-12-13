import { describe, expect, it, vi } from 'vitest';
import { createApi } from '../../src/api/client';

function fakeFetch(body: unknown, status = 200) {
  return vi.fn(async () => new Response(JSON.stringify(body), { status }));
}

describe('호출 모듈', () => {
  it('성공 응답을 타입 있는 값으로 바꾼다', async () => {
    const f = fakeFetch({ ok: true, manito: { name: '정다온', honorific: '선생님', wish: null, extra: 1 }, my_wish: '양말' });
    const api = createApi({ url: 'http://x', key: 'eyJabc' }, f as unknown as typeof fetch);
    const r = await api.myManito('t');
    expect(r).toEqual({ ok: true, manito: { name: '정다온', honorific: '선생님', wish: null }, my_wish: '양말' });
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('http://x/rest/v1/rpc/my_manito');
    expect(JSON.parse(init.body as string)).toEqual({ p_token: 't' });
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer eyJabc');
  });

  it('실패 응답과 네트워크 오류', async () => {
    const api = createApi(
      { url: 'http://x', key: 'sb_publishable_x' },
      fakeFetch({ ok: false, error: 'wrong_pin', remaining: 3 }) as unknown as typeof fetch,
    );
    expect(await api.login('p', '0000')).toEqual({ ok: false, error: 'wrong_pin', remaining: 3 });
    const down = createApi(
      { url: 'http://x', key: 'k' },
      vi.fn(async () => {
        throw new Error('offline');
      }) as unknown as typeof fetch,
    );
    expect(await down.publicState('demo')).toEqual({ ok: false, error: 'network' });
    const e500 = createApi({ url: 'http://x', key: 'k' }, fakeFetch({}, 500) as unknown as typeof fetch);
    expect(await e500.publicState('demo')).toEqual({ ok: false, error: 'network' });
  });
});
