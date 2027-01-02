import { CATEGORIES, type HandRank, bestHand } from '../../shared/poker.ts';
import {
  BOARD_UP,
  type Bets,
  type Decision,
  type Line,
  type Stakes,
  type Street,
  type UltimateMove,
  type UltimatePhase,
  type UltimatePlayerView,
  type UltimateView,
  allowed,
  betsProblem,
  dealTime,
  dealTotal,
  isStreet,
  payName,
  qualifies,
  settle,
  stakesTotal,
} from '../../shared/ultimate.ts';
import type { Card, PublicCard, UltimateStats } from '../../shared/types.ts';
import { Shoe } from '../cards.ts';
import { npcName } from '../npc.ts';
import { noteObjectives } from '../objectives.ts';
import { NPC_BANKROLL } from '../rules.ts';
import { GameError, NO_TIMERS, type Seat, Table, type Vacate } from '../table.ts';
import type { Wallet, Wallets } from '../wallets.ts';
import { type UltimateNpc, mostOnAHand, newUltimateNpc, ultimateNpcBankroll, ultimateNpcBets, ultimateNpcDecides, ultimateThinkMs } from './npc.ts';

/**
 * An Ultimate Poker table (docs/ultimate-plan.md): six seats, each playing their own two cards and
 * the same five community cards against the dealer. Betting opens and closes as at baccarat. Then
 * everyone decides at once on each street, rather than in turn, and the next cards turn as soon as
 * the last of them has.
 *
 * Every card is dealt at the start of the hand, but a view only carries one once that viewer may
 * see it: your own at once, the board street by street, the dealer's and everyone else's at the
 * showdown.
 *
 * Money: the Ante, Blind and Trips leave your bankroll at the deal and a raise as you make it; what
 * they bring back lands at the result. A hand cut off by a restart is refunded (stakedFor).
 */

const SEATS = 6;
const HISTORY = 80;

export const TIMING = {
  betCountdown: 20_000, // from betting opening (or the first chips after a quiet clock) to the deal
  decide: 25_000, // everyone's time to decide on a street
  away: 6_000, // ...when only people who've dropped out are still to decide
  closed: 600, // the last decision made, before the next cards turn
  turned: 800, // the street's cards turning, before decisions open
  runout: 1_500, // between streets when nobody is left to decide
  showdown: 1_100, // everyone's cards over, before the dealer's
  dealer: 1_500, // the dealer's cards over, before the result
  result: 8_000, // paid out, before betting opens again
};

export interface UltimatePlayer extends Seat {
  npc: UltimateNpc | null;
  /** Going down in the circles, while betting is open. */
  bets: Bets;
  /** Riding the hand, from the deal until it's settled. */
  riding: Bets;
  play: number;
  folded: boolean;
  /** Their latest decision, and the street it was made on. */
  decision: (Decision & { street: Street }) | null;
  cards: Card[];
  best: HandRank | null;
  lines: Line[];
  ready: boolean;
  lastBets: Bets | null;
  lastNet: number | null;
}

/** What survives a restart: who sat where, and the hand count. */
export interface UltimateSnapshot {
  game: 'ultimate';
  code: string;
  look?: string | null;
  public: boolean;
  hand: number;
  players: { token: string; id: string; name: string; seat: number | null }[];
}

export const ultimateStats = (w: Wallet): UltimateStats => {
  w.games ??= {};
  return (w.games.ultimate ??= { hands: 0, won: 0, bigHands: 0, biggestWin: 0, net: 0 });
};

/** What the table deals from: a fresh deck each hand, or a test's stacked one. */
export type UltimateDeck = Pick<Shoe, 'draw'>;

const stakesOf = (p: UltimatePlayer): Stakes => ({ ante: p.riding.ante ?? 0, trips: p.riding.trips ?? 0, play: p.play, folded: p.folded });
const idsOf = (h: HandRank) => ({ name: h.name, cards: h.cards.map((c) => c.id) });

export class UltimateRoom extends Table<UltimatePlayer, UltimateNpc> {
  readonly game = 'ultimate' as const;
  phase: UltimatePhase = 'betting';
  hand = 0;
  private deciding = false;
  private dealer: Card[] = [];
  private board: Card[] = [];
  /** Community cards turned up so far. */
  private boardUp = 0;
  private playersUp = false;
  private dealerUp = false;
  private outcome: HandRank | null = null;
  /** The clock ran out with no person's chips down: it waits for some before starting again. */
  private quiet = false;
  private thinking = new Set<NodeJS.Timeout>();

