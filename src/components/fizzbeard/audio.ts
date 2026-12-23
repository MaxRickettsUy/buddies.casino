import { useEffect, useRef } from 'preact/hooks';
import { slotTone } from '../../sound.ts';

const pitch = (n: number) => 440 * 2 ** ((n - 69) / 12);

/**
 * An original cellar jig in 6/8: a reedy whistle over an oom-pah, never quite in tune. Happy Hour
 * plays it higher and faster, and each swig bends it a little further.
 */
const VERSE = [62, 0, 65, 69, 0, 67, 65, 0, 64, 62, 0, 0, 60, 0, 64, 67, 0, 65, 64, 0, 60, 62, 0, 0];
const CHORUS = [74, 0, 72, 69, 0, 70, 72, 0, 69, 65, 0, 0, 67, 69, 70, 69, 0, 65, 64, 62, 61, 62, 0, 0];
const BASS = [38, 38, 36, 38, 34, 41, 33, 38];

export function useJig(on: boolean, happy: boolean, tipsy: number) {
  const beat = useRef(0);
  const wobble = useRef(tipsy);
  wobble.current = tipsy;
  useEffect(() => {
    if (!on) return;
    const tune = [...VERSE, ...CHORUS];
    const tick = () => {
      const i = beat.current++ % tune.length;
      const root = BASS[Math.floor(i / 6)];
      // The whole band drifts sharp and flat together, further the more he's had.
      const drift = 1 + Math.sin(beat.current / 5) * (0.004 + wobble.current * 0.022);
      if (i % 6 === 0) slotTone(pitch(root) * drift, 0.3, 0.32, 'triangle');
      if (i % 6 === 3) for (const n of [12, 15, 19]) slotTone(pitch(root + n) * drift, 0.13, 0.05, 'triangle');
      const n = tune[i] && tune[i] + (happy ? 5 : 0);
      if (n) for (const r of [1, 1.007]) slotTone(pitch(n) * r * drift, 0.26, 0.06, 'square', pitch(n) * r * drift * (1 - wobble.current * 0.015));
    };
    const timer = window.setInterval(tick, happy ? 135 : 185);
    return () => clearInterval(timer);
  }, [on, happy]);
}

/** A reel stopping: a knock on a barrel, lower from left to right. */
export const reelStop = (col: number) => slotTone(210 - col * 14, 0.13, 0.75, 'triangle', 80);

/** A drop into a ball. The note rises with how full it is, and is higher for a smaller one. */
export function glug(fill: number, size = 1) {
  const hz = (240 + fill * 260) / size;
  slotTone(hz, 0.11, 0.55, 'sine', hz * 1.9);
  slotTone(hz * 1.3, 0.09, 0.3, 'sine', hz * 2.4, 0.1);
}

/** A pull on the straw, ending in a gulp. */
export function swig(count: number) {
  for (let i = 0; i < 4; i++) slotTone(150 + i * 45, 0.08, 0.14, 'sawtooth', 210 + i * 60, i * 0.055);
  slotTone(420 + count * 22, 0.16, 0.6, 'sine', 170, 0.25);
}

/** Hic! Then the wand goes off. */
export function hiccup() {
  slotTone(330, 0.09, 0.7, 'triangle', 760);
  slotTone(610, 0.05, 0.3, 'square', 350, 0.09);
  for (let i = 0; i < 6; i++) slotTone(1250 + i * 230, 0.18, 0.16, 'sine', 1700 + i * 230, 0.3 + i * 0.05);
}

/** A win: a run up the scale, longer for more. */
export function chime(size: number) {
  const notes = [69, 74, 77, 81, 86, 89, 93].slice(0, 2 + size);
  for (const [i, n] of notes.entries()) slotTone(pitch(n), 0.34, 0.36, 'triangle', pitch(n), i * 0.075);
}

/** The ball runs over: a long rising rumble, the pop, and a cheer. */
export function overflowing() {
  for (let i = 0; i < 14; i++) slotTone(140 + i * 34, 0.12, 0.34, 'sine', 260 + i * 52, i * 0.075);
  slotTone(130, 0.4, 0.9, 'triangle', 42, 1.1);
  for (const [i, n] of [62, 69, 74, 78, 81, 86].entries()) slotTone(pitch(n), 0.6, 0.32, 'triangle', pitch(n), 1.25 + i * 0.09);
}

/** A small ball runs over: a quick rising fizz and a cork. */
export function fizzingOver() {
  for (let i = 0; i < 9; i++) slotTone(300 + i * 70, 0.09, 0.24, 'sine', 460 + i * 90, i * 0.05);
  slotTone(240, 0.16, 0.7, 'triangle', 90, 0.48);
}

/** The jackpot: bells up two octaves, then a shower of coins. */
export function jackpotBells() {
  for (const [i, n] of [62, 66, 69, 74, 78, 81, 86].entries()) for (const r of [1, 2.01]) slotTone(pitch(n) * r, 0.7, 0.3 / r, 'triangle', pitch(n) * r, i * 0.11);
  for (let i = 0; i < 22; i++) slotTone(1900 + ((i * 577) % 1500), 0.09, 0.13, 'sine', 2300 + ((i * 577) % 1500), 0.75 + i * 0.07);
}

/** The nth bubble bursts. */
export function pop(n: number) {
  slotTone(520 + n * 130, 0.06, 0.7, 'sine', 1500 + n * 200);
  slotTone(pitch([74, 78, 81][n % 3]), 0.4, 0.34, 'triangle', pitch([74, 78, 81][n % 3]), 0.05);
}
