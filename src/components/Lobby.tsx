import { Pencil, Trophy, UserRound } from 'lucide-preact';
import { TodayCard } from './Objectives.tsx';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { GameKind, PublicCard, TableListing } from '../../shared/types.ts';
import type { JackpotView, JackpotViews } from '../../shared/slots.ts';
import { STAKES, stakesLabel } from '../../shared/holdem.ts';
import { LOOKS, LOOK_IDS, type LookId, isLookId, lookBack } from '../../shared/looks.ts';
import { VAULT_OPEN } from '../flags.ts';
import { money } from '../format.ts';
import { navClick, useNavigate } from '../nav.ts';
import { playerToken, saveNameAndIcon } from '../net.ts';
import { playVaultDoor } from '../sound.ts';
import { BackTile } from './Profile.tsx';
import { BcBadge } from './BcBadge.tsx';
import { FullScreenLink } from './FullScreen.tsx';
import { JackpotMarquee } from './JackpotMarquee.tsx';
import { PlayingCard } from './Card.tsx';
import { IconPicker, NameIcon } from './Emoji.tsx';
import { PageBar } from './PageBar.tsx';
import { SlotMachineArt } from './SlotMachineArt.tsx';
import { Die } from './craps/Dice.tsx';
import { VaultDoor } from './vault/VaultDoor.tsx';

/*
 * The front of the casino, in four rooms:
 *   /          the entrance: a door for each table game and one for the slot room, and joining by code
 *   /slots     the slot room: a door for each machine
 *   /blackjack, /poker, /ultimate, /baccarat, /roulette, /craps, /shoveltoss, /shoppe, /fizzbeard, /brock, /bubble
 *              a game's own room: its house rules, its open tables, and opening one if none has a seat
 *   /t/CODE    an invite: pick a name and sit down at that table
 */

/**
 * Public tables with a seat free, refreshed every ten seconds while the lobby is open, and straight
 * away after an error: the table picked may have filled, or someone else just opened one.
 */
function useOpenTables(enabled: boolean, error: string | null) {
  const [tables, setTables] = useState<TableListing[] | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const load = async () => {
      try {
        const res = await fetch('/api/tables');
        if (res.ok) setTables((await res.json()) as TableListing[]);
      } catch {
        /* keep the last list; try again next time */
      }
    };
    void load();
    const t = setInterval(load, 10_000);
    return () => clearInterval(t);
  }, [enabled, error]);
  return tables;
}

/** The slots, which have a room to themselves, and a progressive jackpot each. */
const isSlot = (game: GameKind): game is keyof JackpotViews => game === 'slots' || game === 'fizzbeard' || game === 'brock';

/** The slots' casino-wide progressive jackpots, refreshed alongside open tables. */
function useJackpots(enabled: boolean) {
  const [jackpots, setJackpots] = useState<JackpotViews | null>(null);
  useEffect(() => {
    if (!enabled) return;
    const load = async () => {
      try {
        const res = await fetch('/api/jackpots');
        if (res.ok) setJackpots((await res.json()) as JackpotViews);
      } catch {
        /* keep last pot; try again next time */
      }
    };
    void load();
    const t = setInterval(load, 10_000);
    return () => clearInterval(t);
  }, [enabled]);
  return jackpots;
}

interface GameInfo {
  game: GameKind;
  /** Its room's address: /blackjack, /poker. */
  path: string;
  name: string;
  /** One line, for its row in the table menu's Games tab. */
  tagline: string;
  /** A little more, at the top of its room. */
  blurb: string;
  stakes: string;
  /** A game of our own, not found at other casinos: badged as such on its door. */
  exclusive?: boolean;
}

/** The casino's games (docs/casino-plan.md, 1.6), our newest game first. */
export const GAMES: GameInfo[] = [
  {
    game: 'bubble',
    path: '/bubble',
    name: 'Bubble Craps',
    tagline: 'Craps on a machine of your own, with the dice under glass',
    blurb: "Crapless craps: every number but 7 is a point, so the first roll can't lose.",
    stakes: 'Bets from $1',
  },
  {
    game: 'brock',
    path: '/brock',
    name: 'Brock Bottom',
    tagline: 'Slots with a very strong man digging for diamonds',
    blurb: "Every pick digs Brock's tunnel a foot deeper. Break through and it's a Diamond Rush.",
    stakes: 'Spins from $5',
    exclusive: true,
  },
  {
    game: 'fizzbeard',
    path: '/fizzbeard',
    name: "Fizzbeard's Folly",
    tagline: 'Slots with a drunken wizard and a potion that runs over',
    blurb: "Fill the wizard's potion with fizz. When it runs over, it's Happy Hour.",
    stakes: 'Spins from $5',
    exclusive: true,
  },
  {
    game: 'slots',
    path: '/shoppe',
    name: 'Le Shoppe De Sloppe',
    tagline: 'Slots with cascading ingredients and a midnight feast',
    blurb: 'Spin your own reels, fill the trough and watch friends play their bonuses.',
    stakes: 'Spins from $1',
    exclusive: true,
  },
  {
    game: 'shoveltoss',
    path: '/shoveltoss',
    name: 'Shoveltoss',
    tagline: 'The house throws a shovel at a pit of dirt',
    blurb: 'Will it land in the pit, out of it, or stick blade first in the dirt?',
    stakes: 'Bets from $1',
    exclusive: true,
  },
  {
    game: 'blackjack',
    path: '/blackjack',
    name: 'Blackjack',
    tagline: 'Up to five players against the dealer',
    blurb: 'Beat the dealer without going over 21.',
    stakes: 'Bets from $10',
  },
  {
    game: 'holdem',
    path: '/poker',
    name: "Texas Hold'em",
    tagline: 'No-limit poker for up to six players',
    blurb: 'Win the pot with the best hand or the boldest bet.',
    stakes: 'Blinds from $1/$2',
  },
  {
    game: 'ultimate',
    path: '/ultimate',
    name: 'Ultimate Poker',
    tagline: "Hold'em against the dealer, with one big raise",
    blurb: 'The whole table against the dealer. Raise early and raise big, or wait and see.',
    stakes: 'Antes from $5',
  },
  {
    game: 'baccarat',
    path: '/baccarat',
    name: 'Baccarat',
    tagline: 'Back the Player or the Banker, and sweat the cards together',
    blurb: 'Two hands, dealt by the rules. Pick the one that comes closer to 9.',
    stakes: 'Bets from $5',
  },
  {
    game: 'roulette',
    path: '/roulette',
    name: 'Roulette',
    tagline: 'The whole table bets on every spin',
    blurb: "One wheel, one layout, everyone's chips in their own color.",
    stakes: 'Chips from $1',
  },
  {
    game: 'craps',
    path: '/craps',
    name: 'Craps',
    tagline: 'The dice go round, and the table wins together',
    blurb: 'Take your turn with the dice. Make the point and the whole table cheers.',
    stakes: 'Line bets from $5',
  },
];

