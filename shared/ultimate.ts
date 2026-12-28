import { type HandRank, RANK_VALUE, bestHand, categoryOf, scoreHand } from './poker.ts';
import type { Card, PublicCard, TableCommon } from './types.ts';

/**
 * Ultimate Poker (docs/ultimate-plan.md): Hold'em against the dealer rather than each other. You
 * put down an Ante and a Blind of the same size, see your two cards, and get one chance to raise:
 * 3 or 4 times your Ante before the flop, twice after it, or once at the river, where it's that or
 * fold. Shared so the browser shows exactly the rules, payouts and hints the server uses.
 */

// ─── The bets ──────────────────────────────────────────────────────────────

/** What you choose before the cards: the Ante (the Blind always matches it) and the Trips side bet. */
export interface Bets {
  ante?: number;
  trips?: number;
}
export type BetId = keyof Bets;

/** The four circles in front of you. The Blind follows the Ante, and Play is your raise. */
export type Spot = 'trips' | 'ante' | 'blind' | 'play';
export const SPOTS: readonly Spot[] = ['trips', 'ante', 'blind', 'play'];
export const SPOT_NAMES: Record<Spot, string> = { trips: 'Trips', ante: 'Ante', blind: 'Blind', play: 'Play' };

export const LIMITS = { min: 5, maxAnte: 500, maxTrips: 500 } as const;
const maxOf = (id: BetId) => (id === 'ante' ? LIMITS.maxAnte : LIMITS.maxTrips);

/** What leaves your bankroll at the deal: the Ante, the Blind and Trips. */
export const dealTotal = (b: Bets) => (b.ante ?? 0) * 2 + (b.trips ?? 0);

/** What a hand takes: the bets at the deal, and one more Ante so you can always play at the river. */
export const needed = (b: Bets) => (b.ante ?? 0) * 3 + (b.trips ?? 0);

const dollars = (n: number) => `$${n.toLocaleString('en-US')}`;

/** Why a set of bets can't go down, or null if it can. No bets at all is fine: you're sitting out. */
export function betsProblem(bets: unknown, funds: number): string | null {
  if (!bets || typeof bets !== 'object' || Array.isArray(bets)) return "Those bets don't make sense.";
  for (const [id, amount] of Object.entries(bets)) {
    if (id !== 'ante' && id !== 'trips') return "That isn't a bet at this table.";
    const name = SPOT_NAMES[id];
    if (typeof amount !== 'number' || !Number.isInteger(amount) || amount <= 0) return 'Bets are whole dollars.';
    if (amount < LIMITS.min) return `${name} is at least ${dollars(LIMITS.min)}.`;
    if (amount > maxOf(id)) return `${name} is at most ${dollars(maxOf(id))}.`;
  }
  const b = bets as Bets;
  if (b.trips && !b.ante) return 'Trips goes with an Ante: put one down first.';
  if (needed(b) > funds) return `You'd need ${dollars(needed(b))}: those bets, and one more Ante to play your hand.`;
  return null;
}

/** `bets` with `chip` dollars more on one circle, within its limits. The same bets if nothing more fits. */
export function addChip(bets: Bets, id: BetId, chip: number): Bets {
  const now = bets[id] ?? 0;
  const next = Math.min(maxOf(id), Math.max(LIMITS.min, now + chip));
  return next === now ? bets : { ...bets, [id]: next };
}

/** `bets` with a circle cleared. Trips can't stay down without an Ante. */
export function clearSpot(bets: Bets, id: BetId): Bets {
  if (id === 'ante') return {};
  const { trips: _, ...rest } = bets;
  return rest;
}

export function doubleBets(b: Bets): Bets {
  return { ...(b.ante ? { ante: b.ante * 2 } : {}), ...(b.trips ? { trips: b.trips * 2 } : {}) };
}

// ─── What the hands pay ────────────────────────────────────────────────────

/** A hand on a paytable: `win` for every `per` staked. */
export interface Pay {
  hand: string;
  win: number;
  per: number;
}

