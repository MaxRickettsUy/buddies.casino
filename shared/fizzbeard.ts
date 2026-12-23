import type { JackpotView, SlotStats } from './slots.ts';
import type { TableCommon } from './types.ts';

/**
 * Fizzbeard's Folly: a five-reel, 243-way slot kept by a wizard who drinks his own potions. The
 * rules, the paytable and the view the server and browser share (docs/games/fizzbeard.md).
 */

/** Every bet is a multiple of 5, so a pay counted in fifths of the bet is always whole dollars. */
export const BETS = [5, 10, 15, 25, 50];
export const COLS = 5;
export const ROWS = 3;
export const CELLS = COLS * ROWS;

export const SYMBOLS = ['lime', 'cherry', 'orange', 'berry', 'toadstool', 'book', 'cat', 'hat'] as const;
export type PaySymbol = (typeof SYMBOLS)[number];

/**
 * The three balls. Each has its own fizz, which pays nothing and goes in it, and each fizz has the
 * ball's one-in-`odds` chance of making it run over, however full it looks.
 * - `mini` pops a few bubbles, each with a prize in it, on the spot.
 * - `minor` sets off a hiccup fit: a few free spins with a hiccup on every one.
 * - `fizz`, the big one Fizzbeard drinks from, starts Happy Hour.
 */
export const BALLS = ['mini', 'minor', 'fizz'] as const;
export type Ball = (typeof BALLS)[number];
export const OVERFLOW_ODDS: Record<Ball, number> = { mini: 20, minor: 27, fizz: 64 };
/** How much fizz has gone in each ball since it last ran over. */
export type Fizzes = Record<Ball, number>;

/** `wild` stands in for any paying symbol, and never lands on the first reel. */
export type Tile = PaySymbol | 'wild' | Ball;
export const isFizz = (t: Tile): t is Ball => (BALLS as readonly Tile[]).includes(t);

/** What three, four and five of a kind pay for each way, in fifths of the bet. */
export const PAYS: Record<PaySymbol, readonly [number, number, number]> = {
  lime: [1, 2, 3],
  cherry: [1, 2, 3],
  orange: [1, 2, 4],
  berry: [1, 2, 4],
  toadstool: [2, 3, 8],
  book: [2, 4, 12],
  cat: [3, 8, 25],
  hat: [5, 15, 50],
};

/** The mini's bubbles, and what's in each: a prize in bets, and how many bubbles in 100 have it. */
export const BUBBLES = 3;
export const BUBBLE_PRIZES: readonly (readonly [prize: number, inAHundred: number])[] = [[1, 80], [2, 13], [5, 6], [10, 1]];
/** The minor's hiccup fit: this many free spins, each with a small hiccup that turns this many symbols wild. */
export const FIT_SPINS = 3;
export const FIT_WILDS = 2;
/** One spin in this many, Fizzbeard hiccups and turns 2 to 4 symbols wild. */
export const HICCUP_ODDS = 16;
export const HAPPY_HICCUP_ODDS = 6;
/** Happy Hour: free spins, the swigs that count, and the extra round every fifth one buys. */
export const FREE_SPINS = 8;
export const MAX_SWIGS = 15;
export const SWIGS_PER_ROUND = 5;
export const EXTRA_SPINS = 3;
/** The most a whole round can pay, Happy Hour included, in bets. The jackpot is paid on top. */
export const MAX_WIN = 1000;

/** Free spins under way: Happy Hour, or a hiccup fit. */
export interface HappyHour {
  /** A hiccup fit, from the minor ball. Missing for Happy Hour. */
  fit?: true;
  left: number;
  bet: number;
  /** Fizz drunk so far. Every win is paid at 1 + this. */
  swigs: number;
  /** Paid so far in this round, the spin that set it off included. */
  total: number;
}

export interface Win {
  symbol: PaySymbol;
  /** Reels in a row from the left: 3, 4 or 5. */
  reels: number;
  ways: number;
  paid: number;
}

