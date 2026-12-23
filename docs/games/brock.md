# Brock Bottom

Open **Brock Bottom** from the slots' page (`/slots`), or go straight to `/brock`. Brock is a miner with enormous arms, digging towards a wall of diamonds. Up to six people spin side by side, each on their own machine, and can watch each other's. The seats are for people only.

## A round

Choose $5, $10, $15, $25 or $50 and press **Dig**. Five reels stop on three symbols each. The same symbol on three or more reels in a row from the left pays, wherever it is on them: 243 ways. Each symbol pays for its longest run, times its ways (the count on each reel multiplied together).

| Symbol | 3 reels | 4 reels | 5 reels |
| --- | ---: | ---: | ---: |
| Sunstone | 1.4× | 4.6× | 14× |
| Opal | 0.8× | 2.4× | 7× |
| Tourmaline | 0.6× | 1.4× | 3.6× |
| Topaz | 0.4× | 1× | 2.4× |
| Ruby | 0.2× | 0.6× | 1.2× |
| Sapphire | 0.2× | 0.6× | 1× |
| Emerald, amethyst | 0.2× | 0.4× | 0.6× |

Dynamite is wild: it stands in for any of these and never lands on the first reel. Every bet is a multiple of $5, so a pay in fifths of a bet is always whole dollars.

**Brock smash.** One paid spin in 12, Brock hits the machine and turns the whole second, third or fourth reel wild. Picks and diamonds on it stay as they are, so a smash never costs anything.

**The tunnel.** There are 30 feet of rock between Brock and the diamonds. Every pick that lands on a paid spin digs one. When the last foot goes, he breaks through and a Diamond Rush starts, every time. Any picks left over start the next tunnel. Each bet has a tunnel of its own, so one dug at $5 can't be finished at $50.

**Three diamonds.** Each diamond that lands has a prize in it. Three or more on one paid spin start a Diamond Rush too, wherever the tunnel has got to, and leave the tunnel as it was. One or two pay nothing.

## The Diamond Rush

The diamonds that started it stay on the board, and everything else turns to rock. If a tunnel comes out with fewer than three, more turn up to make three. Brock then has three free digs. On each, every rock has a 7.2% chance of turning up a diamond, and any new diamond puts the digs back to three. When they run out, every diamond on the board is paid.

| Prize, in bets | 1× | 2× | 3× | 5× | 10× | 25× | 100× |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Diamonds with it | 42% | 29% | 15.5% | 8.3% | 3.7% | 1.2% | 0.3% |

Filling all fifteen cells is the **Motherlode**: the Rush ends there and pays double.

A whole round, the Rush included, pays at most 1,000× the bet, with any jackpot on top. The tunnels and any Rush are kept in the player's wallet, so leaving, or changing tables, loses nothing.

## The progressive jackpot

Brock Bottom has a pot of its own, separate from the other slots' and shared by every one of its tables. It works as theirs do: it starts at $500, grows by 3% of every paid spin, and any paid spin can win all of it, whatever lands, with a chance of the bet in 150,000. Free digs neither feed nor win it, and it's paid on top of the round's cap.

## The tunnel is a real count

Unlike the balls at [Fizzbeard's Folly](fizzbeard.md), which are pictures, the tunnel is exactly what it looks like. The rock gets thinner by a foot for each pick, the line under the machine says how many feet are left, and nothing else moves it. That makes a spin worth more the nearer he is, which is why it's kept by bet. The rules and the game's room both say how it works.

A win smaller than the bet is counted up but not celebrated, and **Auto ×10** stops by itself when a Rush starts or the chips run out.

## Implementation and checks

The server settles a spin whole (`server/brock/spin.ts`) before anything moves, and the browser acts it out: reels, smash, wins, digging, breaking through. As at the other slots, paid spins and free digs together are the serial the next request must carry, so a retry or a stale dig can't cost a bet. The daily objectives "at slots" count here too.

`node test/brock-simulation.ts` plays seeded rounds across half the computer's cores. Over 12 million rounds the return was 94.07% (±0.13 percentage points): 50.5% from the reels, 40.3% from the Diamond Rush and 3.33% from the jackpot, whose share is worked out rather than sampled. A win of some size lands on 33.6% of paid spins, and 13.9% of rounds come out ahead. A Rush starts about once in 62 spins, more often by tunnel (1 in 91) than by three diamonds (1 in 197), and pays 25× on average. One Rush in 100 is a Motherlode. The best round paid 466×, so the cap was never reached. The jackpot's pot is saved as `brockJackpot`. These are estimates: run the simulation again after changing a weight, a pay or a chance.

In development, `/brock-preview` runs the same spins with pretend chips and a choice of what lands (`?want=through`, `lucky`, `suspense`, `smash`, `picks`, `big`, `motherlode` or `jackpot`, and `?dug=` for feet already dug). All the art is made in code. The mine is a three.js scene, `brockScene.ts`, painted by `textures.ts`. Brock is in `miner.ts`: his bones, hair, hat and pickaxe, and how he moves, with some of the shapes Fizzbeard uses (`src/components/fizzbeard/sculpt.ts`). His body, clothes, boots and gloves are modelled in `mould.ts` as lumps of clay that blend into each other (`clay.ts`), then skinned over his bones so he bends without a join. That's most of a second's work, so a web worker does it (`mould.worker.ts`), once for each visit. `Mine.tsx` fetches it the first time a machine is shown, and shows a still (`public/art/brock-mine.jpg`) if the device can't do WebGL. With reduced motion on, he only changes pose. The symbols are drawn in `Symbols.tsx`, and the rest is in `brock.css`.

`/brock-art` (development only) shows him beside three reels, for the lobby's picture (`public/art/brock.jpg`, 960 by 480), and `/brock-art?alone` the mine by itself, for the still (1200 by 580). `?mood=`, `?progress=`, `?open` and `?freeze=` pose him.
