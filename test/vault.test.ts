import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { Room } from '../server/room.ts';
import { buyVaultItem, lowestFreeEdition, sellVaultItem, vaultView } from '../server/vault.ts';
import { Wallets, blackjackNet, holdings, profitOf } from '../server/wallets.ts';
import { VAULT_BY_ID, VAULT_ITEMS, sellBackPrice } from '../shared/vault.ts';

/** Phase 8a: The Vault engine (docs/vault-plan.md). */

function makeWallets() {
  return new Wallets(() => false, 500);
}

function richPlayer(ws: Wallets, token: string, name: string, bankroll: number) {
  const w = ws.get(token);
  w.name = name;
  w.bankroll = bankroll;
  w.stats.hands = 20;
  return w;
}

describe('the Vault catalogue', () => {
  test('has all items at their prices and runs, none over $100,000', () => {
    assert.deepEqual(
      VAULT_ITEMS.map((i) => [i.id, i.price, i.run]),
      [
        ['chuggo', 5000, 5],
        ['buck', 5000, 5],
        ['alexsama', 5000, 5],
        ['wagie', 5000, 5],
        ['coins', 10000, 10],
        ['trough-chain', 15000, 3],
        ['shovel-chain', 20000, 3],
        ['jersey', 25000, 1],
        ['fizzball-chain', 30000, 3],
        ['santos', 35000, 3],
        ['deepwater', 50000, 3],
        ['royal-flush', 75000, 3],
        ['nautilus', 100000, 3],
      ],
    );
    assert.ok(VAULT_ITEMS.every((i, n) => i.price <= 100_000 && (n === 0 || i.price >= VAULT_ITEMS[n - 1].price)), 'cheapest first');
    assert.equal(sellBackPrice(VAULT_BY_ID.chuggo.price), 3750);
    assert.equal(sellBackPrice(VAULT_BY_ID.deepwater.price), 37500);
  });
});

