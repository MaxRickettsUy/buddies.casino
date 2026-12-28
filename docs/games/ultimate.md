# Ultimate Poker

Hold'em against the dealer for up to six: two cards each, five to share, and one raise a hand, worth more the earlier you make it. Nobody at the table plays against anybody else. The plan, with every decision and its reasons, is [docs/ultimate-plan.md](../ultimate-plan.md).

- **The bets:** an **Ante** of $5 to $500, whole dollars, with a **Blind** of the same size that goes down on its own beside it. **Trips** is optional, $5 to $500, and needs an Ante. A hand needs a bankroll of three times the Ante plus Trips, so there's always enough left to play the river.
- **The cards:** a fresh 52-card deck every hand. Everyone gets two cards, the dealer gets two face down, and five go face down in the middle.
- **Raising:** you raise once a hand, onto **Play**.

  | When | You can |
  |---|---|
  | Before the flop | Check, or raise 3 or 4 times your Ante |
  | After the flop (three cards) | Check, or raise 2 times |
  | At the river (all five) | Play 1 time, or fold |

- **The showdown:** best five of seven wins. The dealer needs a pair or better to **open**; if they don't, the Ante pushes whoever wins.

  | Bet | You win | You tie | You lose or fold |
  |---|---|---|---|
  | **Ante** | 1 to 1, or a push if the dealer doesn't open | Push | Lost, or a push if the dealer doesn't open (folding always loses it) |
  | **Play** | 1 to 1 | Push | Lost |
  | **Blind** | The table below; under a straight it pushes | Push | Lost |
  | **Trips** | The table below, on your hand alone | The same | The same, even if you fold |

  | Your hand | Blind | Trips |
  |---|---|---|
  | Royal flush | 500 to 1 | 50 to 1 |
  | Straight flush | 50 to 1 | 40 to 1 |
  | Four of a kind | 10 to 1 | 30 to 1 |
  | Full house | 3 to 1 | 8 to 1 |
  | Flush | 3 to 2, rounded up to the dollar | 7 to 1 |
  | Straight | 1 to 1 | 4 to 1 |
  | Three of a kind | Push | 3 to 1 |

- **The house's edge:** 3.50% on Trips, worked out exactly in the tests by dealing every seven cards. Following the hints, the other bets cost about 2% of the Ante a hand: 1.9%, give or take 1.3, over 600,000 simulated hands.
- **A hand:** betting works as at baccarat: chips go down against a 20 second clock, and the cards come out once everyone has pressed **Deal** (**Deal now** skips the wait), or when the clock runs out. On each street the whole table decides **at once**, with 25 seconds to do it, and the next cards turn as soon as the last person has. Run out of time and you check, or fold at the river; it never raises for you. The result shows for 8 seconds.
- **What's hidden:** you see your own cards. Everyone else's, and the dealer's, turn over at the showdown. A folded hand stays face down, unless its Trips bet won.
- **Hints:** the same Hints toggle as blackjack and Hold'em. Before the flop and on it they go by which hands are worth raising. At the river they count all 990 hands the dealer could have, and say how often you win.
- **Money:** the Ante, Blind and Trips leave your bankroll at the deal and a raise as you make it; what they bring back lands at the result. Leave mid-hand and a hand you haven't raised is folded, while one you have raised rides and is paid. A restart refunds a hand not yet decided.
- **The table:** everyone else along the top, with their cards, Ante and what they did; then the dealer's cards, the five in the middle, yours, and your four circles. Both pay tables sit either side of the felt where there's room, and are always under How to play.
- **Stats:** hands, hands you came out ahead on, your best hand's winnings and your net, on your profile and the leaderboard's Ultimate Poker view. Full houses or better are counted too, but not shown yet.

A preview with pretend players, for working on the design, is at `/ultimate-preview` in development, with a choice of street, ending and how many are seated.

## House players

Five kinds: one who plays by the hints, a regular with a few leaks, a timid one who waits for something big, a gambler who raises most hands and never folds, and a Trips fan. Each sees only their own cards. The cards never come out for NPCs alone. Every rule, with its numbers, is in [docs/npcs.md](../npcs.md#ultimate-poker-npcs).

## The code

- `shared/ultimate.ts`: the bets, pay tables, settling a hand, and the hints; `shared/poker.ts`: ranking hands, shared with Hold'em
- `server/ultimate/room.ts`: the table, the streets and what each viewer may see; `server/ultimate/npc.ts`: its NPCs
- `src/games/ultimate.tsx` and `src/components/ultimate/` (the table, the dock and the preview)
- Tests: `test/ultimate.test.ts`. `npx tsx test/ultimate-simulation.ts [hands] [kind]` measures what each kind of play costs; it isn't part of `pnpm test`
