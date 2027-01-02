import { ChevronDown } from 'lucide-preact';
import { useEffect, useState } from 'preact/hooks';
import { type HouseGame, type HouseView, HOUSE_GAMES } from '../../shared/types.ts';
import { money } from '../format.ts';
import { GAMES, LobbyLinks } from './Lobby.tsx';
import { BackToTable, PageBar } from './PageBar.tsx';
import { Stat } from './Stats.tsx';

const nameOf = (game: HouseGame) => GAMES.find((g) => g.game === game)!.name;
const BY_NAME = [...HOUSE_GAMES].sort((a, b) => nameOf(a).localeCompare(nameOf(b)));
const tone = (n: number) => (n > 0 ? ' up' : n < 0 ? ' down' : '');

/** A date like 2027-01-01, as that day everywhere: it's the house's day, not the browser's. */
const date = (day: string, weekday = false) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', ...(weekday && { weekday: 'short' }) });

/** What it earned for each $100 bet: −$1.25, say. */
const kept = ({ earned, bet }: { earned: number; bet: number }) => (bet > 0 ? money(Math.round((earned / bet) * 10_000) / 100) : '–');

/** /house: what the house has earned, all time by game and day by day, refreshed every half minute. */
export function HousePage() {
  const [house, setHouse] = useState<HouseView | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Which game the days are for: all of them, or one.
  const [game, setGame] = useState<HouseGame | 'all'>('all');

  useEffect(() => {
    document.title = 'The house | buddies.casino';
    const load = async () => {
      try {
        const res = await fetch('/api/house');
        const body = await res.json();
        if (!res.ok) throw new Error(body.error ?? "Could not load the house's record.");
        setHouse(body as HouseView);
        setError(null);
      } catch (e) {
        setError((e as Error).message || "Could not load the house's record.");
      }
    };
    void load();
    const t = setInterval(load, 30_000);
    return () => clearInterval(t);
  }, []);

  const days = house?.days.flatMap((d) => {
    const t = game === 'all' ? d : d.games[game];
    return t ? [{ day: d.day, earned: t.earned, bet: t.bet }] : [];
  });
  const today = house?.days.find((d) => d.day === house.today)?.earned ?? 0;

  return (
    <>
      <PageBar home="wordmark" title="The house" narrow extra={<BackToTable />} />
      <main class="lb-page">
        <div class="lb-top">
          <h1 class="lb-title">The house</h1>
        </div>
        <p class="lb-note">What the games have taken from players, less what they've paid out. Hold'em isn't here: the house takes nothing from its pots.</p>

        {error && <p class="lb-note">{error}</p>}
        {!house && !error && <p class="lb-note">Loading…</p>}
        {house && days && (
          <>
            <div class="stats-row">
              <Stat value={money(house.earned)} label="All time" />
              <Stat value={money(today)} label="Today" />
              <Stat value={kept(house.recorded)} label={`Kept per $100 bet since ${date(house.since)}`} />
            </div>

            <div class="house-head">
              <h2 class="house-sub">All time by game</h2>
            </div>
            <ol class="lb-list">
              {house.games.map((g) => (
                <li key={g.game} class="house-row">
                  <span class="house-name">{nameOf(g.game)}</span>
                  <span class={`lb-profit${tone(g.earned)}`}>{money(g.earned, { sign: true })}</span>
                </li>
              ))}
            </ol>

            <div class="house-head">
              <h2 class="house-sub">Day by day</h2>
              <label class="lb-game">
                <select value={game} aria-label="Game" onChange={(e) => setGame((e.target as HTMLSelectElement).value as HouseGame | 'all')}>
                  <option value="all">All games</option>
                  {BY_NAME.map((g) => (
                    <option key={g} value={g}>
                      {nameOf(g)}
                    </option>
                  ))}
                </select>
                <ChevronDown size={18} aria-hidden="true" />
              </label>
            </div>
            {days.length === 0 && <p class="lb-note">No bets yet. Days are kept from {date(house.since)} on.</p>}
            <ol class="lb-list">
              {days.map((d) => (
                <li key={d.day} class="house-row">
                  <span class="house-name">{d.day === house.today ? 'Today' : date(d.day, true)}</span>
                  <span class="house-bet">{money(d.bet)} bet</span>
                  <span class={`lb-profit${tone(d.earned)}`}>{money(d.earned, { sign: true })}</span>
                </li>
              ))}
            </ol>
          </>
        )}
        <LobbyLinks profile={false} />
      </main>
    </>
  );
}
