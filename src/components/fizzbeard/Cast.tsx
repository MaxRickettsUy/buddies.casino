import { useEffect, useRef, useState } from 'preact/hooks';
import { Fizzbeard, type Mood } from './Fizzbeard.tsx';
import type { CastScene, CastState } from './fizzScene.ts';

export type Locate = (what: 'neck' | 'wand') => { x: number; y: number } | null;

interface Props {
  fill: number;
  flavour: number;
  mood: Mood;
  tipsy: number;
  spilling: boolean;
  splash: number;
  /** Filled in with a way to find the bottle's mouth and the wand's star, in the window's pixels. */
  locate: { current: Locate | null };
}

/** The same two places on the flat drawing's 620 × 760. */
const FLAT = { neck: [285, 298], wand: [583, 370] } as const;

/**
 * Fizzbeard and his ball, in three.js (fizzScene.ts), which is fetched the first time a machine is
 * shown. If the device can't do WebGL, the flat drawing (Fizzbeard.tsx) stands in.
 */
export function Cast({ locate, ...state }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const flat = useRef<HTMLDivElement>(null);
  const scene = useRef<CastScene | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const latest = useRef<CastState>(state);
  latest.current = state;

  useEffect(() => {
    let alive = true;
    let watch: ResizeObserver | null = null;
    const lost = (e: Event) => { e.preventDefault(); if (alive) setFailed(true); };
    const surface = canvas.current!;
    surface.addEventListener('webglcontextlost', lost);
    import('./fizzScene.ts')
      .then(({ createCastScene }) => {
        if (!alive) return;
        const s = createCastScene(surface, { still: matchMedia('(prefers-reduced-motion: reduce)').matches });
        scene.current = s;
        s.setState(latest.current);
        const fit = () => s.resize(surface.clientWidth, surface.clientHeight);
        fit();
        watch = new ResizeObserver(fit);
        watch.observe(surface);
        setReady(true);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
      watch?.disconnect();
      surface.removeEventListener('webglcontextlost', lost);
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  useEffect(() => {
    scene.current?.setState(state);
  }, [state.fill, state.flavour, state.mood, state.tipsy, state.spilling, state.splash]);

  locate.current = (what) => {
    const svg = flat.current?.querySelector('svg')?.getBoundingClientRect();
    if (svg) return { x: svg.left + (svg.width * FLAT[what][0]) / 620, y: svg.top + (svg.height * FLAT[what][1]) / 760 };
    const box = canvas.current?.getBoundingClientRect();
    const at = scene.current?.locate(what) ?? { x: 0.45, y: 0.4 };
    return box ? { x: box.left + box.width * at.x, y: box.top + box.height * at.y } : null;
  };

  if (failed) return <div ref={flat} class="fz-flat"><Fizzbeard {...state} /></div>;
  return <canvas ref={canvas} class={`fz-cast3d${ready ? ' ready' : ''}`} aria-hidden="true" />;
}
