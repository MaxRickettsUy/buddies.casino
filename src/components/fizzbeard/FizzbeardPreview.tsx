import { useState } from 'preact/hooks';
import { spin } from '../../../server/fizzbeard/spin.ts';
import { FLAVOURS, type FizzPlayer, type FizzSpin, emptied, isFizz } from '../../../shared/fizzbeard.ts';
import { Machine } from './Machine.tsx';

export type Outcome = '' | 'overflow' | 'minor' | 'mini' | 'hiccup' | 'fizz' | 'big';
const WANTED: Record<Outcome, (s: FizzSpin) => boolean> = {
  '': () => true,
  overflow: (s) => s.over.includes('fizz') || s.free,
  minor: (s) => (s.over.includes('minor') && !!s.bonus?.fit) || s.free,
  mini: (s) => s.over.includes('mini') || s.free,
  hiccup: (s) => s.hexed.length > 2 && s.paid > s.bet,
  fizz: (s) => s.dealt.filter(isFizz).length > 2,
  big: (s) => s.paid >= s.bet * 12,
};
const random = (n: number) => Math.floor(Math.random() * n);

export const samplePlayer: FizzPlayer = {
  id: 'me', name: 'Max', emoji: '🦊', seat: 0, npc: false, connected: true, bank: 1_240, serial: 0, fizz: { mini: 5, minor: 9, fizz: 14 }, flavour: 0, bonus: null, last: null,
};

/** A machine that settles its own spins with pretend chips, spun until one does what's asked. */
export function useLocalMachine(start: Partial<FizzPlayer> = {}) {
  const [player, setPlayer] = useState<FizzPlayer>({ ...samplePlayer, ...start });
  const [outcome, setOutcome] = useState<Outcome>('');
  const play = (bet: number) => {
    let result = spin(bet, player.bonus, player.fizz, random);
    for (let i = 0; i < 300_000 && !WANTED[outcome](result); i++) result = spin(bet, player.bonus, player.fizz, random);
    const poured = player.bonus && !player.bonus.fit && !result.bonus ? 1 : 0;
    setPlayer({
      ...player, serial: player.serial + 1, last: result, bonus: result.bonus, fizz: emptied(result),
      flavour: (player.flavour + poured) % FLAVOURS.length, bank: player.bank + result.paid - (result.free ? 0 : bet),
    });
  };
  return { player, play, outcome, setOutcome };
}

/** Development only: the real spins, on this page alone, with a choice of what lands. */
export function FizzbeardPreview() {
  const query = new URLSearchParams(location.search);
  const { player, play, outcome, setOutcome } = useLocalMachine({ flavour: Number(query.get('flavour') ?? 0), fizz: { ...samplePlayer.fizz, ...(query.has('fizz') && { fizz: Number(query.get('fizz')) }) } });
  return (
    <div style={{ height: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <Machine player={player} play={play} tools={
        <select aria-label="Preview spin" value={outcome} onChange={(e) => setOutcome(e.currentTarget.value as Outcome)}>
          <option value="">Random spin</option>
          <option value="overflow">Overflow</option>
          <option value="minor">Minor</option>
          <option value="mini">Mini</option>
          <option value="hiccup">Hiccup</option>
          <option value="fizz">Fizz</option>
          <option value="big">Big win</option>
        </select>
      } />
    </div>
  );
}
