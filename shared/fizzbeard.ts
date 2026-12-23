import type { SlotStats } from './slots.ts';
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
/** `wild` stands in for any symbol but fizz, and never lands on the first reel. `fizz` pays nothing: it goes in the ball. */
export type Tile = PaySymbol | 'wild' | 'fizz';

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

/** Each fizz that lands on a paid spin has this one-in-N chance of overflowing the ball, however full it looks. */
export const OVERFLOW_ODDS = 100;
/** One spin in this many, Fizzbeard hiccups and turns 2 to 4 symbols wild. */
export const HICCUP_ODDS = 16;
export const HAPPY_HICCUP_ODDS = 6;
/** Happy Hour: free spins, the swigs that count, and the extra round every fifth one buys. */
export const FREE_SPINS = 8;
export const MAX_SWIGS = 15;
export const SWIGS_PER_ROUND = 5;
export const EXTRA_SPINS = 3;
/** The most a whole round can pay, Happy Hour included, in bets. */
export const MAX_WIN = 1000;

export interface HappyHour {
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
  /** The fifteen symbols as they land, row by row, before any hiccup. */
  dealt: Tile[];
  /** The cells a hiccup turned wild; empty if he held it in. */
  hexed: number[];
  wins: Win[];
  /** What the wins were multiplied by: this spin's swigs already count. */
  mult: number;
  /** Free spins a fifth swig added on this spin. */
  extra: number;
  /** The ball ran over: Happy Hour starts. */
  overflow: boolean;
  /** Fizz in the ball as this spin's reels stopped, its own included (before any overflow empties it). */
  fizz: number;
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
  /** Fizz caught since the ball last ran over. */
  fizz: number;
  /** Which of FLAVOURS is in the ball: a new one each time it runs over. */
  flavour: number;
  bonus: HappyHour | null;
  last: FizzSpin | null;
}

export interface FizzbeardView extends TableCommon {
  game: 'fizzbeard';
  players: FizzPlayer[];
  seats: number;
}

/** A player's record here: the same counts as the other slot keeps. */
export type FizzStats = SlotStats;

/** What's in the ball. Only the look changes: the odds are the same in every flavour. */
export const FLAVOURS = [
  { name: 'Hex on the Beach', hi: '#ffd36b', mid: '#ff7a45', lo: '#d9215f' },
  { name: 'Mojinxto', hi: '#e4ff8a', mid: '#58cf4d', lo: '#0c8a63' },
  { name: 'Strawberry Hagarita', hi: '#ffb3c4', mid: '#fb3f73', lo: '#a80f55' },
  { name: 'Blue Lagoblin', hi: '#a8fff0', mid: '#22b8ee', lo: '#2b4fd0' },
  { name: 'Piña Cauldrona', hi: '#fffbb8', mid: '#ffcf2e', lo: '#ee7f12' },
  { name: 'Grape Balls of Fire', hi: '#f0b8ff', mid: '#a94bf2', lo: '#5a1fc0' },
] as const;

/**
 * How full the ball looks, 0 to 1. It climbs quickly at first and then ever more slowly, and only
 * an overflow reaches the brim. The look is all it is: see OVERFLOW_ODDS.
 */
export const fillOf = (fizz: number) => 0.12 + 0.78 * (1 - Math.exp(-fizz / 38));

/** The board that pays: as dealt, with a hiccup's wilds in place. */
export const settled = (spin: Pick<FizzSpin, 'dealt' | 'hexed'>): Tile[] => spin.dealt.map((t, i) => (spin.hexed.includes(i) ? 'wild' : t));

/** The cells that make up a win. */
export const cellsOf = (win: Pick<Win, 'symbol' | 'reels'>, grid: Tile[]) =>
  grid.flatMap((t, i) => (i % COLS < win.reels && (t === win.symbol || t === 'wild') ? [i] : []));
