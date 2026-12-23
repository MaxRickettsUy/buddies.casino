import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  BETS, CELLS, COLS, FLAVOURS, FREE_SPINS, HAPPY_HICCUP_ODDS, HICCUP_ODDS, MAX_SWIGS, MAX_WIN, OVERFLOW_ODDS, PAYS, SYMBOLS,
  type HappyHour, type Tile, cellsOf, fillOf, settled,
} from '../shared/fizzbeard.ts';
import { FizzbeardRoom } from '../server/fizzbeard/room.ts';
import { WEIGHTS, spin, symbol, winsOn } from '../server/fizzbeard/spin.ts';
import { openTable, restoreTable, saveTable } from '../server/games.ts';
import { Wallets } from '../server/wallets.ts';

/** A losing board: no symbol on the first reel is on the second. */
const MISS: Tile[] = ['lime', 'cat', 'hat', 'lime', 'cat', 'cherry', 'book', 'hat', 'cherry', 'book', 'orange', 'toadstool', 'hat', 'orange', 'toadstool'];
/** `tiles` put into a losing board, by cell. */
const board = (tiles: Record<number, Tile>) => MISS.map((t, i) => tiles[i] ?? t);
const drawOf = (tile: Tile) => {
  let n = 0;
  for (const [t, w] of Object.entries(WEIGHTS)) {
    if (t === tile) return n;
    n += w;
  }
  throw new Error(tile);
};

interface Script { board?: Tile[]; overflow?: boolean; hiccup?: number[] }
/**
 * Rolls that deal these spins in turn (then losing ones), told apart by what's asked for: a cell
 * out of 1,000, a hiccup, or a drop's chance to overflow. `hiccup` is how many past two, then picks.
 */
function rolls(...spins: Script[]) {
  let now: Script = {};
  let cell = 0;
  let picks: number[] | null = null;
  return (n: number) => {
    if (n === 1000) {
      if (cell % CELLS === 0) now = spins.shift() ?? {};
      return drawOf((now.board ?? MISS)[cell++ % CELLS]);
    }
    if (picks?.length) return picks.shift()!;
    if (n === HICCUP_ODDS || n === HAPPY_HICCUP_ODDS) {
      picks = now.hiccup ? [...now.hiccup] : null;
      return now.hiccup ? 0 : 1;
    }
    assert.equal(n, OVERFLOW_ODDS);
    return now.overflow ? 0 : 1;
  };
}

test('the weights fill 1,000 draws, and a wild never lands on the first reel', () => {
  for (let col = 0; col < COLS; col++) {
    const drawn = Array.from({ length: 1000 }, (_, n) => symbol(n, col));
    for (const [t, w] of Object.entries(WEIGHTS)) {
      const want = col ? w : t === 'wild' ? 0 : t === 'hat' ? w + WEIGHTS.wild : w;
      assert.equal(drawn.filter((d) => d === t).length, want, `${t} on reel ${col + 1}`);
    }
  }
  assert.throws(() => symbol(1000, 0));
});

test('every pay is whole dollars at every bet', () => {
  for (const bet of BETS) for (const s of SYMBOLS) for (const p of PAYS[s]) assert.ok(Number.isInteger((p * bet) / 5) && p > 0);
});

test('a symbol pays once for its longest run, times its ways, with wilds standing in', () => {
  assert.deepEqual(winsOn(MISS), []);
  // Hats: two on the first reel, one on the second, a wild on the third, none on the fourth.
  const grid = board({ 0: 'hat', 5: 'hat', 6: 'hat', 2: 'wild', 7: 'lime', 12: 'cherry', 13: 'lime' });
  assert.deepEqual(winsOn(grid).find((w) => w.symbol === 'hat'), { symbol: 'hat', reels: 3, ways: 2, fifths: 2 * PAYS.hat[0] });
  assert.deepEqual(cellsOf({ symbol: 'hat', reels: 3 }, grid), [0, 2, 5, 6]);
  // Fizz and a run that starts on the second reel pay nothing.
  assert.deepEqual(winsOn(board({ 1: 'lime', 2: 'lime', 3: 'lime', 0: 'fizz' })), []);
  assert.deepEqual(winsOn(Array(CELLS).fill('hat'))[0], { symbol: 'hat', reels: 5, ways: 243, fifths: 243 * PAYS.hat[2] });
});

test('a hiccup turns two to four symbols wild, never fizz or the first reel', () => {
  // Limes on reels 1 and 2; the hiccup's first pick is the first open cell past the fizz, on reel 3.
  const dealt = board({ 0: 'lime', 1: 'lime', 3: 'cat', 4: 'fizz' });
  const result = spin(5, null, 0, rolls({ board: dealt, hiccup: [0, 1, 1] }));
  assert.equal(result.hexed.length, 2);
  assert.deepEqual(result.dealt, dealt);
  assert.deepEqual(result.wins.map((w) => w.symbol).includes('lime'), true);
  assert.equal(settled(result)[2], 'wild');
  for (let seed = 0; seed < 4000; seed++) {
    const r = spin(5, null, 0, (n) => (n === HICCUP_ODDS ? 0 : Math.floor(Math.random() * n)));
    assert.ok(r.hexed.length >= 2 && r.hexed.length <= 4 && new Set(r.hexed).size === r.hexed.length);
    for (const i of r.hexed) assert.ok(i % COLS > 0 && r.dealt[i] !== 'fizz' && r.dealt[i] !== 'wild');
  }
});