/** How to play Bubble Craps, in its room. */
function BubbleHow() {
  return (
    <section class="room-how" aria-label="How to play">
      <h2 class="open-title">How to play</h2>
      <ol>
        <li>Bet the Pass Line and roll. A 7 wins, and any other number becomes the point.</li>
        <li>Keep rolling. If the point comes up again before a 7, you win. If a 7 comes first, you lose.</li>
        <li>Once there's a point, you can add odds, which have no house edge, or bet on the other numbers.</li>
        <li>Before your first roll, or after a 7, try Lucky Roller: every number from 2 to 6, 8 to 12, or all ten, before a 7.</li>
      </ol>
      <p class="room-how-note">The dice are yours alone, and nobody waits for anybody. Up to six friends can play side by side. If you leave with a point on, it waits for you.</p>
    </section>
  );
}

/** How to play Brock Bottom, in its room. */
function BrockHow() {
  return (
    <section class="room-how" aria-label="How to play">
      <h2 class="open-title">How to play</h2>
      <ol>
        <li>Choose a bet from $5 to $50. Land a symbol on three or more reels in a row from the left, anywhere on them, to win.</li>
        <li>Every pick digs a foot of tunnel. Dig all 30 and you're through to the diamonds, every time. Three diamonds on one spin get you there early.</li>
        <li>In the Diamond Rush, diamonds stay where they land and each new one puts you back to 3 digs. When you run out, they all pay. Fill the board and they pay double.</li>
      </ol>
      <p class="room-how-note">Each bet has a tunnel of its own, and it's saved when you leave. Any paid spin can also hit the shared progressive jackpot. Up to six friends can play side by side.</p>
    </section>
  );
}

/** How to play Fizzbeard's Folly, in its room. */
function FizzbeardHow() {
  return (
    <section class="room-how" aria-label="How to play">
      <h2 class="open-title">How to play</h2>
      <ol>
        <li>Choose a bet from $5 to $50. Land a symbol on three or more reels in a row from the left, anywhere on them, to win.</li>
        <li>Now and then Fizzbeard hiccups, and his wand turns 2 to 4 symbols wild.</li>
        <li>Every fizz goes in one of three balls, and each runs over into its own game: the mini pops bubbles with prizes in them, the minor gives you 3 free spins with a hiccup on each, and the big one gives you 8 free spins where every fizz raises your multiplier.</li>
      </ol>
      <p class="room-how-note">How full a ball looks is just for show — every fizz has the same odds of triggering a bonus. Any paid spin can also hit the shared progressive jackpot. Up to six friends can play side by side.</p>
    </section>
  );
}

/** How to play slots, in the slots room. */
function SlotsHow() {
  return (
    <section class="room-how" aria-label="How to play">
      <h2 class="open-title">How to play</h2>
      <ol>
        <li>Choose a bet from $1 to $50. Nine matching ingredients anywhere on the reels pay.</li>
        <li>Matches fall into the trough. Each cascade adds 1× to the multiplier, up to 12×.</li>
        <li>Golden domes reveal wilds or doubles. Three give 10 free spins with a lasting multiplier. Four or more start Le Grand Buffet at 5×.</li>
      </ol>
      <p class="room-how-note">Six friends can play independently, sharing the progressive jackpot. Select a name to watch their machine.</p>
    </section>
  );
}

/** How to play blackjack, in the blackjack room. */
function BlackjackHow() {
  return (
    <section class="room-how" aria-label="How to play">
      <h2 class="open-title">How to play</h2>
      <ol>
        <li>Put down a bet from $10, add optional side bets (Perfect Pairs, Lucky Ladies, Bust It) if you like, and press Deal me in.</li>
        <li>You and the dealer each get two cards. Face cards count 10, aces 1 or 11; beat the dealer without going over 21.</li>
        <li>Hit for another card, Stand to hold, Double for one last card, Split matching ranks, or Surrender half your bet.</li>
        <li>Blackjack pays 3 to 2 and the dealer stands on all 17s.</li>
      </ol>
      <p class="room-how-note">Basic play on the main hand has the best odds. Turn on strategy hints at the table any time with the lightbulb.</p>
    </section>
  );
}

/** How to play Texas Hold'em, in the poker room. */
function HoldemHow() {
  return (
    <section class="room-how" aria-label="How to play">
      <h2 class="open-title">How to play</h2>
      <ol>
        <li>Bring up to 100 big blinds from your bankroll to the table. Blinds move clockwise after each hand.</li>
        <li>Everyone gets two hole cards, followed by the flop (three community cards), turn (one) and river (one).</li>
        <li>Check, Call, Bet, Raise or Fold on each street. It's no-limit, so you can push all-in at any time.</li>
        <li>Win with the best five-card hand at showdown, or take the pot uncontested if everyone else folds.</li>
      </ol>
      <p class="room-how-note">You can top up your stack or sit out a hand any time from the table menu.</p>
    </section>
  );
}

