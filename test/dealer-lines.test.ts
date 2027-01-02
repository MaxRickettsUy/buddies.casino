import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, mock, test } from 'node:test';
import { readScript } from '../scripts/dealer-voice.ts';
import { Shoe } from '../server/cards.ts';
import { Room } from '../server/room.ts';
import { Wallets } from '../server/wallets.ts';
import type { Action, BlackjackView, Card, Rank } from '../shared/types.ts';
import { UNSAID, dealerLines, see } from '../src/dealerLines.ts';

/** The dealer's calls, over whole rounds at a real table with mocked time. */

const real = { draw: Shoe.prototype.draw, random: Math.random };

beforeEach(() => mock.timers.enable({ apis: ['setTimeout', 'Date'], now: new Date('2026-12-08T15:00:00Z').getTime() }));
afterEach(() => {
  mock.timers.reset();
  mock.restoreAll();
  Shoe.prototype.draw = real.draw;
  Math.random = real.random;
});

async function pass(ms: number) {
  for (let t = 0; t < ms; t += 50) {
    mock.timers.tick(50);
    await new Promise((r) => setImmediate(r));
  }
}

/** A table that writes down what the dealer says to the first person at it. */
function setup({ npcs = false, people = ['ana'] } = {}) {
  // With Math.random at 0.99, no NPC ever sits down.
  if (!npcs) Math.random = () => 0.99;
  const rooms = new Map<string, Room>();
  const wallets = new Wallets((t) => [...rooms.values()].some((r) => r.players.get(t)?.seat != null), 100_000);
  const said: string[] = [];
  let last: BlackjackView | null = null;
  // Copied, as it would be over the network: the room goes on changing its own cards.
  const room = new Room('TEST', (r) => {
    const view = JSON.parse(JSON.stringify(r.view())) as BlackjackView;
    if (last) said.push(...dealerLines(see(last), view, r.players.get(people[0])?.id));
    last = view;
  }, wallets);
  rooms.set('TEST', room);
  for (const p of people) {
    room.join(p, p, 'UTC');
    room.connect(p);
  }
  return { room, said, people };
}

/** Plays a round to its end with these cards, in the order they leave the shoe, and these moves. */
async function play({ room, said, people }: ReturnType<typeof setup>, cards: string, moves: Action[] = [], insure = false) {
  const ranks = cards.split(' ') as Rank[];
  let n = 0;
  Shoe.prototype.draw = (): Card => {
    assert.ok(ranks.length, 'the round needs no more cards than it was given');
    return { id: `c${n++}`, rank: ranks.shift()!, suit: 'S' };
  };
  said.length = 0;
  for (const p of people) {
    room.setBet(p, 50);
    room.setReady(p, true);
  }
  for (let i = 0; i < 300 && room.phase !== 'settling'; i++) {
    if (room.phase === 'insurance') for (const p of people) if (!room.players.get(p)!.insuranceDecided) room.insurance(p, insure);
    const turn = room.view().turn;
    if (turn?.options.stand) void room.act(people.find((p) => room.players.get(p)!.id === turn.playerId)!, moves.shift() ?? 'stand');
    await pass(100);
  }
  assert.equal(room.phase, 'settling');
  const lines = [...said];
  // The next round is bet on afresh.
  for (const p of people) room.setRebet(p, false);
  await pass(6_000);
  assert.deepEqual(said.slice(lines.length), ['bets']);
  return lines;
}

test('each round is called as it goes', async () => {
  const t = setup();
  // The cards go: yours, his up card, yours, his hole card, then whatever is drawn.
  assert.deepEqual(await play(t, '10 K 9 10'), ['shows-k', 'dealer-20']);
  assert.deepEqual(await play(t, '6 5 5 10 10 6', ['double']), ['shows-5', 'dealer-21']);
  assert.deepEqual(await play(t, '8 7 8 10 10 10', ['split']), ['shows-7', 'dealer-17']);
  assert.deepEqual(await play(t, '10 9 6 9', ['surrender']), ['shows-9']);
  assert.deepEqual(await play(t, '10 9 6 9 K', ['hit']), ['good-luck', 'shows-9', 'player-bust']);
  assert.deepEqual(await play(t, '10 7 9 6 Q'), ['shows-7', 'dealer-bust']);
  assert.deepEqual(await play(t, 'A 7 K 6'), ['shows-7', 'player-blackjack']);
});

