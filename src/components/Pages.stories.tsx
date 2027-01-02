import type { Meta, StoryObj } from '@storybook/preact-vite';
import type { BuybackView } from '../../shared/buyback.ts';
import { EntryGames } from './EntryGames.tsx';
import { HousePage } from './HousePage.tsx';
import { LeaderboardPage } from './LeaderboardPage.tsx';
import { FullScreenCard } from './FullScreen.tsx';
import { BackTile, PlayerPage, ProfilePage, ProfileTab, UnlockPopup } from './Profile.tsx';
import { sampleHouse, sampleLeaderboard, sampleProfile } from './samples.ts';
import { SecretsSteps } from './Secrets.tsx';
import { SignUpCard } from './SignUp.tsx';
import { WelcomeScene } from './Welcome.tsx';
import { VaultOpeningCard } from './vault/VaultOpening.tsx';
import { FIND_REWARD, LOOK_IDS, lookBack } from '../../shared/looks.ts';

/** The pages and popups beyond the tables, each against a pretend server. */
const meta: Meta = { title: 'Pages/Other', parameters: { layout: 'fullscreen' } };
export default meta;

/**
 * A first visit: pick a username (checked as you type), with an icon and an optional password, or
 * switch to logging in. Every name is free here except Ana's.
 */
export const SigningUp: StoryObj = {
  parameters: {
    api: {
      '/api/account/check': (url: URL) =>
        url.searchParams.get('name')?.toLowerCase() === 'ana' ? { ok: false, error: 'That username is taken. Pick another.' } : { ok: true },
    },
  },
  render: () => <SignUpCard onDone={() => {}} />,
};

/** The welcome, once you've picked a username: your $500 turns into chips. */
export const Welcoming: StoryObj = {
  render: () => <WelcomeScene onClose={() => {}} />,
};

/** The welcome to the Vault, the first time each device opens it: the steel door swings open on what's inside. */
export const VaultWelcome: StoryObj = {
  render: () => <VaultOpeningCard onClose={() => {}} />,
};

/**
 * The weekly game's offer: once a week, one of the buyback games on the house. As on the site,
 * **Not now** hides it until the page is opened anew: reload the preview to see it again.
 */
export const WeeklyOffer: StoryObj = {
  parameters: {
    api: {
      // Offered; starting it spins the wheel (decided by the server), and collecting pays it.
      '/api/weekly': { available: true },
      '/api/weekly/start': { game: 'wheel', segments: [1000, 25, 50, 100, 25, 50, 250, 25, 50, 100, 25, 50], result: 3, payout: 100, done: true } satisfies BuybackView,
      '/api/weekly/collect': { amount: 100 },
    },
    storage: { 'holecard.welcomed.1': '1' },
  },
  render: () => <EntryGames />,
};

/**
 * The buyback's offer: coming in with under $10, and no weekly game to play first. As on the site,
 * **Not now** hides it until the page is opened anew: reload the preview to see it again.
 */
export const BuybackOffer: StoryObj = {
  parameters: {
    api: {
      '/api/weekly': { available: false },
      '/api/buyback': { available: true, left: 2 },
      '/api/buyback/start': { game: 'wheel', segments: [1000, 25, 50, 100, 25, 50, 250, 25, 50, 100, 25, 50], result: 6, payout: 250, done: true } satisfies BuybackView,
      '/api/buyback/collect': { amount: 250 },
    },
    storage: { 'holecard.welcomed.1': '1' },
  },
  render: () => <EntryGames />,
};

/** /profile: who you are, your record at each game, and the card backs you've found. */
export const Profile: StoryObj<{ newcomer: boolean }> = {
  args: { newcomer: false },
  parameters: {
    api: (args: { newcomer: boolean }) => ({
      '/api/profile': args.newcomer
        ? sampleProfile({
            name: null,
            emoji: null,
            total: 500,
            bankroll: 500,
            profit: 0,
            blackjackNet: 0,
            stats: { hands: 0, won: 0, lost: 0, pushed: 0, blackjacks: 0, peak: 500, rebuys: 0 },
            backs: [],
            found: 0,
            objectives: 0,
            vault: [],
            holdem: null,
            roulette: null,
            craps: null,
            slots: null,
            fizzbeard: null,
            brock: null,
            bubble: null,
            shoveltoss: null,
            baccarat: null,
            ultimate: null,
          })
        : sampleProfile(),
    }),
  },
  render: (args) => <ProfilePage key={String(args.newcomer)} />,
};

