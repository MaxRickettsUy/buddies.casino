# Ultimate Poker: the plan

Hold'em against the dealer: the game casinos deal as Ultimate Texas Hold'em. What it does now is in [docs/games/ultimate.md](games/ultimate.md); this page keeps the decisions and their reasons.

It fills a gap. Hold'em has decisions but needs someone to beat, and a quiet table is a slow one. Baccarat has the whole table on one side but nothing to decide. This has both: your own two cards and a real choice every hand, with everyone against the same dealer and the same five cards.

## Decisions

| Question | Decision | Why |
|---|---|---|
| Name | **Ultimate Poker** | Short, and it can't be mistaken for the Texas Hold'em door beside it |
| Pay tables | **The usual ones:** Blind 500, 50, 10, 3, 3 to 2, 1; Trips 50, 40, 30, 8, 7, 4, 3 | Players who know the game find what they expect, and the edges are fair |
| Blind | **Goes down with the Ante** | They must match, so a second tap is only a way to get it wrong |
| Odd amounts | **3 to 2 rounds up to the dollar** | The casino deals in whole dollars, and the odd half goes to the player |
| Limits | Ante and Trips **$5 to $500** | A 4× raise on $500 already puts $3,000 on a hand before Trips |
| Bankroll | **Three Antes plus Trips** to be dealt in | Nobody should reach the river unable to pay for a hand worth playing. It doesn't promise a 4× raise: raises you can't cover are greyed out |
| Turns | **Everyone decides at once** | Nobody's choice affects anyone else's result, so waiting in line would only be waiting. Six people take as long as the slowest one, not all six in a row |
| Clock | **25 seconds** a street, down to 6 when only people who've dropped out are left | Long enough to think at the river, and a lost connection doesn't hold the table up |
| Time up | **Check, or fold** at the river | The game never bets your money without you |
| Leaving mid-hand | **An unraised hand folds; a raised one rides** | A raise is your last decision, so there's nothing left to ask you |
| Trips when you fold | **Still plays** | It's a bet on your own seven cards. Casinos differ; this is the kinder rule and makes folding sting less |
| Other people's cards | **Hidden until the showdown** | Seeing them helps you count what's left, and turning them over together is the best moment of the hand |
| Folded hands | **Stay face down,** unless Trips won | Nobody has to show a bad fold, but a paid bet has to be seen |
| Deck | **One, fresh every hand** | As the game is dealt, and there's nothing to count |
| Seats | **Six** | As at the other new tables, and six fit across a phone |

## Fair by construction

- Every card is dealt on the server at the start of the hand, but a view only carries a card once that viewer may see it. A test reads every view through whole hands and fails if one is early.
- NPCs decide from their own two cards and the board that's showing, never from the dealer's cards.
- The Trips edge is worked out from every possible seven cards. The main game's depends on how you play, so `test/ultimate-simulation.ts` measures it.

## Later

- **A bad-beat bet:** pays when a strong hand of yours loses.
- **A jackpot** for a royal flush, shared across the tables, like the slots'.
- **Daily objectives** at this table. Adding a game to the list changes which three everyone draws that day, so it's best done with a release that touches objectives anyway.
- **Secret tables** with their own looks.
