import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, mock, test } from 'node:test';
import { BETS, BUY_STEP, type Bets, type Dice, type Felt, LUCKY, LUCKY_IDS, NUMBERS, type Num, addChip, betTotal, betsProblem, doubled, edgeOf, emptyFelt, luckyChance, maxOdds, removable, repeated, settle, ways } from '../shared/bubble.ts';
import { DOME, HALF, lengthOf, poseAt, resting, throwFor, topOf } from '../src/components/bubble/dicePhysics.ts';
import { NINE_FROM, objectivesOn } from '../shared/objectives.ts';
import { BubbleRoom } from '../server/bubble/room.ts';
import { needsBuyback } from '../server/buyback.ts';
import { openTable, restoreTable, saveTable } from '../server/games.ts';
import { Wallets, blackjackNet, holdings, profitOf } from '../server/wallets.ts';

const ALL: Dice[] = Array.from({ length: 36 }, (_, i) => [1 + Math.floor(i / 6), 1 + (i % 6)] as const);
/** The easy way to a total. */
const easy = (t: number): Dice => (t <= 7 ? [1, t - 1] : [6, t - 6]);
const felt = (bets: Bets, point: Num | null = null, hits: Num[] = []): Felt => ({ point, bets, hits });
const near = (a: number, b: number, what: string) => assert.ok(Math.abs(a - b) < 1e-9, `${what}: ${a} is not ${b}`);

/**
 * What a bet left to run is worth in the end, winnings less losses, by solving for every state it can
 * be in: the average over the 36 rolls of what the roll pays and what it leaves is worth. It stops at
 * the bet's first win or loss. `as` drops what the bet doesn't depend on, so states don't go in circles.
 */
function worth(start: Felt, as: (f: Felt) => Felt = (f) => f): number {
  const seen = new Map<string, number>();
  const value = (f: Felt): number => {
    const key = JSON.stringify([f.point, f.bets, [...f.hits].sort()]);
    if (seen.has(key)) return seen.get(key)!;
    let stay = 0;
    let sum = 0;
    for (const dice of ALL) {
      const { roll, after } = settle(f, dice);
      const done = roll.outcomes.some((o) => o.outcome === 'win' || o.outcome === 'lose');
      sum += roll.net;
      if (done) continue;
      const next = as(after);
      if (JSON.stringify([next.point, next.bets, [...next.hits].sort()]) === key) stay++;
      else sum += value(next);
    }
    const v = sum / (36 - stay);
    seen.set(key, v);
    return v;
  };
  return value(start);
}

