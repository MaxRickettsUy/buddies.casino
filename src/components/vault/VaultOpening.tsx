import { useEffect, useState } from 'preact/hooks';
import { SELL_BACK_PERCENT, VAULT_ITEMS } from '../../../shared/vault.ts';
import { release, whenFree } from '../../dialogs.ts';
import { money } from '../../format.ts';
import { markVaultShown, vaultShown } from '../../net.ts';
import coins from './opening/bc-gold-coins.webp';
import card from './opening/chuggo.webp';
import watch from './opening/royal-flush.webp';
import { VaultDoor } from './VaultDoor.tsx';
import './vaultOpening.css';

/**
 * The welcome to the Vault: a pop-up over the shop the first time each device opens it, from the
 * lobby's door or a link. A link to one item (`/vault?item=`) goes straight to it, and the welcome
 * waits for the next visit. It takes its turn among the pop-ups (src/dialogs.ts), so someone new
 * whose first page is the Vault signs up first. `?vault-opening` in the address shows it again.
 */
export function VaultOpening() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    if (!q.has('vault-opening') && (vaultShown() || q.has('item'))) return;
    const stopWaiting = whenFree('vault-opening', () => setShow(true));
    return () => {
      stopWaiting();
      release('vault-opening');
    };
  }, []);
  if (!show) return null;
  return (
    <VaultOpeningCard
      onClose={() => {
        markVaultShown();
        setShow(false);
        release('vault-opening');
      }}
    />
  );
}

const prices = VAULT_ITEMS.map((i) => i.price);
const mostOfOne = Math.max(...VAULT_ITEMS.map((i) => i.run));

/** The pop-up itself: the steel door from the lobby turns its wheel and swings open on what's inside. */
export function VaultOpeningCard({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return (
    <div class="overlay vault-opening" role="dialog" aria-modal="true" aria-labelledby="vault-opening-title">
      <div class="unlock-card vault-opening-card">
        <div class="vo-art" aria-hidden="true">
          <div class="vo-door">
            <VaultDoor class="vo-frame" part="frame" />
            <span class="vo-glow" />
            <VaultDoor class="vo-slab" part="slab" />
          </div>
          <img class="vo-item vo-card" src={card} alt="" />
          <img class="vo-item vo-coins" src={coins} alt="" />
          <img class="vo-item vo-watch" src={watch} alt="" />
        </div>
        <p class="unlock-kicker">Welcome to</p>
        <h2 id="vault-opening-title" class="unlock-title">
          The Vault
        </h2>
        <p class="unlock-text">
          Turn your winnings into rare, numbered watches, chains, gold coins and holo cards, from {money(Math.min(...prices))} to {money(Math.max(...prices))}. There are never more than {mostOfOne} of anything.
        </p>
        <p class="unlock-text vo-fine">Show yours off on your profile, or sell it back for {SELL_BACK_PERCENT}% of its price.</p>
        <div class="unlock-actions">
          <button type="button" class="btn primary" onClick={onClose} autoFocus>
            Step inside
          </button>
        </div>
      </div>
    </div>
  );
}
