import type { Meta, StoryObj } from '@storybook/preact-vite';
import type { BubblePlayer, BubbleView } from '../../../shared/bubble.ts';
import { busyPlayer, samplePlayer, useLocalMachine } from './BubblePreview.tsx';
import { Machine } from './Machine.tsx';

export function sampleBubble(): BubbleView {
  return {
    game: 'bubble', code: 'DOME', deadline: null, now: Date.now(), waiting: [], public: true, theme: null, secret: false,
    nets: { me: 60 }, seats: 6, players: [busyPlayer, { ...samplePlayer, id: 'p1', name: 'Jules', emoji: '🌵', seat: 1, bank: 740 }],
  };
}

function Stage({ start, total, width, height }: { start?: Partial<BubblePlayer>; total?: number; width: string; height: string }) {
  const { player, play } = useLocalMachine(start, total);
  return <div style={{ width, height, display: 'flex', flexDirection: 'column' }}><Machine player={player} play={play} /></div>;
}

const meta: Meta = { title: 'Bubble Craps', excludeStories: /^sample/, parameters: { layout: 'fullscreen' } };
export default meta;
type Story = StoryObj;

const phone = { viewport: { value: 'phone', isRotated: false } };
export const Wide: Story = { render: () => <Stage width="1200px" height="800px" /> };
export const MidRound: Story = { render: () => <Stage start={busyPlayer} width="1200px" height="800px" /> };
export const PointMade: Story = { render: () => <Stage start={busyPlayer} total={6} width="1200px" height="800px" /> };
export const SevenOut: Story = { render: () => <Stage start={busyPlayer} total={7} width="1200px" height="800px" /> };
export const Phone: Story = { globals: phone, render: () => <Stage start={busyPlayer} width="100vw" height="100dvh" /> };
