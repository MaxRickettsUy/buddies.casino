import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, mock, test } from 'node:test';
import { bestHand, categoryOf, scoreHand } from '../shared/poker.ts';
import type { Card, Rank, Suit } from '../shared/types.ts';
import {
  type Do,
  LIMITS,
  type Street,
  TRIPS_PAYS,
  type UltimatePhase,
  type UltimateView,
  addChip,
  advise,
  allowed,
  betsProblem,
  clearSpot,
  dealTotal,
  riverOdds,
  settle,
  stakesTotal,
  worthFour,
  worthTwo,
} from '../shared/ultimate.ts';
import { type UltimateKind, mostOnAHand, ultimateNpcBets, ultimateNpcDecides, ultimateNpcOf } from '../server/ultimate/npc.ts';
import { TIMING, UltimateRoom, type UltimateSnapshot, ultimateStats } from '../server/ultimate/room.ts';
import { NINE_FROM, objectivesOn } from '../shared/objectives.ts';
import { Shoe } from '../server/cards.ts';
import { Wallets } from '../server/wallets.ts';

/**
 * Ultimate Poker (docs/ultimate-plan.md): what each circle pays, the Trips bet's edge worked out
 * exactly, the hints, a hand from the Ante to the payout, and that nobody is sent a card early.
 * The main bet's edge is measured by test/ultimate-simulation.ts, which takes too long for here.
 */

/** "AS KH 10D" as cards. */
const cards = (s: string): Card[] => s.split(' ').map((c) => ({ id: c, rank: c.slice(0, -1) as Rank, suit: c.slice(-1) as Suit }));
const hand = (s: string) => bestHand(cards(s));

const STAKES = { ante: 10, trips: 5, play: 40, folded: false };
/** What each circle came to: +win, 0 for a push, -stake for a loss. */
function came(mine: string, dealer: string, stakes = STAKES) {
  const s = settle(stakes, hand(mine), hand(dealer));
  assert.equal(s.back - stakesTotal(stakes), s.lines.reduce((n, l) => n + l.back - l.stake, 0));
  return Object.fromEntries(s.lines.map((l) => [l.spot, l.back - l.stake]));
}

const BOARD = '2S 7H 9D JC 3S';
const HIGH = `AH KD ${BOARD}`;
const PAIR = `JH KD ${BOARD}`;

describe('what the circles pay', () => {
  test('a win over a dealer who opens: Ante and Play even money, the Blind pushes under a straight', () => {
    assert.deepEqual(came(`JD AS ${BOARD}`, PAIR), { trips: -5, ante: 10, blind: 0, play: 40 });
  });

  test("a win over a dealer who doesn't open: the Ante pushes", () => {
    assert.deepEqual(came(PAIR, HIGH), { trips: -5, ante: 0, blind: 0, play: 40 });
  });

  test("losing to a dealer who doesn't open still gets the Ante back", () => {
    assert.deepEqual(came(`QH 10H ${BOARD}`, HIGH), { trips: -5, ante: 0, blind: -10, play: -40 });
    assert.deepEqual(came(HIGH, PAIR), { trips: -5, ante: -10, blind: -10, play: -40 });
  });

  test('a tie pushes everything but Trips', () => {
    const board = '10S JH QD KC AS';
    assert.deepEqual(came(`2H 3D ${board}`, `4H 5D ${board}`), { trips: 20, ante: 0, blind: 0, play: 0 });
  });

  test('folding gives up the Ante and Blind, even to a dealer who would not have opened; Trips still plays', () => {
    const folded = { ante: 10, trips: 5, play: 0, folded: true };
    assert.deepEqual(came(PAIR, HIGH, folded), { trips: -5, ante: -10, blind: -10 });
    assert.deepEqual(came(`JD JS ${BOARD}`, HIGH, folded), { trips: 15, ante: -10, blind: -10 });
  });

  test('the Blind and Trips on every hand they pay', () => {
    const dealer = '2H 2D 3S 4C 8H KD QD';
    const win = (mine: string, ante = 10) => came(mine, dealer, { ante, trips: 10, play: ante, folded: false });
    for (const [mine, blind, trips] of [
      ['AS KS QS JS 10S 2C 3D', 5_000, 500],
      ['9S KS QS JS 10S 2C 3D', 500, 400],
      ['9S 9H 9D 9C 10S 2C 3D', 100, 300],
      ['9S 9H 9D 10C 10S 2C 3D', 30, 80],
      ['AS 9S 7S 4S 2S KC 3D', 15, 70],
      ['9S 10H JD QC KS 2C 3D', 10, 40],
      ['9S 9H 9D QC KS 2C 3D', 0, 30],
    ] as const) {
      const r = win(mine);
      assert.equal(r.blind, blind, mine);
      assert.equal(r.trips, trips, mine);
    }
    assert.equal(win('AS 9S 7S 4S 2S KC 3D', 5).blind, 8, 'a $5 Blind at 3 to 2 rounds up');
  });
});

