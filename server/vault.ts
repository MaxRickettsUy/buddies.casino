import {
  type OwnedVaultItem,
  VAULT_BY_ID,
  VAULT_ITEMS,
  type VaultItemId,
  type VaultOwner,
  type VaultView,
  isVaultItemId,
  sellBackPrice,
} from '../shared/vault.ts';
import { isOffensiveName } from './names.ts';
import { GameError } from './table.ts';
import { type Wallet, type Wallets, feltOf, publicId } from './wallets.ts';

/**
 * The server side of the Vault (docs/vault-plan.md, phase 8a): numbered edition allocation,
 * buying from a player's spendable bankroll, and selling back to the house for 75% of the price.
 *
 * Ownership lives on the wallets themselves so saves, restores, 90-day wallet pruning, and
 * RESET_SAVE automatically keep edition numbers in sync with no separate ledger to drift.
 */

/** Every currently claimed edition of `id`, keyed by 1-based edition number. */
export function claimedEditions(wallets: Wallets, id: VaultItemId): Map<number, { wallet: Wallet; item: OwnedVaultItem }> {
  const claimed = new Map<number, { wallet: Wallet; item: OwnedVaultItem }>();
  for (const wallet of wallets.all()) {
    if (!wallet.vault?.length) continue;
    for (const item of wallet.vault) {
      if (item.id === id) claimed.set(item.edition, { wallet, item });
    }
  }
  return claimed;
}

/** The lowest unclaimed edition number for `id` (1..run), or null if every copy is owned. */
export function lowestFreeEdition(wallets: Wallets, id: VaultItemId): number | null {
  const { run } = VAULT_BY_ID[id];
  const claimed = claimedEditions(wallets, id);
  for (let n = 1; n <= run; n++) if (!claimed.has(n)) return n;
  return null;
}

/** The live Vault catalogue, edition counts, and owners, for GET /api/vault. */
export function vaultView(wallets: Wallets, token: string | null): VaultView {
  const viewer = token && wallets.has(token) ? wallets.get(token) : null;
  const items = VAULT_ITEMS.map((item) => {
    const claimed = claimedEditions(wallets, item.id);
    let nextEdition: number | null = null;
    for (let n = 1; n <= item.run; n++) {
      if (!claimed.has(n)) {
        nextEdition = n;
        break;
      }
    }
    const owners: VaultOwner[] = [...claimed.entries()]
      .sort(([a], [b]) => a - b)
      .map(([edition, { wallet, item: owned }]) => ({
        edition,
        id: publicId(wallet.token),
        name: wallet.name && !isOffensiveName(wallet.name) ? wallet.name : 'Player',
        emoji: wallet.emoji ?? null,
        boughtAt: owned.boughtAt,
        you: wallet.token === token,
      }));
    const owned = viewer?.vault?.find((v) => v.id === item.id) ?? null;
    return {
      id: item.id,
      name: item.name,
      shortName: item.shortName,
      maker: item.maker,
      subtitle: item.subtitle,
      price: item.price,
      sellPrice: sellBackPrice(item.price),
      run: item.run,
      image: item.image,
      alt: item.alt,
      left: item.run - claimed.size,
      nextEdition,
      owned: owned ? { ...owned } : null,
      owners,
    };
  });
  return {
    items,
    bankroll: viewer ? viewer.bankroll : null,
  };
}

/**
 * Buys one copy of `itemId` for `token` from their off-table bankroll (never counting chips on
 * tables or bets riding on rounds in play). Assigns the lowest unclaimed edition number.
 */
export function buyVaultItem(
  wallets: Wallets,
  token: string,
  itemId: unknown,
  staked = 0,
  now = Date.now(),
): { item: OwnedVaultItem; bankroll: number } {
  if (!isVaultItemId(itemId)) throw new GameError("That item isn't in the Vault.");
  if (!wallets.has(token)) throw new GameError('Sit down at a table first to start your bankroll before buying from the Vault.');
  const item = VAULT_BY_ID[itemId];
  const w = wallets.get(token);
  if (w.vault?.some((v) => v.id === item.id)) throw new GameError(`You already own ${item.name}.`);
  const edition = lowestFreeEdition(wallets, item.id);
  if (edition === null) throw new GameError(`${item.name} is sold out.`);
  if (w.bankroll < item.price) {
    const inPlay = (w.onTables ?? 0) + feltOf(w) + staked;
    if (inPlay > 0 && w.bankroll + inPlay >= item.price) {
      throw new GameError(`You need $${item.price.toLocaleString()} in your bankroll to buy ${item.name} (money in play doesn't count).`);
    }
    throw new GameError(`You need $${item.price.toLocaleString()} in your bankroll to buy ${item.name}.`);
  }
  const owned: OwnedVaultItem = { id: item.id, edition, boughtAt: now };
  w.bankroll -= item.price;
  w.history.push(w.bankroll);
  w.vault = [...(w.vault ?? []), owned];
  w.lastSeen = now;
  return { item: { ...owned }, bankroll: w.bankroll };
}

/**
 * Sells `token`'s copy of `itemId` back to the house for 75% of its price. The proceeds go straight
 * into the bankroll, the edition number returns to the Vault, and the 25% loss is tracked in
 * `wallet.vaultLoss` so it lowers overall profit without affecting any game's net.
 */
export function sellVaultItem(
  wallets: Wallets,
  token: string,
  itemId: unknown,
  now = Date.now(),
): { item: OwnedVaultItem; proceeds: number; loss: number; bankroll: number } {
  if (!isVaultItemId(itemId)) throw new GameError("That item isn't in the Vault.");
  if (!wallets.has(token)) throw new GameError("You don't own that item.");
  const item = VAULT_BY_ID[itemId];
  const w = wallets.get(token);
  const index = w.vault?.findIndex((v) => v.id === item.id) ?? -1;
  if (index < 0) throw new GameError(`You don't own ${item.name}.`);
  const [owned] = w.vault!.splice(index, 1);
  if (w.vault!.length === 0) delete w.vault;
  const proceeds = sellBackPrice(item.price);
  const loss = item.price - proceeds;
  w.bankroll += proceeds;
  w.history.push(w.bankroll);
  w.vaultLoss = (w.vaultLoss ?? 0) + loss;
  w.lastSeen = now;
  return { item: { ...owned }, proceeds, loss, bankroll: w.bankroll };
}
