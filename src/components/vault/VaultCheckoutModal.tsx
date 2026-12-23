import { Check, X } from 'lucide-preact';
import { createPortal } from 'preact/compat';
import { useEffect, useState } from 'preact/hooks';
import { SELL_BACK_PERCENT, type VaultListing, type VaultView } from '../../../shared/vault.ts';
import { money } from '../../format.ts';
import { navClick, useNavigate } from '../../nav.ts';
import { playerToken } from '../../net.ts';
import { playVaultBuy } from '../../sound.ts';
import { BANKROLL_CHANGED } from '../EntryGames.tsx';

const padEdition = (edition: number) => `No. ${String(edition).padStart(2, '0')}`;

/** The combination dial's 60 marks: [angle, whether it's one of the twelve long ones]. */
const DIAL_MARKS = Array.from({ length: 60 }, (_, i) => [i * 6, i % 5 === 0] as const);
const WHEEL_SPOKES = [0, 72, 144, 216, 288];
const FRONT_HANDLE = 'M 102 154 C 100 24, 172 28, 170 160';
const BACK_HANDLE = 'M 132 128 C 132 14, 200 18, 200 132';

/** A twisted gold cord: a dark edge, the cord, then short slanting glints along it. */
function Rope({ d, back = false }: { d: string; back?: boolean }) {
  return (
    <g fill="none" strokeLinecap="round" opacity={back ? 0.75 : 1}>
      <path d={d} stroke="#4d3813" strokeWidth="7" />
      <path d={d} stroke={back ? '#8f6f35' : '#cfa958'} strokeWidth="5.2" />
      <path d={d} stroke={back ? '#b8934c' : '#f8e6b4'} strokeWidth="3.4" strokeLinecap="butt" strokeDasharray="1.8 3.4" />
    </g>
  );
}

/**
 * The bag a purchase comes in: an emerald boutique bag whose face is the Vault's door, with a
 * combination dial pressed into the paper and a brass handwheel at its centre. Seen from slightly
 * above and to the right, open, with ivory tissue, rope handles and a tag numbered for the edition.
 */
