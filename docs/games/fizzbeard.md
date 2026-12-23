# Fizzbeard's Folly

Open **Fizzbeard's Folly** from the Slot Room (`/slots`), or go straight to `/fizzbeard`. Fizzbeard is a wizard with his arms round the Brewball, a big round bottle of potion that he drinks through a straw. Up to six people spin side by side, each on their own machine, and can watch each other's. The seats are for people only.

## A round

Choose $5, $10, $15, $25 or $50 and press the crown cap. Five reels stop on three symbols each. The same symbol on three or more reels in a row from the left pays, wherever it is on them: 243 ways. Each symbol pays for its longest run, times its ways (the count on each reel multiplied together).

| Symbol | 3 reels | 4 reels | 5 reels |
| --- | ---: | ---: | ---: |
| Hat | 1× | 3× | 10× |
| Cat | 0.6× | 1.6× | 5× |
| Spellbook | 0.4× | 0.8× | 2.4× |
| Toadstool | 0.4× | 0.6× | 1.6× |
| Blueberry, orange | 0.2× | 0.4× | 0.8× |
| Cherry, lime | 0.2× | 0.4× | 0.6× |

A wild stands in for any of these and never lands on the first reel. Every bet is a multiple of $5, so a pay in fifths of a bet is always whole dollars.

**Hiccups.** One spin in 16 (one in 6 in Happy Hour), Fizzbeard hiccups and his wand turns 2 to 4 symbols wild. It never touches the first reel, a wild or a fizz.

**The three balls.** Each fizz that lands pays nothing and goes in its own ball: the **mini** or the **minor** on Fizzbeard's shelf, or the big **Brewball** he drinks from. A ball that runs over starts its game.

| Ball | Each fizz runs it over | About once in | Its game | Pays on average |
| --- | ---: | ---: | --- | ---: |
| Mini | 1 in 20 | 79 spins | Three bubbles burst on the spot, each paying 1× (80%), 2× (13%), 5× (6%) or 10× (1%) the bet | 4.4× |
| Minor | 1 in 27 | 152 spins | A **hiccup fit**: 3 free spins with a hiccup on every one, always 2 wilds | 13× |
| Brewball | 1 in 64 | 267 spins | **Happy Hour** | 59× |

Happy Hour is 8 free spins at the same bet. In it every fizz, whatever its size, is a swig, and each swig adds 1× to every win from that spin on, up to 16×. The fifth, tenth and fifteenth swigs each buy 3 more spins. Swigs work the same way in a hiccup fit. Free spins leave the balls as they were. If the minor and the Brewball run over on the same spin, the fit's 3 spins are added to Happy Hour. After Happy Hour the next flavour is poured; flavours only change the colours.

A whole round, free spins and bubbles included, pays at most 1,000× the bet, with any jackpot on top. The balls and any free spins are kept in the player's wallet, so leaving, or changing tables, loses nothing.

## The progressive jackpot

Fizzbeard's Folly has a pot of its own, separate from the other slots', shared by every one of its tables. It starts at $500 and grows by 3% of every paid spin. Any paid spin can win all of it, whatever lands, with a chance of the bet in 150,000: 1 in 30,000 at $5 and 1 in 3,000 at $50. Then it starts again at $500. Free spins neither feed nor win it.

The jackpot is paid on top of the round's 1,000× cap, and doesn't use up any of what Happy Hour can pay if the same spin sets that off. The pot shows over the machine, on the game's door and in its room, with who won it last. While a winning spin's reels are still turning, the machine keeps showing the amount being won.

## The balls are perceived persistence

A ball's level is a picture, not a counter towards its game. Each fizz on a paid spin has its own chance, above, of making its ball run over, whether it's the first or the five-hundredth. The level (`fillOf`) climbs quickly at first, then ever more slowly, and never reaches the brim by itself. The rules and the game's room both say so. A test checks that how much is in a ball doesn't change the odds.

## Implementation and checks

The server settles a spin whole (`server/fizzbeard/spin.ts`) before anything moves, and the browser acts it out: reels, hiccup, fizz, wins, overflow. As at the other slot, paid and free spins together are the serial the next request must carry, so a retry or a stale free spin can't cost a bet. The daily objectives "at slots" count here too.

`node test/fizzbeard-simulation.ts` plays seeded rounds across half the computer's cores. Over 30 million rounds the return was 94.16% (±0.13 percentage points): 54.4% from the reels on paid spins, 5.6% from the mini, 8.8% from the minor, 22.1% from Happy Hour and 3.33% from the jackpot. The jackpot's share is worked out rather than sampled: 3% that goes into the pot, and 0.33% for the $500 it starts from. A win of some size lands on 34.4% of paid spins and 12.3% of rounds come out ahead. Happy Hour lasts 10.7 spins on average. The 1,000× cap is reached about once in 360,000 rounds. The jackpot (`server/slots/jackpot.ts`, the same code as the Shoppe's) draws its own number after the spin is settled. Its pot is saved as `fizzbeardJackpot`. These are estimates: run the simulation again after changing a weight, a pay or a chance.

In development, `/fizzbeard-preview` runs the same spins with pretend chips and a choice of what lands (`?flavour=0` to `5`, `?fizz=` for what's in the Brewball). All the art is made in code. He and the ball are three.js models: `fizzScene.ts` builds and moves them, from shapes in `sculpt.ts`. The ball itself is `ball.ts`, with the brew's shader in `brew.ts`; `Shelf.tsx` and `shelfScene.ts` stand two smaller ones on the shelf. `Cast.tsx` fetches them the first time a machine is shown, and shows the flat drawing in `Fizzbeard.tsx` if the device can't do WebGL. With reduced motion on, he holds still and only changes pose. The rest is drawn in `Symbols.tsx` and `Cellar.tsx`, with its motion in `fizzbeard.css`.

`/fizzbeard-art` (development only) shows him beside three reels, for the lobby's picture (`public/art/fizzbeard.jpg`, 960 by 540). `?alone` leaves the reels out, for looking at a pose: `?mood=`, `?fill=`, `?flavour=`, `?tipsy=`, `?spill=1`, `?full=1` for all of him, `?move` to let him move.
