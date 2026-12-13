import type { CSSProperties } from 'react';
import type { PublicState } from '../api/client';
import { dday, koDate } from '../lib/korean';
import { Bunting, COLORS, CutWord, MANITO_LETTERS, Paper, Pin, Tape } from '../ui/paper';

const DOT_COLORS = [COLORS.tomato, COLORS.sun, COLORS.sky, COLORS.pink, COLORS.paper];

export function Home({ state, onStart }: { state: PublicState; onStart: () => void }) {
  const total = state.players.length;
  const done = state.players.filter((p) => p.claimed).length;
  const year = state.game.event_date.slice(0, 4);
  return (
    <section className="phone home" data-screen="home">
      <Bunting />
      <Paper seed={11} bg="var(--kraft-lt)" className="org">
        <Pin color="var(--sky)" style={{ left: -6, top: '50%', marginTop: -10 }} />
        맑은샘광천교회 유치부
      </Paper>
      <div className="ttl">
        <div className="year jua on-felt">{year} 교사</div>
        <h1 className="sr-only">{state.game.title}</h1>
        <CutWord letters={MANITO_LETTERS} size="min(27vw, 118px)" outline="7px" className="word" />
      </div>
      <div className="row">
        <Paper seed={21} className="date">
          <Tape style={{ left: -12, top: -8, transform: 'rotate(-28deg)', width: 58 }} />
          <b className="jua">{koDate(state.game.event_date)}</b>
          <span>월례회에서 만나요</span>
        </Paper>
        <Paper seed={31} shape="round" bg="var(--sun)" className="dday">
          <Pin style={{ left: '50%', top: -4, marginLeft: -10 }} />
          <em>남은 날</em>
          <strong className="jua">{dday(state.game.event_date)}</strong>
        </Paper>
      </div>
      <div className="stat" aria-label={`${total}명 중 ${done}명이 확인했어요`}>
        <div className="dots" style={{ '--cols': Math.ceil(total / 2) } as CSSProperties}>
          {state.players.map((_, i) =>
            i < done ? (
              <Paper key={i} as="i" seed={100 + i} shape="round" bg={DOT_COLORS[i % DOT_COLORS.length]} shadow="flat" />
            ) : (
              <i key={i} className="off" />
            ),
          )}
        </div>
        <p className="on-felt-text">
          {total}명 중 <b className="jua">{done}명</b>이 확인했어요
        </p>
      </div>
      <Paper as="button" type="button" seed={41} className="btn red go" onClick={onStart}>
        내 마니또 확인하기
      </Paper>
      <p className="gift">
        <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
          <g filter="url(#ps)">
            <rect x="2" y="8" width="18" height="12" fill={COLORS.pink} />
            <rect x="1" y="5" width="20" height="5" fill={COLORS.pink} />
            <rect x="9.5" y="5" width="3" height="15" fill={COLORS.sun} />
            <path d="M11 5 C 7 0, 3 3, 7 5 Z M11 5 C 15 0, 19 3, 15 5 Z" fill={COLORS.sun} />
          </g>
        </svg>
        {state.game.gift_note}
      </p>
      <Scene />
    </section>
  );
}

function Scene() {
  return (
    <svg className="scene" viewBox="0 0 390 160" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <g filter="url(#ps)">
        <circle cx="186" cy="34" r="3" fill="#FFFDF8" />
        <circle cx="342" cy="22" r="2.6" fill="#FFFDF8" />
        <circle cx="150" cy="58" r="2.2" fill="#FFFDF8" />
        <circle cx="222" cy="14" r="2" fill="#FFFDF8" />
        <circle cx="18" cy="40" r="2.4" fill="#FFFDF8" />
        <rect x="56" y="118" width="12" height="18" fill="#C9A375" />
        <polygon points="62,74 23,126 101,125" fill="#2E6A43" />
        <polygon points="62,52 31,99 93,97" fill="#2E6A43" />
        <polygon points="62,32 39,72 85,71" fill="#2E6A43" />
        <polygon points="62,16 65.5,25 75,25.5 67.5,31 70,40 62,34.5 54,40 56.5,31 49,25.5 58.5,25" fill="#F7C636" />
        <rect x="114" y="122" width="9" height="14" fill="#C9A375" />
        <polygon points="118,90 95,126 141,125" fill="#2E6A43" />
        <polygon points="118,76 101,104 135,103" fill="#2E6A43" />
        <rect x="140" y="112" width="28" height="22" fill="#E4483A" />
        <rect x="151" y="112" width="6" height="22" fill="#F7C636" />
        <rect x="138" y="108" width="32" height="7" fill="#E4483A" />
        <rect x="172" y="120" width="20" height="16" fill="#8CCBEB" />
        <rect x="179.5" y="120" width="5" height="16" fill="#FFFDF8" />
        <rect x="244" y="84" width="76" height="56" fill="#E4D2AF" />
        <polygon points="235,89 282,56 329,88" fill="#E4483A" />
        <rect x="270" y="38" width="24" height="30" fill="#E4D2AF" />
        <polygon points="264,42 282,20 300,42.5" fill="#E4483A" />
        <rect x="280" y="2" width="4.5" height="20" fill="#F7C636" />
        <rect x="274.5" y="7.5" width="15.5" height="4.5" fill="#F7C636" />
        <circle cx="282" cy="53" r="5" fill="#F7C636" />
        <rect x="252" y="98" width="12" height="16" fill="#F7C636" />
        <rect x="300" y="98" width="12" height="16" fill="#F7C636" />
        <path d="M271 140 L271 117 Q282 104 293 117 L293 140 Z" fill="#2E6A43" />
        <path d="M-4 132 C 50 118, 110 126, 180 128 C 240 130, 300 116, 394 122 L394 164 L-4 164 Z" fill="#FFFDF8" />
      </g>
    </svg>
  );
}
