# Fizzbeard's Folly

Open **Fizzbeard's Folly** in the lobby at `/fizzbeard`. Fizzbeard is a wizard with his arms round the Brewball, a big round bottle of potion that he drinks through a straw. Up to six people spin side by side, each on their own machine, and can watch each other's. The seats are for people only.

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

**The Brewball.** Each fizz that lands pays nothing and goes in the ball. When the ball runs over, **Happy Hour** starts: 8 free spins at the same bet. In it every fizz is a swig, and each swig adds 1× to every win from that spin on, up to 16×. The fifth, tenth and fifteenth swigs each buy 3 more spins. The next flavour is poured afterwards; flavours only change the colours.

A whole round, Happy Hour included, pays at most 1,000× the bet. The ball and any free spins are kept in the player's wallet, so leaving, or changing tables, loses nothing.

## The ball is perceived persistence

The ball's level is a picture, not a counter towards the bonus. Each fizz on a paid spin has its own 1 in 100 chance of making the ball run over, whether it's the first or the five-hundredth. The level (`fillOf`) climbs quickly at first, then ever more slowly, and never reaches the brim by itself. The rules and the game's room both say so. A test checks that how much is in the ball doesn't change the odds.

## Implementation and checks

The server settles a spin whole (`server/fizzbeard/spin.ts`) before anything moves, and the browser acts it out: reels, hiccup, fizz, wins, overflow. As at the other slot, paid and free spins together are the serial the next request must carry, so a retry or a stale free spin can't cost a bet. The daily objectives "at slots" count here too.

`node test/fizzbeard-simulation.ts` plays seeded rounds across half the computer's cores. Over 16 million rounds the return was 93.96% (±0.23 percentage points): 54.5% from paid spins and 39.4% from Happy Hour. A win of some size lands on 33.5% of paid spins and 10.8% of rounds come out ahead. Happy Hour starts about once in 149 paid spins, lasts 10.7 spins and pays 59× the bet on average. The 1,000× cap is reached about once in 250,000 rounds. These are estimates: run it again after changing a weight, a pay or a chance.

In development, `/fizzbeard-preview` runs the same spins with pretend chips and a choice of what lands (`?flavour=0` to `5`, `?fizz=` for what's in the ball). All the art is made in code. He and the ball are three.js models: `fizzScene.ts` builds and moves them, from shapes in `sculpt.ts` and the brew's shader in `brew.ts`. `Cast.tsx` fetches them the first time a machine is shown, and shows the flat drawing in `Fizzbeard.tsx` if the device can't do WebGL. With reduced motion on, he holds still and only changes pose. The rest is drawn in `Symbols.tsx` and `Cellar.tsx`, with its motion in `fizzbeard.css`.

`/fizzbeard-art` (development only) shows him alone, for the lobby's picture (`public/art/fizzbeard.jpg`) and for looking at a pose: `?mood=`, `?fill=`, `?flavour=`, `?tipsy=`, `?spill=1`, `?full=1` for all of him, `?move` to let him move.
