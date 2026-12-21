# The Vault: the plan

Part 8 of the casino, after the games. The Deepwater 300, Baudemars Royal Flush, Bartier Santos, Batek Bhilippe Nautilus, BC Gold Coins, Jesus Piece Chain, Tennis Bracelet, Chuggo, [Buck](buck-art.md) and [Assman’s jersey](assman-jersey.md) have a development and staging preview at `/vault-art`. The server handles ownership, buying and selling. The shop interface is still planned.

Players win a lot of play money and have nothing to spend it on. The Vault is a shop for a few very expensive things, each made in a numbered run, so the richest players can turn winnings into something to show off. Like the other plans, each phase below ships on its own, and nothing about the games changes.

## 8.1 The decisions

| Question | Decision |
|---|---|
| What it is | **The Vault**, a shop of a few rare, very expensive items, each a numbered edition |
| Where it lives | A door in the lobby (beside Leaderboard), opening onto its own page at `/vault`, like a game's room |
| The first drop | Ten items, from $2,500 to $25,000 (8.2) |
| Brands | **None.** Each item is inspired by a real thing, with names, marks and characters of our own |
| Editions | Fewer of the pricier items: 25, 15, 10 and 3. Each copy carries its number, "No. 2 of 10" |
| The leaderboard | An item counts at its full price in what you hold, so **buying doesn't change your profit** |
| Selling back | Any time, to the house, for **half its price**. The loss counts against your profit |
| Buybacks | **None while you own an item.** Sell one back to raise money instead |
| Showing off | A showcase on your profile, which anyone can open, and your best item in your row on the leaderboard |
| How they look | **3D, built in code** with three.js, as the Shoveltoss pit is: drag to turn an item and watch the light move on it. Small spots show a still picture of the same model |
| Prices | Fixed. Nothing follows a real market |

## 8.2 The first drop

| Item | Inspired by | Price | Made | What you see |
|---|---|---|---|---|
| **Signed jersey** | A framed, signed game jersey | $2,500 | 25 | Assman’s No. 69 hockey jersey from Shoveltoss, signed in black marker across the hem and mounted behind glass in a walnut frame with a numbered brass plate |
| **Chuggo holo card** | A top-grade first edition trading card | $5,000 | 15 | [Chuggo](chuggo-art.md), Shoveltoss champion 007/020, on a full-art foil card in a clear slab with a numbered Vault Grading label reading GEM MINT 10 |
| **Buck holo card** | A top-grade first edition trading card | $5,000 | 15 | [Buck](buck-art.md), Shoveltoss champion 004/020 (2018 First edition), on a full-art foil card in a clear slab with a numbered Vault Grading label reading GEM MINT 10 |
| **BC Gold Coins** | A numbered set of bullion coins | $10,000 | 10 sets | Five 200 g coins in 999.9 fine gold. Each has raised BC initials, a reeded edge and the same set number on the reverse. Each set is one collectible. |
| **Jesus Piece Chain** | A gold Cuban-link chain | $10,000 | 10 | A sculpted 18k yellow gold pendant with a crown of thorns, diamond halo and numbered reverse |
| **5 Carat Tennis Bracelet** | A diamond line bracelet | $10,000 | 10 | Fifty 0.10 ct round brilliants in four-prong 18k white gold settings with a numbered box clasp |
| **BOLEX Deepwater 300** | A classic stainless steel dive watch | $25,000 | 3 | 41 mm brushed and polished 904L steel, black ceramic turning bezel, luminous markers, magnified date at 3, live hands, link bracelet and a numbered caseback |
| **Baudemars Royal Flush** | An octagonal luxury steel sports watch | $25,000 | 3 | 41 mm steel case, fixed octagonal bezel with eight screws, blue textured dial, integrated bracelet and exhibition gold rotor |
| **Bartier Santos** | A classic square steel dress watch | $25,000 | 3 | 35.1 mm curved stainless steel case with exposed bezel screws, silver opaline Roman dial, blued sword hands and a numbered caseback |
| **Batek Bhilippe Nautilus** | A porthole luxury steel sports watch | $25,000 | 3 | 40 mm steel case with side hinges, ribbed blue dial, luminous hands, date at 3 and exhibition gold half-moon rotor |

The prices sit where a good player can reach the jersey after a strong run or a week of daily objectives, and the top of the leaderboard reaches the watches. Every name, team, creature and mark is invented.

## 8.3 Buying and selling

