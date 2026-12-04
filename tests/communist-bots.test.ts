import { describe, expect, it } from 'vitest';
import { decide, PERSONALITIES } from '../src/bots/bot';
import { advanceStreet, applyAction, startHand } from '../src/engine/hand';
import { seededRandomInt } from '../src/engine/deck';
import { viewFor } from '../src/engine/view';
import { communistPoker } from '../src/variant/communist';
import { chipsAfter, seats } from './helpers';

const rules = communistPoker.rules;

describe('communist bots', () => {
  it('with a 20% cut a bot calls a marginal raise less often than without one', () => {
    const r = seededRandomInt(7);
    const rand = () => r(1 << 30) / (1 << 30);
    let calls = { cut: 0, none: 0 };
    for (let i = 0; i < 400; i++) {
      let s = startHand({ smallBlind: 5, bigBlind: 10, ante: 0 }, seats([1000, 1000]), 0, { rules, rand: r });
      s = applyAction(s, { type: 'raise', to: 60 });
      const view = viewFor(s, 'p1');
      for (const [k, winShare] of [['cut', 0.8], ['none', 1]] as const) {
        const a = decide({ view, personality: PERSONALITIES[4], difficulty: 'hard', rand, rules, winShare });
        if (a.type === 'call') calls[k]++;
      }
    }
    expect(calls.cut).toBeLessThan(calls.none);
  });

  it('the variant bot hook only returns legal actions for the leader, a short stack and everyone else', () => {
    const r = seededRandomInt(11);
    const rand = () => r(1 << 30) / (1 << 30);
    const fallback = (ctx: Parameters<typeof decide>[0]) => decide({ ...ctx, rand, rules });
    for (let h = 0; h < 120; h++) {
      let s = startHand({ smallBlind: 5, bigBlind: 10, ante: 0 }, seats([2000, 700, 200, 1100]), h % 4, { rules, rand: r, carryIn: h % 3 ? 30 : 0 });
      let guard = 0;
      while (s.phase !== 'complete' && guard++ < 200) {
        if (s.phase === 'between-streets') { s = advanceStreet(s); continue; }
        const id = s.players[s.toAct!].id;
        const act = communistPoker.bots!.decide!({ view: viewFor(s, id), personality: PERSONALITIES[h % 6], difficulty: (['easy', 'medium', 'hard'] as const)[h % 3], rand, rules }, fallback);
        s = applyAction(s, act);
      }
      expect(s.phase).toBe('complete');
      expect(chipsAfter(s)).toBe(4000 + (h % 3 ? 30 : 0));
    }
  });
});
