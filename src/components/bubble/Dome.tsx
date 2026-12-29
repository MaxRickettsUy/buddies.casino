import { useEffect, useRef, useState } from 'preact/hooks';
import type { Dice } from '../../../shared/craps.ts';
import { loadDiceSound, playDiceThrow } from '../../sound.ts';
import { Die } from '../craps/Dice.tsx';
import type { DomeScene } from './domeScene.ts';

export interface Roll { id: number; dice: Dice }

/** Longer than any throw, in case the page can't draw one (it's hidden, say). */
const LATEST = 5000;

/**
 * The machine's dome, in three.js (domeScene.ts), which is fetched the first time one is shown. If
 * the device can't do WebGL, two flat dice stand in. A new `roll` throws the dice, and `onLanded`
 * hears when they rest; taking `roll` away before that skips to the end.
 */
export function Dome({ dice, roll, wins, onLanded }: { dice: Dice; roll: Roll | null; wins: number; onLanded: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<DomeScene | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const start = useRef(dice);
  const landed = useRef(onLanded);
  landed.current = onLanded;

  useEffect(loadDiceSound, []);
  useEffect(() => {
    let alive = true;
    let watch: ResizeObserver | null = null;
    const lost = (e: Event) => { e.preventDefault(); if (alive) setState('failed'); };
    const surface = canvas.current!;
    surface.addEventListener('webglcontextlost', lost);
    import('./domeScene.ts')
      .then(({ createDomeScene }) => {
        if (!alive) return;
        const s = createDomeScene(surface, { dice: start.current, still: matchMedia('(prefers-reduced-motion: reduce)').matches });
        scene.current = s;
        const fit = () => s.resize(surface.clientWidth, surface.clientHeight);
        fit();
        watch = new ResizeObserver(fit);
        watch.observe(surface);
        setState('ready');
      })
      .catch(() => alive && setState('failed'));
    return () => {
      alive = false;
      watch?.disconnect();
      surface.removeEventListener('webglcontextlost', lost);
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  useEffect(() => {
    if (!roll) return scene.current?.finish();
    // Until the dome is up, dice that land show in it when it is.
    start.current = roll.dice;
    let over = false;
    const done = () => { if (!over) { over = true; landed.current(); } };
    const drawn = state === 'ready' && scene.current;
    if (drawn) drawn.roll(roll.dice, done);
    // With moving pictures off they've landed already, so there's no throw to hear.
    const hush = over ? undefined : playDiceThrow();
    const timer = setTimeout(done, drawn ? LATEST : 900);
    return () => { if (!over) hush?.(); over = true; clearTimeout(timer); };
  }, [roll?.id]);

  useEffect(() => { if (wins) scene.current?.celebrate(); }, [wins]);

  if (state === 'failed') return <div class={`bub-flat${roll ? ' rolling' : ''}`}>{(roll?.dice ?? dice).map((face, i) => <Die key={i} face={face} size={64} />)}</div>;
  return <canvas ref={canvas} class={`bub-dome${state === 'ready' ? ' ready' : ''}`} aria-hidden="true" />;
}
