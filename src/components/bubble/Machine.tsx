import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { CircleHelp, Eraser, Volume2, VolumeX } from 'lucide-preact';
import {
  BETS, type Bets, type BubblePlayer, type Felt, HARDWAYS, LUCKY, LUCKY_IDS, NUMBERS, type Outcome,
  addChip, betTotal, betsProblem, call, canChange, doubled, edgeLabel, paysLabel, repeated,
} from '../../../shared/bubble.ts';
import { money } from '../../format.ts';
import { playChip, playChipsClear, playPayout, slotTone, useMuted } from '../../sound.ts';
import { Chip } from '../Chip.tsx';
import { Die } from '../craps/Dice.tsx';
import { RulesShortcut } from '../RulesButton.tsx';
import { Dome, type Roll } from './Dome.tsx';
import { BubbleRules } from './Rules.tsx';
import './bubble.css';

const CHIPS = [1, 5, 25, 100, 500] as const;
/** How long a phone keeps the dome up once the dice have landed. */
const SHOW_MS = 2000;
/** The bets on a phone's second tab. */
const SIDE_KINDS = ['lucky', 'hard', 'prop'];
type Placing = (typeof CHIPS)[number] | 'eraser';
const WORDS: Record<number, string> = { 6: 'SIX', 9: 'NINE' };
/** A bet as it's written on a chip: 25, 1k, 1.2k. */
const onChip = (n: number) => (n < 1000 ? String(n) : `${Math.floor(n / 100) / 10}k`);
const without = (bets: Bets, id: string): Bets =>
  Object.fromEntries(Object.entries(bets).filter(([b]) => b !== id && BETS.get(b)!.behind !== id));

/** What a roll did to the bets, wins first: "Place 6 won $7. Field lost $5." */
function summary(outcomes: readonly Outcome[]) {
  const label = (id: string) => BETS.get(id)!.label;
  const lost = outcomes.filter((o) => o.outcome === 'lose');
  const lines = [
    ...outcomes.filter((o) => o.outcome === 'win').map((o) => `${label(o.bet)} won ${money(o.paid!)}.`),
    ...(lost.length > 2 ? [`${lost.length} bets lost ${money(lost.reduce((n, o) => n + o.amount, 0))}.`] : lost.map((o) => `${label(o.bet)} lost ${money(o.amount)}.`)),
    ...outcomes.filter((o) => o.outcome === 'push').map((o) => `${label(o.bet)} came back.`),
    ...outcomes.filter((o) => o.outcome === 'travel').map((o) => `Come moved to ${o.to!.replace(/\D/g, '')}.`),
  ];
  return lines.length > 3 ? `${lines.slice(0, 3).join(' ')} (+${lines.length - 3} more)` : lines.join(' ');
}

interface Props {
  player: BubblePlayer;
  /** Rolls with the felt's bets as given; missing when it's someone else's machine. */
  play?: (bets: Bets) => void;
  onSpinning?: (spinning: boolean) => void;
  pending?: boolean;
  tools?: preact.ComponentChildren;
  /** Quick chat and reactions, either side of the line under the dome. */
  corners?: [preact.ComponentChildren, preact.ComponentChildren];
  children?: preact.ComponentChildren;
}

