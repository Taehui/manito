import { motion } from 'motion/react';
import type { CSSProperties } from 'react';
import type { RingMember } from '../api/client';
import { COLORS, Paper, ScribbleRing } from '../ui/paper';

const W = 177.78;
const L = 7;
const R = W - 7;
const ROW_Y = [2.6, 13.6];
const SAG = 2.2;

const FILL: { bg: string; dark: boolean }[] = [
  { bg: COLORS.tomato, dark: true },
  { bg: COLORS.sun, dark: false },
  { bg: COLORS.sky, dark: false },
  { bg: COLORS.pink, dark: false },
  { bg: COLORS.mint, dark: false },
];

/**
 * 40칸 진행 표시. 두 줄에 나눠 건다.
 * 이름이 드러난 칸(index < known)에만 이름을 쓰고, 나머지 칸은 번호만 쓴다.
 * 아직 드러나지 않은 이름은 이 컴포넌트에 넘기지도 않는다(DOM에 남지 않게).
 */
export function Progress({
  names,
  total,
  current,
  fresh,
}: {
  /** 고리 순서 앞에서부터 드러난 사람만. */
  names: RingMember[];
  total: number;
  /** 지금 주는 사람 칸. */
  current: number | null;
  /** 방금 드러난 받는 사람 칸. */
  fresh: number | null;
}) {
  const cols = Math.ceil(total / 2);
  const pitch = (R - L) / cols;
  const d = Math.min(7.2, pitch * 0.9);
  const paths = ROW_Y.map((y) => `M${L - 3} ${y} Q ${W / 2} ${y + SAG * 2} ${R + 3} ${y}`);
  const yOn = (row: number, x: number) => {
    const t = (x - (L - 3)) / (R + 3 - (L - 3));
    const y0 = ROW_Y[row]!;
    return (1 - t) * (1 - t) * y0 + 2 * t * (1 - t) * (y0 + SAG * 2) + t * t * y0;
  };

  const slots = [];
  for (let i = 0; i < total; i++) {
    const row = i < cols ? 0 : 1;
    const col = row === 0 ? i : i - cols;
    const x = L + pitch * (col + 0.5);
    const ys = yOn(row, x);
    const member = names[i];
    const isCur = i === current;
    const isFresh = i === fresh;
    const big = isCur || isFresh;
    const size = big ? d * 1.12 : d;
    const top = ys + 0.9;
    const style = {
      left: `calc(var(--u) * ${(x - size / 2).toFixed(2)})`,
      top: `calc(var(--u) * ${top.toFixed(2)})`,
      width: `calc(var(--u) * ${size.toFixed(2)})`,
      height: `calc(var(--u) * ${size.toFixed(2)})`,
    } as CSSProperties;
    const fill = FILL[i % FILL.length]!;
    if (!member) {
      slots.push(
        <div key={i} className="slot todo" style={style} data-slot={i} data-known="0">
          <span className="num">{i + 1}</span>
        </div>,
      );
      continue;
    }
    const long = member.name.length > 3;
    slots.push(
      <motion.div
        key={i}
        className={`slot known${big ? ' big' : ''}`}
        style={style}
        data-slot={i}
        data-known="1"
        initial={isFresh ? { scale: 0.2, rotate: -30 } : false}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 14, delay: isFresh ? 0.3 : 0 }}
      >
        <i className="string" />
        <Paper
          seed={500 + i}
          shape="round"
          cut={{ unit: 'u', amp: 0.25 }}
          bg={big ? COLORS.paper : fill.bg}
          className={`ball jua${!big && fill.dark ? ' dark' : ''}${long ? ' long' : ''}`}
        >
          {member.name}
        </Paper>
        {big && <ScribbleRing seed={i * 11 + 5} className="scrib" width={4} />}
      </motion.div>,
    );
  }

  return (
    <div className="progress" aria-label={`${total}명 중 ${names.length}명 공개`}>
      <svg className="twine" viewBox={`0 0 ${W} 100`} preserveAspectRatio="none" aria-hidden="true">
        {paths.map((p, i) => (
          <g key={i}>
            <path d={p} fill="none" stroke={COLORS.paper} strokeWidth=".45" />
            <path d={p} fill="none" stroke={COLORS.tomato} strokeWidth=".45" strokeDasharray=".8 .8" />
          </g>
        ))}
      </svg>
      <i className="pin gpin" style={{ left: 'calc(var(--u) * 2.4)', top: 'calc(var(--u) * 1.5)' }} />
      <i
        className="pin gpin"
        style={{ right: 'calc(var(--u) * 2.4)', top: 'calc(var(--u) * 1.5)', '--pc': 'var(--sky)' } as CSSProperties}
      />
      <i
        className="pin gpin"
        style={{ left: 'calc(var(--u) * 2.4)', top: 'calc(var(--u) * 12.5)', '--pc': 'var(--sun)' } as CSSProperties}
      />
      <i
        className="pin gpin"
        style={{ right: 'calc(var(--u) * 2.4)', top: 'calc(var(--u) * 12.5)', '--pc': 'var(--pink)' } as CSSProperties}
      />
      {slots}
    </div>
  );
}
