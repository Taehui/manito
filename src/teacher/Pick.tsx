import { AnimatePresence, motion } from 'motion/react';
import { type CSSProperties, useMemo, useState } from 'react';
import type { PublicPlayer } from '../api/client';
import { groupBySurname, matchName } from '../lib/korean';
import { hashSeed, rng } from '../ui/cut';
import { Bunting, COLORS, CrayonCheck, Paper, Pin, ScribbleRing, Tape } from '../ui/paper';
import type { Picked } from './flow';

// 확인한 사람의 종이 색. 노랑은 '지금 고른 이름'에만 쓴다.
const DONE_COLORS = [COLORS.sky, COLORS.pink, COLORS.mint];

export function Pick({
  players,
  selected,
  onSelect,
  onUnselect,
  onConfirm,
  onBack,
}: {
  players: PublicPlayer[];
  selected: Picked | null;
  onSelect: (p: Picked) => void;
  onUnselect: () => void;
  onConfirm: () => void;
  onBack: () => void;
}) {
  const [q, setQ] = useState('');
  const filtered = useMemo(() => players.filter((p) => matchName(p.name, q)), [players, q]);
  const groups = useMemo(() => groupBySurname(filtered, (p) => p.name), [filtered]);
  const searching = q.trim().length > 0;

  return (
    <section className="phone pick" data-screen="pick">
      <Bunting height={48} />
      <div className="pick-head">
        <button type="button" className="back focusable on-felt" onClick={onBack} aria-label="처음으로">
          ‹ 처음으로
        </button>
        <Paper as="h1" seed={7} className="jua">
          선생님 이름을 눌러 주세요
          <Tape style={{ right: -18, top: -9, transform: 'rotate(24deg)', width: 54 }} />
        </Paper>
      </div>

      <Paper as="label" seed={9} className="search" shadow="flat">
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="10" cy="10" r="6.5" fill="none" stroke={COLORS.ink} strokeWidth="2.6" />
          <path d="M15 15 L21 21" stroke={COLORS.ink} strokeWidth="2.8" strokeLinecap="round" />
        </svg>
        <span className="sr-only">이름 검색</span>
        <input
          type="search"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          placeholder="이름이나 초성으로 찾기 (예: ㄱㅎㄴ)"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            if (selected) onUnselect();
          }}
        />
        {q && (
          <button type="button" className="clear" onClick={() => setQ('')} aria-label="검색 지우기">
            ×
          </button>
        )}
      </Paper>

      <p className="legend on-felt-text">
        <Paper as="span" seed={3} bg={COLORS.sky} className="chip" shadow="flat">
          <CrayonCheck style={{ width: 20, height: 18 }} />
        </Paper>
        표시는 이미 확인한 선생님이에요. 다시 보려면 눌러요.
      </p>

      <div className="groups" style={{ paddingBottom: selected ? 190 : 24 }}>
        {groups.length === 0 && (
          <Paper seed={5} className="empty">
            ‘{q}’ 이름이 없어요.
            <br />
            명단에 없으면 운영자에게 알려 주세요.
          </Paper>
        )}
        {groups.map((g) => (
          <div key={g.key} className="group" data-group={g.key}>
            {!searching && (
              <h2 className="ghead jua on-felt">
                {g.label} <small>{g.items.length}명</small>
              </h2>
            )}
            <div className="names">
              {g.items.map((p) => (
                <NameTile key={p.id} p={p} selected={selected?.id === p.id} onSelect={() => onSelect(p)} />
              ))}
            </div>
          </div>
        ))}
      </div>

      <AnimatePresence>
        {selected && (
          <motion.div
            key="sheet"
            className="sheet-wrap"
            initial={{ y: '110%' }}
            animate={{ y: 0 }}
            exit={{ y: '110%' }}
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
          >
            <Paper seed={13} shape="torn" className="sheet" role="dialog" aria-label="이름 확인">
              <p className="jua">
                {selected.name} {selected.honorific} 맞으신가요?
              </p>
              <div className="sheet-btns">
                <Paper as="button" type="button" seed={15} className="btn white" onClick={onUnselect}>
                  아니요
                </Paper>
                <Paper as="button" type="button" seed={17} className="btn red" onClick={onConfirm}>
                  네, 맞아요
                </Paper>
              </div>
            </Paper>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

function NameTile({ p, selected, onSelect }: { p: PublicPlayer; selected: boolean; onSelect: () => void }) {
  const seed = hashSeed(p.id);
  const r = rng(seed);
  const rot = ((r() - 0.5) * 5).toFixed(1);
  const tr = ((r() - 0.5) * 14).toFixed(1);
  const style = { '--r': `${rot}deg`, '--tr': `${tr}deg` } as CSSProperties;
  const bg = selected ? COLORS.sun : p.claimed ? DONE_COLORS[seed % DONE_COLORS.length] : COLORS.paper;
  return (
    <Paper
      as="button"
      type="button"
      seed={seed}
      bg={bg}
      shadow={selected ? 'lift' : 'normal'}
      className={`nt focusable${selected ? ' sel' : ''}${p.claimed ? ' done' : ''}`}
      style={style}
      onClick={onSelect}
      aria-pressed={selected}
      aria-label={`${p.name} ${p.honorific}${p.claimed ? ', 확인함' : ''}`}
      data-name={p.name}
    >
      {selected ? <Pin style={{ left: '50%', top: -8, marginLeft: -10 }} /> : <Tape />}
      <span className="nm">{p.name}</span>
      {p.honorific !== '선생님' && <span className="hon">{p.honorific}</span>}
      {p.claimed && !selected && <CrayonCheck className="chk" />}
      {selected && <ScribbleRing seed={seed} className="scrib" width={4} />}
    </Paper>
  );
}
