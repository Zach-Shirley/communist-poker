import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { PlayerAction } from '../engine/types';
import { LocalTable, type Snapshot } from '../host/table';
import { DEFAULT_SETTINGS, loadJSON, saveJSON, type GameSettings, type Preferences } from '../host/settings';
import { VARIANT } from '../variant';
import { ActionBar } from './ActionBar';
import { DecisionPanel, PassScreen } from './Decision';
import { chips } from './format';
import { Setup } from './Setup';
import { SidePanel } from './SidePanel';
import { setSoundEnabled, sfx } from './sound';
import { Table, ordinal } from './Table';
import { Tutorial } from './Tutorial';
import { leadersOf, rateLabel, startStacksFromView } from '../variant/communist';

export function App() {
  const [table, setTable] = useState<LocalTable | null>(null);
  const settings = loadJSON<GameSettings>('settings', DEFAULT_SETTINGS);

  const start = (s: GameSettings, resume = false) => {
    if (!resume) {
      saveJSON('settings', s);
      LocalTable.clearSession();
    }
    const t = new LocalTable(s, { resume });
    setTable(t);
    setTimeout(() => t.nextHand(), 300);
  };

  useEffect(() => () => table?.destroy(), [table]);

  if (!table) return <Setup initial={settings} onStart={(s) => start(s)} onResume={() => start(settings, true)} />;
  return <Game table={table} onQuit={() => { table.destroy(); setTable(null); }} onRestart={(s) => { table.destroy(); start(s); }} />;
}

function useSnapshot(table: LocalTable): Snapshot {
  return useSyncExternalStore(useCallback((cb) => table.subscribe(cb), [table]), table.getSnapshot);
}