/** How to play roulette, in the roulette room. */
function RouletteHow() {
  return (
    <section class="room-how" aria-label="How to play">
      <h2 class="open-title">How to play</h2>
      <ol>
        <li>Pick a chip (from $1) and tap any number, split, street, corner, dozen, column, or even-money box on the layout.</li>
        <li>Press Spin when you're done betting. Everyone at the table shares one wheel and one layout in their own chip color.</li>
        <li>Straight-up numbers pay 35 to 1, splits 17 to 1, corners 8 to 1, dozens and columns 2 to 1, and even-money bets 1 to 1.</li>
      </ol>
      <p class="room-how-note">Single-zero European wheel.</p>
    </section>
  );
}

/** How a hand of craps goes, in the craps room (docs/craps-plan.md, 5.7). */
function CrapsHow() {
  return (
    <section class="room-how" aria-label="How to play">
      <h2 class="open-title">How to play</h2>
      <ol>
        <li>Bet the Pass Line, then the shooter throws. A 7 or 11 wins, and a 2, 3 or 12 loses.</li>
        <li>Any other number becomes the point, and the puck on its box shows ON.</li>
        <li>If the point comes up again before a 7, you win. If a 7 comes first, you lose and the dice move on.</li>
        <li>Once there's a point, you can add odds behind your bet. They pay true odds, so the house has no edge on them.</li>
      </ol>
      <p class="room-how-note">Pass Line with full odds is the best bet on the table. The one-roll bets are the worst.</p>
    </section>
  );
}

/** How a hand goes, in the Ultimate Poker room (docs/ultimate-plan.md). */
function UltimateHow() {
  return (
    <section class="room-how" aria-label="How to play">
      <h2 class="open-title">How to play</h2>
      <ol>
        <li>Put down an Ante, and a Blind of the same size goes down with it. Then press Deal. You and the dealer each get two cards, and five more go face down for everyone.</li>
        <li>You can raise once. Before the flop it's 3 or 4 times your Ante, after the flop it's 2 times, and once all five cards are up it's 1 time or fold.</li>
        <li>Best five cards of seven wins. Beat the dealer and your Ante and Play bets pay even money. The Blind pays extra on a straight or better.</li>
        <li>The dealer needs a pair to open. Without one, your Ante comes back whoever wins.</li>
        <li>Trips is a side bet on your own hand. It pays from three of a kind up, even if the dealer wins.</li>
      </ol>
      <p class="room-how-note">Raising 4 times with a good hand is where the money is. Turn on hints at the table any time with the lightbulb.</p>
    </section>
  );
}

/** How a round goes, in the baccarat room (docs/baccarat-plan.md, 6.7). */
function BaccaratHow() {
  return (
    <section class="room-how" aria-label="How to play">
      <h2 class="open-title">How to play</h2>
      <ol>
        <li>Put chips on Player or Banker, and on Tie or a Pair if you like. Then press Deal.</li>
        <li>The dealer deals two cards to each hand. Tens and faces count 0, aces 1, and a total over 9 keeps only its last digit, so 7 and 8 make 5.</li>
        <li>An 8 or 9 on two cards is a natural and ends the round. Otherwise, third cards are drawn automatically by fixed rules.</li>
        <li>The hand closer to 9 wins. Player and Banker pay even money and push on a tie. A Banker win with three cards totaling 7 pushes Banker bets.</li>
        <li>Tie pays 8 to 1. Each Pair pays 11 to 1 when that hand's first two cards are the same rank.</li>
      </ol>
      <p class="room-how-note">Banker is the best bet on the table, then Player. Tie and the Pairs are the worst.</p>
    </section>
  );
}

/** How a toss goes, in the Shoveltoss room (docs/shoveltoss-plan.md). */
function ShovelHow() {
  return (
    <section class="room-how" aria-label="How to play">
      <h2 class="open-title">How to play</h2>
      <ol>
        <li>Put chips on In or Out, and on Stick or Perfect stick if you like. Then press Toss.</li>
        <li>The house throws the shovel over the pit. It lands out of the pit, in it, or stuck blade first in the dirt.</li>
        <li>In pays 4 to 5 and Out pays 6 to 5. A stick counts as in, so In wins on a stick too.</li>
        <li>Stick pays 23 to 1. Perfect stick, standing dead upright, pays 191 to 1 and wins Stick and In as well.</li>
      </ol>
      <p class="room-how-note">In and Out are the best bets on the table.</p>
    </section>
  );
}

/** The slot room, where all the slots are. */
const SLOTS_PATH = '/slots';
const SLOTS_NAME = 'Slot Room';
const SLOTS = GAMES.filter((g) => isSlot(g.game));
/** The entrance's doors by name. Null is the Slot Room, which stands in for its games. */
const ENTRANCE = [null, ...GAMES.filter((g) => !isSlot(g.game))].sort((a, b) => (a?.name ?? SLOTS_NAME).localeCompare(b?.name ?? SLOTS_NAME));

/** Which room an address is: a game's, or `null` for the entrance and the slot room. Anything unknown is the entrance. */
export const gameAt = (path: string): GameKind | null => GAMES.find((g) => g.path === path.replace(/\/$/, ''))?.game ?? null;

/** A game's room, to return to when you leave one of its tables. */
export const gamePath = (game: GameKind) => GAMES.find((g) => g.game === game)!.path;

const STAKES_KEY = 'holecard.stakes';

/** The Hold'em stakes you last picked, remembered on this device; the lowest if unreadable. */
function savedStakes(): string {
  try {
    const s = localStorage.getItem(STAKES_KEY);
    return STAKES.find((x) => x.id === s)?.id ?? STAKES[0].id;
  } catch {
    return STAKES[0].id;
  }
}

