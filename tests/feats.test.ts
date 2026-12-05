import { describe, expect, it } from 'vitest';
import type { HandRecord } from '../src/host/table';
import { featsEarned, newFeats } from '../src/ui/feats';

const rec = (n: number, o: Partial<HandRecord> = {}): HandRecord => ({ n, pot: 50, carryIn: 0, carryOut: 0, paid: { b: 50 }, hand: '', notes: [], topStack: ['a', 'b'], ...o });
const win = (n: number, o: Partial<HandRecord> = {}) => rec(n, { paid: { a: 50 }, ...o });

describe('feats', () => {
  it('hat trick needs 3 in a row', () => {
    expect(featsEarned([win(1), win(2), rec(3), win(4)], 'a')).not.toContain('hat-trick');
    expect(featsEarned([win(1), win(2), win(3)], 'a')).toContain('hat-trick');
  });
  it('tax dodger on a NEXT POT of 100+', () => {
    expect(featsEarned([win(1, { carryIn: 99 })], 'a')).not.toContain('tax-dodger');
    expect(featsEarned([win(1, { carryIn: 100 })], 'a')).toContain('tax-dodger');
  });
  it('redistributor needs 3 NEXT POT wins', () => {
    expect(featsEarned([win(1, { carryIn: 10 }), win(2, { carryIn: 10 })], 'a')).not.toContain('redistributor');
    expect(featsEarned([win(1, { carryIn: 10 }), rec(2), win(3, { carryIn: 10 }), win(4, { carryIn: 10 })], 'a')).toContain('redistributor');
  });
  it('tall hat: win taxed as sole leader', () => {
    const notes = ['Ann (chip leader) taxed 20'];
    expect(featsEarned([win(1, { topStack: ['a'], notes })], 'a')).toContain('tall-hat');
    expect(featsEarned([win(1, { topStack: ['a'] })], 'a')).not.toContain('tall-hat');
  });
  it('uprising when the lead changes to you', () => {
    expect(featsEarned([rec(1, { topStack: ['b'] }), rec(2, { topStack: ['a'] })], 'a')).toContain('uprising');
    expect(featsEarned([rec(1, { topStack: ['a'] }), rec(2, { topStack: ['a'] })], 'a')).not.toContain('uprising');
  });
  it('newFeats skips already earned', () => {
    expect(newFeats([win(1), win(2), win(3)], 'a', ['hat-trick'])).toEqual([]);
  });
});
