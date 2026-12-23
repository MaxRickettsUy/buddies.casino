import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { CircleHelp, Music, Volume2, VolumeX } from 'lucide-preact';
import {
  BETS, COLS, FREE_SPINS, MAX_SWIGS, MAX_WIN, ROWS, SYMBOLS,
  type FizzPlayer, type FizzSpin, type Tile, cellsOf, fillOf, settled,
} from '../../../shared/fizzbeard.ts';
import { money } from '../../format.ts';
import { useSlotMusic } from '../../settings.ts';
import { playChip, playPayout, slotRoll, useMuted } from '../../sound.ts';
import { chime, glug, hiccup, overflowing, reelStop, swig, useJig } from './audio.ts';
import { Cellar } from './Cellar.tsx';
import { Cast, type Locate } from './Cast.tsx';
import { type Mood, brewOf } from './Fizzbeard.tsx';
import { FizzbeardRules } from './Rules.tsx';
import { NAMES, Symbol } from './Symbols.tsx';
import './fizzbeard.css';

/** What a machine nobody has spun shows. It pays nothing, like any other board that shows no win. */
const OPENING: Tile[] = ['cherry', 'hat', 'orange', 'cat', 'lime', 'book', 'lime', 'wild', 'berry', 'hat', 'toadstool', 'fizz', 'cat', 'book', 'cherry'];
const CHEERS = ['', 'Cheers!', 'Bottoms up!', 'Absolutely sloshed!', 'He drank the cellar!'];
const tier = (x: number) => (x >= MAX_WIN ? 4 : x >= 100 ? 3 : x >= 30 ? 2 : x >= 10 ? 1 : 0);

const STOP_MS = 620;
const STAGGER_MS = 150;
const stopAt = (col: number) => STOP_MS + col * STAGGER_MS;
const gridOf = (spin: FizzSpin | null) => (spin ? settled(spin) : OPENING);

/** A reel's strip: the new symbols, some to spin past, and the old ones it starts from. */
const stripOf = (col: number, to: Tile[], from: Tile[], seed: number): Tile[] => [
  ...column(to, col),
  ...Array.from({ length: 7 + col * 3 }, (_, i) => SYMBOLS[(i * 3 + col * 5 + seed) % SYMBOLS.length]),
  ...column(from, col),
];
const column = (grid: Tile[], col: number) => Array.from({ length: ROWS }, (_, row) => grid[row * COLS + col]);

interface Banner { title: string; detail: string; tier: number }
interface Props {
  player: FizzPlayer;
  play?: (bet: number) => void;
  onSpinning?: (spinning: boolean) => void;
  pending?: boolean;
  tools?: preact.ComponentChildren;
  /** The Rules button over the machine (off when the table's top bar has one). */
  showRules?: boolean;
  /** Quick chat and reactions, either side of the line under the machine. */
  corners?: [preact.ComponentChildren, preact.ComponentChildren];
  children?: preact.ComponentChildren;
}

