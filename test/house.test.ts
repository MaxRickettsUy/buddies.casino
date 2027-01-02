import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, mock, test } from 'node:test';
import { House } from '../server/house.ts';
import { openTable } from '../server/games.ts';
import type { Room } from '../server/room.ts';
import type { BaccaratRoom } from '../server/baccarat/room.ts';
import type { BrockRoom } from '../server/brock/room.ts';
import type { BubbleRoom } from '../server/bubble/room.ts';
import type { CrapsRoom } from '../server/craps/room.ts';
import type { FizzbeardRoom } from '../server/fizzbeard/room.ts';
import type { RouletteRoom } from '../server/roulette/room.ts';
import type { ShoveltossRoom } from '../server/shoveltoss/room.ts';
import type { SlotsRoom } from '../server/slots/room.ts';
import type { UltimateRoom } from '../server/ultimate/room.ts';
import { Wallets, creditBuyback, creditGift } from '../server/wallets.ts';
import { decided } from '../shared/craps.ts';
import { type HouseGame, HOUSE_GAMES } from '../shared/types.ts';

/** What the house earns (server/house.ts): the record by day, where it starts from, and every game reporting to it. */

const START = new Date('2026-12-08T15:00:00Z').getTime();
const DAY = 24 * 60 * 60 * 1000;

/** Lets mocked time pass in small steps, running whatever a room awaits along the way. */
async function pass(ms: number) {
  for (let t = 0; t < ms; t += 50) {
    mock.timers.tick(50);
    await new Promise((r) => setImmediate(r));
  }
}

const earnedAt = (wallets: Wallets) => Object.fromEntries(wallets.house.view().games.map((g) => [g.game, g.earned]));

describe('the record', () => {
  test('what players lose is earned, and what they win is paid, by game and by day', () => {
    const house = new House(START);
    house.settled('roulette', 100, -100, START);
    house.settled('roulette', 50, 30, START);
    house.settled('slots', 10, -10, START);
    house.settled('slots', 0, 25, START); // a free spin: nothing bet
    house.settled('roulette', 20, -20, START + DAY);
    const v = house.view(START + DAY);
    assert.deepEqual(v.days, [
      { day: '2026-12-09', earned: 20, bet: 20, games: { roulette: { earned: 20, bet: 20 } } },
      { day: '2026-12-08', earned: 55, bet: 160, games: { roulette: { earned: 70, bet: 150 }, slots: { earned: -15, bet: 10 } } },
    ]);
    assert.deepEqual([v.since, v.today, v.earned], ['2026-12-08', '2026-12-09', 75]);
    assert.deepEqual(v.recorded, { earned: 75, bet: 180 });
    assert.deepEqual(v.games[0], { game: 'roulette', earned: 90 });
    assert.deepEqual(v.games.at(-1), { game: 'slots', earned: -15 });
  });

  test("the day turns over at the house's midnight, not UTC's", () => {
    const house = new House(START);
    house.settled('craps', 5, -5, Date.parse('2026-12-09T04:59:00Z'));
    house.settled('craps', 5, -5, Date.parse('2026-12-09T05:01:00Z'));
    assert.deepEqual(house.view().days.map((d) => d.day), ['2026-12-09', '2026-12-08']);
  });

  test('a save keeps every day, though the page gets the latest thirty', () => {
    const house = new House(START);
    house.begin({ blackjack: 400, holdem: 9 } as never, START);
    for (let i = 0; i < 45; i++) house.settled('baccarat', 10, -1, START + i * DAY);
    const back = new House();
    assert.ok(back.restore(JSON.parse(JSON.stringify(house.snapshot()))));
    assert.deepEqual(back.view(START), { ...house.view(START) });
    assert.equal(back.view().days.length, 30);
    assert.equal(back.view().earned, 445, 'the days not shown still count, and so does play from before');
    assert.deepEqual(back.view().recorded, { earned: 45, bet: 450 });
  });

  test('no record in a save, or a broken one, is refused and changes nothing', () => {
    const house = new House(START);
    house.settled('slots', 10, -10, START);
    const before = house.view(START);
    for (const bad of [undefined, null, 'x', {}, { since: '2026-12-08' }]) assert.equal(house.restore(bad), false);
    assert.deepEqual(house.view(START), before);
  });
});

describe('where it starts from', () => {
  test("the other side of everyone's net at each game, with money given and Hold'em left out", () => {
    const wallets = new Wallets(() => false);
    const a = wallets.get('ana');
    a.games = { roulette: { spins: 9, won: 1, biggestWin: 5, net: -200 }, holdem: { hands: 4, won: 1, showdowns: 1, biggestPot: 9, net: -50 } };
    a.bankroll += -200 - 50 - 30; // $30 down at blackjack
    creditBuyback(a, 400);
    creditGift(a, 25);
    const b = wallets.get('bo');
    b.games = { roulette: { spins: 9, won: 1, biggestWin: 80, net: 80 } };
    b.bankroll += 80;
    const { roulette, blackjack, ...rest } = wallets.houseSoFar();
    assert.deepEqual({ roulette, blackjack }, { roulette: 120, blackjack: 30 });
    assert.ok(!('holdem' in rest));
    assert.ok(Object.values(rest).every((n) => n === 0));
  });

  test('forgetting a wallet leaves what the house earned from it', () => {
    const wallets = new Wallets(() => false);
    const w = wallets.get('ana');
    wallets.house.settled('slots', 10, -10);
    w.lastSeen = 0;
    wallets.prune();
    assert.equal(wallets.size, 0);
    assert.equal(wallets.house.view().earned, 10);
  });
});

