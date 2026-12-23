import type { Meta, StoryObj } from '@storybook/preact-vite';
import { FLAVOURS, type FizzPlayer, type FizzbeardView, type Tile } from '../../../shared/fizzbeard.ts';
import { type Outcome, samplePlayer, useLocalMachine } from './FizzbeardPreview.tsx';
import { Fizzbeard, type Mood, brewOf } from './Fizzbeard.tsx';
import { Machine } from './Machine.tsx';
import { Symbol } from './Symbols.tsx';

export function sampleFizzbeard(): FizzbeardView {
  return {
    game: 'fizzbeard', code: 'BREW', deadline: null, now: Date.now(), waiting: [], public: true, theme: null, secret: false,
    nets: { me: -35 }, seats: 6, jackpot: { amount: 2_185, last: { name: 'Bea', amount: 1_640, at: Date.now() - 3_600_000 } },
    players: [samplePlayer, { ...samplePlayer, id: 'p1', name: 'Jules', emoji: '🌵', seat: 1, bank: 740, fizz: { mini: 2, minor: 12, fizz: 4 }, flavour: 3 }],
  };
}

function Stage({ start, outcome, width, height }: { start?: Partial<FizzPlayer>; outcome?: Outcome; width: string; height: string }) {
  const { player, play, jackpot } = useLocalMachine(start, outcome);
  return <div style={{ width, height, display: 'flex', flexDirection: 'column' }}><Machine player={player} jackpot={jackpot} play={play} /></div>;
}

const meta: Meta = { title: "Fizzbeard's Folly", excludeStories: /^sample/, parameters: { layout: 'fullscreen' } };
export default meta;
type Story = StoryObj;

const hour = { bonus: { left: 6, bet: 10, swigs: 7, total: 240 } };
const phone = { viewport: { value: 'phone', isRotated: false } };
export const Wide: Story = { render: () => <Stage width="1200px" height="800px" /> };
export const Phone: Story = { globals: phone, render: () => <Stage width="100vw" height="100dvh" /> };
export const JackpotSpin: Story = { render: () => <Stage outcome="jackpot" width="1200px" height="800px" /> };
export const HiccupFit: Story = { render: () => <Stage start={{ bonus: { fit: true, left: 2, bet: 10, swigs: 1, total: 60 } }} width="1200px" height="800px" /> };
export const HappyHour: Story = { render: () => <Stage start={hour} width="1200px" height="800px" /> };
export const HappyHourPhone: Story = { globals: phone, render: () => <Stage start={hour} width="100vw" height="100dvh" /> };

/** Every symbol, then him in each mood and flavour. */
export const Art: Story = {
  render: () => (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', padding: '16px', background: '#f3e6c8', ...brewOf(0) }}>
      {(['lime', 'cherry', 'orange', 'berry', 'toadstool', 'book', 'cat', 'hat', 'wild', 'mini', 'minor', 'fizz'] as Tile[]).map((t) => <div key={t} style={{ width: '120px' }}><Symbol tile={t} /></div>)}
      {FLAVOURS.map((f, i) => (
        <div key={f.name} style={{ width: '300px', background: '#2c3350' }}>
          <Fizzbeard fill={0.15 + i * 0.16} flavour={i} mood={(['idle', 'hiccup', 'swig', 'cheer', 'alarm', 'idle'] as Mood[])[i]} tipsy={i / 5} spilling={i === 4} />
        </div>
      ))}
    </div>
  ),
};
