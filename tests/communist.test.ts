import { describe, expect, it } from 'vitest';
import { viewFor } from '../src/engine/view';
import { communistPoker, leadersOf, startStacksFromView, taxOn, taxesFromView } from '../src/variant/communist';
import { CFG, chipsAfter, play, runOut, start } from './helpers';

const R = communistPoker.rules;
/** Heads-up, both check it down after a 100 raise/call (pot 200 + carry). */
function headsUp(stacks: number[], holes: [string, string], board: string, carryIn = 0) {
  let s = start(stacks, 0, holes, board, CFG, R, carryIn);
  s = play(s, 'raise 100', 'call');
  for (let k = 0; k < 3; k++) s = play(s, 'check', 'check');
  expect(s.phase).toBe('complete');
  return s;
}

describe('tax math', () => {
  it('is 20% floored to whole chips', () => {
    expect(taxOn(200)).toBe(40);
    expect(taxOn(99)).toBe(19);
    expect(taxOn(5)).toBe(1);
    expect(taxOn(4)).toBe(0);
    expect(taxOn(0)).toBe(0);
  });

  it('finds the leader, and treats a tie as every tied player being a leader', () => {
    expect([...leadersOf({ a: 500, b: 900, c: 300 })]).toEqual(['b']);
    expect([...leadersOf({ a: 900, b: 900, c: 300 })]).toEqual(['a', 'b']);
    expect([...leadersOf({ a: 0, b: 0 })]).toEqual([]);
  });
});

describe('leader wins the whole pot', () => {
  it('pays 20% into the carry and keeps the rest', () => {
    const s = headsUp([2000, 1000], ['As Ah', '7c 2d'], 'Kd 9h 4s 3c 8d');
    expect(s.carryOut).toBe(40);
    expect(s.players[0].stack).toBe(2000 - 100 + 160);
    expect(s.players[1].stack).toBe(900);
    expect(chipsAfter(s)).toBe(3000);
  });

  it('a non-leader winning is not taxed', () => {
    const s = headsUp([2000, 1000], ['7c 2d', 'As Ah'], 'Kd 9h 4s 3c 8d');
    expect(s.carryOut).toBe(0);
    expect(s.players[1].stack).toBe(1100);
    expect(chipsAfter(s)).toBe(3000);
  });

  it('the leader losing pays nothing', () => {
    const s = headsUp([2000, 1000], ['7c 2d', 'As Ah'], 'Kd 9h 4s 3c 8d');
    expect(s.players[0].stack).toBe(1900);
    expect(s.carryOut).toBe(0);
  });

  it('is taxed when everyone folds to the leader', () => {
    let s = start([2000, 1000], 0, [], '', CFG, R);
    s = play(s, 'raise 30', 'fold');
    expect(s.phase).toBe('complete');
    const gross = s.results![0].amount;
    expect(gross).toBeGreaterThan(0);
    expect(s.results![0].winners).toEqual(['p0']);
    expect(s.carryOut).toBe(taxOn(gross));
    expect(s.carryOut).toBeGreaterThan(0);
    expect(chipsAfter(s)).toBe(3000);
  });
});

describe('rounding', () => {
  it('floors the tax; the leader keeps the remainder', () => {
    // 3 carried chips make the pot 203: tax floor(40.6) = 40, leader gets 163.
    const s = headsUp([2000, 1000], ['As Ah', '7c 2d'], 'Kd 9h 4s 3c 8d', 3);
    expect(s.carryOut).toBe(40);
    expect(s.players[0].stack).toBe(2000 - 100 + 163);
    expect(chipsAfter(s)).toBe(3003);
  });

  it('a small pot is still floored: the big blind leader wins 10 (uncalled chip returned), pays 2', () => {
    let s = start([1000, 2000], 0, [], '', CFG, R);
    s = play(s, 'fold'); // SB folds, the big blind is the leader: pot is 10
    expect(s.results![0].amount).toBe(10);
    expect(s.carryOut).toBe(2);
    expect(s.players[1].stack).toBe(2000 + 5 - 2);
    expect(chipsAfter(s)).toBe(3000);
  });
});

describe('split pots', () => {
  it('taxes only the leader\'s share of a chopped pot', () => {
    // Board plays (K-high straight). Pot 200: each gets 100, the leader pays 20.
    const s = headsUp([2000, 1000], ['2c 3c', '2d 3d'], 'Ks Qh Jd Tc 9h');
    expect(s.results![0].winners).toHaveLength(2);
    expect(s.carryOut).toBe(20);
    expect(s.players[0].stack).toBe(1900 + 80);
    expect(s.players[1].stack).toBe(900 + 100);
    expect(chipsAfter(s)).toBe(3000);
  });

  it('an odd chip is conserved when the leader splits', () => {
    const s = headsUp([2000, 1000], ['2c 3c', '2d 3d'], 'Ks Qh Jd Tc 9h', 5); // pot 205
    expect(chipsAfter(s)).toBe(3005);
    const leaderGross = s.results![0].shares.p0 + s.carryOut; // the stored share is after tax
    expect(s.carryOut).toBe(taxOn(leaderGross));
    expect(leaderGross + s.results![0].shares.p1).toBe(205);
  });

  it('two tied leaders are both taxed when they split', () => {
    const s = headsUp([1000, 1000], ['2c 3c', '2d 3d'], 'Ks Qh Jd Tc 9h');
    expect(s.carryOut).toBe(20 + 20);
    expect(s.players.map((p) => p.stack)).toEqual([900 + 80, 900 + 80]);
    expect(chipsAfter(s)).toBe(2000);
  });
});

