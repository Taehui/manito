import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { Bunting, COLORS, Paper, Pin, Tape } from '../ui/paper';
import type { PinError, PinMode, Picked } from './flow';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'back', '0', 'del'] as const;

function lockMinutes(until: string): number {
  return Math.max(1, Math.ceil((Date.parse(until) - Date.now()) / 60_000));
}

function errorText(e: PinError): string {
  switch (e.kind) {
    case 'mismatch':
      return '두 번 누른 번호가 달라요. 처음부터 다시 정해 주세요.';
    case 'wrong':
      return `비밀번호가 달라요. ${e.remaining}번 더 틀리면 10분 동안 잠겨요.`;
    case 'locked':
      return `5번 틀려서 잠겼어요. ${lockMinutes(e.until)}분 뒤에 다시 해 주세요.`;
    case 'taken':
      return '이 이름은 이미 확인했어요. 정해 둔 비밀번호를 눌러 주세요.';
    case 'network':
      return '연결이 불안정해요. 잠시 뒤 다시 눌러 주세요.';
  }
}

export function PinPad({
  player,
  mode,
  busy,
  error,
  onComplete,
  onBack,
}: {
  player: Picked;
  mode: PinMode;
  busy: boolean;
  error: PinError | null;
  onComplete: (pin: string) => void;
  onBack: () => void;
}) {
  // 부모가 단계나 오류가 바뀔 때마다 key를 바꿔 새로 그린다. 그래서 칸은 늘 비어서 시작한다.
  const [pin, setPin] = useState('');
  const shake = error && error.kind !== 'taken' ? 1 : 0;
  const locked = error?.kind === 'locked';

  const press = (k: (typeof KEYS)[number]) => {
    if (busy || locked) return;
    if (k === 'back') return onBack();
    if (k === 'del') return setPin((p) => p.slice(0, -1));
    if (pin.length >= 4) return;
    const next = pin + k;
    setPin(next);
    if (next.length === 4) onComplete(next);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^[0-9]$/.test(e.key)) press(e.key as (typeof KEYS)[number]);
      else if (e.key === 'Backspace') press('del');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const title =
    mode === 'create' ? '비밀번호 4자리를 정해 주세요' : mode === 'confirm' ? '한 번 더 눌러 주세요' : '비밀번호 4자리를 눌러 주세요';
  const sub =
    mode === 'create'
      ? '처음 오셨네요! 다음에 다시 볼 때 이 번호를 써요.'
      : mode === 'confirm'
        ? '방금 정한 번호를 확인할게요.'
        : '처음 확인할 때 정한 번호예요.';

  return (
    <section className="phone pinpage" data-screen="pin" data-mode={mode}>
      <Bunting height={44} />
      <button type="button" className="back focusable on-felt" onClick={onBack} disabled={busy}>
        ‹ 이름 다시 고르기
      </button>
      <Paper seed={51} className="who">
        <Tape style={{ left: '50%', marginLeft: -32, top: -11, transform: 'rotate(-3deg)' }} />
        <span className="nm jua">
          {player.name} <small>{player.honorific}</small>
        </span>
        <h1 className="jua">{title}</h1>
        <p>{sub}</p>
      </Paper>

      <motion.div
        key={shake}
        className="slots"
        animate={shake ? { x: [0, -10, 10, -7, 7, 0] } : {}}
        transition={{ duration: 0.36 }}
        aria-label={`${pin.length}자리 입력함`}
        role="status"
      >
        {[0, 1, 2, 3].map((i) => (
          <Paper key={i} seed={60 + i} className="slot" bg={i < pin.length ? COLORS.sun : COLORS.paper} shadow="flat">
            {i < pin.length && <Pin color={COLORS.tomato} style={{ position: 'static', width: 18, height: 18 }} />}
          </Paper>
        ))}
      </motion.div>

      <div className="msg" aria-live="polite">
        {busy ? (
          <p className="on-felt-text">확인하고 있어요…</p>
        ) : error ? (
          <Paper seed={71} bg={locked ? COLORS.tomato : COLORS.paper} className={`err${locked ? ' locked' : ''}`} data-error={error.kind}>
            {errorText(error)}
            {locked && <small>비밀번호가 기억나지 않으면 운영자에게 말씀해 주세요.</small>}
          </Paper>
        ) : null}
      </div>

      <div className="keys">
        {KEYS.map((k, i) => (
          <Paper
            as="button"
            type="button"
            key={k}
            seed={80 + i}
            shadow="flat"
            bg={k === 'back' || k === 'del' ? 'var(--kraft-lt)' : COLORS.paper}
            className={`key jua${k.length > 1 ? ' fn' : ''}`}
            onClick={() => press(k)}
            disabled={busy || (locked && k !== 'back')}
            aria-label={k === 'back' ? '뒤로' : k === 'del' ? '지우기' : k}
          >
            {k === 'back' ? '뒤로' : k === 'del' ? '지우기' : k}
          </Paper>
        ))}
      </div>
    </section>
  );
}