/**
 * The card backs you've collected, to dress a table you open (docs/casino-plan.md, part 3).
 * Development offers every one, for testing; the server checks the same.
 */
function useCollectedLooks(): LookId[] {
  const [backs, setBacks] = useState<LookId[]>([]);
  useEffect(() => {
    if (import.meta.env.DEV) {
      setBacks([...LOOK_IDS]);
      return;
    }
    void (async () => {
      try {
        const res = await fetch('/api/profile', { headers: { 'x-player-token': playerToken() } });
        const p = (await res.json()) as { backs?: { look: string }[] } | null;
        setBacks(LOOK_IDS.filter((l) => p?.backs?.some((b) => b.look === l)));
      } catch {
        /* no looks offered: the classic table */
      }
    })();
  }, []);
  return backs;
}

/** Pick the look of the table you're opening: the classic table, or a card back you've found. */
function LookPicker({ looks, look, onPick }: { looks: LookId[]; look: string | null; onPick: (l: string | null) => void }) {
  const missing = LOOK_IDS.length - looks.length;
  return (
    <div class="look-picker">
      <span class="stakes-label">Table look</span>
      <div class="look-tiles" role="radiogroup" aria-label="Table look">
        <button type="button" role="radio" aria-checked={look === null} class={`look-tile${look === null ? ' on' : ''}`} onClick={() => onPick(null)} title="Classic">
          <BackTile src="/backs/default.jpg" size={34} />
        </button>
        {looks.map((c) => (
          // You've found these, so they can go by name.
          <button key={c} type="button" role="radio" aria-checked={look === c} class={`look-tile${look === c ? ' on' : ''}`} onClick={() => onPick(c)} title={`${LOOKS[c].name} look`}>
            <BackTile src={lookBack(c)} size={34} />
          </button>
        ))}
      </div>
      {missing > 0 && (
        <span class="look-hint">
          {missing} more {missing === 1 ? 'look' : 'looks'} to find at secret tables
        </span>
      )}
    </div>
  );
}

/** Hold'em's stakes, each with the most you can bring (100 big blinds). */
function StakesPicker({ stakes, onPick }: { stakes: string; onPick: (id: string) => void }) {
  return (
    <div class="stakes-picker" role="radiogroup" aria-label="Stakes">
      <span class="stakes-label">Blinds</span>
      {STAKES.map((s) => (
        <button key={s.id} type="button" role="radio" aria-checked={s.id === stakes} class={`stack-choice${s.id === stakes ? ' on' : ''}`} onClick={() => onPick(s.id)}>
          {stakesLabel(s)}
          <span class="stakes-buyin">, bring up to ${(s.big * 100).toLocaleString('en-US')}</span>
        </button>
      ))}
    </div>
  );
}

/** Tables listed before the lobby knew games are blackjack. */
const gameOf = (t: TableListing) => t.game ?? 'blackjack';

/** "3 playing at 2 tables", for a door and its room: one game's, or all the slots'. */
function whoIsPlaying(tables: TableListing[] | null, ...games: GameKind[]): string | null {
  if (!tables) return null;
  const listed = tables.filter((t) => games.includes(gameOf(t)));
  const people = listed.reduce((n, t) => n + t.people.length, 0);
  if (people === 0) return 'Nobody playing yet';
  return `${people} playing at ${listed.length} ${listed.length === 1 ? 'table' : 'tables'}`;
}

/** A small scene of each game's table: the felt and a few cards, drawn for its door and its room. */
const ART: Record<Exclude<GameKind, 'roulette' | 'craps' | 'shoveltoss' | 'slots' | 'fizzbeard' | 'brock' | 'bubble'>, PublicCard[]> = {
  blackjack: [
    { id: 'art-a', rank: 'A', suit: 'S' },
    { id: 'art-k', rank: 'K', suit: 'H' },
  ],
  holdem: [
    { id: 'art-fk', rank: 'K', suit: 'S' },
    { id: 'art-f7', rank: '7', suit: 'D' },
    { id: 'art-f2', rank: '2', suit: 'C' },
  ],
  // The dealer's two, face down, over yours.
  ultimate: [
    { id: 'art-d1', hidden: true },
    { id: 'art-d2', hidden: true },
    { id: 'art-ua', rank: 'A', suit: 'H' },
    { id: 'art-uq', rank: 'Q', suit: 'H' },
  ],
  // Player's natural 9 against Banker's 7.
  baccarat: [
    { id: 'art-p9', rank: '9', suit: 'D' },
    { id: 'art-pk', rank: 'K', suit: 'C' },
    { id: 'art-b4', rank: '4', suit: 'S' },
    { id: 'art-b3', rank: '3', suit: 'H' },
  ],
};

export function GameArt({ game }: { game: GameKind }) {
  if (game === 'brock' || game === 'bubble') {
    return (
      <div class={`art art-${game}`} aria-hidden="true">
        <div class="art-felt">
          <div class="art-scene" />
        </div>
      </div>
    );
  }
  if (game === 'fizzbeard') {
    return (
      <div class="art art-fizzbeard" aria-hidden="true">
        <div class="art-felt">
          <div class="art-scene" />
        </div>
      </div>
    );
  }
  if (game === 'slots') {
    return (
      <div class="art art-slots" aria-hidden="true">
        <div class="art-felt">
          <div class="art-scene" />
        </div>
      </div>
    );
  }
  if (game === 'shoveltoss') {
    return (
      <div class="art art-shoveltoss" aria-hidden="true">
        <div class="art-felt">
          {/* A still of the 3D pit, made at /shoveltoss-art (ShoveltossArt.tsx). */}
          <div class="art-scene" />
        </div>
      </div>
    );
  }
  if (game === 'craps') {
    return (
      <div class="art art-craps" aria-hidden="true">
        <div class="art-felt">
          <div class="art-dice">
            <Die face={5} size={30} />
            <Die face={2} size={30} />
          </div>
        </div>
      </div>
    );
  }
  if (game === 'roulette') {
    return (
      <div class="art art-roulette" aria-hidden="true">
        <div class="art-felt">
          <div class="art-wheel" />
        </div>
      </div>
    );
  }
  return (
    <div class={`art art-${game}`} aria-hidden="true">
      <div class="art-felt">
        <div class="art-cards">
          {ART[game].map((c, i) => (
            <PlayingCard key={c.id} card={c} style={{ '--i': i }} />
          ))}
        </div>
      </div>
    </div>
  );
}

