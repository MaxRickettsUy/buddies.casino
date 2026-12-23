import type { Meta, StoryObj } from '@storybook/preact-vite';
import type { BrockPlayer, BrockView, Tile } from '../../../shared/brock.ts';
import { type Outcome, samplePlayer, useLocalMachine } from './BrockPreview.tsx';
import { Machine } from './Machine.tsx';
import { Symbol } from './Symbols.tsx';

export function sampleBrock(): BrockView {
  return {
    game: 'brock', code: 'BUFF', deadline: null, now: Date.now(), waiting: [], public: true, theme: null, secret: false,
    nets: { me: 90 }, seats: 6, jackpot: { amount: 1_075, last: { name: 'Bea', amount: 1_640, at: Date.now() - 3_600_000 } },
    players: [samplePlayer, { ...samplePlayer, id: 'p1', name: 'Jules', emoji: '🌵', seat: 1, bank: 740, tunnels: { 5: 28 } }],
  };
}

function Stage({ start, outcome, width, height }: { start?: Partial<BrockPlayer>; outcome?: Outcome; width: string; height: string }) {
  const { player, play, jackpot } = useLocalMachine(start, outcome);
  return <div style={{ width, height, display: 'flex', flexDirection: 'column' }}><Machine player={player} jackpot={jackpot} play={play} /></div>;
}

const meta: Meta = { title: 'Brock Bottom', excludeStories: /^sample/, parameters: { layout: 'fullscreen' } };
export default meta;
type Story = StoryObj;

const rush = { bonus: { left: 2, bet: 10, total: 20, gems: [0, 1, 0, 5, 0, 2, 0, 0, 10, 1, 0, 0, 25, 0, 1] } };
const phone = { viewport: { value: 'phone', isRotated: false } };
export const Wide: Story = { render: () => <Stage width="1200px" height="800px" /> };
export const Phone: Story = { globals: phone, render: () => <Stage width="100vw" height="100dvh" /> };
export const Breakthrough: Story = { render: () => <Stage outcome="through" start={{ tunnels: { 5: 29 } }} width="1200px" height="800px" /> };
export const JackpotSpin: Story = { render: () => <Stage outcome="jackpot" width="1200px" height="800px" /> };
export const DiamondRush: Story = { render: () => <Stage start={rush} width="1200px" height="800px" /> };
export const DiamondRushPhone: Story = { globals: phone, render: () => <Stage start={rush} width="100vw" height="100dvh" /> };

/** Every symbol, and a diamond of each colour. */
export const Art: Story = {
  render: () => (
    <div class="bb-room" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: '12px', padding: '16px' }}>
      {(['emerald', 'amethyst', 'sapphire', 'ruby', 'lantern', 'shaker', 'dumbbell', 'helmet', 'wild', 'pick', 'rock'] as Tile[]).map((t) => <div key={t} style={{ width: '120px' }}><Symbol tile={t} /></div>)}
      {[1, 2, 5, 10, 25, 100].map((gem) => <div key={gem} style={{ width: '120px' }}><Symbol tile="diamond" gem={gem} prize={`$${gem * 5}`} /></div>)}
    </div>
  ),
};
