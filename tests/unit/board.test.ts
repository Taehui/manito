import { describe, expect, it } from 'vitest';
import { statusOf, summarize, visible } from '../../src/admin/board';
import type { BoardPlayer } from '../../src/api/client';

const p = (name: string, o: Partial<BoardPlayer> = {}): BoardPlayer => ({
  id: name,
  name,
  honorific: '선생님',
  claimed_at: null,
  opened_at: null,
  has_wish: false,
  locked: false,
  ...o,
});
const rows = [
  p('김하늘', { claimed_at: '2026-12-16T01:00:00Z', opened_at: '2026-12-16T01:00:05Z', has_wish: true }),
  p('이서연', { claimed_at: '2026-12-16T02:00:00Z' }),
  p('박지우', { locked: true, claimed_at: '2026-12-16T03:00:00Z' }),
  p('최은별'),
];

describe('운영자 현황판', () => {
  it('요약', () => {
    expect(summarize(rows)).toEqual({ total: 4, claimed: 3, opened: 1, pending: 1, locked: 1, wishes: 1 });
  });
  it('상태 표시', () => {
    expect(rows.map((r) => statusOf(r).label)).toEqual(['확인함', '비밀번호만', '잠김', '아직']);
  });
  it('미확인만 보기는 아직 안 한 사람과 잠긴 사람', () => {
    expect(visible(rows, true, '').map((r) => r.name)).toEqual(['박지우', '최은별']);
    expect(visible(rows, false, '이').map((r) => r.name)).toEqual(['이서연']);
  });
});