/** The leaderboard's scene, as the games' doors have theirs: a podium on the felt, first in the middle. */
export function LeaderboardArt() {
  return (
    <div class="art art-leaderboard" aria-hidden="true">
      <div class="art-felt">
        <div class="art-podium">
          <span class="step second">2</span>
          <span class="step first">1</span>
          <span class="step third">3</span>
        </div>
      </div>
    </div>
  );
}

/** The vault's scene: its door (vault/VaultDoor.tsx), shut on the felt. */
export function VaultArt() {
  return (
    <div class="art art-vault" aria-hidden="true">
      <div class="art-felt">
        <VaultDoor class="art-vault-door" />
      </div>
    </div>
  );
}

export { navClick };

/** A table anyone could sit down at. (Development lists private and full ones too.) */
const joinable = (t: TableListing) => !t.private && t.open > 0;

function OpenTables({
  tables,
  canJoin,
  busy,
  onJoin,
  onNeedName,
}: {
  tables: TableListing[] | null;
  canJoin: boolean;
  busy: boolean;
  onJoin: (code: string) => void;
  /** Join pressed before a name was given: point them at the name field. */
  onNeedName: () => void;
}) {
  if (!tables) return <p class="open-empty">Looking for tables…</p>;
  if (tables.length === 0) return <p class="open-empty">No table has a seat free right now. Open one and send the link.</p>;
  return (
    <ul class="open-list">
      {tables.map((t) => (
        <li key={t.code} class="open-row">
          <div class="open-main">
            <span class="open-people">
              {t.people.length === 0 && <span class="open-empty-seat">Nobody here yet</span>}
              {t.people.map((p, i) => (
                <span key={i} class="open-person">
                  <NameIcon emoji={p.emoji} />
                  {p.name}
                </span>
              ))}
            </span>
            <span class="open-meta">
              <span class="open-code">{t.code}</span>
              {t.private && <span class="open-private">{isLookId(t.theme) ? LOOKS[t.theme].name : 'private'}</span>}
              {t.themed && <span class="open-private">Themed table</span>}
              {t.stakes && <span class="open-private">{t.stakes}</span>}
              {/* The rest as plain words: "2 seats open, 3 house players, in a hand". */}
              <span class="open-facts">
                {[t.open === 0 ? 'full' : `${t.open} ${t.open === 1 ? 'seat' : 'seats'} open`, t.npcs > 0 && `${t.npcs} house ${t.npcs === 1 ? 'player' : 'players'}`, t.playing && 'in a hand']
                  .filter(Boolean)
                  .join(', ')}
              </span>
            </span>
          </div>
          <button type="button" class="btn primary small" disabled={busy || t.open === 0} onClick={() => (canJoin ? onJoin(t.code) : onNeedName())}>
            {t.open === 0 ? 'Full' : 'Join table'}
          </button>
        </li>
      ))}
    </ul>
  );
}

function NameField({
  name,
  onName,
  emoji,
  onEmoji,
  inputRef,
  nudge,
  autoFocus,
  edit,
}: {
  name: string;
  onName: (n: string) => void;
  emoji: string | null;
  onEmoji: (e: string | null) => void;
  inputRef?: preact.RefObject<HTMLInputElement | null>;
  nudge?: boolean;
  autoFocus?: boolean;
  /** Changing a name you already have: Save and Cancel buttons (Enter and Escape too). */
  edit?: { onSave: () => void; onCancel: () => void; busy: boolean; error: string | null };
}) {
  return (
    <div class={`field${nudge ? ' nudge' : ''}`}>
      <label for="lobby-name">Username</label>
      <div class="name-row">
        <IconPicker value={emoji} onChange={onEmoji} />
        <input
          id="lobby-name"
          ref={inputRef}
          value={name}
          onInput={(e) => onName(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (!edit) return;
            if (e.key === 'Enter') edit.onSave();
            if (e.key === 'Escape') edit.onCancel();
          }}
          maxLength={18}
          autoComplete="nickname"
          placeholder="How the table sees you"
          autoFocus={autoFocus}
          required
        />
        {edit && (
          <>
            <button type="button" class="btn primary small name-btn" onClick={edit.onSave} disabled={edit.busy}>
              {edit.busy ? 'Saving…' : 'Save'}
            </button>
            <button type="button" class="btn ghost small name-btn" onClick={edit.onCancel} disabled={edit.busy}>
              Cancel
            </button>
          </>
        )}
      </div>
      {edit?.error && <span class="field-hint">{edit.error}</span>}
      {nudge && <span class="field-hint">Pick a name first, then choose your table.</span>}
    </div>
  );
}

/**
 * The foot of the page: the version, and on an invite, a link to the leaderboard. Everywhere else
 * that's reached from its door at the entrance, and the profile from the button at the top.
 */
export function LobbyLinks({ profile = true, leaderboard = true }: { profile?: boolean; leaderboard?: boolean }) {
  const go = useNavigate();
  return (
    <footer class="lobby-foot">
      {(profile || leaderboard) && (
        <div class="lobby-links">
          {leaderboard && (
            <a class="btn ghost small" href="/leaderboard" onClick={navClick('/leaderboard', go)}>
              <Trophy size={15} aria-hidden="true" />
              Leaderboard
            </a>
          )}
          {profile && (
            <a class="btn ghost small" href="/profile" onClick={navClick('/profile', go)}>
              <UserRound size={15} aria-hidden="true" />
              Profile
            </a>
          )}
        </div>
      )}
      <p class="lobby-version">
        Version {__APP_VERSION__}
        {__APP_COMMIT__ ? ` (${__APP_COMMIT__})` : ''}
        <FullScreenLink />
      </p>
    </footer>
  );
}

