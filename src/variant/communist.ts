import { STANDARD_RULES } from '../engine/rules';
import type { TableView } from '../engine/view';
import type { Variant } from './types';

export const DEFAULT_TAX_RATE = 0.2;
export const TAX_RATES = [0.1, 0.2, 0.3, 0.5] as const;
export let TAX_RATE = DEFAULT_TAX_RATE;

/** House rule: the tax rate for this game (set when a table is created). */
export function setTaxRate(rate: number | undefined) {
  TAX_RATE = rate && rate > 0 && rate < 1 ? rate : DEFAULT_TAX_RATE;
}
export const pct = () => `${Math.round(TAX_RATE * 100)}%`;

/** Tax on one share: the rate (20% by default), floored to whole chips. The leader keeps the remainder. */
export function taxOn(share: number): number {
  return Math.floor(share * TAX_RATE);
}

/** Everyone tied for the most chips (at hand start) is a leader. */
export function leadersOf(stacks: Record<string, number>): Set<string> {
  const vals = Object.values(stacks);
  if (vals.length === 0) return new Set();
  const top = Math.max(...vals);
  if (top <= 0) return new Set();
  return new Set(Object.keys(stacks).filter((id) => stacks[id] === top));
}

const NOTE = /^(.+) \(chip leader\) taxed (\d+)/;

/** Taxes announced in a finished hand's log, by player name. */
export function taxesFromView(view: TableView): { id: string; name: string; amount: number }[] {
  const out: { id: string; name: string; amount: number }[] = [];
  for (const e of view.events) {
    if (e.t !== 'note') continue;
    const m = NOTE.exec(e.text);
    const p = m && view.players.find((x) => x.name === m[1]);
    if (m && p) out.push({ id: p.id, name: p.name, amount: Number(m[2]) });
  }
  return out;
}

/** Stacks before the blinds, rebuilt from a view (works mid-hand and after the awards). */
export function startStacksFromView(view: TableView): Record<string, number> {
  const won: Record<string, number> = {};
  if (view.phase === 'complete') {
    for (const r of view.results ?? []) for (const [id, amt] of Object.entries(r.shares)) won[id] = (won[id] ?? 0) + amt;
  }
  return Object.fromEntries(view.players.map((p) => [p.id, p.stack + p.total - (won[p.id] ?? 0)]));
}

export const communistPoker: Variant = {
  rules: {
    ...STANDARD_RULES,
    id: 'communist-poker',
    adjustPayouts({ state, results }) {
      const leaders = leadersOf(state.startStacks);
      let carry = 0;
      const notes: string[] = [];
      const taxed: Record<string, number> = {};
      for (const r of results) {
        for (const id of Object.keys(r.shares)) {
          if (!leaders.has(id)) continue;
          const tax = taxOn(r.shares[id]);
          if (tax <= 0) continue;
          r.shares[id] -= tax;
          carry += tax;
          taxed[id] = (taxed[id] ?? 0) + tax;
        }
      }
      for (const [id, tax] of Object.entries(taxed)) {
        const name = state.players.find((p) => p.id === id)!.name;
        notes.push(`${name} (chip leader) taxed ${tax}, into the NEXT POT`);
      }
      return { results, carry, notes };
    },
  },
  name: 'Communist Poker',
  configure(settings) { setTaxRate(settings.taxRate); },
  get tagline() { return `The chip leader pays ${pct()} of every pot they win. The next hand takes it.`; },
  get howToPlay() { return [
    "Plain No-Limit Hold'em, plus one change.",
    'The player with the most chips at the start of a hand wears the top hat 🎩.',
    `When the hat wins a pot, ${pct()} of their winnings (rounded down) is taxed into the NEXT POT.`,
    'The NEXT POT is dead money added to the next hand. Whoever wins that hand takes it.',
    'Tied for most chips? Everyone tied wears a hat and gets taxed. Splits and side pots are taxed on the hat’s share only.',
    'The tax can be taxed: if the hat wins a pot that includes the NEXT POT, the whole thing counts.',
  ]; },
  feltLabel: 'COMMUNIST POKER',
  seats: { min: 2, max: 6 },
  bots: {
    // The hat keeps only 80% of what it wins, so it needs better hands; short stacks chase the NEXT POT.
    decide(ctx, fallback) {
      const starts = startStacksFromView(ctx.view);
      const leaders = leadersOf(starts);
      const me = ctx.view.viewerId;
      if (!me) return fallback(ctx);
      const isLeader = leaders.has(me) && ctx.view.players.length > 1 && leaders.size < ctx.view.players.length;
      const myStart = starts[me] ?? 0;
      const top = Math.max(...Object.values(starts));
      const shortStack = myStart < top * 0.6;
      const carry = ctx.view.carryIn;
      const bonus = carry > 0 ? Math.min(2, carry / (ctx.view.config.bigBlind * 8)) : 0;
      return fallback({
        ...ctx,
        winShare: isLeader ? 1 - TAX_RATE : 1,
        looseness: (shortStack ? 1 : 0) + (isLeader ? 0 : bonus),
      });
    },
  },
  ui: {
    seatBadge(view, playerId) {
      const starts = startStacksFromView(view);
      return leadersOf(starts).has(playerId) && view.players.length > 1 ? { icon: '🎩', title: `Chip leader: taxed ${pct()} on wins` } : null;
    },
  },
};
