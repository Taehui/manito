import { describe, expect, it } from 'vitest';
import { chosung, daysUntil, dday, groupBySurname, koDate, matchName, ordinal } from '../../src/lib/korean';

describe('한국어 도우미', () => {
  it('초성 검색', () => {
    expect(chosung('김하늘')).toBe('ㄱㅎㄴ');
    expect(matchName('김하늘', 'ㄱㅎ')).toBe(true);
    expect(matchName('김하늘', '하늘')).toBe(true);
    expect(matchName('김하늘', '이')).toBe(false);
    expect(matchName('김하늘', ' ')).toBe(true);
  });

  it('성씨 묶음: 둘 이상인 성은 묶고, 혼자인 성은 맨 끝 한 묶음', () => {
    const names = ['이서연', '김하늘', '박지우', '김다은', '오세린', '이하은', '권해솔'];
    const g = groupBySurname(names, (n) => n);
    expect(g.map((x) => x.label)).toEqual(['김씨', '이씨', '그 밖의 성씨']);
    expect(g[0]!.items).toEqual(['김다은', '김하늘']);
    expect(g[2]!.items).toEqual(['권해솔', '박지우', '오세린']);
  });

  it('순서 말', () => {
    expect(ordinal(1)).toBe('첫 번째');
    expect(ordinal(5)).toBe('다섯 번째');
    expect(ordinal(10)).toBe('열 번째');
    expect(ordinal(11)).toBe('열한 번째');
    expect(ordinal(20)).toBe('스무 번째');
    expect(ordinal(21)).toBe('스물한 번째');
    expect(ordinal(40)).toBe('마흔 번째');
    expect(ordinal(41)).toBe('마흔한 번째');
  });

  it('남은 날은 한국 시간 기준', () => {
    expect(daysUntil('2026-12-27', new Date('2026-12-13T03:00:00Z'))).toBe(14);
    // 한국 12월 14일 0시 30분(UTC 13일 15:30)이면 13일 남음.
    expect(daysUntil('2026-12-27', new Date('2026-12-13T15:30:00Z'))).toBe(13);
    expect(dday('2026-12-27', new Date('2026-12-27T01:00:00Z'))).toBe('D-DAY');
    expect(dday('2026-12-27', new Date('2026-12-29T01:00:00Z'))).toBe('끝');
  });

  it('날짜 표시는 일요일을 주일로', () => {
    expect(koDate('2026-12-27')).toBe('12월 27일(주일)');
    expect(koDate('2026-12-16')).toBe('12월 16일(수요일)');
  });
});
