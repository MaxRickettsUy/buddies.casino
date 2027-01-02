import type { BlackjackView, PublicCard } from '../shared/types.ts';

/** What the dealer has seen of the table, to tell what's new. */
export interface Seen {
  round: number;
  phase: BlackjackView['phase'];
  /** Cards in front of the dealer. */
  dealer: number;
  bust: boolean;
  naturals: number;
  /** The hands that have bust, by id. */
  busted: Set<string>;
  /** Whose turn it is. */
  turn: string | null;
}

export function see(table: BlackjackView): Seen {
  const hands = table.players.flatMap((p) => p.hands);
  return {
    round: table.round,
    phase: table.phase,
    dealer: table.dealer.cards.length,
    bust: (table.dealer.total ?? 0) > 21,
    naturals: hands.filter((h) => h.status === 'blackjack').length,
    busted: new Set(hands.filter((h) => h.status === 'bust').map((h) => h.id)),
    turn: table.turn?.playerId ?? null,
  };
}

/** Lines in the script, and recorded, that he doesn't say. Their recordings aren't fetched. */
export const UNSAID = /^(card-.+|bets-closed|insurance-closed|double|split|surrender|winners|push|house-wins)$/;

const called = (card: PublicCard | undefined) => (card && 'rank' in card ? card.rank.toLowerCase() : null);

/** How often he wishes everyone luck as the bets close, in rounds. */
const LUCK = 5;

/** How long before the bets close he gives the last call, in ms (sound.ts keeps the time). */
export const LAST_CALL = 5_000;

/**
 * The blackjack dealer's lines for what has just happened, in the order to say them: names from
 * docs/dealer-voice-script.md. One without a recording yet is passed over (sound.ts, which also
 * says `welcome` and `last-call`). Whatever was missed while away isn't called out late.
 *
 * He says what matters to your own hand and leaves the rest to the table, which shows it: calling
 * every card drawn, every move and every result had him talking nearly half the time.
 */
export function dealerLines(was: Seen, table: BlackjackView, me: string | null = null): string[] {
  const now = see(table);
  if (now.phase === 'betting') return was.phase === 'betting' ? [] : ['bets'];
  if (now.round === was.round + 1 && now.phase === 'dealing' && !now.dealer) {
    if (table.shoe.shuffledRound === now.round) return ['shuffle'];
    return now.round % LUCK ? [] : ['good-luck'];
  }
  if (now.round !== was.round) return [];

  const { cards, blackjack } = table.dealer;
  const mine = table.players.find((p) => p.id === me)?.hands ?? [];
  const lines: string[] = [];

  // The deal: his up card once the hole card is down, then any blackjacks, his own included.
  if (now.phase === 'dealing' && was.dealer === 1 && now.dealer === 2) lines.push(`shows-${called(cards[0])}`);
  if (was.phase === 'dealing' && now.naturals > was.naturals) lines.push('player-blackjack');
  if (now.phase === 'insurance' && was.phase === 'dealing') lines.push('insurance');
  if ((was.phase === 'dealing' || was.phase === 'insurance') && now.phase === 'dealer' && blackjack) lines.push('dealer-blackjack');
  // Only once insurance has raised the question: under a ten, the hand simply goes on.
  if (was.phase === 'insurance' && now.phase === 'playing') lines.push('no-blackjack');

  // Your hand.
  if (was.phase === 'playing') {
    if (mine.some((h) => h.status === 'bust' && !was.busted.has(h.id))) lines.push('player-bust');
    // Only when you've been waiting on someone else.
    if (me && now.turn === me && was.turn && was.turn !== me) lines.push('your-move');
  }

  // His own.
  if (now.bust && !was.bust) lines.push('dealer-bust');
  if (now.phase === 'settling' && was.phase === 'dealer') {
    // What he finished on matters only if you're still standing against it.
    if (!now.bust && !blackjack && mine.some((h) => h.status === 'stood' || h.status === 'doubled')) lines.push(`dealer-${table.dealer.total}`);
    if (blackjack && table.players.some((p) => p.id === me && p.insurance)) lines.push('insurance-pays');
  }
  return lines;
}
