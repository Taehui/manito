import { describe, expect, it } from 'vitest';
import { INTRO, type StageState, back, isValid, knownCount, next, remainingMinutes, remainingTurns } from '../../src/stage/machine';

function runAll(n: number): StageState[] {
  const seen: StageState[] = [INTRO];
  let s: StageState = INTRO;
  while (s.k !== 'finale') {
    s = next(s, n);
    seen.push(s);
  }
  return seen;
}

describe('발표 상태 함수', () => {
  it.each([3, 4, 12, 40, 41, 60])('n=%i 이면 공개가 정확히 n번이고 마지막은 finale', (n) => {
    const all = runAll(n);
    expect(all.filter((s) => s.k === 'reveal')).toHaveLength(n);
    expect(all.filter((s) => s.k === 'ask')).toHaveLength(n);
    expect(all.filter((s) => s.k === 'drum')).toHaveLength(n);
    expect(all.at(-1)).toEqual({ k: 'finale' });
    expect(next({ k: 'finale' }, n)).toEqual({ k: 'finale' });
  });

  it('차례 순서: k번째 공개 다음은 k+1번째 질문', () => {
    const all = runAll(5);
    const reveals = all.filter((s): s is { k: 'reveal'; step: number } => s.k === 'reveal').map((s) => s.step);
    expect(reveals).toEqual([0, 1, 2, 3, 4]);
  });

  it('back은 직전 상태로 돌아간다 (두근두근은 건너뛴다)', () => {
    const n = 6;
    const all = runAll(n);
    for (let i = 1; i < all.length; i++) {
      const prev = all[i - 1]!;
      const cur = all[i]!;
      const expected = cur.k === 'reveal' ? { k: 'ask', step: cur.step } : prev;
      expect(back(cur, n), JSON.stringify(cur)).toEqual(expected);
    }
    expect(back(INTRO, n)).toEqual(INTRO);
  });

  it('드러난 사람 수는 공개할 때만 하나씩 는다', () => {
    const n = 4;
    expect(knownCount(INTRO, n)).toBe(0);
    expect(knownCount({ k: 'ask', step: 0 }, n)).toBe(1);
    expect(knownCount({ k: 'drum', step: 0 }, n)).toBe(1);
    expect(knownCount({ k: 'reveal', step: 0 }, n)).toBe(2);
    expect(knownCount({ k: 'ask', step: 1 }, n)).toBe(2);
    expect(knownCount({ k: 'reveal', step: 3 }, n)).toBe(4);
    expect(knownCount({ k: 'finale' }, n)).toBe(4);
  });

  it('남은 인원과 예상 시간(한 차례 45초)', () => {
    expect(remainingTurns(INTRO, 40)).toBe(40);
    expect(remainingMinutes(INTRO, 40)).toBe(30);
    expect(remainingTurns({ k: 'ask', step: 4 }, 40)).toBe(36);
    expect(remainingTurns({ k: 'reveal', step: 4 }, 40)).toBe(35);
    expect(remainingMinutes({ k: 'reveal', step: 39 }, 40)).toBe(0);
  });

  it('저장된 상태를 검사해서 재개한다', () => {
    expect(isValid({ k: 'ask', step: 3 }, 40)).toBe(true);
    expect(isValid({ k: 'reveal', step: 40 }, 40)).toBe(false);
    expect(isValid({ k: 'drum' }, 40)).toBe(false);
    expect(isValid({ k: 'finale' }, 40)).toBe(true);
    expect(isValid(null, 40)).toBe(false);
    expect(isValid(JSON.parse(JSON.stringify({ k: 'ask', step: 7 })), 40)).toBe(true);
  });
});
