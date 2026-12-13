// 교사 화면 흐름. 순수 함수라 화면 없이 검사할 수 있다.
// home → pick → pin(create → confirm | login) → reveal

export interface Session {
  token: string;
  playerId: string;
  name: string;
  honorific: string;
}

export interface Picked {
  id: string;
  name: string;
  honorific: string;
  claimed: boolean;
}

export type PinMode = 'create' | 'confirm' | 'login';

export type PinError =
  { kind: 'mismatch' } | { kind: 'wrong'; remaining: number } | { kind: 'locked'; until: string } | { kind: 'taken' } | { kind: 'network' };

export type Flow =
  | { screen: 'home' }
  | { screen: 'pick'; selected: Picked | null }
  | { screen: 'pin'; player: Picked; mode: PinMode; first: string; busy: boolean; error: PinError | null }
  | { screen: 'reveal'; session: Session };

export type FlowEvent =
  | { type: 'start' }
  | { type: 'select'; player: Picked }
  | { type: 'unselect' }
  | { type: 'confirmSelected' }
  | { type: 'pinEntered'; pin: string }
  | { type: 'authOk'; token: string }
  | { type: 'authFail'; error: PinError }
  | { type: 'back' }
  | { type: 'resume'; session: Session }
  | { type: 'logout' };

export const initialFlow = (session: Session | null): Flow => (session ? { screen: 'reveal', session } : { screen: 'home' });

/** pinEntered 뒤에 서버에 무엇을 보낼지. 상태가 busy일 때만 뜻이 있다. */
export function pendingRequest(f: Flow, pin: string): { kind: 'claim' | 'login'; playerId: string; pin: string } | null {
  if (f.screen !== 'pin' || !f.busy) return null;
  return { kind: f.mode === 'login' ? 'login' : 'claim', playerId: f.player.id, pin };
}

export function flow(f: Flow, e: FlowEvent): Flow {
  switch (e.type) {
    case 'start':
      return f.screen === 'home' ? { screen: 'pick', selected: null } : f;
    case 'resume':
      return { screen: 'reveal', session: e.session };
    case 'logout':
      return { screen: 'home' };
    case 'select':
      return f.screen === 'pick' ? { screen: 'pick', selected: e.player } : f;
    case 'unselect':
      return f.screen === 'pick' ? { screen: 'pick', selected: null } : f;
    case 'confirmSelected':
      if (f.screen !== 'pick' || !f.selected) return f;
      return {
        screen: 'pin',
        player: f.selected,
        mode: f.selected.claimed ? 'login' : 'create',
        first: '',
        busy: false,
        error: null,
      };
    case 'pinEntered': {
      if (f.screen !== 'pin' || f.busy || !/^\d{4}$/.test(e.pin)) return f;
      if (f.error?.kind === 'locked') return f;
      if (f.mode === 'create') return { ...f, mode: 'confirm', first: e.pin, error: null };
      if (f.mode === 'confirm' && e.pin !== f.first) {
        return { ...f, mode: 'create', first: '', error: { kind: 'mismatch' } };
      }
      return { ...f, busy: true, error: null };
    }
    case 'authOk':
      if (f.screen !== 'pin' || !f.busy) return f;
      return {
        screen: 'reveal',
        session: { token: e.token, playerId: f.player.id, name: f.player.name, honorific: f.player.honorific },
      };
    case 'authFail': {
      if (f.screen !== 'pin') return f;
      if (e.error.kind === 'taken') {
        // 그 사이 다른 기기에서 먼저 확인했다. 로그인으로 바꾼다.
        return { ...f, busy: false, mode: 'login', first: '', player: { ...f.player, claimed: true }, error: e.error };
      }
      const mode = f.mode === 'confirm' ? 'create' : f.mode;
      return { ...f, busy: false, mode, first: '', error: e.error };
    }
    case 'back':
      if (f.screen === 'pick') return { screen: 'home' };
      if (f.screen === 'pin') {
        if (f.busy) return f;
        if (f.mode === 'confirm') return { ...f, mode: 'create', first: '', error: null };
        return { screen: 'pick', selected: f.player };
      }
      return f;
  }
}