describe('what each bet is worth', () => {
  test('the Pass Line and Come give up 5.38%, as with no craps numbers and every number a point', () => {
    near(worth(felt({ pass: 100 }), (f) => ({ ...f, hits: [] })), -100 * edgeOf('pass'), 'pass');
    // A Come bet is settled the same way from its own first roll. The point holds at 6 while it's worked out.
    let come = 0;
    for (const dice of ALL) {
      const t = dice[0] + dice[1];
      const { roll, after } = settle(felt({ come: 100 }, 6), dice);
      if (t === 7) come += roll.net;
      else {
        assert.deepEqual(after.bets, { [`come${t}`]: 100 });
        const w = ways(t);
        come += (100 * (w - 6)) / (w + 6);
      }
    }
    near(come / 36, -100 * edgeOf('come'), 'come');
  });

  test('odds are free, and Place, Buy, Field, Hardway and one-roll bets have the edges the machine shows', () => {
    const on = (id: string, stake: number, point: Num = 6) => {
      // Watched until they're decided, with the point on throughout.
      let won = 0;
      let decided = 0;
      for (const dice of ALL) {
        const { roll } = settle(felt({ [id]: stake }, point), dice);
        if (roll.outcomes.length) decided++;
        won += roll.net;
      }
      return won / decided / stake;
    };
    for (const n of NUMBERS) {
      near(on(`place${n}`, BETS.get(`place${n}`)!.step * 4), -edgeOf(`place${n}`), `place ${n}`);
      near(on(`buy${n}`, BUY_STEP), -edgeOf(`buy${n}`), `buy ${n}`);
      near(on(`odds-come${n}`, 10), 0, `come odds ${n}`);
      near(on('odds-pass', 10, n), 0, `pass odds ${n}`);
    }
    for (const [id, b] of BETS) if (['field', 'hard', 'prop'].includes(b.kind)) near(on(id, 100), -edgeOf(id), id);
  });

  test('Lucky Roller: the chances worked out two ways, and an edge near 18%', () => {
    for (const id of LUCKY_IDS) {
      const { needs, pays } = LUCKY[id];
      const byStates = (worth(felt({ [id]: 1 }), (f) => ({ ...f, point: null, hits: f.hits.filter((n) => needs.includes(n as never)) })) + 1) / (pays + 1);
      near(byStates, luckyChance(needs), id);
      assert.ok(edgeOf(id) > 0.17 && edgeOf(id) < 0.19, `${id}: ${edgeOf(id)}`);
    }
  });

  test('every win on every spot pays whole dollars', () => {
    for (const [id, b] of BETS) {
      for (const point of NUMBERS) {
        const bets: Bets = b.behind ? { [b.behind]: 5 } : {};
        for (let i = 0; i < 12; i++) {
          const next = addChip(bets, id, 1, point);
          if (next === null) break;
          bets[id] = next;
          for (const dice of ALL) {
            const { roll, after } = settle(felt(bets, point), dice);
            assert.ok(Number.isInteger(roll.back) && Number.isInteger(roll.net), `${id} at ${next} on ${dice}`);
            assert.equal(betTotal(bets) + roll.net, roll.back + betTotal(after.bets), `money kept: ${id} on ${dice}`);
          }
        }
      }
    }
  });
});

describe('a roll', () => {
  test('the come-out: 7 wins, and everything else is the point, 2, 3, 11 and 12 too', () => {
    const seven = settle(felt({ pass: 10 }), [3, 4]);
    assert.deepEqual([seven.roll.net, seven.after.point, seven.after.bets], [10, null, { pass: 10 }]);
    for (const n of NUMBERS) {
      const { roll, after } = settle(felt({ pass: 10 }), easy(n));
      assert.deepEqual([roll.net, roll.back, after.point, after.bets], [0, 0, n, { pass: 10 }]);
    }
  });

  test('making the point pays the line and its odds; a 7 takes everything that is working', () => {
    const made = settle(felt({ pass: 10, 'odds-pass': 10, place8: 6 }, 2), [1, 1]);
    assert.equal(made.roll.net, 10 + 60);
    assert.deepEqual(made.after, { point: null, bets: { pass: 10, place8: 6 }, hits: [2] });
    const out = settle(felt({ pass: 10, place8: 6, buy4: 20, hard6: 5, come9: 5, 'odds-come9': 10, low: 1 }, 5, [5]), [3, 4]);
    assert.deepEqual([out.roll.net, out.roll.back, out.after], [-57, 0, emptyFelt()]);
  });

  test('Place, Buy and Hardway bets and odds on Come are off on a come-out; Come bets are not', () => {
    const { roll, after } = settle(felt({ place8: 6, buy4: 20, hard6: 5, come9: 5, 'odds-come9': 10 }), [3, 4]);
    assert.deepEqual([roll.net, roll.back, after.bets], [-5, 10, { place8: 6, buy4: 20, hard6: 5 }]);
  });

  test('a Come bet travelling to a number another has just won on replaces it', () => {
    const { roll, after } = settle(felt({ come: 25, come6: 10, 'odds-come6': 10 }, 4), [1, 5]);
    assert.deepEqual([roll.net, roll.back, after.bets], [10 + 12, 42, { come6: 25 }]);
  });

  test('Lucky Roller wins as its last number falls, and a 7 starts the count again', () => {
    const low = settle(felt({ low: 10, all: 1 }, 8, [2, 3, 4, 5, 8]), [2, 4]);
    assert.deepEqual([low.roll.net, low.roll.back, low.after.bets], [300, 310, { all: 1 }]);
    assert.equal(settle(felt({ low: 10 }, 8, [2, 3, 4, 5, 8]), [3, 4]).after.hits.length, 0);
  });
});

