import { motion } from 'motion/react';
import type { CSSProperties } from 'react';
import type { RingMember } from '../api/client';
import { COLORS, Paper, Pin } from '../ui/paper';

const W = 177.78;
const CX = W / 2;
const CY = 52;
const RX = 76;
const RY = 39;

const FILL = [COLORS.tomato, COLORS.sun, COLORS.sky, COLORS.pink, COLORS.mint];

/** 이름이 놓일 자리. 고리 순서대로 위쪽 가운데에서 시계 방향으로 돈다. */
export function finaleLayout(n: number): { x: number; y: number; rot: number }[] {
  return Array.from({ length: n }, (_, i) => {
    const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
    return { x: CX + Math.cos(a) * RX, y: CY + Math.sin(a) * RY, rot: ((i * 37) % 9) - 4 };
  });
}

/** 마지막 화면: 고리 전체와 단체 사진 안내. */
export function Finale({ ring }: { ring: RingMember[] }) {
  const n = ring.length;
  const pos = finaleLayout(n);
  const fs = n > 44 ? 1.9 : n > 32 ? 2.3 : 2.8;
  const ringPath = `M ${CX + RX} ${CY} A ${RX} ${RY} 0 1 1 ${CX - RX} ${CY} A ${RX} ${RY} 0 1 1 ${CX + RX} ${CY}`;
  return (
    <div className="finale" data-testid="finale">
      <svg className="ringline" viewBox={`0 0 ${W} 100`} preserveAspectRatio="none" aria-hidden="true">
        <path d={ringPath} fill="none" stroke={COLORS.paper} strokeWidth=".5" />
        <path d={ringPath} fill="none" stroke={COLORS.tomato} strokeWidth=".5" strokeDasharray=".9 .9" />
      </svg>
      <ol className="ringnames" aria-label="마니또 고리">
        {ring.map((m, i) => {
          const p = pos[i]!;
          return (
            <motion.li
              key={m.name}
              className="fname"
              style={
                {
                  left: `calc(var(--u) * ${p.x.toFixed(2)})`,
                  top: `calc(var(--u) * ${p.y.toFixed(2)})`,
                  '--fs': `calc(var(--u) * ${fs})`,
                } as CSSProperties
              }
              initial={{ opacity: 0, scale: 0.4 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.15 + i * (1.6 / n), type: 'spring', stiffness: 260, damping: 16 }}
            >
              <Paper
                seed={700 + i}
                cut={{ unit: 'u', amp: 0.22 }}
                bg={FILL[i % FILL.length]}
                className={`ftag jua${i % FILL.length === 0 ? ' dark' : ''}`}
                style={{ transform: `rotate(${p.rot}deg)` }}
              >
                {m.name}
              </Paper>
            </motion.li>
          );
        })}
      </ol>
      <div className="fcenter">
        <motion.div className="fcenter-in" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.9 }}>
          <Paper seed={990} cut={{ unit: 'u', amp: 0.35 }} className="fbanner jua">
            <i className="tape l" />
            <i className="tape r" />
            마니또 고리가 완성됐어요!
          </Paper>
          <Paper seed={991} cut={{ unit: 'u', amp: 0.35 }} bg={COLORS.sun} shape="rect" className="fphoto">
            <Pin
              style={{
                width: 'calc(var(--u)*2)',
                height: 'calc(var(--u)*2)',
                left: '50%',
                marginLeft: 'calc(var(--u)*-1)',
                top: 'calc(var(--u)*-.8)',
              }}
            />
            <b className="jua">모두 함께 사진을 찍어요</b>
            <span>{n}명의 선생님, 한 해 동안 수고 많으셨어요.</span>
          </Paper>
        </motion.div>
      </div>
    </div>
  );
}
