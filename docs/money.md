# Bankrolls, buybacks and table stacks

## Your bankroll

Everyone starts with $500 (`STARTING_BANKROLL` in `shared/types.ts`), greeted by a pop-up the first time they come. Wallets from before 1.0 started with $1,000, and each one records what it started with, so profit stays right for both. NPCs sit down with $1,000 of their own (`NPC_BANKROLL`).

Your browser keeps a random token in localStorage, and the server uses it to recognise you. Your bankroll, bet history and stats belong to that token, not to a table, so the same money follows you to any table you sit at. Close the tab or lose your connection and you'll come back to the same seat and bankroll; open the app again and it takes you back to the last table you were at.

How the server saves it is in [docs/server.md](server.md).

## Buybacks

When your whole bankroll drops below $10, the lowest minimum of any table, you play a mini game for between $10 and $1,000: a prize wheel, a chip drop, a scratch card (click three of nine panels, keep the best) or high–low (each right guess climbs a prize ladder; cash out any time). The game is picked at random. The server decides or holds every result, a started game can't be rerolled by leaving it, and one left for 15 minutes pays what it had secured.

You get three buybacks a calendar day, in your own time zone (`BUYBACKS_PER_DAY`). One counts as it starts, so walking away from it doesn't give it back. Once you've had one, the offer says how many are left today; after the third there's no offer, the table says there are none until tomorrow, and the server refuses another. Until then, the weekly game or a secret table you haven't found is the way back. Owning any collectible from [the Vault](vault.md) also blocks buybacks until you sell it back from your profile. Being short of a pricier table's minimum (say $300 at a $420 table) doesn't open a buyback: the controls send you to find a cheaper table instead. Older saves' rebuys still count as $1,000 put in.

Come to the casino needing a buyback (on the lobby, or straight back at your table) and one is offered in a pop-up, so you can play it before you've sat down anywhere. It's offered once a visit, after the weekly game if that's ready too, and only if you still need it by then. It isn't offered with none left today, a round still being played, or free spins waiting at either slot. Choosing Not now uses nothing up. A game you'd started and not collected opens again instead.

Run out at a table and the same pop-up offers one there, a moment after the round is over (at the slots, once the reels have stopped). Turn it down and the table doesn't ask again each round: a plain Play for a buyback button is left where you'd bet, and starts one straight away. It asks again once you've been back to $10 or more, or lost the last of what you had.

## The weekly game

Once a week, whatever your bankroll, one of the same mini games is on the house, for up to $1,000. It's offered when you come to the casino, on the lobby or straight back at your table. It comes back on the seventh calendar day after your last one, in your own time zone: played on a Tuesday evening, it's ready again from the next Tuesday. A new player's first comes a week after their welcome, which counts as that week's. Starting it uses up the week. Its winnings count as money given, not profit.

## Daily objectives

Three a day, the same for everyone: an easy one for $25, a medium one for $100 and a hard one for $250, each at a different game ("Play 10 hands of Hold'em", "Win a Stick bet at Shoveltoss", "Hit a single number at roulette"). The day is your own, from midnight in your time zone, as for buybacks, and what's unfinished at midnight is gone. Each pays the moment it's done, straight into your bankroll, with a note at the table, and counts as money given, so it isn't profit. Only your own rounds with money on them count. The full list and how a day's three are chosen are in `shared/objectives.ts`; the reasons are in [objectives-plan.md](objectives-plan.md).

## What the house earns

`/house`, linked under the leaderboard, shows what the games have taken from players, less what they've paid out: all time at each game, and day by day with what was bet, for all games or one. Anyone can see it. It names nobody.

- It counts people's settled bets only. NPCs' money isn't real, so it's left out, and so is Hold'em, where the house takes no rake. Money the house gives away (the starting $500, buybacks, the weekly game, objectives, secret tables' rewards) and the Vault aren't taken off or added on.
- A day runs midnight to midnight in New York (`HOUSE_TZ`), whatever the players' own time zones. Every day is kept in the save; the page shows the latest 30 anyone played.
- At craps and Bubble Craps a bet counts as bet when a throw decides it, not on every throw it waits through. A Place bet that wins and stays up counts again the next time it's decided.
- The daily record starts the first time a server with it loads a save from before it. All-time totals go back further: they start from the nets in everyone's wallets at that moment, so wallets already forgotten by then aren't in them. From then on the record is its own, and forgetting a wallet doesn't change it. `RESET_SAVE` starts it over with everything else.

## Table stacks

Under your money in the top bar, every game shows how you're doing at this table: Up, Down or Even since you sat down. It counts your profit, so money the house gives (buybacks, the weekly game, rewards) doesn't show as a win, and a bet still in play counts as yours until it settles. Sitting down again starts it over.

To practise with less than your whole bankroll, pick a table stack in the menu's Settings tab: All (the default), $100, $250, $500 or $1,000. Your bets, doubles, splits and insurance are capped by the stack; wins and losses still come out of your bankroll, and the stack moves with them. When the stack can't cover the minimum, reload it from your bankroll. The top bar shows the stack and your whole bankroll; the leaderboard and profile always use whole bankrolls.

## The code

- `server/wallets.ts`: wallets, bankrolls and stats
- `server/buyback.ts` and `shared/buyback.ts`: the buyback mini games, decided on the server; `src/components/Buyback.tsx` draws them
- `server/house.ts`: what the house earns, which each game reports to as bets settle (`wallets.house.settled`), from `GET /api/house`; `src/components/HousePage.tsx` shows it. Tests: `test/house.test.ts`
- `server/weekly.ts`: the weekly game, the same mini games once a week
- `src/components/EntryGames.tsx`: the weekly game and a buyback, offered in a pop-up as you come in, and a buyback when you run out at a table (`askForBuyback`), over `/api/weekly` and `/api/buyback`
- `shared/objectives.ts` (the objectives and each day's three), `server/objectives.ts` (counting and paying) and `src/components/Objectives.tsx`: daily objectives; each game reports what happened as a round settles. Tests: `test/objectives.test.ts`
- Tests: `test/weekly.test.ts` (the weekly game, buybacks a day, who's offered one coming in, and the starting bankroll), `test/saves.test.ts`
