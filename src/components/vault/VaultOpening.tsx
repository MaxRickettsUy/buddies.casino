import { useEffect, useState } from 'preact/hooks';
import { SELL_BACK_PERCENT, VAULT_ITEMS } from '../../../shared/vault.ts';
import { release, whenFree } from '../../dialogs.ts';
import { VAULT_OPEN } from '../../flags.ts';
import { money } from '../../format.ts';
import { useNavigate } from '../../nav.ts';
import { markVaultShown, vaultShown } from '../../net.ts';
import { playVaultDoor } from '../../sound.ts';
import coins from './opening/bc-gold-coins.webp';
import card from './opening/chuggo.webp';
import watch from './opening/royal-flush.webp';
import { VaultDoor } from './VaultDoor.tsx';
import './vaultOpening.css';

/**
 * Word that the Vault has opened: a pop-up shown once on each device, the first time you come in
 * once it's switched on (VAULT_ENABLED, docs/vault.md). It takes its turn among the pop-ups
 * (src/dialogs.ts), before the secret tables. Not for someone who signed up with it open already,
 * or who found their own way in. `?vault-opening` in the address shows it again.
 */
export function VaultOpening() {
  const [show, setShow] = useState(false);
  const go = useNavigate();
  useEffect(() => {
    if (!VAULT_OPEN) return;
    const again = new URLSearchParams(location.search).has('vault-opening');
    if (vaultShown() && !again) return;
    const stopWaiting = whenFree('vault-opening', () => {
      // Signing up, which comes first, may have settled it since.
      if (vaultShown() && !again) release('vault-opening');
      else setShow(true);
    });
    return () => {
      stopWaiting();
      release('vault-opening');
    };
  }, []);
  if (!show) return null;
  const close = () => {
    markVaultShown();
    setShow(false);
    release('vault-opening');
  };
  return (
    <VaultOpeningCard
      onClose={close}
      onEnter={() => {
        markVaultShown();
        playVaultDoor();
        // Leaving this page hands on the turn, so nothing pops up on the way out.
        go?.('/vault');
      }}
    />
  );
}

const prices = VAULT_ITEMS.map((i) => i.price);
const mostOfOne = Math.max(...VAULT_ITEMS.map((i) => i.run));

/** The pop-up itself: the steel door from the lobby turns its wheel and swings open on what's inside. */
export function VaultOpeningCard({ onClose, onEnter }: { onClose: () => void; onEnter: () => void }) {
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
        <p class="unlock-kicker">Now open</p>
        <h2 id="vault-opening-title" class="unlock-title">
          The Vault
        </h2>
        <p class="unlock-text">
          Turn your winnings into rare, numbered watches, chains, gold coins and holo cards, from {money(Math.min(...prices))} to {money(Math.max(...prices))}. There are never more than {mostOfOne} of anything.
        </p>
        <p class="unlock-text vo-fine">Show yours off on your profile, or sell it back for {SELL_BACK_PERCENT}% of its price.</p>
        <div class="unlock-actions">
          <button type="button" class="btn ghost" onClick={onClose}>
            Not now
          </button>
          <button type="button" class="btn primary" onClick={onEnter} autoFocus>
            Step inside
          </button>
        </div>
      </div>
    </div>
  );
}