test('each drop has the same chance to overflow however full the ball looks', () => {
  for (const before of [0, 40, 5000]) {
    let asked = 0;
    const deal = rolls({ board: board({ 1: 'fizz', 8: 'fizz' }) });
    const r = spin(5, null, before, (n) => (n === OVERFLOW_ODDS && asked++, deal(n)));
    assert.equal(asked, 2);
    assert.equal(r.overflow, false);
    assert.equal(r.fizz, before + 2);
  }
  // It only ever looks nearly full, and never goes down.
  for (let f = 0; f < 3000; f++) assert.ok(fillOf(f) < 0.901 && fillOf(f + 1) >= fillOf(f));
  const over = spin(5, null, 3, rolls({ board: board({ 1: 'fizz' }), overflow: true }));
  assert.equal(over.overflow, true);
  assert.deepEqual(over.bonus, { left: FREE_SPINS, bet: 5, swigs: 0, total: 0 });
  // No drop, no overflow.
  assert.equal(spin(5, null, 3, rolls({ overflow: true })).overflow, false);
});

test('in Happy Hour a swig counts at once, every fifth buys three spins, and they stop at fifteen', () => {
  const hour: HappyHour = { left: 3, bet: 5, swigs: 4, total: 20 };
  const grid = board({ 1: 'lime', 2: 'lime', 14: 'fizz' });
  const r = spin(5, hour, 9, rolls({ board: grid }));
  assert.equal(r.mult, 6);
  assert.equal(r.extra, 3);
  // A lime is already on the fourth reel: four in a row, two fifths, six times over, on $5.
  assert.equal(r.paid, 12);
  assert.equal(r.overflow, false);
  assert.deepEqual(r.bonus, { left: 5, bet: 5, swigs: 5, total: 32 });
  const full = spin(5, { ...hour, swigs: 14 }, 0, rolls({ board: board({ 14: 'fizz', 13: 'fizz', 12: 'fizz' }) }));
  assert.equal(full.mult, 1 + MAX_SWIGS);
  assert.equal(full.extra, 3);
  assert.equal(spin(5, { ...hour, swigs: MAX_SWIGS }, 0, rolls({ board: board({ 14: 'fizz' }) })).extra, 0);
  assert.equal(spin(5, { ...hour, left: 1 }, 0, rolls()).bonus, null);
});

test('a round stops at the most it can pay', () => {
  const r = spin(5, { left: 6, bet: 5, swigs: 10, total: 4990 }, 0, rolls({ board: Array(CELLS).fill('hat') }));
  assert.equal(r.paid, 10);
  assert.equal(r.total, 5 * MAX_WIN);
  assert.equal(r.bonus, null);
});

test('duplicate, stale, unaffordable, invalid and unseated spins cannot spend chips', () => {
  const wallets = new Wallets(() => false, 5);
  const room = new FizzbeardRoom('BREW', () => {}, wallets, null, rolls());
  const a = room.join('a', 'Ana');
  room.connect('a');
  assert.equal(room.view().nets[a.id], 0);
  for (const bet of [0, -5, 1, 7, NaN, Infinity, 10]) assert.throws(() => room.play('a', bet, 0, false));
  assert.throws(() => room.play('c', 5, 0, false));
  assert.throws(() => room.play('a', 5, 0, true));
  room.play('a', 5, 0, false);
  assert.throws(() => room.play('a', 5, 0, false));
  assert.throws(() => room.play('a', 5, 1, false));
  assert.equal(a.wallet.bankroll, 0);
  assert.equal(room.view().nets[a.id], -5);
  assert.equal(wallets.leaderboard('a', 10, 'fizzbeard').you?.hands, 1);
  assert.equal(wallets.profile('a')?.fizzbeard?.net, -5);
  assert.equal(wallets.profile('a')?.blackjackNet, 0);
});

test('the ball and a Happy Hour survive a save and another table, and cost one bet', () => {
  const wallets = new Wallets(() => false, 10);
  const room = new FizzbeardRoom('BREW', () => {}, wallets, null, rolls({ board: board({ 1: 'fizz', 2: 'fizz' }) }, { board: board({ 1: 'fizz' }), overflow: true }));
  room.join('a', 'Ana');
  room.connect('a');
  room.play('a', 5, 0, false);
  assert.equal(room.view().players[0].fizz, 2);
  room.play('a', 5, 1, false);
  assert.equal(room.view().players[0].last?.fizz, 3);
  assert.equal(room.view().players[0].fizz, 0);
  assert.equal(room.view().players[0].flavour, 0);

  const loaded = new Wallets(() => false);
  loaded.put(JSON.parse(JSON.stringify(wallets.snapshot(() => 0)[0])));
  const restored = restoreTable(JSON.parse(JSON.stringify(saveTable(room))), () => {}, loaded);
  assert.ok(restored instanceof FizzbeardRoom);
  const w = loaded.get('a');
  assert.deepEqual(restored.view().players[0].bonus, { left: FREE_SPINS, bet: 5, swigs: 0, total: 0 });
  assert.equal(restored.view().players[0].last?.overflow, true);
  assert.ok(openTable('fizzbeard', 'FIZZ', () => {}, loaded) instanceof FizzbeardRoom);

  const other = new FizzbeardRoom('HICC', () => {}, loaded, null, rolls());
  other.join('a', 'Ana');
  other.connect('a');
  assert.throws(() => other.play('a', 10, 2, true));
  assert.throws(() => other.play('a', 5, 2, false));
  for (let serial = 2; serial < 2 + FREE_SPINS; serial++) other.play('a', 5, serial, true);
  assert.equal(w.bankroll, 0);
  assert.deepEqual(w.brewball, { fizz: 0 });
  assert.deepEqual(w.games?.fizzbeard, { spins: 2, freeSpins: FREE_SPINS, won: 0, bonuses: 1, net: -10, biggestWin: 0 });
  // The next flavour is poured once the hour is over.
  assert.equal(other.view().players[0].flavour, 1 % FLAVOURS.length);
  assert.throws(() => other.play('a', 5, 2 + FREE_SPINS, true));
});
