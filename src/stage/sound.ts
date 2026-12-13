// 공개 효과음. 파일 없이 Web Audio로 만든다. 네트워크가 끊겨도 난다.

let ctx: AudioContext | null = null;

function ac(): AudioContext | null {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return null;
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

const MUTE_KEY = 'manito:stage:muted';

export function loadMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function saveMuted(m: boolean): void {
  try {
    localStorage.setItem(MUTE_KEY, m ? '1' : '0');
  } catch {
    /* 무시 */
  }
}

function noiseBuffer(c: AudioContext): AudioBuffer {
  const len = Math.floor(c.sampleRate * 0.12);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  return buf;
}

/** 두근두근: 점점 빨라지는 작은북 소리, ms 동안. */
export function drumroll(ms: number): void {
  const c = ac();
  if (!c) return;
  const buf = noiseBuffer(c);
  const t0 = c.currentTime + 0.02;
  const end = t0 + ms / 1000 - 0.05;
  let t = t0;
  let gap = 0.13;
  while (t < end) {
    const src = c.createBufferSource();
    src.buffer = buf;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1800;
    bp.Q.value = 0.8;
    const g = c.createGain();
    const vol = 0.18 + 0.32 * ((t - t0) / (end - t0));
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    src.connect(bp).connect(g).connect(c.destination);
    src.start(t);
    t += gap;
    gap = Math.max(0.045, gap * 0.93);
  }
}

function tone(c: AudioContext, freq: number, at: number, dur: number, vol: number, type: OscillatorType = 'triangle'): void {
  const o = c.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(c.destination);
  o.start(at);
  o.stop(at + dur + 0.05);
}

/** 공개: 밝은 차임. */
export function chime(): void {
  const c = ac();
  if (!c) return;
  const t = c.currentTime + 0.01;
  [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(c, f, t + i * 0.08, 0.9, 0.22));
  tone(c, 1567.98, t + 0.34, 1.2, 0.08, 'sine');
}

/** 마지막 화면: 짧은 팡파르. */
export function fanfare(): void {
  const c = ac();
  if (!c) return;
  const t = c.currentTime + 0.01;
  const seq: [number, number, number][] = [
    [523.25, 0, 0.18],
    [523.25, 0.2, 0.18],
    [523.25, 0.4, 0.18],
    [698.46, 0.6, 0.9],
  ];
  for (const [f, at, d] of seq) {
    tone(c, f, t + at, d, 0.2, 'square');
    tone(c, f * 2, t + at, d, 0.06, 'triangle');
  }
}
