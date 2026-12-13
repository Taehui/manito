import { describe, expect, it } from 'vitest';
import { type Flow, flow, initialFlow, pendingRequest } from '../../src/teacher/flow';

const fresh = { id: 'p1', name: '이서연', honorific: '선생님', claimed: false };
const claimed = { ...fresh, id: 'p2', claimed: true };

function pick(p = fresh): Flow {
  return flow(flow(flow(initialFlow(null), { type: 'start' }), { type: 'select', player: p }), { type: 'confirmSelected' });
}

describe('교사 화면 흐름', () => {
  it('저장된 세션이 있으면 바로 공개 화면', () => {
    const s = { token: 't', playerId: 'p1', name: '이서연', honorific: '선생님' };
    expect(initialFlow(s)).toEqual({ screen: 'reveal', session: s });
    expect(initialFlow(null)).toEqual({ screen: 'home' });
  });

  it('처음: 이름 → 비밀번호 정하기 → 한 번 더 → 서버 확인 → 공개', () => {
    let f = pick();
    expect(f).toMatchObject({ screen: 'pin', mode: 'create' });
    f = flow(f, { type: 'pinEntered', pin: '1234' });
    expect(f).toMatchObject({ screen: 'pin', mode: 'confirm', first: '1234', busy: false });
    expect(pendingRequest(f, '1234')).toBeNull();
    f = flow(f, { type: 'pinEntered', pin: '1234' });
    expect(f).toMatchObject({ busy: true });
    expect(pendingRequest(f, '1234')).toEqual({ kind: 'claim', playerId: 'p1', pin: '1234' });
    // 기다리는 동안 다시 눌러도 무시한다.
    expect(flow(f, { type: 'pinEntered', pin: '9999' })).toBe(f);
    f = flow(f, { type: 'authOk', token: 'tok' });
    expect(f).toEqual({ screen: 'reveal', session: { token: 'tok', playerId: 'p1', name: '이서연', honorific: '선생님' } });
  });

  it('확인 번호가 다르면 처음부터 다시 정한다', () => {
    let f = flow(pick(), { type: 'pinEntered', pin: '1234' });
    f = flow(f, { type: 'pinEntered', pin: '4321' });
    expect(f).toMatchObject({ mode: 'create', first: '', error: { kind: 'mismatch' } });
  });

  it('이미 확인한 이름은 로그인, 틀리면 남은 횟수, 잠기면 입력을 막는다', () => {
    let f = pick(claimed);
    expect(f).toMatchObject({ mode: 'login' });
    f = flow(f, { type: 'pinEntered', pin: '0000' });
    expect(pendingRequest(f, '0000')).toEqual({ kind: 'login', playerId: 'p2', pin: '0000' });
    f = flow(f, { type: 'authFail', error: { kind: 'wrong', remaining: 4 } });
    expect(f).toMatchObject({ busy: false, mode: 'login', error: { kind: 'wrong', remaining: 4 } });
    f = flow(f, { type: 'pinEntered', pin: '0000' });
    f = flow(f, { type: 'authFail', error: { kind: 'locked', until: '2026-12-13T10:00:00Z' } });
    expect(flow(f, { type: 'pinEntered', pin: '1234' })).toBe(f);
  });

  it('그 사이 다른 기기에서 먼저 확인했으면 로그인으로 바꾼다', () => {
    let f = flow(flow(pick(), { type: 'pinEntered', pin: '1234' }), { type: 'pinEntered', pin: '1234' });
    f = flow(f, { type: 'authFail', error: { kind: 'taken' } });
    expect(f).toMatchObject({ mode: 'login', player: { claimed: true } });
  });

  it('뒤로: 확인 단계 → 정하기 → 이름 고르기 → 처음', () => {
    let f = flow(pick(), { type: 'pinEntered', pin: '1234' });
    f = flow(f, { type: 'back' });
    expect(f).toMatchObject({ screen: 'pin', mode: 'create' });
    f = flow(f, { type: 'back' });
    expect(f).toMatchObject({ screen: 'pick', selected: fresh });
    f = flow(f, { type: 'back' });
    expect(f).toEqual({ screen: 'home' });
  });

  it('나가기는 처음 화면', () => {
    const s = { token: 't', playerId: 'p1', name: '이서연', honorific: '선생님' };
    expect(flow(initialFlow(s), { type: 'logout' })).toEqual({ screen: 'home' });
  });
});
