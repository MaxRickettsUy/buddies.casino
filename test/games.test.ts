import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { type AnyTable, OPEN_GAMES, canOpenTable, openTable, parsePermanent } from '../server/games.ts';
import { Wallets } from '../server/wallets.ts';

describe('permanent tables (PERMANENT_TABLES)', () => {
  test('bare codes are blackjack tables', () => {
    const { tables, warnings } = parsePermanent('HOME, maxx');
    assert.deepEqual([...tables], [
      ['HOME', 'blackjack'],
      ['MAXX', 'blackjack'],
    ]);
    assert.deepEqual(warnings, []);
  });

  test('a code can name its game', () => {
    const { tables } = parsePermanent('HOME:blackjack,DEAL:Blackjack');
    assert.equal(tables.get('HOME'), 'blackjack');
    assert.equal(tables.get('DEAL'), 'blackjack');
  });

  test("Hold'em tables open where Hold'em is open (development), and are refused where it isn't", () => {
    const { tables, warnings } = parsePermanent('POKR:holdem');
    if (OPEN_GAMES.includes('holdem')) {
      assert.equal(tables.get('POKR'), 'holdem');
      assert.deepEqual(warnings, []);
    } else {
      assert.equal(tables.size, 0);
      assert.match(warnings[0], /Texas Hold'em isn't open yet/);
    }
  });

  test('bad entries are skipped with a warning; the rest still open', () => {
    const { tables, warnings } = parsePermanent('HOME,TOOLONG,AB,POKR:chess,A1B2,HOME:holdem,,');
    assert.deepEqual([...tables.keys()], ['HOME']);
    assert.equal(warnings.length, 5);
    assert.match(warnings.find((w) => w.includes('chess'))!, /isn't a game/);
  });
});

describe('opening tables', () => {
  test("each game's table plays its game; a game that isn't open refuses", () => {
    const wallets = new Wallets(() => false, 1000);
    const t = openTable('blackjack', 'ABCD', () => {}, wallets);
    assert.equal(t.game, 'blackjack');
    assert.equal(t.code, 'ABCD');
    if (OPEN_GAMES.includes('holdem')) assert.equal(openTable('holdem', 'POKR', () => {}, wallets).game, 'holdem');
    else assert.throws(() => openTable('holdem', 'POKR', () => {}, wallets), /isn't open yet/);
    if (OPEN_GAMES.includes('roulette')) assert.equal(openTable('roulette', 'ROUL', () => {}, wallets).game, 'roulette');
    else assert.throws(() => openTable('roulette', 'ROUL', () => {}, wallets), /Roulette isn't open yet/);
    if (OPEN_GAMES.includes('craps')) assert.equal(openTable('craps', 'DICE', () => {}, wallets).game, 'craps');
    else assert.throws(() => openTable('craps', 'DICE', () => {}, wallets), /Craps isn't open yet/);
  });

  test('a table can be opened only when none of its game has a seat for a person', () => {
    const tables: AnyTable[] = [];
    const wallets = new Wallets(() => false, 1000);
    const can = () => canOpenTable('blackjack', tables);
    assert.equal(can(), true, 'no tables at all');

    tables.push(openTable('roulette', 'ROUL', () => {}, wallets));
    assert.equal(can(), true, "another game's table doesn't count");

    const table = openTable('blackjack', 'ABCD', () => {}, wallets);
    tables.push(table);
    assert.equal(can(), false, 'an empty table is there to join');

    const people = ['a', 'b', 'c', 'd', 'e'].map((t) => `t-${t}`);
    for (const t of people) {
      assert.equal(can(), false, 'a seat is still free');
      table.join(t, t, 'UTC');
      table.connect(t);
    }
    assert.equal(can(), true, 'people have every seat');

    table.leave('t-e');
    assert.equal(can(), false, 'a seat has freed');
    table.setPublic('t-a', false);
    assert.equal(can(), true, "a private table can't be found, so it doesn't count");
    table.destroy();
  });
});
