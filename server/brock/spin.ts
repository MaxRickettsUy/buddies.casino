import {
  CELLS, COLS, LUCKY, MAX_WIN, MOTHERLODE, PAYS, PRIZES, ROWS, RUSH_CHANCE, RUSH_DIGS, RUSH_START, SMASH_ODDS, SMASH_REELS, SYMBOLS, TUNNEL,
  type BrockSpin, type Rush, type Tile, type Win, settled, worth,
} from '../../shared/brock.ts';

/** A whole number from 0 up to, but not including, `n`: crypto's randomInt when it counts. */
export type Roll = (n: number) => number;

/** How often each symbol lands in a cell on a paid spin, out of 1,000. Every cell is drawn on its own. */
export const WEIGHTS: Record<Exclude<Tile, 'rock'>, number> = { emerald: 155, amethyst: 155, sapphire: 140, ruby: 140, topaz: 112, tourmaline: 97, opal: 82, sunstone: 56, wild: 17, pick: 22, diamond: 24 };
const TOTAL = Object.values(WEIGHTS).reduce((a, b) => a + b, 0);

/** The symbol for a draw from 0 to 999. A wild on the first reel lands as a sunstone instead. */
export function symbol(n: number, col: number): Tile {
  for (const [t, w] of Object.entries(WEIGHTS) as [Tile, number][]) {
    if (n < w) return t === 'wild' && col === 0 ? 'sunstone' : t;
    n -= w;
  }
  throw new Error('A draw is from 0 to 999.');
}

/** What's in a diamond, in bets, for a draw from 0 to 999. */
export function prize(n: number): number {
  for (const [bets, share] of PRIZES) {
    if (n < share) return bets;
    n -= share;
  }
  throw new Error('A draw is from 0 to 999.');
}

/** Every win on a board, in fifths of the bet: each symbol's longest run from the left, times its ways. */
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

const count = (grid: Tile[], tile: Tile) => grid.filter((t) => t === tile).length;

/** One paid spin, settled whole: what lands, the smash, the wins, the digging and what comes of it. */
export function spin(bet: number, before: number, roll: Roll): BrockSpin {
  const dealt = Array.from({ length: CELLS }, (_, i) => symbol(roll(TOTAL), i % COLS));
  const gems = dealt.map((t) => (t === 'diamond' ? prize(roll(1000)) : 0));

  let smashed: number[] = [];
  if (roll(SMASH_ODDS) === 0) {
    const col = SMASH_REELS[roll(SMASH_REELS.length)];
    // Never a pick or a diamond: a smash can't cost you either.
    smashed = dealt.flatMap((t, i) => (i % COLS === col && t !== 'wild' && t !== 'pick' && t !== 'diamond' ? [i] : []));
  }

  // The cap covers the whole round, so a win that reaches it is paid only up to it.
  let room = bet * MAX_WIN;
  const wins = winsOn(settled({ dealt, smashed })).map(({ symbol, reels, ways, fifths }): Win => {
    const paid = Math.min(room, (fifths * bet) / 5);
    room -= paid;
    return { symbol, reels, ways, paid };
  });
  const paid = bet * MAX_WIN - room;

  const dug = before + count(dealt, 'pick');
  const through = dug >= TUNNEL;
  const lucky = count(dealt, 'diamond') >= LUCKY;
  let bonus: Rush | null = null;
  if ((through || lucky) && room > 0) {
    // The diamonds on the reels stay. A tunnel that comes out with too few on them turns up the rest.
    const start = [...gems];
    const open = start.flatMap((g, i) => (g ? [] : [i]));
    while (CELLS - open.length < RUSH_START) start[open.splice(roll(open.length), 1)[0]] = prize(roll(1000));
    bonus = { left: RUSH_DIGS, bet, gems: start, total: paid };
  }
  return { bet, free: false, dealt, gems, landed: [], smashed, wins, dug, through, lucky, motherlode: false, paid, total: paid, bonus };
}

/** One dig in a Diamond Rush. `dug` is only passed along, for the picture: a Rush leaves the tunnels as they were. */
export function dig(rush: Rush, dug: number, roll: Roll): BrockSpin {
  const { bet } = rush;
  const gems = [...rush.gems];
  const landed: number[] = [];
  for (let i = 0; i < CELLS; i++) {
    if (gems[i] || roll(1000) >= RUSH_CHANCE) continue;
    gems[i] = prize(roll(1000));
    landed.push(i);
  }
  const motherlode = gems.every(Boolean);
  const left = motherlode ? 0 : landed.length ? RUSH_DIGS : rush.left - 1;
  const paid = left ? 0 : Math.min(bet * MAX_WIN - rush.total, worth(gems) * (motherlode ? MOTHERLODE : 1) * bet);
  const total = rush.total + paid;
  return {
    bet, free: true, dealt: gems.map((g): Tile => (g ? 'diamond' : 'rock')), gems, landed, smashed: [], wins: [], dug, through: false, lucky: false, motherlode, paid, total,
    bonus: left ? { left, bet, gems, total } : null,
  };
}
