import {
  CELLS, COLS, EXTRA_SPINS, FREE_SPINS, HAPPY_HICCUP_ODDS, HICCUP_ODDS, MAX_SWIGS, MAX_WIN, OVERFLOW_ODDS, PAYS, ROWS, SWIGS_PER_ROUND, SYMBOLS,
  type FizzSpin, type HappyHour, type Tile, type Win, settled,
} from '../../shared/fizzbeard.ts';

/** A whole number from 0 up to, but not including, `n`: crypto's randomInt when it counts. */
export type Roll = (n: number) => number;

/** How often each symbol lands in a cell, out of 1,000. Every cell is drawn on its own. */
export const WEIGHTS: Record<Tile, number> = { lime: 155, cherry: 155, orange: 135, berry: 135, toadstool: 115, book: 100, cat: 85, hat: 60, wild: 15, fizz: 45 };
const TOTAL = Object.values(WEIGHTS).reduce((a, b) => a + b, 0);

/** The symbol for a draw from 0 to 999. A wild on the first reel lands as a hat instead. */
export function symbol(n: number, col: number): Tile {
  for (const [t, w] of Object.entries(WEIGHTS) as [Tile, number][]) {
    if (n < w) return t === 'wild' && col === 0 ? 'hat' : t;
    n -= w;
  }
  throw new Error('A draw is from 0 to 999.');
}

/** Every win on a board, before its multiplier, in fifths of the bet: each symbol's longest run from the left, times its ways. */
export function winsOn(grid: Tile[]): { symbol: Win['symbol']; reels: number; ways: number; fifths: number }[] {
  return SYMBOLS.flatMap((s) => {
    let ways = 1;
    let reels = 0;
    for (; reels < COLS; reels++) {
      let n = 0;
      for (let row = 0; row < ROWS; row++) {
        const t = grid[row * COLS + reels];
        if (t === s || t === 'wild') n++;
      }
      if (!n) break;
      ways *= n;
    }
    return reels >= 3 ? [{ symbol: s, reels, ways, fifths: ways * PAYS[s][reels - 3] }] : [];
  });
}

/** One spin, settled whole: what lands, the hiccup, the fizz, the wins and what comes of them. */
export function spin(bet: number, bonus: HappyHour | null, fizzBefore: number, roll: Roll): FizzSpin {
  const free = !!bonus;
  const dealt = Array.from({ length: CELLS }, (_, i) => symbol(roll(TOTAL), i % COLS));

  const hexed: number[] = [];
  if (roll(free ? HAPPY_HICCUP_ODDS : HICCUP_ODDS) === 0) {
    // Never the first reel, and never fizz: a hiccup can't cost you a drop.
    const open = dealt.flatMap((t, i) => (i % COLS > 0 && t !== 'wild' && t !== 'fizz' ? [i] : []));
    for (let n = Math.min(open.length, 2 + roll(3)); n > 0; n--) hexed.push(...open.splice(roll(open.length), 1));
  }

  const drops = dealt.filter((t) => t === 'fizz').length;
  const swigs = bonus ? Math.min(MAX_SWIGS, bonus.swigs + drops) : 0;
  const mult = 1 + swigs;
  const extra = bonus ? (Math.floor(swigs / SWIGS_PER_ROUND) - Math.floor(bonus.swigs / SWIGS_PER_ROUND)) * EXTRA_SPINS : 0;

  // The cap covers the whole round, so a win that reaches it is paid only up to it.
  let room = bet * MAX_WIN - (bonus?.total ?? 0);
  const wins = winsOn(settled({ dealt, hexed })).map(({ symbol, reels, ways, fifths }): Win => {
    const paid = Math.min(room, (fifths * mult * bet) / 5);
    room -= paid;
    return { symbol, reels, ways, paid };
  });
  const paid = wins.reduce((sum, w) => sum + w.paid, 0);
  const total = paid + (bonus?.total ?? 0);

  // Each drop has its own chance. How much is already in the ball doesn't come into it.
  let overflow = false;
  if (!free) for (let i = 0; i < drops; i++) if (roll(OVERFLOW_ODDS) === 0) overflow = true;

  const left = bonus ? bonus.left - 1 + extra : overflow ? FREE_SPINS : 0;
  return {
    bet, free, dealt, hexed, wins, mult, extra, overflow, paid, total,
    fizz: free ? 0 : fizzBefore + drops,
    bonus: left > 0 && room > 0 ? { left, bet, swigs, total } : null,
  };
}
