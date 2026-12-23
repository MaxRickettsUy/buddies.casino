import type { JackpotView, SlotStats } from './slots.ts';
import type { TableCommon } from './types.ts';

/**
 * Brock Bottom: a five-reel, 243-way slot down a diamond mine, dug by a very strong man. The
 * rules, the paytable and the view the server and browser share (docs/games/brock.md).
 */

/** Every bet is a multiple of 5, so a pay counted in fifths of the bet is always whole dollars. */
export const BETS = [5, 10, 15, 25, 50];
export const COLS = 5;
export const ROWS = 3;
export const CELLS = COLS * ROWS;

export const SYMBOLS = ['emerald', 'amethyst', 'sapphire', 'ruby', 'topaz', 'tourmaline', 'opal', 'sunstone'] as const;
export type PaySymbol = (typeof SYMBOLS)[number];

/**
 * `wild` is dynamite: it stands in for any paying symbol, and never lands on the first reel.
 * `pick` digs a foot of tunnel and `diamond` has a prize in it; neither pays on a line.
 * `rock` is only ever on a Diamond Rush's board: a cell with no diamond in it yet.
 */
export type Tile = PaySymbol | 'wild' | 'pick' | 'diamond' | 'rock';

/** What three, four and five of a kind pay for each way, in fifths of the bet. */
export const PAYS: Record<PaySymbol, readonly [number, number, number]> = {
  emerald: [1, 2, 3],
  amethyst: [1, 2, 3],
  sapphire: [1, 3, 5],
  ruby: [1, 3, 6],
  topaz: [2, 5, 12],
  tourmaline: [3, 7, 18],
  opal: [4, 12, 35],
  sunstone: [7, 23, 70],
};

/** One paid spin in this many, Brock smashes a whole reel wild (the second, third or fourth). */
export const SMASH_ODDS = 12;
export const SMASH_REELS = [1, 2, 3] as const;

/**
 * Feet of rock between Brock and the diamonds. Every pick that lands digs one, for good, and the
 * last one always starts a Diamond Rush: this is a real count, not a picture of one. Each bet has
 * a tunnel of its own, so a tunnel dug at $5 can't be finished at $50.
 */
export const TUNNEL = 30;
/** This many diamonds on one paid spin start a Rush too, wherever the tunnel has got to. */
export const LUCKY = 3;
/** A Rush starts with at least this many diamonds, and this many digs. Every new diamond puts the digs back. */
export const RUSH_START = 3;
export const RUSH_DIGS = 3;
/** The chance in 1,000 that a dig turns up a diamond in each empty cell. */
export const RUSH_CHANCE = 72;
/** What's in a diamond: a prize in bets, and how many in 1,000 have it. */
export const PRIZES: readonly (readonly [prize: number, inAThousand: number])[] = [[1, 420], [2, 290], [3, 155], [5, 83], [10, 37], [25, 12], [100, 3]];
/** All fifteen cells full is the Motherlode: every diamond pays this many times over. */
export const MOTHERLODE = 2;
/** The most a whole round can pay, the Rush included, in bets. The jackpot is paid on top. */
export const MAX_WIN = 1000;

/** A Diamond Rush under way. Its diamonds are paid together when it ends. */
export interface Rush {
  /** Digs left before it ends. */
  left: number;
  bet: number;
  /** What's in the diamond in each cell, in bets; 0 where there's none yet. */
  gems: number[];
  /** Paid so far in this round: the spin that set it off. */
  total: number;
}

export interface Win {
  symbol: PaySymbol;
  /** Reels in a row from the left: 3, 4 or 5. */
  reels: number;
  ways: number;
  paid: number;
}

export interface BrockSpin {
  bet: number;
  /** A dig in a Diamond Rush. */
  free: boolean;
  /** The fifteen cells as they land, row by row, before any smash. In a Rush, only rock and diamonds. */
  dealt: Tile[];
  /** What's in each diamond showing, in bets, by cell; 0 where there's none. */
  gems: number[];
  /** The cells whose diamond is new on this dig. Empty on a paid spin. */
  landed: number[];
  /** The cells Brock smashed wild; empty if he didn't. */
  smashed: number[];
  wins: Win[];
  /** Feet dug in this bet's tunnel as the reels stopped, this spin's picks included (30 or more is through). */
  dug: number;
  /** This spin's picks broke through to the diamonds. */
  through: boolean;
  /** This spin's diamonds were enough to start a Rush by themselves. */
  lucky: boolean;
  /** This dig filled the last cell. */
  motherlode: boolean;
  /** The progressive jackpot, if this spin won it: paid on top of the round's cap. Only a paid spin can. */
  jackpot?: number;
  /** What this spin paid: its wins, a finished Rush's diamonds and any jackpot. */
  paid: number;
  /** The whole round so far, the spin that started it included. */
  total: number;
  bonus: Rush | null;
}

/** Feet dug in each bet's tunnel, by bet. A bet that's missing hasn't been started. */
export type Tunnels = Partial<Record<number, number>>;

export interface BrockPlayer {
  id: string;
  name: string;
  emoji: string | null;
  seat: number;
  npc: false;
  connected: boolean;
  bank: number;
  serial: number;
  tunnels: Tunnels;
  bonus: Rush | null;
  last: BrockSpin | null;
}

export interface BrockView extends TableCommon {
  game: 'brock';
  players: BrockPlayer[];
  seats: number;
  /** This game's own pot, shared by all its tables. */
  jackpot: JackpotView;
}

/** A player's record here: the same counts as the other slots keep. */
export type BrockStats = SlotStats;

/** What's left of a tunnel after a spin: once through, the next one starts with any feet left over. */
export const tunnelAfter = ({ dug, through }: Pick<BrockSpin, 'dug' | 'through'>) => (through ? dug - TUNNEL : dug);

/** The board that pays: as dealt, with a smash's wilds in place. */
export const settled = (spin: Pick<BrockSpin, 'dealt' | 'smashed'>): Tile[] => spin.dealt.map((t, i) => (spin.smashed.includes(i) ? 'wild' : t));

/** The cells that make up a win. */
export const cellsOf = (win: Pick<Win, 'symbol' | 'reels'>, grid: Tile[]) =>
  grid.flatMap((t, i) => (i % COLS < win.reels && (t === win.symbol || t === 'wild') ? [i] : []));

/** Everything in a board's diamonds, in bets. */
export const worth = (gems: number[]) => gems.reduce((a, b) => a + b, 0);