- **Who can buy:** anyone with a wallet, which means anyone who has sat down at a table once. NPCs never buy.
- **Paying:** from your bankroll, not counting money in play: bets on a layout, chips on a Hold'em table, or a craps bet on the felt. Buying asks you to confirm, with the price and the number you'll get.
- **Numbers:** you get the lowest number not owned by anyone. An item sold back returns its number to the Vault, and the next buyer gets it.
- **Sold out:** once every copy is owned, the item shows as sold out, with who owns each number.
- **Selling back:** from your profile, for half the price, straight into your bankroll, after a confirm.
- **How many:** one of each item per player, so the runs reach more people.
- **Forgotten wallets:** a wallet unused for 90 days is forgotten, as today, and its items go back to the Vault.
- **Resetting everyone** (`RESET_SAVE`) empties every showcase and restocks the Vault.

## 8.4 Profit, the leaderboard and buybacks

- **What you hold** becomes your bankroll, your chips on tables, and your items at their full price. Profit is still what you hold less everything put in, so buying an item leaves profit where it was.
- **Selling back** loses half the price. That loss lowers your overall profit, and is kept as a figure of its own, so it isn't counted against any one game's record (blackjack's figure is whatever the other games don't account for, so without this it would take the loss).
- **Buybacks** look at what you hold, so owning any item means no buyback until you sell it.
- **The leaderboard** ranks as today. Each row shows the priciest item that player owns, as a small picture with its number.
- **Profiles,** your own and anyone's, get a showcase: each item they own, with its number and when they bought it. A player's bankroll stays private, though their items hint at it.

## 8.5 The Vault page and its door

- **The door:** the Vault door beside the leaderboard at the top of the lobby opens onto `/vault` (replacing its "Coming soon" badge).
- **The page:** each item on its own turning stand, lit like a jewellery case, with its name, price and how many are left ("4 of 10 left"). Tap one to see it large, drag to turn it, and buy it there.
- **3D:** each item is modelled from shapes in three.js, with an environment light so the metals and glass look right. three.js is fetched only on the Vault page, or when you open an item from a showcase, as it's fetched only at a Shoveltoss table now. A device without WebGL, or with reduced motion, gets the still pictures instead.
- **Stills:** a picture of each model, rendered at a development page (`/vault-art`), as the Shoveltoss door's is, and used on the leaderboard and the showcase.
  For the jersey, open `/vault-art?item=jersey` at edition 01. Use **Save PNG** in **Front** and **Back** to export `assman-jersey.png` and `assman-jersey-back.png` into `public/art/vault/`.
  For the cards, open `/vault-art?item=card` for Chuggo or `/vault-art?item=buck` for Buck. At edition 01 select **Front**, then **Save PNG**. Save the file as `public/art/vault/chuggo.png` or `public/art/vault/buck.png`.
  For the chain, open `/vault-art?item=jesus-piece`. **Chain** shows the full necklace, **Detail** shows the relief and **Reverse** shows the edition. Use **Save PNG** to export the front as `public/art/vault/jesus-piece.png`.
  For the bracelet, open `/vault-art?item=tennis-bracelet`. **Diamonds** shows the settings and **Clasp** shows the edition. At edition 01, use **Save PNG** to export `public/art/vault/tennis-bracelet.png`.
  For the coins, open `/vault-art?item=coins`, select **Save PNG** and save the set as `public/art/vault/bc-gold-coins.png`.
  For the Deepwater and Royal Flush, choose **Save PNG** and save the file under `public/art/vault/` as `deepwater-300.png` or `royal-flush.png`. The export uses a fixed pose, time and date so the hands always frame the name.

## 8.6 Phases

| Phase | What | Done when |
|---|---|---|
| **8a. The engine** | `shared/vault.ts` (the items, prices and runs), items in wallets, buying and selling on the server, numbers, the profit and buyback rules | Tests: buying leaves profit unchanged, selling loses half, numbers are lowest-free and come back, no buyback with an item, no buying with money in play |
| **8b. The Vault** | The page, the door, the 3D models and the stills, buying | You can buy each item on a phone and a computer |
| **8c. Showing off** | The profile showcase, selling back, the leaderboard's item | Everyone's items show on their profile and the leaderboard |
| **8d. Polish and release** | Sounds for buying and the Vault door, `docs/vault.md`, the README | Released |

## 8.7 Later, not in the first drop

- More items, added in drops, so there's something new to save for.
- Announcing a purchase to the table you're at.
- An item beside your name at the tables.
- Selling or trading items between players.