function Game({ table, onQuit, onRestart }: { table: LocalTable; onQuit: () => void; onRestart: (s: GameSettings) => void }) {
  const snap = useSnapshot(table);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(() => !loadJSON<boolean>('tutorial-seen', false));
  const closeTutorial = () => { saveJSON('tutorial-seen', true); setTutorialOpen(false); };
  useEffect(() => {
    if (!tutorialOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeTutorial(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tutorialOpen]);
  const { view } = snap;
  useSounds(snap);

  const act = (a: PlayerAction) => table.act(a);
  const passName = snap.passTo ? snap.players.find((p) => p.id === snap.passTo)?.name ?? '' : null;
  const myTurn = !!view?.legal;
  const deciding = !!view?.decision;

  return (
    <div className="game">
      <header className="topbar">
        <div className="brand"><span className="suit-mark">♠</span> {VARIANT.name}</div>
        <div className="tb-info">
          <span>Hand <b>#{view?.handNumber ?? 0}</b></span>
          <span>Blinds <b>{snap.blinds.sb}/{snap.blinds.bb}</b></span>
          {snap.settings.blindsUp && <span>Up in <b>{snap.handsUntilLevel}</b></span>}
          {view && view.players.length > 1 && <span className="hat-pill">🎩 tax <b>{rateLabel(startStacksFromView(view))}</b></span>}
          {snap.carry > 0 && <span className="carry-pill">Next pot <b>{chips(snap.carry)}</b></span>}
        </div>
        <div className="tb-actions">
          <button className="icon-btn" aria-label="How to play" title="How to play" onClick={() => setTutorialOpen(true)}>?</button>
          <button className="icon-btn" onClick={() => setSettingsOpen(true)}>Settings</button>
          <button className="icon-btn" onClick={onQuit}>Menu</button>
        </div>
      </header>

      <div className="main">
        <div className="play">
          <Table snap={snap} />
          <div className="controls">
            {myTurn && view ? (
              <ActionBar view={view} onAct={act} />
            ) : deciding && view ? (
              <DecisionPanel view={view} onChoose={(id) => table.choose(id)} />
            ) : (
              <StatusBar snap={snap} onNext={() => table.nextHand()} onHold={() => table.holdAutoDeal()} />
            )}
          </div>
        </div>
        <SidePanel snap={snap} />
      </div>

      {passName && snap.passTo && <PassScreen name={passName} onReveal={() => table.reveal(snap.passTo!)} />}
      {snap.status === 'game-over' && <GameOver snap={snap} onAgain={() => onRestart(snap.settings)} onMenu={onQuit} />}
      {tutorialOpen && <Tutorial onClose={closeTutorial} />}
      {settingsOpen && <SettingsModal prefs={snap.prefs} onChange={(p) => table.setPrefs(p)} onClose={() => setSettingsOpen(false)} />}
    </div>
  );
}

function StatusBar({ snap, onNext, onHold }: { snap: Snapshot; onNext: () => void; onHold: () => void }) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!snap.autoDealAt) return;
    const t = setInterval(() => tick((x) => x + 1), 250);
    return () => clearInterval(t);
  }, [snap.autoDealAt]);
  useEffect(() => {
    if (snap.status !== 'hand-over') return;
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('.modal-back')) return;
      if (e.key === 'Enter' || e.key === ' ' || e.key.toLowerCase() === 'n') { e.preventDefault(); onNext(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [snap.status, onNext]);

  const view = snap.view;
  const name = (id: string | null) => snap.players.find((p) => p.id === id)?.name ?? '';
  let text: string;
  if (snap.status === 'game-over') text = 'Game over.';
  else if (snap.status === 'hand-over') text = 'Hand over.';
  else if (snap.thinkingId) text = `${name(snap.thinkingId)} is thinking…`;
  else if (view?.runout) text = 'All-in. Running out the board…';
  else if (view?.toActId) text = `Waiting for ${name(view.toActId)}…`;
  else text = 'Dealing…';
  const secs = snap.autoDealAt ? Math.max(0, Math.ceil((snap.autoDealAt - Date.now()) / 1000)) : null;

  return (
    <div className={`status-bar ${snap.status === 'hand-over' ? 'win' : ''}`}>
      <span>{text}</span>
      {snap.status === 'hand-over' && (
        <>
          {secs !== null && <button className="icon-btn" onClick={onHold}>Hold ({secs}s)</button>}
          <button className="btn primary" onClick={onNext}>Next hand <kbd>N</kbd></button>
        </>
      )}
    </div>
  );
}

function GameOver({ snap, onAgain, onMenu }: { snap: Snapshot; onAgain: () => void; onMenu: () => void }) {
  const humans = snap.players.filter((p) => p.isHuman);
  const winner = snap.players.find((p) => p.id === snap.winnerId);
  const solo = humans.length === 1 ? humans[0] : null;
  const unclaimed = winner ? (snap.history[snap.history.length - 1]?.carryOut ?? 0) : 0;
  // Players still in (a game ends when you bust) are placed by chips.
  const alive = snap.players.filter((p) => !p.finish).sort((a, b) => b.stack - a.stack);
  const place = (p: Snapshot['players'][number]) => p.finish ?? alive.indexOf(p) + 1;
  let title = winner ? `${winner.name} wins the table` : 'Game over';
  if (solo && winner?.id === solo.id) title = 'You win the table!';
  else if (solo && solo.busted) title = `You finished ${ordinal(solo.finish ?? snap.players.length)}`;
  return (
    <div className="modal-back">
      <div className="modal gameover">
        <div className="eyebrow">Game over</div>
        <h2>{title}</h2>
        <ol className="standings">
          {snap.players.slice().sort((a, b) => place(a) - place(b)).map((p) => (
            <li key={p.id}><span>{ordinal(place(p))}</span><b>{p.name}</b><span>{p.busted ? 'out' : chips(p.stack)}</span></li>
          ))}
        </ol>
        {unclaimed > 0 && <p className="gameover-note">The last NEXT POT ({chips(unclaimed)}) went to the winner, so nobody was left to chase it.</p>}
        <div className="modal-foot">
          <button className="btn ghost" onClick={onMenu}>Menu</button>
          <button className="btn primary" onClick={onAgain}>Play again</button>
        </div>
      </div>
    </div>
  );
}

function SettingsModal({ prefs, onChange, onClose }: { prefs: Preferences; onChange: (p: Partial<Preferences>) => void; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const speeds = [{ v: 1.6, l: 'Relaxed' }, { v: 1, l: 'Normal' }, { v: 0.5, l: 'Fast' }];
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <h2>Settings</h2>
        <div className="set-row">
          <span>Game speed</span>
          <div className="seg">
            {speeds.map((s) => <button key={s.v} className={prefs.speed === s.v ? 'on' : ''} onClick={() => onChange({ speed: s.v })}>{s.l}</button>)}
          </div>
        </div>
        <label className="toggle"><input type="checkbox" checked={prefs.sound} onChange={(e) => onChange({ sound: e.target.checked })} /><span>Sound effects</span></label>
        <label className="toggle"><input type="checkbox" checked={prefs.fourColor} onChange={(e) => onChange({ fourColor: e.target.checked })} /><span>Four-color deck<small>Clubs green, diamonds blue.</small></span></label>
        <label className="toggle"><input type="checkbox" checked={prefs.autoDeal} onChange={(e) => onChange({ autoDeal: e.target.checked })} /><span>Auto-deal the next hand</span></label>
        <div className="modal-foot"><span /><button className="btn primary" onClick={onClose}>Done</button></div>
      </div>
    </div>
  );
}

/** Synthesized sound effects driven by snapshot changes. */
function useSounds(snap: Snapshot) {
  const prev = useRef<Snapshot | null>(null);
  const hats = useRef('');
  useEffect(() => {
    setSoundEnabled(snap.prefs.sound);
    const p = prev.current;
    prev.current = snap;
    const v = snap.view;
    if (!p || !v) return;
    const pv = p.view;
    if (!pv || pv.handNumber !== v.handNumber) {
      sfx.card();
      const now = [...leadersOf(startStacksFromView(v))].sort().join(',');
      if (hats.current && now !== hats.current) setTimeout(sfx.hat, 600);
      hats.current = now;
      return;
    }
    const added = v.events.slice(pv.events.length);
    for (const e of added) {
      if (e.t === 'street') sfx.card();
      else if (e.t === 'action') {
        if (e.type === 'fold') sfx.fold();
        else if (e.type === 'check') sfx.check();
        else if (e.allIn) sfx.allin();
        else sfx.chips();
      } else if (e.t === 'award' && e.id === snap.viewerId) sfx.win();
      else if (e.t === 'reveal') sfx.turn();
      else if (e.t === 'note' && /\(chip leader\) taxed/.test(e.text)) setTimeout(sfx.tax, 350);
    }
    if (v.legal && !pv.legal) sfx.turn();
  }, [snap]);
}
