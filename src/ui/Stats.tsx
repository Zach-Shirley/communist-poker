import type { HandRecord, Snapshot } from '../host/table';
import { FeatList } from './FeatPanel';
import { chips } from './format';

const TAX = /^(.+) \(chip leader\) taxed (\d+)/;

export interface PlayerStats {
  id: string;
  name: string;
  /** Hands where this player took the biggest payout. */
  wins: number;
  won: number;
  biggest: number;
  hatHands: number;
  taxPaid: number;
}

/** Session totals per player, from the finished-hand records. Pure, so it is tested. */
export function computeStats(history: HandRecord[], players: { id: string; name: string }[]): { rows: PlayerStats[]; totalTax: number; biggestPot: number; carried: number } {
  const byId = new Map<string, PlayerStats>(players.map((p) => [p.id, { id: p.id, name: p.name, wins: 0, won: 0, biggest: 0, hatHands: 0, taxPaid: 0 }]));
  let totalTax = 0;
  let biggestPot = 0;
  let carried = 0;
  for (const h of history) {
    biggestPot = Math.max(biggestPot, h.pot);
    if (h.carryIn > 0) carried++;
    const entries = Object.entries(h.paid).filter(([, a]) => a > 0);
    const top = entries.reduce<[string, number] | null>((b, e) => (!b || e[1] > b[1] ? e : b), null);
    for (const [id, amt] of entries) {
      const r = byId.get(id);
      if (!r) continue;
      r.won += amt;
      r.biggest = Math.max(r.biggest, amt);
    }
    if (top) byId.get(top[0])!.wins++;
    for (const id of h.topStack) if (h.topStack.length < players.length) byId.get(id)!.hatHands++;
    for (const n of h.notes) {
      const m = TAX.exec(n);
      const row = m && [...byId.values()].find((r) => r.name === m[1]);
      if (m && row) { row.taxPaid += Number(m[2]); totalTax += Number(m[2]); }
    }
  }
  return { rows: [...byId.values()], totalTax, biggestPot, carried };
}

export function Stats({ snap }: { snap: Snapshot }) {
  const solo = snap.players.filter((p) => p.isHuman).length === 1;
  const names = snap.players.map((p) => ({ id: p.id, name: p.name }));
  const label = (id: string) => (solo && snap.players.find((p) => p.id === id)?.isHuman ? 'You' : names.find((n) => n.id === id)?.name ?? id);
  const { rows, totalTax, biggestPot, carried } = computeStats(snap.history, names);
  if (snap.history.length === 0) return <div className="stats"><div className="muted">Stats and history fill in as hands finish.</div><FeatList snap={snap} /></div>;
  return (
    <div className="stats">
      <div className="stat-tiles">
        <div><b>{snap.history.length}</b><span>hands</span></div>
        <div><b>{chips(totalTax)}</b><span>taxed in total</span></div>
        <div><b>{chips(biggestPot)}</b><span>biggest pot</span></div>
        <div><b>{carried}</b><span>NEXT POT hands</span></div>
      </div>
      <table className="stat-table">
        <thead><tr><th>Player</th><th title="Hands won (biggest payout)">Wins</th><th title="Total chips paid out to them">Won</th><th title="Hands started with the most chips">🎩</th><th title="Tax paid as chip leader">Taxed</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}><td>{label(r.id)}</td><td>{r.wins}</td><td>{chips(r.won)}</td><td>{r.hatHands}</td><td>{r.taxPaid ? chips(r.taxPaid) : '–'}</td></tr>
          ))}
        </tbody>
      </table>
      <FeatList snap={snap} />
      <h4 className="stat-h">Recent hands</h4>
      <ol className="hist">
        {snap.history.slice().reverse().slice(0, 30).map((h) => {
          const entries = Object.entries(h.paid).filter(([, a]) => a > 0).sort((a, b) => b[1] - a[1]);
          const tax = h.notes.map((n) => TAX.exec(n)).filter(Boolean).reduce((a, m) => a + Number(m![2]), 0);
          return (
            <li key={h.n}>
              <span className="hist-n">#{h.n}</span>
              <span className="hist-body">
                <b>{entries.map(([id]) => label(id)).join(' & ') || '—'}</b> won {chips(entries.reduce((a, e) => a + e[1], 0))}
                {h.hand ? <> with {h.hand}</> : <> (everyone folded)</>}
                {h.carryIn > 0 && <em> · incl. {chips(h.carryIn)} NEXT POT</em>}
                {tax > 0 && <em className="hist-tax"> · 🎩 taxed {chips(tax)}</em>}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