function LobbyError({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <p class="lobby-error" role="alert">
      {error}
    </p>
  );
}

/** Who's playing, on a door. It's held open until the tables load, so the door doesn't grow. */
function DoorPlaying({ tables, games }: { tables: TableListing[] | null; games: GameKind[] }) {
  const live = tables?.some((t) => games.includes(gameOf(t)) && t.people.length > 0);
  return <span class={`door-meta door-playing${!tables ? '' : live ? ' live' : ' idle'}`}>{whoIsPlaying(tables, ...games) ?? '\u00a0'}</span>;
}

/** The way into a game's room. A slot's has its jackpot on it. */
function GameDoor({ info, tables, jackpots, go }: { info: GameInfo; tables: TableListing[] | null; jackpots?: JackpotViews | null; go: (path: string) => void }) {
  return (
    <a class="door" href={info.path} onClick={navClick(info.path, go)}>
      <GameArt game={info.game} />
      <span class="door-text">
        {/* The badge takes up about two and a half letters. */}
        <span class="door-name" style={{ '--chars': info.name.length + (info.exclusive ? 2.5 : 0) }}>
          {info.name}
          {info.exclusive && <BcBadge />}
        </span>
        {isSlot(info.game) && <JackpotMarquee game={info.game} amount={jackpots?.[info.game].amount ?? null} />}
        <span class="door-meta">{info.stakes}</span>
        <DoorPlaying tables={tables} games={[info.game]} />
      </span>
    </a>
  );
}

/** The way to the slot room: a door like a game's, for all the machines. */
function SlotRoomDoor({ tables, jackpots, go }: { tables: TableListing[] | null; jackpots: JackpotViews | null; go: (path: string) => void }) {
  return (
    <a class="door" href={SLOTS_PATH} onClick={navClick(SLOTS_PATH, go)}>
      <SlotMachineArt />
      <span class="door-text">
        <span class="door-name" style={{ '--chars': SLOTS_NAME.length + 2.5 }}>
          {SLOTS_NAME}
          <BcBadge />
        </span>
        <span class="door-meta">
          Spins from $1
          {jackpots && <>, <span class="door-jackpot">jackpots to {money(Math.max(...Object.values(jackpots).map((j) => j.amount)))}</span></>}
        </span>
        <DoorPlaying tables={tables} games={SLOTS.map((g) => g.game)} />
      </span>
    </a>
  );
}

/** The slot room: a door for each machine. */
function SlotRoom({ tables, jackpots, go }: { tables: TableListing[] | null; jackpots: JackpotViews | null; go: (path: string) => void }) {
  return (
    <>
      <PageBar home="button" title={SLOTS_NAME} go={go} />
      <main class="floor slots-hall">
        <header class="floor-head">
          <h1 class="wordmark">{SLOTS_NAME}</h1>
          <p class="lede">Every machine has a jackpot of its own.</p>
        </header>
        <nav class="doors" aria-label={SLOTS_NAME}>
          {SLOTS.map((g) => (
            <GameDoor key={g.game} info={g} tables={tables} jackpots={jackpots} go={go} />
          ))}
        </nav>
        <LobbyLinks profile={false} leaderboard={false} />
      </main>
    </>
  );
}

/** The way in: a door for each game, and a code for a table you've been told about. */
function Entrance({
  tables,
  jackpots,
  busy,
  error,
  go,
  onCode,
}: {
  tables: TableListing[] | null;
  jackpots: JackpotViews | null;
  busy: boolean;
  error: string | null;
  go: (path: string) => void;
  onCode: (code: string) => void;
}) {
  const [code, setCode] = useState('');
  return (
    <>
      <PageBar home={null} title="buddies.casino" go={go} />
      <main class="floor">
        <header class="floor-head">
          <h1 class="wordmark">buddies.casino</h1>
          <p class="lede">bet hard. win it back.</p>
        </header>

        {/* The leaderboard and the Vault, two square doors side by side over the games. */}
        <div class="floor-extras">
          <a class="door" href="/leaderboard" onClick={navClick('/leaderboard', go)}>
            <LeaderboardArt />
            <span class="door-text">
              <span class="door-name" style={{ '--chars': 11 }}>Leaderboard</span>
            </span>
          </a>
          {VAULT_OPEN ? (
            <a
              class="door"
              href="/vault"
              onClick={(e) => {
                playVaultDoor();
                navClick('/vault', go)?.(e);
              }}
            >
              <VaultArt />
              <span class="door-text">
                <span class="door-name" style={{ '--chars': 9 }}>The Vault</span>
              </span>
            </a>
          ) : (
            <div class="door door-soon">
              <div class="door-art">
                <VaultArt />
                <span class="door-soon-badge">Coming soon</span>
              </div>
              <span class="door-text">
                <span class="door-name" style={{ '--chars': 9 }}>The Vault</span>
              </span>
            </div>
          )}
        </div>

        <TodayCard />

        <nav class="doors" aria-label="Games">
          {ENTRANCE.map((g) => g
            ? <GameDoor key={g.game} info={g} tables={tables} go={go} />
            : <SlotRoomDoor key="slots" tables={tables} jackpots={jackpots} go={go} />)}
        </nav>

        <form
          class="lobby-join floor-code"
          onSubmit={(e) => {
            e.preventDefault();
            if (code.length === 4) onCode(code);
          }}
        >
          <label class="field inline">
            <span>Have a table code?</span>
            <input
              value={code}
              onInput={(e) => setCode(e.currentTarget.value.toUpperCase().replace(/[^A-Z]/g, ''))}
              maxLength={4}
              placeholder="ABCD"
              class="code-input"
              aria-label="Table code"
            />
          </label>
          <button class="btn ghost" disabled={code.length !== 4 || busy}>
            {busy ? 'Finding it…' : 'Join table'}
          </button>
        </form>
        <LobbyError error={error} />

        <LobbyLinks profile={false} leaderboard={false} />
      </main>
    </>
  );
}

