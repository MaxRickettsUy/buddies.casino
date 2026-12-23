import { useEffect, useRef } from 'preact/hooks';
import { slotTone } from '../../sound.ts';

const pitch = (n: number) => 440 * 2 ** ((n - 69) / 12);

/**
 * An original work song: a stomp, a clank on the off beat and a bright tune in G pentatonic over
 * the top. A Diamond Rush plays it faster and a fourth up.
 */
const TUNE = [67, 0, 71, 74, 0, 71, 76, 74, 71, 0, 69, 71, 0, 67, 64, 0, 67, 0, 71, 74, 0, 76, 79, 76, 74, 71, 74, 0, 69, 0, 67, 0];
const BASS = [43, 43, 40, 40, 48, 48, 50, 38];

export function useWorkSong(on: boolean, rush: boolean) {
  const beat = useRef(0);
  useEffect(() => {
    if (!on) return;
    const up = rush ? 5 : 0;
    const tick = () => {
      const i = beat.current++ % TUNE.length;
      const root = BASS[Math.floor(i / 4)] + up;
      if (i % 4 === 0) { slotTone(110, 0.14, 0.42, 'sine', 45); slotTone(pitch(root), 0.26, 0.3, 'triangle'); }
      if (i % 4 === 2) { slotTone(2100, 0.05, 0.05, 'square', 1700); for (const n of [12, 16, 19]) slotTone(pitch(root + n), 0.12, 0.045, 'triangle'); }
      if (i % 4 === 3) slotTone(pitch(root + 7), 0.1, 0.16, 'triangle');
      if (TUNE[i]) for (const r of [1, 1.005]) slotTone(pitch(TUNE[i] + up) * r, 0.2, 0.055, 'square');
    };
    const timer = window.setInterval(tick, rush ? 118 : 158);
    return () => clearInterval(timer);
  }, [on, rush]);
}

/** A reel stopping: a boulder set down, lower from left to right. */
export const reelStop = (col: number) => slotTone(230 - col * 16, 0.13, 0.75, 'triangle', 75);

/** The pickaxe on rock. */
export function clink(n = 0) {
  slotTone(1500 + n * 140, 0.07, 0.3, 'square', 900);
  slotTone(3100 + n * 200, 0.16, 0.16, 'sine', 2900);
  slotTone(150, 0.1, 0.7, 'triangle', 60);
}

/** The nth diamond on the board: a bell, higher each time. */
export function ding(n: number) {
  const note = [79, 81, 83, 86, 88, 91, 93, 95, 98, 100, 103, 105, 107, 110, 112][Math.min(14, n - 1)] - 7;
  slotTone(pitch(note), 0.5, 0.42, 'triangle', pitch(note));
  slotTone(pitch(note) * 2.01, 0.35, 0.18, 'sine', pitch(note) * 2.01, 0.02);
  slotTone(pitch(note + 12), 0.25, 0.14, 'sine', pitch(note + 19), 0.07);
}

/** A whole reel smashed: a wind-up, then everything lands at once. */
export function smash() {
  slotTone(180, 0.24, 0.4, 'sawtooth', 620);
  slotTone(120, 0.5, 1, 'triangle', 32, 0.25);
  slotTone(85, 0.35, 0.6, 'square', 30, 0.25);
  for (let i = 0; i < 6; i++) slotTone(700 - i * 80, 0.09, 0.2, 'square', 240, 0.28 + i * 0.045);
}

/** Digging in the Rush: rubble. */
export function rumble() {
  for (let i = 0; i < 6; i++) slotTone(95 + ((i * 37) % 60), 0.09, 0.32, 'triangle', 55, i * 0.075);
}

/** A dig that turned up nothing. */
export const thud = () => slotTone(170, 0.2, 0.55, 'triangle', 70);

/** Two diamonds down, and reels still turning. */
export function suspense() {
  for (let i = 0; i < 9; i++) slotTone(pitch(67 + i), 0.09, 0.2, 'triangle', pitch(68 + i), i * 0.085);
}

/** A win: a run up the scale, longer for more. */
export function chime(size: number) {
  const notes = [67, 71, 74, 79, 83, 86, 91, 95].slice(0, 2 + size);
  for (const [i, n] of notes.entries()) slotTone(pitch(n), 0.34, 0.36, 'triangle', pitch(n), i * 0.07);
}

/** Through to the diamonds: the wall goes, and light pours out. */
export function breakthrough() {
  smash();
  for (const [i, n] of [67, 71, 74, 79, 83, 86, 91].entries()) for (const r of [1, 2.01]) slotTone(pitch(n) * r, 0.8, 0.32 / r, 'triangle', pitch(n) * r, 0.5 + i * 0.08);
}

/** The jackpot: bells up two octaves, then a shower of coins. */
export function jackpotBells() {
  for (const [i, n] of [67, 71, 74, 79, 83, 86, 91].entries()) for (const r of [1, 2.01]) slotTone(pitch(n) * r, 0.7, 0.3 / r, 'triangle', pitch(n) * r, i * 0.11);
  for (let i = 0; i < 22; i++) slotTone(1900 + ((i * 577) % 1500), 0.09, 0.13, 'sine', 2300 + ((i * 577) % 1500), 0.75 + i * 0.07);
}
