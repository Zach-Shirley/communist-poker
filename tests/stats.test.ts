import { describe, expect, it } from 'vitest';
import { computeStats } from '../src/ui/Stats';
import type { HandRecord } from '../src/host/table';

const players = [{ id: 'a', name: 'Ann' }, { id: 'b', name: 'Bo' }, { id: 'c', name: 'Cy' }];
const rec = (o: Partial<HandRecord>): HandRecord => ({ n: 1, pot: 100, carryIn: 0, carryOut: 0, paid: {}, hand: '', notes: [], topStack: [], ...o });

describe('session stats', () => {
  it('totals wins, chips, taxes and hat hands per player', () => {
    const s = computeStats([
      rec({ n: 1, pot: 200, paid: { a: 160 }, carryOut: 40, notes: ['Ann (chip leader) taxed 40, into the NEXT POT'], topStack: ['a'] }),
      rec({ n: 2, pot: 140, carryIn: 40, paid: { b: 140 }, topStack: ['a'] }),
      rec({ n: 3, pot: 60, paid: { a: 30, c: 30 }, topStack: ['a', 'b', 'c'] }),
    ], players);
    const a = s.rows.find((r) => r.id === 'a')!;
    expect(a.wins).toBe(2);
    expect(a.won).toBe(190);
    expect(a.biggest).toBe(160);
    expect(a.hatHands).toBe(2); // the 3-way tie is nobody's hat
    expect(a.taxPaid).toBe(40);
    expect(s.rows.find((r) => r.id === 'b')!.won).toBe(140);
    expect(s.totalTax).toBe(40);
    expect(s.biggestPot).toBe(200);
    expect(s.carried).toBe(1);
  });
  it('handles an empty history', () => {
    expect(computeStats([], players).totalTax).toBe(0);
  });
});