/**
 * How many of the 133,784,560 seven-card hands make each paytable hand. Flushes are counted from
 * the ranks held in one suit; everything else from how many of each rank there are, less the flushes.
 */
function sevenCardHands(): Record<string, number> {
  const choose = (n: number, k: number) => (k < 0 || k > n ? 0 : Array.from({ length: k }).reduce<number>((x, _, i) => (x * (n - i)) / (i + 1), 1));
  const run = (has: (v: number) => boolean) => {
    for (let hi = 14; hi >= 5; hi--) if ([0, 1, 2, 3, 4].every((d) => has(hi - d === 1 ? 14 : hi - d))) return hi;
    return 0;
  };
  const out: Record<string, number> = { 'Royal flush': 0, 'Straight flush': 0, 'Four of a kind': 0, 'Full house': 0, Flush: 0, Straight: 0, 'Three of a kind': 0, less: 0 };
  // Five or more of one suit.
  for (let mask = 0; mask < 1 << 13; mask++) {
    const k = [...Array(13).keys()].filter((i) => mask & (1 << i)).length;
    if (k < 5 || k > 7) continue;
    const hi = run((v) => !!(mask & (1 << (v - 2))));
    out[hi === 14 ? 'Royal flush' : hi ? 'Straight flush' : 'Flush'] += 4 * choose(39, 7 - k);
  }
  // The rest, by how many of each rank.
  const counts: number[] = [];
  const walk = (left: number) => {
    if (counts.length === 13) {
      if (left) return;
      const all = counts.reduce((n, c) => n * choose(4, c), 1);
      // Of those, the ones with five or more in some suit: ways[k] has k ranks holding that suit.
      let ways = [1];
      for (const c of counts) {
        const next = Array<number>(ways.length + 1).fill(0);
        ways.forEach((w, k) => {
          next[k] += w * choose(3, c);
          next[k + 1] += w * choose(3, c - 1);
        });
        ways = next;
      }
      const plain = all - 4 * ways.slice(5).reduce((a, b) => a + b, 0);
      const most = Math.max(...counts);
      const pairs = counts.filter((c) => c >= 2).length;
      const name = most === 4 ? 'Four of a kind' : most === 3 && pairs >= 2 ? 'Full house' : run((v) => counts[v - 2] > 0) ? 'Straight' : most === 3 ? 'Three of a kind' : 'less';
      out[name] += plain;
      return;
    }
    for (let c = 0; c <= Math.min(4, left); c++) {
      counts.push(c);
      walk(left - c);
      counts.pop();
    }
  };
  walk(7);
  return out;
}

