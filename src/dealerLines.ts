import type { BlackjackView, PublicCard } from '../shared/types.ts';

/** What the dealer has seen of the table, to tell what's new. */
export interface Seen {
  round: number;
  phase: BlackjackView['phase'];
  /** Cards in front of the dealer. */
  dealer: number;
  bust: boolean;
  /** Everyone's hands, by id, with what's on each. */
  bets: Map<string, number>;
  naturals: number;
  busts: number;
  surrenders: number;
  /** Whose turn it is. */
  turn: string | null;
}

export function see(table: BlackjackView): Seen {
  const hands = table.players.flatMap((p) => p.hands);
  const count = (status: string) => hands.filter((h) => h.status === status).length;
  return {
    round: table.round,
    phase: table.phase,
    dealer: table.dealer.cards.length,
    bust: (table.dealer.total ?? 0) > 21,
    bets: new Map(hands.map((h) => [h.id, h.bet])),
    naturals: count('blackjack'),
    busts: count('bust'),
    surrenders: count('surrendered'),
    turn: table.turn?.playerId ?? null,
  };
}

const called = (card: PublicCard | undefined) => (card && 'rank' in card ? card.rank.toLowerCase() : null);

/** How often he wishes everyone luck instead of closing the bets, in rounds. */
const LUCK = 5;

/** How long before the bets close he gives the last call, in ms (sound.ts keeps the time). */
export const LAST_CALL = 5_000;

/**
 * The blackjack dealer's lines for what has just happened, in the order to say them: names from
 * docs/dealer-voice-script.md. One without a recording yet is passed over (sound.ts, which also
 * says `welcome` and `last-call`). Whatever was missed while away isn't called out late.
 */
export function dealerLines(was: Seen, table: BlackjackView, me: string | null = null): string[] {
  const now = see(table);
  if (now.phase === 'betting') return was.phase === 'betting' ? [] : ['bets'];
  if (now.round === was.round + 1 && now.phase === 'dealing' && !now.dealer) {
    if (table.shoe.shuffledRound === now.round) return ['shuffle'];
    // Straight from the last round, with everyone's bets already down, there were none to close.
    if (was.phase !== 'betting') return [];
    return [now.round % LUCK ? 'bets-closed' : 'good-luck'];
  }
  if (now.round !== was.round) return [];

  const { cards, blackjack } = table.dealer;
  const up = called(cards[0]);
  const lines: string[] = [];

  // The deal: his up card once the hole card is down, then any blackjacks, his own included.
  if (now.phase === 'dealing' && was.dealer === 1 && now.dealer === 2) lines.push(`shows-${up}`);
  if (was.phase === 'dealing' && now.naturals > was.naturals) lines.push('player-blackjack');
  if (now.phase === 'insurance' && was.phase === 'dealing') lines.push('insurance');
  if (was.phase === 'dealing' || was.phase === 'insurance') {
    if (now.phase === 'dealer' && blackjack) lines.push('dealer-blackjack');
    else if (was.phase === 'insurance' && now.phase !== 'insurance') lines.push('insurance-closed');
    if (now.phase === 'playing' && ['10', 'j', 'q', 'k', 'a'].includes(up ?? '')) lines.push('no-blackjack');
  }

  // The players' hands.
  if (was.phase === 'playing') {
    if (now.bets.size > was.bets.size) lines.push('split');
    if ([...now.bets].some(([id, bet]) => bet > (was.bets.get(id) ?? bet))) lines.push('double');
    if (now.surrenders > was.surrenders) lines.push('surrender');
    if (now.busts > was.busts) lines.push('player-bust');
    // Only when you've been waiting on someone else.
    if (me && now.turn === me && was.turn && was.turn !== me) lines.push('your-move');
  }

  // His own.
  if (now.dealer > 2 && now.dealer === was.dealer + 1) lines.push(`card-${called(cards[now.dealer - 1])}`);
  if (now.bust && !was.bust) lines.push('dealer-bust');
  if (now.phase === 'settling' && was.phase === 'dealer') {
    const hands = table.players.flatMap((p) => p.hands);
    // What he finished on matters only to a hand still standing against it.
    if (!now.bust && !blackjack && hands.some((h) => h.status === 'stood' || h.status === 'doubled')) lines.push(`dealer-${table.dealer.total}`);
    if (blackjack && table.players.some((p) => p.insurance)) lines.push('insurance-pays');
    const came = (outcome: string) => hands.some((h) => h.outcome === outcome);
    if (came('win') || came('blackjack')) lines.push('winners');
    else if (came('push')) lines.push('push');
    else if (came('lose')) lines.push('house-wins');
  }
  return lines;
}