  constructor(
    code: string,
    private readonly onChange: (room: UltimateRoom) => void,
    wallets: Wallets,
    opts: { look?: string | null; npcs?: boolean } = {},
    private readonly newDeck: () => UltimateDeck = () => new Shoe(1),
  ) {
    super(code, wallets, { seats: SEATS, npcBankroll: NPC_BANKROLL, npcs: opts.npcs }, opts.look ?? null);
  }

  // ─── The shared table's hooks (server/table.ts) ────────────────────────

  protected get betweenHands() {
    return this.phase === 'betting';
  }

  protected newPlayer(seat: Seat & { npc: UltimateNpc | null }): UltimatePlayer {
    return { ...seat, bets: {}, riding: {}, play: 0, folded: false, decision: null, cards: [], best: null, lines: [], ready: false, lastBets: null, lastNet: null };
  }

  protected newNpc(taken: Set<string>) {
    return { name: npcName(taken), npc: newUltimateNpc() };
  }

  protected npcBankroll(npc: UltimateNpc) {
    return ultimateNpcBankroll(npc);
  }

  protected vacate(p: UltimatePlayer, why: Vacate) {
    p.ready = false;
    // Someone bumped from their seat finds their chips where they left them when they're back.
    if (why !== 'bumped') p.bets = {};
  }

  /** Leaving folds a hand you haven't raised on, so nobody waits for you. A raise rides, and is paid. */
  protected leaveMidHand(p: UltimatePlayer) {
    p.leaving = true;
    p.ready = false;
    if (this.phase !== 'showdown' && this.phase !== 'result' && !p.play && !p.folded) {
      p.folded = true;
      p.decision = null;
      this.closeIfDecided();
    }
  }

  protected onAway() {
    this.maybeDeal();
    this.hurryAway();
  }

  protected onConnect() {
    this.maybeDeal();
  }

  protected onSeated() {
    this.npcBets();
    this.maybeDeal();
  }

  protected onSeatsChanged() {
    this.maybeDeal();
  }

  protected changed() {
    this.onChange(this);
  }

  // ─── Betting ───────────────────────────────────────────────────────────

  /** Your Ante and Trips, in place of what you had down. */
  setBets(token: string, bets: unknown) {
    const p = this.seated(token);
    if (this.phase !== 'betting') throw new GameError('No more bets: the cards are out.');
    const problem = betsProblem(bets, p.wallet.bankroll);
    if (problem) throw new GameError(problem);
    p.bets = { ...(bets as Bets) };
    if (!p.bets.ante) p.ready = false;
    this.maybeDeal();
    this.emit();
  }

  setReady(token: string, ready: boolean) {
    const p = this.seated(token);
    if (this.phase !== 'betting') throw new GameError('The cards are already out.');
    if (ready && !p.bets.ante) throw new GameError('Put down an Ante first.');
    p.ready = ready;
    this.maybeDeal();
    this.emit();
  }

  /** A ready player doesn't wait out the clock; everyone with an Ante down is dealt in. */
  dealNow(token: string) {
    const p = this.seated(token);
    if (this.phase !== 'betting' || !this.deadline) return;
    if (!p.ready) throw new GameError('Put down an Ante and press Deal first.');
    this.startDeal();
    this.emit();
  }

  private maybeDeal(): void {
    if (this.phase !== 'betting') return;
    const people = this.seatedPlayers().filter((p) => !p.npc);
    // Everyone here has pressed Deal: no need to wait. (NPCs bet as soon as betting opens, but
    // the cards only come out for a person.)
    if (people.some((p) => p.ready) && people.every((p) => p.ready || p.sockets === 0)) return this.startDeal();
    if (!people.some((p) => p.sockets > 0)) return this.clearTimer();
    if (people.some((p) => p.bets.ante)) this.quiet = false;
    if (!this.deadline && !this.quiet && !NO_TIMERS) this.setDeadline(TIMING.betCountdown, () => this.clockRanOut());
  }

  /** Time's up: the cards come out for every Ante down, or the clock waits for someone to bet. */
  private clockRanOut() {
    if (this.seatedPlayers().some((p) => !p.npc && p.bets.ante)) this.startDeal();
    else this.quiet = true;
  }

  // ─── The hand ──────────────────────────────────────────────────────────

  /** Everyone dealt into this hand, in seat order. */
  private playing() {
    return this.seatedPlayers().filter((p) => p.inRound);
  }

