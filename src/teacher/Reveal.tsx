import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import type { Api, Manito } from '../api/client';
import { dday, koDate } from '../lib/korean';
import { Bunting, COLORS, Paper, starPoints } from '../ui/paper';
import type { Session } from './flow';

type Load = { kind: 'loading' } | { kind: 'ok'; data: Manito } | { kind: 'not_drawn' } | { kind: 'error' };

export function Reveal({
  api,
  session,
  eventDate,
  onSignedOut,
}: {
  api: Api;
  session: Session;
  eventDate: string;
  onSignedOut: (reason: 'expired' | 'manual') => void;
}) {
  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let alive = true;
    void api.myManito(session.token).then((r) => {
      if (!alive) return;
      if (r.ok) setLoad({ kind: 'ok', data: r });
      else if (r.error === 'bad_session') onSignedOut('expired');
      else if (r.error === 'not_drawn') setLoad({ kind: 'not_drawn' });
      else setLoad({ kind: 'error' });
    });
    return () => {
      alive = false;
    };
  }, [api, session.token, onSignedOut]);

  const m = load.kind === 'ok' ? load.data.manito : null;

  return (
    <section className="phone reveal" data-screen="reveal">
      <Bunting height={44} />
      <div className="who jua on-felt">
        {session.name} {session.honorific}의 마니또는
      </div>

      {load.kind === 'loading' && <p className="center-note on-felt-text">봉투를 가져오고 있어요…</p>}
      {load.kind === 'error' && (
        <Paper seed={5} className="notice">
          연결이 불안정해요. 잠시 뒤 다시 열어 주세요.
        </Paper>
      )}
      {load.kind === 'not_drawn' && (
        <Paper seed={5} className="notice">
          <b className="jua">아직 추첨 전이에요</b>
          추첨이 끝나면 이 화면에서 바로 볼 수 있어요. 비밀번호는 잘 정해 두셨어요.
        </Paper>
      )}

      {m && (
        <div className="reveal-main">
          <Envelope
            open={open}
            name={m.name}
            honorific={m.honorific}
            to={`${session.name} ${session.honorific}께`}
            onOpen={() => setOpen(true)}
          />
          <div className="secret on-felt-text">
            {koDate(eventDate)}까지 비밀이에요
            <Paper as="b" seed={93} bg={COLORS.sun} className="jua">
              {dday(eventDate)}
            </Paper>
          </div>
          <div className="btns">
            {open ? (
              <Paper as="button" type="button" seed={95} className="btn white" onClick={() => setOpen(false)}>
                화면 가리기
              </Paper>
            ) : (
              <Paper as="button" type="button" seed={95} className="btn sun" onClick={() => setOpen(true)}>
                눌러서 보기
              </Paper>
            )}
          </div>
        </div>
      )}

      <button type="button" className="signout focusable on-felt-text" onClick={() => onSignedOut('manual')}>
        {session.name} {session.honorific}이 아니신가요? 다른 이름으로 들어가기
      </button>
    </section>
  );
}

function Envelope({
  open,
  name,
  honorific,
  to,
  onOpen,
}: {
  open: boolean;
  name: string;
  honorific: string;
  to: string;
  onOpen: () => void;
}) {
  const long = name.length > 3;
  return (
    <div className={`envbox${open ? ' open' : ''}`}>
      {open ? (
        <>
          <Paper seed={101} shape="tri-up" bg="var(--tomato-dk)" className="flapo" />
          <Paper seed={102} bg="var(--tomato-dk)" className="inside" shadow="flat" />
          <motion.div
            className="card-wrap"
            initial={{ y: '62%' }}
            animate={{ y: 0 }}
            transition={{ type: 'spring', stiffness: 160, damping: 18 }}
          >
            <Paper seed={103} className="card" data-testid="manito-name">
              <div className={`nm jua${long ? ' long' : ''}`}>{name}</div>
              <div className="sub jua">{honorific}</div>
            </Paper>
          </motion.div>
          <Paper seed={104} shape="pocket" cut={{ dip: 0.34 }} bg="var(--tomato)" className="pocket">
            <svg className="folds" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
              <path d="M0 100 L50 58 L100 100" fill="none" stroke="#B9362B" strokeWidth="2" vectorEffect="non-scaling-stroke" />
            </svg>
            <span className="to">{to}</span>
          </Paper>
          <Confetti />
        </>
      ) : (
        <button type="button" className="closed focusable" onClick={onOpen} aria-label="봉투 열기">
          <Paper seed={105} bg="var(--tomato)" className="body">
            <svg className="folds" viewBox="0 0 100 68" preserveAspectRatio="none" aria-hidden="true">
              <path d="M1 67 L50 36 L99 67" fill="none" stroke="#B9362B" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
            </svg>
          </Paper>
          <Paper seed={106} shape="tri-down" bg="var(--tomato)" className="flap" />
          <motion.span
            className="seal-wrap"
            animate={{ rotate: [-8, -3, -8] }}
            transition={{ repeat: Infinity, duration: 2.2, ease: 'easeInOut' }}
          >
            <Paper seed={107} shape="star" bg={COLORS.sun} className="seal jua">
              ?
            </Paper>
          </motion.span>
          <span className="tap jua">눌러서 열기</span>
        </button>
      )}
    </div>
  );
}

function Confetti() {
  return (
    <svg className="confetti" viewBox="0 0 370 346" aria-hidden="true">
      <g filter="url(#ps)">
        <polygon points={starPoints(30, 42, 13, 0.2)} fill={COLORS.sun} />
        <polygon points={starPoints(338, 30, 10, -0.3)} fill={COLORS.paper} />
        <polygon points={starPoints(350, 118, 8, 0.5)} fill={COLORS.pink} />
        <circle cx="20" cy="128" r="6" fill={COLORS.sky} />
        <circle cx="330" cy="78" r="5" fill={COLORS.sun} />
        <rect x="40" y="160" width="18" height="7" fill={COLORS.pink} transform="rotate(25 49 163)" />
        <rect x="330" y="160" width="20" height="7" fill={COLORS.paper} transform="rotate(-30 340 163)" />
      </g>
    </svg>
  );
}
