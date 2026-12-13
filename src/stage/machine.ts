// 발표 화면의 상태. next와 back 두 사건만 받는 순수 함수다.
//   intro → ask(0) → drum(0) → reveal(0) → ask(1) → … → reveal(n-1) → finale
// k번째 차례에서는 ring[k]가 ring[(k+1) mod n]에게 준다.

export type StageState =
  { k: 'intro' } | { k: 'ask'; step: number } | { k: 'drum'; step: number } | { k: 'reveal'; step: number } | { k: 'finale' };

export const INTRO: StageState = { k: 'intro' };

/** 한 차례에 걸리는 예상 시간(초). 두근두근 2초 + 선물 건네기. */
export const SECONDS_PER_TURN = 45;
/** 두근두근 연출 길이(ms). 끝나면 저절로 공개된다. */
export const DRUM_MS = 2000;

export function next(s: StageState, n: number): StageState {
  switch (s.k) {
    case 'intro':
      return { k: 'ask', step: 0 };
    case 'ask':
      return { k: 'drum', step: s.step };
    case 'drum':
      return { k: 'reveal', step: s.step };
    case 'reveal':
      return s.step + 1 >= n ? { k: 'finale' } : { k: 'ask', step: s.step + 1 };
    case 'finale':
      return s;
  }
}

export function back(s: StageState, n: number): StageState {
  switch (s.k) {
    case 'intro':
      return s;
    case 'ask':
      return s.step === 0 ? INTRO : { k: 'reveal', step: s.step - 1 };
    case 'drum':
      return { k: 'ask', step: s.step };
    case 'reveal':
      // 두근두근은 저절로 지나가는 상태라 건너뛰고 질문으로 돌아간다.
      return { k: 'ask', step: s.step };
    case 'finale':
      return { k: 'reveal', step: n - 1 };
  }
}

/** 화면에 이름이 드러난 사람 수. 고리 순서 앞에서부터 이만큼만 이름을 쓴다. */
export function knownCount(s: StageState, n: number): number {
  switch (s.k) {
    case 'intro':
      return 0;
    case 'ask':
    case 'drum':
      return s.step + 1;
    case 'reveal':
      return Math.min(s.step + 2, n);
    case 'finale':
      return n;
  }
}

/** 아직 끝나지 않은 차례 수. */
export function remainingTurns(s: StageState, n: number): number {
  switch (s.k) {
    case 'intro':
      return n;
    case 'ask':
    case 'drum':
      return n - s.step;
    case 'reveal':
      return n - s.step - 1;
    case 'finale':
      return 0;
  }
}

export function remainingMinutes(s: StageState, n: number): number {
  return Math.ceil((remainingTurns(s, n) * SECONDS_PER_TURN) / 60);
}

export function isValid(s: unknown, n: number): s is StageState {
  if (typeof s !== 'object' || s === null) return false;
  const o = s as { k?: unknown; step?: unknown };
  if (o.k === 'intro' || o.k === 'finale') return true;
  if (o.k === 'ask' || o.k === 'drum' || o.k === 'reveal') {
    return typeof o.step === 'number' && Number.isInteger(o.step) && o.step >= 0 && o.step < n;
  }
  return false;
}