describe('buying and selling', () => {
  test('buying leaves profit and blackjackNet unchanged, while taking the price from spendable chips', () => {
    const ws = makeWallets();
    const ana = richPlayer(ws, 't-ana', 'Ana', 6000);
    const beforeProfit = profitOf(ana);
    const beforeBj = blackjackNet(ana);

    const res = buyVaultItem(ws, 't-ana', 'chuggo', 0, 1_700_000_000_000);
    assert.deepEqual(res.item, { id: 'chuggo', edition: 1, boughtAt: 1_700_000_000_000 });
    assert.equal(res.bankroll, 1000);
    assert.equal(ana.bankroll, 1000);
    assert.equal(holdings(ana), 6000, 'holdings count the item at full price');
    assert.equal(profitOf(ana), beforeProfit, 'buying does not change overall profit');
    assert.equal(blackjackNet(ana), beforeBj, 'buying does not change blackjack net');

    const profile = ws.profile('t-ana')!;
    assert.equal(profile.bankroll, 1000);
    assert.equal(profile.total, 1000, 'profile total reflects spendable and on-table chips, not items');
    assert.equal(profile.profit, beforeProfit);
    assert.deepEqual(profile.vault, [{ id: 'chuggo', edition: 1, boughtAt: 1_700_000_000_000 }]);
    assert.deepEqual(ws.player(profile.id)!.vault, profile.vault, 'public profile includes the showcase');
  });

  test('selling back pays 75%, lowers overall profit, and does not touch blackjackNet or other games', () => {
    const ws = makeWallets();
    const ana = richPlayer(ws, 't-ana', 'Ana', 12000);
    ana.games = { holdem: { hands: 10, won: 5, showdowns: 3, biggestPot: 500, net: 2000 } };
    const beforeProfit = profitOf(ana); // 11500
    const beforeBj = blackjackNet(ana); // 9500

    buyVaultItem(ws, 't-ana', 'coins', 0, 1000);
    assert.equal(ana.bankroll, 2000);
    assert.equal(profitOf(ana), beforeProfit);
    assert.equal(blackjackNet(ana), beforeBj);

    const sold = sellVaultItem(ws, 't-ana', 'coins', 2000);
    assert.equal(sold.proceeds, 7500);
    assert.equal(sold.loss, 2500);
    assert.equal(sold.bankroll, 9500);
    assert.equal(ana.bankroll, 9500);
    assert.equal(ana.vault, undefined);
    assert.equal(ana.vaultLoss, 2500);
    assert.equal(profitOf(ana), beforeProfit - 2500, 'overall profit drops by a quarter of the price');
    assert.equal(blackjackNet(ana), beforeBj, 'blackjack net does not absorb the Vault sell-back loss');
    assert.equal(ana.games.holdem.net, 2000, "Hold'em net is untouched");
  });

  test('you cannot buy without a wallet, buy a duplicate, or sell an item you do not own', () => {
    const ws = makeWallets();
    assert.throws(() => buyVaultItem(ws, 't-ghost', 'jersey'), /start your bankroll/);
    assert.throws(() => buyVaultItem(ws, 't-ghost', 'not-real'), /isn't in the Vault/);

    richPlayer(ws, 't-ana', 'Ana', 20000);
    buyVaultItem(ws, 't-ana', 'chuggo');
    assert.throws(() => buyVaultItem(ws, 't-ana', 'chuggo'), /already own/);
    assert.throws(() => sellVaultItem(ws, 't-ana', 'buck'), /don't own/);
  });

  test('you cannot buy with money in play (chips on tables or staked bets)', () => {
    const ws = makeWallets();
    // $4,000 in bankroll + $1,000 sitting on a Hold'em/craps table: not enough off-table bankroll for a $5,000 card.
    const ana = richPlayer(ws, 't-ana', 'Ana', 4000);
    ana.onTables = 1000;
    assert.throws(() => buyVaultItem(ws, 't-ana', 'chuggo'), /money in play doesn't count/);
    assert.equal(ana.bankroll, 4000);
    assert.equal(ana.vault, undefined);

    // $2,500 in bankroll + $2,500 riding on a blackjack/roulette round: still cannot buy.
    const bo = richPlayer(ws, 't-bo', 'Bo', 2500);
    assert.throws(() => buyVaultItem(ws, 't-bo', 'chuggo', 2500), /money in play doesn't count/);
    assert.equal(bo.bankroll, 2500);
    assert.equal(bo.vault, undefined);
  });
});

describe('numbered editions and scarcity', () => {
  test('assigns the lowest free number, enforces sold out, and recycles numbers on sell-back', () => {
    const ws = makeWallets();
    richPlayer(ws, 't-1', 'One', 40000);
    richPlayer(ws, 't-2', 'Two', 60000);
    richPlayer(ws, 't-3', 'Three', 40000);
    richPlayer(ws, 't-4', 'Four', 40000);

    assert.equal(buyVaultItem(ws, 't-1', 'santos', 0, 100).item.edition, 1);
    assert.equal(buyVaultItem(ws, 't-2', 'santos', 0, 200).item.edition, 2);
    assert.equal(buyVaultItem(ws, 't-3', 'santos', 0, 300).item.edition, 3);
    assert.equal(lowestFreeEdition(ws, 'santos'), null);
    assert.throws(() => buyVaultItem(ws, 't-4', 'santos', 0, 400), /sold out/);

    let listing = vaultView(ws, 't-2').items.find((i) => i.id === 'santos')!;
    assert.equal(listing.left, 0);
    assert.equal(listing.nextEdition, null);
    assert.equal(listing.owned?.edition, 2);
    assert.deepEqual(
      listing.owners.map((o) => [o.edition, o.name, o.you]),
      [
        [1, 'One', false],
        [2, 'Two', true],
        [3, 'Three', false],
      ],
    );

    // Two sells No. 2 back; Four gets No. 2 (lowest free).
    sellVaultItem(ws, 't-2', 'santos', 500);
    assert.equal(lowestFreeEdition(ws, 'santos'), 2);
    assert.equal(buyVaultItem(ws, 't-4', 'santos', 0, 600).item.edition, 2);

    // One sells No. 1 and Two buys again -> Two gets No. 1.
    sellVaultItem(ws, 't-1', 'santos', 700);
    assert.equal(buyVaultItem(ws, 't-2', 'santos', 0, 800).item.edition, 1);
    listing = vaultView(ws, 't-2').items.find((i) => i.id === 'santos')!;
    assert.deepEqual(
      listing.owners.map((o) => [o.edition, o.name]),
      [
        [1, 'Two'],
        [2, 'Four'],
        [3, 'Three'],
      ],
    );
  });

  test('the jersey is one of one: a single owner at a time', () => {
    const ws = makeWallets();
    richPlayer(ws, 't-1', 'One', 25000);
    richPlayer(ws, 't-2', 'Two', 25000);
    assert.equal(buyVaultItem(ws, 't-1', 'jersey').item.edition, 1);
    assert.throws(() => buyVaultItem(ws, 't-2', 'jersey'), /sold out/);
    sellVaultItem(ws, 't-1', 'jersey');
    assert.equal(buyVaultItem(ws, 't-2', 'jersey').item.edition, 1);
  });

  test('pruning an abandoned wallet returns its edition numbers to the Vault', () => {
    const ws = makeWallets();
    const old = richPlayer(ws, 't-old', 'Old', 100000);
    buyVaultItem(ws, 't-old', 'nautilus', 0, 100);
    old.lastSeen = Date.now() - 91 * 24 * 60 * 60 * 1000;
    assert.equal(lowestFreeEdition(ws, 'nautilus'), 2);

    ws.prune();
    assert.equal(ws.has('t-old'), false);
    assert.equal(lowestFreeEdition(ws, 'nautilus'), 1);
  });

  test('restoring wallets drops invalid or duplicate editions', () => {
    const ws = makeWallets();
    richPlayer(ws, 't-a', 'Ana', 50000);
    buyVaultItem(ws, 't-a', 'deepwater', 0, 100);
    const snapshot = ws.snapshot(() => 0);

    const restored = makeWallets();
    for (const w of snapshot) restored.put(structuredClone(w));
    // A second wallet claiming the same edition #1 and an out-of-range edition #99 is sanitized.
    const dup = richPlayer(makeWallets(), 't-b', 'Bo', 5000);
    dup.vault = [
      { id: 'deepwater', edition: 1, boughtAt: 200 },
      { id: 'deepwater', edition: 99, boughtAt: 200 },
      { id: 'chuggo', edition: 4, boughtAt: 200 },
    ];
    restored.put(dup);
    assert.deepEqual(restored.get('t-b').vault, [{ id: 'chuggo', edition: 4, boughtAt: 200 }]);
  });
});

describe('buybacks and leaderboard', () => {
  test('owning any Vault item blocks buybacks even with $0 bankroll, until sold back', () => {
    const ws = makeWallets();
    const ana = richPlayer(ws, 't-ana', 'Ana', 5000);
    buyVaultItem(ws, 't-ana', 'chuggo');
    assert.equal(ana.bankroll, 0);

    const room = new Room('TEST', () => {}, ws);
    room.join('t-ana', 'Ana');

    assert.throws(() => room.buybackFloor('t-ana'), /Sell a Vault item/);

    // Selling back gives $3,750, which is above $10 so still no buyback; spending down below $10 allows it.
    sellVaultItem(ws, 't-ana', 'chuggo');
    assert.equal(ana.bankroll, 3750);
    assert.throws(() => room.buybackFloor('t-ana'), /drops below \$10/);
    ana.bankroll = 5;
    assert.equal(room.buybackFloor('t-ana'), 10);
  });

  test('leaderboard shows a player’s priciest Vault item', () => {
    const ws = makeWallets();
    richPlayer(ws, 't-ana', 'Ana', 100000);
    buyVaultItem(ws, 't-ana', 'chuggo', 0, 100);
    buyVaultItem(ws, 't-ana', 'royal-flush', 0, 200);
    buyVaultItem(ws, 't-ana', 'coins', 0, 300);

    const board = ws.leaderboard('t-ana', 10, 'all');
    assert.deepEqual(board.you?.vaultItem, { id: 'royal-flush', edition: 1 });
  });
});
