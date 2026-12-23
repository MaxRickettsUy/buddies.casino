import { useEffect, useRef, useState } from 'preact/hooks';
import { BUYBACK_BELOW, BUYBACK_MAX, BUYBACKS_PER_DAY, type BuybackMove, type BuybackView } from '../../shared/buyback.ts';
import { claim, release, whenFree } from '../dialogs.ts';
import { money } from '../format.ts';
import { playerToken } from '../net.ts';
import { BuybackModal } from './Buyback.tsx';

/**
 * The games the house offers in a pop-up. As you come to the casino, on the lobby or straight back
 * at your table: the weekly game (server/weekly.ts), once a week whatever your bankroll, and then a
 * buyback (server/buyback.ts) if you're out of money. The weekly game comes first, as its winnings
 * may mean you don't need the buyback. And at a table, a buyback when you run out there
 * (askForBuyback). Each is offered in the welcome's card and plays in the buyback card. `?weekly`
 * in the address offers the weekly game again in development.
 */

/** Tells the lobby to fetch your bankroll again, once a game's winnings are in it. */
export const BANKROLL_CHANGED = 'buddies:bankroll';

type Kind = 'weekly' | 'buyback';

/** What the server says of a game: whether you may play one, and the one you've started and not collected. */
interface Offer {
  available: boolean;
  view?: BuybackView;
  /** Buybacks left today. */
  left?: number;
}

/**
 * Dealt with this visit: not offered again until the page is opened anew. The weekly game is once
 * it's turned down. A buyback is too, and also if you came in without needing one: go broke while
 * you're here, and the table asks.
 */
const settled: Record<Kind, boolean> = { weekly: false, buyback: false };

/**
 * Whether you've turned a buyback down, and what you had then (null until a table says). A table
 * doesn't ask again on every round after that, only once you've had $10 again, or lost the last of
 * what you had.
 */
let declined: { bank: number | null } | null = null;
/** Everything you have, as your table last said. */
let bank: number | null = null;
export function noteBank(total: number) {
  bank = total;
  if (!declined) return;
  declined.bank ??= total;
  if (total >= BUYBACK_BELOW || (total === 0 && declined.bank > 0)) declined = null;
}

let onAsk: ((offer: boolean) => void) | null = null;
/**
 * A buyback, from a table: offered in the pop-up when you've just run out (`offer`), unless you've
 * turned it down, or started straight away when you press the table's own button for it.
 */
export function askForBuyback(offer = false) {
  if (!offer || !declined) onAsk?.(offer);
}

