import type { HandRecord } from '../host/table';

export interface Feat { id: string; name: string; text: string }

export const FEATS: Feat[] = [
  { id: 'tax-dodger', name: 'Tax Dodger', text: 'Win a NEXT POT of 100 or more.' },
  { id: 'tall-hat', name: 'Tall Hat', text: 'Win a hand while wearing the hat, and pay the tax.' },
  { id: 'redistributor', name: 'Redistributor', text: 'Win 3 NEXT POTs in one game.' },
  { id: 'hat-trick', name: 'Hat Trick', text: 'Win 3 hands in a row.' },
  { id: 'uprising', name: 'Uprising', text: 'Take the chip lead from the hat.' },
];

const TAX = /\(chip leader\) taxed (\d+)/;

const topWinner = (h: HandRecord): string | null => {
  let best: [string, number] | null = null;
  for (const [id, a] of Object.entries(h.paid)) if (a > 0 && (!best || a > best[1])) best = [id, a];
  return best ? best[0] : null;
};

/** Every feat the history earns for this player. Pure. */
export function featsEarned(history: HandRecord[], humanId: string): string[] {
  const got = new Set<string>();
  let streak = 0;
  let pots = 0;
  history.forEach((h, i) => {
    const won = topWinner(h) === humanId;
    streak = won ? streak + 1 : 0;
    if (streak >= 3) got.add('hat-trick');
    if (won && h.carryIn > 0) pots++;
    if (pots >= 3) got.add('redistributor');
    if (won && h.carryIn >= 100) got.add('tax-dodger');
    const wearing = h.topStack.length === 1 && h.topStack[0] === humanId;
    if (won && wearing && h.notes.some((n) => TAX.test(n))) got.add('tall-hat');
    const prev = history[i - 1];
    if (wearing && prev && prev.topStack.length === 1 && prev.topStack[0] !== humanId) got.add('uprising');
  });
  return FEATS.map((f) => f.id).filter((id) => got.has(id));
}

/** Feats earned in this history that are not already in `already`. */
export function newFeats(history: HandRecord[], humanId: string, already: string[]): Feat[] {
  const have = new Set(already);
  return featsEarned(history, humanId).filter((id) => !have.has(id)).map((id) => FEATS.find((f) => f.id === id)!);
}
