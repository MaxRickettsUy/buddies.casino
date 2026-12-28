import type { Meta, StoryObj } from '@storybook/preact-vite';
import { isLookId, LOOK_IDS, lookBack } from '../../../shared/looks.ts';
import type { UltimatePhase } from '../../../shared/ultimate.ts';
import { ENDINGS, type Ending, sampleUltimate } from './samples.ts';
import { UltimateDock } from './UltimateDock.tsx';
import { UltimateTable } from './UltimateTable.tsx';

type Args = { phase: UltimatePhase; ending: Ending; players: number; theme: string };

/** The Ultimate Poker table and dock, at any point in a sample hand. */
const meta: Meta<Args> = {
  title: 'Ultimate Poker/Table',
  parameters: { layout: 'fullscreen' },
  argTypes: {
    phase: { control: 'select', options: ['betting', 'dealing', 'preflop', 'flop', 'river', 'showdown', 'result'] },
    ending: { control: 'select', options: Object.keys(ENDINGS) },
    players: { control: { type: 'range', min: 1, max: 6 } },
    theme: { control: 'select', options: ['', ...LOOK_IDS] },
  },
  args: { phase: 'flop', ending: 'win', players: 4, theme: '' },
  render: ({ phase, ending, players, theme }) => {
    const look = isLookId(theme) ? theme : null;
    const view = sampleUltimate(phase, ending, players, look);
    const me = view.players.find((p) => p.id === 'me')!;
    return (
      <div class={`app rl-preview${look ? ' themed' : ''}`} data-theme={look ?? undefined} style={look ? { '--back-img': `url(${lookBack(look)})` } : undefined}>
        <main class="rl-table">
          <UltimateTable view={view} me="me" mine={me.bets} onPlace={() => {}} canBet={phase === 'betting'} onReact={() => {}} />
          <UltimateDock view={view} me={me} skew={0} bets={me.bets} placing={5} onPlacing={() => {}} onBets={() => {}} onUndo={null} onMove={() => {}} onBuyback={() => {}} />
        </main>
      </div>
    );
  },
};
export default meta;

export const Betting: StoryObj<Args> = { args: { phase: 'betting' } };
export const Flop: StoryObj<Args> = { args: { phase: 'flop', ending: 'lose' } };
export const River: StoryObj<Args> = { args: { phase: 'river', ending: 'no-open' } };
export const Won: StoryObj<Args> = { args: { phase: 'result', ending: 'win' } };
export const Lost: StoryObj<Args> = { args: { phase: 'result', ending: 'lose', players: 6 } };
export const Folded: StoryObj<Args> = { args: { phase: 'result', ending: 'fold' } };
