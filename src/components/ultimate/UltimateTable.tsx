import { useEffect, useRef, useState } from 'preact/hooks';
import { type HandRank, bestHand, describeHand } from '../../../shared/poker.ts';
import {
  BLIND_PAYS,
  type BetId,
  type Bets,
  DEAL_STEP,
  type Line,
  type Pay,
  SPOTS,
  SPOT_NAMES,
  type Spot,
  TRIPS_PAYS,
  type UltimatePlayerView,
  type UltimateView,
  decisionLabel,
  dealTotal,
  inWords,
  isStreet,
  isUp,
  payLabel,
  payName,
} from '../../../shared/ultimate.ts';
import type { Card, PublicCard } from '../../../shared/types.ts';
import { money } from '../../format.ts';
import type { Reaction } from '../../net.ts';
import { PlayingCard } from '../Card.tsx';
import { ChipStack } from '../Chip.tsx';
import { HintButton } from '../Dock.tsx';
import { Portrait } from '../npcs/Portrait.tsx';
import { ChatButton, NameIcon, ReactButton, Reactions } from '../Emoji.tsx';
import { RulesButton } from '../RulesButton.tsx';

/**
 * An Ultimate Poker table (docs/ultimate-plan.md): everyone else along the top, each with their
 * cards and what they've done; then the felt, with the dealer's two cards, the five in the middle,
 * and yours over your four circles. Cards are dealt face down and turn as the server turns them.
 */

/** Each card's hold before it leaves the deck: round the table, the dealer last, twice, then the board. */
function useDealDelays(view: UltimateView) {
  const seen = useRef(new Set<string>());
  const delays = useRef(new Map<string, number>());
  const dealt = view.players.filter((p) => p.cards.length > 0);
  const order = [...dealt.map((p) => p.cards[0]), view.dealer[0], ...dealt.map((p) => p.cards[1]), view.dealer[1], ...view.board].filter(Boolean).map((c) => c.id);
  if (order.length === 0) seen.current.clear();
  else if (!seen.current.has(order[0])) {
    delays.current = new Map(order.map((id, i) => [id, i * DEAL_STEP]));
    seen.current = new Set(order);
  }
  return delays.current;
}

/** Whether a card is one of the hand being shown off, once it's over: lit, or stepped back. */
const lit = (c: PublicCard, show: Set<string> | null) => (show ? (show.has(c.id) ? ' lit' : ' unlit') : '');

/** Someone else at the table: their name, two small cards, and what they've done or how they came out. */
function OtherSeat({ p, view, delays }: { p: UltimatePlayerView; view: UltimateView; delays: Map<string, number> }) {
  const riding = dealTotal(p.bets) + p.play;
  const over = view.phase === 'result' && p.inHand;
  const thinking = view.deciding && p.inHand && !p.decision;
  const what =
    over && p.lastNet !== null ? (
      <span class={`ul-did ${p.lastNet > 0 ? 'up' : p.lastNet < 0 ? 'down' : ''}`}>{p.lastNet === 0 ? 'Even' : money(p.lastNet, { sign: true })}</span>
    ) : p.decision ? (
      <span class="ul-did">{decisionLabel(p.decision)}</span>
    ) : thinking ? (
      <span class="ul-did thinking">Thinking</span>
    ) : view.phase === 'betting' && p.ready ? (
      <span class="ul-did">Ready</span>
    ) : (
      <span class="ul-did">{' '}</span>
    );
  return (
    <li class={`ul-seat${p.folded ? ' folded' : ''}${p.connected ? '' : ' away'}${thinking ? ' thinking' : ''}`} data-seat={p.seat} title={p.best ? `${p.name}: ${p.best.name}` : p.name}>
      <Portrait p={p} />
      <span class="ul-seat-cards">
        {p.cards.map((c, i) => (
          <PlayingCard key={c.id} card={c} style={{ '--i': i }} delay={delays.get(c.id) ?? 0} />
        ))}
      </span>
      <span class="ul-seat-text">
        <span class="ul-seat-name">
          <span class="rl-swatch" />
          <span class="ul-name">
            <NameIcon emoji={p.emoji} />
            {p.name}
          </span>
        </span>
        <span class="ul-seat-bet">{riding ? money(riding) : 'Sitting out'}</span>
        {what}
      </span>
    </li>
  );
}

