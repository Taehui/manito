// 가위로 오린 종이 외곽선. 요소 크기를 재지 않고 퍼센트와 calc()로 clip-path를 만든다.
// 같은 seed는 언제나 같은 모양이라 다시 그려도 종이가 떨리지 않는다.

export function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function hashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

export type Shape = 'rect' | 'round' | 'torn' | 'tri-up' | 'tri-down' | 'pocket' | 'star';

export interface CutOptions {
  /** 들쭉날쭉한 정도. unit 단위. */
  amp?: number;
  /** 'px' 또는 발표 화면의 화면 단위 'u'(var(--u)). */
  unit?: 'px' | 'u';
  /** 변 하나에 놓는 점 수. */
  perEdge?: number;
  /** pocket 모양의 V자 깊이(0~1). */
  dip?: number;
}

const f = (n: number) => Number(n.toFixed(2));

export function cutPath(seed: number, shape: Shape = 'rect', opts: CutOptions = {}): string {
  const r = rng(seed);
  const unit = opts.unit ?? 'px';
  const amp = opts.amp ?? (unit === 'px' ? 3 : 0.35);
  const len = (v: number) => (unit === 'px' ? `${f(v)}px` : `(var(--u) * ${f(v)})`);
  const pts: string[] = [];

  if (shape === 'round') {
    const n = 30;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const o = len(r() * amp);
      const c = f(Math.cos(a));
      const s = f(Math.sin(a));
      pts.push(`calc(50% + ${c} * (50% - ${o})) calc(50% + ${s} * (50% - ${o}))`);
    }
    return `polygon(${pts.join(',')})`;
  }

  if (shape === 'torn') {
    const n = 48;
    for (let k = 0; k <= n; k++) {
      const t = f((k / n) * 100);
      const o = len(2 + r() * 7 + (k % 2) * 2);
      pts.push(`${t}% calc(0% + ${o})`);
    }
    pts.push('100% 100%', '0% 100%');
    return `polygon(${pts.join(',')})`;
  }

  if (shape === 'rect') {
    const per = opts.perEdge ?? 5;
    const edge = (fn: (t: number, o: string) => string) => {
      for (let j = 0; j < per; j++) pts.push(fn(f((j / per) * 100), len(r() * amp)));
    };
    edge((t, o) => `${t}% calc(0% + ${o})`);
    edge((t, o) => `calc(100% - ${o}) ${t}%`);
    edge((t, o) => `${f(100 - t)}% calc(100% - ${o})`);
    edge((t, o) => `calc(0% + ${o}) ${f(100 - t)}%`);
    return `polygon(${pts.join(',')})`;
  }

  // 꼭짓점이 몇 개 안 되는 모양: 꼭짓점과 변 가운데 점을 안쪽으로 조금씩 민다.
  let verts: [number, number][];
  if (shape === 'tri-up')
    verts = [
      [0, 100],
      [50, 0],
      [100, 100],
    ];
  else if (shape === 'tri-down')
    verts = [
      [0, 0],
      [100, 0],
      [50, 100],
    ];
  else if (shape === 'pocket') {
    const d = (opts.dip ?? 0.4) * 100;
    verts = [
      [0, 0],
      [50, d],
      [100, 0],
      [100, 100],
      [0, 100],
    ];
  } else {
    verts = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? 0.45 : 1;
      verts.push([50 + Math.cos(a) * 50 * rr, 50 + Math.sin(a) * 50 * rr + 4]);
    }
  }
  const mids = shape === 'star' ? 1 : 3;
  for (let k = 0; k < verts.length; k++) {
    const a = verts[k]!;
    const b = verts[(k + 1) % verts.length]!;
    for (let j = 0; j < mids; j++) {
      const t = j / mids;
      const x = a[0] + (b[0] - a[0]) * t;
      const y = a[1] + (b[1] - a[1]) * t;
      const ox = len(r() * amp);
      const oy = len(r() * amp);
      const sx = x < 50 ? '+' : '-';
      const sy = y < 50 ? '+' : '-';
      pts.push(`calc(${f(x)}% ${sx} ${ox}) calc(${f(y)}% ${sy} ${oy})`);
    }
  }
  return `polygon(${pts.join(',')})`;
}

/** 크레파스로 한 바퀴 조금 넘게 그린 동그라미(SVG path). */
export function scribble(cx: number, cy: number, rx: number, ry: number, seed: number, turns = 1.18): string {
  const r = rng(seed);
  let d = '';
  const n = 64;
  let drift = 0;
  for (let k = 0; k <= n * turns; k++) {
    const a = -2.2 + (k / n) * Math.PI * 2;
    drift += (r() - 0.5) * 0.012;
    const kr = 1 + drift + (k / n) * 0.05;
    d += `${k ? 'L' : 'M'}${f(cx + Math.cos(a) * rx * kr)} ${f(cy + Math.sin(a) * ry * kr)}`;
  }
  return d;
}
