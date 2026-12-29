import { afterEach, describe, expect, it, vi } from 'vitest';
import { LocalTable, type Snapshot } from '../src/host/table';
import type { GameSettings } from '../src/host/settings';
import { holdem } from '../src/variant/holdem';
import { exampleSplitStealRules } from '../src/variant/examples';
import type { Variant } from '../src/variant/types';

const PREFS = { speed: 0.01, sound: false, fourColor: false, autoDeal: false };

function settings(kinds: ('human' | 'bot')[], stack = 300): GameSettings {
  return {
    seats: kinds.map((kind, i) => ({ kind, name: `${kind}${i}`, level: 'easy' })),
    startingStack: stack, smallBlind: 5, bigBlind: 10, blindsUp: true, handsPerLevel: 5,
  };
}

/** Drive the table: humans always call/check (or shove when `shove`), pick the first decision option. */
function run(t: LocalTable, maxHands: number, onSnap?: (s: Snapshot) => void, shove = false) {
  let hands = 0;
  for (let guard = 0; guard < 200000; guard++) {
    const s = t.getSnapshot();
    onSnap?.(s);
    if (s.status === 'game-over') break;
    if (s.status === 'hand-over') {
      if (++hands > maxHands) break;
      t.nextHand();
      continue;
    }
    if (s.passTo) { t.reveal(s.passTo); continue; }
    const la = s.view?.legal;
    if (la) {
      if (shove && la.canRaise) t.act({ type: la.raiseKind, to: la.maxRaiseTo });
      else t.act(la.canCheck ? { type: 'check' } : { type: 'call' });
      continue;
    }
    if (s.view?.decision?.mustChoose) { t.choose(s.view.decision.options[0].id); continue; }
    vi.advanceTimersByTime(50);
  }
  return hands;
}

afterEach(() => vi.useRealTimers());

describe('LocalTable host', () => {
  it('vs bots: plays to game over with chips conserved', () => {
    vi.useFakeTimers();
    const t = new LocalTable(settings(['human', 'bot', 'bot', 'bot']), { variant: holdem, prefs: PREFS });
    t.nextHand();
    run(t, 400, (s) => {
      if (s.status !== 'playing') expect(s.players.reduce((a, p) => a + p.stack, 0) + s.carry).toBe(1200);
    }, true);
    const end = t.getSnapshot();
    expect(end.status).toBe('game-over');
    t.destroy();
  });

  it('hot-seat: never shows a human cards that are not theirs', () => {
    vi.useFakeTimers();
    const t = new LocalTable(settings(['human', 'human', 'bot']), { variant: holdem, prefs: PREFS });
    t.nextHand();
    let passes = 0;
    run(t, 30, (s) => {
      if (s.passTo) passes++;
      const v = s.view;
      if (!v || v.phase === 'complete') return;
      for (const p of v.players) {
        if (p.id !== s.viewerId && !p.shown) expect(p.hole.every((c) => c === null)).toBe(true);
      }
      // With two or more humans left, cards are only face up for the human whose turn it is.
      // (Once one human is out, the other sees their own cards all the time, like vs bots.)
      const humansLeft = s.players.filter((p) => p.isHuman && !p.busted).length;
      if (s.viewerId && humansLeft > 1) expect(v.toActId === s.viewerId || v.decision?.ids.includes(s.viewerId)).toBe(true);
    });
    expect(passes).toBeGreaterThan(2);
    t.destroy();
  });

  it('runs a variant decision phase with bots and a human, carrying chips between hands', () => {
    vi.useFakeTimers();
    const v: Variant = { ...holdem, rules: exampleSplitStealRules, bots: { choose: () => 'steal' } };
    const t = new LocalTable(settings(['human', 'bot']), { variant: v, prefs: PREFS });
    t.nextHand();
    let decisions = 0;
    let carried = 0;
    run(t, 40, (s) => {
      if (s.view?.decision?.mustChoose) decisions++;
      if (s.status === 'hand-over' && s.carry > 0) carried++;
      if (s.status !== 'playing') expect(s.players.reduce((a, p) => a + p.stack, 0) + s.carry).toBe(600);
    });
    expect(decisions).toBeGreaterThan(0);
    expect(carried).toBe(0); // human always splits, bot always steals: the bot takes it
    t.destroy();
  });
});

describe('resume', () => {
  it('a reload mid-hand brings back the very same hand (same cards, board and pot), not a fresh deal', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
    vi.useFakeTimers();
    const t = new LocalTable(settings(['human', 'bot', 'bot']), { prefs: PREFS });
    // Play until it is your turn with cards on the board. The cards and bots are random, so a hand can end
    // before that (everyone folds, for one); then deal another. Big bets are folded, to stay in the game.
    for (let guard = 0; guard < 5000; guard++) {
      const s = t.getSnapshot();
      const la = s.view?.legal;
      if (la && s.view!.board.length > 0) break;
      if (la) t.act(la.canCheck ? { type: 'check' } : la.callAmount > 30 ? { type: 'fold' } : { type: 'call' });
      else if (s.status === 'hand-over') t.nextHand();
      else vi.advanceTimersByTime(50);
    }
    const before = t.getSnapshot().view!;
    expect(before.legal).toBeTruthy(); // the hand really is in progress
    expect(before.board.length).toBeGreaterThan(0);
    t.destroy();
    const r = new LocalTable(settings(['human', 'bot', 'bot']), { prefs: PREFS, resume: true });
    const after = r.getSnapshot().view!;
    expect(after.handNumber).toBe(before.handNumber);
    expect(after.players.find((p) => p.id === after.viewerId)!.hole).toEqual(before.players.find((p) => p.id === before.viewerId)!.hole);
    expect(after.board).toEqual(before.board);
    expect(after.pot).toBe(before.pot);
    r.destroy();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('leaving after the last action but before "Hand over" still finishes that hand once, with its NEXT POT', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
    vi.useFakeTimers();
    const t = new LocalTable(settings(['human', 'human']), { prefs: PREFS });
    t.nextHand();
    // Everyone checks and calls to the showdown, stopping the moment the hand is complete.
    for (let guard = 0; guard < 1000 && t.getSnapshot().view?.phase !== 'complete'; guard++) {
      const s = t.getSnapshot();
      if (s.passTo) t.reveal(s.passTo);
      else if (s.view?.legal) t.act(s.view.legal.canCheck ? { type: 'check' } : { type: 'call' });
      else vi.advanceTimersToNextTimer();
    }
    const left = t.getSnapshot();
    expect(left.status).toBe('playing');
    expect(left.view!.phase).toBe('complete');
    expect(left.view!.carryOut).toBeGreaterThan(0); // tied chip leaders are both taxed
    t.destroy();
    const r = new LocalTable(settings(['human', 'human']), { prefs: PREFS, resume: true });
    r.nextHand(); // the app also asks for a deal on resume: it must not skip or replace this hand
    expect(r.getSnapshot().view!.handNumber).toBe(1);
    vi.advanceTimersByTime(5000);
    const after = r.getSnapshot();
    expect(after.status).toBe('hand-over');
    expect(after.history.length).toBe(1);
    expect(after.carry).toBe(left.view!.carryOut);
    expect(after.players.map((p) => p.stack)).toEqual(left.view!.players.map((p) => p.stack));
    expect(after.players.reduce((a, p) => a + p.stack, 0) + after.carry).toBe(600);
    r.destroy();
    vi.unstubAllGlobals();
  });
});
