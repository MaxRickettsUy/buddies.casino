# Bubble Craps

Craps on a machine of your own, at `/bubble`: two dice under a glass dome, thrown by the floor, and a betting screen beside it. Up to six people play side by side, each with their own dice, bets and point, and can watch each other's machines. Nobody waits for anybody, there's no clock and there are no NPCs.

The rules are **crapless** craps. A first roll of 7 wins the Pass Line, and every other number, 2, 3, 11 and 12 included, becomes the point. There are no Don't bets.

| Bet | Wins when | Pays | House edge |
|---|---|---|---|
| **Pass Line** / **Come** | 7 first, or the number again before a 7 | 1:1 | 5.38% |
| **Odds** behind either | As the bet they back | 6:1 on 2 and 12, 3:1 on 3 and 11, 2:1 on 4 and 10, 3:2 on 5 and 9, 6:5 on 6 and 8 | 0% |
| **Place** 6, 8 / 5, 9 / 4, 10 / 3, 11 / 2, 12 | The number before a 7 | 7:6 / 7:5 / 9:5 / 11:4 / 11:2 | 1.52% / 4% / 6.67% / 6.25% / 7.14% |
| **Buy** 6, 8 / 5, 9 / 4, 10 / 3, 11 / 2, 12 | The number before a 7 | True odds, less $1 for every $20 bet | 2.27% / 2% / 1.67% / 1.25% / 0.71% |
| **Field** | 2, 3, 4, 9, 10, 11 or 12 | 1:1, and 2:1 on 2 and 12 | 5.56% |
| **Lucky Roller**, low or high | 2 to 6, or 8 to 12, all before a 7 | 30:1 | 18.3% |
| **Lucky Roller**, Roll 'em all | All ten before a 7 | 155:1 | 17.98% |
| **Hard ways** and **one roll bets** | As at the [craps table](craps.md) | The same | The same |

- **Odds** go up to 5 times the bet on 6 and 8, 4 on 5 and 9, 3 on 4 and 10, 2 on 3 and 11, and 1 on 2 and 12.
- **Off on the first roll:** with no point, Place, Buy and Hard way bets can't win or lose, and odds on Come bets come back if their number or a 7 is rolled.
- **What stays:** a Pass Line bet with a point, a Come bet on its number, and a Lucky Roller bet once a number has been collected. Anything else can come down before any roll. Lucky Roller bets go down only when no numbers are lit: right after a 7, or before the first roll.
- **Limits:** $5 to $1,000, and $1 to $100 on Lucky Roller, Hard ways and one roll bets, in the steps that make every win whole dollars (Buy bets in $20s, Place 6 in $6s). A chip tapped onto a bet takes it to its next step.

## The money

Bets are the browser's until you press Roll. The roll sends the whole felt, and the server checks it, takes what's new from the bankroll, rolls (`crypto.randomInt`) and settles, all at once (`play` in `server/bubble/room.ts`). Each roll carries the number of rolls before it, so a late or repeated tap can't roll twice.

The felt (point, bets, lit numbers and recent rolls) is kept on the wallet, not the table. So a restart loses nothing, and a point follows you to another machine. Leaving takes down every bet that can come down. The rest wait for you, since handing back a Pass Line bet with a bad point would beat the house. Money on the felt counts in profit, the leaderboard and whether you can have a buyback (`feltOf` in `server/wallets.ts`).

## The dome

`src/components/bubble/domeScene.ts` draws the machine in three.js, with the neon in `sign.ts`. It's fetched the first time a machine is shown, and it draws only while something moves. Without WebGL, two flat dice stand in. With reduced motion on, the dice are simply there.

On a phone the bets have the whole screen, in two tabs (main and side bets) so that nothing scrolls. The dome is hidden until the dice are thrown, then covers the screen until two seconds after they land. A tap skips the throw, and another goes back to the bets.

The server decides the roll before the dice move. `dicePhysics.ts` then simulates throws from where the dice lie, with gravity, bounces off the floor, glass and each other, until one lands on those numbers by itself, and plays that one. So the dice are never nudged onto a face. It usually takes a few milliseconds. Your bankroll shows the result only once they land, and Skip goes straight there. The sound is the craps table's dice recording, played once a throw: its clatter falls when the dice are hitting hardest.

In development, `/bubble-preview` runs the real rules with pretend chips and a choice of what's rolled (`?busy` starts mid-round). `/bubble-art` is the lobby's picture, the glass with the dice in the air (`public/art/bubble.png`, 600 by 600, see-through so that it stands on the door's felt).

`shared/bubble.ts` holds the rules, and `test/bubble.test.ts` works out every edge above exactly from the 36 ways two dice fall.
