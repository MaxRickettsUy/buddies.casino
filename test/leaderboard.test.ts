import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Wallets } from '../server/wallets.ts';

/** The leaderboard overall and by game (docs/casino-plan.md, 2d). */

function wallets() {
  const ws = new Wallets(() => false, 1000);
  // Ana: blackjack only, up $300. Bo: Hold'em only, up $500. Cy: both, blackjack -$100, Hold'em +$150.
  const ana = ws.get('t-ana');
  Object.assign(ana, { name: 'Ana', bankroll: 1300 });
  ana.stats.hands = 40;
  const bo = ws.get('t-bo');
  Object.assign(bo, { name: 'Bo', bankroll: 900, onTables: 600, games: { holdem: { hands: 30, won: 12, showdowns: 8, biggestPot: 400, net: 500 } } });
  const cy = ws.get('t-cy');
  Object.assign(cy, { name: 'Cy', bankroll: 1050, games: { holdem: { hands: 25, won: 9, showdowns: 6, biggestPot: 120, net: 150 } } });
  cy.stats.hands = 25;
  return ws;
}

test('overall: profit from everything, chips on tables included', () => {
  const b = wallets().leaderboard('t-cy', 10, 'all');
  assert.equal(b.game, 'all');
  assert.deepEqual(b.top.map((r) => [r.name, r.profit, r.hands]), [['Bo', 500, 30], ['Ana', 300, 40], ['Cy', 50, 50]]);
  assert.equal(b.you?.name, 'Cy');
});

test("Hold'em: ranked by Hold'em net, among those who've played it", () => {
  const b = wallets().leaderboard('t-ana', 10, 'holdem');
  assert.deepEqual(b.top.map((r) => [r.name, r.profit]), [['Bo', 500], ['Cy', 150]]);
  assert.equal(b.you, null, "Ana has played no Hold'em");
});

test('one hand is enough to be ranked; none is not', () => {
  const ws = wallets();
  const di = ws.get('t-di');
  Object.assign(di, { name: 'Di', bankroll: 1010 });
  assert.equal(ws.leaderboard('t-di', 10, 'all').you, null, 'no hands yet');
  di.stats.hands = 1;
  for (const game of ['all', 'blackjack'] as const) {
    const { you } = ws.leaderboard('t-di', 10, game);
    assert.deepEqual([you?.name, you?.profit, you?.hands], ['Di', 10, 1]);
  }
  assert.equal(ws.leaderboard('t-di', 10, 'holdem').you, null, "not at a game they haven't played");
});

test("blackjack: everything but Hold'em, among those who've played it", () => {
  const b = wallets().leaderboard(null, 10, 'blackjack');
  assert.deepEqual(b.top.map((r) => [r.name, r.profit]), [['Ana', 300], ['Cy', -100]]);
});

test("the profile shows Hold'em stats once there are some", () => {
  const ws = wallets();
  assert.equal(ws.profile('t-ana')!.holdem, null);
  assert.equal(ws.profile('t-bo')!.holdem!.hands, 30);
  assert.equal(ws.profile('t-bo')!.profit, 500, 'chips on the table count');
});

test("roulette: ranked by roulette net; blackjack's view leaves it out", () => {
  const ws = wallets();
  // Di: blackjack -$50 over 20 hands and roulette +$250 over 30 spins.
  const di = ws.get('t-di');
  Object.assign(di, { name: 'Di', bankroll: 1200, games: { roulette: { spins: 30, won: 11, biggestWin: 350, net: 250 } } });
  di.stats.hands = 20;
  assert.deepEqual(ws.leaderboard(null, 10, 'roulette').top.map((r) => [r.name, r.profit, r.hands]), [['Di', 250, 30]]);
  assert.deepEqual(
    ws.leaderboard(null, 10, 'blackjack').top.map((r) => [r.name, r.profit]),
    [['Ana', 300], ['Di', -50], ['Cy', -100]],
  );
  const overall = ws.leaderboard(null, 10, 'all').top.find((r) => r.name === 'Di')!;
  assert.deepEqual([overall.profit, overall.hands], [200, 50], 'overall counts every game');
  assert.equal(ws.profile('t-di')!.roulette!.spins, 30);
  assert.equal(ws.profile('t-ana')!.roulette, null);
});

test("craps: ranked by craps net, counted in shooters' hands; blackjack's view leaves it out", () => {
  const ws = wallets();
  // Ed: blackjack +$40 over 20 hands and craps -$140 over 25 hands, with $100 still on the felt.
  const ed = ws.get('t-ed');
  Object.assign(ed, {
    name: 'Ed',
    bankroll: 800,
    onTables: 100,
    games: { craps: { hands: 25, won: 9, pointsMade: 4, longestHand: 17, biggestWin: 210, net: -140 } },
  });
  ed.stats.hands = 20;
  assert.deepEqual(ws.leaderboard(null, 10, 'craps').top.map((r) => [r.name, r.profit, r.hands]), [['Ed', -140, 25]]);
  assert.ok(ws.leaderboard(null, 10, 'blackjack').top.some((r) => r.name === 'Ed' && r.profit === 40));
  const overall = ws.leaderboard(null, 10, 'all').top.find((r) => r.name === 'Ed')!;
  assert.deepEqual([overall.profit, overall.hands], [-100, 45], 'overall counts every game, and the felt');
  assert.equal(ws.profile('t-ed')!.craps!.pointsMade, 4);
  assert.equal(ws.profile('t-ana')!.craps, null);
});

test("anyone's profile, by public ID: their record, but not their money or which tables they've found", () => {
  const ws = wallets();
  ws.get('t-cy').backs = ['MEOW', 'XMAS'];
  ws.get('t-nameless');
  const id = ws.profile('t-cy')!.id;
  const cy = ws.player(id)!;
  assert.equal(cy.name, 'Cy');
  assert.equal(cy.profit, 50);
  assert.equal(cy.blackjackNet, -100, "everything but Hold'em");
  assert.equal(cy.holdem!.hands, 25);
  assert.equal(cy.found, 2);
  for (const secret of ['bankroll', 'total', 'backs', 'token']) assert.equal(secret in cy, false, `no ${secret}`);
  assert.deepEqual(ws.player(id.toLowerCase()), null, 'IDs are matched as written: the page sends them upper case');
  assert.equal(ws.player(ws.profile('t-nameless')!.id), null, 'nobody without a name, as on the leaderboard');
  assert.equal(ws.player('AAAA-AAAA'), null);
  assert.equal(ws.player('../t-cy'), null);
  // Someone new is found too, once they have a name.
  const di = ws.get('t-di');
  di.name = 'Di';
  assert.equal(ws.player(ws.profile('t-di')!.id)?.name, 'Di');
});

test('setting a bankroll with the test tools leaves profit, and every game\'s share of it, alone', () => {
  const ws = wallets();
  const standings = () => (['all', 'blackjack', 'holdem'] as const).map((g) => ws.leaderboard(null, 10, g).top.map((r) => [r.name, r.profit]));
  const before = standings();
  ws.setBankroll('t-ana', 500);
  ws.setBankroll('t-cy', 150_000);
  assert.equal(ws.get('t-ana').bankroll, 500);
  assert.equal(ws.get('t-cy').bankroll, 150_000);
  assert.equal(ws.get('t-ana').history.at(-1), 500);
  assert.deepEqual(standings(), before);
});
