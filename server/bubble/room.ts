import { randomInt } from 'node:crypto';
import { BETS, type BubbleRoll, type BubbleView, type Dice, betTotal, betsProblem, emptyFelt, removable, settle } from '../../shared/bubble.ts';
import { decided, tidy } from '../../shared/craps.ts';
import { noteObjectives } from '../objectives.ts';
import { GameError, Table, type Seat } from '../table.ts';
import { type Wallets, feltOf } from '../wallets.ts';

interface Machine extends Seat {
  last: BubbleRoll | null;
  lastSerial: number;
}

export interface BubbleSnapshot {
  game: 'bubble';
  code: string;
  look: string | null;
  public: boolean;
  players: Pick<Machine, 'token' | 'id' | 'name' | 'seat' | 'last' | 'lastSerial'>[];
}

const seats = 6;
const RECENT = 20;
const freshStats = () => ({ rolls: 0, won: 0, points: 0, lucky: 0, biggestWin: 0, net: 0 });

/**
 * Six bubble craps machines side by side, each rolled on its own. A roll settles whole before the
 * dice move on screen. The felt is the wallet's, money and all, so a point in play follows you to
 * another machine and a restart costs nobody anything.
 */
export class BubbleRoom extends Table<Machine, never> {
  readonly game = 'bubble';

  constructor(code: string, private readonly onChange: (room: BubbleRoom) => void, wallets: Wallets,
    look: string | null = null, private readonly roll: () => Dice = () => [randomInt(6) + 1, randomInt(6) + 1]) {
    super(code, wallets, { seats, npcs: false, npcBankroll: 0 }, look);
  }

  protected get betweenHands() { return true; }
  protected newPlayer(seat: Seat): Machine { return { ...seat, last: null, lastSerial: 0 }; }
  protected newNpc(): never { throw new Error('Only people play the machines.'); }
  protected leaveMidHand() {}
  protected changed() { this.onChange(this); }
  /** Nothing to add: the felt is counted with the wallet (holdings). */
  stakedFor() { return 0; }

  /** Leaving takes down what can come down; a point's bets wait on the felt for you. */
  protected vacate(p: Machine) {
    p.last = null;
    const felt = p.wallet.bubble;
    if (!felt) return;
    const off = removable(felt);
    // Odds on a Come bet come back with the rest, and their bets stay.
    p.wallet.bankroll += betTotal(off);
    felt.bets = Object.fromEntries(Object.entries(felt.bets).filter(([id]) => !(id in off)));
  }

  /** Rolls the dice with the felt's bets changed to `next`. All of it happens, or none. */
  play(token: string, serial: unknown, next: unknown) {
    const p = this.seated(token);
    const w = p.wallet;
    const stats = w.games?.bubble ?? freshStats();
    if (serial !== stats.rolls) throw new GameError('That roll is already settled. Refresh to see the latest result.');
    const felt = w.bubble ?? { ...emptyFelt(), recent: [] };
    const problem = betsProblem(felt, next, w.bankroll);
    if (problem) throw new GameError(problem);
    const bets = tidy(next as Record<string, number>);
    if (!betTotal(bets)) throw new GameError('Put a bet down first.');
    w.bankroll -= betTotal(bets) - betTotal(felt.bets);
    w.lastSeen = Date.now();
    const { point, hits, recent } = felt;
    const { roll, after } = settle({ point, hits, bets }, this.roll());
    w.bubble = { ...after, recent: [roll.dice, ...recent].slice(0, RECENT) };
    w.bankroll += roll.back;
    w.games ??= {};
    w.games.bubble = stats;
    stats.rolls++;
    stats.net += roll.net;
    this.wallets.house.settled('bubble', decided(roll.outcomes), roll.net);
    if (roll.net > 0) stats.won++;
    stats.biggestWin = Math.max(stats.biggestWin, roll.net);
    const won = (id: string) => roll.outcomes.some((o) => o.bet === id && o.outcome === 'win');
    if (point && won('pass')) stats.points++;
    stats.lucky += ['low', 'all', 'high'].filter(won).length;
    const hardways = roll.outcomes.filter((o) => BETS.get(o.bet)?.kind === 'hard' && o.outcome === 'win').map(() => 'bubble.hardway' as const);
    const had = w.bankroll;
    noteObjectives(w, ['bubble.roll', ...(point && won('pass') ? (['bubble.passPoint'] as const) : []), ...hardways]);
    if (w.bankroll > had) roll.reward = w.bankroll - had;
    p.last = roll;
    p.lastSerial = stats.rolls;
    const held = w.bankroll + (w.onTables ?? 0) + feltOf(w);
    w.stats.peak = Math.max(w.stats.peak, held);
    w.history.push(held);
    if (w.history.length > 80) w.history.splice(0, w.history.length - 80);
    this.emit();
  }

  view(): BubbleView {
    return {
      game: this.game, code: this.code, seats, deadline: null, now: Date.now(), waiting: [],
      public: this.isPublic, theme: this.dressedIn, secret: !!this.theme, nets: this.sessionNets(),
      players: this.seatedPlayers().map((p) => {
        const { point, bets, hits, recent } = p.wallet.bubble ?? { ...emptyFelt(), recent: [] };
        const serial = p.wallet.games?.bubble?.rolls ?? 0;
        return {
          id: p.id, name: p.name, emoji: p.wallet.emoji ?? null, seat: p.seat!, npc: false, connected: p.sockets > 0,
          bank: p.wallet.bankroll, serial, point, bets, hits, recent, last: serial === p.lastSerial ? p.last : null,
        };
      }),
    };
  }

  snapshot(): BubbleSnapshot {
    return {
      game: this.game, code: this.code, look: this.look, public: this.isPublic,
      players: this.seatedPlayers().map(({ token, id, name, seat, last, lastSerial }) => ({ token, id, name, seat, last, lastSerial })),
    };
  }

  static restore(saved: BubbleSnapshot, onChange: (room: BubbleRoom) => void, wallets: Wallets) {
    const room = new BubbleRoom(saved.code, onChange, wallets, saved.look);
    room.isPublic = saved.public && !room.theme;
    for (const p of saved.players) {
      room.players.set(p.token, { ...p, wallet: wallets.get(p.token), sockets: 0, inRound: false,
        leaving: false, npc: null, waitingForSeat: false, awaySince: Date.now() });
    }
    return room;
  }
}
