import { RANK_VALUE, bestHand } from '../../shared/poker.ts';
import { startingRank } from '../../shared/pokerOdds.ts';
import { type Bets, type Decision, LIMITS, type Street, advise, worthFour, worthTwo } from '../../shared/ultimate.ts';
import type { Card } from '../../shared/types.ts';
import { randInt } from '../npc.ts';

/**
 * Ultimate Poker's house regulars (docs/npcs.md). Each decides from only their own two cards and
 * the community cards showing, as a person in their seat would. Coming and going is the shared
 * table's (server/table.ts).
 */

export type UltimateKind = 'book' | 'regular' | 'timid' | 'gambler' | 'trips';

export interface UltimateNpc {
  kind: UltimateKind;
  /** Their usual Ante, in dollars. */
  unit: number;
  /** Hands left before they get up and leave on their own. */
  staying: number;
  departing?: boolean;
}

const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];

/** Each kind's weight, usual Antes, and how often they add a Trips bet. */
const KINDS: { kind: UltimateKind; weight: number; unit: readonly number[]; trips: number }[] = [
  // Plays it by the book: the hints' advice, every time.
  { kind: 'book', weight: 3, unit: [10, 25, 50], trips: 0 },
  // Knows the good hands, but goes 3× as often as 4×, and hates folding a pair or an ace.
  { kind: 'regular', weight: 3, unit: [5, 10, 25], trips: 0.3 },
  // Waits for something big before raising, and folds too much.
  { kind: 'timid', weight: 2, unit: [5, 10], trips: 0 },
  // 4× with most hands, and never folds.
  { kind: 'gambler', weight: 2, unit: [10, 25], trips: 0.5 },
  // Here for the Trips bet, every hand.
  { kind: 'trips', weight: 1, unit: [5, 10], trips: 1 },
];

export function newUltimateNpc(): UltimateNpc {
  let r = Math.random() * KINDS.reduce((s, k) => s + k.weight, 0);
  const k = KINDS.find((x) => (r -= x.weight) < 0) ?? KINDS[0];
  return { kind: k.kind, unit: pick(k.unit), staying: randInt(8, 30) };
}

/** An NPC of a given kind, for tests. */
export function ultimateNpcOf(kind: UltimateKind, unit = 10): UltimateNpc {
  return { kind, unit, staying: 99 };
}

/** What a hand can cost them at most: Ante, Blind, a 4× raise and Trips. */
export const mostOnAHand = (npc: UltimateNpc) => npc.unit * 7;

/** What an NPC sits down with, or buys more with: 40 to 90 times their Ante, to the nearest $5. */
export const ultimateNpcBankroll = (npc: UltimateNpc) => Math.round((npc.unit * randInt(40, 90)) / 5) * 5;

/** Their bets for the coming hand. Empty to sit it out, as everyone does now and then. */
export function ultimateNpcBets(npc: UltimateNpc, bankroll: number): Bets {
  if (bankroll < mostOnAHand(npc) || Math.random() < 0.06) return {};
  const trips = Math.random() < KINDS.find((k) => k.kind === npc.kind)!.trips;
  return { ante: npc.unit, ...(trips ? { trips: Math.max(LIMITS.min, npc.kind === 'trips' ? npc.unit : 5) } : {}) };
}

const highest = (hole: readonly Card[]) => Math.max(...hole.map((c) => RANK_VALUE[c.rank]));

/** What they do on a street, always one the street allows. */
export function ultimateNpcDecides(npc: UltimateNpc, street: Street, hole: Card[], board: Card[]): Decision {
  const check: Decision = { do: 'check' };
  if (street === 'preflop') {
    switch (npc.kind) {
      case 'regular':
        return worthFour(hole) ? { do: 'raise', times: Math.random() < 0.5 ? 3 : 4 } : check;
      case 'timid':
        return startingRank(hole) < 0.06 ? { do: 'raise', times: 3 } : check;
      case 'gambler':
        return startingRank(hole) < 0.7 ? { do: 'raise', times: 4 } : check;
      default:
        return worthFour(hole) ? { do: 'raise', times: 4 } : check;
    }
  }
  if (street === 'flop') {
    const category = bestHand([...hole, ...board]).category;
    const go = npc.kind === 'timid' ? category !== 'High card' && category !== 'Pair' : npc.kind === 'gambler' ? category !== 'High card' || !!worthTwo(hole, board) : !!worthTwo(hole, board);
    return go ? { do: 'raise', times: 2 } : check;
  }
  const play: Decision = { do: 'raise', times: 1 };
  const fold: Decision = { do: 'fold' };
  const pairOfTheirs = hole[0].rank === hole[1].rank || hole.some((c) => board.some((b) => b.rank === c.rank));
  const made = !['High card', 'Pair'].includes(bestHand([...hole, ...board]).category);
  switch (npc.kind) {
    case 'gambler':
      return play;
    case 'regular':
      return pairOfTheirs || made || highest(hole) === 14 ? play : fold;
    case 'timid':
      return pairOfTheirs ? play : fold;
    default: {
      const { do: what, times } = advise('river', hole, board);
      return { do: what, times };
    }
  }
}

/** How long they think, in ms: longer at the river, where it's play or fold. */
export const ultimateThinkMs = (street: Street) => 700 + Math.random() * (street === 'river' ? 2_800 : 1_900);