function VaultShoppingBag({ edition, run }: { edition: number; run: number }) {
  return (
    <div class="vco-bag-wrap">
      <svg
        class="vco-bag-svg"
        viewBox="30 38 264 336"
        role="img"
        aria-label={`Shopping bag from The Vault at buddies.casino, tagged ${padEdition(edition)} of ${run}`}
      >
        <defs>
          <radialGradient id="vco-shadow">
            <stop offset="0%" stopColor="#000" stopOpacity="0.7" />
            <stop offset="60%" stopColor="#000" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#000" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="vco-front" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#2a6757" />
            <stop offset="50%" stopColor="#1a4a3d" />
            <stop offset="100%" stopColor="#0f3029" />
          </linearGradient>
          <linearGradient id="vco-side" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#12382f" />
            <stop offset="100%" stopColor="#09201b" />
          </linearGradient>
          <radialGradient id="vco-dish">
            <stop offset="0%" stopColor="#0c2a23" />
            <stop offset="78%" stopColor="#143d33" />
            <stop offset="100%" stopColor="#1d5043" />
          </radialGradient>
          <linearGradient id="vco-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f8e8ba" />
            <stop offset="45%" stopColor="#d4b064" />
            <stop offset="100%" stopColor="#98732f" />
          </linearGradient>
          <linearGradient id="vco-tissue" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fffaf0" />
            <stop offset="100%" stopColor="#d3c4a5" />
          </linearGradient>
          <linearGradient id="vco-tissue-back" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#e9dec7" />
            <stop offset="100%" stopColor="#a99a7c" />
          </linearGradient>
        </defs>

        <ellipse cx="168" cy="347" rx="126" ry="20" fill="url(#vco-shadow)" />

        {/* Inside of the bag, then what stands in it, back to front */}
        <path d="M 50 132 L 100 114 L 272 128 L 222 146 Z" fill="#061511" />
        <path
          d="M 82 134 C 84 114, 92 98, 102 84 C 112 92, 119 97, 127 100 C 138 88, 149 78, 160 72 C 168 82, 176 90, 185 95 C 198 88, 212 84, 226 83 C 231 98, 240 114, 246 134 L 222 146 Z"
          fill="url(#vco-tissue-back)"
        />
        <Rope d={BACK_HANDLE} back />
        <path
          d="M 60 134 C 61 118, 66 106, 74 95 C 86 101, 96 109, 106 119 C 114 105, 124 95, 137 88 C 147 98, 155 108, 163 121 C 176 108, 191 101, 208 98 C 214 110, 222 120, 236 132 L 222 148 Z"
          fill="url(#vco-tissue)"
        />
        <path
          d="M 74 95 C 77 110, 82 122, 90 137 M 137 88 C 133 106, 132 122, 135 141 M 137 88 C 144 106, 148 122, 150 142 M 208 98 C 200 112, 195 127, 194 144"
          fill="none"
          stroke="#b9a985"
          strokeWidth="1"
          opacity="0.65"
        />

        {/* Side, folded inwards down its middle */}
        <path d="M 222 146 L 272 128 L 272 334 L 222 352 Z" fill="url(#vco-side)" />
        <path d="M 247 137 L 272 128 L 272 334 L 247 298 Z" fill="#000" opacity="0.28" />
        <path d="M 222 352 L 247 298 L 272 334 Z" fill="#1b4b3e" opacity="0.4" />
        <path d="M 222 146 L 272 128" stroke="#5c9583" strokeWidth="1" opacity="0.6" />

        {/* Front, drawn flat (172 × 206) and tilted into place */}
        <g transform="matrix(1 0.0814 0 1 50 132)">
          <rect width="172" height="206" fill="url(#vco-front)" />
          <path d="M 0 0.5 H 172" stroke="#86b8a8" strokeWidth="1" opacity="0.7" />
          <path d="M 171.5 0 V 206" stroke="#70a797" strokeWidth="1" opacity="0.45" />

          {/* The dial, pressed into the paper: shade along its top edge, light along its bottom */}
          <g transform="translate(86 85)">
            <circle cy="-1" r="50" fill="#0a251f" />
            <circle cy="1" r="50" fill="#4a8472" opacity="0.7" />
            <circle r="49.5" fill="url(#vco-dish)" />
            {DIAL_MARKS.map(([angle, long]) => (
              <path
                key={angle}
                d={long ? 'M 0 -46 V -37' : 'M 0 -46 V -41.5'}
                transform={`rotate(${angle})`}
                stroke={long ? '#d9b76e' : '#8f8152'}
                strokeWidth={long ? 1.5 : 0.9}
              />
            ))}
            <circle r="32" fill="none" stroke="#2f6b5b" strokeWidth="1" />

            {/* Brass handwheel: spokes on a broad hub (a ring would make it a ship's helm), over its shadow */}
            <g transform="translate(1.5 3)" stroke="#04110e" strokeWidth="6" strokeLinecap="round" opacity="0.5">
              {WHEEL_SPOKES.map((angle) => (
                <path key={angle} d="M 0 0 V -24" transform={`rotate(${angle})`} />
              ))}
            </g>
            {WHEEL_SPOKES.map((angle) => (
              <g key={angle} transform={`rotate(${angle})`}>
                <path d="M -2.8 0 L -1.7 -24 H 1.7 L 2.8 0 Z" fill="#d4b064" />
                <path d="M 0 0 L 0 -24 H 1.7 L 2.8 0 Z" fill="#98732f" opacity="0.6" />
                <circle cy="-25" r="4.2" fill="url(#vco-gold)" />
              </g>
            ))}
            <circle r="11" fill="url(#vco-gold)" stroke="#6f5220" strokeWidth="0.8" />
            <circle r="6.5" fill="none" stroke="#7d5f28" strokeWidth="1" />
            <circle r="2.4" fill="#6f5220" />
          </g>

          <text
            x="86"
            y="172"
            textAnchor="middle"
            fill="url(#vco-gold)"
            fontFamily="var(--serif)"
            fontSize="28"
            fontWeight="600"
            letterSpacing="-0.01em"
          >
            The Vault
          </text>
          <text
            x="86"
            y="190"
            textAnchor="middle"
            fill="#e6cc90"
            fontFamily="var(--sans)"
            fontSize="11"
            fontWeight="500"
            letterSpacing="0.04em"
          >
            at buddies.casino
          </text>

          {[52, 120].map((x) => (
            <circle key={x} cx={x} cy="18" r="5.5" fill="#06150f" stroke="url(#vco-gold)" strokeWidth="2" />
          ))}
        </g>

        <Rope d={FRONT_HANDLE} />

        {/* Edition tag, on a cord from the right-hand handle */}
        <path d="M 170 160 C 184 184, 218 160, 239 187" fill="none" stroke="#e6cc90" strokeWidth="1.3" />
        <g transform="translate(239 184) rotate(-7)">
          <path d="M -13 2 L -21 12 V 68 H 23 V 14 L 15 4 Z" fill="#000" opacity="0.35" />
          <path d="M -13 -4 H 13 L 21 6 V 64 H -21 V 6 Z" fill="#f5eddc" stroke="#c9a45c" strokeWidth="1.2" />
          <circle cy="4" r="2.6" fill="#0c2a23" stroke="#c9a45c" strokeWidth="1.2" />
          <text y="20" textAnchor="middle" fill="#7a5c22" fontFamily="var(--sans)" fontSize="8" fontWeight="700">
            No.
          </text>
          <text y="43" textAnchor="middle" fill="#12382f" fontFamily="var(--serif)" fontSize="25" fontWeight="600">
            {String(edition).padStart(2, '0')}
          </text>
          <text y="56" textAnchor="middle" fill="#7a5c22" fontFamily="var(--sans)" fontSize="8" fontWeight="700">
            of {run}
          </text>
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
              <dd>{money(item.sellPrice)} ({SELL_BACK_PERCENT}%)</dd>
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
