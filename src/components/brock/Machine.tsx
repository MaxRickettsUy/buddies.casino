import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { CircleHelp, Music, Trophy, Volume2, VolumeX } from 'lucide-preact';
import {
  BETS, CELLS, COLS, LUCKY, MAX_WIN, MOTHERLODE, ROWS, RUSH_DIGS, SYMBOLS, TUNNEL,
  type BrockPlayer, type BrockSpin, type Rush, type Tile, cellsOf, settled, worth,
} from '../../../shared/brock.ts';
import type { JackpotView } from '../../../shared/slots.ts';
import { money } from '../../format.ts';
import { useSlotMusic } from '../../settings.ts';
import { playChip, playPayout, slotRoll, useMuted } from '../../sound.ts';
import { RulesShortcut } from '../RulesButton.tsx';
import { breakthrough, chime, clink, ding, jackpotBells, reelStop, rumble, smash, suspense, thud, useWorkSong } from './audio.ts';
import type { Mood } from './brockScene.ts';
import { type Locate, Mine } from './Mine.tsx';
import { BrockRules } from './Rules.tsx';
import { NAMES, Symbol } from './Symbols.tsx';
import './brock.css';

/** What's in each cell, and in the diamonds among them. */
interface Board { grid: Tile[]; gems: number[] }
const NO_GEMS: number[] = Array(CELLS).fill(0);
/** What a machine nobody has spun shows. It pays nothing, like any other board that shows no win. */
const OPENING: Board = {
  grid: ['ruby', 'helmet', 'sapphire', 'dumbbell', 'emerald', 'lantern', 'emerald', 'wild', 'amethyst', 'helmet', 'shaker', 'diamond', 'pick', 'lantern', 'ruby'],
  gems: NO_GEMS.map((_, i) => (i === 11 ? 5 : 0)),
};
const CHEERS = ['', 'Gains!', 'Absolute unit!', 'Shredded!', 'Unbreakable!'];
const tier = (x: number) => (x >= MAX_WIN ? 4 : x >= 100 ? 3 : x >= 30 ? 2 : x >= 10 ? 1 : 0);
const feetOf = (n: number) => `${n} ${n === 1 ? 'foot' : 'feet'}`;
const AUTO = 10;

const STOP_MS = 560;
const STAGGER_MS = 140;
/** How much longer each reel turns once one more diamond would start a Rush. */
const SUSPENSE_MS = 780;
/** From the start of a swing to the pickaxe landing (HIT_MS in brockScene.ts, which isn't loaded yet). */
const HIT_MS = 250;

const rushBoard = (gems: number[]): Board => ({ grid: gems.map((g): Tile => (g ? 'diamond' : 'rock')), gems });
const boardOf = (last: BrockSpin | null, bonus: Rush | null): Board =>
  bonus ? rushBoard(bonus.gems) : last ? { grid: settled(last), gems: last.gems } : OPENING;
/** Everything won so far in a round, a Rush's unpaid diamonds included. */
const winOf = (last: BrockSpin | null, bonus: Rush | null) => (bonus ? bonus.total + worth(bonus.gems) * bonus.bet + (last && !last.free ? (last.jackpot ?? 0) : 0) : (last?.total ?? 0));

/** When each reel stops, and which ones are waited for: those still turning with one diamond to go. */
function stopsOf(dealt: Tile[]) {
  let [extra, seen] = [0, 0];
  return Array.from({ length: COLS }, (_, col) => {
    const hot = seen === LUCKY - 1;
    if (hot) extra += SUSPENSE_MS;
    seen += column(dealt, col).filter((t) => t === 'diamond').length;
    return { at: STOP_MS + col * STAGGER_MS + extra, hot };
  });
}
function column<T>(cells: T[], col: number) { return Array.from({ length: ROWS }, (_, row) => cells[row * COLS + col]); }

interface Banner { title: string; detail: string; tier: number; gold?: true }
interface Props {
  player: BrockPlayer;
  jackpot?: JackpotView;
  play?: (bet: number) => void;
  onSpinning?: (spinning: boolean) => void;
  pending?: boolean;
  tools?: preact.ComponentChildren;
  /** Quick chat and reactions, either side of the line under the machine. */
  corners?: [preact.ComponentChildren, preact.ComponentChildren];
  children?: preact.ComponentChildren;
}

