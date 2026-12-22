import { Check, X } from 'lucide-preact';
import { createPortal } from 'preact/compat';
import { useEffect, useState } from 'preact/hooks';
import type { VaultListing, VaultView } from '../../../shared/vault.ts';
import { money } from '../../format.ts';
import { navClick, useNavigate } from '../../nav.ts';
import { playerToken } from '../../net.ts';
import { playVaultBuy } from '../../sound.ts';
import { BANKROLL_CHANGED } from '../Weekly.tsx';

const padEdition = (edition: number) => `No. ${String(edition).padStart(2, '0')}`;

/**
 * Heavyweight emerald & brushed-brass boutique shopping bag branded for buddies.casino · THE VAULT,
 * complete with ivory tissue paper, braided gold handles, brass grommets, and a numbered hang-tag.
 */
function VaultShoppingBag({ edition, run }: { edition: number; run: number }) {
  const tag = padEdition(edition);
  const ofRun = `OF ${String(run).padStart(2, '0')}`;

  return (
    <div class="vco-bag-wrap">
      <svg
        class="vco-bag-svg"
        viewBox="0 0 320 380"
        role="img"
        aria-label={`buddies.casino The Vault luxury shopping bag, ${tag} of ${run}`}
      >
        <defs>
          <radialGradient id="vco-spot" cx="50%" cy="46%" r="54%">
            <stop offset="0%" stopColor="#2c5c52" stopOpacity="0.58" />
            <stop offset="100%" stopColor="#071311" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="vco-shadow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#000000" stopOpacity="0.65" />
            <stop offset="70%" stopColor="#000000" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="vco-front" x1="15%" y1="0%" x2="88%" y2="100%">
            <stop offset="0%" stopColor="#1b4338" />
            <stop offset="48%" stopColor="#112e26" />
            <stop offset="100%" stopColor="#091a16" />
          </linearGradient>
          <linearGradient id="vco-side" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0c221c" />
            <stop offset="100%" stopColor="#06120f" />
          </linearGradient>
          <linearGradient id="vco-cuff" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#235246" />
            <stop offset="100%" stopColor="#13332b" />
          </linearGradient>
          <linearGradient id="vco-gold" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f3dfa7" />
            <stop offset="45%" stopColor="#d4b064" />
            <stop offset="100%" stopColor="#9d7b38" />
          </linearGradient>
          <linearGradient id="vco-tissue" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#fbf5e8" />
            <stop offset="100%" stopColor="#dfd2b8" />
          </linearGradient>
          <linearGradient id="vco-tissue-shade" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#efe4cc" />
            <stop offset="100%" stopColor="#cbbca0" />
          </linearGradient>
          <linearGradient id="vco-shine" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f3dfa7" stopOpacity="0" />
            <stop offset="48%" stopColor="#f3dfa7" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#f3dfa7" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Ambient emerald spotlight & floor shadow */}
        <ellipse cx="160" cy="205" rx="145" ry="145" fill="url(#vco-spot)" />
        <ellipse cx="164" cy="348" rx="108" ry="18" fill="url(#vco-shadow)" />

        {/* Back braided handle (behind tissue) */}
        <path
          d="M 118 118 C 118 46, 202 46, 202 118"
          fill="none"
          stroke="#7b5f2b"
          strokeWidth="6.5"
          strokeLinecap="round"
        />

        {/* Pleated ivory boutique tissue paper peeking out of the bag */}
        <path
          d="M 74 118 L 88 76 L 122 95 L 146 66 L 178 92 L 210 71 L 234 96 L 246 118 Z"
          fill="url(#vco-tissue-shade)"
        />
        <path
          d="M 80 118 L 106 82 L 136 102 L 166 74 L 196 99 L 222 83 L 240 118 Z"
          fill="url(#vco-tissue)"
        />
        <path
          d="M 106 82 L 122 118 M 166 74 L 160 118 M 222 83 L 204 118"
          stroke="#d5c6a8"
          strokeWidth="1"
          opacity="0.7"
        />

        {/* Bag right gusset (3D depth) */}
        <polygon points="244,116 266,126 262,334 244,346" fill="url(#vco-side)" />
        <line x1="255" y1="122" x2="253" y2="339" stroke="#1d443a" strokeWidth="1" opacity="0.55" />

        {/* Bag front panel */}
        <path
          d="M 68 116 L 244 116 L 244 346 L 68 346 Z"
          fill="url(#vco-front)"
          stroke="#c9a45c"
          strokeOpacity="0.3"
          strokeWidth="1"
        />

        {/* Folded top cuff & gold trim hairline */}
        <rect x="68" y="116" width="176" height="30" fill="url(#vco-cuff)" />
        <line x1="68" y1="146" x2="244" y2="146" stroke="#081512" strokeWidth="1.4" opacity="0.75" />
        <line x1="68" y1="147.2" x2="244" y2="147.2" stroke="url(#vco-gold)" strokeWidth="0.7" opacity="0.45" />

        {/* Subtle inner brass frame on front panel */}
        <rect
          x="79"
          y="158"
          width="154"
          height="176"
          rx="2"
          fill="none"
          stroke="url(#vco-gold)"
          strokeWidth="0.85"
          opacity="0.36"
        />

        {/* Foil-embossed Vault wheel crest */}
        <g transform="translate(156, 200)" stroke="url(#vco-gold)" fill="none">
          <circle cx="0" cy="0" r="14" strokeWidth="1.5" />
          <circle cx="0" cy="0" r="9.5" strokeWidth="0.85" opacity="0.75" />
          <circle cx="0" cy="0" r="2.8" fill="url(#vco-gold)" stroke="none" />
          <line x1="-11" y1="0" x2="11" y2="0" strokeWidth="1.25" />
          <line x1="0" y1="-11" x2="0" y2="11" strokeWidth="1.25" />
        </g>

        {/* Embossed brand typography */}
        <text
          x="156"
          y="246"
          textAnchor="middle"
          fill="url(#vco-gold)"
          fontFamily="var(--serif)"
          fontSize="21"
          fontWeight="500"
          letterSpacing="-0.02em"
        >
          buddies.casino
        </text>
        <line x1="120" y1="258" x2="192" y2="258" stroke="url(#vco-gold)" strokeWidth="0.8" opacity="0.55" />
        <text
          x="156"
          y="277"
          textAnchor="middle"
          fill="#e8d299"
          fontFamily="var(--sans)"
          fontSize="10.5"
          fontWeight="600"
          letterSpacing="0.38em"
        >
          THE VAULT
        </text>
        <text
          x="156"
          y="314"
          textAnchor="middle"
          fill="#c9a45c"
          opacity="0.65"
          fontFamily="var(--sans)"
          fontSize="8.5"
          fontWeight="600"
          letterSpacing="0.28em"
        >
          NUMBERED EDITION
        </text>

        {/* Subtle diagonal satin sheen across bag face */}
        <polygon points="68,116 176,116 112,346 68,346" fill="url(#vco-shine)" />

        {/* Brass grommets */}
        <g>
          <circle cx="114" cy="132" r="5.5" fill="#0b1a16" stroke="url(#vco-gold)" strokeWidth="1.8" />
          <circle cx="198" cy="132" r="5.5" fill="#0b1a16" stroke="url(#vco-gold)" strokeWidth="1.8" />
        </g>

        {/* Front braided gold-brass ribbon handle */}
        <path
          d="M 114 132 C 114 54, 198 54, 198 132"
          fill="none"
          stroke="url(#vco-gold)"
          strokeWidth="6.5"
          strokeLinecap="round"
        />
        <path
          d="M 114 132 C 114 54, 198 54, 198 132"
          fill="none"
          stroke="#fff6da"
          strokeWidth="1.4"
          strokeLinecap="round"
          opacity="0.55"
        />

        {/* Brass edition hang-tag tied to right grommet */}
        <g class="vco-tag" transform="translate(198, 134) rotate(-8)">
          <path d="M 0 0 C 8 10, 14 20, 16 32" fill="none" stroke="url(#vco-gold)" strokeWidth="1.4" />
          <g transform="translate(4, 30)">
            <rect
              x="0"
              y="0"
              width="46"
              height="32"
              rx="4"
              fill="#0c201b"
              stroke="url(#vco-gold)"
              strokeWidth="1.2"
            />
            <circle cx="12" cy="6" r="1.8" fill="url(#vco-gold)" />
            <text
              x="23"
              y="18"
              textAnchor="middle"
              fill="#f3dfa7"
              fontFamily="var(--sans)"
              fontSize="9.5"
              fontWeight="700"
              letterSpacing="0.04em"
            >
              {tag}
            </text>
            <text
              x="23"
              y="27"
              textAnchor="middle"
              fill="#b8c8c3"
              fontFamily="var(--sans)"
              fontSize="6.5"
              fontWeight="600"
              letterSpacing="0.16em"
            >
              {ofRun}
            </text>
          </g>
        </g>
      </svg>
    </div>
  );
}

