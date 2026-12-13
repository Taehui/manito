import type { Session } from './flow';

const key = (game: string) => `manito:session:${game}`;

export function loadSession(game: string): Session | null {
  try {
    const raw = localStorage.getItem(key(game));
    if (!raw) return null;
    const s = JSON.parse(raw) as Partial<Session>;
    if (typeof s.token === 'string' && typeof s.playerId === 'string' && typeof s.name === 'string') {
      return { token: s.token, playerId: s.playerId, name: s.name, honorific: s.honorific ?? '선생님' };
    }
  } catch {
    // 저장소를 못 쓰는 브라우저면 매번 비밀번호로 들어온다.
  }
  return null;
}

export function saveSession(game: string, s: Session): void {
  try {
    localStorage.setItem(key(game), JSON.stringify(s));
  } catch {
    /* 무시 */
  }
}

export function clearSession(game: string): void {
  try {
    localStorage.removeItem(key(game));
  } catch {
    /* 무시 */
  }
}