  private startDeal(): void {
    if (this.phase !== 'betting') return;
    this.clearTimer();
    const bettors: UltimatePlayer[] = [];
    for (const p of this.seatedPlayers()) {
      p.inRound = false;
      p.lines = [];
      if (!p.bets.ante) continue;
      // Their bankroll moved since they placed them (another table, say): those bets come off.
      if (betsProblem(p.bets, p.wallet.bankroll)) {
        p.bets = {};
        p.ready = false;
      } else bettors.push(p);
    }
    // Only a person's Ante brings the cards out.
    if (!bettors.some((p) => !p.npc)) return this.maybeDeal();
    this.hand++;
    this.phase = 'dealing';
    this.boardUp = 0;
    this.playersUp = false;
    this.dealerUp = false;
    this.outcome = null;
    for (const p of bettors) {
      p.ready = false;
      p.inRound = true;
      p.riding = p.bets;
      p.bets = {};
      p.wallet.bankroll -= dealTotal(p.riding);
      p.play = 0;
      p.folded = false;
      p.decision = null;
      p.best = null;
      p.lastBets = { ...p.riding };
      p.lastNet = null;
    }
    // One card each round the table, the dealer last, twice; then the board.
    const deck = this.newDeck();
    const first = bettors.map(() => deck.draw());
    const dealerFirst = deck.draw();
    bettors.forEach((p, i) => (p.cards = [first[i], deck.draw()]));
    this.dealer = [dealerFirst, deck.draw()];
    this.board = Array.from({ length: 5 }, () => deck.draw());
    this.setDeadline(dealTime(bettors.length), () => this.openStreet('preflop'));
  }

  /** Dealt in, and still with a choice to make on this street. */
  private undecided() {
    if (!isStreet(this.phase)) return [];
    return this.playing().filter((p) => !p.folded && !p.play && p.decision?.street !== this.phase);
  }

  /** The street's cards are showing: everyone who hasn't raised or folded decides, all at once. */
  private openStreet(street: Street) {
    this.phase = street;
    if (this.undecided().length === 0) {
      this.setDeadline(TIMING.runout, () => this.nextStreet());
      return;
    }
    this.deciding = true;
    this.startClock();
    this.hurryAway();
    for (const p of this.undecided()) {
      if (!p.npc) continue;
      const t = setTimeout(() => {
        this.thinking.delete(t);
        if (!this.deciding || this.phase !== street || !this.undecided().includes(p)) return;
        this.decide(p, ultimateNpcDecides(p.npc!, street, p.cards, this.board.slice(0, this.boardUp)));
        this.emit();
      }, ultimateThinkMs(street));
      this.thinking.add(t);
    }
  }

  private startClock() {
    this.setDeadline(TIMING.decide, () => {
      // Inspecting the UI: a person is never forced, so the clock starts over.
      if (NO_TIMERS && this.undecided().some((p) => !p.npc)) return this.startClock();
      this.timeUp();
    });
  }

  /** Whoever hasn't decided checks, or folds at the river: the house never raises with your money. */
  private timeUp() {
    for (const p of this.undecided()) this.decide(p, { do: this.phase === 'river' ? 'fold' : 'check' });
  }

  /** Only people who've dropped out are still to decide: they get a few seconds to come back, no more. */
  private hurryAway() {
    if (!this.deciding || NO_TIMERS) return;
    const left = this.undecided();
    if (left.length === 0 || !left.every((p) => !p.npc && p.sockets === 0)) return;
    if (this.deadline && this.deadline - Date.now() <= TIMING.away) return;
    this.setDeadline(TIMING.away, () => this.timeUp());
  }

  /** A person's decision, for the street they saw when they made it. */
  act(token: string, move: Extract<UltimateMove, { kind: 'act' }>) {
    const p = this.seated(token);
    // A press that crossed with the next cards, or a second one: nothing to do.
    if (!this.deciding || move.street !== this.phase || !this.undecided().includes(p)) return;
    const d: Decision = move.do === 'raise' ? { do: 'raise', times: Number(move.times) } : { do: move.do };
    if (!allowed(this.phase, d)) throw new GameError("You can't do that here.");
    this.decide(p, d);
    this.emit();
  }

