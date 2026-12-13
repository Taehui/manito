import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Finale, finaleLayout } from '../../src/stage/finale';

describe('마지막 화면', () => {
  it('고리 순서대로 n명을 모두 보여 준다', () => {
    const ring = Array.from({ length: 40 }, (_, i) => ({ name: `사람${i}`, honorific: '선생님', wish: null }));
    const { container } = render(<Finale ring={ring} />);
    const names = [...container.querySelectorAll('.fname')].map((e) => e.textContent);
    expect(names).toEqual(ring.map((m) => m.name));
  });

  it('자리는 고리 모양으로 화면 안에 놓인다', () => {
    const pos = finaleLayout(40);
    expect(pos).toHaveLength(40);
    for (const p of pos) {
      expect(p.x).toBeGreaterThan(5);
      expect(p.x).toBeLessThan(172);
      expect(p.y).toBeGreaterThan(5);
      expect(p.y).toBeLessThan(95);
    }
  });
});