export function Machine({ player, play, onSpinning, pending, tools, corners, showRules = true, children }: Props) {
  const { bank, last, bonus, serial } = player;
  const [stake, setStake] = useState(bonus?.bet ?? last?.bet ?? BETS[0]);
  const [rules, setRules] = useState(false);
  const [music, setMusic] = useSlotMusic();
  const [muted, mute] = useMuted();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // What's on screen, which trails what the server has settled until the animation catches up.
  const [grid, setGrid] = useState<Tile[]>(() => gridOf(last));
  const [from, setFrom] = useState<Tile[] | null>(null);
  const [lit, setLit] = useState<Set<number>>(new Set());
  const [caught, setCaught] = useState<Set<number>>(new Set());
  const [hexed, setHexed] = useState<Set<number>>(new Set());
  const [fizz, setFizz] = useState(player.fizz);
  const [splash, setSplash] = useState(0);
  const [flavour, setFlavour] = useState(player.flavour);
  const [hour, setHour] = useState(bonus);
  const [win, setWin] = useState(last?.total ?? bonus?.total ?? 0);
  const [mood, setMood] = useState<Mood>('idle');
  const [spilling, setSpilling] = useState(false);
  const [flood, setFlood] = useState(false);
  const [active, setActive] = useState(false);
  const [running, setRunning] = useState(false);
  const [note, setNote] = useState('');
  const [banner, setBanner] = useState<Banner | null>(null);
  const cabinet = useRef<HTMLDivElement>(null);
  const reels = useRef<HTMLDivElement>(null);
  const locate = useRef<Locate | null>(null);
  const seen = useRef(serial);
  const skip = useRef<(() => void) | null>(null);

  const swigs = hour?.swigs ?? 0;
  const tipsy = hour ? 0.25 + (0.75 * swigs) / MAX_SWIGS : 0;
  useJig(music && !muted, !!hour, tipsy);
  useLayoutEffect(() => {
    onSpinning?.(active && !!play);
    return () => onSpinning?.(false);
  }, [active, !!play, onSpinning]);

  // Only a new serial plays. Other table news, or reconnecting, can't replay a payout.
  useLayoutEffect(() => {
    if (serial === seen.current) return;
    seen.current = serial;
    const settle = () => {
      setGrid(gridOf(last));
      setFrom(null);
      setLit(new Set());
      setCaught(new Set());
      setHexed(new Set());
      setFizz(player.fizz);
      setFlavour(player.flavour);
      setHour(bonus);
      setWin(last?.total ?? bonus?.total ?? 0);
      setMood('idle');
      setSpilling(false);
      setFlood(false);
      setNote('');
      setActive(false);
    };
    setBanner(null);
    // A free spin was taken at another table: the wallet brings the new balance and Happy Hour.
    if (!last) {
      setRunning(false);
      return settle();
    }

    const result = last;
    const { bet, free, dealt, wins, paid, total, overflow, extra } = result;
    const board = settled(result);
    const timers = new Set<number>();
    const flying = new Set<HTMLElement>();
    let stopped = false;
    let bannerTimer = 0;
    const wait = (ms: number) => new Promise<void>((done) => timers.add(window.setTimeout(done, ms)));
    const later = (ms: number, act: () => void) => void timers.add(window.setTimeout(act, ms));
    const clear = () => {
      stopped = true;
      for (const t of timers) clearTimeout(t);
      for (const el of flying) el.remove();
      skip.current = null;
    };

    function finish() {
      if (stopped) return;
      clear();
      settle();
      const over = free && !bonus;
      const size = tier((over ? total : paid) / bet);
      const next: Banner | null = overflow
        ? { title: 'Happy Hour!', detail: `${FREE_SPINS} free spins, and every fizz is a swig`, tier: 3 }
        : over
          ? { title: size ? CHEERS[size] : 'Last orders', detail: `Happy Hour paid ${money(total)}`, tier: size }
          : size
            ? { title: CHEERS[size], detail: money(paid), tier: size }
            : null;
      if (next) {
        setBanner(next);
        if (paid || total) playPayout(true, 0);
        if (!overflow) chime(2 + size);
        bannerTimer = window.setTimeout(() => setBanner(null), reduced ? 1800 : 2600);
        if (size && !overflow) setMood('cheer');
      }
      if (!bonus || !free) setRunning(false);
    }

    /** Throws something small from one place on the cabinet to another. */
    function fly(kind: string, from: { x: number; y: number }, to: { x: number; y: number }, ms: number) {
      const el = document.createElement('i');
      el.className = `fz-fly ${kind}`;
      cabinet.current!.append(el);
      flying.add(el);
      const lift = Math.min(from.y, to.y) - cabinet.current!.clientHeight * 0.1;
      const at = (x: number, y: number, s: number) => `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${s})`;
      const mid = { x: (from.x + to.x) / 2, y: lift };
      el.animate(
        Array.from({ length: 13 }, (_, i) => {
          const u = i / 12;
          const v = 1 - u;
          return { transform: at(v * v * from.x + 2 * v * u * mid.x + u * u * to.x, v * v * from.y + 2 * v * u * mid.y + u * u * to.y, 1 - 0.45 * u) };
        }),
        { duration: ms, easing: 'cubic-bezier(0.45, 0, 0.7, 1)', fill: 'forwards' },
      );
      later(ms, () => { el.remove(); flying.delete(el); });
    }
    /** Where a point of his drawing, or a cell's middle, is on the cabinet. */
    const place = (rect: DOMRect, fx: number, fy: number) => {
      const box = cabinet.current!.getBoundingClientRect();
      return { x: rect.left - box.left + rect.width * fx, y: rect.top - box.top + rect.height * fy };
    };
    const onCast = (what: 'neck' | 'wand') => {
      const at = locate.current?.(what) ?? { x: 0, y: 0 };
      return place(new DOMRect(at.x, at.y), 0, 0);
    };
    const onCell = (i: number) => place(reels.current!.getBoundingClientRect(), ((i % COLS) + 0.5) / COLS, (Math.floor(i / COLS) + 0.5) / ROWS);

    async function perform() {
      slotRoll();
      for (let col = 0; col < COLS; col++) later(stopAt(col), () => reelStop(col));
      await wait(stopAt(COLS - 1) + 160);
      setFrom(null);

      if (result.hexed.length) {
        setMood('hiccup');
        setNote('Hic! A spell gets loose');
        hiccup();
        await wait(330);
        const wand = onCast('wand');
        for (const [i, cell] of result.hexed.entries()) {
          later(i * 90, () => fly('fz-bolt', wand, onCell(cell), 380));
          later(i * 90 + 380, () => {
            setGrid((g) => g.map((t, at) => (at === cell ? 'wild' : t)));
            setHexed((h) => new Set(h).add(cell));
          });
        }
        await wait(result.hexed.length * 90 + 640);
        setMood('idle');
      }

      const drops = dealt.flatMap((t, i) => (t === 'fizz' ? [i] : []));
      const before = result.fizz - drops.length;
      for (const [n, cell] of drops.entries()) {
        later(n * 230, () => {
          setCaught((c) => new Set(c).add(cell));
          fly('fz-drop', onCell(cell), onCast('neck'), 460);
        });
        later(n * 230 + 460, () => {
          setSplash((s) => s + 1);
          if (free) {
            setHour((h) => h && { ...h, swigs: Math.min(MAX_SWIGS, h.swigs + 1) });
            setMood('swig');
            swig(n + 1);
          } else {
            setFizz(before + n + 1);
            glug(fillOf(before + n + 1));
          }
        });
      }
      if (drops.length) {
        await wait(drops.length * 230 + (free ? 620 : 400));
        if (extra) {
          setHour((h) => h && { ...h, left: h.left + extra });
          setNote(`Another round! ${extra} more spins`);
          chime(3);
          await wait(900);
        }
        setMood('idle');
      }

      if (paid) {
        setLit(new Set(wins.flatMap((w) => cellsOf(w, board))));
        setNote(wins.length === 1 ? `${wins[0].ways === 1 ? '1 way' : `${wins[0].ways} ways`} to win on ${NAMES[wins[0].symbol]}` : `${wins.length} different wins`);
        // A return smaller than the bet isn't dressed up as a win.
        if (paid > bet || free) chime(Math.min(5, 1 + Math.floor(Math.log2(1 + paid / bet))));
        const ms = Math.min(1300, 420 + 120 * Math.sqrt(paid / bet));
        const start = performance.now();
        while (performance.now() - start < ms) {
          setWin(total - paid + Math.floor(paid * Math.min(1, (performance.now() - start) / ms)));
          await wait(32);
        }
        setWin(total);
        await wait(paid > bet || free ? 480 : 220);
      }

      if (overflow) {
        setLit(new Set());
        setNote('It’s running over!');
        setMood('alarm');
        overflowing();
        await wait(420);
        setSpilling(true);
        await wait(980);
        setFlood(true);
        // The brew covers the machine, and it's Happy Hour underneath when it drains.
        await wait(1000);
        setHour(bonus);
        setSpilling(false);
        setMood('cheer');
        await wait(1000);
      }
      finish();
    }

    setStake(bet);
    setActive(true);
    setLit(new Set());
    setCaught(new Set());
    setHexed(new Set());
    setNote('');
    setMood('idle');
    setWin(total - paid);
    // Counted down as the reels go round.
    if (free) setHour((h) => h && { ...h, left: Math.max(0, h.left - 1) });
    setFrom(grid);
    setGrid(dealt);
    skip.current = finish;
    if (reduced) finish();
    else void perform();
    return () => { clear(); clearTimeout(bannerTimer); };
  }, [serial]);

  // The strips are laid out: send each down to its new symbols, with a little give at the end.
  useLayoutEffect(() => {
    if (!from) return;
    const strips = [...reels.current!.querySelectorAll<HTMLElement>('.fz-strip')];
    const moves = strips.map((el, col) => {
      const rows = el.childElementCount;
      return el.animate(
        [
          { transform: `translateY(${(-(rows - ROWS) / rows) * 100}%)`, easing: 'cubic-bezier(0.3, 0.1, 0.55, 1)' },
          { transform: `translateY(${(0.16 / rows) * 100}%)`, offset: stopAt(col) / (stopAt(col) + 150), easing: 'ease-out' },
          { transform: 'none' },
        ],
        { duration: stopAt(col) + 150, fill: 'backwards' },
      );
    });
    return () => moves.forEach((m) => m.cancel());
  }, [from]);

  // A Happy Hour someone has started carries on by itself.
  useEffect(() => {
    if (!play || !running || !bonus || active || pending || banner || rules) return;
    const t = window.setTimeout(() => play(bonus.bet), 650);
    return () => clearTimeout(t);
  }, [running, serial, active, pending, banner, rules, !!play]);
  useEffect(() => {
    if (mood !== 'cheer' || active) return;
    const t = window.setTimeout(() => setMood('idle'), 2400);
    return () => clearTimeout(t);
  }, [mood, active]);

  const bet = bonus?.bet ?? stake;
  const index = BETS.indexOf(bet);
  const free = active ? !!last?.free : !!bonus;
  const balance = bank - (active ? (last?.paid ?? 0) : 0);
  const afford = !!bonus || bank >= bet;
  const locked = !play || active || !!pending || !!bonus;
  const change = (delta: number) => { playChip(); setStake(BETS[index + delta]); };
  const press = () => {
    if (active) return skip.current?.();
    if (banner) return setBanner(null);
    if (pending || !afford || !play) return;
    if (bonus) setRunning(true);
    play(bet);
  };
  const label = active ? 'Skip' : !play ? 'Watching' : free ? 'Free spin' : 'Spin';
  const caption = note || (!play ? `Watching ${player.name}`
    : pending ? 'Spinning…'
    : active ? 'Press again to skip'
    : bonus ? `${bonus.left} free ${bonus.left === 1 ? 'spin' : 'spins'} left`
    : !afford ? (bank < BETS[0] ? 'Out of chips' : 'Lower your bet to spin')
    : last ? `Last round ${money(last.total - last.bet, { sign: true })}`
    : 'Match three or more from the left. Fizz goes in the ball');
  // Happy Hour drinks the ball down a spin at a time.
  const fill = spilling || flood ? 1 : hour ? 0.1 + 0.88 * Math.min(1, hour.left / FREE_SPINS) : fillOf(fizz);

  return (
    <section class="fz-room" data-spinning={(active && !!play) || undefined} aria-label="Fizzbeard's Folly" style={brewOf(flavour)}>
      <div class="fz-tools">
        {showRules && <button onClick={() => setRules(true)} aria-label="How to play"><CircleHelp size={19} /> Rules</button>}
        <button onClick={() => setMusic(!music)} aria-label="Music" title={music ? 'Turn music off' : 'Turn music on'} aria-pressed={music}><Music size={18} /></button>
        <button onClick={mute} aria-label={muted ? 'Unmute' : 'Mute'}>{muted ? <VolumeX size={19} /> : <Volume2 size={19} />}</button>
        {tools}
      </div>
      <div class="fz-fit">
        <div ref={cabinet} class={`fz-cabinet${hour ? ' fz-happy' : ''}${spilling ? ' fz-quake' : ''}`} style={{ '--tipsy': tipsy }}>
          <div class="fz-scene">
            <Cellar />
            <Cast locate={locate} fill={fill} flavour={flavour} mood={mood} tipsy={tipsy} spilling={spilling} splash={splash} />
          </div>
          <div class="fz-sign">
            {hour ? (
              <>
                <span class="fz-sign-name">Happy Hour</span>
                <span class="fz-sign-stat"><b key={swigs}>{1 + swigs}×</b> wins</span>
                <span class="fz-sign-stat"><b>{hour.left}</b> left</span>
              </>
            ) : <span class="fz-sign-name">Fizzbeard’s Folly</span>}
          </div>
          <div class="fz-frame">
            <div class="fz-reels" ref={reels} role="img" aria-label={active ? 'Reels spinning' : grid.join(', ')}>
              {Array.from({ length: COLS }, (_, col) => (
                <div key={col} class="fz-reel">
                  <div key={from ? serial : 'still'} class="fz-strip">
                    {(from ? stripOf(col, grid, from, serial) : column(grid, col)).map((t, row) => {
                      const i = row * COLS + col;
                      const on = !from && row < ROWS;
                      return (
                        <div key={row} class={`fz-cell${on && lit.has(i) ? ' lit' : ''}${on && lit.size && !lit.has(i) ? ' dim' : ''}${on && caught.has(i) ? ' caught' : ''}${on && hexed.has(i) ? ' hexed' : ''}`}>
                          <Symbol tile={t} />
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div class="fz-bar">
            <span class="fz-value fz-bank">Balance <b>{money(balance)}</b></span>
            <div class="fz-value fz-bet">
              <button disabled={locked || index <= 0} onClick={() => change(-1)} aria-label="Lower bet">−</button>
              <span>{free ? 'Free' : 'Bet'} <b>{money(bet)}</b></span>
              <button disabled={locked || index === BETS.length - 1} onClick={() => change(1)} aria-label="Raise bet">+</button>
            </div>
            <span class="fz-value fz-win">Win <b>{money(win)}</b></span>
            <button class="fz-spin" aria-label={active ? 'Skip animation' : label} disabled={!play || (!active && (!!pending || !afford))} onClick={press}>
              <Crown />
              <span>{label}</span>
            </button>
          </div>
          {flood && <div class="fz-flood" aria-hidden="true">{Array.from({ length: 22 }, (_, i) => <i key={i} style={{ left: `${(i * 47) % 100}%`, '--i': i }} />)}</div>}
          {banner && (
            <button class={`fz-banner fz-tier-${banner.tier}`} onClick={() => setBanner(null)}>
              {banner.tier > 0 && Array.from({ length: 8 + banner.tier * 8 }, (_, i) => <i key={i} style={{ left: `${(i * 37 + 9) % 100}%`, '--i': i }} />)}
              <strong>{banner.title}</strong>
              <span>{banner.detail}</span>
            </button>
          )}
        </div>
      </div>
      <div class={`fz-info${corners ? ' has-corners' : ''}`} role="status">
        {corners && <div class="fz-corner">{corners[0]}</div>}
        <div class="fz-info-mid">
          <span>{caption}</span>
          {play && bonus && (!active || running) && (
            <button disabled={!!pending} onClick={() => { setBanner(null); setRunning(!running); }}>{running ? 'Pause' : 'Play free spins'}</button>
          )}
        </div>
        {corners && <div class="fz-corner right">{corners[1]}</div>}
      </div>
      {children}
      {rules && <FizzbeardRules onClose={() => setRules(false)} />}
    </section>
  );
}

/** The spin button: a crown cap, crimped round the edge. */
function Crown() {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      {Array.from({ length: 21 }, (_, i) => {
        const a = (i * 2 * Math.PI) / 21;
        return <circle key={i} cx={50 + 43 * Math.cos(a)} cy={50 + 43 * Math.sin(a)} r="6.6" />;
      })}
      <circle cx="50" cy="50" r="43" />
      <circle class="fz-crown-face" cx="50" cy="50" r="35" />
    </svg>
  );
}