describe('side pots', () => {
  it('taxes only the side pot the leader wins', () => {
    let s = start([3000, 1000, 100], 0, ['Kc Kd', 'Qc Qd', 'Ac Ad'], '2s 5h 9c Jd 3h', CFG, R);
    s = play(s, 'allin', 'call', 'call');
    s = runOut(s);
    while (s.phase === 'betting') s = play(s, 'check');
    s = runOut(s);
    const [main, side] = s.results!;
    expect(main.winners).toEqual(['p2']);
    expect(side.winners).toEqual(['p0']);
    expect(s.carryOut).toBe(taxOn(side.amount));
    expect(s.players[2].stack).toBe(main.amount); // the short stack is untaxed
    expect(chipsAfter(s)).toBe(4100);
  });
});

describe('NEXT POT across hands', () => {
  it('carry joins the next hand as dead money and the winner takes it', () => {
    const s = headsUp([1000, 2000], ['As Ah', '7c 2d'], 'Kd 9h 4s 3c 8d', 40); // p1 is the leader, p0 wins
    expect(s.carryIn).toBe(40);
    expect(s.carryOut).toBe(0);
    expect(s.players[0].stack).toBe(1000 - 100 + 240);
    expect(chipsAfter(s)).toBe(3040);
  });

  it('the carried chips are taxed too when the leader wins the next pot', () => {
    const s = headsUp([2000, 1000], ['As Ah', '7c 2d'], 'Kd 9h 4s 3c 8d', 40); // pot 240
    expect(s.carryOut).toBe(48);
    expect(s.players[0].stack).toBe(1900 + 192);
    expect(chipsAfter(s)).toBe(3040);
  });

  it('rolls over several hands and conserves every chip', () => {
    let stacks = [2000, 1000];
    let carry = 0;
    for (let h = 0; h < 4; h++) {
      const s = headsUp(stacks, ['As Ah', '7c 2d'], 'Kd 9h 4s 3c 8d', carry);
      expect(chipsAfter(s)).toBe(3000);
      stacks = s.players.map((p) => p.stack);
      carry = s.carryOut;
      expect(stacks[0] + stacks[1] + carry).toBe(3000);
    }
    expect(carry).toBeGreaterThan(0);
  });
});

describe('hat and log', () => {
  it('the hat marks the leader at hand start, before and after the awards', () => {
    const s = headsUp([2000, 1000], ['As Ah', '7c 2d'], 'Kd 9h 4s 3c 8d');
    const done = viewFor(s, 'p0');
    expect(startStacksFromView(done)).toEqual({ p0: 2000, p1: 1000 });
    expect(communistPoker.ui!.seatBadge!(done, 'p0')?.icon).toBe('🎩');
    expect(communistPoker.ui!.seatBadge!(done, 'p1')).toBeNull();
    const live = viewFor(start([2000, 1000], 0, [], '', CFG, R), 'p0');
    expect(communistPoker.ui!.seatBadge!(live, 'p0')?.icon).toBe('🎩');
    expect(communistPoker.ui!.seatBadge!(live, 'p1')).toBeNull();
  });

  it('the log line is readable by the UI so it can animate the tax', () => {
    const s = headsUp([2000, 1000], ['As Ah', '7c 2d'], 'Kd 9h 4s 3c 8d');
    expect(taxesFromView(viewFor(s, 'p0'))).toEqual([{ id: 'p0', name: 'P0', amount: 40 }]);
  });
});

describe('house-rule tax rate', () => {
  it('scales the tax and restores the default', async () => {
    const m = await import('../src/variant/communist');
    m.setTaxRate(0.5);
    expect(m.taxOn(101)).toBe(50);
    m.setTaxRate(0.1);
    expect(m.taxOn(99)).toBe(9);
    m.setTaxRate(undefined);
    expect(m.taxOn(100)).toBe(20);
  });
});

describe('wealth tax tiers', () => {
  it('climbs with the lead and applies in a hand', async () => {
    const m = await import('../src/variant/communist');
    expect(m.progressiveRate({ a: 1000, b: 1000 })).toBe(0.1);
    expect(m.progressiveRate({ a: 1300, b: 1000 })).toBe(0.2);
    expect(m.progressiveRate({ a: 2000, b: 1000, c: 500 })).toBe(0.35);
    expect(m.progressiveRate({ a: 3000, b: 1000 })).toBe(0.5);
    expect(m.progressiveRate({ a: 3000, b: 0 })).toBe(0.5);
    m.setTaxRate(0);
    expect(m.rateFor({ a: 3000, b: 1000 })).toBe(0.5);
    expect(m.pct()).toBe('10-50%');
    m.setTaxRate(undefined);
    expect(m.rateFor({ a: 3000, b: 1000 })).toBe(0.2);
  });
});

describe('rate label', () => {
  it('never shows a lead that disagrees with its tier', async () => {
    const m = await import('../src/variant/communist');
    m.setTaxRate(0);
    expect(m.rateLabel({ a: 1249, b: 1000 })).toBe('10% · 1.24x lead');
    expect(m.rateLabel({ a: 1270, b: 1000 })).toBe('20% · 1.27x lead');
    expect(m.rateLabel({ a: 1999, b: 1000 })).toBe('20% · 1.99x lead');
    m.setTaxRate(0.3);
    expect(m.rateLabel({ a: 1999, b: 1000 })).toBe('30%');
    m.setTaxRate(undefined);
  });
});