  private decide(p: UltimatePlayer, d: Decision) {
    if (!isStreet(this.phase)) return;
    if (d.do === 'raise') {
      const amount = (p.riding.ante ?? 0) * d.times!;
      if (amount > p.wallet.bankroll) throw new GameError("You don't have enough in your bankroll for that.");
      p.wallet.bankroll -= amount;
      p.play = amount;
    } else if (d.do === 'fold') p.folded = true;
    p.decision = { ...d, street: this.phase };
    this.closeIfDecided();
    this.hurryAway();
  }

  private closeIfDecided() {
    if (!this.deciding || this.undecided().length) return;
    this.deciding = false;
    this.stopThinking();
    this.setDeadline(TIMING.closed, () => this.nextStreet());
  }

  /** The next cards turn, then decisions open on them; after the river, the showdown. */
  private nextStreet() {
    if (this.phase === 'river') return this.showdown();
    const next: Street = this.phase === 'preflop' ? 'flop' : 'river';
    this.phase = next;
    this.boardUp = BOARD_UP[next];
    this.setDeadline(TIMING.turned, () => this.openStreet(next));
  }

  private showdown() {
    this.phase = 'showdown';
    this.playersUp = true;
    this.setDeadline(TIMING.showdown, () => {
      this.dealerUp = true;
      this.setDeadline(TIMING.dealer, () => this.payOut());
    });
  }

  private payOut() {
    const dealer = bestHand([...this.dealer, ...this.board]);
    this.outcome = dealer;
    this.phase = 'result';
    for (const p of this.playing()) {
      const mine = bestHand([...p.cards, ...this.board]);
      const staked = stakesTotal(stakesOf(p));
      const { back, lines, beat } = settle(stakesOf(p), mine, dealer);
      const net = back - staked;
      p.best = mine;
      p.lines = lines;
      p.lastNet = net;
      p.wallet.bankroll += back;
      if (p.npc) p.npc.staying--;
      else {
        const s = ultimateStats(p.wallet);
        s.hands++;
        if (beat === 'won') s.won++;
        if (!p.folded && ['Full house', 'Four of a kind', 'Straight flush', 'Royal flush'].includes(payName(mine))) s.bigHands++;
        s.biggestWin = Math.max(s.biggestWin, net);
        s.net += net;
        this.wallets.house.settled('ultimate', staked, net);
        const flush = beat === 'won' && CATEGORIES.indexOf(mine.category) >= CATEGORIES.indexOf('Flush');
        noteObjectives(p.wallet, ['ultimate.hand', ...(beat === 'won' ? (['ultimate.win'] as const) : []), ...(flush ? (['ultimate.flushWin'] as const) : [])]);
      }
      p.wallet.lastSeen = Date.now();
      p.wallet.stats.peak = Math.max(p.wallet.stats.peak, p.wallet.bankroll);
      p.wallet.history.push(p.wallet.bankroll);
      if (p.wallet.history.length > HISTORY) p.wallet.history.splice(0, p.wallet.history.length - HISTORY);
    }
    this.setDeadline(TIMING.result, () => this.openBetting());
  }

  private openBetting() {
    this.clearTimer();
    this.phase = 'betting';
    this.quiet = false;
    this.dealer = [];
    this.board = [];
    this.boardUp = 0;
    this.playersUp = false;
    this.dealerUp = false;
    this.outcome = null;
    for (const p of this.players.values()) {
      p.riding = {};
      p.play = 0;
      p.folded = false;
      p.decision = null;
      p.cards = [];
      p.best = null;
      p.inRound = false;
      p.ready = false;
      if (p.leaving) {
        p.seat = null;
        p.leaving = false;
        p.bets = {};
      }
      if (betsProblem(p.bets, p.wallet.bankroll)) p.bets = {};
    }
    this.seatWaiting();
    this.manageNpcs(!this.seatedPlayers().some((p) => p.npc));
    this.npcBets();
    this.maybeDeal();
  }

  // ─── NPCs ──────────────────────────────────────────────────────────────

  /** Every seated NPC antes for the coming hand (or sits it out), buying more if low. */
  private npcBets() {
    if (this.phase !== 'betting') return;
    for (const p of this.seatedPlayers()) {
      if (!p.npc || p.ready) continue;
      if (p.wallet.bankroll < mostOnAHand(p.npc)) {
        p.wallet.bankroll += ultimateNpcBankroll(p.npc);
        p.wallet.history.push(p.wallet.bankroll);
      }
      p.bets = ultimateNpcBets(p.npc, p.wallet.bankroll);
      p.ready = !!p.bets.ante;
      if (!p.ready) p.lastNet = null;
    }
  }

