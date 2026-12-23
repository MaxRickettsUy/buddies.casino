import { X } from 'lucide-preact';
import { createPortal } from 'preact/compat';
import { useEffect, useState } from 'preact/hooks';
import type { Profile } from '../../../shared/types.ts';
import { type OwnedVaultItem, VAULT_BY_ID, sellBackPrice } from '../../../shared/vault.ts';
import { money } from '../../format.ts';
import { VAULT_OPEN } from '../../flags.ts';
import { navClick, useNavigate } from '../../nav.ts';
import { playerToken } from '../../net.ts';
import { playVaultSell } from '../../sound.ts';
import { BANKROLL_CHANGED } from '../EntryGames.tsx';
import { VaultViewer } from './VaultViewer.tsx';
import './vault.css';

const padEdition = (edition: number) => `No. ${String(edition).padStart(2, '0')}`;

const formatDate = (ms: number) =>
  new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

/**
 * Full-screen 3D inspector for an item opened from a profile showcase. Portaled to `document.body`
 * so it also escapes transformed containers like the in-game sidebar menu.
 */
export default function VaultShowcaseModal({
  owned,
  canSell,
  onClose,
  onSold,
}: {
  owned: OwnedVaultItem;
  canSell: boolean;
  onClose: () => void;
  onSold?: (profile: Profile) => void;
}) {
  const go = useNavigate();
  const item = VAULT_BY_ID[owned.id];
  const sellPrice = sellBackPrice(item.price);
  const loss = item.price - sellPrice;

  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [night, setNight] = useState(false);

  useEffect(() => {
    setConfirming(false);
    setBusy(false);
    setError(null);
    setNight(false);
  }, [owned.id, owned.edition]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  async function sell() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/vault/sell', {
        method: 'POST',
        headers: { 'x-player-token': playerToken(), 'content-type': 'application/json' },
        body: JSON.stringify({ id: owned.id }),
      });
      const body = (await res.json()) as { profile?: Profile; error?: string };
      if (!res.ok || !body.profile) {
        throw new Error(body.error ?? 'Could not sell that item back.');
      }
      playVaultSell();
      onSold?.(body.profile);
      window.dispatchEvent(new Event(BANKROLL_CHANGED));
      onClose();
    } catch (e) {
      setError((e as Error).message || 'Could not sell that item back.');
      setConfirming(false);
    } finally {
      setBusy(false);
    }
  }

  const vaultHref = `/vault?item=${owned.id}`;

  const modal = (
    <div
      class="vault-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`${item.name} · ${padEdition(owned.edition)}`}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div class={`vault-modal${night ? ' undersea' : ''}`}>
        <button
          type="button"
          class="vault-modal-close"
          onClick={onClose}
          disabled={busy}
          aria-label="Close"
        >
          <X size={18} aria-hidden="true" />
        </button>

        <div class="vault-modal-spread">
          <VaultViewer itemId={owned.id} edition={owned.edition} onNightChange={setNight} />

          <div class="vault-detail">
            <div class="vault-detail-maker">{item.maker}</div>
            <h2>{item.name}</h2>
            <p class="vault-detail-sub">{item.subtitle}</p>

            <dl class="vault-specs">
              <div>
                <dt>Edition</dt>
                <dd>
                  {padEdition(owned.edition)} of {item.run}
                </dd>
              </div>
              <div>
                <dt>Bought</dt>
                <dd>{formatDate(owned.boughtAt)}</dd>
              </div>
              <div>
                <dt>Vault value</dt>
                <dd class="price">{money(item.price)}</dd>
              </div>
            </dl>

            <div class="vault-action">
              {canSell ? (
                confirming ? (
                  <div class="vault-confirm">
                    <p>
                      Sell <strong>{item.name}</strong> ({padEdition(owned.edition)} of {item.run}) back to the house for{' '}
                      <strong>{money(sellPrice)}</strong>?
                    </p>
                    <p class="vault-confirm-fine">
                      {money(sellPrice)} goes straight into your bankroll, {padEdition(owned.edition)} returns to the Vault, and your all-time profit drops by {money(loss)}.
                    </p>
                    <div class="vault-confirm-row">
                      <button
                        type="button"
                        class="vault-sell-confirm-btn"
                        disabled={busy}
                        onClick={() => void sell()}
                      >
                        {busy ? 'Selling…' : `Sell for ${money(sellPrice)}`}
                      </button>
                      <button
                        type="button"
                        class="vault-cancel-btn"
                        disabled={busy}
                        onClick={() => setConfirming(false)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    class="vault-sell-btn"
                    onClick={() => setConfirming(true)}
                  >
                    Sell back for {money(sellPrice)}
                  </button>
                )
              ) : VAULT_OPEN && (
                <a
                  class="vault-link-btn"
                  href={vaultHref}
                  onClick={(e) => {
                    onClose();
                    navClick(vaultHref, go)?.(e);
                  }}
                >
                  View in The Vault
                </a>
              )}

              {error && (
                <p class="vault-msg error" role="alert">
                  {error}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document === 'undefined' ? modal : createPortal(modal, document.body);
}
