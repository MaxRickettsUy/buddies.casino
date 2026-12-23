import {
  BALLS, BUBBLES, BUBBLE_PRIZES, CELLS, COLS, EXTRA_SPINS, FIT_SPINS, FIT_WILDS, FREE_SPINS, HAPPY_HICCUP_ODDS, HICCUP_ODDS, MAX_SWIGS, MAX_WIN, OVERFLOW_ODDS, PAYS, ROWS, SWIGS_PER_ROUND, SYMBOLS,
  type FizzSpin, type Fizzes, type HappyHour, type Tile, type Win, isFizz, settled,
} from '../../shared/fizzbeard.ts';

/** A whole number from 0 up to, but not including, `n`: crypto's randomInt when it counts. */
export type Roll = (n: number) => number;

/** How often each symbol lands in a cell, out of 1,000. Every cell is drawn on its own. */
export const WEIGHTS: Record<Tile, number> = { lime: 155, cherry: 155, orange: 135, berry: 135, toadstool: 115, book: 100, cat: 85, hat: 60, wild: 15, mini: 17, minor: 12, fizz: 16 };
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

/** What's in a bubble, in bets, for a draw from 0 to 99. */
export function prize(n: number): number {
  for (const [bets, inAHundred] of BUBBLE_PRIZES) {
    if (n < inAHundred) return bets;
    n -= inAHundred;
  }
  throw new Error('A draw is from 0 to 99.');
}

/** One spin, settled whole: what lands, the hiccup, the fizz, the wins and what comes of them. */
export function spin(bet: number, bonus: HappyHour | null, before: Fizzes, roll: Roll): FizzSpin {
  const free = !!bonus;
  const fit = !!bonus?.fit;
  const dealt = Array.from({ length: CELLS }, (_, i) => symbol(roll(TOTAL), i % COLS));

  const hexed: number[] = [];
  if (fit || roll(free ? HAPPY_HICCUP_ODDS : HICCUP_ODDS) === 0) {
    // Never the first reel, and never fizz: a hiccup can't cost you a drop.
    const open = dealt.flatMap((t, i) => (i % COLS > 0 && t !== 'wild' && !isFizz(t) ? [i] : []));
    for (let n = Math.min(open.length, fit ? FIT_WILDS : 2 + roll(3)); n > 0; n--) hexed.push(...open.splice(roll(open.length), 1));
  }

  // On a free spin fizz of any size is a swig, and the balls are left as they were.
  const drops = dealt.filter(isFizz).length;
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

  // Each drop has its own chance. How much is already in the ball doesn't come into it.
  const fizz = { ...before };
  const over = free ? [] : BALLS.filter((ball) => {
    const landed = dealt.filter((t) => t === ball).length;
    fizz[ball] += landed;
    let spilt = false;
    for (let i = 0; i < landed; i++) if (roll(OVERFLOW_ODDS[ball]) === 0) spilt = true;
    return spilt;
  });
  const bubbles = Array.from({ length: over.includes('mini') ? BUBBLES : 0 }, () => {
    const paid = Math.min(room, prize(roll(100)) * bet);
    room -= paid;
    return paid;
  });

  const paid = [...wins.map((w) => w.paid), ...bubbles].reduce((a, b) => a + b, 0);
  const total = paid + (bonus?.total ?? 0);
  // Should both run over at once, the fit's spins go on the end of Happy Hour.
  const won = (over.includes('fizz') ? FREE_SPINS : 0) + (over.includes('minor') ? FIT_SPINS : 0);
  const left = bonus ? bonus.left - 1 + extra : won;
  const stillFit = bonus ? fit : !over.includes('fizz');
  return {
    bet, free, fit, dealt, hexed, wins, mult, extra, over, bubbles, fizz, paid, total,
    bonus: left > 0 && room > 0 ? { ...(stillFit && { fit: true as const }), left, bet, swigs, total } : null,
  };
}