export interface FizzSpin {
  bet: number;
  free: boolean;
  /** A free spin in a hiccup fit. */
  fit: boolean;
  /** The fifteen symbols as they land, row by row, before any hiccup. */
  dealt: Tile[];
  /** The cells a hiccup turned wild; empty if he held it in. */
  hexed: number[];
  wins: Win[];
  /** What the wins were multiplied by: this spin's swigs already count. */
  mult: number;
  /** Free spins a fifth swig added on this spin. */
  extra: number;
  /** The balls that ran over. */
  over: Ball[];
  /** What each of the mini's bubbles paid, if it ran over. */
  bubbles: number[];
  /** Fizz in the balls as this spin's reels stopped, its own included (before any overflow empties one). */
  fizz: Fizzes;
  /** The progressive jackpot, if this spin won it: paid on top of the round's cap. Only a paid spin can. */
  jackpot?: number;
  /** What this spin paid: its wins, its bubbles and any jackpot. */
  paid: number;
  /** The whole round so far, earlier free spins included. */
  total: number;
  bonus: HappyHour | null;
}

export interface FizzPlayer {
  id: string;
  name: string;
  emoji: string | null;
  seat: number;
  npc: false;
  connected: boolean;
  bank: number;
  serial: number;
  fizz: Fizzes;
  /** Which of FLAVOURS is in the big ball: a new one each time it runs over. */
  flavour: number;
  bonus: HappyHour | null;
  last: FizzSpin | null;
}

export interface FizzbeardView extends TableCommon {
  game: 'fizzbeard';
  players: FizzPlayer[];
  seats: number;
  /** This game's own pot, shared by all its tables. */
  jackpot: JackpotView;
}

/** A player's record here: the same counts as the other slot keeps. */
export type FizzStats = SlotStats;

/** What's in the big ball. Only the look changes: the odds are the same in every flavour. */
export const FLAVOURS = [
  { name: 'Hex on the Beach', hi: '#ffd36b', mid: '#ff7a45', lo: '#d9215f' },
  { name: 'Mojinxto', hi: '#e4ff8a', mid: '#58cf4d', lo: '#0c8a63' },
  { name: 'Strawberry Hagarita', hi: '#ffb3c4', mid: '#fb3f73', lo: '#a80f55' },
  { name: 'Blue Lagoblin', hi: '#a8fff0', mid: '#22b8ee', lo: '#2b4fd0' },
  { name: 'Piña Cauldrona', hi: '#fffbb8', mid: '#ffcf2e', lo: '#ee7f12' },
  { name: 'Grape Balls of Fire', hi: '#f0b8ff', mid: '#a94bf2', lo: '#5a1fc0' },
] as const;
/** What's always in the small ones: like none of the flavours, so their fizz is easy to tell apart. */
export const SMALL_BREWS = {
  mini: { hi: '#ffffff', mid: '#b9c8ee', lo: '#6a7bb5' },
  minor: { hi: '#f0b877', mid: '#8f4a22', lo: '#43200f' },
} as const;

/**
 * How full a ball looks, 0 to 1. It climbs quickly at first and then ever more slowly, and only
 * an overflow reaches the brim. The look is all it is: see OVERFLOW_ODDS.
 */
export const fillOf = (fizz: number, ball: Ball = 'fizz') => 0.12 + 0.78 * (1 - Math.exp(-fizz / (OVERFLOW_ODDS[ball] * 0.38)));

/** What's left in the balls after a spin: those that ran over start again. */
export const emptied = ({ fizz, over }: Pick<FizzSpin, 'fizz' | 'over'>): Fizzes => ({
  mini: over.includes('mini') ? 0 : fizz.mini,
  minor: over.includes('minor') ? 0 : fizz.minor,
  fizz: over.includes('fizz') ? 0 : fizz.fizz,
});

/** The board that pays: as dealt, with a hiccup's wilds in place. */
export const settled = (spin: Pick<FizzSpin, 'dealt' | 'hexed'>): Tile[] => spin.dealt.map((t, i) => (spin.hexed.includes(i) ? 'wild' : t));

/** The cells that make up a win. */
export const cellsOf = (win: Pick<Win, 'symbol' | 'reels'>, grid: Tile[]) =>
  grid.flatMap((t, i) => (i % COLS < win.reels && (t === win.symbol || t === 'wild') ? [i] : []));
