import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import {
  BETS, CELLS, COLS, LUCKY, MAX_WIN, MOTHERLODE, PAYS, PRIZES, RUSH_CHANCE, RUSH_DIGS, RUSH_START, SMASH_ODDS, SMASH_REELS, SYMBOLS, TUNNEL,
  type Rush, type Tile, cellsOf, settled, tunnelAfter, worth,
} from '../shared/brock.ts';
import { BrockRoom } from '../server/brock/room.ts';
import { WEIGHTS, dig, prize, spin, symbol, winsOn } from '../server/brock/spin.ts';
import { Jackpot } from '../server/slots/jackpot.ts';
import { JACKPOT_ODDS, JACKPOT_SEED } from '../shared/slots.ts';
import { openTable, restoreTable, saveTable } from '../server/games.ts';
import { Wallets } from '../server/wallets.ts';

/** A losing board: no symbol on the first reel is on the second. */
const MISS: Tile[] = ['emerald', 'amethyst', 'ruby', 'sunstone', 'emerald', 'ruby', 'sapphire', 'topaz', 'emerald', 'tourmaline', 'topaz', 'tourmaline', 'opal', 'ruby', 'amethyst'];
/** `tiles` put into a losing board, by cell. */
const board = (tiles: Record<number, Tile>) => MISS.map((t, i) => tiles[i] ?? t);

/** The lowest draw that gives `key`, from a table of shares. */
const drawOf = (shares: (readonly [string | number, number])[], key: string | number) => {
  let n = 0;
  for (const [k, share] of shares) {
    if (k === key) return n;
    n += share;
  }
  throw new Error(`${key}`);
};
const bets = (b: number) => drawOf([...PRIZES], b);

type Draw = readonly [of: number, n: number];
interface Deal { tiles?: Record<number, Tile>; gems?: number[]; smash?: number; fill?: number[] }
/** The draws one paid spin makes, in order. `gems` are its diamonds' prizes, and `fill` those a tunnel turns up. */
function deal({ tiles = {}, gems = [], smash, fill = [] }: Deal = {}): Draw[] {
  const grid = board(tiles);
  const showing = grid.filter((t) => t === 'diamond').length;
  return [
    ...grid.map((t): Draw => [1000, drawOf(Object.entries(WEIGHTS), t)]),
    ...Array.from({ length: showing }, (_, i): Draw => [1000, bets(gems[i] ?? 1)]),
    ...(smash === undefined ? [[SMASH_ODDS, 1] as const] : [[SMASH_ODDS, 0] as const, [SMASH_REELS.length, SMASH_REELS.indexOf(smash as 1)] as const]),
    ...fill.flatMap((b, i): Draw[] => [[CELLS - showing - i, 0], [1000, bets(b)]]),
  ];
}
/** The draws one dig makes: a prize for each empty cell in `found`, and nothing in the others. */
const digs = (gems: number[], found: Record<number, number> = {}): Draw[] =>
  gems.flatMap((g, i): Draw[] => (g ? [] : found[i] ? [[1000, RUSH_CHANCE - 1], [1000, bets(found[i])]] : [[1000, RUSH_CHANCE]]));

/** Deals those draws, checking that each is the one asked for, then nothing but losing spins. */
function rolls(...draws: Draw[][]) {
  const queue = draws.flat();
  return (n: number) => {
    if (!queue.length) queue.push(...deal());
    const [of, draw] = queue.shift()!;
    assert.equal(n, of, 'the draws are out of step');
    return draw;
  };
}

/** A jackpot nobody wins. */
const dry = () => new Jackpot(undefined, () => JACKPOT_ODDS);
const gemsAt = (at: Record<number, number>) => Array.from({ length: CELLS }, (_, i) => at[i] ?? 0);
const picks = { 1: 'pick', 2: 'pick' } as const;

