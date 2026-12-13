// 브라우저가 부르는 아홉 함수. 응답은 여기서 한 번 파싱하고, 화면은 타입 있는 값만 받는다.

export type Phase = 'setup' | 'open';

export interface PublicPlayer {
  id: string;
  name: string;
  honorific: string;
  claimed: boolean;
}

export interface PublicGame {
  id: string;
  title: string;
  event_date: string;
  gift_note: string;
  phase: Phase;
}

export interface PublicState {
  game: PublicGame;
  players: PublicPlayer[];
}

export interface Manito {
  manito: { name: string; honorific: string; wish: string | null };
  my_wish: string | null;
}

export interface BoardPlayer {
  id: string;
  name: string;
  honorific: string;
  claimed_at: string | null;
  opened_at: string | null;
  has_wish: boolean;
  locked: boolean;
}

export interface Board {
  game: { id: string; title: string; event_date: string; phase: Phase };
  players: BoardPlayer[];
}

export interface RingMember {
  name: string;
  honorific: string;
  wish: string | null;
}

export interface StageRing {
  game: { id: string; title: string; event_date: string };
  ring: RingMember[];
}

export type ApiError =
  | 'no_game'
  | 'no_player'
  | 'bad_pin_format'
  | 'already_claimed'
  | 'not_claimed'
  | 'wrong_pin'
  | 'locked'
  | 'bad_session'
  | 'not_drawn'
  | 'too_long'
  | 'bad_admin'
  | 'too_few'
  | 'network';

export type Result<T> =
  ({ ok: true } & T) | { ok: false; error: ApiError; remaining?: number; locked_until?: string; my_wish?: string | null };

export interface ApiConfig {
  url: string;
  key: string;
}

export function configFromEnv(): ApiConfig {
  return {
    url: import.meta.env.VITE_SUPABASE_URL ?? '',
    key: import.meta.env.VITE_SUPABASE_ANON_KEY ?? '',
  };
}

const KNOWN_ERRORS = new Set<string>([
  'no_game',
  'no_player',
  'bad_pin_format',
  'already_claimed',
  'not_claimed',
  'wrong_pin',
  'locked',
  'bad_session',
  'not_drawn',
  'too_long',
  'bad_admin',
  'too_few',
]);

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const strOrNull = (v: unknown): string | null => (typeof v === 'string' ? v : null);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

function parseError(raw: Record<string, unknown>): Result<never> {
  const e = str(raw.error);
  const out: Result<never> = { ok: false, error: KNOWN_ERRORS.has(e) ? (e as ApiError) : 'network' };
  if (typeof raw.remaining === 'number') out.remaining = raw.remaining;
  if (typeof raw.locked_until === 'string') out.locked_until = raw.locked_until;
  if ('my_wish' in raw) out.my_wish = strOrNull(raw.my_wish);
  return out;
}

export const parse = {
  publicState(raw: Record<string, unknown>): PublicState {
    const g = isObj(raw.game) ? raw.game : {};
    return {
      game: {
        id: str(g.id),
        title: str(g.title),
        event_date: str(g.event_date),
        gift_note: str(g.gift_note),
        phase: g.phase === 'open' ? 'open' : 'setup',
      },
      players: arr(raw.players)
        .filter(isObj)
        .map((p) => ({
          id: str(p.id),
          name: str(p.name),
          honorific: str(p.honorific) || '선생님',
          claimed: p.claimed === true,
        })),
    };
  },
  token(raw: Record<string, unknown>): { token: string } {
    return { token: str(raw.token) };
  },
  manito(raw: Record<string, unknown>): Manito {
    const m = isObj(raw.manito) ? raw.manito : {};
    return {
      manito: { name: str(m.name), honorific: str(m.honorific) || '선생님', wish: strOrNull(m.wish) },
      my_wish: strOrNull(raw.my_wish),
    };
  },
  wish(raw: Record<string, unknown>): { wish: string | null } {
    return { wish: strOrNull(raw.wish) };
  },
  board(raw: Record<string, unknown>): Board {
    const g = isObj(raw.game) ? raw.game : {};
    return {
      game: { id: str(g.id), title: str(g.title), event_date: str(g.event_date), phase: g.phase === 'open' ? 'open' : 'setup' },
      players: arr(raw.players)
        .filter(isObj)
        .map((p) => ({
          id: str(p.id),
          name: str(p.name),
          honorific: str(p.honorific) || '선생님',
          claimed_at: strOrNull(p.claimed_at),
          opened_at: strOrNull(p.opened_at),
          has_wish: p.has_wish === true,
          locked: p.locked === true,
        })),
    };
  },
  draw(raw: Record<string, unknown>): { changed: boolean } {
    return { changed: raw.changed === true };
  },
  empty(): Record<string, never> {
    return {};
  },
  ring(raw: Record<string, unknown>): StageRing {
    const g = isObj(raw.game) ? raw.game : {};
    return {
      game: { id: str(g.id), title: str(g.title), event_date: str(g.event_date) },
      ring: arr(raw.ring)
        .filter(isObj)
        .map((p) => ({
          name: str(p.name),
          honorific: str(p.honorific) || '선생님',
          wish: strOrNull(p.wish),
        })),
    };
  },
};

export function createApi(cfg: ApiConfig = configFromEnv(), fetchImpl: typeof fetch = (...a) => fetch(...a)) {
  async function rpc<T>(fn: string, args: Record<string, unknown>, ok: (raw: Record<string, unknown>) => T): Promise<Result<T>> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json', apikey: cfg.key };
    if (cfg.key.startsWith('eyJ')) headers.Authorization = `Bearer ${cfg.key}`;
    let raw: unknown;
    try {
      const res = await fetchImpl(`${cfg.url}/rest/v1/rpc/${fn}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(args),
      });
      if (!res.ok) return { ok: false, error: 'network' };
      raw = await res.json();
    } catch {
      return { ok: false, error: 'network' };
    }
    if (!isObj(raw)) return { ok: false, error: 'network' };
    if (raw.ok !== true) return parseError(raw);
    return { ok: true, ...ok(raw) };
  }

  return {
    publicState: (game: string) => rpc('public_state', { p_game: game }, parse.publicState),
    claim: (game: string, player: string, pin: string) => rpc('claim', { p_game: game, p_player: player, p_pin: pin }, parse.token),
    login: (player: string, pin: string) => rpc('login', { p_player: player, p_pin: pin }, parse.token),
    myManito: (token: string) => rpc('my_manito', { p_token: token }, parse.manito),
    setWish: (token: string, text: string) => rpc('set_wish', { p_token: token, p_text: text }, parse.wish),
    adminBoard: (game: string, admin: string) => rpc('admin_board', { p_game: game, p_admin: admin }, parse.board),
    adminResetPlayer: (game: string, admin: string, player: string) =>
      rpc('admin_reset_player', { p_game: game, p_admin: admin, p_player: player }, parse.empty),
    adminDraw: (game: string, admin: string) => rpc('admin_draw', { p_game: game, p_admin: admin }, parse.draw),
    stageRing: (game: string, admin: string) => rpc('stage_ring', { p_game: game, p_admin: admin }, parse.ring),
  };
}

export type Api = ReturnType<typeof createApi>;

/** 주소의 ?g= 값, 없으면 기본 게임. */
export function gameFromUrl(search: string = location.search): string {
  const g = new URLSearchParams(search).get('g');
  if (g && /^[a-z0-9-]{2,32}$/.test(g)) return g;
  return import.meta.env.VITE_DEFAULT_GAME || 'main';
}
