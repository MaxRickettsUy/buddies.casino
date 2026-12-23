# The Vault

The Vault (`/vault`, behind the round steel door beside the leaderboard in the lobby) is the casino's shop of rare, numbered 3D collectibles. Players with winnings to spare can buy fixed-price items in limited runs and show them off on their profile and the leaderboard. Nothing in the Vault changes any game's rules or odds.

## Opening it in production

The Vault is shut in production, and on staging, until the server is started with `VAULT_ENABLED=true`. In Railway, add that variable to the environment's service and deploy the change: it needs no release or rebuild. Remove it, or set it to `false`, to shut the Vault again. In development it's open; `VAULT_ENABLED=false pnpm dev` shows it shut.

While it's shut, its door in the lobby says "Coming soon" and can't be opened, `/vault` shows the lobby, and the server refuses to list items or take purchases. Anyone who already owns an item keeps it on their profile and can still sell it back, since owning one blocks buybacks. Pages already open pick up the change when they're next reloaded.

Once it's open, a pop-up says so the first time each device comes in, on the lobby or at a table: the steel door swings open on a watch, a holo card and gold coins, with a button to step inside. It's shown once, before the other pop-ups, and never while the Vault is shut. Anyone who signs up with it already open doesn't get it, nor does anyone who has been to `/vault` on that device. `?vault-opening` in the address shows it again. The release with the pop-up has to be live before the switch is turned on, or people who find their own way in first won't see it.

The switch is in `server/flags.ts`, which marks the page for `src/flags.ts` to read.

## The catalogue

Every name, team, character and mark is invented. All thirteen pieces sit in fixed numbered runs (`shared/vault.ts`):

| Item | Maker | Price | Run | What you see |
|---|---|---|---|---|
| **Chuggo Holo Card** | Shoveltoss | $5,000 | 5 | Chuggo, champion #007/020 (2021 First edition), on a foil card in a graded slab ([chuggo-art.md](chuggo-art.md)) |
| **Buck Holo Card** | Shoveltoss | $5,000 | 5 | Buck, champion #004/020 (2018 First edition), on a foil card in a graded slab ([buck-art.md](buck-art.md)) |
| **Alexsama Holo Card** | Shoveltoss | $5,000 | 5 | Alexsama, champion #001/020 (2017 First edition), on a foil card in a graded slab ([alexsama-art.md](alexsama-art.md)) |
| **Wagie Holo Card** | Shoveltoss | $5,000 | 5 | Wagie, champion #018/020 (2016 First edition), on a foil card in a graded slab ([wagie-art.md](wagie-art.md)) |
| **BC Gold Coins** | The Vault | $10,000 | 10 | Five 200 g coins in 999.9 fine gold with raised BC initials, reeded edges and the set number on the reverse |
| **White Gold Trough Chain** | Le Shoppe De Sloppe | $15,000 | 3 | An 18k white-gold curb chain with a pig trough hung from it on two short chains: grain-engraved planks, a snout badge, and corn, a carrot and an apple in slops running over the rim, all in the same metal. The edition is engraved on the box clasp |
| **Diamond Shovel Chain** | Shoveltoss | $20,000 | 3 | An 18k yellow-gold curb chain with a diamond-set shovel pendant, blue and violet reflections, and the edition engraved on the box clasp |
| **Assman’s Hockey Jersey** | Shoveltoss | $25,000 | 1 | The only one: Assman’s No. 69 hockey jersey, signed in black ink and framed behind glass in walnut with a brass plate engraved “1 of 1” ([assman-jersey.md](assman-jersey.md)) |
| **Sapphire Fizzball Chain** | Fizzbeard’s Folly | $30,000 | 3 | An 18k white-gold curb chain with Fizzbeard’s round bottle as its pendant, bent straw and all: pavé blue sapphires for the brew, under a head of white-gold fizz. The edition is engraved on the box clasp |
| **Bartier Santos** | Bartier | $35,000 | 3 | 35.1 mm curved stainless steel square watch with silver opaline Roman dial and blued sword hands |
| **BOLEX Deepwater 300** | Bolex | $50,000 | 3 | 41 mm steel dive watch with a black ceramic turning bezel, luminous dial and engraved caseback |
| **Baudemars Royal Flush** | Baudemars | $75,000 | 3 | 41 mm steel sports watch with an octagonal eight-screw bezel, blue textured dial and spinning gold rotor |
| **Batek Bhilippe Nautilus** | Batek Bhilippe | $100,000 | 3 | 40 mm steel porthole watch with a ribbed blue dial, date at three and spinning gold half-moon rotor |

## Buying and numbered editions

