import { useState } from 'react';
import { PROGRESSIVE, TAX_RATE, pct } from '../variant/communist';

const steps = (): { icon: string; title: string; body: string; demo?: string[] }[] => [
  { icon: '🎩', title: 'Find the top hat', body: "This is Hold'em with one twist. Whoever starts a hand with the most chips wears the hat, and it moves when the lead changes. Everyone starts level, so on the first hand you all wear one." },
  { icon: '🧾', title: 'The leader gets taxed', body: `When the hat wins a pot, ${PROGRESSIVE ? 'a share of' : pct() + ' of'} the winnings is taken (rounded down${PROGRESSIVE ? ': 10% when barely ahead, up to 50% when far ahead' : ''}). Lose the pot or fold, and nothing is taxed.`, demo: ['Pot 200', `→ hat keeps ${200 - Math.floor(200 * (PROGRESSIVE ? 0.2 : TAX_RATE))}`, `→ ${Math.floor(200 * (PROGRESSIVE ? 0.2 : TAX_RATE))} taxed`] },
  { icon: '💰', title: 'It all goes to the NEXT POT', body: "Taxed chips pile up in the NEXT POT. It joins the next hand as free money, and anyone can win it. If the hat wins that one too, the carried chips are taxed again." },
  { icon: '🎯', title: 'Play your side', body: `Short on chips? The NEXT POT is your way back, so play a little looser. Leading? Pick spots carefully: every pot you win costs you ${PROGRESSIVE ? 'a lot' : pct()}. Keys: F fold · C check/call · R raise · A all-in.` },
];

export function Tutorial({ onClose }: { onClose: () => void }) {
  const STEPS = steps();
  const [i, setI] = useState(0);
  const step = STEPS[i];
  const last = i === STEPS.length - 1;
  return (
    <div className="modal-back" role="dialog" aria-modal="true" aria-label="How to play">
      <div className="modal tutorial">
        <div className="eyebrow">How to play · {i + 1} of {STEPS.length}</div>
        <div className="tut-icon" key={i}>{step.icon}</div>
        <h2>{step.title}</h2>
        <p className="tut-body">{step.body}</p>
        {step.demo && <div className="tut-demo">{step.demo.map((d) => <span key={d}>{d}</span>)}</div>}
        <div className="tut-dots">{STEPS.map((_, k) => <button key={k} className={k === i ? 'on' : ''} aria-label={`Step ${k + 1}`} onClick={() => setI(k)} />)}</div>
        <div className="modal-foot">
          <button className="btn ghost" onClick={onClose}>{last ? 'Close' : 'Skip'}</button>
          <span style={{ display: 'flex', gap: 8 }}>
            {i > 0 && <button className="btn ghost" onClick={() => setI(i - 1)}>Back</button>}
            <button className="btn primary" onClick={() => (last ? onClose() : setI(i + 1))}>{last ? "Let's play" : 'Next'}</button>
          </span>
        </div>
      </div>
    </div>
  );
}