/** One circle: its name, its chips, and once the hand is over, what it came to. */
function Circle({ spot, amount, line, onPlace, disabled }: { spot: Spot; amount: number; line?: Line; onPlace?: () => void; disabled: boolean }) {
  const came = line && (line.result === 'won' ? money(line.back - line.stake, { sign: true }) : line.result === 'push' ? 'Push' : 'Lost');
  return (
    <button
      type="button"
      class={`ul-circle ${spot}${line ? ` ${line.result}` : ''}${amount ? ' on' : ''}`}
      disabled={disabled || !onPlace}
      onClick={onPlace}
      aria-label={`${SPOT_NAMES[spot]}${amount ? `, ${money(amount)}` : ''}${came ? `, ${came}` : ''}`}
    >
      <span class="ul-ring">{amount ? <ChipStack amount={amount} size={34} max={4} /> : <span class="ul-circle-name">{SPOT_NAMES[spot]}</span>}</span>
      <span class="ul-circle-foot">{came ?? (amount ? `${SPOT_NAMES[spot]} ${money(amount)}` : ' ')}</span>
    </button>
  );
}

/** A paytable printed beside the felt on a wide screen, with the hand you made picked out. */
function Paytable({ title, note, pays, hit }: { title: string; note: string; pays: readonly Pay[]; hit: string | null }) {
  return (
    <div class="ul-pays">
      <h3>{title}</h3>
      <p>{note}</p>
      <dl>
        {pays.map((p) => (
          <div key={p.hand} class={p.hand === hit ? 'hit' : undefined}>
            <dt>{p.hand}</dt>
            <dd>{payLabel(p)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** What's said over the felt: whose move it is, or how the hand came out for you. */
function callOf(view: UltimateView, me: UltimatePlayerView | undefined, over: boolean): { text: string; mood?: 'up' | 'down' } {
  if (over && view.outcome) {
    const { name, qualifies } = view.outcome;
    const dealer = qualifies ? `Dealer has ${inWords(name)}` : "Dealer doesn't open. Antes push";
    if (!me?.inHand) return { text: dealer };
    if (me.folded) return { text: dealer, mood: 'down' };
    const play = me.lines.find((l) => l.spot === 'play')?.result;
    return { text: dealer, mood: play === 'won' ? 'up' : play === 'lost' ? 'down' : undefined };
  }
  switch (view.phase) {
    case 'betting':
      return { text: 'Place your bets' };
    case 'dealing':
      return { text: 'No more bets' };
    case 'preflop':
    case 'flop':
    case 'river':
      // Only while it's yours to answer. Once you've decided, it names the street.
      if (me?.inHand && !me.folded && !me.play && !me.decision) return { text: view.phase === 'river' ? 'Play, or fold' : 'Check, or raise' };
      return { text: { preflop: 'Before the flop', flop: 'The flop', river: 'The river' }[view.phase] };
    default:
      return { text: 'Showdown' };
  }
}

export function UltimateTable({
  view,
  me,
  mine,
  onPlace,
  canBet,
  reactions = [],
  onReact,
}: {
  view: UltimateView;
  /** Your player id, or null if you're watching. */
  me: string | null;
  /** Your Ante and Trips as you're placing them (ahead of the server's view while it catches up). */
  mine: Bets | null;
  onPlace: (bet: BetId) => void;
  /** Chips can go down: betting is open and you haven't pressed Deal. */
  canBet: boolean;
  reactions?: Reaction[];
  /** Send a reaction or a line of quick chat; without it, there are no buttons. */
  onReact?: (emoji: string) => void;
}) {
  const delays = useDealDelays(view);
  const you = view.players.find((p) => p.id === me);
  // The result waits a beat, so the last card is seen before it's called.
  const [over, setOver] = useState(false);
  const decided = view.phase === 'result';
  useEffect(() => {
    if (!decided) return setOver(false);
    const t = setTimeout(() => setOver(true), 250);
    return () => clearTimeout(t);
  }, [view.hand, decided]);

  const dealerUp = view.dealer.filter(isUp);
  const boardUp = view.board.filter(isUp);
  const yours = you?.cards.filter(isUp) ?? [];
  const holding: string | null = yours.length === 2 ? describeHand(yours as Card[], boardUp) : null;
  const made: HandRank | null = yours.length === 2 && boardUp.length >= 3 ? bestHand([...yours, ...boardUp]) : null;
  // The hand to show off: yours, unless the dealer beat it (or you weren't in).
  const lost = !you?.best || you.folded || you.lines.some((l) => l.spot === 'play' && l.result === 'lost');
  const show = over && view.outcome ? new Set(lost ? view.outcome.cards : you!.best!.cards) : null;
  const dealerWon = !!you?.inHand && lost;

  const bets = you ? (mine ?? you.bets) : {};
  const amount: Record<Spot, number> = { trips: bets.trips ?? 0, ante: bets.ante ?? 0, blind: bets.ante ?? 0, play: you?.play ?? 0 };
  const line = (spot: Spot) => (over ? you?.lines.find((l) => l.spot === spot) : undefined);
  const call = callOf(view, you, over);
  const word = over || (view.deciding && isStreet(view.phase) && !!you?.inHand && !you.decision);
  // On the paytables: the hand you've made so far, while it's still yours to win with.
  const hit = made && !you?.folded ? payName(made) : null;

  return (
    <section class="rl-table-area ul-table-area" aria-label={`Ultimate Poker table ${view.code}`}>
      <ul class="ul-seats" aria-label="Players">
        {view.players
          .filter((p) => p.id !== me)
          .map((p) => (
            <OtherSeat key={p.id} p={p} view={view} delays={delays} />
          ))}
      </ul>

      <div class="ul-board">
        <Paytable title="Blind" note="When you beat the dealer" pays={BLIND_PAYS} hit={hit} />
        <div class="ul-felt">
          <span class="ul-deck" aria-hidden="true">
            <span id="shoe-mouth" />
          </span>

          <div class="ul-dealer">
            <div class="ul-cards two">
              {view.dealer.map((c, i) => (
                <span key={c.id} class={`ul-slot${lit(c, show)}`}>
                  <PlayingCard card={c} style={{ '--i': i }} delay={delays.get(c.id) ?? 0} />
                </span>
              ))}
              {view.dealer.length === 0 && [0, 1].map((i) => <span key={i} class="ul-slot empty" />)}
            </div>
            <span class={`total-pill ul-pill${over && you?.inHand ? (dealerWon ? ' win' : ' lose') : ''}`}>
              {over && view.outcome ? view.outcome.name : dealerUp.length === 2 && boardUp.length === 5 ? bestHand([...dealerUp, ...boardUp]).name : 'Dealer'}
            </span>
          </div>

          <div class="ul-cards five" aria-label="Community cards">
            {view.board.map((c) => (
              <span key={c.id} class={`ul-slot${lit(c, show)}`}>
                <PlayingCard card={c} delay={delays.get(c.id) ?? 0} />
              </span>
            ))}
            {view.board.length === 0 && [0, 1, 2, 3, 4].map((i) => <span key={i} class="ul-slot empty" />)}
          </div>

          <p class="bc-call ul-call" aria-live="polite">
            <span key={`${view.hand}-${view.phase}-${over}`} class={word ? `bc-call-word${call.mood ? ` ${call.mood}` : ''}` : 'bc-call-quiet'}>
              {call.text}
            </span>
          </p>

          {you && (
            <div class={`ul-mine${you.folded ? ' folded' : ''}`}>
              <div class="ul-cards two">
                {you.cards.map((c, i) => (
                  <span key={c.id} class={`ul-slot${lit(c, show)}`}>
                    <PlayingCard card={c} style={{ '--i': i }} delay={delays.get(c.id) ?? 0} />
                  </span>
                ))}
                {you.cards.length === 0 && [0, 1].map((i) => <span key={i} class="ul-slot empty" />)}
              </div>
              <span class={`total-pill ul-pill${holding && view.phase !== 'dealing' ? '' : ' empty'}${over && you.inHand && !dealerWon ? ' win' : ''}${over && dealerWon ? ' lose' : ''}`}>
                {you.folded ? 'Folded' : (holding ?? ' ')}
              </span>
              <div class="ul-circles">
                {SPOTS.map((spot) => (
                  <Circle
                    key={spot}
                    spot={spot}
                    amount={amount[spot]}
                    line={line(spot)}
                    disabled={!canBet}
                    // The Blind matches the Ante, so either circle puts chips on both.
                    onPlace={spot === 'play' ? undefined : () => onPlace(spot === 'trips' ? 'trips' : 'ante')}
                  />
                ))}
              </div>
            </div>
          )}

          <div class="sv-corners ul-corners">
            <div class="corner-pair stacked">
              <HintButton />
              {onReact && <ChatButton onSay={onReact} />}
            </div>
            <div class="corner-pair stacked">
              <RulesButton />
              {onReact && <ReactButton onReact={onReact} />}
            </div>
          </div>
        </div>
        <Paytable title="Trips" note="Whatever the dealer has" pays={TRIPS_PAYS} hit={hit} />
        {/* Everyone's reactions rise over the middle of the table, with who sent them. */}
        <div class="rl-reaction-layer">
          {view.players.map((p) => (
            <Reactions key={p.id} list={reactions} playerId={p.id} label={p.id === me ? 'You' : p.name} />
          ))}
        </div>
      </div>
    </section>
  );
}
