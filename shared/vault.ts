/**
 * The Vault catalogue and shared types (docs/vault-plan.md).
 *
 * Numbered collectibles priced from $5,000 to $100,000. Prices are fixed, one of
 * each item per player, and any owned item can be sold back to the house for 75% of its price.
 */

export type VaultItemId =
  | 'jersey'
  | 'chuggo'
  | 'buck'
  | 'alexsama'
  | 'wagie'
  | 'coins'
  | 'trough-chain'
  | 'shovel-chain'
  | 'fizzball-chain'
  | 'deepwater'
  | 'royal-flush'
  | 'santos'
  | 'nautilus';

export interface VaultItem {
  id: VaultItemId;
  /** Full name shown in the Vault, showcase and confirmations. */
  name: string;
  /** Short label used in compact navigation and badges. */
  shortName: string;
  /** Maker or series label shown above the name. */
  maker: string;
  /** Short spec line describing the item. */
  subtitle: string;
  /** Fixed purchase price in chips. */
  price: number;
  /** Number of editions in circulation (1..run). */
  run: number;
  /** Still image served from public/art/vault/. */
  image: string;
  /** Accessible description for the still image. */
  alt: string;
  /** Query parameter used by /vault-art?item=... */
  artKey: string;
}

/** Cheapest first: the order the shop shows them in. */
export const VAULT_ITEMS: readonly VaultItem[] = [
  {
    id: 'chuggo',
    name: 'Chuggo Holo Card',
    shortName: 'Chuggo',
    maker: 'Shoveltoss',
    subtitle: '2021 First edition · #007 / 020 · Gem Mint 10',
    price: 5_000,
    run: 5,
    image: '/art/vault/chuggo.png',
    alt: 'Chuggo sits beside his unicycle, resting an arm on a planted shovel as rain falls over a distant circus',
    artKey: 'card',
  },
  {
    id: 'buck',
    name: 'Buck Holo Card',
    shortName: 'Buck',
    maker: 'Shoveltoss',
    subtitle: '2018 First edition · #004 / 020 · Gem Mint 10',
    price: 5_000,
    run: 5,
    image: '/art/vault/buck.png',
    alt: 'Buck carries a shovel across his shoulder in a golden field, the horizon reflected in his sunglasses',
    artKey: 'buck',
  },
  {
    id: 'alexsama',
    name: 'Alexsama Holo Card',
    shortName: 'Alexsama',
    maker: 'Shoveltoss',
    subtitle: '2017 First edition · #001 / 020 · Gem Mint 10',
    price: 5_000,
    run: 5,
    image: '/art/vault/alexsama.png',
    alt: 'Alexsama sits cross-legged with his head bowed and a shovel across his lap. Behind him, his coach looks into the distance with a vape between his lips.',
    artKey: 'alexsama',
  },
  {
    id: 'wagie',
    name: 'Wagie Holo Card',
    shortName: 'Wagie',
    maker: 'Shoveltoss',
    subtitle: '2016 First edition · #018 / 020 · Gem Mint 10',
    price: 5_000,
    run: 5,
    image: '/art/vault/wagie.png',
    alt: 'Wagie leans against a wall with his briefcase and shovel, looking down at the pavement as the city lights come on.',
    artKey: 'wagie',
  },
  {
    id: 'coins',
    name: 'BC Gold Coins',
    shortName: 'BC Gold Coins',
    maker: 'The Vault',
    subtitle: '5 × 200 g · 999.9 fine gold · Reeded edge',
    price: 10_000,
    run: 10,
    image: '/art/vault/bc-gold-coins.png',
    alt: 'Five gold coins with raised BC initials',
    artKey: 'coins',
  },
  {
    id: 'trough-chain',
    name: 'White Gold Trough Chain',
    shortName: 'Trough Chain',
    maker: 'Le Shoppe De Sloppe',
    subtitle: '18k white gold · Curb chain · Grain-engraved trough',
    price: 15_000,
    run: 3,
    image: '/art/vault/trough-chain.png',
    alt: 'A white gold curb chain with a pig trough pendant, its slops running over the rim beside a snout badge',
    artKey: 'trough-chain',
  },
  {
    id: 'shovel-chain',
    name: 'Diamond Shovel Chain',
    shortName: 'Shovel Chain',
    maker: 'Shoveltoss',
    subtitle: '18k yellow gold · Curb chain · Pavé diamond pendant',
    price: 20_000,
    run: 3,
    image: '/art/vault/shovel-chain.png',
    alt: 'A gold curb chain with a diamond-set shovel pendant and a numbered box clasp',
    artKey: 'shovel-chain',
  },
  {
    id: 'jersey',
    name: 'Assman’s Hockey Jersey',
    shortName: 'Assman',
    maker: 'Shoveltoss',
    subtitle: 'No. 69 · Signed in black ink · Walnut frame',
    price: 25_000,
    run: 1,
    image: '/art/vault/assman-jersey.png',
    alt: 'Assman’s signed royal blue No. 69 hockey jersey in a walnut frame',
    artKey: 'jersey',
  },
  {
    id: 'fizzball-chain',
    name: 'Sapphire Fizzball Chain',
    shortName: 'Fizzball Chain',
    maker: 'Fizzbeard’s Folly',
    subtitle: '18k white gold · Curb chain · Pavé sapphire brew',
    price: 30_000,
    run: 3,
    image: '/art/vault/fizzball-chain.png',
    alt: 'A white gold curb chain with a round bottle pendant, filled with blue sapphires under a head of fizz, and a bent straw',
    artKey: 'fizzball-chain',
  },
  {
    id: 'santos',
    name: 'Bartier Santos',
    shortName: 'Santos',
    maker: 'Bartier',
    subtitle: '35.1 mm · Stainless steel · Silver opaline',
    price: 35_000,
    run: 3,
    image: '/art/vault/bartier-santos.png',
    alt: 'Bartier Santos with a silver square dial, black Roman numerals and blued hands',
    artKey: 'santos',
  },
  {
    id: 'deepwater',
    name: 'BOLEX Deepwater 300',
    shortName: 'Deepwater 300',
    maker: 'Bolex',
    subtitle: '41 mm · 904L stainless steel · Black ceramic',
    price: 50_000,
    run: 3,
    image: '/art/vault/deepwater-300.png',
    alt: 'BOLEX Deepwater 300 in stainless steel with a black dial',
    artKey: 'watch',
  },
  {
    id: 'royal-flush',
    name: 'Baudemars Royal Flush',
    shortName: 'Royal Flush',
    maker: 'Baudemars',
    subtitle: '41 mm · Stainless steel · Midnight blue',
    price: 75_000,
    run: 3,
    image: '/art/vault/royal-flush.png',
    alt: 'Baudemars Royal Flush in steel with an octagonal bezel and blue dial',
    artKey: 'royal-flush',
  },
  {
    id: 'nautilus',
    name: 'Batek Bhilippe Nautilus',
    shortName: 'Nautilus',
    maker: 'Batek Bhilippe',
    subtitle: '40 mm · Stainless steel · Ribbed blue dial',
    price: 100_000,
    run: 3,
    image: '/art/vault/batek-nautilus.png',
    alt: 'Batek Bhilippe Nautilus with a ribbed blue dial, steel bracelet and porthole bezel',
    artKey: 'nautilus',
  },
];

