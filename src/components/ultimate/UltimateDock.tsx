import { Eraser, Repeat2, Undo2 } from 'lucide-preact';
import { useMemo } from 'preact/hooks';
import { BUYBACK_BELOW } from '../../../shared/buyback.ts';
import {
  type Bets,
  RAISES,
  type UltimateMove,
  type UltimatePlayerView,
  type UltimateView,
  advise,
  betsProblem,
  dealTotal,
  decisionLabel,
  doubleBets,
  inWords,
  isStreet,
  isUp,
  stakesTotal,
} from '../../../shared/ultimate.ts';
import { money } from '../../format.ts';
import { BuybackPrompt } from '../Buyback.tsx';
import { Chip, type Denomination } from '../Chip.tsx';
import { Countdown } from '../Countdown.tsx';
import { useHints } from '../Dock.tsx';

/**
 * The Ultimate Poker dock. While betting, as at baccarat: the chip to place, the eraser, Undo,
 * Repeat or ×2, Clear and Deal. On each street, your decision: check or raise, and at the river
 * play or fold, with a hint if they're on. Otherwise who's still thinking, and how you did.
 */

export const ULTIMATE_CHIPS: Denomination[] = [5, 25, 100, 500];

/** The chip you're placing, or the eraser. */
export type Placing = Denomination | 'eraser';

/** "Sam", "Sam and Lou", "Sam, Lou and Bea". */
function nameList(list: UltimatePlayerView[]) {
  const n = list.map((p) => p.name);
  return n.length <= 2 ? n.join(' and ') : `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`;
}

/** What the hints say on this street, worked out once per decision from what you can see. */
function useAdvice(view: UltimateView, me: UltimatePlayerView, mine: boolean) {
  const [hints] = useHints();
  return useMemo(() => {
    const hole = me.cards.filter(isUp);
    if (!hints || !mine || !isStreet(view.phase) || hole.length !== 2) return null;
    return advise(view.phase, hole, view.board.filter(isUp));
  }, [hints, mine, view.phase, view.hand]);
}