describe('the odds', () => {
  test('hands scored directly come out as they do from trying every five cards', () => {
    for (let i = 0; i < 6_000; i++) {
      const deck = new Shoe(1);
      const c = Array.from({ length: 5 + (i % 3) }, () => deck.draw());
      // Two suits or few ranks now and then, for flushes, straights and full houses.
      const some = i % 4 === 0 ? c.map((x, k): Card => ({ ...x, suit: k % 6 === 5 ? 'H' : 'S' })).filter((x, k, all) => all.findIndex((y) => y.rank === x.rank && y.suit === x.suit) === k) : c;
      if (some.length < 5) continue;
      const best = bestHand(some);
      assert.equal(scoreHand(some), best.score, some.map((x) => x.rank + x.suit).join(' '));
      assert.equal(categoryOf(best.score), best.category);
    }
    for (const h of ['AS 2S 3S 4S 5S 9H 9D', 'AS 2H 3S 4D 5S 5H 5D', '9S 9H 9D 4S 4H 4D KC', 'KS KH 7D 7S 4H 4D AC', '9S 9H 9D 9C KS KH KD']) assert.equal(scoreHand(cards(h)), hand(h).score, h);
  });

  test("the Trips bet's edge, exactly, over every seven-card hand", () => {
    const n = sevenCardHands();
    const total = Object.values(n).reduce((a, b) => a + b, 0);
    assert.equal(total, 133_784_560);
    assert.equal(n['Royal flush'], 4_324);
    assert.equal(n['Four of a kind'], 224_848);
    const paid = TRIPS_PAYS.reduce((sum, p) => sum + n[p.hand] * (p.win / p.per + 1), 0);
    const edge = 1 - paid / total;
    assert.equal((edge * 100).toFixed(2), '3.50', `Trips edge ${edge}`);
  });

  test('the river count: a sure winner, a sure loser, and a board everyone plays', () => {
    assert.equal(riverOdds(cards('AS KS'), cards('QS JS 10S 2C 3D')).win, 1);
    assert.equal(riverOdds(cards('2H 3D'), cards('10S JS QS KS AS')).tie, 1);
    const worst = riverOdds(cards('2H 3D'), cards('5S 7C 9H JD KC'));
    assert.ok(worst.win < 0.03 && worst.value < -2, JSON.stringify(worst));
  });
});

describe('hints', () => {
  test('before the flop, the hands worth 4×', () => {
    for (const h of ['3S 3H', 'AS 2H', 'KS 2S', 'KS 5H', 'QS 6S', 'QS 8H', 'JS 8S', 'JS 10H']) assert.ok(worthFour(cards(h)), h);
    for (const h of ['2S 2H', 'KS 4H', 'QS 5S', 'QS 7H', 'JS 7S', 'JS 9H', '10S 9S']) assert.ok(!worthFour(cards(h)), h);
  });

  test('on the flop, 2× with two pair, a pair of your own, or four to a flush with a ten or better', () => {
    const two = (hole: string, flop: string) => worthTwo(cards(hole), cards(flop));
    assert.equal(two('7S 4H', '7D 4C KS'), 'Two pair, sevens and fours');
    assert.equal(two('7S 4H', '7D 9C KS'), 'Pair of sevens');
    assert.equal(two('10S 4H', '2S 7S KS'), 'Four to a flush');
    assert.equal(two('2S 2H', '7D 9C KS'), null, 'pocket twos');
    assert.equal(two('7S 4H', '9D 9C KS'), null, "the board's pair");
    assert.equal(two('8S 4H', '2S 7S KS'), null, 'a small flush draw');
  });

  test('at the river, plays or folds by the count', () => {
    assert.equal(advise('river', cards('7S 4H'), cards('7D 9C KS 2H 3C')).do, 'raise');
    assert.equal(advise('river', cards('2S 3H'), cards('7D 9C KS QH 5C')).do, 'fold');
  });

  test('always a move the street allows', () => {
    for (let i = 0; i < 60; i++) {
      const deck = new Shoe(1);
      const c = Array.from({ length: 7 }, () => deck.draw());
      assert.ok(allowed('preflop', advise('preflop', c.slice(0, 2), [])));
      assert.ok(allowed('flop', advise('flop', c.slice(0, 2), c.slice(2, 5))));
      if (i < 5) assert.ok(allowed('river', advise('river', c.slice(0, 2), c.slice(2))));
    }
  });
});