test("what's been bet at craps counts a bet when it's decided, not on every throw it waits through", () => {
  const o = (outcome: 'win' | 'lose' | 'push' | 'stand' | 'travel', amount: number) => ({ outcome, amount });
  assert.equal(decided([o('win', 10), o('lose', 5), o('push', 3), o('stand', 100), o('travel', 100)]), 18);
});

/** Plays one round of each game as Ana, from betting to betting, and says what she bet if it's fixed. */
const PLAY: Record<HouseGame, (table: never, i: number) => number | null | Promise<number | null>> = {
  blackjack: async (room: Room) => {
    room.setBet('ana', 20);
    room.setSide('ana', 'pairs', 5);
    room.setSide('ana', 'bust', 5);
    room.setReady('ana', true);
    for (let i = 0; i < 1000 && room.phase !== 'settling'; i++) {
      // Insurance taken every time, so it's in the sums too.
      if (room.phase === 'insurance' && !room.players.get('ana')!.insuranceDecided) room.insurance('ana', true);
      const turn = room.view().turn;
      const mine = turn?.playerId === room.players.get('ana')!.id;
      if (mine && turn.options.double) void room.act('ana', 'double').catch(() => {});
      else if (mine && turn.options.stand) void room.act('ana', 'stand').catch(() => {});
      await pass(100);
    }
    const p = room.players.get('ana')!;
    const bet = p.hands.reduce((n, h) => n + h.bet, p.insurance ?? 0) + 10;
    room.setRebet('ana', false);
    return bet;
  },
  roulette: (room: RouletteRoom) => (room.setBets('ana', { n7: 10, red: 40, d1: 25 }), room.setReady('ana', true), 75),
  baccarat: (room: BaccaratRoom) => (room.setBets('ana', { banker: 40, tie: 10 }), room.setReady('ana', true), 50),
  shoveltoss: (room: ShoveltossRoom) => (room.setBets('ana', { in: 40, stick: 25 }), room.setReady('ana', true), 65),
  ultimate: async (room: UltimateRoom) => {
    room.setBets('ana', { ante: 5, trips: 5 });
    room.setReady('ana', true);
    for (let i = 0; i < 1000 && room.phase !== 'result'; i++) {
      const street = room.phase as 'preflop' | 'flop' | 'river';
      if (room.view('ana').deciding && ['preflop', 'flop', 'river'].includes(street)) {
        try {
          room.act('ana', { kind: 'act', street, do: street === 'river' ? 'raise' : 'check', times: street === 'river' ? 1 : undefined });
        } catch {
          /* not open to her yet, or already decided */
        }
      }
      await pass(100);
    }
    return 20; // the Ante, the Blind, Trips and the Play bet
  },
  craps: async (room: CrapsRoom) => {
    if (room.view().point === null) room.setBets('ana', { pass: 10, field: 5 });
    else room.setBets('ana', { field: 5, hard8: 5 });
    await pass(4_000);
    try {
      room.roll('ana');
    } catch {
      /* the clock threw them, or someone else has the dice */
    }
    return null;
  },
  slots: (room: SlotsRoom, i) => slot(room, i),
  fizzbeard: (room: FizzbeardRoom, i) => slot(room, i),
  brock: (room: BrockRoom, i) => slot(room, i),
  bubble: (room: BubbleRoom) => {
    const me = room.view().players[0];
    room.play('ana', me.serial, { ...me.bets, field: 5, ...(me.point === null && !me.bets.pass && { pass: 10 }) });
    return null;
  },
};

/** A paid spin, or the next free one. */
function slot(room: SlotsRoom | FizzbeardRoom | BrockRoom, _i: number) {
  const w = room.players.get('ana')!.wallet;
  const s = w.games?.[room.game];
  const bonus = { slots: w.slotBonus, fizzbeard: w.brewball?.bonus, brock: w.rush }[room.game];
  room.play('ana', 5, (s?.spins ?? 0) + (s?.freeSpins ?? 0), !!bonus);
  return bonus ? 0 : 5;
}

describe('every game reports to it', () => {
  beforeEach(() => mock.timers.enable({ apis: ['setTimeout', 'Date'], now: START }));
  afterEach(() => mock.timers.reset());

  for (const game of HOUSE_GAMES) {
    test(`${game}: the house is up exactly what people are down, NPCs aside`, async () => {
      const wallets = new Wallets(() => true, 100_000);
      const table = openTable(game, 'TEST', () => {}, wallets);
      table.join('ana', 'Ana', 'UTC');
      table.connect('ana');
      const clocked = !['slots', 'fizzbeard', 'brock', 'bubble'].includes(game);
      const rounds = clocked ? 12 : 300;
      let bet: number | null = 0;
      for (let i = 0; i < rounds; i++) {
        for (let n = 0; clocked && n < 600 && 'phase' in table && table.phase !== 'betting'; n++) await pass(100);
        const b = await PLAY[game](table as never, i);
        bet = b === null || bet === null ? null : bet + b;
      }
      // Whatever's in play finishes, so nothing is riding when the two are compared.
      for (let n = 0; clocked && n < 600 && 'phase' in table && table.phase !== 'betting'; n++) await pass(100);
      assert.equal(table.stakedFor('ana'), 0);

      const { recorded } = wallets.house.view();
      assert.ok(recorded.bet > 0, 'something was bet');
      if (bet !== null) assert.equal(recorded.bet, bet);
      assert.deepEqual(earnedAt(wallets), wallets.houseSoFar());
      assert.deepEqual(Object.keys(wallets.house.view().days[0].games), [game]);
      table.destroy();
    });
  }
});
