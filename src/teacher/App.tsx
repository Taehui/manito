import { useCallback, useEffect, useMemo, useState } from 'react';
import { type PublicState, type Result, createApi, gameFromUrl } from '../api/client';
import { Bunting, Paper, PaperDefs } from '../ui/paper';
import { type Flow, type FlowEvent, type PinError, flow, initialFlow, pendingRequest } from './flow';
import { Home } from './Home';
import { Pick } from './Pick';
import { PinPad } from './PinPad';
import { Reveal } from './Reveal';
import { clearSession, loadSession, saveSession } from './session';

const game = gameFromUrl();

export function App() {
  const api = useMemo(() => createApi(), []);
  const [state, setState] = useState<PublicState | null>(null);
  const [loadError, setLoadError] = useState<'no_game' | 'network' | null>(null);
  const [f, setF] = useState<Flow>(() => initialFlow(loadSession(game)));
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState('');

  const apply = useCallback((r: Result<PublicState>) => {
    if (r.ok) {
      setState(r);
      setLoadError(null);
    } else setLoadError(r.error === 'no_game' ? 'no_game' : 'network');
  }, []);

  const refresh = useCallback(() => api.publicState(game).then(apply), [api, apply]);

  useEffect(() => {
    let alive = true;
    void api.publicState(game).then((r) => alive && apply(r));
    return () => {
      alive = false;
    };
  }, [api, apply]);

  const send = useCallback((e: FlowEvent) => {
    setF((cur) => flow(cur, e));
  }, []);

  // 화면이 바뀌면 맨 위로.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [f.screen]);

  const onPin = async (pin: string) => {
    if (f.screen !== 'pin') return;
    const next = flow(f, { type: 'pinEntered', pin });
    if (next.screen !== 'pin') return;
    setF(next);
    if (next.mode !== f.mode) setAttempt((a) => a + 1);
    const req = pendingRequest(next, pin);
    if (!req) return;
    const r = req.kind === 'claim' ? await api.claim(game, req.playerId, req.pin) : await api.login(req.playerId, req.pin);
    if (r.ok) {
      const after = flow(next, { type: 'authOk', token: r.token });
      if (after.screen === 'reveal') saveSession(game, after.session);
      setF(after);
      void refresh();
      return;
    }
    let error: PinError;
    if (r.error === 'wrong_pin') error = { kind: 'wrong', remaining: r.remaining ?? 0 };
    else if (r.error === 'locked') error = { kind: 'locked', until: r.locked_until ?? new Date(Date.now() + 600_000).toISOString() };
    else if (r.error === 'already_claimed') error = { kind: 'taken' };
    else if (r.error === 'not_claimed') {
      // 운영자가 초기화했다. 새 비밀번호를 정하게 한다.
      setF({ ...next, busy: false, mode: 'create', first: '', player: { ...next.player, claimed: false }, error: null });
      setAttempt((a) => a + 1);
      void refresh();
      return;
    } else error = { kind: 'network' };
    setF(flow(next, { type: 'authFail', error }));
    setAttempt((a) => a + 1);
  };

  const onSignedOut = useCallback(
    (reason: 'expired' | 'manual') => {
      clearSession(game);
      setNotice(reason === 'expired' ? '다른 기기에서 들어왔거나 초기화되어 다시 확인이 필요해요.' : '');
      send({ type: 'logout' });
      void refresh();
    },
    [send, refresh],
  );

  if (loadError === 'no_game') return <Message text="주소가 올바르지 않아요. 단톡방의 링크로 다시 들어와 주세요." />;
  if (f.screen !== 'reveal' && !state) {
    return (
      <Message text={loadError ? '연결이 불안정해요. 잠시 뒤 새로 고쳐 주세요.' : '불러오는 중…'} retry={loadError ? refresh : undefined} />
    );
  }

  return (
    <>
      <PaperDefs />
      {f.screen === 'home' && state && <Home state={state} onStart={() => send({ type: 'start' })} />}
      {f.screen === 'pick' && state && (
        <Pick
          players={state.players}
          selected={f.selected}
          onSelect={(p) => send({ type: 'select', player: p })}
          onUnselect={() => send({ type: 'unselect' })}
          onConfirm={() => send({ type: 'confirmSelected' })}
          onBack={() => send({ type: 'back' })}
        />
      )}
      {f.screen === 'pin' && (
        <PinPad
          key={`${f.mode}-${attempt}`}
          player={f.player}
          mode={f.mode}
          busy={f.busy}
          error={f.error}
          onComplete={(pin) => void onPin(pin)}
          onBack={() => {
            send({ type: 'back' });
            setAttempt((a) => a + 1);
          }}
        />
      )}
      {f.screen === 'reveal' && (
        <Reveal api={api} session={f.session} eventDate={state?.game.event_date ?? '2026-12-27'} onSignedOut={onSignedOut} />
      )}
      {notice && f.screen === 'home' && (
        <div className="toast-wrap" onClick={() => setNotice('')}>
          <Paper seed={3} className="toast jua" role="status">
            {notice}
          </Paper>
        </div>
      )}
    </>
  );
}

function Message({ text, retry }: { text: string; retry?: () => void }) {
  return (
    <section className="phone message">
      <PaperDefs />
      <Bunting />
      <Paper seed={2} className="notice">
        {text}
        {retry && (
          <button type="button" className="btn white retry" onClick={() => void retry()}>
            다시 시도
          </button>
        )}
      </Paper>
    </section>
  );
}