test("an ace brings insurance and the dealer's blackjack, or word that there isn't one", async () => {
  const t = setup();
  assert.deepEqual(await play(t, '10 A 9 K', [], true), ['shows-a', 'insurance', 'dealer-blackjack', 'insurance-pays']);
  assert.deepEqual(await play(t, '10 A 9 K'), ['shows-a', 'insurance', 'dealer-blackjack']);
  assert.deepEqual(await play(t, '10 A 9 8'), ['shows-a', 'insurance', 'no-blackjack', 'dealer-19']);
  assert.deepEqual(await play(t, 'A 10 K A'), ['shows-10', 'player-blackjack', 'dealer-blackjack']);
});

test("someone else's bust isn't called, nor his total once you've bust", async () => {
  const people = ['ana', 'ben'];
  // Ben sits before Ana, so takes the first card and the first turn.
  assert.deepEqual(await play(setup({ people }), '10 10 7 6 9 10 K', ['hit']), ['shows-7', 'your-move', 'dealer-17']);
  assert.deepEqual(await play(setup({ people }), '10 10 7 9 6 10 K', ['stand', 'hit']), ['shows-7', 'your-move', 'player-bust']);
});

test("your move is called when you've waited for it, not when you're first", async () => {
  const cards = '10 10 7 9 9 10';
  // The second to sit is in the seat before the first.
  assert.ok((await play(setup({ people: ['ana', 'ben'] }), cards)).includes('your-move'));
  assert.ok(!(await play(setup(), '10 7 9 10')).includes('your-move'));
});

test('a new shoe is announced', async () => {
  const t = setup();
  await play(t, '10 7 9 10');
  mock.getter(Shoe.prototype, 'pastCut', () => true);
  assert.deepEqual(await play(t, '10 7 9 10'), ['shuffle', 'shows-7', 'dealer-17']);
});

test('with house players and real cards, everything said is in the script', async () => {
  const lines = new Set(readScript(readFileSync(new URL('../docs/dealer-voice-script.md', import.meta.url), 'utf8')).map((l) => l.line));
  const { room, said } = setup({ npcs: true });
  room.setBet('ana', 10);
  room.setReady('ana', true);
  for (let i = 0; i < 1_500; i++) {
    const turn = room.view().turn;
    if (room.phase === 'insurance' && !room.players.get('ana')!.insuranceDecided) room.insurance('ana', false);
    if (turn?.options.stand && turn.playerId === room.players.get('ana')!.id) void room.act('ana', 'stand');
    await pass(100);
  }
  assert.ok(said.length > 20, `${said.length} lines`);
  assert.deepEqual(said.filter((l) => !lines.has(l) || UNSAID.test(l)), []);
  // Everything cut is a line in the script, so a typo can't go unnoticed.
  assert.equal([...lines].filter((l) => UNSAID.test(l)).length, 13 + 8);
});

test('nothing is called late to someone who was away', async () => {
  const { room, said } = setup();
  const seen: BlackjackView[] = [];
  const view = () => void seen.push(JSON.parse(JSON.stringify(room.view())));
  view();
  await play({ room, said, people: ['ana'] }, '10 7 9 6 2 3');
  view();
  // Gone from one bet to the next: only what's happening now.
  assert.deepEqual(dealerLines(see(seen[0]), { ...seen[1], phase: 'settling' }), []);
  assert.deepEqual(dealerLines(see(seen[1]), seen[1]), []);
});
