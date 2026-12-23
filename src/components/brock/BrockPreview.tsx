import { useState } from 'preact/hooks';
import { dig, spin } from '../../../server/brock/spin.ts';
import { TUNNEL, type BrockPlayer, type BrockSpin, tunnelAfter } from '../../../shared/brock.ts';
import { JACKPOT_CONTRIB_CENTS, JACKPOT_SEED, type JackpotView } from '../../../shared/slots.ts';
import { Machine } from './Machine.tsx';

export type Outcome = '' | 'through' | 'lucky' | 'suspense' | 'smash' | 'picks' | 'big' | 'motherlode' | 'jackpot';
const count = (s: BrockSpin, tile: string) => s.dealt.filter((t) => t === tile).length;
const WANTED: Record<Outcome, (s: BrockSpin) => boolean> = {
  '': () => true,
  through: (s) => count(s, 'pick') > 0,
  lucky: (s) => s.lucky,
  suspense: (s) => count(s, 'diamond') === 2 && s.dealt[4] !== 'diamond' && s.dealt[9] !== 'diamond' && s.dealt[14] !== 'diamond',
  smash: (s) => s.smashed.length > 0 && s.paid > s.bet,
  picks: (s) => count(s, 'pick') > 2,
  big: (s) => s.paid >= s.bet * 12,
  motherlode: (s) => !s.free || s.landed.length > 1 || s.motherlode,
  jackpot: () => true,
};
const random = (n: number) => Math.floor(Math.random() * n);

export const samplePlayer: BrockPlayer = {
  id: 'me', name: 'Max', emoji: '🦊', seat: 0, npc: false, connected: true, bank: 1_240, serial: 0, tunnels: { 5: 17, 10: 4 }, bonus: null, last: null,
};

/** A machine that settles its own spins with pretend chips, spun until one does what's asked. */
export function useLocalMachine(start: Partial<BrockPlayer> = {}, wanted: Outcome = '') {
  const [player, setPlayer] = useState<BrockPlayer>({ ...samplePlayer, ...start });
  const [outcome, setOutcome] = useState<Outcome>(wanted);
  const [cents, setCents] = useState(218_500);
  const [winner, setWinner] = useState<JackpotView['last']>(null);
  const play = (bet: number) => {
    // The last foot, when that's what's asked for: a tunnel only comes out by being dug.
    const before = outcome === 'through' && !player.bonus ? TUNNEL - 1 : (player.tunnels[bet] ?? 0);
    const once = () => (player.bonus ? dig(player.bonus, before, random) : spin(bet, before, random));
    let result = once();
    for (let i = 0; i < 300_000 && !(result.free && outcome !== 'motherlode') && !WANTED[outcome](result); i++) result = once();
    // The pot never pays by chance here: only when it's asked for.
    if (!result.free) {
      const pot = cents + bet * JACKPOT_CONTRIB_CENTS;
      if (outcome === 'jackpot') {
        const jackpot = Math.floor(pot / 100);
        result = { ...result, jackpot, paid: result.paid + jackpot, total: result.total + jackpot };
        setWinner({ name: player.name, amount: jackpot, at: Date.now() });
        setCents(JACKPOT_SEED * 100);
      } else setCents(pot);
    }
    setPlayer({
      ...player, serial: player.serial + 1, last: result, bonus: result.bonus, tunnels: { ...player.tunnels, [bet]: tunnelAfter(result) },
      bank: player.bank + result.paid - (result.free ? 0 : bet),
    });
  };
  return { player, play, outcome, setOutcome, jackpot: { amount: Math.floor(cents / 100), last: winner } };
}

/** Development only: the real spins, on this page alone, with a choice of what lands. `?dug=` sets the $5 tunnel, and `?want=` the choice. */
export function BrockPreview() {
  const query = new URLSearchParams(location.search);
  const { player, play, outcome, setOutcome, jackpot } = useLocalMachine({ tunnels: { ...samplePlayer.tunnels, ...(query.has('dug') && { 5: Number(query.get('dug')) }) } }, (query.get('want') ?? '') as Outcome);
  return (
    <div style={{ height: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <Machine player={player} jackpot={jackpot} play={play} tools={
        <select aria-label="Preview spin" value={outcome} onChange={(e) => setOutcome(e.currentTarget.value as Outcome)}>
          <option value="">Random spin</option>
          <option value="through">Breakthrough</option>
          <option value="lucky">Three diamonds</option>
          <option value="suspense">Two diamonds</option>
          <option value="smash">Smash</option>
          <option value="picks">Picks</option>
          <option value="big">Big win</option>
          <option value="motherlode">Motherlode</option>
          <option value="jackpot">Jackpot</option>
        </select>
      } />
    </div>
  );
}
