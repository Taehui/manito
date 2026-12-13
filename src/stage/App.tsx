import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createApi, gameFromUrl } from '../api/client';
import { ordinal } from '../lib/korean';
import { CutWord, MANITO_LETTERS, Paper, PaperDefs } from '../ui/paper';
import { Board } from './Board';
import { DRUM_MS, INTRO, type StageState, back, next } from './machine';
import { chime, drumroll, fanfare, loadMuted, saveMuted } from './sound';
import { type StageCache, clearStage, loadStage, saveStage } from './storage';

const game = gameFromUrl();

// 발표 화면에 나오는 고정 문구. 네트워크를 끊기 전에 이 글자들의 글꼴 조각을 미리 받아 둔다.
const STAGE_COPY =
  '0123456789/·…?!:() 주는 사람 받는 사람 의 마니또는 누구일까요 두근두근 선물을 전해 주세요 다음 차례 마지막 차례였어요 고리 완성 ' +
  '남은 순서 명 약 분 스페이스 시작 공개 바로 다음 마무리 이전 전체 화면 소리 켜기 끄기 오늘의 마니또 공개 한 줄로 이어져 있어요 ' +
  '선생님이 선물을 받은 분이 바로 다음 차례가 돼요 마니또 고리가 완성됐어요 모두 함께 사진을 찍어요 한 해 동안 수고 많으셨어요 번째 교사 ' +
  '전도사님 선생님';

async function preloadFonts(ring: { name: string; honorific: string }[], title: string): Promise<void> {
  if (!('fonts' in document)) return;
  const ordinals = Array.from({ length: ring.length }, (_, i) => ordinal(i + 1)).join(' ');
  const text = `${STAGE_COPY} ${title} ${ordinals} ${ring.map((m) => `${m.name} ${m.honorific}`).join(' ')}`;
  await Promise.all([document.fonts.load('40px "Jua"', text), document.fonts.load('40px "Gowun Dodum"', text)]).catch(() => undefined);
}

type Phase = { kind: 'gate'; error: string | null; busy: boolean } | { kind: 'ready'; cache: StageCache };

