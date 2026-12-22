import { Check, X } from 'lucide-preact';
import { useEffect, useState } from 'preact/hooks';
import { type VaultItemId, type VaultListing, type VaultView, isVaultItemId } from '../../../shared/vault.ts';
import { money } from '../../format.ts';
import { navClick, useNavigate } from '../../nav.ts';
import { playerToken } from '../../net.ts';
import { playVaultBuy } from '../../sound.ts';
import { NameIcon } from '../Emoji.tsx';
import { LobbyLinks } from '../Lobby.tsx';
import { BackToTable, PageBar } from '../PageBar.tsx';
import { BANKROLL_CHANGED } from '../Weekly.tsx';
import { VaultViewer } from './VaultViewer.tsx';
import './vault.css';

const padEdition = (edition: number) => `No. ${String(edition).padStart(2, '0')}`;

const formatDate = (ms: number) =>
  new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

function InspectModal({
  item,
  bankroll,
  onClose,
  onBought,
}: {
  item: VaultListing;
  bankroll: number | null;
  onClose: () => void;
  onBought: (nextVault: VaultView, edition: number) => void;
}) {
  const go = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justBought, setJustBought] = useState<number | null>(null);
  const [night, setNight] = useState(false);

  useEffect(() => {
    setConfirming(false);
    setBusy(false);
    setError(null);
    setJustBought(null);
    setNight(false);
  }, [item.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const previewEdition = item.owned?.edition ?? item.nextEdition ?? 1;
  const canAfford = bankroll !== null && bankroll >= item.price;
  const shortfall = bankroll !== null ? Math.max(0, item.price - bankroll) : item.price;

  async function buy() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/vault/buy', {
        method: 'POST',
        headers: { 'x-player-token': playerToken(), 'content-type': 'application/json' },
        body: JSON.stringify({ id: item.id }),
      });
      const body = (await res.json()) as {
        item?: { edition: number };
        vault?: VaultView;
        error?: string;
      };
      if (!res.ok || !body.vault || !body.item) {
        throw new Error(body.error ?? 'Could not complete that purchase.');
      }
      setConfirming(false);
      setJustBought(body.item.edition);
      playVaultBuy();
      onBought(body.vault, body.item.edition);
      window.dispatchEvent(new Event(BANKROLL_CHANGED));
    } catch (e) {
      setError((e as Error).message || 'Could not complete that purchase.');
      setConfirming(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      class="vault-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={item.name}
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
          <VaultViewer itemId={item.id} edition={previewEdition} onNightChange={setNight} />

          <div class="vault-detail">
            <div class="vault-detail-maker">{item.maker}</div>
            <h2>{item.name}</h2>
            <p class="vault-detail-sub">{item.subtitle}</p>

            <dl class="vault-specs">
              <div>
                <dt>Price</dt>
                <dd class="price">{money(item.price)}</dd>
              </div>
              <div>
                <dt>Edition</dt>
                <dd>
                  {item.owned
                    ? `${padEdition(item.owned.edition)} of ${item.run}`
                    : item.left > 0
                      ? `${item.left} of ${item.run} left`
                      : `Sold out (${item.run} of ${item.run})`}
                </dd>
              </div>
              <div>
                <dt>House sell-back</dt>
                <dd>{money(item.sellPrice)} (50%)</dd>
              </div>
            </dl>

            <div class="vault-action">
              {item.owned ? (
                <div class="vault-owned-box">
                  <span class="vault-owned-title">
                    <Check size={16} aria-hidden="true" />
                    {justBought !== null
                      ? `Purchased · ${padEdition(justBought)} of ${item.run}`
                      : `You own ${padEdition(item.owned.edition)} of ${item.run}`}
                  </span>
                  <span class="vault-owned-sub">
                    Bought {formatDate(item.owned.boughtAt)} · One per player.
                  </span>
                </div>
              ) : item.left === 0 || item.nextEdition === null ? (
                <button type="button" class="vault-buy-btn" disabled>
                  Sold out
                </button>
              ) : bankroll === null ? (
                <>
                  <button type="button" class="vault-buy-btn" disabled>
                    Buy for {money(item.price)}
                  </button>
                  <p class="vault-msg">Sit down at a table once to open your wallet before buying.</p>
                </>
              ) : !canAfford ? (
                <>
                  <button type="button" class="vault-buy-btn" disabled>
                    Need {money(shortfall)} more in bankroll
                  </button>
                  <p class="vault-msg">
                    Paid from your spendable bankroll ({money(bankroll)} available — money in play doesn't count).
                  </p>
                </>
              ) : confirming ? (
                <div class="vault-confirm">
                  <p>
                    Buy <strong>{item.name}</strong> ({padEdition(item.nextEdition)} of {item.run}) for{' '}
                    <strong>{money(item.price)}</strong>?
                  </p>
                  <p class="vault-confirm-fine">
                    Buying leaves your profit unchanged. You won't be able to take buybacks while owning a Vault item.
                  </p>
                  <div class="vault-confirm-row">
                    <button type="button" class="vault-buy-btn" disabled={busy} onClick={() => void buy()}>
                      {busy ? 'Buying…' : 'Confirm purchase'}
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
                <button type="button" class="vault-buy-btn" onClick={() => setConfirming(true)}>
                  Buy {padEdition(item.nextEdition)} for {money(item.price)}
                </button>
              )}

              {error && <p class="vault-msg error" role="alert">{error}</p>}
            </div>

            {item.owners.length > 0 && (
              <section class="vault-owners" aria-label="Owners">
                <h3>
                  {item.left === 0 ? 'All editions claimed' : `Claimed (${item.owners.length} of ${item.run})`}
                </h3>
                <ul class="vault-owners-list">
                  {item.owners.map((o) => {
                    const href = o.you ? '/profile' : `/p/${o.id}`;
                    return (
                      <li key={o.edition} class="vault-owner-row">
                        <span class="vault-owner-ed">{padEdition(o.edition)}</span>
                        <a
                          class="vault-owner-link"
                          href={href}
                          onClick={(e) => {
                            onClose();
                            navClick(href, go)?.(e);
                          }}
                        >
                          <NameIcon emoji={o.emoji} />
                          <span>
                            {o.name}
                            {o.you ? ' (you)' : ''}
                          </span>
                        </a>
                        <span class="vault-owner-date">{formatDate(o.boughtAt)}</span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** /vault: the casino's shop of rare, numbered 3D collectibles (docs/vault-plan.md, phase 8b). */
export default function VaultPage() {
  const [vault, setVault] = useState<VaultView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<VaultItemId | null>(() => {
    const q = new URLSearchParams(location.search).get('item');
    return isVaultItemId(q) ? q : null;
  });

  useEffect(() => {
    document.title = 'The Vault | buddies.casino';
    const load = async () => {
      try {
        const res = await fetch('/api/vault', { headers: { 'x-player-token': playerToken() } });
        const body = (await res.json()) as VaultView & { error?: string };
        if (!res.ok) throw new Error(body.error ?? 'Could not load the Vault.');
        setVault(body);
        setError(null);
      } catch (e) {
        setError((e as Error).message || 'Could not load the Vault.');
      }
    };
    void load();
    const timer = setInterval(load, 30_000);
    window.addEventListener(BANKROLL_CHANGED, load);
    return () => {
      clearInterval(timer);
      window.removeEventListener(BANKROLL_CHANGED, load);
    };
  }, []);

  const select = (id: VaultItemId | null) => {
    setSelectedId(id);
    history.replaceState(null, '', id ? `/vault?item=${id}` : '/vault');
  };

  const selected = selectedId && vault ? vault.items.find((i) => i.id === selectedId) ?? null : null;

  return (
    <>
      <PageBar home="wordmark" title="The Vault" extra={<BackToTable />} />
      <main class="vault-page">
        <header class="vault-head">
          <div>
            <h1 class="vault-title">The Vault</h1>
            <p class="vault-lede">
              Numbered collectibles for your winnings. Buying leaves your profit untouched, and any item sells back to the house for half price.
            </p>
          </div>
          {vault && vault.bankroll !== null && (
            <div class="vault-wallet" title="Spendable off-table bankroll">
              <span class="vault-wallet-label">Available</span>
              <span class="vault-wallet-amount">{money(vault.bankroll)}</span>
            </div>
          )}
        </header>

        {error && <p class="vault-note error">{error}</p>}
        {!vault && !error && <p class="vault-note">Opening the Vault…</p>}

        {vault && (
          <section class="vault-grid" aria-label="Vault items">
            {vault.items.map((item) => {
              const soldOut = item.left === 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  class={`vault-card${item.owned ? ' owned' : ''}${soldOut ? ' sold-out' : ''}`}
                  onClick={() => select(item.id)}
                >
                  <div class="vault-card-stage">
                    <img src={item.image} alt={item.alt} loading="lazy" />
                    <span class={`vault-badge${item.owned ? ' owned' : soldOut ? ' sold-out' : ''}`}>
                      {item.owned
                        ? `Owned · ${padEdition(item.owned.edition)}`
                        : soldOut
                          ? 'Sold out'
                          : `${item.left} of ${item.run} left`}
                    </span>
                  </div>
                  <div class="vault-card-body">
                    <span class="vault-maker">{item.maker}</span>
                    <h2 class="vault-card-name">{item.name}</h2>
                    <div class="vault-card-foot">
                      <span class="vault-price">{money(item.price)}</span>
                      <span class="vault-run">Run of {item.run}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </section>
        )}

        <LobbyLinks profile={false} leaderboard={false} />
      </main>

      {selected && vault && (
        <InspectModal
          item={selected}
          bankroll={vault.bankroll}
          onClose={() => select(null)}
          onBought={(nextVault) => setVault(nextVault)}
        />
      )}
    </>
  );
}