/**
 * Step 1: Dedicated checkout confirmation modal with item summary and receipt ledger.
 */
export function VaultCheckoutModal({
  item,
  edition,
  bankroll,
  onClose,
  onSuccess,
}: {
  item: VaultListing;
  edition: number;
  bankroll: number;
  onClose: () => void;
  onSuccess: (nextVault: VaultView, receipt: { item: VaultListing; edition: number; bankroll: number }) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const afterBalance = Math.max(0, bankroll - item.price);

  async function completePurchase() {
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
        bankroll?: number;
        vault?: VaultView;
        error?: string;
      };
      if (!res.ok || !body.vault || !body.item) {
        throw new Error(body.error ?? 'Could not complete that purchase.');
      }
      playVaultBuy();
      window.dispatchEvent(new Event(BANKROLL_CHANGED));
      const updatedItem = body.vault.items.find((i) => i.id === item.id) ?? item;
      onSuccess(body.vault, {
        item: updatedItem,
        edition: body.item.edition,
        bankroll: body.bankroll ?? afterBalance,
      });
    } catch (e) {
      setError((e as Error).message || 'Could not complete that purchase.');
      setBusy(false);
    }
  }

  const modal = (
    <div
      class="vault-modal-backdrop vco-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Checkout · ${item.name}`}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div class="vault-modal vco-confirm-modal">
        <button
          type="button"
          class="vault-modal-close"
          onClick={onClose}
          disabled={busy}
          aria-label="Close checkout"
        >
          <X size={18} aria-hidden="true" />
        </button>

        <div class="vco-body">
          <div class="vault-detail-maker">The Vault · Checkout</div>
          <h2 class="vco-heading">Confirm purchase</h2>

          <div class="vco-item-row">
            <div class="vco-item-thumb">
              <img src={item.image} alt={item.alt} />
            </div>
            <div class="vco-item-meta">
              <span class="vco-item-maker">{item.maker}</span>
              <strong class="vco-item-name">{item.name}</strong>
              <span class="vco-item-ed">
                {padEdition(edition)} of {item.run}
              </span>
            </div>
          </div>

          <dl class="vco-ledger">
            <div>
              <dt>Item price</dt>
              <dd class="price">{money(item.price)}</dd>
            </div>
            <div>
              <dt>Available bankroll</dt>
              <dd>{money(bankroll)}</dd>
            </div>
            <div>
              <dt>Balance after</dt>
              <dd>{money(afterBalance)}</dd>
            </div>
            <div>
              <dt>House sell-back</dt>
              <dd>{money(item.sellPrice)} (50%)</dd>
            </div>
          </dl>

          <p class="vco-fine">
            Buying leaves your all-time profit unchanged. Buybacks stay locked while you own a Vault item.
          </p>

          {error && (
            <p class="vault-msg error" role="alert">
              {error}
            </p>
          )}

          <div class="vco-actions">
            <button
              type="button"
              class="vault-buy-btn"
              disabled={busy}
              onClick={() => void completePurchase()}
            >
              {busy ? 'Completing purchase…' : `Complete purchase · ${money(item.price)}`}
            </button>
            <button type="button" class="vault-cancel-btn" disabled={busy} onClick={onClose}>
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document === 'undefined' ? modal : createPortal(modal, document.body);
}

