const CHO = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];

/** 한글 음절의 초성만 뽑는다. '김하늘' → 'ㄱㅎㄴ'. */
export function chosung(text: string): string {
  let out = '';
  for (const ch of text) {
    const c = ch.charCodeAt(0) - 0xac00;
    out += c >= 0 && c < 11172 ? CHO[Math.floor(c / 588)] : ch;
  }
  return out;
}

const isChosungOnly = (q: string) => /^[ㄱ-ㅎ]+$/.test(q);

/** 이름 검색. 글자 일부 또는 초성으로 찾는다. */
export function matchName(name: string, query: string): boolean {
  const q = query.replace(/\s+/g, '');
  if (!q) return true;
  if (name.includes(q)) return true;
  return isChosungOnly(q) && chosung(name).includes(q);
}

export const sortKo = <T>(items: T[], key: (t: T) => string): T[] => [...items].sort((a, b) => key(a).localeCompare(key(b), 'ko'));

export interface Group<T> {
  key: string;
  label: string;
  items: T[];
}

/**
 * 성씨 묶음. 같은 성이 둘 이상이면 그 성으로 묶고, 혼자인 성은 '그 밖의 성씨'로 모은다.
 * 묶음 순서는 가나다, '그 밖의 성씨'는 맨 끝.
 */
export function groupBySurname<T>(items: T[], name: (t: T) => string): Group<T>[] {
  const sorted = sortKo(items, name);
  const by = new Map<string, T[]>();
  for (const it of sorted) {
    const s = name(it).slice(0, 1);
    const list = by.get(s);
    if (list) list.push(it);
    else by.set(s, [it]);
  }
  const groups: Group<T>[] = [];
  const rest: T[] = [];
  for (const [s, list] of by) {
    if (list.length >= 2) groups.push({ key: s, label: `${s}씨`, items: list });
    else rest.push(...list);
  }
  if (rest.length) groups.push({ key: '_rest', label: '그 밖의 성씨', items: rest });
  return groups;
}

const NATIVE_ONES = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉'];
const NATIVE_TENS = ['', '열', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔'];

/** 1 → '첫 번째', 20 → '스무 번째', 21 → '스물한 번째'. */
export function ordinal(n: number): string {
  if (n === 1) return '첫 번째';
  if (n === 20) return '스무 번째';
  if (n >= 1 && n < 100) {
    const t = Math.floor(n / 10);
    const o = n % 10;
    return `${NATIVE_TENS[t]}${NATIVE_ONES[o]} 번째`;
  }
  return `${n}번째`;
}

/** 오늘(한국 시간)부터 날짜까지 남은 날. 지났으면 음수. */
export function daysUntil(isoDate: string, now: Date = new Date()): number {
  const kst = new Date(now.getTime() + 9 * 3600_000);
  const today = Date.UTC(kst.getUTCFullYear(), kst.getUTCMonth(), kst.getUTCDate());
  const [y, m, d] = isoDate.split('-').map(Number);
  const target = Date.UTC(y ?? 2026, (m ?? 1) - 1, d ?? 1);
  return Math.round((target - today) / 86_400_000);
}

export function dday(isoDate: string, now?: Date): string {
  const n = daysUntil(isoDate, now);
  if (n > 0) return `D-${n}`;
  if (n === 0) return 'D-DAY';
  return '끝';
}

const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
/** '2026-12-27' → '12월 27일(주일)'. 일요일은 교회 말로 '주일'. */
export function koDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const wd = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, d ?? 1)).getUTCDay();
  return `${m}월 ${d}일(${wd === 0 ? '주일' : `${WEEK[wd]}요일`})`;
}

/** 받침이 있으면 true. 조사 고르기에 쓴다. */
export function hasBatchim(word: string): boolean {
  const last = word.charCodeAt(word.length - 1) - 0xac00;
  return last >= 0 && last < 11172 && last % 28 !== 0;
}