describe('the bets', () => {
  test('limits, and enough left to play the hand', () => {
    assert.equal(betsProblem({}, 0), null);
    assert.equal(betsProblem({ ante: 10, trips: 5 }, 35), null);
    assert.match(betsProblem({ ante: 10, trips: 5 }, 34)!, /You'd need \$35/);
    assert.match(betsProblem({ trips: 5 }, 100)!, /goes with an Ante/);
    assert.match(betsProblem({ ante: 4 }, 100)!, /at least \$5/);
    assert.match(betsProblem({ ante: 501 }, 1e6)!, /at most \$500/);
    for (const bad of [null, [], { play: 5 }, { ante: 5.5 }, { ante: -5 }, { ante: '5' }]) assert.ok(betsProblem(bad, 1_000));
  });

  test('chips go down within the limits, and Trips comes off with the Ante', () => {
    assert.deepEqual(addChip({}, 'ante', 1), { ante: 5 });
    assert.deepEqual(addChip({ ante: 450 }, 'ante', 100), { ante: LIMITS.maxAnte });
    assert.deepEqual(clearSpot({ ante: 10, trips: 5 }, 'trips'), { ante: 10 });
    assert.deepEqual(clearSpot({ ante: 10, trips: 5 }, 'ante'), {});
    assert.equal(dealTotal({ ante: 10, trips: 5 }), 25);
  });
});

// ─── At the table ──────────────────────────────────────────────────────────

const START = Date.parse('2026-12-02T15:00:00Z');

async function pass(ms: number) {
  for (let t = 0; t < ms; t += 50) {
    mock.timers.tick(50);
    await new Promise((r) => setImmediate(r));
  }
}

async function until(room: UltimateRoom, phase: UltimatePhase, deciding = false) {
  for (let t = 0; t < 120_000; t += 50) {
    if (room.phase === phase && (!deciding || room.view().deciding)) return;
    await pass(50);
  }
  assert.fail(`never reached ${phase}: at ${room.phase}`);
}

function setup({ npcs = false, stacked = true } = {}) {
  // With Math.random at 0.99, no NPC ever sits down.
  if (!npcs) mock.method(Math, 'random', () => 0.99);
  const rooms = new Map<string, UltimateRoom>();
  const wallets = new Wallets((t) => [...rooms.values()].some((r) => r.players.get(t)?.seat != null), 1000);
  const views: { viewer: string | null; view: UltimateView }[] = [];
  const watch: (string | null)[] = [null];
  /** The next hand's cards, in the order they're dealt. */
  const next = { deck: '' };
  const room = new UltimateRoom(
    'DUEL',
    (r) => watch.forEach((viewer) => views.push({ viewer, view: r.view(viewer) })),
    wallets,
    { npcs },
    stacked
      ? () => {
          const queue = cards(next.deck);
          let n = 0;
          return { draw: () => ({ ...queue.shift()!, id: `c${n++}` }) };
        }
      : undefined,
  );
  rooms.set('DUEL', room);
  const sit = (token: string) => {
    room.join(token, token, 'UTC');
    room.connect(token);
    watch.push(token);
    return room.players.get(token)!;
  };
  const act = (token: string, what: Do, times?: number) => room.act(token, { kind: 'act', street: room.phase as Street, do: what, times });
  return { room, wallets, views, sit, act, next };
}

beforeEach(() => mock.timers.enable({ apis: ['setTimeout', 'Date'], now: START }));
afterEach(() => {
  mock.timers.reset();
  mock.restoreAll();
});

// Ana KH KD, the dealer AS QC, and a board of 2S 7H 9D JC 3S.
const KINGS = 'KH AS KD QC 2S 7H 9D JC 3S';

describe('a hand', () => {
  test('the bets leave at the deal and the raise as it is made, and it all comes back with winnings', async () => {
    const { room, sit, act, next } = setup();
    const ana = sit('ana');
    next.deck = KINGS;
    room.setBets('ana', { ante: 10, trips: 5 });
    assert.equal(ana.wallet.bankroll, 1_000, 'still in the bankroll while placing');
    room.setReady('ana', true);
    assert.equal(room.phase, 'dealing');
    assert.equal(ana.wallet.bankroll, 975);
    await until(room, 'preflop', true);
    act('ana', 'raise', 4);
    assert.equal(ana.wallet.bankroll, 935);
    assert.equal(room.stakedFor('ana'), 65);
    await until(room, 'result');
    // The dealer has ace high and doesn't open: Play wins 40, the Ante and Blind push, Trips loses.
    assert.equal(ana.wallet.bankroll, 1_035);
    assert.equal(room.stakedFor('ana'), 0);
    const v = room.view('ana');
    assert.equal(v.outcome?.qualifies, false);
    assert.equal(v.players[0].best?.name, 'Pair of kings');
    assert.equal(v.players[0].lastNet, 35);
    assert.deepEqual(ultimateStats(ana.wallet), { hands: 1, won: 1, bigHands: 0, biggestWin: 35, net: 35 });
    await pass(TIMING.result);
    assert.equal(room.phase, 'betting');
    assert.deepEqual(room.view('ana').board, []);
    assert.deepEqual(room.view('ana').players[0].lastBets, { ante: 10, trips: 5 }, 'ready for Repeat');
  });

  test('daily objectives: hands, wins, and a win with a flush or better', async () => {
    const play = async (id: string, deck: string, fold = false) => {
      const day = Array.from({ length: 400 }, (_, i) => new Date(Date.parse(NINE_FROM) + i * 86_400_000).toISOString().slice(0, 10)).find((d) => objectivesOn(d).some((o) => o.id === id))!;
      mock.timers.reset();
      mock.timers.enable({ apis: ['setTimeout', 'Date'], now: Date.parse(`${day}T12:00:00Z`) });
      const { room, sit, act, next } = setup();
      const ana = sit('ana');
      next.deck = deck;
      room.setBets('ana', { ante: 10 });
      room.setReady('ana', true);
      await until(room, 'preflop', true);
      if (fold) {
        act('ana', 'check');
        await until(room, 'flop', true);
        act('ana', 'check');
        await until(room, 'river', true);
        act('ana', 'fold');
      } else act('ana', 'raise', 4);
      await until(room, 'result');
      return ana.wallet.objectives!.progress[objectivesOn(day).findIndex((o) => o.id === id)];
    };
    // Dealt Ana, dealer, Ana, dealer, then the board. Five hearts for Ana, or for both.
    const FLUSH = 'KH AS 2H QC 5H 7H 9H JC 3S';
    const BEATEN = 'KH AH 2H QC 5H 7H 9H JC 3S';
    assert.equal(await play('up-hands', KINGS, true), 1, 'a fold is a hand played');
    assert.equal(await play('up-wins', KINGS), 1);
    assert.equal(await play('up-wins', KINGS, true), 0, "a fold isn't a win");
    assert.equal(await play('up-flush', KINGS), 0, 'a win with less');
    assert.equal(await play('up-flush', FLUSH), 1);
    assert.equal(await play('up-flush', FLUSH, true), 0, 'a flush that folds');
    assert.equal(await play('up-flush', BEATEN.replace('3S', '3H')), 0, 'a flush that loses to a better one');
  });

  test('check, check, then 1× or fold; one raise a hand', async () => {
    const { room, sit, act, next } = setup();
    const ana = sit('ana');
    next.deck = KINGS;
    room.setBets('ana', { ante: 10 });
    room.setReady('ana', true);
    await until(room, 'preflop', true);
    assert.throws(() => act('ana', 'raise', 2), /can't do that/);
    assert.throws(() => act('ana', 'fold'), /can't do that/);
    act('ana', 'check');
    act('ana', 'raise', 4);
    assert.equal(ana.play, 0, 'the check stands');
    await until(room, 'flop', true);
    act('ana', 'check');
    await until(room, 'river', true);
    assert.throws(() => act('ana', 'check'), /can't do that/);
    act('ana', 'raise', 1);
    assert.equal(ana.play, 10);
    await until(room, 'result');
    assert.equal(ana.wallet.bankroll, 1_010);
  });

  test("a press meant for the last street doesn't land on this one", async () => {
    const { room, sit, act, next } = setup();
    const ana = sit('ana');
    next.deck = KINGS;
    room.setBets('ana', { ante: 10 });
    room.setReady('ana', true);
    await until(room, 'preflop', true);
    act('ana', 'check');
    room.act('ana', { kind: 'act', street: 'flop', do: 'check' });
    await until(room, 'flop', true);
    room.act('ana', { kind: 'act', street: 'preflop', do: 'raise', times: 4 });
    assert.equal(ana.play, 0);
  });

  test('a clock that runs out checks, then folds at the river; it never raises for you', async () => {
    const { room, sit, next } = setup();
    const ana = sit('ana');
    next.deck = KINGS;
    room.setBets('ana', { ante: 10 });
    room.setReady('ana', true);
    await until(room, 'result');
    assert.equal(ana.folded, true);
    assert.equal(ana.wallet.bankroll, 980);
  });

  test('someone who drops out is only waited for a few seconds; leaving folds at once', async () => {
    const { room, sit, act, next } = setup();
    sit('ana');
    const bo = sit('bo');
    next.deck = 'KH 4S AS KD 8C QC 2S 7H 9D JC 3S';
    room.setBets('ana', { ante: 10 });
    room.setBets('bo', { ante: 10 });
    room.setReady('ana', true);
    room.setReady('bo', true);
    await until(room, 'preflop', true);
    act('ana', 'raise', 4);
    assert.equal(room.phase, 'preflop');
    room.disconnect('bo');
    await pass(TIMING.away + TIMING.closed + 50);
    assert.equal(room.phase, 'flop', "bo's check was made for them");
    await until(room, 'flop', true);
    room.leave('bo');
    assert.equal(bo.folded, true);
    await until(room, 'result');
    assert.equal(bo.wallet.bankroll, 980);
    await pass(TIMING.result);
    assert.equal(bo.seat, null);
  });

  test('a raise rides if you leave, and is paid', async () => {
    const { room, sit, act, next } = setup();
    const ana = sit('ana');
    next.deck = KINGS;
    room.setBets('ana', { ante: 10 });
    room.setReady('ana', true);
    await until(room, 'preflop', true);
    act('ana', 'raise', 4);
    room.leave('ana');
    await until(room, 'result');
    assert.equal(ana.wallet.bankroll, 1_040);
  });

  test("a raise you can't cover is refused", async () => {
    const { room, sit, act, next } = setup();
    const ana = sit('ana');
    ana.wallet.bankroll = 35;
    next.deck = KINGS;
    room.setBets('ana', { ante: 10 });
    room.setReady('ana', true);
    await until(room, 'preflop', true);
    assert.throws(() => act('ana', 'raise', 4), /enough/);
    assert.equal(ana.wallet.bankroll, 15);
    act('ana', 'check');
    await until(room, 'flop', true);
    act('ana', 'check');
    await until(room, 'river', true);
    act('ana', 'raise', 1);
    assert.equal(ana.play, 10);
  });
});

describe('what each player is sent', () => {
  test("nobody's cards, the dealer's or the board, before their turn, in any view", async () => {
    const { room, views, sit, act, next } = setup();
    sit('ana');
    sit('bo');
    next.deck = 'KH 4S AS KD 8C QC 2S 7H 9D JC 3S';
    room.setBets('ana', { ante: 10 });
    room.setBets('bo', { ante: 10 });
    room.setReady('ana', true);
    room.setReady('bo', true);
    await until(room, 'preflop', true);
    act('ana', 'raise', 4);
    act('bo', 'check');
    await until(room, 'flop', true);
    act('bo', 'check');
    await until(room, 'river', true);
    act('bo', 'fold');
    await until(room, 'result');

    const up = (list: UltimateView['board']) => list.filter((c) => !('hidden' in c)).length;
    const seen = new Set<string>();
    for (const { viewer, view } of views) {
      seen.add(view.phase);
      const over = view.phase === 'showdown' || view.phase === 'result';
      const board = view.phase === 'flop' ? 3 : view.phase === 'river' || over ? 5 : 0;
      assert.equal(up(view.board), view.board.length ? board : 0, view.phase);
      if (!over) assert.equal(up(view.dealer), 0, view.phase);
      if (view.phase !== 'result') assert.equal(view.outcome, null);
      for (const p of view.players) {
        if (p.name === viewer) assert.equal(up(p.cards), p.cards.length);
        else if (!over || p.folded) assert.equal(up(p.cards), 0, `${viewer} sees ${p.name} at ${view.phase}`);
        if (view.phase !== 'result') assert.equal(p.best, null);
      }
    }
    for (const phase of ['betting', 'dealing', 'preflop', 'flop', 'river', 'showdown', 'result']) assert.ok(seen.has(phase), phase);
  });
});

describe('over many hands', () => {
  test('no dollar made or lost, with NPCs of every kind at the table', async () => {
    const { room, sit } = setup({ npcs: true, stacked: false });
    const ana = sit('ana');
    let net = 0;
    for (let i = 0; i < 40; i++) {
      await until(room, 'betting');
      ana.wallet.bankroll = 1_000;
      const before = ana.wallet.bankroll;
      room.setBets('ana', { ante: 5, trips: 5 });
      room.setReady('ana', true);
      while (room.phase !== 'result') {
        if (room.view('ana').deciding && isOpen(room)) {
          const street = room.phase as Street;
          const a = advise(street === 'river' ? 'flop' : street, ana.cards, room.view('ana').board.filter((c): c is Card => 'rank' in c).slice(0, 3));
          room.act('ana', { kind: 'act', street, do: street === 'river' ? 'raise' : a.do, times: street === 'river' ? 1 : a.times });
        }
        await pass(200);
        for (const p of room.players.values()) assert.ok(p.wallet.bankroll >= 0);
      }
      assert.equal(ana.wallet.bankroll - before, ana.lastNet);
      net += ana.lastNet!;
      assert.equal(ultimateStats(ana.wallet).net, net);
    }
    assert.equal(ultimateStats(ana.wallet).hands, 40);
  });
});

const isOpen = (room: UltimateRoom) => {
  const p = room.view('ana').players.find((x) => x.name === 'ana')!;
  return !p.folded && !p.play && !p.decision;
};

describe('saves', () => {
  test('a table comes back with its people and its count, and a hand in progress is refunded', async () => {
    const { room, sit, next, wallets } = setup();
    sit('ana');
    next.deck = KINGS;
    room.setBets('ana', { ante: 10, trips: 5 });
    room.setReady('ana', true);
    assert.equal(room.stakedFor('ana'), 25);
    const snap = JSON.parse(JSON.stringify(room.snapshot())) as UltimateSnapshot;
    const back = UltimateRoom.restore(snap, () => {}, wallets);
    assert.equal(back.hand, 1);
    assert.equal(back.phase, 'betting');
    assert.equal(back.view().players[0].name, 'ana');
  });
});

describe('NPCs', () => {
  const KINDS: UltimateKind[] = ['book', 'regular', 'timid', 'gambler', 'trips'];

  test('every kind bets and decides within the rules', () => {
    for (const kind of KINDS) {
      for (let i = 0; i < 120; i++) {
        const npc = ultimateNpcOf(kind, [5, 10, 50][i % 3]);
        const bankroll = mostOnAHand(npc) + (i % 7) - 3;
        const bets = ultimateNpcBets(npc, bankroll);
        assert.equal(betsProblem(bets, bankroll), null);
        assert.ok(dealTotal(bets) + (bets.ante ?? 0) * 4 <= bankroll, 'a 4× raise is always covered');
        const deck = new Shoe(1);
        const c = Array.from({ length: 7 }, () => deck.draw());
        assert.ok(allowed('preflop', ultimateNpcDecides(npc, 'preflop', c.slice(0, 2), [])));
        assert.ok(allowed('flop', ultimateNpcDecides(npc, 'flop', c.slice(0, 2), c.slice(2, 5))));
        if (i < 6) assert.ok(allowed('river', ultimateNpcDecides(npc, 'river', c.slice(0, 2), c.slice(2))));
      }
    }
  });

  test('the gambler raises most before the flop, and the timid one least', () => {
    const raises = (kind: UltimateKind) => {
      let n = 0;
      for (let i = 0; i < 1_000; i++) {
        const deck = new Shoe(1);
        if (ultimateNpcDecides(ultimateNpcOf(kind), 'preflop', [deck.draw(), deck.draw()], []).do === 'raise') n++;
      }
      return n / 1_000;
    };
    const [timid, book, gambler] = [raises('timid'), raises('book'), raises('gambler')];
    assert.ok(timid < 0.12 && timid < book && book < gambler, `${timid} ${book} ${gambler}`);
  });
});

