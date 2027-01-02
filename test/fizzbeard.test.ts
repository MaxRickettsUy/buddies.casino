import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import {
  BALLS, BETS, BUBBLES, BUBBLE_PRIZES, CELLS, COLS, FIT_SPINS, FIT_WILDS, FLAVOURS, FREE_SPINS, HAPPY_HICCUP_ODDS, HICCUP_ODDS, MAX_SWIGS, MAX_WIN, OVERFLOW_ODDS, PAYS, SYMBOLS,
  type Ball, type HappyHour, type Tile, cellsOf, emptied, fillOf, isFizz, settled,
} from '../shared/fizzbeard.ts';
import { FizzbeardRoom } from '../server/fizzbeard/room.ts';
import { WEIGHTS, prize, spin, symbol, winsOn } from '../server/fizzbeard/spin.ts';
import { Jackpot } from '../server/slots/jackpot.ts';
import { JACKPOT_ODDS, JACKPOT_SEED } from '../shared/slots.ts';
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

/** A jackpot nobody wins. */
const dry = () => new Jackpot(undefined, () => JACKPOT_ODDS);

const NONE = { mini: 0, minor: 0, fizz: 0 };
interface Script { board?: Tile[]; over?: Ball[]; hiccup?: number[]; bubbles?: number[] }
/**
 * Rolls that deal these spins in turn (then losing ones), told apart by what's asked for: a cell
 * out of 1,000, a hiccup, a bubble's prize out of 100, or a drop's chance to overflow. `hiccup` is how
 * many past two, then picks (in a fit, only picks).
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
    if (n === 100) return now.bubbles?.shift() ?? 0;
    if (n === HICCUP_ODDS || n === HAPPY_HICCUP_ODDS) {
      picks = now.hiccup ? [...now.hiccup] : null;
      return now.hiccup ? 0 : 1;
    }
    const ball = BALLS.find((b) => OVERFLOW_ODDS[b] === n);
    assert.ok(ball, `nothing rolls 1 in ${n}`);
    return now.over?.includes(ball) ? 0 : 1;
  };
}

// A day with no slots objective, so no reward turns up in a bankroll on some days and not others.
beforeEach(() => mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-08T15:00:00Z').getTime() }));
afterEach(() => mock.timers.reset());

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
  const result = spin(5, null, NONE, rolls({ board: dealt, hiccup: [0, 1, 1] }));
  assert.equal(result.hexed.length, 2);
  assert.deepEqual(result.dealt, dealt);
  assert.deepEqual(result.wins.map((w) => w.symbol).includes('lime'), true);
  assert.equal(settled(result)[2], 'wild');
  for (let seed = 0; seed < 4000; seed++) {
    const r = spin(5, null, NONE, (n) => (n === HICCUP_ODDS ? 0 : Math.floor(Math.random() * n)));
    assert.ok(r.hexed.length >= 2 && r.hexed.length <= 4 && new Set(r.hexed).size === r.hexed.length);
    for (const i of r.hexed) assert.ok(i % COLS > 0 && !isFizz(r.dealt[i]) && r.dealt[i] !== 'wild');
  }
});

test('each drop has the same chance to overflow its own ball, however full it looks', () => {
  for (const ball of BALLS) {
    for (const before of [0, 40, 5000]) {
      const asked: number[] = [];
      const deal = rolls({ board: board({ 1: ball, 8: ball }) });
      const r = spin(5, null, { ...NONE, [ball]: before }, (n) => ((Object.values(OVERFLOW_ODDS).includes(n) && asked.push(n)), deal(n)));
      assert.deepEqual(asked, [OVERFLOW_ODDS[ball], OVERFLOW_ODDS[ball]]);
      assert.deepEqual(r.over, []);
      assert.deepEqual(r.fizz, { ...NONE, [ball]: before + 2 });
    }
    // It only ever looks nearly full, and never goes down.
    for (let f = 0; f < 3000; f++) assert.ok(fillOf(f, ball) < 0.901 && fillOf(f + 1, ball) >= fillOf(f, ball));
    // No drop of its own, no overflow.
    const other = BALLS.find((b) => b !== ball)!;
    assert.deepEqual(spin(5, null, NONE, rolls({ board: board({ 1: other }), over: [ball] })).over, []);
  }
  const over = spin(5, null, { ...NONE, fizz: 3 }, rolls({ board: board({ 1: 'fizz' }), over: ['fizz'] }));
  assert.deepEqual(over.over, ['fizz']);
  assert.deepEqual(over.bonus, { left: FREE_SPINS, bet: 5, swigs: 0, total: 0 });
});

test('the mini pops three bubbles on the spot, and only empties itself', () => {
  assert.equal(BUBBLE_PRIZES.reduce((n, [, share]) => n + share, 0), 100);
  assert.equal(prize(0), 1);
  assert.equal(prize(99), 10);
  assert.throws(() => prize(100));
  const r = spin(25, null, { mini: 4, minor: 5, fizz: 6 }, rolls({ board: board({ 1: 'mini' }), over: ['mini'], bubbles: [0, 85, 99] }));
  assert.equal(r.bubbles.length, BUBBLES);
  assert.deepEqual(r.bubbles, [25, 50, 250]);
  assert.equal(r.paid, 325);
  assert.equal(r.total, 325);
  assert.equal(r.bonus, null);
  assert.deepEqual(r.fizz, { mini: 5, minor: 5, fizz: 6 });
  assert.deepEqual(emptied(r), { mini: 0, minor: 5, fizz: 6 });
});

test('the minor sets off a hiccup fit: two wilds on every free spin, and the balls left alone', () => {
  const balls = { mini: 1, minor: 2, fizz: 3 };
  const set = spin(5, null, balls, rolls({ board: board({ 1: 'minor' }), over: ['minor'] }));
  assert.deepEqual(set.bonus, { fit: true, left: FIT_SPINS, bet: 5, swigs: 0, total: 0 });
  for (let i = 0; i < 2000; i++) {
    const r = spin(5, set.bonus, balls, (n) => Math.floor(Math.random() * n));
    assert.equal(r.fit, true);
    assert.equal(r.hexed.length, FIT_WILDS);
    assert.deepEqual(r.over, []);
    assert.deepEqual(emptied(r), balls);
    assert.equal(r.mult, 1 + r.dealt.filter(isFizz).length);
    if (r.bonus) assert.equal(r.bonus.fit, true);
  }
});

test('all three at once: the bubbles pay, and the fit goes on the end of Happy Hour', () => {
  const r = spin(5, null, NONE, rolls({ board: board({ 1: 'mini', 2: 'minor', 3: 'fizz' }), over: [...BALLS] }));
  assert.deepEqual(r.over, [...BALLS]);
  assert.equal(r.paid, 15);
  assert.deepEqual(r.bonus, { left: FREE_SPINS + FIT_SPINS, bet: 5, swigs: 0, total: 15 });
  assert.deepEqual(emptied(r), NONE);
});

test('in Happy Hour a swig counts at once, every fifth buys three spins, and they stop at fifteen', () => {
  const hour: HappyHour = { left: 3, bet: 5, swigs: 4, total: 20 };
  const grid = board({ 1: 'lime', 2: 'lime', 14: 'fizz' });
  const r = spin(5, hour, NONE, rolls({ board: grid }));
  assert.equal(r.mult, 6);
  assert.equal(r.extra, 3);
  // A lime is already on the fourth reel: four in a row, two fifths, six times over, on $5.
  assert.equal(r.paid, 12);
  assert.deepEqual(r.over, []);
  assert.deepEqual(r.bonus, { left: 5, bet: 5, swigs: 5, total: 32 });
  const full = spin(5, { ...hour, swigs: 14 }, NONE, rolls({ board: board({ 14: 'fizz', 13: 'mini', 12: 'minor' }) }));
  assert.equal(full.mult, 1 + MAX_SWIGS);
  assert.equal(full.extra, 3);
  assert.equal(spin(5, { ...hour, swigs: MAX_SWIGS }, NONE, rolls({ board: board({ 14: 'fizz' }) })).extra, 0);
  assert.equal(spin(5, { ...hour, left: 1 }, NONE, rolls()).bonus, null);
});

test('a round stops at the most it can pay', () => {
  const r = spin(5, { left: 6, bet: 5, swigs: 10, total: 4990 }, NONE, rolls({ board: Array(CELLS).fill('hat') }));
  assert.equal(r.paid, 10);
  assert.equal(r.total, 5 * MAX_WIN);
  assert.equal(r.bonus, null);
});

test('duplicate, stale, unaffordable, invalid and unseated spins cannot spend chips', () => {
  const wallets = new Wallets(() => false, 5);
  const room = new FizzbeardRoom('BREW', () => {}, wallets, null, rolls(), dry());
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
  const room = new FizzbeardRoom('BREW', () => {}, wallets, null, rolls({ board: board({ 1: 'fizz', 2: 'fizz' }) }, { board: board({ 1: 'fizz' }), over: ['fizz'] }), dry());
  room.join('a', 'Ana');
  room.connect('a');
  room.play('a', 5, 0, false);
  assert.equal(room.view().players[0].fizz.fizz, 2);
  room.play('a', 5, 1, false);
  assert.equal(room.view().players[0].last?.fizz.fizz, 3);
  assert.equal(room.view().players[0].fizz.fizz, 0);
  assert.equal(room.view().players[0].flavour, 0);

  const loaded = new Wallets(() => false);
  loaded.put(JSON.parse(JSON.stringify(wallets.snapshot(() => 0)[0])));
  const restored = restoreTable(JSON.parse(JSON.stringify(saveTable(room))), () => {}, loaded);
  assert.ok(restored instanceof FizzbeardRoom);
  const w = loaded.get('a');
  assert.deepEqual(restored.view().players[0].bonus, { left: FREE_SPINS, bet: 5, swigs: 0, total: 0 });
  assert.equal(restored.view().players[0].last?.over.includes('fizz'), true);
  assert.ok(openTable('fizzbeard', 'FIZZ', () => {}, loaded) instanceof FizzbeardRoom);

  const other = new FizzbeardRoom('HICC', () => {}, loaded, null, rolls(), dry());
  other.join('a', 'Ana');
  other.connect('a');
  assert.throws(() => other.play('a', 10, 2, true));
  assert.throws(() => other.play('a', 5, 2, false));
  for (let serial = 2; serial < 2 + FREE_SPINS; serial++) other.play('a', 5, serial, true);
  assert.equal(w.bankroll, 0);
  assert.deepEqual(w.brewball, NONE);
  assert.deepEqual(w.games?.fizzbeard, { spins: 2, freeSpins: FREE_SPINS, won: 0, bonuses: 1, net: -10, biggestWin: 0 });
  // The next flavour is poured once the hour is over.
  assert.equal(other.view().players[0].flavour, 1 % FLAVOURS.length);
  assert.throws(() => other.play('a', 5, 2 + FREE_SPINS, true));
});

test('a wallet from before the small balls plays on, and a fit keeps the flavour and the big ball', () => {
  const wallets = new Wallets(() => false, 100);
  const room = new FizzbeardRoom('BREW', () => {}, wallets, null, rolls({ board: board({ 1: 'minor' }), over: ['minor'] }), dry());
  const a = room.join('a', 'Ana');
  room.connect('a');
  a.wallet.brewball = { fizz: 26 };
  assert.deepEqual(room.view().players[0].fizz, { mini: 0, minor: 0, fizz: 26 });
  room.play('a', 5, 0, false);
  const p = room.view().players[0];
  assert.deepEqual([p.fizz, p.flavour, p.bonus?.fit], [{ mini: 0, minor: 0, fizz: 26 }, 0, true]);
  assert.equal(a.wallet.games?.fizzbeard?.bonuses, 0);
});

test('the jackpot grows at every table, is won in proportion to the bet, and is kept apart from the Shoppe’s', () => {
  let roll = JACKPOT_ODDS;
  const jackpots = { slots: dry(), fizzbeard: new Jackpot(undefined, () => roll) };
  const wallets = new Wallets(() => false, 500);
  const a = openTable('fizzbeard', 'BREW', () => {}, wallets, undefined, null, jackpots) as FizzbeardRoom;
  const b = new FizzbeardRoom('HICC', () => {}, wallets, null, rolls({}, { board: board({ 1: 'mini' }), over: ['mini'] }), jackpots.fizzbeard);
  const shoppe = openTable('slots', 'SLOP', () => {}, wallets, undefined, null, jackpots);
  a.join('a', 'Ana');
  b.join('b', 'Bea');
  a.play('a', 50, 0, false);
  assert.equal(a.view().jackpot.amount, JACKPOT_SEED + 1);
  assert.equal(b.view().jackpot.amount, JACKPOT_SEED + 1);
  assert.equal(shoppe.game === 'slots' && shoppe.view().jackpot.amount, JACKPOT_SEED);

  // On a $25 bet a draw of 25 loses and 24 wins, on top of the mini's bubbles.
  roll = 25;
  b.play('b', 25, 0, false);
  assert.equal(b.view().players[0].last?.jackpot, undefined);
  roll = 24;
  b.play('b', 25, 1, false);
  const last = b.view().players[0].last!;
  assert.equal(last.jackpot, JACKPOT_SEED + 3);
  assert.equal(last.paid, 75 + JACKPOT_SEED + 3);
  assert.equal(last.total, last.paid);
  const w = wallets.get('b');
  assert.equal(w.bankroll, 500 - 50 + last.paid);
  assert.equal(w.games?.fizzbeard?.net, last.paid - 50);
  assert.equal(w.games?.fizzbeard?.biggestWin, last.paid - 25);
  assert.equal(a.view().jackpot.amount, JACKPOT_SEED);
  assert.deepEqual([a.view().jackpot.last?.name, a.view().jackpot.last?.amount], ['Bea', JACKPOT_SEED + 3]);
});

test('free spins neither feed nor win the jackpot, and one won with Happy Hour leaves the hour its whole cap', () => {
  const jackpot = new Jackpot(undefined, () => 0);
  const wallets = new Wallets(() => false, 5);
  const room = new FizzbeardRoom('BREW', () => {}, wallets, null, rolls({ board: board({ 1: 'fizz' }), over: ['fizz'] }), jackpot);
  room.join('a', 'Ana');
  room.play('a', 5, 0, false);
  const p = room.view().players[0];
  assert.equal(p.last?.jackpot, JACKPOT_SEED);
  assert.equal(p.bank, JACKPOT_SEED);
  assert.deepEqual(p.bonus, { left: FREE_SPINS, bet: 5, swigs: 0, total: 0 });
  const before = jackpot.snapshot();
  room.play('a', 5, 1, true);
  assert.equal(room.view().players[0].last?.jackpot, undefined);
  assert.equal(room.view().players[0].bank, JACKPOT_SEED);
  assert.deepEqual(jackpot.snapshot(), before);

  // A restored table goes on sharing the pot it's given.
  const restored = restoreTable(JSON.parse(JSON.stringify(saveTable(room))), () => {}, wallets, { slots: dry(), fizzbeard: jackpot });
  assert.ok(restored instanceof FizzbeardRoom);
  assert.deepEqual(restored.view().jackpot, jackpot.view());
});
