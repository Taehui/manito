import type { BoardPlayer } from '../api/client';

export interface Summary {
  total: number;
  claimed: number;
  opened: number;
  pending: number;
  locked: number;
  wishes: number;
}

export function summarize(players: BoardPlayer[]): Summary {
  const claimed = players.filter((p) => p.claimed_at).length;
  return {
    total: players.length,
    claimed,
    opened: players.filter((p) => p.opened_at).length,
    pending: players.length - claimed,
    locked: players.filter((p) => p.locked).length,
    wishes: players.filter((p) => p.has_wish).length,
  };
}

export type Tone = 'todo' | 'done' | 'warn';

export function statusOf(p: BoardPlayer): { label: string; tone: Tone } {
  if (p.locked) return { label: '잠김', tone: 'warn' };
  if (!p.claimed_at) return { label: '아직', tone: 'todo' };
  if (!p.opened_at) return { label: '비밀번호만', tone: 'done' };
  return { label: '확인함', tone: 'done' };
}

export function visible(players: BoardPlayer[], onlyPending: boolean, query: string): BoardPlayer[] {
  const q = query.trim();
  return players.filter((p) => (!onlyPending || !p.claimed_at || p.locked) && (!q || p.name.includes(q)));
}

const fmt = new Intl.DateTimeFormat('ko-KR', {
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: 'Asia/Seoul',
});

export function when(iso: string | null): string {
  if (!iso) return '';
  return fmt.format(new Date(iso));
}