- **Who can buy:** anyone with a wallet (having sat down at a table once). NPCs never buy.
- **Spendable bankroll only:** purchases come out of your off-table bankroll (`wallet.bankroll`). Chips sitting on a Hold'em or craps table and bets riding on an active round do not count.
- **One of each per player:** a player can own at most one copy of each item, so limited runs reach more people.
- **Lowest free number:** each purchase receives the lowest unclaimed edition number (`No. 01`, `No. 02`, …). Selling an item back, or forgetting an abandoned wallet after 90 days idle, returns that edition number to the Vault for the next buyer.
- **Sold out:** once every copy in a run is claimed, the item shows as sold out alongside the list of who owns each edition.
- **Resetting saves (`RESET_SAVE`):** starts wallets fresh and restocks every run automatically, because ownership lives on the wallets themselves.

## Selling back, profit and buybacks

- **Buying doesn't change profit:** an owned item counts at its full purchase price in `holdings(wallet)`, so buying from the Vault leaves your all-time profit and leaderboard position untouched. Your displayed bankroll (`profile.total`) still shows only your spendable and on-table chips.
- **Selling back for 75%:** open any item from your profile showcase (`/profile` or the table menu's Profile tab) to sell it back to the house for 75% of its price after confirming. The proceeds go straight into your bankroll and the edition returns to the Vault.
- **Sell-back loss is tracked separately:** the 25% loss lowers your all-time profit and is recorded in `wallet.vaultLoss` so `blackjackNet` (which equals overall profit less the other games' nets) never absorbs Vault losses.
- **No buybacks while holding an item:** owning any Vault collectible blocks buybacks at every table, even at a $0 bankroll; sell an item back from your profile to raise chips instead.

## Showcases, leaderboard and 3D viewing

- **Profile showcase:** your own profile (`/profile` and the menu's Profile tab) and anyone's public profile (`/p/<id>`) display owned Vault items sorted priciest-first with edition number and purchase date. Tapping any piece opens it in the 3D inspector (portaled over the viewport) engraved with that owner's exact edition number.
- **Leaderboard badge:** each row on `/leaderboard` shows the player's priciest Vault item as a miniature thumbnail and `#NN` edition badge.
- **Lazy-loaded 3D & stills:** each item is built procedurally in three.js with drag/keyboard rotation, angle presets, and watch controls (turning bezel, spinning rotor, night lume). Both `/vault` and the showcase modal are code-split so three.js is only downloaded when opened; devices without WebGL or with `prefers-reduced-motion` fall back to the pre-rendered stills in `public/art/vault/`. In development and on staging, `/vault-art` exposes the studio camera and PNG exporter.
- **Sounds:** stepping into the Vault plays a soft rising chime (`playVaultDoor`), buying an item a recorded cash register (`playVaultBuy`, with a synthesized stand-in), and selling one back a run of chips (`playVaultSell`). All are in `src/sound.ts` and respect the mute toggle.

## API

All endpoints identify the player via the `x-player-token` header:

- `GET /api/vault` — returns `{ items, bankroll }` with live remaining counts, `nextEdition`, the viewer's owned copy (if any), and the claimed-edition owners list.
- `POST /api/vault/buy` with `{ id }` — buys the lowest unclaimed edition from the player's off-table bankroll and returns `{ item, bankroll, vault, profile }`.
- `POST /api/vault/sell` with `{ id }` — sells the player's copy back for 75% and returns `{ item, proceeds, loss, bankroll, vault, profile }`.

## The code

- `shared/vault.ts`: the catalogue, prices, runs, `SELL_BACK_PERCENT`, `sellBackPrice`, `vaultValue`, `bestVaultItem` and wire types
- `server/vault.ts`: `vaultView`, `lowestFreeEdition`, `buyVaultItem` and `sellVaultItem`
- `server/wallets.ts`, `server/table.ts`, `server/index.ts`: wallet ownership, `holdings`, `vaultLoss`, buyback block and `/api/vault*` endpoints
- `src/components/vault/VaultPage.tsx`, `VaultViewer.tsx`, `VaultShowcase.tsx`, `VaultShowcaseModal.tsx`, `vault.css`: the `/vault` shop, reusable 3D viewer, profile showcase and sell-back modal
- `src/components/vault/VaultOpening.tsx`: the pop-up saying it's open, with small pictures of three items in `opening/`; `VaultDoor.tsx` draws the door, for it and the lobby
- `src/components/vault/watchScene.ts`, `deepwater.ts`, `royalFlush.ts`, `santos.ts`, `nautilus.ts`, `coinScene.ts`, `goldCoins.ts`, `cardScene.ts`, `championCards.ts`, `jerseyScene.ts`, `necklaces.ts`, `necklace.ts` (the chain, clasp and stone setting every necklace shares), `shovelChainScene.ts`, `troughChainScene.ts`, `fizzballChainScene.ts`, `VaultArt.tsx`: procedural 3D scenes and `/vault-art` still exporter
- `src/sound.ts`: `playVaultDoor`, `playVaultBuy` and `playVaultSell`
- Tests: `test/vault.test.ts`
- Design history: [vault-plan.md](vault-plan.md)
