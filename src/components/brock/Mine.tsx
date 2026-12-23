import { useEffect, useRef, useState } from 'preact/hooks';
import type { MineScene, MineState } from './brockScene.ts';

export type Locate = () => { x: number; y: number } | null;

interface Props extends MineState {
  /** Filled in with a way to find where the pickaxe lands, in the window's pixels. */
  locate: { current: Locate | null };
}

/**
 * Brock's mine, in three.js (brockScene.ts), which is fetched the first time a machine is shown.
 * If the device can't do WebGL, a still picture of it (BrockArt.tsx) stands in.
 */
export function Mine({ locate, ...state }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const picture = useRef<HTMLDivElement>(null);
  const scene = useRef<MineScene | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const latest = useRef<MineState>(state);
  latest.current = state;

  useEffect(() => {
    let alive = true;
    let watch: ResizeObserver | null = null;
    const lost = (e: Event) => { e.preventDefault(); if (alive) setFailed(true); };
    const surface = canvas.current!;
    surface.addEventListener('webglcontextlost', lost);
    import('./brockScene.ts')
      .then(async ({ createMineScene }) => {
        if (!alive) return;
        const s = await createMineScene(surface, { still: matchMedia('(prefers-reduced-motion: reduce)').matches });
        if (!alive) return s.dispose();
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
  }, [state.progress, state.mood, state.hits, state.smashes, state.open]);

  locate.current = () => {
    const box = (canvas.current ?? picture.current)?.getBoundingClientRect();
    const at = scene.current?.locate() ?? { x: 0.3, y: 0.4 };
    return box ? { x: box.left + box.width * at.x, y: box.top + box.height * at.y } : null;
  };

  if (failed) return <div ref={picture} class="bb-mine bb-still ready" />;
  return <canvas ref={canvas} class={`bb-mine${ready ? ' ready' : ''}`} aria-hidden="true" />;
}