async function call<T>(kind: Kind, path: string, body?: unknown): Promise<T> {
  let tz: string | undefined;
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    /* the server uses UTC */
  }
  const res = await fetch(`/api/${kind}${path}`, {
    method: body === undefined && path === '' ? 'GET' : 'POST',
    headers: { 'x-player-token': playerToken(), 'content-type': 'application/json', ...(tz ? { 'x-time-zone': tz } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const out = (await res.json()) as T & { error?: string };
  if (!res.ok) throw new Error(out.error ?? "Couldn't reach the casino. Try again.");
  return out;
}

export function EntryGames() {
  const [kind, setKind] = useState<Kind>('weekly');
  const [stage, setStage] = useState<'none' | 'offer' | 'playing' | 'refused'>('none');
  const [view, setView] = useState<BuybackView | null>(null);
  const [left, setLeft] = useState(BUYBACKS_PER_DAY);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);
  const stopWaiting = useRef(() => {});
  /** Finding out what to offer, waiting for the turn to, or showing it: a table's asking changes nothing. */
  const under = useRef(false);
  const again = import.meta.env.DEV && new URLSearchParams(location.search).has('weekly');

  /** Offers this game if there's one to play, or else tries the next. `atTable` asks again, whatever happened as you came in. */
  const ask = async (k: Kind, atTable = false): Promise<void> => {
    under.current = true;
    if (!settled[k] || atTable) {
      // No offer rather than a broken one.
      const d = await call<Offer>(k, '').catch(() => null);
      if (!mounted.current) return;
      const show = (s: 'offer' | 'playing') => {
        setKind(k);
        setError(null);
        setStage(s);
      };
      // A game started and not collected (the page reloaded mid-game) picks up where it was.
      if (d?.view) {
        claim('entry');
        setView(d.view);
        return show('playing');
      }
      if (d?.available || (k === 'weekly' && again)) {
        setLeft(d?.left ?? BUYBACKS_PER_DAY);
        // Never on top of another pop-up: the offer waits its turn (src/dialogs.ts).
        stopWaiting.current = whenFree('entry', () => show('offer'));
        return;
      }
      if (d && k === 'buyback') settled.buyback = true;
    }
    if (k === 'weekly') return ask('buyback');
    under.current = false;
  };
  useEffect(() => {
    mounted.current = true;
    void ask('weekly');
    const listen = (offer: boolean) => {
      if (under.current) return;
      if (offer) return void ask('buyback', true);
      // Pressed for: no need to ask whether you'd like one.
      under.current = true;
      claim('entry');
      setKind('buyback');
      void play('buyback');
    };
    onAsk = listen;
    return () => {
      if (onAsk === listen) onAsk = null;
      mounted.current = false;
      stopWaiting.current();
      release('entry');
    };
  }, []);

  const play = async (k: Kind) => {
    setBusy(true);
    setError(null);
    try {
      setView(await call<BuybackView>(k, k === 'weekly' && again ? '/start?again' : '/start', {}));
      setStage('playing');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      // Started from the table's button, there's no offer showing to put the reason on.
      setStage((s) => (s === 'offer' ? s : 'refused'));
    } finally {
      setBusy(false);
    }
  };
  /** Turned down, or collected: the next pop-up's turn, and after the weekly game, a buyback if you still need one. */
  const done = () => {
    under.current = false;
    setStage('none');
    release('entry');
    if (kind === 'weekly' && mounted.current) void ask('buyback');
  };
  const later = () => {
    settled[kind] = true;
    if (kind === 'buyback') declined = { bank };
    done();
  };
  const move = (m: BuybackMove) => {
    void call<BuybackView>(kind, '/move', { move: m })
      .then(setView)
      .catch(() => {
        /* the card stays as it was; the move can be made again */
      });
  };
  const collect = () => {
    if (kind === 'buyback') settled.buyback = true;
    void call<{ amount: number }>(kind, '/collect', {})
      .catch(() => null)
      .then(() => {
        window.dispatchEvent(new Event(BANKROLL_CHANGED));
        done();
      });
  };

  const kicker = kind === 'weekly' ? 'Weekly bonus' : 'Buyback';
  if (stage === 'playing' && view) return <BuybackModal key={kind} view={view} onMove={move} onCollect={collect} kicker={kicker} />;
  if (stage === 'refused')
    return (
      <div class="overlay welcome" role="dialog" aria-modal="true" aria-labelledby="entry-title">
        <div class="unlock-card welcome-card entry-card">
          <p class="unlock-kicker">{kicker}</p>
          <h2 id="entry-title" class="unlock-title">
            Not just now
          </h2>
          <p class="unlock-text">{error}</p>
          <div class="unlock-actions">
            <button type="button" class="btn primary" onClick={done} autoFocus>
              OK
            </button>
          </div>
        </div>
      </div>
    );
  if (stage !== 'offer') return null;
  return (
    <div class="overlay welcome" role="dialog" aria-modal="true" aria-labelledby="entry-title">
      <div class="unlock-card welcome-card entry-card">
        <p class="unlock-kicker">{kicker}</p>
        <h2 id="entry-title" class="unlock-title">
          {kind === 'weekly' ? "This week's game is on the house" : 'Low on chips?'}
        </h2>
        <p class="unlock-text">
          {kind === 'weekly'
            ? `Free once a week, whatever your bankroll — win up to ${money(BUYBACK_MAX)}.`
            : `Play a quick game for ${money(BUYBACK_BELOW)} to ${money(BUYBACK_MAX)} and get back to the tables.${left === 1 ? " It's your last buyback today." : left < BUYBACKS_PER_DAY ? ` You have ${left} buybacks left today.` : ''}`}
        </p>
        {error && <p class="field-hint entry-error">{error}</p>}
        <div class="unlock-actions">
          <button type="button" class="btn ghost" onClick={later} disabled={busy}>
            Not now
          </button>
          <button type="button" class="btn primary" onClick={() => void play(kind)} disabled={busy} autoFocus>
            {busy ? 'Dealing…' : 'Play'}
          </button>
        </div>
      </div>
    </div>
  );
}