/** A game's room: what it is, who's playing it, and its tables to join, or opening one when none has a seat. */
function GameRoom({
  info,
  tables,
  jackpot,
  name,
  onName,
  emoji,
  onEmoji,
  busy,
  error,
  go,
  onJoin,
}: {
  info: GameInfo;
  tables: TableListing[] | null;
  jackpot: JackpotView | null;
  name: string;
  onName: (n: string) => void;
  emoji: string | null;
  onEmoji: (e: string | null) => void;
  busy: boolean;
  error: string | null;
  go: (path: string) => void;
  onJoin: (name: string, code?: string, game?: GameKind, stakes?: string, look?: string | null) => void;
}) {
  const [stakes, setStakes] = useState(savedStakes);
  const looks = useCollectedLooks();
  // The look of a table you open; a back you no longer have falls back to the classic table.
  const [chosenLook, setLook] = useState<string | null>(null);
  const look = chosenLook && looks.includes(chosenLook as LookId) ? chosenLook : null;
  const [nudge, setNudge] = useState(false);
  const nameInput = useRef<HTMLInputElement>(null);
  const trimmed = name.trim();
  const holdem = info.game === 'holdem';
  const listed = tables && tables.filter((t) => gameOf(t) === info.game);
  const playing = whoIsPlaying(tables, info.game);
  // Only once the list is in, and only with no table to join (canOpenTable in server/games.ts).
  const canOpen = !!listed && !listed.some(joinable);

  const pickStakes = (id: string) => {
    setStakes(id);
    try {
      localStorage.setItem(STAKES_KEY, id);
    } catch {
      /* per-viewer convenience only */
    }
  };
  const stakesName = stakesLabel(STAKES.find((s) => s.id === stakes) ?? STAKES[0]);

  // Your username shows as one line ("Playing as …"); the field opens when you ask to change it
  // (or, should there somehow be no name, when you try to play without one).
  const [editingName, setEditingName] = useState(() => !name.trim());
  // While changing a saved name: what it was, for Cancel; and saving's progress.
  const [before, setBefore] = useState<{ name: string; emoji: string | null } | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const startEdit = () => {
    setBefore({ name, emoji });
    setSaveError(null);
    setEditingName(true);
  };
  const cancelEdit = () => {
    if (before) {
      onName(before.name);
      onEmoji(before.emoji);
    }
    setBefore(null);
    setSaveError(null);
    setEditingName(false);
  };
  const saveEdit = async () => {
    const clean = trimmed.replace(/\s+/g, ' ');
    if (!clean) return setSaveError('Enter a name.');
    setSaving(true);
    setSaveError(null);
    try {
      await saveNameAndIcon(clean, emoji);
      onName(clean);
      setBefore(null);
      setEditingName(false);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "Couldn't save that. Try again.");
    } finally {
      setSaving(false);
    }
  };
  const needName = () => {
    setNudge(true);
    setEditingName(true);
    // The field may only just be opening: focus it once it's there.
    requestAnimationFrame(() => {
      nameInput.current?.focus();
      nameInput.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    });
  };
  useEffect(() => {
    if (trimmed) setNudge(false);
  }, [trimmed]);

  const open = (e: Event) => {
    e.preventDefault();
    if (!trimmed) return needName();
    onJoin(trimmed, undefined, info.game, holdem ? stakes : undefined, look);
  };

  return (
    <>
      <PageBar home="button" back={isSlot(info.game) ? { path: SLOTS_PATH, name: SLOTS_NAME } : undefined} title={info.name} go={go} />
      <main class={`room-page room-${info.game}`}>
        <header class="room-head">
          <GameArt game={info.game} />
          <div class="room-intro">
            <h1 class="wordmark">{info.name}</h1>
            <p class="lede">{info.blurb}</p>
            {isSlot(info.game) && (
              <div class="room-jackpot">
                <JackpotMarquee game={info.game} amount={jackpot?.amount ?? null} label="Progressive Jackpot" />
                {jackpot?.last && (
                  <span class="room-jackpot-last">
                    Last won by {jackpot.last.name} ({money(jackpot.last.amount)})
                  </span>
                )}
              </div>
            )}
          </div>
        </header>

        {/* Over the tables: who you'll sit down as. (Your bankroll is in the bar at the top.) */}
        <div class="room-you">
          <div class={`room-name${editingName ? ' editing' : ''}`}>
            {editingName ? (
              <NameField
                name={name}
                onName={onName}
                emoji={emoji}
                onEmoji={onEmoji}
                inputRef={nameInput}
                nudge={nudge}
                autoFocus={!!before}
                edit={before ? { onSave: () => void saveEdit(), onCancel: cancelEdit, busy: saving, error: saveError } : undefined}
              />
            ) : (
              <p class="room-playing-as">
                Playing as{' '}
                <strong>
                  <NameIcon emoji={emoji} />
                  {trimmed}
                </strong>
                <button type="button" class="room-change" onClick={startEdit} aria-label="Change your name" title="Change your name">
                  <Pencil size={12} aria-hidden="true" />
                </button>
              </p>
            )}
          </div>
        </div>

        <div class={`room-body${canOpen ? '' : ' join-only'}`}>
          <section class="room-tables" aria-labelledby="room-tables-title">
            <div class="room-section-head">
              <h2 id="room-tables-title" class="open-title">
                Open tables
              </h2>
              {/* Full tables aren't listed, so with none to join there's no telling how many are playing. */}
              {playing && !canOpen && <span class="room-count">{playing}</span>}
            </div>
            <OpenTables tables={listed} canJoin={!!trimmed} busy={busy} onJoin={(c) => onJoin(trimmed, c)} onNeedName={needName} />
            {!canOpen && <LobbyError error={error} />}
          </section>

          {canOpen && (
            <form class="room-open" onSubmit={open}>
              <h2 class="open-title">Open a table</h2>
              <p class="room-open-copy">A fresh table with its own code. Anyone with the link can sit down.</p>
              {holdem && <StakesPicker stakes={stakes} onPick={pickStakes} />}
              {!isSlot(info.game) && info.game !== 'bubble' && <LookPicker looks={looks} look={look} onPick={setLook} />}
              <button class="btn primary large" disabled={busy}>
                {busy ? 'Finding your seat…' : isSlot(info.game) ? 'Open a slots table' : holdem ? `Open a ${stakesName} table` : `Open ${info.game === 'ultimate' ? 'an' : 'a'} ${info.game === 'shoveltoss' ? info.name : info.name.toLowerCase()} table`}
              </button>
              <LobbyError error={error} />
            </form>
          )}

          {/* The game's rules, after the tables and Open a table: under the tables on a wide screen, last on a phone. */}
          {info.game === 'bubble' && <BubbleHow />}
          {info.game === 'brock' && <BrockHow />}
          {info.game === 'fizzbeard' && <FizzbeardHow />}
          {info.game === 'slots' && <SlotsHow />}
          {info.game === 'blackjack' && <BlackjackHow />}
          {info.game === 'holdem' && <HoldemHow />}
          {info.game === 'ultimate' && <UltimateHow />}
          {info.game === 'roulette' && <RouletteHow />}
          {info.game === 'craps' && <CrapsHow />}
          {info.game === 'shoveltoss' && <ShovelHow />}
          {info.game === 'baccarat' && <BaccaratHow />}
        </div>

        <LobbyLinks profile={false} leaderboard={false} />
      </main>
    </>
  );
}

