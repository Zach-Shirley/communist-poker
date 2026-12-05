import { useEffect, useState } from 'react';
import type { Snapshot } from '../host/table';
import { loadJSON, saveJSON } from '../host/settings';
import { FEATS, newFeats, type Feat } from './feats';
import '../feats.css';

const KEY = 'feats';
const humanOf = (snap: Snapshot) => snap.players.find((p) => p.isHuman)?.id ?? null;

/** Watches the history, saves new feats and shows a toast for each. Never blocks input. */
export function FeatToasts({ snap }: { snap: Snapshot }) {
  const [shown, setShown] = useState<Feat[]>([]);
  const id = humanOf(snap);
  const len = snap.history.length;
  useEffect(() => {
    if (!id) return;
    const earned = loadJSON<string[]>(KEY, []);
    const fresh = newFeats(snap.history, id, earned);
    if (!fresh.length) return;
    saveJSON(KEY, [...earned, ...fresh.map((f) => f.id)]);
    setShown((s) => [...s, ...fresh]);
    setTimeout(() => setShown((s) => s.filter((f) => !fresh.includes(f))), 4500);
  }, [len, id]);
  if (!shown.length) return null;
  return (
    <div className="feat-toast" role="status" aria-live="polite">
      {shown.map((f) => <div key={f.id}>Feat: <b>{f.name}</b> - {f.text}</div>)}
    </div>
  );
}

export function FeatList({ snap }: { snap: Snapshot }) {
  const id = humanOf(snap);
  const earned = new Set([...loadJSON<string[]>(KEY, []), ...(id ? newFeats(snap.history, id, []).map((f) => f.id) : [])]);
  return (
    <>
      <h4 className="stat-h">Feats ({earned.size}/{FEATS.length})</h4>
      <ul className="feat-list">
        {FEATS.map((f) => <li key={f.id} className={earned.has(f.id) ? 'got' : ''}>{earned.has(f.id) ? '★' : '☆'} <b>{f.name}</b> - {f.text}</li>)}
      </ul>
    </>
  );
}