export function Machine({ player, jackpot, play, onSpinning, pending, tools, corners, children }: Props) {
  const { bank, last, bonus, serial, tunnels } = player;
  const [stake, setStake] = useState(bonus?.bet ?? last?.bet ?? BETS[0]);
  // At a table the page opens the rules; in the preview the machine shows them itself.
  const openRules = useContext(RulesShortcut);
  const [rules, setRules] = useState(false);
  const [music, setMusic] = useSlotMusic();
  const [muted, mute] = useMuted();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // What's on screen, which trails what the server has settled until the animation catches up.
  const [board, setBoard] = useState<Board>(() => boardOf(last, bonus));
  const [from, setFrom] = useState<Board | null>(null);
  const [lit, setLit] = useState<Set<number>>(new Set());
  const [caught, setCaught] = useState<Set<number>>(new Set());
  const [smashed, setSmashed] = useState<Set<number>>(new Set());
  const [fresh, setFresh] = useState<Set<number>>(new Set());
  const [hot, setHot] = useState(-1);
  const [digging, setDigging] = useState(false);
  const [rush, setRush] = useState(bonus);
  const [feet, setFeet] = useState(0);
  const [win, setWin] = useState(winOf(last, bonus));
  const [mood, setMood] = useState<Mood>('idle');
  const [hits, setHits] = useState(0);
  const [smashes, setSmashes] = useState(0);
  /** The rock's gone: from the breakthrough until the next paid spin. */
  const [open, setOpen] = useState(!!bonus);
  const [quake, setQuake] = useState(0);
  /** What's covering the machine: the diamonds pouring out, or the jackpot's gold. */
  const [flood, setFlood] = useState<'ice' | 'gold' | null>(null);
  const [active, setActive] = useState(false);
  const [running, setRunning] = useState(false);
  const [auto, setAuto] = useState(0);
  const [note, setNote] = useState('');
  const [banner, setBanner] = useState<Banner | null>(null);
  const cabinet = useRef<HTMLDivElement>(null);
  const reels = useRef<HTMLDivElement>(null);
  const locate = useRef<Locate | null>(null);
  const seen = useRef(serial);
  const skip = useRef<(() => void) | null>(null);

  useWorkSong(music && !muted, !!rush);
  useLayoutEffect(() => {
    onSpinning?.(active && !!play);
    return () => onSpinning?.(false);
  }, [active, !!play, onSpinning]);

  // Only a new serial plays. Other table news, or reconnecting, can't replay a payout.
  useLayoutEffect(() => {
    if (serial === seen.current) return;
    seen.current = serial;
    const settle = () => {
      setBoard(boardOf(last, bonus));
      setFrom(null);
      setLit(new Set());
      setCaught(new Set());
      setSmashed(new Set());
      setFresh(new Set());
      setHot(-1);
      setDigging(false);
      setRush(bonus);
      if (bonus) setOpen(true);
      setWin(winOf(last, bonus));
      setMood('idle');
      setFlood(null);
      setNote('');
      setActive(false);
    };
    setBanner(null);
    // A dig was taken at another table: the wallet brings the new balance and Rush.
    if (!last) {
      setRunning(false);
      setOpen(!!bonus);
      return settle();
    }

    const result = last;
    const { bet, free, dealt, wins, paid, total } = result;
    const pot = result.jackpot ?? 0;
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
      const started = !free && bonus;
      const ended = free && !bonus;
      const size = tier((ended ? total : paid) / bet);
      const next: Banner | null = pot
        ? { title: 'Jackpot!', detail: started ? `${money(pot)}, and a Diamond Rush` : money(pot), tier: 4, gold: true }
        : started
          ? { title: 'Diamond Rush!', detail: result.through ? 'He never stopped digging' : `${dealt.filter((t) => t === 'diamond').length} diamonds on one spin`, tier: 3 }
          : ended
            ? { title: result.motherlode ? 'Motherlode!' : size ? CHEERS[size] : 'All dug out', detail: `The Diamond Rush paid ${money(paid)}`, tier: result.motherlode ? 4 : Math.max(1, size) }
            : size
              ? { title: CHEERS[size], detail: money(paid), tier: size }
              : null;
      if (next) {
        setBanner(next);
        if (paid) playPayout(true, 0);
        if (pot) jackpotBells();
        else if (!started) chime(3 + size);
        bannerTimer = window.setTimeout(() => setBanner(null), pot ? 4500 : started ? 1700 : reduced ? 1800 : 2600);
        if (!started || pot) setMood('flex');
      }
      if (started) {
        setAuto(0);
        // It starts by itself once the banner's gone.
        setRunning(!!play);
      } else if (!bonus) setRunning(false);
    }

    /** Throws something small from one place on the cabinet to another. */
    function fly(kind: string, from: { x: number; y: number }, to: { x: number; y: number }, ms: number) {
      const el = document.createElement('i');
      el.className = `bb-fly ${kind}`;
      cabinet.current!.append(el);
      flying.add(el);
      const mid = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - cabinet.current!.clientHeight * 0.12 };
      el.animate(
        Array.from({ length: 13 }, (_, i) => {
          const u = i / 12;
          const v = 1 - u;
          return { transform: `translate(${v * v * from.x + 2 * v * u * mid.x + u * u * to.x}px, ${v * v * from.y + 2 * v * u * mid.y + u * u * to.y}px) translate(-50%, -50%) rotate(${u * 540}deg) scale(${1.2 - 0.6 * u})` };
        }),
        { duration: ms, easing: 'cubic-bezier(0.45, 0, 0.7, 1)', fill: 'forwards' },
      );
      later(ms, () => { el.remove(); flying.delete(el); });
    }
    const inCabinet = (x: number, y: number) => {
      const box = cabinet.current!.getBoundingClientRect();
      return { x: x - box.left, y: y - box.top };
    };
    const onRock = () => {
      const at = locate.current?.() ?? { x: 0, y: 0 };
      return inCabinet(at.x, at.y);
    };
    const onCell = (i: number) => {
      const box = reels.current!.getBoundingClientRect();
      return inCabinet(box.left + (box.width * ((i % COLS) + 0.5)) / COLS, box.top + (box.height * (Math.floor(i / COLS) + 0.5)) / ROWS);
    };
    /** Counts the win up to `to`. */
    async function count(start: number, to: number, ms: number) {
      const began = performance.now();
      while (performance.now() - began < ms) {
        setWin(start + Math.floor((to - start) * Math.min(1, (performance.now() - began) / ms)));
        await wait(32);
      }
      setWin(to);
    }
    /** One big swing, and the mine shakes as it lands. */
    async function hit() {
      setSmashes((n) => n + 1);
      await wait(HIT_MS);
      setQuake((n) => n + 1);
    }

    async function perform() {
      slotRoll();
      setHits((n) => n + 1);
      const stops = stopsOf(dealt);
      let shown = 0;
      stops.forEach(({ at, hot }, col) => {
        if (hot) later(stops[col - 1].at + 60, () => { setHot(col); suspense(); });
        const landing = column(dealt, col).flatMap((t, row) => (t === 'diamond' ? [row * COLS + col] : []));
        later(at, () => {
          reelStop(col);
          for (const cell of landing) {
            ding(++shown);
            setFresh((f) => new Set(f).add(cell));
          }
        });
      });
      await wait(stops[COLS - 1].at + 160);
      setHot(-1);
      setFrom(null);

      if (result.smashed.length) {
        setNote('Brock smash!');
        smash();
        await hit();
        for (const [i, cell] of result.smashed.entries()) {
          later(i * 80, () => {
            setBoard((b) => ({ ...b, grid: b.grid.map((t, at) => (at === cell ? 'wild' : t)) }));
            setSmashed((s) => new Set(s).add(cell));
          });
        }
        await wait(result.smashed.length * 80 + 420);
      }

      const picks = dealt.flatMap((t, cell) => (t === 'pick' ? [cell] : []));
      for (const [n, cell] of picks.entries()) {
        setCaught((c) => new Set(c).add(cell));
        fly('bb-pick', onCell(cell), onRock(), 320);
        later(320 - HIT_MS, () => setHits((h) => h + 1));
        await wait(320);
        clink(n);
        setFeet((f) => Math.min(TUNNEL, f + 1));
        await wait(130);
      }
      if (picks.length) {
        const left = TUNNEL - result.dug;
        if (left > 0) setNote(`${feetOf(picks.length)} deeper. ${left} to go`);
        await wait(240);
      }

      const line = paid - pot;
      if (line) {
        setLit(new Set(wins.flatMap((w) => cellsOf(w, settled(result)))));
        setNote(wins.length === 1 ? `${wins[0].ways === 1 ? '1 way' : `${wins[0].ways} ways`} on ${NAMES[wins[0].symbol]}` : `${wins.length} wins`);
        // A return smaller than the bet isn't dressed up as a win.
        if (line > bet) {
          chime(Math.min(6, 1 + Math.floor(Math.log2(1 + line / bet))));
          setMood('flex');
        }
        await count(0, line, Math.min(1400, 320 + 130 * Math.sqrt(line / bet)));
        await wait(line > bet ? 460 : 180);
        setLit(new Set());
      }

      if (pot) {
        setNote("That's not a diamond. That's gold!");
        await hit();
        breakthrough();
        await wait(350);
        setFlood('gold');
        await wait(1000);
        setWin(paid);
        setMood('flex');
        await wait(1000);
        setFlood(null);
      }

      if (bonus) {
        setMood('idle');
        if (result.lucky) setLit(new Set(dealt.flatMap((t, i) => (t === 'diamond' ? [i] : []))));
        setNote(result.through ? "He's through!" : 'Diamonds everywhere!');
        await wait(result.lucky ? 700 : 350);
        breakthrough();
        await hit();
        setOpen(true);
        await wait(650);
        setFlood('ice');
        // The diamonds cover the machine, and it's the Rush underneath when they've gone past.
        await wait(900);
        setLit(new Set());
        setFresh(new Set());
        setCaught(new Set());
        setBoard(rushBoard(bonus.gems));
        setRush(bonus);
        setWin(winOf(result, bonus));
        await wait(850);
      }
      finish();
    }

    /** A dig in the Rush: the rock shakes, and any diamonds in it come out one at a time. */
    async function digIn() {
      setDigging(true);
      setHits((n) => n + 1);
      rumble();
      await wait(HIT_MS);
      clink();
      await wait(330);
      setDigging(false);
      const had = result.gems.filter(Boolean).length - result.landed.length;
      let value = result.landed.reduce((n, cell) => n - result.gems[cell] * bet, worth(result.gems) * bet) + (total - paid);
      for (const [n, cell] of result.landed.entries()) {
        const gem = result.gems[cell];
        setBoard((b) => ({ grid: b.grid.map((t, i) => (i === cell ? 'diamond' : t)), gems: b.gems.map((g, i) => (i === cell ? gem : g)) }));
        setFresh((f) => new Set(f).add(cell));
        ding(had + n + 1);
        if (gem >= 10) { setQuake((q) => q + 1); chime(4); setNote(gem >= 100 ? 'Look at the size of that!' : 'A big one!'); }
        setWin((value += gem * bet));
        if (!n) setRush((r) => r && { ...r, left: RUSH_DIGS });
        await wait(gem >= 10 ? 620 : 240);
      }
      if (!result.landed.length) {
        thud();
        const left = bonus?.left ?? 0;
        setNote(left ? `Just rock. ${left} ${left === 1 ? 'dig' : 'digs'} left` : "That's all of it");
        await wait(left ? 260 : 600);
      } else await wait(180);
      if (!bonus) {
        if (result.motherlode) {
          setNote(`Every cell! All of it pays ${MOTHERLODE}×`);
          breakthrough();
          await hit();
          await wait(300);
          setFlood('ice');
          await wait(1800);
          setFlood(null);
        }
        setLit(new Set(result.gems.flatMap((g, i) => (g ? [i] : []))));
        setMood('flex');
        if (total !== value) await count(value, total, 900);
        chime(6);
        await wait(850);
      }
      finish();
    }

    setStake(bet);
    setActive(true);
    setLit(new Set());
    setCaught(new Set());
    setSmashed(new Set());
    setFresh(new Set());
    setNote('');
    setMood('idle');
    skip.current = finish;
    if (free) {
      // Counted down as he swings.
      setRush((r) => r && { ...r, left: Math.max(0, r.left - 1) });
    } else {
      setRush(null);
      setOpen(false);
      setWin(0);
      setFeet(result.dug - dealt.filter((t) => t === 'pick').length);
      setFrom(board);
      setBoard({ grid: dealt, gems: result.gems });
    }
    if (reduced) finish();
    else void (free ? digIn() : perform());
    return () => { clear(); clearTimeout(bannerTimer); };
  }, [serial]);

  // The strips are laid out: send each down to its new symbols, with a little give at the end.
  useLayoutEffect(() => {
    if (!from || !last) return;
    const stops = stopsOf(last.dealt);
    const strips = [...reels.current!.querySelectorAll<HTMLElement>('.bb-strip')];
    const moves = strips.map((el, col) => {
      const rows = el.childElementCount;
      const { at } = stops[col];
      return el.animate(
        [
          { transform: `translateY(${(-(rows - ROWS) / rows) * 100}%)`, easing: 'cubic-bezier(0.3, 0.1, 0.55, 1)' },
          { transform: `translateY(${(0.16 / rows) * 100}%)`, offset: at / (at + 150), easing: 'ease-out' },
          { transform: 'none' },
        ],
        { duration: at + 150, fill: 'backwards' },
      );
    });
    return () => moves.forEach((m) => m.cancel());
  }, [from]);

  // The whole machine jumps when something big lands.
  useEffect(() => {
    if (!quake || reduced) return;
    const jolt = cabinet.current!.animate(
      Array.from({ length: 9 }, (_, i) => ({ transform: `translate(${Math.sin(i * 2.4) * (8 - i)}px, ${Math.cos(i * 3.1) * (8 - i)}px)` })),
      { duration: 340 },
    );
    return () => jolt.cancel();
  }, [quake]);

  // A Rush carries on by itself, and so do the spins he's been asked for.
  useEffect(() => {
    if (!play || !running || !bonus || active || pending || banner || rules) return;
    const t = window.setTimeout(() => play(bonus.bet), 320);
    return () => clearTimeout(t);
  }, [running, serial, active, pending, banner, rules, !!play]);
  useEffect(() => {
    if (!auto || !play || active || pending || banner || rules || bonus) return;
    if (bank < stake) return setAuto(0);
    const t = window.setTimeout(() => { setAuto((n) => n - 1); play(stake); }, 380);
    return () => clearTimeout(t);
  }, [auto, serial, active, pending, banner, rules, bank, !!bonus, !!play]);
  useEffect(() => {
    if (mood !== 'flex' || active) return;
    const t = window.setTimeout(() => setMood('idle'), 2400);
    return () => clearTimeout(t);
  }, [mood, active]);

  const bet = bonus?.bet ?? stake;
  const index = BETS.indexOf(bet);
  const free = active ? !!last?.free : !!bonus;
  const balance = bank - (active ? (last?.paid ?? 0) : 0);
  const afford = !!bonus || bank >= bet;
  const locked = !play || active || !!pending || !!bonus || auto > 0;
  const dug = active && !free ? feet : (tunnels[bet] ?? 0);
  const togo = Math.max(0, TUNNEL - dug);
  const change = (delta: number) => { playChip(); setOpen(false); setStake(BETS[index + delta]); };
  const press = () => {
    if (active) return skip.current?.();
    if (banner) return setBanner(null);
    if (pending || !afford || !play) return;
    if (bonus) setRunning(true);
    play(bet);
  };
  const label = active ? 'Skip' : !play ? 'Watch' : 'Dig';
  const caption = note || (!play ? `Watching ${player.name}`
    : pending ? 'Digging…'
    : active ? 'Press again to skip'
    : bonus ? `${bonus.left} ${bonus.left === 1 ? 'dig' : 'digs'} left in the Diamond Rush`
    : !afford ? (bank < BETS[0] ? 'Out of chips' : 'Lower your bet to spin')
    : last ? `Last round ${money(last.total - last.bet, { sign: true })}. ${feetOf(togo)} to the diamonds`
    : `${feetOf(togo)} to the diamonds. Every pick digs one`);
  const found = rush ? board.gems.filter(Boolean).length : 0;

  // The pot has started again by the time the reels stop: keep showing what's been won until they do.
  const won = active ? last?.jackpot : undefined;
  const lastWinner = won ? null : jackpot?.last;
  const stops = from && last ? stopsOf(last.dealt) : null;
  /** A reel's strip: the new symbols, some to spin past, and the old ones it starts from. */
  const stripOf = (col: number): { tile: Tile; gem: number }[] => {
    const cells = (b: Board) => column(b.grid, col).map((tile, row) => ({ tile, gem: b.gems[row * COLS + col] }));
    if (!from || !stops) return cells(board);
    const length = Math.round((stops[col].at - STOP_MS) / 48) + 7;
    return [...cells(board), ...Array.from({ length }, (_, i) => ({ tile: SYMBOLS[(i * 3 + col * 5 + serial) % SYMBOLS.length] as Tile, gem: 0 })), ...cells(from)];
  };

  return (
    <section class="bb-room" data-spinning={(active && !!play) || undefined} aria-label="Brock Bottom">
      <div class="bb-tools">
        {jackpot && (
          <div class={`bb-jackpot${banner?.gold || flood === 'gold' ? ' hit' : ''}`} title={lastWinner ? `Last won by ${lastWinner.name} (${money(lastWinner.amount)})` : 'Shared by every Brock Bottom table'}>
            <Trophy size={15} aria-hidden="true" />
            <span class="bb-jackpot-label">Jackpot</span>
            <strong>{money(won ?? jackpot.amount)}</strong>
            {lastWinner && <span class="bb-jackpot-last">Last: {lastWinner.name} ({money(lastWinner.amount)})</span>}
          </div>
        )}
        <button onClick={openRules ?? (() => setRules(true))} aria-label="How to play"><CircleHelp size={19} /> Rules</button>
        <button onClick={() => setMusic(!music)} aria-label="Music" title={music ? 'Turn music off' : 'Turn music on'} aria-pressed={music}><Music size={18} /></button>
        <button onClick={mute} aria-label={muted ? 'Unmute' : 'Mute'}>{muted ? <VolumeX size={19} /> : <Volume2 size={19} />}</button>
        {tools}
      </div>
      <div class="bb-fit">
        <div ref={cabinet} class={`bb-cabinet${rush ? ' bb-rush' : ''}`}>
          <Mine locate={locate} progress={open ? 1 : Math.min(1, dug / TUNNEL)} mood={mood === 'idle' && open ? 'rush' : mood} hits={hits} smashes={smashes} open={open} />
          {!rush && (
            <div class={`bb-tunnel${togo <= 5 ? ' close' : ''}`} role="progressbar" aria-label="Tunnel dug" aria-valuemin={0} aria-valuemax={TUNNEL} aria-valuenow={dug}>
              <i style={{ width: `${(dug / TUNNEL) * 100}%` }} />
              <span><b key={togo}>{togo}</b> ft to the diamonds</span>
            </div>
          )}
          <div class="bb-sign">
            {rush ? (
              <>
                <span class="bb-sign-name">Diamond Rush</span>
                <span class="bb-digs" key={rush.left} role="img" aria-label={`${rush.left} digs left`}>
                  {Array.from({ length: RUSH_DIGS }, (_, i) => <span key={i} class={i < rush.left ? 'on' : ''}><Symbol tile="pick" /></span>)}
                </span>
                <span class="bb-sign-stat"><b key={found}>{found}</b>/{CELLS}</span>
              </>
            ) : <span class="bb-sign-name">Brock Bottom</span>}
          </div>
          <div class="bb-frame">
            <div class={`bb-reels${digging ? ' digging' : ''}`} ref={reels} role="img" aria-label={active ? (free ? 'Digging' : 'Reels spinning') : board.grid.map((t, i) => (board.gems[i] ? `${money(board.gems[i] * bet)} diamond` : t)).join(', ')}>
              {Array.from({ length: COLS }, (_, col) => (
                <div key={col} class={`bb-reel${hot === col ? ' hot' : ''}`}>
                  <div key={from ? serial : 'still'} class="bb-strip">
                    {stripOf(col).map(({ tile, gem }, row) => {
                      const i = row * COLS + col;
                      const on = row < ROWS;
                      const still = !from && on;
                      return (
                        <div key={row} class={`bb-cell bb-on-${tile}${still && lit.has(i) ? ' lit' : ''}${still && lit.size && !lit.has(i) ? ' dim' : ''}${still && caught.has(i) ? ' caught' : ''}${still && smashed.has(i) ? ' smashed' : ''}${on && fresh.has(i) ? ' fresh' : ''}`} style={{ '--i': i }}>
                          <Symbol tile={tile} gem={gem || 1} prize={gem ? money(gem * (last && (active || !bonus) ? last.bet : bet)) : undefined} />
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div class="bb-bar">
            <span class="bb-value bb-bank">Balance <b>{money(balance)}</b></span>
            <div class="bb-value bb-bet">
              <button disabled={locked || index <= 0} onClick={() => change(-1)} aria-label="Lower bet">−</button>
              <span>{free ? 'Free' : 'Bet'} <b>{money(bet)}</b></span>
              <button disabled={locked || index === BETS.length - 1} onClick={() => change(1)} aria-label="Raise bet">+</button>
            </div>
            <span class={`bb-value bb-win${win > bet ? ' up' : ''}`}>Win <b>{money(win)}</b></span>
            <button class={`bb-auto${auto ? ' on' : ''}`} disabled={!play || !!bonus || (!auto && !afford)} aria-pressed={auto > 0} aria-label={auto ? `Stop. ${auto} spins left` : `Spin ${AUTO} times`} onClick={() => setAuto(auto ? 0 : AUTO)}>
              {auto ? <>Stop <b>{auto}</b></> : <>Auto <b>×{AUTO}</b></>}
            </button>
            <button class="bb-spin" aria-label={active ? 'Skip animation' : free ? 'Dig' : 'Spin'} disabled={!play || (!active && (!!pending || !afford))} onClick={press}>
              <span>{label}</span>
            </button>
          </div>
          {flood && <div key={flood} class={`bb-flood bb-${flood}`} aria-hidden="true">{Array.from({ length: 90 }, (_, i) => <i key={i} style={{ '--i': i, '--x': `${(i * 61.8) % 100}%` }} />)}</div>}
          {banner && (
            <button class={`bb-banner bb-tier-${banner.tier}${banner.gold ? ' bb-gold' : ''}`} onClick={() => setBanner(null)}>
              <span class="bb-rays" aria-hidden="true" />
              {Array.from({ length: banner.tier * 11 }, (_, i) => <i key={i} style={{ '--i': i, '--x': `${(i * 61.8 + 9) % 100}%` }} />)}
              <strong>{banner.title}</strong>
              <span class="bb-detail">{banner.detail}</span>
            </button>
          )}
        </div>
      </div>
      <div class={`bb-info${corners ? ' has-corners' : ''}`} role="status">
        {corners && <div class="bb-corner">{corners[0]}</div>}
        <div class="bb-info-mid">
          <span>{caption}</span>
          {play && bonus && (!active || running) && (
            <button disabled={!!pending} onClick={() => { setBanner(null); setRunning(!running); }}>{running ? 'Pause' : 'Start digging'}</button>
          )}
        </div>
        {corners && <div class="bb-corner right">{corners[1]}</div>}
      </div>
      {children}
      {rules && <BrockRules onClose={() => setRules(false)} />}
    </section>
  );
}
