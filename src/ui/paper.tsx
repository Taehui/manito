import {
  type CSSProperties,
  type ElementType,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
} from 'react';
import { type CutOptions, type Shape, cutPath, rng, scribble } from './cut';

export const COLORS = {
  tomato: '#E4483A',
  sun: '#F7C636',
  sky: '#8CCBEB',
  pink: '#F5A8BD',
  mint: '#A8DCC0',
  paper: '#FFFDF8',
  pine: '#2E6A43',
  ink: '#2F2925',
} as const;

type PaperProps<T extends ElementType> = {
  as?: T;
  seed: number;
  shape?: Shape;
  bg?: string;
  cut?: CutOptions;
  shadow?: 'normal' | 'flat' | 'lift';
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
} & Omit<ComponentPropsWithoutRef<T>, 'as' | 'style' | 'className' | 'children'>;

/** 오린 색종이 한 장. 배경색은 bg, 모양은 seed와 shape로 정한다. */
export function Paper<T extends ElementType = 'div'>({
  as,
  seed,
  shape = 'rect',
  bg,
  cut,
  shadow = 'normal',
  className = '',
  style,
  children,
  ...rest
}: PaperProps<T>) {
  const Tag = (as ?? 'div') as ElementType;
  const clip = useMemo(() => cutPath(seed, shape, cut), [seed, shape, cut]);
  const st = { ...style, '--cut': clip, ...(bg ? { '--bg': bg } : {}) } as CSSProperties;
  const sh = shadow === 'flat' ? ' flat' : shadow === 'lift' ? ' lift' : '';
  return (
    <Tag className={`pp${sh} ${className}`} style={st} {...rest}>
      {children}
    </Tag>
  );
}

export function Tape({ style, className = '' }: { style?: CSSProperties; className?: string }) {
  return <i className={`tape ${className}`} style={style} aria-hidden="true" />;
}

export function Pin({ color, style }: { color?: string; style?: CSSProperties }) {
  return <i className="pin" style={{ ...style, ...(color ? ({ '--pc': color } as CSSProperties) : {}) }} aria-hidden="true" />;
}

/** 크레파스 질감 필터. 앱마다 한 번 놓는다. */
export function PaperDefs() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
      <defs>
        <filter id="crayon" filterUnits="userSpaceOnUse" x="-2000" y="-2000" width="6000" height="6000">
          <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" xChannelSelector="R" yChannelSelector="G" result="d" />
          <feTurbulence type="fractalNoise" baseFrequency="1.5" numOctaves="1" seed="9" result="g" />
          <feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.4 2.05" result="ga" />
          <feComposite in="d" in2="ga" operator="in" />
        </filter>
        <filter id="crayon-o" x="-15%" y="-15%" width="130%" height="130%">
          <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" xChannelSelector="R" yChannelSelector="G" result="d" />
          <feTurbulence type="fractalNoise" baseFrequency="1.5" numOctaves="1" seed="9" result="g" />
          <feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.4 2.05" result="ga" />
          <feComposite in="d" in2="ga" operator="in" />
        </filter>
        <filter id="ps" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx=".9" dy="2" stdDeviation=".7" floodColor="#14241a" floodOpacity=".33" />
        </filter>
      </defs>
    </svg>
  );
}

export function CrayonCheck({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg className={className} style={style} viewBox="0 0 34 30" aria-hidden="true">
      <path
        d="M4 15 L13 24 L30 4"
        fill="none"
        stroke={COLORS.tomato}
        strokeWidth="4.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        filter="url(#crayon)"
      />
    </svg>
  );
}

export function ScribbleRing({
  seed,
  className,
  style,
  width = 5,
}: {
  seed: number;
  className?: string;
  style?: CSSProperties;
  width?: number;
}) {
  const d = useMemo(() => scribble(64, 62, 58, 56, seed), [seed]);
  return (
    <svg className={className} style={style} viewBox="0 0 128 124" preserveAspectRatio="none" aria-hidden="true">
      <path
        d={d}
        fill="none"
        stroke={COLORS.tomato}
        strokeWidth={width}
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        filter="url(#crayon-o)"
      />
    </svg>
  );
}

export function useElementWidth<T extends HTMLElement | SVGElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.getBoundingClientRect().width));
    ro.observe(el);
    setW(el.getBoundingClientRect().width);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