/** The Blind, when you beat the dealer. A win with less than a straight pushes. */
export const BLIND_PAYS: readonly Pay[] = [
  { hand: 'Royal flush', win: 500, per: 1 },
  { hand: 'Straight flush', win: 50, per: 1 },
  { hand: 'Four of a kind', win: 10, per: 1 },
  { hand: 'Full house', win: 3, per: 1 },
  { hand: 'Flush', win: 3, per: 2 },
  { hand: 'Straight', win: 1, per: 1 },
];

/** Trips, on your own hand, whatever the dealer has. */
export const TRIPS_PAYS: readonly Pay[] = [
  { hand: 'Royal flush', win: 50, per: 1 },
  { hand: 'Straight flush', win: 40, per: 1 },
  { hand: 'Four of a kind', win: 30, per: 1 },
  { hand: 'Full house', win: 8, per: 1 },
  { hand: 'Flush', win: 7, per: 1 },
  { hand: 'Straight', win: 4, per: 1 },
  { hand: 'Three of a kind', win: 3, per: 1 },
];

export const payLabel = (p: Pay) => `${p.win} to ${p.per}`;

/** A hand's name on the paytables: its category, with the royal flush apart. */
export const payName = (h: Pick<HandRank, 'category' | 'name'>) => (h.name === 'Royal flush' ? 'Royal flush' : h.category);

const payFor = (table: readonly Pay[], h: Pick<HandRank, 'category' | 'name'>) => table.find((p) => p.hand === payName(h));

/** What a stake wins on a paytable. An odd Blind's 3 to 2 rounds up to the dollar. */
const winOn = (p: Pay, stake: number) => Math.ceil((stake * p.win) / p.per);

/** The dealer needs a pair or better to open. Short of that, the Ante comes back whoever wins. */
export const qualifies = (dealer: Pick<HandRank, 'category'>) => dealer.category !== 'High card';

/** Everything one player has on a hand. */
export interface Stakes {
  ante: number;
  trips: number;
  play: number;
  folded: boolean;
}

/** One circle, settled: what it brought back, stake included. */
export interface Line {
  spot: Spot;
  stake: number;
  result: 'won' | 'push' | 'lost';
  back: number;
}

export const stakesTotal = (s: Stakes) => s.ante * 2 + s.trips + s.play;

/**
 * Settles a player's circles. Folding gives up the Ante and Blind; Trips rides on your hand
 * whatever you or the dealer do.
 */
export function settle(s: Stakes, mine: Pick<HandRank, 'score' | 'category' | 'name'>, dealer: Pick<HandRank, 'score' | 'category'>): { back: number; lines: Line[]; beat: 'won' | 'push' | 'lost' } {
  const lines: Line[] = [];
  const add = (spot: Spot, stake: number, result: Line['result'], win = stake) => {
    if (stake > 0) lines.push({ spot, stake, result, back: result === 'won' ? stake + win : result === 'push' ? stake : 0 });
  };
  const beat = s.folded || mine.score < dealer.score ? 'lost' : mine.score > dealer.score ? 'won' : 'push';
  const trips = payFor(TRIPS_PAYS, mine);
  add('trips', s.trips, trips ? 'won' : 'lost', trips ? winOn(trips, s.trips) : 0);
  add('ante', s.ante, !s.folded && !qualifies(dealer) ? 'push' : beat);
  const blind = payFor(BLIND_PAYS, mine);
  add('blind', s.ante, beat === 'won' && !blind ? 'push' : beat, blind ? winOn(blind, s.ante) : 0);
  add('play', s.play, beat);
  return { back: lines.reduce((n, l) => n + l.back, 0), lines, beat };
}

// ─── The hand ──────────────────────────────────────────────────────────────

/** The three times you can act, and what a raise can be at each, as times your Ante. */
export type Street = 'preflop' | 'flop' | 'river';
export const RAISES: Record<Street, readonly number[]> = { preflop: [4, 3], flop: [2], river: [1] };