/** /p/K7Q2-M9XD: someone else's profile, from the leaderboard, or for an ID nobody has. */
export const SomeoneElse: StoryObj<{ found: boolean }> = {
  args: { found: true },
  parameters: {
    api: (args: { found: boolean }) => {
      const { bankroll: _b, total: _t, backs: _k, ...record } = sampleProfile({ name: 'Rosa', emoji: '🎲' });
      return { '/api/players/K7Q2-M9XD': args.found ? record : { status: 404, body: { error: "There's no player with that ID." } } };
    },
  },
  render: (args) => <PlayerPage key={String(args.found)} id="K7Q2-M9XD" />,
};

/** The same, in the table menu's Profile tab. */
export const ProfileInTheMenu: StoryObj = {
  parameters: { layout: 'centered', api: { '/api/profile': sampleProfile() } },
  render: () => (
    <div class="sidebar" style={{ position: 'static', width: '380px', transform: 'none' }}>
      <ProfileTab />
    </div>
  ),
};

/** /leaderboard: everyone's all-time standings, overall or for one game. */
export const Leaderboard: StoryObj<{ yourRank: number }> = {
  args: { yourRank: 2 },
  argTypes: { yourRank: { control: { type: 'range', min: 1, max: 10, step: 1 } } },
  parameters: {
    api: (args: { yourRank: number }) => ({
      '/api/leaderboard': (url: URL) => sampleLeaderboard((url.searchParams.get('game') ?? 'all') as 'all', args.yourRank),
    }),
  },
  render: (args) => <LeaderboardPage key={args.yourRank} />,
};

/** /house: what the house has earned, all time by game and day by day. At 0, the day it starts being kept. */
export const House: StoryObj<{ days: number }> = {
  args: { days: 12 },
  argTypes: { days: { control: { type: 'range', min: 0, max: 30, step: 1 } } },
  parameters: { api: (args: { days: number }) => ({ '/api/house': sampleHouse(args.days) }) },
  render: (args) => <HousePage key={args.days} />,
};

/** Telling people about the secret tables, once on each device: what they are, the profile's hints, and the reward. */
export const SecretTablesIntro: StoryObj = {
  render: () => <SecretsSteps onClose={() => {}} />,
};

/** Telling people the game can go on their home screen, once on each phone: a button where Chrome offers one, else the steps. */
export const PlayFullScreen: StoryObj<{ way: 'button' | 'ios' | 'android'; hasPassword: boolean }> = {
  args: { way: 'ios', hasPassword: false },
  argTypes: { way: { control: 'inline-radio', options: ['button', 'ios', 'android'] } },
  globals: { viewport: { value: 'phone', isRotated: false } },
  render: (args) => <FullScreenCard {...args} username="Max" onClose={() => {}} onInstall={() => {}} onPassword={() => {}} />,
};

/** Finding a secret table: its card back joins your collection, and the reward goes in your bankroll. */
export const CardBackUnlocked: StoryObj<{ theme: string; gift: boolean }> = {
  args: { theme: 'cat', gift: false },
  argTypes: { theme: { control: 'select', options: LOOK_IDS } },
  render: ({ theme, gift }) => (
    <UnlockPopup look={theme} reward={FIND_REWARD} kicker={gift ? 'Merry Christmas' : undefined} onClose={() => {}} onViewCollection={() => {}} />
  ),
};

/** A card back in the collection, found or still locked. */
export const CardBackTile: StoryObj<{ theme: string; locked: boolean; size: number }> = {
  parameters: { layout: 'centered' },
  args: { theme: 'cat', locked: false, size: 96 },
  argTypes: { theme: { control: 'select', options: LOOK_IDS } },
  render: ({ theme, locked, size }) => <BackTile src={lookBack(theme as (typeof LOOK_IDS)[number])} locked={locked} size={size} />,
};
