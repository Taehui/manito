import { beforeEach, describe, expect, it } from 'vitest';
import { loadStage, saveStage } from '../../src/stage/storage';

const ring = Array.from({ length: 5 }, (_, i) => ({ name: `가${i}`, honorific: '선생님', wish: null }));

describe('발표 화면 저장', () => {
  beforeEach(() => localStorage.clear());

  it('저장한 차례에서 다시 시작한다', () => {
    saveStage({ game: 'demo', title: 't', eventDate: '2026-12-27', ring, state: { k: 'drum', step: 3 }, fetchedAt: 'x' });
    expect(loadStage('demo')?.state).toEqual({ k: 'drum', step: 3 });
    expect(loadStage('main')).toBeNull();
  });

  it('망가진 상태면 처음부터', () => {
    localStorage.setItem('manito:stage:demo', JSON.stringify({ title: 't', ring, state: { k: 'ask', step: 99 } }));
    expect(loadStage('demo')?.state).toEqual({ k: 'intro' });
    localStorage.setItem('manito:stage:demo', '{not json');
    expect(loadStage('demo')).toBeNull();
  });
});