  private stopThinking() {
    for (const t of this.thinking) clearTimeout(t);
    this.thinking.clear();
  }

  destroy() {
    this.stopThinking();
    super.destroy();
  }

  // ─── Views ─────────────────────────────────────────────────────────────

  /** The table as one player sees it: their own cards, and only what's been turned over of the rest. */
  view(viewer: string | null = null): UltimateView {
    const show = (cards: Card[], up: (i: number) => boolean): PublicCard[] => cards.map((c, i) => (up(i) ? c : { id: c.id, hidden: true as const }));
    return {
      game: 'ultimate',
      code: this.code,
      phase: this.phase,
      hand: this.hand,
      deciding: this.deciding,
      players: this.seatedPlayers().map((p) => this.playerView(p, p.token === viewer, show)),
      dealer: show(this.dealer, () => this.dealerUp),
      board: show(this.board, (i) => i < this.boardUp),
      outcome: this.outcome && { ...idsOf(this.outcome), qualifies: qualifies(this.outcome) },
      seats: SEATS,
      // Only the clocks people play against; the pauses between cards aren't counted down.
      deadline: this.phase === 'betting' || this.deciding ? this.deadline : null,
      now: Date.now(),
      waiting: [...this.players.values()].filter((p) => p.waitingForSeat).map((p) => ({ id: p.id, name: p.name })),
      public: this.isPublic,
      theme: this.dressedIn,
      secret: !!this.theme,
      nets: this.sessionNets(),
    };
  }

  private playerView(p: UltimatePlayer, mine: boolean, show: (cards: Card[], up: (i: number) => boolean) => PublicCard[]): UltimatePlayerView {
    // A folded hand stays face down, unless its Trips bet won: then everyone sees why.
    const tripsWon = p.lines.some((l) => l.spot === 'trips' && l.result === 'won');
    const up = mine || (this.playersUp && (!p.folded || (this.phase === 'result' && tripsWon)));
    const { street, ...decision } = p.decision ?? { street: null, do: 'check' as const };
    // A check is only for its own street; a raise or a fold stands for the hand.
    const current = p.decision && (p.play > 0 || p.folded || street === this.phase) ? decision : null;
    return {
      id: p.id,
      name: p.name,
      emoji: p.wallet.emoji ?? null,
      npc: !!p.npc,
      seat: p.seat!,
      connected: !!p.npc || p.sockets > 0,
      bank: p.wallet.bankroll,
      bets: this.phase === 'betting' ? { ...p.bets } : { ...p.riding },
      play: p.play,
      folded: p.folded,
      decision: p.folded ? { do: 'fold' } : current,
      inHand: p.inRound,
      ready: p.ready,
      cards: show(p.cards, () => up),
      best: this.phase === 'result' && up && p.best ? idsOf(p.best) : null,
      lines: this.phase === 'result' ? p.lines : [],
      lastBets: p.lastBets,
      lastNet: p.lastNet,
    };
  }

  /** Money this token has on a hand not yet paid: refunded if the server restarts. */
  stakedFor(token: string) {
    const p = this.players.get(token);
    if (!p || !p.inRound || this.phase === 'betting' || this.phase === 'result') return 0;
    return stakesTotal(stakesOf(p));
  }

  snapshot(): UltimateSnapshot {
    return {
      game: 'ultimate',
      code: this.code,
      look: this.look,
      public: this.isPublic,
      hand: this.hand,
      // NPCs aren't saved: new ones wander in when people come back.
      players: [...this.players.values()].filter((p) => !p.npc).map((p) => ({ token: p.token, id: p.id, name: p.name, seat: p.seat })),
    };
  }

  static restore(s: UltimateSnapshot, onChange: (room: UltimateRoom) => void, wallets: Wallets): UltimateRoom {
    const room = new UltimateRoom(s.code, onChange, wallets, { look: s.look ?? null });
    room.hand = s.hand;
    room.isPublic = room.theme ? false : s.public;
    for (const q of s.players) {
      const p = room.newPlayer({
        token: q.token,
        id: q.id,
        name: q.name,
        seat: q.seat,
        wallet: wallets.get(q.token),
        sockets: 0,
        inRound: false,
        leaving: false,
        npc: null,
        waitingForSeat: false,
        // Back after a restart: away until they reconnect, so an empty seat is freed in time.
        awaySince: Date.now(),
      });
      room.players.set(q.token, p);
    }
    return room;
  }
}