describe('betting', () => {
  test('what can go down, and what has to stay', () => {
    const no = (f: Felt, bets: unknown, why: RegExp, funds = 1000) => assert.match(betsProblem(f, bets, funds) ?? '', why);
    const yes = (f: Felt, bets: Bets, funds = 1000) => assert.equal(betsProblem(f, bets, funds), null);
    yes(felt({}), { pass: 5, place6: 6, low: 1, yo: 1 });
    no(felt({}), { pass: 4 }, /at least \$5/);
    no(felt({}), { pass: 1001 }, /at most \$1,000/);
    no(felt({}), { place6: 7 }, /\$6s/);
    no(felt({}), { buy6: 25 }, /\$20s/);
    no(felt({}), { come: 5 }, /once there's a point/);
    no(felt({}), { come6: 5 }, /stays/);
    no(felt({ pass: 10 }, 6), {}, /stays/);
    no(felt({ come6: 10 }, 8), {}, /stays/);
    yes(felt({ pass: 10 }, 6), { pass: 10, 'odds-pass': 50, come: 5 });
    no(felt({ pass: 10 }, 6), { pass: 10, 'odds-pass': 55 }, /up to \$50/);
    no(felt({ pass: 10 }, 6), { pass: 10, 'odds-pass': 7 }, /\$5s/);
    no(felt({ pass: 10 }), { pass: 10, 'odds-pass': 5 }, /point/);
    no(felt({ low: 5 }, 6, [6]), {}, /next 7/);
    no(felt({}, 6, [6]), { all: 5 }, /next 7/);
    no(felt({}), { pass: 50 }, /bankroll/, 49);
    for (const bad of [null, [], 'x', { nope: 5 }, { pass: 5.5 }, { pass: -5 }, { pass: '5' }, { pass: NaN }, { constructor: 5 }]) assert.ok(betsProblem(felt({}), bad, 1000), JSON.stringify(bad));
  });

  test('odds go up to the limit for their number', () => {
    assert.deepEqual([2, 3, 4, 5, 6].map((n) => maxOdds({ pass: 10 }, 'odds-pass', n as Num)), [10, 20, 30, 40, 50]);
    assert.equal(maxOdds({ pass: 5 }, 'odds-pass', null), 0);
  });

  test('double and repeat give bets the machine takes', () => {
    const f = felt({ pass: 10, place6: 12, 'odds-pass': 25, low: 5 }, 6, [6]);
    const twice = doubled(f, f.bets);
    assert.deepEqual(twice, { pass: 10, place6: 24, 'odds-pass': 50, low: 5 });
    assert.equal(betsProblem(f, twice, 1000), null);
    const { after } = settle({ ...f, bets: { ...f.bets, come: 5, yo: 1 } }, [3, 4]);
    const again = repeated(after, after.bets, { ...f.bets, yo: 1 });
    assert.deepEqual(again, { pass: 10, place6: 12, low: 5, yo: 1 });
    assert.equal(betsProblem(after, again, 1000), null);
  });
});

/** A machine whose dice fall as given. */
function machine(start: number, ...dice: Dice[]) {
  const wallets = new Wallets(() => false, start);
  const room = new BubbleRoom('BUBL', () => {}, wallets, null, () => dice.shift()!);
  const a = room.join('a', 'Ana');
  room.connect('a');
  return { wallets, room, a, w: a.wallet };
}

describe('the machine', () => {
  // Before Bubble Craps had daily objectives, so no reward turns up in a bankroll on some days and not others.
  beforeEach(() => mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-08T15:00:00Z').getTime() }));
  afterEach(() => mock.timers.reset());

  test('bets leave the bankroll with the roll, and what they win comes back to it', () => {
    const { room, a, w, wallets } = machine(500, [2, 4], [3, 3]);
    room.play('a', 0, { pass: 10 });
    assert.equal(room.view().nets[a.id], 0);
    assert.deepEqual([w.bankroll, w.bubble?.point, w.bubble?.bets], [490, 6, { pass: 10 }]);
    room.play('a', 1, { pass: 10, 'odds-pass': 50 });
    assert.equal(w.bankroll, 490 + 10 + 60);
    assert.equal(holdings(w), 570);
    assert.equal(room.view().nets[a.id], 70);
    assert.deepEqual(w.games?.bubble, { rolls: 2, won: 1, points: 1, lucky: 0, biggestWin: 70, net: 70 });
    assert.equal(blackjackNet(w), 0, "money on the felt isn't blackjack's loss");
    assert.equal(wallets.leaderboard('a', 10, 'bubble').you?.hands, 2);
    assert.equal(wallets.profile('a')?.total, 570);
    assert.deepEqual(room.view().players[0].recent, [[3, 3], [2, 4]]);
  });

  test('late, repeated, empty, unaffordable and unseated moves change nothing', () => {
    const { room, w } = machine(20, [2, 4]);
    for (const go of [() => room.play('a', 1, { pass: 5 }), () => room.play('a', 0, {}), () => room.play('a', 0, { pass: 25 }), () => room.play('a', 0, { pass: 5, come: 5 }), () => room.play('b', 0, { pass: 5 }), () => room.play('a', '0', { pass: 5 })]) assert.throws(go);
    assert.deepEqual([w.bankroll, w.bubble], [20, undefined]);
    room.play('a', 0, { pass: 5 });
    assert.throws(() => room.play('a', 0, { pass: 5 }), /already settled/);
    assert.equal(w.games?.bubble?.rolls, 1);
  });

  test('leaving takes down what can come down; the point waits, at any machine', () => {
    const { room, w, wallets } = machine(500, [2, 4], [4, 4], [1, 2]);
    room.play('a', 0, { pass: 10, low: 5 });
    room.play('a', 1, { pass: 10, low: 5, come: 10, place5: 5 });
    room.play('a', 2, { pass: 10, low: 5, come8: 10, 'odds-come8': 50, place5: 5 });
    assert.equal(w.bankroll, 500 - 80);
    room.leave('a');
    assert.deepEqual(w.bubble?.bets, { pass: 10, low: 5, come8: 10 });
    assert.equal(w.bankroll, 475);
    const other = new BubbleRoom('DOME', () => {}, wallets, null, () => [1, 5]);
    other.join('a', 'Ana');
    other.play('a', 3, { pass: 10, low: 5, come8: 10 });
    assert.equal(w.bankroll, 485);
    assert.deepEqual(w.bubble?.bets, { pass: 10, low: 5, come8: 10 });
    assert.deepEqual(removable({ ...w.bubble!, point: 6 }), {});
  });

  test('the felt survives a restart, and nothing is handed back twice', () => {
    const { room, wallets } = machine(500, [2, 4]);
    room.play('a', 0, { pass: 10, place8: 12 });
    const loaded = new Wallets(() => false);
    loaded.put(JSON.parse(JSON.stringify(wallets.snapshot((t) => room.stakedFor(t))[0])));
    const back = restoreTable(JSON.parse(JSON.stringify(saveTable(room))), () => {}, loaded);
    assert.ok(back instanceof BubbleRoom);
    const p = back.view().players[0];
    assert.deepEqual([p.bank, p.point, p.bets, p.last?.dice], [478, 6, { pass: 10, place8: 12 }, [2, 4]]);
    assert.equal(profitOf(loaded.get('a')), 0);
    assert.ok(openTable('bubble', 'BUBB', () => {}, loaded) instanceof BubbleRoom);
  });

  test('daily objectives: rolls, a Pass Line win on a point and hardways count, and the reward is told apart', () => {
    const day = (id: string) => {
      const d = Array.from({ length: 400 }, (_, i) => new Date(Date.parse(NINE_FROM) + i * 86_400_000).toISOString().slice(0, 10)).find((d) => objectivesOn(d).some((o) => o.id === id))!;
      return { now: Date.parse(`${d}T12:00:00Z`), index: objectivesOn(d).findIndex((o) => o.id === id) };
    };
    /** Plays the rolls on a day with that objective: how far each took it, and what came with it. */
    const run = (id: string, rolls: [Record<string, number>, Dice][]) => {
      const { now, index } = day(id);
      mock.timers.setTime(now);
      const { room, w } = machine(500, ...rolls.map(([, dice]) => dice));
      w.tz = 'UTC';
      const steps = rolls.map(([bets], i) => {
        room.play('a', i, bets);
        return [w.objectives!.progress[index], room.view().players[0].last!.reward];
      });
      return { steps, w };
    };
    assert.deepEqual(run('bu-rolls', [[{ pass: 5 }, [2, 4]], [{ pass: 5 }, [1, 2]]]).steps, [[1, undefined], [2, undefined]]);
    // A 7 on the first roll wins the Pass Line with no point, so it doesn't count. Making the point does.
    const point = run('bu-point', [[{ pass: 10 }, [3, 4]], [{ pass: 10 }, [2, 4]], [{ pass: 10 }, [5, 1]]]);
    assert.deepEqual(point.steps, [[0, undefined], [0, undefined], [1, 100]]);
    assert.equal(point.w.bankroll, 500 + 10 + 10 + 100 - 10, "the bet itself is still down");
    assert.equal(point.w.games!.bubble!.net, 20, "the reward isn't the machine's");
    assert.equal(profitOf(point.w), 20);
    // Hard ways are off with no point, and an easy 8 loses.
    assert.deepEqual(run('bu-hard', [[{ pass: 5, hard8: 1 }, [4, 4]], [{ pass: 5, hard8: 1, hard6: 1 }, [3, 3]]]).steps, [[0, undefined], [1, 250]]);
    assert.deepEqual(run('bu-hard', [[{ pass: 5, hard8: 1 }, [4, 1]], [{ pass: 5, hard8: 1 }, [2, 6]]]).steps, [[0, undefined], [0, undefined]]);
  });

  test('money on the felt counts against a buyback', () => {
    const { room, w } = machine(10, [2, 4]);
    room.play('a', 0, { pass: 10 });
    assert.equal(w.bankroll, 0);
    assert.equal(needsBuyback(w), false);
    w.bubble!.bets = {};
    assert.equal(needsBuyback(w), true);
  });
});

test("the dome's dice land flat on the server's numbers, whatever they are, and never leave the glass or each other's way", () => {
  let from = resting([3, 4]);
  for (const dice of ALL) {
    const path = throwFor(from, dice);
    assert.ok(path, `nothing landed on ${dice}`);
    const pose = resting(dice);
    for (let time = 0; time <= lengthOf(path); time += 1 / 60) {
      poseAt(path, time, pose);
      for (const { p } of pose) assert.ok(Math.hypot(p.x, p.z) < DOME.radius && p.y > HALF * 0.8 && p.y < DOME.height, `out of the dome at ${time}s`);
      assert.ok(pose[0].p.distanceTo(pose[1].p) > HALF * 2, 'through each other');
    }
    poseAt(path, Infinity, pose);
    assert.deepEqual(pose.map(({ q }) => topOf(q).face), [...dice]);
    assert.ok(pose.every(({ q }) => topOf(q).flat > 0.9999));
    from = pose;
  }
});