/**
 * Step 2: Separate celebratory checkout success modal featuring the buddies.casino · THE VAULT
 * branded luxury shopping bag and purchase receipt.
 */
export function VaultSuccessModal({
  item,
  edition,
  bankroll,
  onDone,
}: {
  item: VaultListing;
  edition: number;
  bankroll: number;
  onDone: () => void;
}) {
  const go = useNavigate();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onDone();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onDone]);

  const modal = (
    <div
      class="vault-modal-backdrop vco-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Purchased ${item.name} · ${padEdition(edition)}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onDone();
      }}
    >
      <div class="vault-modal vco-success-modal">
        <button
          type="button"
          class="vault-modal-close"
          onClick={onDone}
          aria-label="Close"
        >
          <X size={18} aria-hidden="true" />
        </button>

        <div class="vco-spread">
          <VaultShoppingBag edition={edition} run={item.run} />

          <div class="vco-body">
            <div class="vault-detail-maker">buddies.casino · The Vault</div>
            <h2 class="vco-heading">It’s in the bag</h2>

            <div class="vco-item-row">
              <div class="vco-item-thumb">
                <img src={item.image} alt={item.alt} />
              </div>
              <div class="vco-item-meta">
                <span class="vco-item-maker">{item.maker}</span>
                <strong class="vco-item-name">{item.name}</strong>
                <span class="vco-item-ed">
                  {padEdition(edition)} of {item.run}
                </span>
              </div>
            </div>

            <div class="vault-owned-box">
              <span class="vault-owned-title">
                <Check size={16} aria-hidden="true" />
                Purchased · {padEdition(edition)} of {item.run}
              </span>
              <span class="vault-owned-sub">
                Added to your profile showcase. Remaining bankroll: {money(bankroll)}.
              </span>
            </div>

            <div class="vco-actions">
              <a
                class="vault-buy-btn vco-btn-link"
                href="/profile"
                onClick={(e) => {
                  onDone();
                  navClick('/profile', go)?.(e);
                }}
              >
                View in Profile
              </a>
              <button type="button" class="vault-cancel-btn" onClick={onDone}>
                Back to The Vault
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document === 'undefined' ? modal : createPortal(modal, document.body);
}
