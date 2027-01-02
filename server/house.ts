import { type HouseDay, type HouseGame, type HouseTally, type HouseView, HOUSE_GAMES } from '../shared/types.ts';
import { dayOf } from './days.ts';

/**
 * What the house earns: every bet people settle against it, added up by game and by day. It's kept
 * apart from the wallets, so it outlives the ones that are forgotten. Hold'em isn't in it, since the
 * house takes no cut of the pots, and nor are NPCs, whose money isn't real even here.
 *
 * Play from before the record began is known only as a total for each game, worked out once from the
 * wallets (Wallets.houseSoFar). What was bet back then was never saved.
 */

/** The house's day turns over at midnight here, whatever the players' own time zones. */
export const HOUSE_TZ = 'America/New_York';

/** The most days sent to the page; every day is kept in the save. */
const DAYS_SHOWN = 30;

/** A game's day as saved: what the house earned (less than nothing if it lost), then what was bet. */
type SavedTally = [earned: number, bet: number];

export interface HouseSnapshot {
  /** The day the record began. */
  since: string;
  /** What each game had earned before that. */
  before: Partial<Record<HouseGame, number>>;
  /** Each day anyone played, by date, and each game played that day. */
  days: Record<string, Partial<Record<HouseGame, SavedTally>>>;
}

const sum = (tallies: Iterable<HouseTally>): HouseTally => {
  const total = { earned: 0, bet: 0 };
  for (const t of tallies) {
    total.earned += t.earned;
    total.bet += t.bet;
  }
  return total;
};

const isAmount = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n);

export class House {
  private since: string;
  private before: HouseSnapshot['before'] = {};
  private days: HouseSnapshot['days'] = {};

  constructor(now = Date.now()) {
    this.since = dayOf(now, HOUSE_TZ);
  }

  /** A person's bets settled: `bet` is what they had on them, and `net` what they came out ahead (or behind). */
  settled(game: HouseGame, bet: number, net: number, now = Date.now()) {
    if (bet === 0 && net === 0) return;
    const day = (this.days[dayOf(now, HOUSE_TZ)] ??= {});
    const [earned, already] = day[game] ?? [0, 0];
    day[game] = [earned - net, already + bet];
  }

  /** Starts the record from what each game had earned before there was one. */
  begin(before: HouseSnapshot['before'], now = Date.now()) {
    this.since = dayOf(now, HOUSE_TZ);
    this.before = { ...before };
    this.days = {};
  }

  snapshot(): HouseSnapshot {
    return { since: this.since, before: this.before, days: this.days };
  }

  /** Takes back a saved record. False, changing nothing, if there isn't a good one: see begin. */
  restore(saved: unknown): boolean {
    const s = saved as HouseSnapshot | null | undefined;
    if (!s || typeof s !== 'object' || typeof s.since !== 'string' || !s.before || !s.days) return false;
    this.since = s.since;
    this.before = {};
    this.days = {};
    for (const g of HOUSE_GAMES) if (isAmount(s.before[g])) this.before[g] = s.before[g];
    for (const [day, games] of Object.entries(s.days)) {
      const kept: HouseSnapshot['days'][string] = {};
      for (const g of HOUSE_GAMES) {
        const t = games?.[g];
        if (Array.isArray(t) && isAmount(t[0]) && isAmount(t[1])) kept[g] = [t[0], t[1]];
      }
      this.days[day] = kept;
    }
    return true;
  }

  /** For GET /api/house: all time by game, best earner first, and the latest days, newest first. */
  view(now = Date.now()): HouseView {
    const days = Object.entries(this.days)
      .sort(([a], [b]) => (a < b ? 1 : -1))
      .map(([day, saved]): HouseDay => {
        const games: HouseDay['games'] = {};
        for (const g of HOUSE_GAMES) if (saved[g]) games[g] = { earned: saved[g][0], bet: saved[g][1] };
        return { day, ...sum(Object.values(games)), games };
      });
    const recorded = sum(days);
    const games = HOUSE_GAMES.map((game) => ({
      game,
      earned: (this.before[game] ?? 0) + sum(days.flatMap((d) => d.games[game] ?? [])).earned,
    })).sort((a, b) => b.earned - a.earned);
    return {
      since: this.since,
      today: dayOf(now, HOUSE_TZ),
      earned: games.reduce((n, g) => n + g.earned, 0),
      recorded,
      games,
      days: days.slice(0, DAYS_SHOWN),
    };
  }
}