export function App() {
  const api = useMemo(() => createApi(), []);
  const [phase, setPhase] = useState<Phase>(() => {
    const c = loadStage(game);
    return c ? { kind: 'ready', cache: c } : { kind: 'gate', error: null, busy: false };
  });
  const [fontsReady, setFontsReady] = useState(false);
  const [muted, setMuted] = useState(loadMuted);
  const mutedRef = useRef(muted);
  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  const ready = phase.kind === 'ready' ? phase.cache : null;

  useEffect(() => {
    if (!ready) return;
    let alive = true;
    void preloadFonts(ready.ring, ready.title).then(() => alive && setFontsReady(true));
    return () => {
      alive = false;
    };
    // 고리가 바뀔 때만 다시 받는다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready?.fetchedAt]);

  const setStageState = useCallback((fn: (s: StageState, n: number) => StageState) => {
    setPhase((p) => {
      if (p.kind !== 'ready') return p;
      const ns = fn(p.cache.state, p.cache.ring.length);
      if (ns === p.cache.state) return p;
      const cache = { ...p.cache, state: ns };
      saveStage(cache);
      return { kind: 'ready', cache };
    });
  }, []);

  const state = ready?.state ?? INTRO;
  const stateKey = state.k === 'intro' || state.k === 'finale' ? state.k : `${state.k}-${state.step}`;

  // 상태가 바뀔 때 소리를 내고, 두근두근은 2초 뒤 저절로 공개한다.
  useEffect(() => {
    if (!ready) return;
    if (!mutedRef.current) {
      if (state.k === 'drum') drumroll(DRUM_MS);
      if (state.k === 'reveal') chime();
      if (state.k === 'finale') fanfare();
    }
    if (state.k !== 'drum') return;
    const t = setTimeout(() => setStageState((s, n) => (s.k === 'drum' ? next(s, n) : s)), DRUM_MS);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stateKey]);

  useEffect(() => {
    if (!ready) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === ' ' || e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === 'Enter') {
        e.preventDefault();
        setStageState(next);
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp' || e.key === 'Backspace') {
        e.preventDefault();
        setStageState(back);
      } else if (e.key === 'f' || e.key === 'F' || e.key === 'ㄹ') {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen?.().catch(() => undefined);
      } else if (e.key === 'm' || e.key === 'M' || e.key === 'ㅡ') {
        setMuted((m) => {
          saveMuted(!m);
          return !m;
        });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ready, setStageState]);

  const submit = async (password: string) => {
    setPhase({ kind: 'gate', error: null, busy: true });
    const r = await api.stageRing(game, password);
    if (!r.ok) {
      const msg =
        r.error === 'bad_admin'
          ? '운영자 암호가 맞지 않아요.'
          : r.error === 'not_drawn'
            ? '아직 추첨 전이에요. 운영자 화면에서 추첨을 먼저 해 주세요.'
            : '연결이 불안정해요. 잠시 뒤 다시 해 주세요.';
      setPhase({ kind: 'gate', error: msg, busy: false });
      return;
    }
    const cache: StageCache = {
      game,
      title: r.game.title,
      eventDate: r.game.event_date,
      ring: r.ring,
      state: INTRO,
      fetchedAt: new Date().toISOString(),
    };
    saveStage(cache);
    setFontsReady(false);
    setPhase({ kind: 'ready', cache });
  };

  if (phase.kind === 'gate') return <Gate error={phase.error} busy={phase.busy} onSubmit={submit} />;

  return (
    <div
      className="stage-root"
      data-fonts={fontsReady ? 'ready' : 'loading'}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest('button, a, input')) return;
        setStageState(next);
      }}
    >
      <StageDefs />
      <Board
        ring={phase.cache.ring}
        state={phase.cache.state}
        title={phase.cache.title}
        muted={muted}
        onToggleMute={() => setMuted((m) => (saveMuted(!m), !m))}
      />
      {phase.cache.state.k === 'intro' && (
        <button
          type="button"
          className="refetch"
          onClick={() => {
            if (!confirm('저장해 둔 고리를 지우고 운영자 암호로 다시 받을까요?')) return;
            clearStage(game);
            setPhase({ kind: 'gate', error: null, busy: false });
          }}
        >
          고리 다시 받기 · {phase.cache.ring.length}명 · {game === 'demo' ? '연습용 명단' : '실제 명단'}
        </button>
      )}
    </div>
  );
}

function StageDefs() {
  return (
    <>
      <PaperDefs />
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <defs>
          <filter id="ps2" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx=".12" dy=".25" stdDeviation=".08" floodColor="#14241a" floodOpacity=".35" />
          </filter>
        </defs>
      </svg>
    </>
  );
}

function Gate({ error, busy, onSubmit }: { error: string | null; busy: boolean; onSubmit: (pw: string) => void }) {
  const [pw, setPw] = useState(game === 'demo' ? 'demo' : '');
  return (
    <div className="stage-root gate-root">
      <PaperDefs />
      <div className="stage gate">
        <CutWord letters={MANITO_LETTERS} size="calc(var(--u) * 16)" outline="calc(var(--u) * .8)" className="word" />
        <Paper
          as="form"
          seed={3}
          cut={{ unit: 'u', amp: 0.35 }}
          className="gatecard"
          onSubmit={(e: React.FormEvent) => {
            e.preventDefault();
            onSubmit(pw);
          }}
        >
          <b className="jua">발표 화면 준비</b>
          <span>
            {game === 'demo'
              ? '연습용 명단(가짜 이름)으로 미리 넘겨 보는 점검 주소예요. 연습용 암호는 demo 예요.'
              : '운영자 암호를 넣으면 고리를 한 번 받아 이 컴퓨터에 저장해요. 그 뒤로는 인터넷이 끊겨도 끝까지 진행돼요.'}
          </span>
          <label className="pwrow">
            <span className="sr-only">운영자 암호</span>
            <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="운영자 암호" autoFocus />
            <Paper as="button" type="submit" seed={5} cut={{ unit: 'u', amp: 0.25 }} className="btn red" disabled={busy || !pw}>
              {busy ? '받는 중…' : '고리 받기'}
            </Paper>
          </label>
          {error && <em className="gateerr">{error}</em>}
        </Paper>
      </div>
    </div>
  );
}