export function Machine({ player, play, onSpinning, pending, tools, corners, children }: Props) {
  const { bank, last, serial, recent } = player;
  const [roll, setRoll] = useState<Roll | null>(null);
  /** The felt as they'd have it for the next roll. Nothing moves on the server until they roll. */
  const [bets, setBets] = useState<Bets>(player.bets);
  const [undo, setUndo] = useState<Bets[]>([]);
  const [placing, setPlacing] = useState<Placing>(5);
  /** What the last roll did, until the next one. */
  const [result, setResult] = useState<Outcome[]>([]);
  const [note, setNote] = useState('');
  const [wins, setWins] = useState(0);
  /** On a phone, the dome fills the screen from the roll until its result has been seen. */
  const [show, setShow] = useState(false);
  const [tab, setTab] = useState<'main' | 'side'>('main');
  const openRules = useContext(RulesShortcut);
  const [rules, setRules] = useState(false);
  const [muted, mute] = useMuted();
  const seen = useRef(serial);

  // The server settles a roll before the dice move: until they land, the felt is as it was.
  const rolling = !!roll;
  const felt: Felt = rolling && last ? last.before : player;
  const shown = rolling && last ? last.before.bets : bets;
  const staked = betTotal(shown);
  const left = rolling && last ? bank - last.back - (last.reward ?? 0) : bank - (betTotal(bets) - betTotal(player.bets));
  const locked = !play || rolling || !!pending;

  useLayoutEffect(() => {
    onSpinning?.(rolling && !!play);
    return () => onSpinning?.(false);
  }, [rolling, !!play, onSpinning]);

  // Only a new serial rolls. Other table news, or reconnecting, can't replay one.
  useLayoutEffect(() => {
    if (serial === seen.current) return;
    seen.current = serial;
    setUndo([]);
    setResult([]);
    setNote('');
    if (last) {
      setRoll({ id: serial, dice: last.dice });
      setShow(true);
    } else {
      setRoll(null);
      setBets(player.bets);
    }
  }, [serial]);

  useEffect(() => {
    if (!show || rolling) return;
    const timer = setTimeout(() => setShow(false), SHOW_MS);
    return () => clearTimeout(timer);
  }, [show, rolling]);

  const land = () => {
    setRoll(null);
    setBets(player.bets);
    if (!last) return;
    setResult(last.outcomes);
    setNote(summary(last.outcomes));
    if (last.net > 0) {
      setWins((n) => n + 1);
      playPayout(false, 0.15);
      [523, 659, 784].forEach((hz, i) => slotTone(hz, 0.22, 0.07, 'triangle', hz, i * 0.09));
    } else if (last.net < 0) playChipsClear();
  };

  const change = (next: Bets, sound = true) => {
    const problem = betsProblem(player, next, bank);
    if (problem) return setNote(problem);
    setUndo((u) => [...u, bets]);
    setBets(next);
    setResult([]);
    setNote('');
    if (sound) playChip();
  };
  const tap = (id: string) => {
    if (locked) return;
    if (placing === 'eraser') return bets[id] ? change(without(bets, id)) : undefined;
    change({ ...bets, [id]: addChip(bets, id, placing, player.point) ?? (bets[id] ?? 0) + placing });
  };
  const clear = () => change(Object.fromEntries(Object.entries(bets).filter(([id]) => player.bets[id] && !canChange(id, player))));
  const twice = doubled(player, bets);
  const again = last ? repeated(player, bets, last.before.bets) : bets;
  const more = (next: Bets) => betTotal(next) > betTotal(bets);

  const paid = useMemo(() => new Map(result.filter((o) => o.outcome === 'win').map((o) => [o.bet, o.paid!])), [result]);
  const lost = useMemo(() => new Set(result.filter((o) => o.outcome === 'lose').map((o) => o.bet)), [result]);
  /** The chip on a bet, and what it just won. */
  const chips = (id: string) => (
    <>
      {!!shown[id] && <span class={`bub-chip${canChange(id, felt) ? '' : ' held'}`} key={shown[id]}>{onChip(shown[id])}</span>}
      {paid.has(id) && <span class="bub-paid" key={`paid${serial}`}>+{money(paid.get(id)!)}</span>}
    </>
  );
  const spot = (id: string, cls: string, face: preact.ComponentChildren, chip = true) => (
    <button type="button" class={`bub-spot ${cls}${paid.has(id) ? ' won' : ''}${lost.has(id) ? ' lost' : ''}`} data-bet={id} aria-disabled={locked}
      title={`${BETS.get(id)!.label}. Pays ${paysLabel(id, felt.point)}. House edge ${edgeLabel(id)}.`}
      aria-label={`${BETS.get(id)!.label}${shown[id] ? `, ${money(shown[id])} down` : ''}`} onClick={() => tap(id)}>
      {face}
      {chip && chips(id)}
    </button>
  );
  const pair = (a: number, b: number) => <span class="bub-pair"><Die face={a} size={17} /><Die face={b} size={17} /></span>;

  const said = rolling ? 'Dice are out' : last ? call(last.before.point, last.dice) : felt.point ? `The point is ${felt.point}.` : 'Bet the Pass Line and roll.';
  const side = betTotal(Object.fromEntries(Object.entries(shown).filter(([id]) => SIDE_KINDS.includes(BETS.get(id)!.kind))));
  const net = rolling ? 0 : (last?.net ?? 0);
  const history = rolling ? recent.slice(1) : recent;

  return (
    <section class={`bub-room${show ? ' show' : ''}`} data-spinning={(rolling && !!play) || undefined} aria-label="Bubble Craps">
      <div class="bub-machine">
        <div class="bub-stage">
          <div class="bub-tools">
            <button onClick={openRules ?? (() => setRules(true))} aria-label="How to play"><CircleHelp size={19} /> Rules</button>
            <button onClick={mute} aria-label={muted ? 'Unmute' : 'Mute'}>{muted ? <VolumeX size={19} /> : <Volume2 size={19} />}</button>
            {tools}
          </div>
          <Dome dice={recent[0] ?? [3, 4]} roll={roll} wins={wins} onLanded={land} />
          {/* A phone only: over the dome while it's up. Tap to skip the throw, then to get back. */}
          <button type="button" class="bub-show" aria-label={rolling ? 'Skip to the result' : 'Back to your bets'} onClick={() => (rolling ? land() : setShow(false))}>
            {!rolling && <><strong>{said}</strong>{net !== 0 && <b class={net > 0 ? 'up' : ''}>{money(net, { sign: true })}</b>}</>}
            <span>{rolling ? 'Tap to skip' : note}</span>
          </button>
          <div class="bub-call" role="status">
            {corners && <div class="bub-corner">{corners[0]}</div>}
            <div class="bub-said"><strong>{said}</strong><span>{note}</span></div>
            {corners && <div class="bub-corner right">{corners[1]}</div>}
          </div>
        </div>

        <div class="bub-tabs" role="tablist" aria-label="Bets">
          {(['main', 'side'] as const).map((t) => {
            const down = t === 'side' ? side : staked - side;
            return <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{t === 'main' ? 'Main bets' : 'Side bets'}{!!down && <i>{money(down)}</i>}</button>;
          })}
        </div>
        <div class={`bub-felt on-${tab}`}>
          <div class="bub-lucky">
            <span class="bub-lucky-name" aria-hidden="true">Lucky Roller</span>
            {LUCKY_IDS.map((id) => spot(id, `bub-lucky-${id}`, (
              <>
                <span class="bub-tiles">{LUCKY[id].needs.map((n) => <i key={n} class={felt.hits.includes(n as never) ? 'on' : ''}>{n}</i>)}</span>
                <span class="bub-name">{LUCKY[id].label}</span>
                <span class="bub-pays">{LUCKY[id].pays} to 1</span>
              </>
            )))}
          </div>

          <div class="bub-point"><span class={`bub-puck${felt.point ? ' on' : ''}`}>{felt.point ? 'On' : 'Off'}</span> Pass Line point{felt.point ? `: ${felt.point}` : ''}</div>
          <div class="bub-numbers">
            {NUMBERS.map((n) => {
              const come = `come${n}`;
              return (
                <div key={n} class={`bub-number${felt.point === n ? ' point' : ''}`}>
                  {spot(`buy${n}`, 'bub-buy', <span>Buy</span>)}
                  {spot(shown[come] ? `odds-${come}` : `place${n}`, 'bub-box', (
                    <>
                      <b data-digit={n}>{WORDS[n] ?? n}</b>
                      {felt.point === n && <span class="bub-puck on">On</span>}
                      {!!shown[come] && <span class="bub-chip come held">{onChip(shown[come])}</span>}
                      {paid.has(come) && <span class="bub-paid">+{money(paid.get(come)!)}</span>}
                    </>
                  ))}
                  {spot(`place${n}`, 'bub-place', <span>Place <i>{paysLabel(`place${n}`).replace(' to ', ':')}</i></span>, !!shown[come])}
                </div>
              );
            })}
          </div>
          {spot('come', 'bub-come', <span class="bub-name">Come</span>)}
          {spot('field', 'bub-field', <><span class="bub-field-numbers"><em>2<small>pays double</small></em>3 4 9 10 11<em>12<small>pays double</small></em></span><span class="bub-name">Field</span></>)}
          <div class="bub-line">
            {spot('pass', 'bub-pass', <span class="bub-name">Pass Line</span>)}
            {spot('odds-pass', 'bub-odds', <><span class="bub-name">Odds</span><span class="bub-pays">{felt.point ? paysLabel('odds-pass', felt.point) : 'after a point'}</span></>)}
          </div>

          <div class="bub-side">
            <h3>Hard ways</h3>
            <div class="bub-pairs">{HARDWAYS.map((n) => <div key={n}>{spot(`hard${n}`, 'bub-prop', <>{pair(n / 2, n / 2)}<span class="bub-pays">{paysLabel(`hard${n}`)}</span></>)}</div>)}</div>
            <h3>One roll bets</h3>
            {spot('any7', 'bub-prop wide red', <><span class="bub-name">Seven</span><span class="bub-pays">4 to 1</span></>)}
            <div class="bub-pairs">
              {spot('aces', 'bub-prop', <>{pair(1, 1)}<span class="bub-pays">30 to 1</span></>)}
              {spot('twelve', 'bub-prop', <>{pair(6, 6)}<span class="bub-pays">30 to 1</span></>)}
              {spot('acedeuce', 'bub-prop', <>{pair(1, 2)}<span class="bub-pays">15 to 1</span></>)}
              {spot('yo', 'bub-prop', <>{pair(5, 6)}<span class="bub-pays">15 to 1</span></>)}
            </div>
            <div class="bub-pairs">
              {spot('horn', 'bub-prop', <><span class="bub-name">Horn</span><span class="bub-pays">2, 3, 11, 12</span></>)}
              {spot('ce', 'bub-prop', <><span class="bub-name">C&amp;E</span><span class="bub-pays">craps or 11</span></>)}
            </div>
            {spot('anycraps', 'bub-prop wide red', <><span class="bub-name">Any craps</span><span class="bub-pays">7 to 1</span></>)}
          </div>
        </div>

        <div class="bub-dock">
          <div class="bub-history" role="img" aria-label={history.length ? `Last rolls: ${history.map(([a, b]) => a + b).join(', ')}` : 'No rolls yet'}>
            {history.map(([a, b], i) => <span key={history.length - i} class={a + b === 7 ? 'seven' : ''}>{a + b}</span>)}
          </div>
          <div class="bub-money">
            <span>Bankroll <b>{money(left)}</b></span>
            <span>Bets <b>{money(staked)}</b></span>
            {!rolling && !!last && last.net !== 0 && <span class={last.net > 0 ? 'up' : ''}>Last roll <b>{money(last.net, { sign: true })}</b></span>}
          </div>
          {play && (
            <div class="bub-controls">
              <div class="bub-rack" role="radiogroup" aria-label="Chip">
                {CHIPS.map((c) => (
                  <button key={c} type="button" role="radio" aria-checked={placing === c} aria-label={`$${c} chip`} class={`chip-btn rl-pick${placing === c ? ' on' : ''}`} onClick={() => setPlacing(c)}><Chip value={c} size={44} /></button>
                ))}
                <button type="button" role="radio" aria-checked={placing === 'eraser'} aria-label="Take a bet down" title="Take a bet down" class={`rl-eraser${placing === 'eraser' ? ' on' : ''}`} onClick={() => setPlacing('eraser')}><Eraser size={18} aria-hidden="true" /></button>
              </div>
              <div class="bub-acts">
                <button type="button" disabled={locked || !undo.length} onClick={() => { setBets(undo[undo.length - 1]); setUndo(undo.slice(0, -1)); setNote(''); }}>Undo</button>
                <button type="button" disabled={locked || !Object.keys(bets).some((id) => !player.bets[id] || canChange(id, player))} onClick={clear}>Clear</button>
                <button type="button" disabled={locked || !more(twice)} onClick={() => change(twice)}>Double</button>
                <button type="button" disabled={locked || !more(again)} onClick={() => change(again)}>Repeat</button>
              </div>
              <button type="button" class="bub-roll" disabled={!rolling && (!!pending || !staked)} aria-label={rolling ? 'Skip to the result' : 'Roll'}
                onClick={() => (rolling ? land() : play(bets))}>{rolling ? 'Skip' : 'Roll'}</button>
            </div>
          )}
          {children}
        </div>
      </div>
      {rules && <BubbleRules onClose={() => setRules(false)} />}
    </section>
  );
}
