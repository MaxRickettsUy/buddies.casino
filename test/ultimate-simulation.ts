import { type Street, settle, stakesTotal } from '../shared/ultimate.ts';
import { ultimateNpcDecides, ultimateNpcOf, type UltimateKind } from '../server/ultimate/npc.ts';
import { RANK_VALUE, bestHand } from '../shared/poker.ts';
import type { Card, Rank } from '../shared/types.ts';

/**
 * What the hints' play costs at Ultimate Poker, by playing hands: `npx tsx test/ultimate-simulation.ts
 * [hands] [book|regular|timid|gambler|trips]`. Not part of `pnpm test`. Prints the house's edge as a
 * share of the Ante, and of everything bet, with the margin of error.
 */
const hands = Number(process.argv[2]) || 50_000;
const kind = (process.argv[3] ?? 'book') as UltimateKind;
const deck: Card[] = (['S', 'H', 'D', 'C'] as const).flatMap((suit) => (Object.keys(RANK_VALUE) as Rank[]).map((rank) => ({ id: rank + suit, rank, suit })));
const npc = ultimateNpcOf(kind, 2);

let [sum, squares, staked] = [0, 0, 0];
const count = { four: 0, two: 0, one: 0, fold: 0 };
for (let h = 0; h < hands; h++) {
  for (let i = 0; i < 9; i++) {
    const j = i + Math.floor(Math.random() * (52 - i));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const hole = deck.slice(0, 2);
  const dealer = deck.slice(2, 4);
  const board = deck.slice(4, 9);
  let play = 0;
  let folded = false;
  for (const [street, up] of [['preflop', 0], ['flop', 3], ['river', 5]] as [Street, number][]) {
    const d = ultimateNpcDecides(npc, street, hole, board.slice(0, up));
    if (d.do === 'check') continue;
    if (d.do === 'fold') folded = true;
    else play = 2 * d.times!;
    break;
  }
  count[folded ? 'fold' : play >= 6 ? 'four' : play === 4 ? 'two' : 'one']++;
  const stakes = { ante: 2, trips: 0, play, folded };
  const net = (settle(stakes, bestHand([...hole, ...board]), bestHand([...dealer, ...board])).back - stakesTotal(stakes)) / 2;
  sum += net;
  squares += net * net;
  staked += stakesTotal(stakes) / 2;
}
const mean = sum / hands;
const error = Math.sqrt((squares / hands - mean * mean) / hands);
const pct = (x: number) => `${(x * 100).toFixed(2)}%`;
console.log(JSON.stringify({ kind, hands, sum, squares, staked, ...count }));
console.log(`${kind}, ${hands} hands: the house keeps ${pct(-mean)} of the Ante (± ${pct(error * 2)}), ${pct(-sum / staked)} of everything bet`);
console.log(`raises before the flop ${pct(count.four / hands)}, on the flop ${pct(count.two / hands)}, plays the river ${pct(count.one / hands)}, folds ${pct(count.fold / hands)}`);