const HERO: PublicCard[] = [
  { id: 'hero-a', rank: 'A', suit: 'S' },
  { id: 'hero-k', rank: 'K', suit: 'H' },
];

/** An invite link: you sit down as your username, straight away once you've picked one. */
function Invite({
  code,
  name,
  emoji,
  busy,
  error,
  go,
  onJoin,
}: {
  code: string;
  name: string;
  emoji: string | null;
  busy: boolean;
  error: string | null;
  go: (path: string) => void;
  onJoin: (name: string, code: string) => void;
}) {
  const trimmed = name.trim();
  return (
    <>
      <PageBar home="button" go={go} />
      <main class="lobby">
        <div class="lobby-hero" aria-hidden="true">
          <div class="hero-cards">
            {HERO.map((c, i) => (
              <PlayingCard key={c.id} card={c} style={{ '--i': i }} />
            ))}
          </div>
        </div>

        <div class="lobby-copy">
          <h1 class="wordmark">buddies.casino</h1>
          <p class="lede">You've been invited to table {code}.</p>

          <form
            class="lobby-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (trimmed) onJoin(trimmed, code);
            }}
          >
            {trimmed && (
              <p class="room-playing-as invite-playing-as">
                Playing as{' '}
                <strong>
                  <NameIcon emoji={emoji} />
                  {trimmed}
                </strong>
              </p>
            )}
            <button class="btn primary large" disabled={!trimmed || busy}>
              {busy ? 'Finding your seat…' : `Sit down at ${code}`}
            </button>
          </form>
          <LobbyError error={error} />

          <a class="lobby-leaders" href="/" onClick={navClick('/', go)}>
            ← See every game
          </a>
          <LobbyLinks profile={false} />
        </div>
      </main>
    </>
  );
}

export function Lobby({
  path,
  code,
  initialName,
  busy,
  error,
  go,
  onJoin,
  emoji,
  onEmoji,
}: {
  /** The address being shown: the entrance, a game's room, or an invite. */
  path: string;
  code: string | null;
  initialName: string;
  busy: boolean;
  error: string | null;
  go: (path: string) => void;
  onJoin: (name: string, code?: string, game?: GameKind, stakes?: string, look?: string | null) => void;
  emoji: string | null;
  onEmoji: (e: string | null) => void;
}) {
  // Your name follows you from room to room before you've sat down anywhere.
  const [name, setName] = useState(initialName);
  const game = code ? null : gameAt(path);
  const info = game && GAMES.find((g) => g.game === game)!;
  const hall = !code && path.replace(/\/$/, '') === SLOTS_PATH;
  // The list is for people arriving at the front door; an invite link goes straight to its table.
  const tables = useOpenTables(!code, error);
  const jackpots = useJackpots(!code && (!info || isSlot(info.game)));

  useEffect(() => {
    document.title = info ? `${info.name} | buddies.casino` : hall ? `${SLOTS_NAME} | buddies.casino` : 'buddies.casino';
  }, [info, hall]);

  const page = code ? (
    <Invite code={code} name={name} emoji={emoji} busy={busy} error={error} go={go} onJoin={onJoin} />
  ) : info ? (
    <GameRoom
      key={info.game}
      info={info}
      tables={tables}
      jackpot={jackpots && isSlot(info.game) ? jackpots[info.game] : null}
      name={name}
      onName={setName}
      emoji={emoji}
      onEmoji={onEmoji}
      busy={busy}
      error={error}
      go={go}
      onJoin={onJoin}
    />
  ) : hall ? (
    <SlotRoom tables={tables} jackpots={jackpots} go={go} />
  ) : (
    <Entrance
      tables={tables}
      jackpots={jackpots}
      busy={busy}
      error={error}
      go={go}
      // A code with a name joins straight away; without one, the invite page asks for it.
      onCode={(c) => (name.trim() ? onJoin(name.trim(), c) : go(`/t/${c}`))}
    />
  );
  return page;
}
