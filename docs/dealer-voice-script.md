# buddies.casino dealer voice script

Dec 5, 2026 · @max

Record each line below as its own short audio file, named exactly as listed, and it becomes the dealer's voice at buddies.casino's blackjack tables. There are about 65 files in all; the first dozen cover a whole round.

## How to record

A phone's voice memo app in a quiet room is all you need.

- **Distance:** hold the phone about a hand's width from your mouth, and keep it the same for every line.
- **Delivery:** casual and quick, like a real dealer. Card names and totals should be under a second; everything else under about two.
- **One line per file,** with a short pause before and after it. The silence gets trimmed and the volume evened out, so don't worry about either.
- **Takes:** where a line says 2 or 3 takes, record it that many times with slightly different wording or tone. The game rotates them so they don't get repetitive.
- **Wording:** the lines are suggestions. Say "Too many" instead of "Bust" if that's more you, but keep the file name as listed.
- **Format:** mp3 is ideal. m4a or wav is fine too; they'll be converted.

## Or have them made

`pnpm voice` makes the lines below with Google's text to speech (Gemini 3.8 Flash TTS, in the voice Zubenelgenubi) and puts them in `src/sounds/dealer` as m4a files, trimmed and evened out. It needs a Mac and a Gemini API key:

1. Create a key in [Google AI Studio](https://aistudio.google.com/api-keys).
2. Put it in a file called `.env.local` at the top of the project, as `GEMINI_API_KEY=` followed by the key. Git ignores that file.
3. Run `pnpm voice`, and listen to what it made.

About eight lines are read in one go, mixed up, and cut apart at the silences. Asked for by itself, a word like "Blackjack" comes out in any old mood; in a round he sounds like a dealer at work. If a reading can't be cut up for certain, its lines are left out and the reading is kept as `dealer-read-1.wav` to listen to. Run `pnpm voice` again to have another go.

- **The free limit** was 10 readings a day in December 2026. `pnpm voice` stops when it's reached, and carries on from there the next time: lines that already have a file are skipped.
- **One take over:** `pnpm voice bets-2 --again`.
- **What's missing:** `pnpm voice --list`.
- **A recording made in AI Studio:** `pnpm voice --from read.wav bets-1 shows-7 card-q` cuts it up, given the takes in the order they're said.

It reads the tables on this page, so a wording changed here is what gets said the next time that line is made. `pnpm voice --help` has the rest.

## When he says them

The blackjack table plays whatever is in that folder, and a line with no recording goes unsaid. Two at once wait their turn; one that would come more than 3 seconds late is dropped. The rules are in `src/dealerLines.ts`:

- **Sitting down:** `welcome`.
- **Bets:** `bets` as betting opens and `last-call` 5 seconds before the clock runs out. Every fifth round starts with `good-luck`, and a new shoe with `shuffle`. When everyone keeps the same bet the next round is dealt at once, without `bets` or `last-call`.
- **The deal:** `shows-…`, then `player-blackjack` if anyone has one, and `dealer-blackjack` if he does. Under an ace, `insurance` first, and `no-blackjack` if it wasn't needed.
- **Your hand:** `player-bust`, and `your-move` when you've waited for someone else.
- **His hand:** `dealer-bust`, or what he finished on (`dealer-17` to `dealer-21`) if you're still standing against it. `insurance-pays` if yours does.

The rest of the script is recorded but left unsaid, because calling everything had him talking nearly half the time: the cards he draws (`card-…`), `bets-closed`, `insurance-closed`, `double`, `split`, `surrender`, `winners`, `push` and `house-wins`. They're listed in `UNSAID` in `src/dealerLines.ts`, and players don't download them.

## Record these first

Short on time? These lines carry a whole round. Anything not recorded yet falls back to a computer voice until it arrives.

- [ ] `bets` — "Place your bets."
- [ ] `shows-2` to `shows-a` — "Dealer shows a seven." (the up-card set below)
- [ ] `dealer-17` to `dealer-21` — "Dealer has nineteen."
- [ ] `dealer-bust` — "Dealer busts!"
- [ ] `player-blackjack` — "Blackjack!"
- [ ] `player-bust` — "Too many."

## Table and betting

| File | Line | Takes |
| --- | --- | --- |
| `welcome` | "Welcome to the table." | 2 |
| `good-luck` | "Good luck, everyone." | 2 |
| `shuffle` | "Shuffling up a fresh shoe." | 1 |
| `bets` | "Place your bets." | 3 |
| `last-call` | "Last call for bets." | 2 |
| `bets-closed` | "No more bets." | 2 |

## The dealer's up-card

Said once the cards are dealt. One take each, 13 files.

| File | Line |
| --- | --- |
| `shows-2` | "Dealer shows a two." |
| `shows-3` | "Dealer shows a three." |
| `shows-4` | "Dealer shows a four." |
| `shows-5` | "Dealer shows a five." |
| `shows-6` | "Dealer shows a six." |
| `shows-7` | "Dealer shows a seven." |
| `shows-8` | "Dealer shows an eight." |
| `shows-9` | "Dealer shows a nine." |
| `shows-10` | "Dealer shows a ten." |
| `shows-j` | "Dealer shows a jack." |
| `shows-q` | "Dealer shows a queen." |
| `shows-k` | "Dealer shows a king." |
| `shows-a` | "Dealer shows an ace." |

## Insurance and players' hands

| File | Line | Takes |
| --- | --- | --- |
| `insurance` | "Insurance, anyone?" | 2 |
| `insurance-closed` | "Insurance is closed." | 1 |
| `no-blackjack` | "No blackjack. Play on." | 2 |
| `insurance-pays` | "Insurance pays." | 1 |
| `player-blackjack` | "Blackjack!" | 3 |
| `player-bust` | "Too many." / "Bust." | 3 |
| `double` | "Doubling down." | 2 |
| `split` | "Splitting." | 2 |
| `surrender` | "Surrender. Half back." | 1 |
| `your-move` | "Your move." | 2 |

## The dealer's turn

Card names are read as the dealer draws, so keep them short: just the word. One take each.

| File | Line |
| --- | --- |
| `card-2` to `card-10` | "Two." … "Ten." (9 files) |
| `card-j` | "Jack." |
| `card-q` | "Queen." |
| `card-k` | "King." |
| `card-a` | "Ace." |

Then the dealer's final hand:

| File | Line | Takes |
| --- | --- | --- |
| `dealer-17` | "Dealer has seventeen." | 1 |
| `dealer-18` | "Dealer has eighteen." | 1 |
| `dealer-19` | "Dealer has nineteen." | 1 |
| `dealer-20` | "Dealer has twenty." | 1 |
| `dealer-21` | "Dealer has twenty-one." | 1 |
| `dealer-bust` | "Dealer busts!" | 2 |
| `dealer-blackjack` | "Dealer has blackjack." | 2 |

## Results

| File | Line | Takes |
| --- | --- | --- |
| `winners` | "Winners get paid." / "Nice hand." | 3 |
| `push` | "That's a push." | 2 |
| `house-wins` | "House wins this one." / "Sorry, folks." | 2 |

## Sending the files

1. Name each file exactly as in the File column. Add `-1`, `-2`, `-3` for extra takes: `bets-1.mp3`, `bets-2.mp3`, `bets-3.mp3`.
2. Put them all in one folder named after you, for example `max`.
3. Zip the folder and send it over. A partial set is fine; missing lines fall back to a computer voice.

Your voice will be heard by anyone who plays blackjack at buddies.casino, so only send recordings if you're happy for them to be used that way.
