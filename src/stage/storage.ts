import type { RingMember } from '../api/client';
import { INTRO, type StageState, isValid } from './machine';

export interface StageCache {
  game: string;
  title: string;
  eventDate: string;
  ring: RingMember[];
  state: StageState;
  fetchedAt: string;
}

const key = (game: string) => `manito:stage:${game}`;

export function loadStage(game: string): StageCache | null {
  try {
    const raw = localStorage.getItem(key(game));
    if (!raw) return null;
    const c = JSON.parse(raw) as Partial<StageCache>;
    if (!Array.isArray(c.ring) || c.ring.length < 3 || typeof c.title !== 'string') return null;
    const ring = c.ring.filter((m): m is RingMember => typeof m?.name === 'string');
    if (ring.length !== c.ring.length) return null;
    return {
      game,
      title: c.title,
      eventDate: typeof c.eventDate === 'string' ? c.eventDate : '2026-12-27',
      ring,
      state: isValid(c.state, ring.length) ? c.state : INTRO,
      fetchedAt: typeof c.fetchedAt === 'string' ? c.fetchedAt : '',
    };
  } catch {
    return null;
  }
}

export function saveStage(c: StageCache): void {
  try {
    localStorage.setItem(key(c.game), JSON.stringify(c));
  } catch {
    /* 저장하지 못해도 화면은 계속 간다 */
  }
}

export function clearStage(game: string): void {
  try {
    localStorage.removeItem(key(game));
  } catch {
    /* 무시 */
  }
}
