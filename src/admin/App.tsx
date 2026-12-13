import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { type Board, type BoardPlayer, createApi, gameFromUrl } from '../api/client';
import { dday, koDate } from '../lib/korean';
import { Bunting, COLORS, Paper, PaperDefs, Pin, Tape } from '../ui/paper';
import { statusOf, summarize, visible, when } from './board';

const game = gameFromUrl();
const PW_KEY = `manito:admin:${game}`;

function savedPassword(): string {
  try {
    return sessionStorage.getItem(PW_KEY) ?? '';
  } catch {
    return '';
  }
}

type Confirm = { kind: 'draw' } | { kind: 'reset'; player: BoardPlayer } | { kind: 'wipe' } | null;

const WIPE_WORD = '초기화';

export function App() {
  const api = useMemo(() => createApi(), []);
  const [pw, setPw] = useState(savedPassword);
  const [board, setBoard] = useState<Board | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [onlyPending, setOnlyPending] = useState(false);
  const [q, setQ] = useState('');
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [toast, setToast] = useState('');
  const [typed, setTyped] = useState('');

  const load = useCallback(
    async (password: string) => {
      const r = await api.adminBoard(game, password);
      if (r.ok) {
        setBoard(r);
        setError(null);
        try {
          sessionStorage.setItem(PW_KEY, password);
        } catch {
          /* 무시 */
        }
      } else {
        setError(r.error === 'bad_admin' ? '운영자 암호가 맞지 않아요.' : '연결이 불안정해요.');
        if (r.error === 'bad_admin') setBoard(null);
      }
    },
    [api],
  );

  useEffect(() => {
    const saved = savedPassword();
    if (!saved) return;
    const t = setTimeout(() => void load(saved), 0);
    return () => clearTimeout(t);
  }, [load]);

  // 열어 둔 동안 30초마다 새로 고친다.
  useEffect(() => {
    if (!board) return;
    const t = setInterval(() => void load(pw), 30_000);
    return () => clearInterval(t);
  }, [board, pw, load]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  if (!board) {
    return (
      <section className="admin gate-page">
        <PaperDefs />
        <Bunting />
        <Paper
          as="form"
          seed={4}
          className="gatebox"
          onSubmit={async (e: React.FormEvent) => {
            e.preventDefault();
            setBusy(true);
            await load(pw);
            setBusy(false);
          }}
        >
          <Tape style={{ left: '50%', marginLeft: -32, top: -11, transform: 'rotate(-3deg)' }} />
          <h1 className="jua">운영자 화면</h1>
          <p>{game === 'demo' ? '연습용 게임이에요. 암호는 demo 예요.' : '운영자 암호를 넣어 주세요.'}</p>
          <label>
            <span className="sr-only">운영자 암호</span>
            <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="운영자 암호" autoFocus />
          </label>
          {error && <em className="aerr">{error}</em>}
          <Paper as="button" type="submit" seed={6} className="btn red" disabled={busy || !pw}>
            {busy ? '확인 중…' : '들어가기'}
          </Paper>
        </Paper>
      </section>
    );
  }

  const s = summarize(board.players);
  const rows = visible(board.players, onlyPending, q);
  const open = board.game.phase === 'open';

  const ask = (c: Confirm) => {
    setTyped('');
    setConfirm(c);
  };

  const act = async () => {
    if (!confirm) return;
    if (confirm.kind === 'wipe' && typed !== WIPE_WORD) return;
    setBusy(true);
    if (confirm.kind === 'wipe') {
      const r = await api.adminResetGame(game, pw);
      setToast(r.ok ? `전체 초기화했어요. ${r.cleared}명 모두 처음 상태예요.` : '전체 초기화하지 못했어요.');
    } else if (confirm.kind === 'draw') {
      const r = await api.adminDraw(game, pw);
      setToast(
        r.ok
          ? r.changed
            ? '추첨했어요. 이제 링크를 보내도 돼요.'
            : '이미 추첨되어 있어요.'
          : r.error === 'too_few'
            ? '3명 이상이어야 추첨할 수 있어요.'
            : '추첨하지 못했어요.',
      );
    } else {
      const r = await api.adminResetPlayer(game, pw, confirm.player.id);
      setToast(
        r.ok ? `${confirm.player.name} ${confirm.player.honorific}을 초기화했어요. 새 비밀번호를 정하면 돼요.` : '초기화하지 못했어요.',
      );
    }
    setConfirm(null);
    await load(pw);
    setBusy(false);
  };

  return (
    <section className="admin" data-screen="admin">
      <PaperDefs />
      <Bunting />
      <header className="ahead">
        <Paper seed={10} className="atitle">
          <Pin color="var(--sky)" style={{ left: -6, top: '50%', marginTop: -10 }} />
          <h1 className="jua">{board.game.title}</h1>
          <span>
            {koDate(board.game.event_date)} · {dday(board.game.event_date)} · 운영자 화면
          </span>
        </Paper>
        <Paper seed={12} shape="round" bg={open ? COLORS.mint : COLORS.sun} className="phase jua" data-phase={board.game.phase}>
          {open ? '추첨 끝' : '추첨 전'}
        </Paper>
      </header>

      <div className="stats">
        <Stat seed={20} label="확인함" value={s.claimed} total={s.total} bg={COLORS.sky} />
        <Stat seed={22} label="아직" value={s.pending} total={s.total} bg={COLORS.paper} />
        {s.locked > 0 && <Stat seed={26} label="잠김" value={s.locked} total={s.total} bg={COLORS.tomato} dark />}
      </div>

      <div className="actions">
        {!open ? (
          <Paper as="button" type="button" seed={30} className="btn red" onClick={() => ask({ kind: 'draw' })} disabled={busy}>
            추첨 시작
          </Paper>
        ) : (
          <Paper as="p" seed={30} className="drawn" shadow="flat">
            추첨이 끝났어요. 누가 누구를 뽑았는지는 이 화면 어디에도 없어요.
          </Paper>
        )}
        <Paper as="a" seed={32} className="btn white" href={`stage.html?g=${game}`} target="_blank" rel="noopener">
          발표 화면 열기
        </Paper>
      </div>

      <div className="tools">
        <Paper as="label" seed={40} className="asearch" shadow="flat">
          <span className="sr-only">이름 찾기</span>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="이름 찾기" />
        </Paper>
        <label className="toggle on-felt">
          <input type="checkbox" checked={onlyPending} onChange={(e) => setOnlyPending(e.target.checked)} />
          아직 안 한 사람만
        </label>
        <button type="button" className="refresh on-felt" onClick={() => void load(pw)}>
          새로 고침
        </button>
      </div>

      <ul className="rows" aria-label="참여 현황">
        {rows.map((p, i) => {
          const st = statusOf(p);
          return (
            <Paper
              as="li"
              key={p.id}
              seed={100 + i}
              className={`arow tone-${st.tone}`}
              shadow="flat"
              data-name={p.name}
              data-status={st.tone}
            >
              <span className="who">
                <b className="jua">{p.name}</b> <small>{p.honorific}</small>
              </span>
              <span className={`chip ${st.tone}`}>{st.label}</span>
              <span className="when">{p.claimed_at ? when(p.claimed_at) : ''}</span>
              {(p.claimed_at || p.locked) && (
                <button type="button" className="reset" onClick={() => ask({ kind: 'reset', player: p })} disabled={busy}>
                  초기화
                </button>
              )}
            </Paper>
          );
        })}
        {rows.length === 0 && <li className="none on-felt">{onlyPending ? '모두 확인했어요!' : '찾는 이름이 없어요.'}</li>}
      </ul>

      <section className="danger on-felt" aria-label="위험 구역">
        <p>
          행사를 처음부터 다시 해야 할 때만 쓰세요. 명단은 남고 나머지 기록은 모두 지워져요.
        </p>
        <button type="button" className="wipe" onClick={() => ask({ kind: 'wipe' })} disabled={busy}>
          전체 초기화
        </button>
      </section>

      <AnimatePresence>
        {confirm && (
          <motion.div className="modal" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <Paper seed={60} className="mbox" role="dialog" aria-modal="true">
              <Tape style={{ left: '50%', marginLeft: -32, top: -11 }} />
              {confirm.kind === 'wipe' ? (
                <>
                  <h2 className="jua">전체 초기화할까요?</h2>
                  <p>모든 선생님의 비밀번호, 확인 기록, 추첨 결과를 지워요. 명단은 그대로예요.</p>
                  {open && <p className="mwarn">추첨이 끝난 상태예요. 마니또 짝이 모두 사라지고 다시 추첨해야 해요.</p>}
                  <label className="mtype">
                    <span>
                      계속하려면 <b>{WIPE_WORD}</b> 라고 적어 주세요.
                    </span>
                    <input
                      type="text"
                      value={typed}
                      onChange={(e) => setTyped(e.target.value)}
                      placeholder={WIPE_WORD}
                      autoComplete="off"
                      aria-label={`확인 문구 ${WIPE_WORD}`}
                      autoFocus
                    />
                  </label>
                </>
              ) : confirm.kind === 'draw' ? (
                <>
                  <h2 className="jua">{s.total}명으로 추첨할까요?</h2>
                  <p>추첨하면 명단을 바꿀 수 없어요. 결과는 아무도, 운영자도 이 화면에서 볼 수 없어요.</p>
                </>
              ) : (
                <>
                  <h2 className="jua">
                    {confirm.player.name} {confirm.player.honorific}을 초기화할까요?
                  </h2>
                  <p>비밀번호와 로그인만 지워요. 마니또 짝은 그대로예요.</p>
                </>
              )}
              <div className="mbtns">
                <Paper as="button" type="button" seed={62} className="btn white" onClick={() => setConfirm(null)} disabled={busy}>
                  취소
                </Paper>
                <Paper
                  as="button"
                  type="button"
                  seed={64}
                  className="btn red"
                  onClick={() => void act()}
                  disabled={busy || (confirm.kind === 'wipe' && typed !== WIPE_WORD)}
                >
                  {confirm.kind === 'draw' ? '추첨하기' : confirm.kind === 'wipe' ? '모두 지우기' : '초기화하기'}
                </Paper>
              </div>
            </Paper>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {toast && (
          <motion.div className="atoast" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <Paper seed={70} bg={COLORS.sun} className="jua" role="status">
              {toast}
            </Paper>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

function Stat({
  seed,
  label,
  value,
  total,
  bg,
  dark,
}: {
  seed: number;
  label: string;
  value: number;
  total: number;
  bg: string;
  dark?: boolean;
}) {
  return (
    <Paper seed={seed} bg={bg} className={`stat${dark ? ' dark' : ''}`} data-stat={label}>
      <span>{label}</span>
      <b className="jua">
        {value}
        <small>/{total}</small>
      </b>
    </Paper>
  );
}