export const VAULT_BY_ID: Record<VaultItemId, VaultItem> = Object.fromEntries(
  VAULT_ITEMS.map((item) => [item.id, item]),
) as Record<VaultItemId, VaultItem>;

export const VAULT_IDS: readonly VaultItemId[] = VAULT_ITEMS.map((item) => item.id);

export const isVaultItemId = (id: unknown): id is VaultItemId =>
  typeof id === 'string' && Object.hasOwn(VAULT_BY_ID, id);

/** The share of an item's price, in percent, the house pays to buy it back. */
export const SELL_BACK_PERCENT = 75;
export const sellBackPrice = (price: number) => Math.floor((price * SELL_BACK_PERCENT) / 100);

/** One numbered Vault item held in a player's wallet and shown on their profile showcase. */
export interface OwnedVaultItem {
  id: VaultItemId;
  /** 1-based edition number (1..item.run). */
  edition: number;
  /** Epoch ms when the player bought it. */
  boughtAt: number;
}

/** Compact item reference shown beside a player's row on the leaderboard. */
export interface LeaderVaultItem {
  id: VaultItemId;
  edition: number;
}

/** One claimed edition of an item, shown in the Vault when inspecting owners or sold-out runs. */
export interface VaultOwner {
  edition: number;
  /** Owner's public player ID. */
  id: string;
  name: string;
  emoji: string | null;
  boughtAt: number;
  you: boolean;
}

/** One item's live state in GET /api/vault. */
export interface VaultListing {
  id: VaultItemId;
  name: string;
  shortName: string;
  maker: string;
  subtitle: string;
  price: number;
  sellPrice: number;
  run: number;
  image: string;
  alt: string;
  /** Unclaimed copies still available to buy. */
  left: number;
  /** Lowest unclaimed edition number, or null when sold out. */
  nextEdition: number | null;
  /** The viewer's own copy of this item, if they own it. */
  owned: OwnedVaultItem | null;
  /** Every claimed edition, sorted by edition number. */
  owners: VaultOwner[];
}

/** The full Vault shop payload returned by GET /api/vault. */
export interface VaultView {
  items: VaultListing[];
  /** Spendable bankroll off the tables, or null if the viewer has never sat down. */
  bankroll: number | null;
}

/** Total full-price value of a player's Vault items (counted in holdings so buying doesn't change profit). */
export function vaultValue(items: readonly OwnedVaultItem[] | undefined): number {
  if (!items?.length) return 0;
  let total = 0;
  for (const owned of items) {
    const item = VAULT_BY_ID[owned.id];
    if (item) total += item.price;
  }
  return total;
}

/**
 * The priciest item a player owns, for their row on the leaderboard. Ties break by lower edition
 * number, then earlier purchase.
 */
export function bestVaultItem(items: readonly OwnedVaultItem[] | undefined): LeaderVaultItem | null {
  if (!items?.length) return null;
  let best: OwnedVaultItem | null = null;
  let bestPrice = -1;
  for (const owned of items) {
    const item = VAULT_BY_ID[owned.id];
    if (!item) continue;
    if (
      !best ||
      item.price > bestPrice ||
      (item.price === bestPrice && (owned.edition < best.edition || (owned.edition === best.edition && owned.boughtAt < best.boughtAt)))
    ) {
      best = owned;
      bestPrice = item.price;
    }
  }
  return best ? { id: best.id, edition: best.edition } : null;
}
