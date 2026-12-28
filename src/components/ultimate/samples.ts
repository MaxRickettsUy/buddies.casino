import { bestHand } from '../../../shared/poker.ts';
import { BOARD_UP, type Bets, type Decision, type UltimatePhase, type UltimatePlayerView, type UltimateView, isStreet, qualifies, settle, stakesTotal } from '../../../shared/ultimate.ts';
import type { Card, PublicCard, Rank, Suit } from '../../../shared/types.ts';

/** Sample Ultimate Poker hands, for the preview (/ultimate-preview) and the stories: one hand, at any point in it. */

const card = (id: string, s: string): Card => ({ id, rank: s.slice(0, -1) as Rank, suit: s.slice(-1) as Suit });
const two = (id: string, s: string) => s.split(' ').map((c, i) => card(`${id}${i}`, c));

export type Ending = 'win' | 'lose' | 'no-open' | 'fold';
export const ENDINGS: Record<Ending, string> = { win: 'A flush', lose: 'The dealer wins', 'no-open': "Dealer doesn't open", fold: 'You fold' };

const HANDS: Record<Ending, { mine: string; dealer: string; board: string }> = {
  win: { mine: 'AH 9H', dealer: 'KS KD', board: '4H 10H QC 2H 7S' },
  lose: { mine: 'JS JD', dealer: 'QH 8C', board: '4H 10H QC 2S 7S' },
  'no-open': { mine: '10S 9D', dealer: 'AS 6C', board: '4H 10H QC 2S 7S' },
  fold: { mine: '8D 3C', dealer: 'QH 8C', board: '4H 10H QC 2S 7S' },
};

const OTHERS: { seat: number; name: string; emoji: string | null; npc: boolean; cards: string; bets: Bets; play: number; at: UltimatePhase }[] = [
  { seat: 0, name: 'Rosa', emoji: null, npc: true, cards: 'AS JC', bets: { ante: 25 }, play: 4, at: 'preflop' },
  { seat: 1, name: 'Lou', emoji: '🌵', npc: false, cards: 'QD 9C', bets: { ante: 10, trips: 5 }, play: 2, at: 'flop' },
  { seat: 3, name: 'Priya', emoji: null, npc: true, cards: '5C 3S', bets: { ante: 5 }, play: 0, at: 'river' },
  { seat: 4, name: 'Dmitri', emoji: '🎩', npc: false, cards: '7D 6D', bets: { ante: 50 }, play: 1, at: 'river' },
  { seat: 5, name: 'June', emoji: '🍀', npc: true, cards: '4S 4C', bets: { ante: 10, trips: 10 }, play: 3, at: 'preflop' },
];

const ORDER: UltimatePhase[] = ['betting', 'dealing', 'preflop', 'flop', 'river', 'showdown', 'result'];

export function sampleUltimate(phase: UltimatePhase, ending: Ending = 'win', players = 4, theme: string | null = null, mine: Bets = { ante: 25, trips: 5 }): UltimateView {
  const h = HANDS[ending];
  const at = ORDER.indexOf(phase);
  const dealt = at >= 1;
  const board = h.board.split(' ').map((c, i) => card(`b${i}`, c));
  const dealer = two('d', h.dealer);
  const dealerHand = bestHand([...dealer, ...board]);
  const shown = isStreet(phase) ? BOARD_UP[phase] : at >= 5 ? 5 : 0;
  const show = (cards: Card[], up: (i: number) => boolean): PublicCard[] => (dealt ? cards.map((c, i) => (up(i) ? c : { id: c.id, hidden: true as const })) : []);

  const player = (seat: number, name: string, emoji: string | null, npc: boolean, hole: string, bets: Bets, times: number, acts: UltimatePhase): UltimatePlayerView => {
    const me = name === 'You';
    const cards = two(`s${seat}-`, hole);
    // They've made their one move once its street has passed (or straight away, if it isn't you).
    const moved = dealt && (at > ORDER.indexOf(acts) || (at === ORDER.indexOf(acts) && !me));
    const folded = moved && times === 0;
    const play = moved ? times * (bets.ante ?? 0) : 0;
    const best = bestHand([...cards, ...board]);
    const stakes = { ante: bets.ante ?? 0, trips: bets.trips ?? 0, play, folded };
    const res = phase === 'result' ? settle(stakes, best, dealerHand) : null;
    const decision: Decision | null = !dealt ? null : moved ? (folded ? { do: 'fold' } : { do: 'raise', times }) : !me && isStreet(phase) && seat % 2 ? { do: 'check' } : null;
    const up = me || (at >= 5 && !folded);
    return {
      id: me ? 'me' : `p${seat}`,
      name,
      emoji,
      npc,
      seat,
      connected: true,
      bank: 1_000,
      bets,
      play,
      folded,
      decision,
      inHand: dealt,
      ready: !dealt && !me,
      cards: show(cards, () => up),
      best: res && up ? { name: best.name, cards: best.cards.map((c) => c.id) } : null,
      lines: res?.lines ?? [],
      lastBets: { ante: 25 },
      lastNet: res ? res.back - stakesTotal(stakes) : null,
    };
  };

  const you = player(2, 'You', null, false, h.mine, mine, ending === 'fold' ? 0 : ending === 'win' ? 4 : 1, ending === 'win' ? 'preflop' : 'river');
  return {
    game: 'ultimate',
    code: 'DUEL',
    phase,
    hand: 7,
    deciding: isStreet(phase),
    players: [...OTHERS.slice(0, Math.max(0, players - 1)).map((o) => player(o.seat, o.name, o.emoji, o.npc, o.cards, o.bets, o.play, o.at)), you].sort((a, b) => a.seat - b.seat),
    dealer: show(dealer, () => at >= 5),
    board: show(board, (i) => i < shown),
    outcome: phase === 'result' ? { name: dealerHand.name, cards: dealerHand.cards.map((c) => c.id), qualifies: qualifies(dealerHand) } : null,
    seats: 6,
    deadline: phase === 'betting' || isStreet(phase) ? Date.now() + 20_000 : null,
    now: Date.now(),
    waiting: [],
    public: true,
    theme,
    secret: false,
    nets: { me: 0 },
  };
}