/** Community cards showing on each street. */
export const BOARD_UP: Record<Street, number> = { preflop: 0, flop: 3, river: 5 };

export type Do = 'check' | 'raise' | 'fold';

/** A decision: check (before the river), raise by so many Antes, or fold (at the river). */
export interface Decision {
  do: Do;
  times?: number;
}

/** Whether a decision is one the street allows. */
export function allowed(street: Street, d: Decision): boolean {
  if (d.do === 'raise') return RAISES[street].includes(d.times ?? 0);
  return d.do === (street === 'river' ? 'fold' : 'check');
}

/*
 * The deal's pace: a card at a time round the table twice, the dealer last, then five community
 * cards face down across the middle. The table draws it at this pace, and the server opens the
 * first decision once the last card has landed.
 */
export const DEAL_STEP = 110;
const DEAL_FLIGHT = 460;
export const dealTime = (players: number) => (2 * (players + 1) + 4) * DEAL_STEP + DEAL_FLIGHT;

// ─── Hints ─────────────────────────────────────────────────────────────────

export interface Advice extends Decision {
  /** Why, in a few words. */
  why: string;
}

/** Starting hands worth the full 4×: any pair but twos, any ace, and the better kings, queens and jacks. */
export function worthFour(hole: readonly Card[]): boolean {
  const [hi, lo] = hole.map((c) => RANK_VALUE[c.rank]).sort((a, b) => b - a);
  const suited = hole[0].suit === hole[1].suit;
  if (hi === lo) return hi >= 3;
  if (hi === 14) return true;
  if (hi === 13) return suited || lo >= 5;
  if (hi === 12) return lo >= (suited ? 6 : 8);
  if (hi === 11) return lo >= (suited ? 8 : 10);
  return false;
}

/** Why a flop is worth 2×, or null if it isn't. */
export function worthTwo(hole: readonly Card[], flop: readonly Card[]): string | null {
  const best = bestHand([...hole, ...flop]);
  if (best.category !== 'High card' && best.category !== 'Pair') return best.name;
  if (best.category === 'Pair') {
    const [a, b] = hole;
    const paired = hole.some((c) => flop.some((f) => f.rank === c.rank)) || a.rank === b.rank;
    // Pocket twos are the one pair of your own that isn't worth it.
    if (paired && !(a.rank === '2' && b.rank === '2')) return best.name;
  }
  const four = hole.some((c) => RANK_VALUE[c.rank] >= 10 && [...hole, ...flop].filter((x) => x.suit === c.suit).length === 4);
  return four ? 'Four to a flush' : null;
}

const DECK: Card[] = (['S', 'H', 'D', 'C'] as const).flatMap((suit) =>
  (Object.keys(RANK_VALUE) as Card['rank'][]).map((rank) => ({ id: `${rank}${suit}`, rank, suit })),
);

/**
 * At the river nothing's left to come but the dealer's two cards, so every one of the 990 hands
 * they could have is counted: how often you win or tie, and what playing is worth in Antes
 * (Ante, Blind and Play together; folding is always -2).
 */
export function riverOdds(hole: readonly Card[], board: readonly Card[]): { win: number; tie: number; value: number } {
  const key = (c: Card) => `${c.rank}${c.suit}`;
  const known = new Set([...hole, ...board].map(key));
  const rest = DECK.filter((c) => !known.has(c.id));
  const mine = bestHand([...hole, ...board]);
  let [n, win, tie, value] = [0, 0, 0, 0];
  for (let i = 0; i < rest.length; i++) {
    for (let j = i + 1; j < rest.length; j++) {
      const score = scoreHand([rest[i], rest[j], ...board]);
      const s = settle({ ante: 2, trips: 0, play: 2, folded: false }, mine, { score, category: categoryOf(score) });
      n++;
      if (s.beat === 'won') win++;
      else if (s.beat === 'push') tie++;
      value += (s.back - 6) / 2;
    }
  }
  return { win: win / n, tie: tie / n, value: value / n };
}

const FOLDED = -2;