export function UltimateDock({
  view,
  me,
  skew,
  bets,
  placing,
  onPlacing,
  onBets,
  onUndo,
  onMove,
  onBuyback,
}: {
  view: UltimateView;
  me: UltimatePlayerView;
  skew: number;
  /** Your Ante and Trips as you see them now. */
  bets: Bets;
  placing: Placing;
  onPlacing: (p: Placing) => void;
  /** Put down these bets in place of what's there (Repeat, ×2, Clear). */
  onBets: (next: Bets) => void;
  /** Take back the last change, or null if there's nothing to take back. */
  onUndo: (() => void) | null;
  onMove: (move: UltimateMove) => void;
  onBuyback: (offer: boolean) => void;
}) {
  const deciding = view.deciding && me.inHand && !me.folded && !me.play && !me.decision;
  const advice = useAdvice(view, me, deciding);
  const clock = view.deadline && <Countdown deadline={view.deadline} skew={skew} bar />;
  const total = dealTotal(bets);

  if (view.phase === 'betting' && me.ready) {
    const waiting = view.players.filter((p) => p.id !== me.id && p.connected && !p.npc && !p.ready);
    return (
      <section class="dock rl-dock">
        {clock}
        <p class="dock-note rl-dock-note">
          <span>
            {money(total)} bet.{' '}
            {waiting.length ? (
              <>
                Waiting on {nameList(waiting)}
                {view.deadline && (
                  <>
                    , dealing in <Countdown deadline={view.deadline} skew={skew} />s
                  </>
                )}
                .
              </>
            ) : (
              'Dealing now.'
            )}
          </span>
        </p>
        <div class="dock-buttons rl-buttons">
          <button type="button" class="btn ghost" onClick={() => onMove({ kind: 'ready', ready: false })}>
            Change bets
          </button>
          {view.deadline && (
            <button type="button" class="btn primary rl-spin" onClick={() => onMove({ kind: 'now' })}>
              Deal now
            </button>
          )}
        </div>
      </section>
    );
  }

  if (view.phase === 'betting') {
    const broke = me.bank < BUYBACK_BELOW && total === 0;
    const repeat = me.lastBets?.ante && total === 0 ? me.lastBets : null;
    const doubled = doubleBets(bets);
    return (
      <section class="dock rl-dock">
        {clock}
        {broke ? (
          <div class="dock-row">
            <p class="dock-note">Your bankroll is below {money(BUYBACK_BELOW)}.</p>
            <BuybackPrompt onAsk={onBuyback} />
          </div>
        ) : (
          <div class="rl-rack" role="radiogroup" aria-label="Chip to place">
            {ULTIMATE_CHIPS.map((v) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={placing === v}
                class={`chip-btn rl-pick${placing === v ? ' on' : ''}`}
                disabled={v > me.bank - total && placing !== v}
                onClick={() => onPlacing(v)}
                aria-label={`Place ${money(v)} chips`}
              >
                <Chip value={v} size={44} />
              </button>
            ))}
            <button
              type="button"
              role="radio"
              aria-checked={placing === 'eraser'}
              class={`rl-eraser rl-pick${placing === 'eraser' ? ' on' : ''}`}
              onClick={() => onPlacing('eraser')}
              aria-label="Take chips off"
              title="Take chips off"
            >
              <Eraser size={20} aria-hidden="true" />
            </button>
          </div>
        )}
        <div class="dock-buttons rl-buttons">
          <button type="button" class="btn ghost rl-icon" disabled={!onUndo} onClick={() => onUndo?.()} aria-label="Undo" title="Undo">
            <Undo2 size={18} aria-hidden="true" />
          </button>
          {repeat ? (
            <button type="button" class="btn ghost" disabled={betsProblem(repeat, me.bank) !== null} onClick={() => onBets(repeat)} title={`Repeat last bet (${money(dealTotal(repeat))})`}>
              <Repeat2 size={16} aria-hidden="true" /> Repeat
            </button>
          ) : (
            <button type="button" class="btn ghost" disabled={!total || betsProblem(doubled, me.bank) !== null} onClick={() => onBets(doubled)} aria-label="Double your bets">
              ×2
            </button>
          )}
          <button type="button" class="btn ghost" disabled={!total} onClick={() => onBets({})}>
            Clear
          </button>
          <button type="button" class="btn primary rl-spin" disabled={!bets.ante} onClick={() => onMove({ kind: 'ready', ready: true })}>
            Deal{total ? ` ${money(total)}` : ''}
          </button>
        </div>
      </section>
    );
  }

  if (deciding && isStreet(view.phase)) {
    const street = view.phase;
    const ante = me.bets.ante ?? 0;
    const pass = street === 'river' ? 'fold' : 'check';
    const short = RAISES[street].every((t) => t * ante > me.bank);
    return (
      <section class="dock rl-dock">
        {clock}
        <p class="dock-note rl-dock-note ul-advice">
          {advice ? <span class="hint">{advice.why}</span> : short ? <span>Your bankroll can't cover a raise here.</span> : <span>{street === 'river' ? 'Last chance to play your hand.' : 'You can raise once a hand.'}</span>}
        </p>
        <div class="dock-buttons rl-buttons ul-moves">
          <button type="button" class={`btn ghost${advice?.do === pass ? ' advised' : ''}`} onClick={() => onMove({ kind: 'act', street, do: pass })}>
            {street === 'river' ? 'Fold' : 'Check'}
          </button>
          {[...RAISES[street]].reverse().map((times) => (
            <button
              key={times}
              type="button"
              class={`btn ${times === RAISES[street][0] ? 'primary' : 'ghost'}${advice?.do === 'raise' && advice.times === times ? ' advised' : ''}`}
              disabled={times * ante > me.bank}
              onClick={() => onMove({ kind: 'act', street, do: 'raise', times })}
            >
              {street === 'river' ? 'Play' : 'Raise'} {times}× <span class="ul-cost">{money(times * ante)}</span>
            </button>
          ))}
        </div>
      </section>
    );
  }

  if (view.phase === 'result' && me.inHand && me.lastNet !== null) {
    const net = me.lastNet;
    return (
      <section class="dock rl-dock">
        <p class="dock-note rl-dock-note">
          <span>
            {net > 0 ? (
              <>
                You won <strong class="up">{money(net)}</strong>
              </>
            ) : net < 0 ? (
              <>
                You lost <strong class="down">{money(-net)}</strong>
              </>
            ) : (
              'You broke even'
            )}
            {me.best && !me.folded ? ` with ${inWords(me.best.name)}.` : '.'}
          </span>
        </p>
      </section>
    );
  }

  const thinking = view.deciding ? view.players.filter((p) => p.id !== me.id && p.inHand && !p.decision) : [];
  const riding = me.inHand ? stakesTotal({ ante: me.bets.ante ?? 0, trips: me.bets.trips ?? 0, play: me.play, folded: me.folded }) : 0;
  return (
    <section class="dock rl-dock">
      {clock}
      <p class="dock-note rl-dock-note">
        <span>
          {!me.inHand
            ? "You're in on the next hand."
            : me.folded
              ? me.bets.trips
                ? `You folded. Your ${money(me.bets.trips)} Trips bet still plays.`
                : 'You folded.'
              : me.decision && view.phase !== 'dealing'
                ? `${decisionLabel(me.decision)}. You have ${money(riding)} on this hand.`
                : `You have ${money(riding)} on this hand.`}
          {thinking.length > 0 && ` Waiting on ${nameList(thinking)}.`}
        </span>
      </p>
    </section>
  );
}
