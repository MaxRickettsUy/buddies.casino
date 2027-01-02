import { randomInt } from 'node:crypto';
import { BETS, FLAVOURS, type FizzSpin, type Fizzes, type FizzbeardView, emptied } from '../../shared/fizzbeard.ts';
import { noteObjectives } from '../objectives.ts';
import { Jackpot } from '../slots/jackpot.ts';
import { GameError, Table, type Seat } from '../table.ts';
import type { Wallets } from '../wallets.ts';
import { type Roll, spin } from './spin.ts';

interface Machine extends Seat {
  last: FizzSpin | null;
  lastSerial: number;
}

export interface FizzbeardSnapshot {
  game: 'fizzbeard';
  code: string;
  look: string | null;
  public: boolean;
  players: Pick<Machine, 'token' | 'id' | 'name' | 'seat' | 'last' | 'lastSerial'>[];
}

const seats = 6;

/** What's in a wallet's balls. Saves from before the small ones have only the big one's. */
const fizzIn = (ball?: Partial<Fizzes>): Fizzes => ({ mini: ball?.mini ?? 0, minor: ball?.minor ?? 0, fizz: ball?.fizz ?? 0 });

/**
 * Six machines side by side, each spun on its own. A spin settles whole before anything moves on
 * screen. The balls and any free spins are the wallet's, so both follow you to another table.
 */
export class FizzbeardRoom extends Table<Machine, never> {
  readonly game = 'fizzbeard';

  constructor(code: string, private readonly onChange: (room: FizzbeardRoom) => void, wallets: Wallets,
    look: string | null = null, private readonly roll: Roll = (n) => randomInt(n),
    private readonly jackpot: Jackpot = new Jackpot()) {
    super(code, wallets, { seats, npcs: false, npcBankroll: 0 }, look);
  }

  protected get betweenHands() { return true; }
  protected newPlayer(seat: Seat): Machine { return { ...seat, last: null, lastSerial: 0 }; }
  protected newNpc(): never { throw new Error('Only people play slots.'); }
  protected vacate(p: Machine) { p.last = null; }
  protected leaveMidHand() {}
  protected changed() { this.onChange(this); }
  stakedFor() { return 0; }

  play(token: string, bet: number, serial: number, free: boolean) {
    const p = this.seated(token);
    const w = p.wallet;
    const stats = w.games?.fizzbeard ?? { spins: 0, freeSpins: 0, bonuses: 0, won: 0, biggestWin: 0, net: 0 };
    const ball = w.brewball;
    // A stale tap or a retry is refused. A free spin that arrives late must never cost a bet.
    if (serial !== stats.spins + stats.freeSpins || free !== !!ball?.bonus)
      throw new GameError('That spin is already settled. Refresh to see the latest result.');
    if (!BETS.includes(bet) || (ball?.bonus && ball.bonus.bet !== bet)) throw new GameError('Choose a valid slot bet.');
    const cost = free ? 0 : bet;
    if (w.bankroll < cost) throw new GameError("You don't have enough for that bet.");

    const result = spin(bet, ball?.bonus ?? null, fizzIn(ball), this.roll);
    // Paid on top of the round, so it doesn't use up what the free spins it sets off can pay.
    const jackpot = free ? 0 : this.jackpot.spin(bet, p.name);
    if (jackpot) {
      result.jackpot = jackpot;
      result.paid += jackpot;
      result.total += jackpot;
    }
    p.last = result;
    p.lastSerial = serial + 1;
    w.brewball = { ...emptied(result), ...(result.bonus && { bonus: result.bonus }) };
    w.bankroll += result.paid - cost;
    w.games ??= {};
    w.games.fizzbeard = stats;
    stats.net += result.paid - cost;
    this.wallets.house.settled('fizzbeard', cost, result.paid - cost);
    if (free) stats.freeSpins++;
    else stats.spins++;
    // Happy Hours only: they count the flavours too (view).
    if (result.over.includes('fizz')) stats.bonuses++;
    if (jackpot) stats.biggestWin = Math.max(stats.biggestWin, result.paid - cost);
    const over = !result.bonus;
    if (over) {
      if (result.total > bet) stats.won++;
      stats.biggestWin = Math.max(stats.biggestWin, result.total - bet);
    }
    // The daily objectives say "at slots", and this is one.
    noteObjectives(w, [
      ...(!free ? (['slots.spin'] as const) : []),
      ...(!free && result.bonus ? (['slots.bonus'] as const) : []),
      ...(over && result.total > bet ? (['slots.ahead'] as const) : []),
    ]);
    w.lastSeen = Date.now();
    w.stats.peak = Math.max(w.stats.peak, w.bankroll);
    w.history.push(w.bankroll);
    if (w.history.length > 80) w.history.splice(0, w.history.length - 80);
    this.emit();
  }

  view(): FizzbeardView {
    return {
      game: this.game, code: this.code, seats, deadline: null, now: Date.now(), waiting: [],
      public: this.isPublic, theme: this.dressedIn, secret: !!this.theme, nets: this.sessionNets(),
      jackpot: this.jackpot.view(),
      players: this.seatedPlayers().map((p) => {
        const stats = p.wallet.games?.fizzbeard;
        const serial = (stats?.spins ?? 0) + (stats?.freeSpins ?? 0);
        const bonus = p.wallet.brewball?.bonus ?? null;
        return {
          id: p.id, name: p.name, emoji: p.wallet.emoji ?? null, seat: p.seat!, npc: false,
          connected: p.sockets > 0, bank: p.wallet.bankroll, last: serial === p.lastSerial ? p.last : null,
          serial, bonus, fizz: fizzIn(p.wallet.brewball),
          // A Happy Hour drinks the flavour that ran over; the next is poured after it.
          flavour: ((stats?.bonuses ?? 0) - (bonus && !bonus.fit ? 1 : 0)) % FLAVOURS.length,
        };
      }),
    };
  }

  snapshot(): FizzbeardSnapshot {
    return {
      game: this.game, code: this.code, look: this.look, public: this.isPublic,
      players: this.seatedPlayers().map(({ token, id, name, seat, last, lastSerial }) => ({ token, id, name, seat, last, lastSerial })),
    };
  }

  static restore(saved: FizzbeardSnapshot, onChange: (room: FizzbeardRoom) => void, wallets: Wallets, jackpot: Jackpot = new Jackpot()) {
    const room = new FizzbeardRoom(saved.code, onChange, wallets, saved.look, undefined, jackpot);
    room.isPublic = saved.public && !room.theme;
    for (const p of saved.players) {
      room.players.set(p.token, { ...p, wallet: wallets.get(p.token), sockets: 0, inRound: false,
        leaving: false, npc: null, waitingForSeat: false, awaySince: Date.now() });
    }
    return room;
  }
}