/** What sound play does with what you can see. At the river it's exact; before it, the usual short rules. */
export function advise(street: Street, hole: readonly Card[], board: readonly Card[]): Advice {
  if (street === 'preflop')
    return worthFour(hole) ? { do: 'raise', times: 4, why: 'A strong start. Raise 4×.' } : { do: 'check', why: 'Not worth 4× yet. Check.' };
  if (street === 'flop') {
    const made = worthTwo(hole, board);
    return made ? { do: 'raise', times: 2, why: `${made}. Raise 2×.` } : { do: 'check', why: 'Nothing yet. Check.' };
  }
  const odds = riverOdds(hole, board);
  const chance = `You beat the dealer ${Math.round(odds.win * 100)}% of the time`;
  if (odds.value > FOLDED) return { do: 'raise', times: 1, why: `${chance}. Play 1×.` };
  return { do: 'fold', why: `${chance}. Fold.` };
}

// ─── What the browser is shown ─────────────────────────────────────────────

/**
 * Betting: Antes going down. Dealing: every card out, the board and the dealer's face down. Then
 * the three streets, the showdown as cards turn over, and the result once it's paid.
 */
export type UltimatePhase = 'betting' | 'dealing' | Street | 'showdown' | 'result';

export const isStreet = (p: UltimatePhase): p is Street => p === 'preflop' || p === 'flop' || p === 'river';

export interface UltimatePlayerView {
  id: string;
  name: string;
  emoji: string | null;
  npc: boolean;
  seat: number;
  connected: boolean;
  bank: number;
  /** Their Ante and Trips: being placed while betting, riding the hand after. */
  bets: Bets;
  /** Their raise, once they've made it. */
  play: number;
  folded: boolean;
  /** What they've done on this street, or their raise from an earlier one. Null while they think. */
  decision: Decision | null;
  /** Dealt into this hand. */
  inHand: boolean;
  /** Pressed Deal, and in for the next hand. */
  ready: boolean;
  /** Two cards once dealt: face down unless they're yours, or turned over at the showdown. */
  cards: PublicCard[];
  /** Their best five, once their cards have been turned over and the hand is decided. */
  best: { name: string; cards: string[] } | null;
  lines: Line[];
  lastBets: Bets | null;
  lastNet: number | null;
}

export interface UltimateView extends TableCommon {
  game: 'ultimate';
  phase: UltimatePhase;
  hand: number;
  /** Decisions are open: the street's cards are showing and someone is still thinking. */
  deciding: boolean;
  players: UltimatePlayerView[];
  dealer: PublicCard[];
  /** The five community cards, from the deal: face down until their street. */
  board: PublicCard[];
  /** The dealer's hand, only once it's decided. */
  outcome: { name: string; cards: string[]; qualifies: boolean } | null;
  seats: number;
}

/** A move at an Ultimate Poker table, as the client sends it. */
export type UltimateMove =
  /** Your Ante and Trips, both of them: replaces what you had down. */
  | { kind: 'bets'; bets: Bets }
  /** In (or out) for the next hand with what you have down. */
  | { kind: 'ready'; ready: boolean }
  /** You're ready: don't wait out the countdown. */
  | { kind: 'now' }
  /** Your decision, and the street it's for, so a late press never lands on the next one. */
  | { kind: 'act'; street: Street; do: Do; times?: number };

export const isUp = (c: PublicCard): c is Card => !('hidden' in c);

/** A hand's name in a sentence: "a pair of kings", "a flush, ace high", "three sevens", "ace high". */
export function inWords(name: string): string {
  const said = name[0].toLowerCase() + name.slice(1);
  return /^(pair|straight|flush|full house|royal)/.test(said) ? `a ${said}` : said;
}

/** A decision as a seat shows it: "Checked", "Raised 4×", "Folded". */
export function decisionLabel(d: Decision): string {
  return d.do === 'raise' ? (d.times === 1 ? 'Played 1×' : `Raised ${d.times}×`) : d.do === 'check' ? 'Checked' : 'Folded';
}