// A day with no slots objective, so no reward turns up in a bankroll on some days and not others.
beforeEach(() => mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-08T15:00:00Z').getTime() }));
afterEach(() => mock.timers.reset());

test('the weights and the prizes fill 1,000 draws, and a wild never lands on the first reel', () => {
  for (let col = 0; col < COLS; col++) {
    const drawn = Array.from({ length: 1000 }, (_, n) => symbol(n, col));
    for (const [t, w] of Object.entries(WEIGHTS))
      assert.equal(drawn.filter((d) => d === t).length, col ? w : t === 'wild' ? 0 : t === 'sunstone' ? w + WEIGHTS.wild : w);
  }
  assert.throws(() => symbol(1000, 1));
  const inside = Array.from({ length: 1000 }, (_, n) => prize(n));
  for (const [b, share] of PRIZES) assert.equal(inside.filter((p) => p === b).length, share);
  assert.throws(() => prize(1000));
});

test('every pay is whole dollars at every bet', () => {
  for (const bet of BETS) for (const s of SYMBOLS) for (const fifths of PAYS[s]) assert.equal((bet * fifths) % 5, 0);
});

test('a symbol pays once for its longest run, times its ways, with wilds standing in', () => {
  assert.deepEqual(winsOn(MISS), []);
  const grid = board({ 1: 'emerald', 6: 'wild', 2: 'emerald' });
  // Emeralds run the whole way, two ways through the second reel, and the wild joins the topazes either side of it.
  const wins = winsOn(grid);
  assert.deepEqual(wins, [
    { symbol: 'emerald', reels: 5, ways: 2, fifths: 2 * PAYS.emerald[2] },
    { symbol: 'topaz', reels: 3, ways: 1, fifths: PAYS.topaz[0] },
  ]);
  assert.deepEqual(cellsOf(wins[0], grid), [0, 1, 2, 4, 6, 8]);
  // Picks and diamonds are never part of a win.
  assert.deepEqual(winsOn(board({ 0: 'pick', 1: 'pick', 2: 'pick', 5: 'diamond', 6: 'diamond', 7: 'diamond' })), []);
});

test('a smash turns a middle reel wild, but never costs you a pick or a diamond', () => {
  const result = spin(5, 0, rolls(deal({ tiles: { 2: 'pick', 7: 'diamond' }, gems: [10], smash: 2 })));
  assert.deepEqual(result.smashed, [12]);
  const grid = settled(result);
  assert.deepEqual([grid[2], grid[7], grid[12]], ['pick', 'diamond', 'wild']);
  assert.equal(result.dug, 1);
  assert.equal(result.gems[7], 10);
  assert.deepEqual([...SMASH_REELS], [1, 2, 3]);
  // The whole reel, otherwise, and it pays: rubies on the first reel and the second.
  const whole = spin(5, 0, rolls(deal({ tiles: { 1: 'ruby' }, smash: 2 })));
  assert.deepEqual(whole.smashed, [2, 7, 12]);
  assert.deepEqual(whole.wins.map(({ symbol, reels, ways }) => [symbol, reels, ways]), [['ruby', 4, 3]]);
  assert.equal(whole.paid, 3 * PAYS.ruby[1]);
});

test('every pick digs one foot, the last one always starts a Rush, and feet left over start the next tunnel', () => {
  const short = spin(5, TUNNEL - 3, rolls(deal({ tiles: picks })));
  assert.deepEqual([short.dug, short.through, short.bonus, tunnelAfter(short)], [TUNNEL - 1, false, null, TUNNEL - 1]);

  const through = spin(5, TUNNEL - 1, rolls(deal({ tiles: { ...picks, 14: 'diamond' }, gems: [25], fill: [2, 3] })));
  assert.deepEqual([through.dug, through.through, through.lucky, tunnelAfter(through)], [TUNNEL + 1, true, false, 1]);
  // The diamond that landed stays where it is, and two more turn up to make three.
  assert.deepEqual(through.bonus, { left: RUSH_DIGS, bet: 5, gems: gemsAt({ 0: 2, 1: 3, 14: 25 }), total: 0 });
  assert.equal(through.gems[0], 0);
  assert.equal(RUSH_START, 3);
});

test('three diamonds start a Rush wherever the tunnel is, and two pay nothing', () => {
  const two = spin(5, 7, rolls(deal({ tiles: { 0: 'diamond', 6: 'diamond' } })));
  assert.deepEqual([two.lucky, two.bonus, two.paid], [false, null, 0]);
  const three = spin(5, 7, rolls(deal({ tiles: { 0: 'diamond', 6: 'diamond', 12: 'diamond' }, gems: [1, 5, 100] })));
  assert.deepEqual([three.lucky, three.through, three.dug, tunnelAfter(three)], [true, false, 7, 7]);
  assert.deepEqual(three.bonus?.gems, gemsAt({ 0: 1, 6: 5, 12: 100 }));
  // Nothing in them is paid until the Rush is over.
  assert.equal(three.paid, 0);
  assert.equal(LUCKY, 3);
});

test('a new diamond puts the digs back to three, and the Rush pays them all together when the digs run out', () => {
  const gems = gemsAt({ 0: 1, 6: 5, 12: 10 });
  let rush: Rush = { left: 1, bet: 10, gems, total: 30 };
  const hit = dig(rush, 4, rolls(digs(gems, { 3: 2 })));
  assert.deepEqual([hit.landed, hit.paid, hit.total, hit.bonus?.left, hit.dug], [[3], 0, 30, RUSH_DIGS, 4]);
  // The draws were from 0 to 999, and only those under the chance find anything.
  assert.deepEqual(gems, gemsAt({ 0: 1, 6: 5, 12: 10 }));
  rush = hit.bonus!;
  for (let left = RUSH_DIGS - 1; left > 0; left--) {
    const miss = dig(rush, 4, rolls(digs(rush.gems)));
    assert.deepEqual([miss.landed, miss.paid, miss.bonus?.left], [[], 0, left]);
    rush = miss.bonus!;
  }
  const last = dig(rush, 4, rolls(digs(rush.gems)));
  assert.deepEqual([last.bonus, last.paid, last.total, last.motherlode], [null, 18 * 10, 30 + 180, false]);
});

test('filling the board is the Motherlode, which pays double and ends the Rush, up to the cap', () => {
  const nearly = Array.from({ length: CELLS }, (_, i) => (i === 4 ? 0 : 2));
  const full = dig({ left: 1, bet: 5, gems: nearly, total: 20 }, 0, rolls(digs(nearly, { 4: 3 })));
  assert.deepEqual([full.motherlode, full.bonus, full.paid], [true, null, (14 * 2 + 3) * MOTHERLODE * 5]);
  assert.equal(full.total, 20 + full.paid);
  assert.equal(worth(full.gems), 31);
  const huge = nearly.map((g) => (g ? 100 : 0));
  const capped = dig({ left: 1, bet: 5, gems: huge, total: 20 }, 0, rolls(digs(huge)));
  assert.equal(capped.total, 5 * MAX_WIN);
  assert.equal(capped.paid, 5 * MAX_WIN - 20);
});

test('duplicate, stale, unaffordable, invalid and unseated spins cannot spend chips', () => {
  const wallets = new Wallets(() => false, 5);
  const room = new BrockRoom('BUFF', () => {}, wallets, null, rolls(), dry());
  const a = room.join('a', 'Ana');
  room.connect('a');
  assert.equal(room.view().nets[a.id], 0);
  for (const bet of [0, -5, 1, 7, NaN, Infinity, 10]) assert.throws(() => room.play('a', bet, 0, false));
  assert.throws(() => room.play('c', 5, 0, false));
  assert.throws(() => room.play('a', 5, 0, true));
  assert.equal(a.wallet.bankroll, 5);
  room.play('a', 5, 0, false);
  assert.throws(() => room.play('a', 5, 0, false));
  assert.throws(() => room.play('a', 5, 1, false));
  assert.equal(a.wallet.bankroll, 0);
  assert.equal(room.view().nets[a.id], -5);
  assert.equal(wallets.leaderboard('a', 10, 'brock').you?.hands, 1);
  assert.equal(wallets.profile('a')?.brock?.net, -5);
});

test('each bet digs a tunnel of its own', () => {
  const wallets = new Wallets(() => false, 500);
  const room = new BrockRoom('BUFF', () => {}, wallets, null, rolls(deal({ tiles: picks }), deal({ tiles: { 3: 'pick' } }), deal({ tiles: picks })), dry());
  const a = room.join('a', 'Ana');
  a.wallet.tunnels = { 5: TUNNEL - 1 };
  room.play('a', 50, 0, false);
  assert.deepEqual(room.view().players[0].tunnels, { 5: TUNNEL - 1, 50: 2 });
  assert.equal(room.view().players[0].bonus, null);
  room.play('a', 10, 1, false);
  assert.deepEqual(a.wallet.tunnels, { 5: TUNNEL - 1, 10: 1, 50: 2 });
});

test('the tunnels and a Rush survive a save and another table, and cost one bet', () => {
  const wallets = new Wallets(() => false, 10);
  const start = deal({ tiles: { ...picks, 14: 'diamond' }, gems: [25], fill: [2, 3] });
  const room = new BrockRoom('BUFF', () => {}, wallets, null, rolls(start), dry());
  room.join('a', 'Ana');
  room.connect('a');
  wallets.get('a').tunnels = { 5: TUNNEL - 1 };
  room.play('a', 5, 0, false);
  const gems = gemsAt({ 0: 2, 1: 3, 14: 25 });

  const loaded = new Wallets(() => false);
  loaded.put(JSON.parse(JSON.stringify(wallets.snapshot(() => 0)[0])));
  const restored = restoreTable(JSON.parse(JSON.stringify(saveTable(room))), () => {}, loaded);
  assert.ok(restored instanceof BrockRoom);
  assert.deepEqual(restored.view().players[0].bonus, { left: RUSH_DIGS, bet: 5, gems, total: 0 });
  assert.deepEqual(restored.view().players[0].tunnels, { 5: 1 });
  assert.equal(restored.view().players[0].last?.through, true);
  assert.ok(openTable('brock', 'DIGG', () => {}, loaded) instanceof BrockRoom);

  const other = new BrockRoom('GEMS', () => {}, loaded, null, rolls(digs(gems), digs(gems), digs(gems)), dry());
  other.join('a', 'Ana');
  other.connect('a');
  assert.throws(() => other.play('a', 10, 1, true));
  assert.throws(() => other.play('a', 5, 1, false));
  for (let serial = 1; serial <= RUSH_DIGS; serial++) other.play('a', 5, serial, true);
  const w = loaded.get('a');
  assert.equal(w.bankroll, 5 + 30 * 5);
  assert.equal(w.rush, undefined);
  assert.deepEqual(w.tunnels, { 5: 1 });
  assert.deepEqual(w.games?.brock, { spins: 1, freeSpins: RUSH_DIGS, won: 1, bonuses: 1, net: 145, biggestWin: 145 });
  assert.throws(() => other.play('a', 5, 1 + RUSH_DIGS, true));
});

test('its jackpot is its own, is paid on top of the round, and digs neither feed nor win it', () => {
  let roll = JACKPOT_ODDS;
  const jackpots = { slots: dry(), fizzbeard: dry(), brock: new Jackpot(undefined, () => roll) };
  const wallets = new Wallets(() => false, 50);
  const a = openTable('brock', 'BUFF', () => {}, wallets, undefined, null, jackpots) as BrockRoom;
  const folly = openTable('fizzbeard', 'BREW', () => {}, wallets, undefined, null, jackpots);
  a.join('a', 'Ana');
  a.play('a', 50, 0, false);
  assert.equal(a.view().jackpot.amount, JACKPOT_SEED + 1);
  assert.equal(folly.game === 'fizzbeard' && folly.view().jackpot.amount, JACKPOT_SEED);

  const gems = { 0: 'diamond', 6: 'diamond', 12: 'diamond' } as const;
  const b = new BrockRoom('GEMS', () => {}, wallets, null, rolls(deal({ tiles: gems }), digs(gemsAt({ 0: 1, 6: 1, 12: 1 }))), jackpots.brock);
  b.join('b', 'Bea');
  roll = 0;
  b.play('b', 50, 0, false);
  const p = b.view().players[0];
  assert.equal(p.last?.jackpot, JACKPOT_SEED + 3);
  assert.equal(p.bank, JACKPOT_SEED + 3);
  // It uses up none of what the Rush can pay.
  assert.equal(p.bonus?.total, 0);
  const before = jackpots.brock.snapshot();
  b.play('b', 50, 1, true);
  assert.equal(b.view().players[0].last?.jackpot, undefined);
  assert.deepEqual(jackpots.brock.snapshot(), before);
  assert.equal(a.view().jackpot.last?.name, 'Bea');
});
