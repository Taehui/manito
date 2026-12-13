import { AnimatePresence, motion } from 'motion/react';
import type { RingMember } from '../api/client';
import { ordinal } from '../lib/korean';
import { COLORS, CutWord, MANITO_LETTERS, Paper, Pin, starPoints } from '../ui/paper';
import { Finale } from './finale';
import { type StageState, knownCount, remainingMinutes, remainingTurns } from './machine';
import { Progress } from './Progress';

const U = { unit: 'u' as const, amp: 0.35 };

export function Board({
  ring,
  state,
  title,
  muted,
  onToggleMute,
}: {
  ring: RingMember[];
  state: StageState;
  title: string;
  muted: boolean;
  onToggleMute: () => void;
}) {
  const n = ring.length;
  const known = knownCount(state, n);
  // 드러난 사람만 화면 조각에 넘긴다. 아직 공개되지 않은 이름은 DOM 어디에도 없다.
  const shown = ring.slice(0, known);
  const step = state.k === 'ask' || state.k === 'drum' || state.k === 'reveal' ? state.step : null;
  const giver = step !== null ? ring[step]! : null;
  const receiver = state.k === 'reveal' ? ring[(state.step + 1) % n]! : null;
  const last = step !== null && step === n - 1;

  return (
    <div className="stage" data-state={state.k} data-step={step ?? ''}>
      {state.k !== 'finale' && (
        <Progress
          names={shown}
          total={n}
          current={state.k === 'ask' || state.k === 'drum' ? state.step : null}
          fresh={state.k === 'reveal' ? (state.step + 1) % n : null}
        />
      )}

      {state.k === 'intro' && <Intro n={n} title={title} />}

      {step !== null && giver && (
        <>
          <Paper seed={900} shape="round" cut={U} bg={COLORS.sun} className="counter">
            <Pin
              style={{
                width: 'calc(var(--u)*2)',
                height: 'calc(var(--u)*2)',
                left: '50%',
                marginLeft: 'calc(var(--u)*-1)',
                top: 'calc(var(--u)*-.6)',
              }}
            />
            <div className="k">{ordinal(step + 1)}</div>
            <div className="n">
              {step + 1}
              <small>/ {n}</small>
            </div>
          </Paper>

          <AnimatePresence mode="wait">
            <motion.div
              key={`${state.k}-${step}`}
              className="banner-wrap"
              initial={{ opacity: 0, y: '-30%' }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
            >
              <Paper seed={910 + (state.k === 'reveal' ? 1 : 0)} cut={U} className="banner jua">
                <i className="tape l" />
                <i className="tape r" />
                {state.k === 'ask' && (
                  <>
                    {giver.name} {giver.honorific}의 마니또는 누구일까요?
                  </>
                )}
                {state.k === 'drum' && <>두근두근…</>}
                {state.k === 'reveal' && <>선물을 전해 주세요</>}
              </Paper>
            </motion.div>
          </AnimatePresence>

          <div className="pair">
            <motion.div
              key={`giver-${step}`}
              className="giver-wrap"
              initial={{ x: '-45%', opacity: 0, rotate: -8 }}
              animate={{ x: 0, opacity: 1, rotate: 0 }}
              transition={{ type: 'spring', stiffness: 170, damping: 20 }}
            >
              <Paper seed={920 + step} cut={U} className="ntag giver" data-testid="giver">
                <span className="tlabel">주는 사람</span>
                <div className={`nm jua${giver.name.length > 3 ? ' long' : ''}`}>{giver.name}</div>
                <div className="sub jua">{giver.honorific}</div>
              </Paper>
            </motion.div>
            <CrayonArrow />
            {receiver ? <Opened key={`recv-${step}`} member={receiver} /> : <Closed key={`env-${step}`} drumming={state.k === 'drum'} />}
          </div>

          {state.k === 'reveal' && (
            <motion.div
              className="nextnote-wrap"
              initial={{ opacity: 0, rotate: 12 }}
              animate={{ opacity: 1, rotate: 0 }}
              transition={{ delay: 0.9 }}
            >
              <Paper seed={930} cut={U} className="nextnote">
                <Pin
                  color="var(--sky)"
                  style={{
                    width: 'calc(var(--u)*2)',
                    height: 'calc(var(--u)*2)',
                    left: '50%',
                    marginLeft: 'calc(var(--u)*-1)',
                    top: 'calc(var(--u)*-.8)',
                  }}
                />
                {last ? (
                  <>
                    <div className="k">마지막 차례였어요</div>
                    <div className="v jua">고리 완성!</div>
                  </>
                ) : (
                  <>
                    <div className="k">다음 차례</div>
                    <div className="v jua">
                      {receiver?.name} {receiver?.honorific}
                    </div>
                  </>
                )}
              </Paper>
            </motion.div>
          )}
          {state.k === 'reveal' && <Burst key={`burst-${step}`} />}
        </>
      )}

      {state.k === 'finale' && <Finale ring={ring} />}

      {state.k !== 'finale' && (
        <Paper seed={940} cut={U} bg="var(--paper)" shadow="flat" className="remain" data-testid="remaining">
          남은 순서 <b className="jua">{remainingTurns(state, n)}</b>명 · 약 <b className="jua">{remainingMinutes(state, n)}</b>분
        </Paper>
      )}

      <div className="keys-note">
        {state.k !== 'finale' && (
          <span>
            <kbd>스페이스</kbd>
            {state.k === 'intro'
              ? '시작'
              : state.k === 'ask'
                ? '공개'
                : state.k === 'drum'
                  ? '바로 공개'
                  : state.k === 'reveal'
                    ? last
                      ? '마무리'
                      : '다음 차례'
                    : ''}
          </span>
        )}
        <span>
          <kbd>←</kbd>이전
        </span>
        <span>
          <kbd>F</kbd>전체 화면
        </span>
        <button
          type="button"
          className="mute"
          onClick={(e) => {
            e.stopPropagation();
            onToggleMute();
          }}
          aria-pressed={muted}
        >
          <kbd>M</kbd>
          {muted ? '소리 켜기' : '소리 끄기'}
        </button>
      </div>
    </div>
  );
}

function Intro({ n, title }: { n: number; title: string }) {
  return (
    <div className="intro">
      <div className="year jua">{title.replace(/마니또.*$/, '').trim() || '2026 교사'}</div>
      <CutWord letters={MANITO_LETTERS} size="calc(var(--u) * 24)" outline="calc(var(--u) * 1.1)" className="word" />
      <Paper seed={950} cut={U} className="introcard">
        <i className="tape l" />
        <b className="jua">오늘의 마니또 공개</b>
        <span>{n}명의 선생님이 한 줄로 이어져 있어요. 선물을 받은 분이 바로 다음 차례가 돼요.</span>
      </Paper>
    </div>
  );
}

function Closed({ drumming }: { drumming: boolean }) {
  return (
    <motion.div
      className="envc"
      initial={{ y: '-30%', opacity: 0, rotate: 2.5 }}
      animate={
        drumming
          ? { y: 0, opacity: 1, rotate: [2.5, -3, 3.5, -3, 3, 2.5], scale: [1, 1.04, 1, 1.05, 1] }
          : { y: 0, opacity: 1, rotate: 2.5, scale: 1 }
      }
      transition={drumming ? { duration: 0.5, repeat: Infinity, ease: 'easeInOut' } : { type: 'spring', stiffness: 160, damping: 16 }}
      data-testid="envelope"
    >
      <Paper seed={960} cut={U} bg="var(--tomato)" className="body">
        <svg className="folds" viewBox="0 0 100 68" preserveAspectRatio="none" aria-hidden="true">
          <path d="M1 67 L50 36 L99 67" fill="none" stroke="#B9362B" strokeWidth="3" vectorEffect="non-scaling-stroke" />
        </svg>
      </Paper>
      <Paper seed={961} shape="tri-down" cut={U} bg="var(--tomato)" className="flap" />
      <motion.div
        className="seal-wrap"
        animate={drumming ? { rotate: [-8, 352], scale: [1, 1.15, 1] } : { rotate: -8 }}
        transition={drumming ? { duration: 1, repeat: Infinity, ease: 'linear' } : {}}
      >
        <Paper seed={962} shape="star" cut={U} bg={COLORS.sun} className="seal jua">
          ?
        </Paper>
      </motion.div>
      <span className="tlabel">받는 사람</span>
    </motion.div>
  );
}

function Opened({ member }: { member: RingMember }) {
  return (
    <div className="recv">
      <Paper seed={970} shape="tri-up" cut={U} bg="var(--tomato-dk)" className="flapo" />
      <Paper seed={971} cut={U} bg="var(--tomato-dk)" shadow="flat" className="inside" />
      <motion.div
        className="ntag-wrap"
        initial={{ y: '62%' }}
        animate={{ y: 0 }}
        transition={{ type: 'spring', stiffness: 150, damping: 15, delay: 0.05 }}
      >
        <Paper seed={972} cut={U} bg={COLORS.sun} className="ntag" data-testid="receiver">
          <span className="tlabel">받는 사람</span>
          <div className={`nm jua${member.name.length > 3 ? ' long' : ''}`}>{member.name}</div>
          <div className="sub jua">{member.honorific}</div>
        </Paper>
      </motion.div>
      <Paper seed={973} shape="pocket" cut={{ ...U, dip: 0.3 }} bg="var(--tomato)" className="pocket">
        <svg className="folds" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 100 L50 56 L100 100" fill="none" stroke="#B9362B" strokeWidth="3" vectorEffect="non-scaling-stroke" />
        </svg>
      </Paper>
    </div>
  );
}

function CrayonArrow() {
  return (
    <svg className="arrow" viewBox="0 0 250 140" aria-hidden="true">
      <g filter="url(#crayon)" fill="none" stroke={COLORS.sun} strokeLinecap="round" strokeLinejoin="round">
        <path d="M10 94 C 70 28, 160 24, 228 70" strokeWidth="15" />
        <path d="M16 100 C 78 40, 158 34, 222 78" strokeWidth="7" opacity=".85" />
        <path d="M180 40 L234 74 L178 108" strokeWidth="15" />
        <path d="M186 48 L226 75 L186 101" strokeWidth="7" opacity=".85" />
      </g>
    </svg>
  );
}

const PIECES = Array.from({ length: 22 }, (_, i) => {
  const a = (i / 22) * Math.PI * 2 + (i % 3) * 0.3;
  const dist = 22 + ((i * 37) % 19);
  return {
    x: Math.cos(a) * dist * 1.5,
    y: Math.sin(a) * dist - 6,
    c: [COLORS.sun, COLORS.pink, COLORS.sky, COLORS.paper, COLORS.mint][i % 5]!,
    kind: i % 3,
    rot: (i * 47) % 360,
  };
});

/** 공개 순간 받는 사람 둘레로 튀는 색종이 조각. */
function Burst() {
  return (
    <svg className="burst" viewBox="-60 -50 120 100" aria-hidden="true">
      <g filter="url(#ps2)">
        {PIECES.map((p, i) => (
          <motion.g
            key={i}
            initial={{ x: 0, y: 0, opacity: 0, scale: 0.3 }}
            animate={{ x: p.x, y: p.y, opacity: [0, 1, 1, 0.9], scale: 1, rotate: p.rot }}
            transition={{ duration: 1.1, ease: [0.2, 0.8, 0.3, 1], delay: 0.15 }}
          >
            {p.kind === 0 ? (
              <polygon points={starPoints(0, 0, 2.2, 0)} fill={p.c} />
            ) : p.kind === 1 ? (
              <rect x="-1.8" y="-.6" width="3.6" height="1.2" fill={p.c} />
            ) : (
              <circle r="1" fill={p.c} />
            )}
          </motion.g>
        ))}
      </g>
    </svg>
  );
}
