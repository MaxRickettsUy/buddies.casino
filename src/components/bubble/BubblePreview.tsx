import { useState } from 'preact/hooks';
import { type Bets, type BubblePlayer, betTotal, emptyFelt, settle } from '../../../shared/bubble.ts';
import { Machine } from './Machine.tsx';

export const samplePlayer: BubblePlayer = {
  id: 'me', name: 'Max', emoji: '🦊', seat: 0, npc: false, connected: true, bank: 1_240, serial: 0, last: null,
  ...emptyFelt(), recent: [[5, 4], [3, 4], [6, 6], [2, 2], [1, 5], [3, 5]],
};
/** One with a round well under way. */
export const busyPlayer: BubblePlayer = {
  ...samplePlayer, point: 6, hits: [2, 4, 6, 9],
  bets: { pass: 10, 'odds-pass': 50, come9: 10, 'odds-come9': 20, place8: 12, buy4: 40, field: 5, low: 5, all: 5, hard8: 5, yo: 1 },
};
const die = () => 1 + Math.floor(Math.random() * 6);

/** A machine that settles its own rolls with pretend chips. `total` is what they come to; 0 leaves it to chance. */
export function useLocalMachine(start: Partial<BubblePlayer> = {}, total = 0) {
  const [player, setPlayer] = useState<BubblePlayer>({ ...samplePlayer, ...start });
  const [want, setWant] = useState(total);
  const play = (bets: Bets) => {
    let dice: [number, number] = [die(), die()];
    while (want && dice[0] + dice[1] !== want) dice = [die(), die()];
    const { roll, after } = settle({ point: player.point, hits: player.hits, bets }, dice);
    setPlayer({
      ...player, ...after, serial: player.serial + 1, last: roll, recent: [dice, ...player.recent].slice(0, 20),
      bank: player.bank - (betTotal(bets) - betTotal(player.bets)) + roll.back,
    });
  };
  return { player, play, want, setWant };
}

/** Development only: the real rules on this page alone, with a choice of what's rolled. `?busy` starts mid-round. */
export function BubblePreview() {
  const { player, play, want, setWant } = useLocalMachine(new URLSearchParams(location.search).has('busy') ? busyPlayer : {});
  return (
    <div style={{ height: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <Machine player={player} play={play} tools={
        <select aria-label="Preview roll" value={want} onChange={(e) => setWant(Number(e.currentTarget.value))}>
          <option value={0}>Random</option>
          {Array.from({ length: 11 }, (_, i) => <option key={i} value={i + 2}>Roll {i + 2}</option>)}
        </select>
      } />
    </div>
  );
}
