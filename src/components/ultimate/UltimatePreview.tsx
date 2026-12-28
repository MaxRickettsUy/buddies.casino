import { useEffect, useMemo, useState } from 'preact/hooks';
import { LOOKS, LOOK_IDS, isLookId, lookBack } from '../../../shared/looks.ts';
import { type Bets, type UltimatePhase, addChip, clearSpot } from '../../../shared/ultimate.ts';
import { ENDINGS, type Ending, sampleUltimate } from './samples.ts';
import { type Placing, UltimateDock } from './UltimateDock.tsx';
import { UltimateTable } from './UltimateTable.tsx';

/**
 * /ultimate-preview: the Ultimate Poker table and dock (the same ones the game uses) with a sample
 * hand, at any point in it and ending any of four ways, for working on the design. Its choices are
 * kept in the address. Development only.
 */
const PHASES: UltimatePhase[] = ['betting', 'dealing', 'preflop', 'flop', 'river', 'showdown', 'result'];

function Pick<T extends string>({ label, value, onPick, options }: { label: string; value: T; onPick: (v: T) => void; options: [T, string][] }) {
  return (
    <label class="pk-pick">
      <span>{label}</span>
      <select value={value} onChange={(e) => onPick(e.currentTarget.value as T)}>
        {options.map(([v, name]) => (
          <option key={v} value={v}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

export function UltimatePreview() {
  const q = new URLSearchParams(location.search);
  const [phase, setPhase] = useState<UltimatePhase>(() => PHASES.find((p) => p === q.get('phase')) ?? 'betting');
  const [ending, setEnding] = useState<Ending>(() => ((q.get('ending') ?? '') in ENDINGS ? (q.get('ending') as Ending) : 'win'));
  const [players, setPlayers] = useState(() => String(Math.max(1, Math.min(6, Number(q.get('players')) || 4))));
  const [theme, setTheme] = useState(() => q.get('theme') ?? '');
  const [bets, setBets] = useState<Bets>({ ante: 25, trips: 5 });
  const [placing, setPlacing] = useState<Placing>(5);
  useEffect(() => {
    const next = new URLSearchParams({ phase, ending, players, ...(theme ? { theme } : {}) });
    history.replaceState(null, '', `/ultimate-preview?${next}`);
  }, [phase, ending, players, theme]);
  document.title = 'Ultimate Poker preview | buddies.casino';

  const themed = isLookId(theme) ? theme : null;
  const view = useMemo(() => sampleUltimate(phase, ending, Number(players), themed, bets), [phase, ending, players, themed, bets]);
  const next = () => setPhase(PHASES[(PHASES.indexOf(phase) + 1) % PHASES.length]);

  return (
    <div class={`app rl-preview${themed ? ' themed' : ''}`} data-theme={themed ?? undefined} style={themed ? { '--back-img': `url(${lookBack(themed)})` } : undefined}>
      <header class="topbar pk-preview-bar">
        <Pick label="Phase" value={phase} onPick={setPhase} options={PHASES.map((p) => [p, p[0].toUpperCase() + p.slice(1)])} />
        <Pick label="Ends" value={ending} onPick={setEnding} options={Object.entries(ENDINGS) as [Ending, string][]} />
        <Pick label="Players" value={players} onPick={setPlayers} options={['1', '2', '3', '4', '5', '6'].map((n) => [n, n])} />
        <Pick label="Theme" value={theme} onPick={setTheme} options={[['', 'Default'], ...LOOK_IDS.map((c): [string, string] => [c, LOOKS[c].name])]} />
      </header>
      <main class="rl-table">
        <UltimateTable view={view} me="me" mine={bets} onPlace={(b) => setBets(placing === 'eraser' ? clearSpot(bets, b) : addChip(bets, b, placing))} canBet={phase === 'betting'} onReact={() => {}} />
        <UltimateDock
          view={view}
          me={view.players.find((p) => p.id === 'me')!}
          skew={0}
          bets={bets}
          placing={placing}
          onPlacing={setPlacing}
          onBets={setBets}
          onUndo={null}
          onMove={next}
          onBuyback={() => {}}
        />
      </main>
    </div>
  );
}