/** 위에 걸린 삼각 깃발 줄. */
export function Bunting({ height = 56, flags = 11, className = '' }: { height?: number; flags?: number; className?: string }) {
  const [ref, measured] = useElementWidth<SVGSVGElement>();
  const w = measured || 390;
  const h = height;
  const y0 = -4;
  const yc = h * 0.62;
  const yAt = (x: number) => {
    const t = x / w;
    return (1 - t) * (1 - t) * y0 + 2 * t * (1 - t) * yc + t * t * y0;
  };
  const cols = [COLORS.tomato, COLORS.sun, COLORS.sky, COLORS.paper, COLORS.pink, COLORS.pine];
  const r = rng(flags * 13 + Math.round(w));
  const fw = Math.min(34, w / flags - 3);
  const fh = fw * 1.25;
  const polys = [];
  for (let i = 0; i < flags; i++) {
    const x = ((i + 0.5) * w) / flags;
    const xl = x - fw / 2;
    const xr = x + fw / 2;
    const yl = yAt(xl) + 1;
    const yr = yAt(xr) + 1;
    const tip = [x + (r() - 0.5) * 4, (yl + yr) / 2 + fh + (r() - 0.5) * 3];
    polys.push(
      <polygon
        key={i}
        points={`${xl.toFixed(1)},${yl.toFixed(1)} ${xr.toFixed(1)},${yr.toFixed(1)} ${tip[0]!.toFixed(1)},${tip[1]!.toFixed(1)}`}
        fill={cols[i % cols.length]}
        filter="url(#ps)"
      />,
    );
  }
  const path = `M-6 ${y0} Q ${w / 2} ${yc} ${w + 6} ${y0}`;
  return (
    <svg ref={ref} className={`bunting ${className}`} style={{ height: h }} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <path d={path} fill="none" stroke={COLORS.paper} strokeWidth="2.4" />
      <path d={path} fill="none" stroke={COLORS.tomato} strokeWidth="2.4" strokeDasharray="4 4" />
      {polys}
    </svg>
  );
}

const OUTLINE = (() => {
  const a: string[] = [];
  for (let k = 0; k < 28; k++) {
    const t = (k / 28) * Math.PI * 2;
    a.push(`calc(${Math.cos(t).toFixed(2)} * var(--ol)) calc(${Math.sin(t).toFixed(2)} * var(--ol)) 0 #FFFDF8`);
  }
  return a.join(',');
})();

/** 색종이에서 오려 붙인 큰 글자(마·니·또). */
export function CutWord({
  letters,
  size,
  outline,
  className = '',
}: {
  letters: { ch: string; color: string; rot: number; dy: number }[];
  size: string;
  outline: string;
  className?: string;
}) {
  return (
    <div
      className={`jua ${className}`}
      style={{
        display: 'flex',
        alignItems: 'flex-end',
        filter: 'drop-shadow(0 1px 0 rgba(28,40,26,.3)) drop-shadow(2px 4px 2px rgba(20,36,22,.3))',
      }}
      aria-label={letters.map((l) => l.ch).join('')}
    >
      {letters.map((l, i) => (
        <span
          key={i}
          aria-hidden="true"
          style={{
            display: 'inline-block',
            lineHeight: 1,
            color: l.color,
            fontSize: size,
            transform: `rotate(${l.rot}deg) translateY(${l.dy}em)`,
            marginLeft: i ? '-0.02em' : 0,
            ['--ol' as string]: outline,
            textShadow: OUTLINE,
          }}
        >
          {l.ch}
        </span>
      ))}
    </div>
  );
}

export const MANITO_LETTERS = [
  { ch: '마', color: COLORS.tomato, rot: -7, dy: 0.035 },
  { ch: '니', color: COLORS.sun, rot: 4, dy: -0.05 },
  { ch: '또', color: COLORS.sky, rot: -2, dy: 0.015 },
];

/** 별 모양 색종이 조각(SVG polygon points). */
export function starPoints(x: number, y: number, R: number, rot: number): string {
  let p = '';
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5 + rot;
    const rr = i % 2 ? R * 0.45 : R;
    p += `${(x + Math.cos(a) * rr).toFixed(2)},${(y + Math.sin(a) * rr).toFixed(2)} `;
  }
  return p.trim();
}
