import { Suspense, lazy } from 'preact/compat';
import { useState } from 'preact/hooks';
import type { Profile } from '../../../shared/types.ts';
import { type OwnedVaultItem, VAULT_BY_ID, VAULT_ITEMS } from '../../../shared/vault.ts';
import { VAULT_OPEN } from '../../flags.ts';
import { navClick, useNavigate } from '../../nav.ts';

// Lazy-loaded only when someone clicks an item in a showcase, keeping three.js out of the main bundle.
const VaultShowcaseModal = lazy(() => import('./VaultShowcaseModal.tsx'));

const padEdition = (edition: number) => `No. ${String(edition).padStart(2, '0')}`;

const formatDate = (ms: number) =>
  new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

/**
 * A player's Vault showcase, shown on their own profile (/profile and the table menu's Profile tab)
 * and on anyone else's profile (/p/ID). Clicking any item opens it in 3D; on your own profile you
 * can also sell it back to the house for 75% of its price.
 */
export function VaultShowcase({
  items,
  canSell = false,
  onSold,
}: {
  items: readonly OwnedVaultItem[];
  canSell?: boolean;
  onSold?: (profile: Profile) => void;
}) {
  const go = useNavigate();
  const [selected, setSelected] = useState<OwnedVaultItem | null>(null);

  // Show priciest pieces first, breaking ties by lower edition number then earlier purchase.
  const sorted = [...items]
    .filter((owned) => Boolean(VAULT_BY_ID[owned.id]))
    .sort((a, b) => {
      const diff = VAULT_BY_ID[b.id].price - VAULT_BY_ID[a.id].price;
      return diff || a.edition - b.edition || a.boughtAt - b.boughtAt;
    });

  // An empty showcase only invites you to a Vault that's open.
  if (sorted.length === 0 && !(canSell && VAULT_OPEN)) return null;

  return (
    <section class="collection vault-showcase">
      <h3 class="collection-title">
        The Vault{' '}
        <span class="collection-count">
          {canSell
            ? `${sorted.length} of ${VAULT_ITEMS.length} collected`
            : `${sorted.length} ${sorted.length === 1 ? 'item' : 'items'}`}
        </span>
      </h3>

      {sorted.length === 0 ? (
        <p class="profile-note">
          Nothing in your showcase yet.{' '}
          <a href="/vault" onClick={navClick('/vault', go)}>
            Visit The Vault
          </a>{' '}
          to spend winnings on numbered pieces.
        </p>
      ) : (
        <ul class="showcase-grid">
          {sorted.map((owned) => {
            const item = VAULT_BY_ID[owned.id];
            return (
              <li key={owned.id} class="showcase-item">
                <button
                  type="button"
                  class="showcase-card"
                  onClick={() => setSelected(owned)}
                  title={`Inspect ${item.name} (${padEdition(owned.edition)} of ${item.run})`}
                >
                  <span class="showcase-stage">
                    <img src={item.image} alt={item.alt} loading="lazy" />
                    <span class="showcase-ed">{padEdition(owned.edition)}</span>
                  </span>
                  <span class="showcase-name">{item.shortName}</span>
                  <span class="showcase-date">{formatDate(owned.boughtAt)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {selected && (
        <Suspense fallback={null}>
          <VaultShowcaseModal
            owned={selected}
            canSell={canSell}
            onClose={() => setSelected(null)}
            onSold={(profile) => onSold?.(profile)}
          />
        </Suspense>
      )}
    </section>
  );
}
