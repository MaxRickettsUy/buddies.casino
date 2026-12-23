import { useEffect, useRef, useState } from 'preact/hooks';
import { type Ball, SMALL_BREWS } from '../../../shared/fizzbeard.ts';
import type { ShelfScene } from './shelfScene.ts';

export const SMALL = ['minor', 'mini'] as const;
export type Small = (typeof SMALL)[number];

/** Where the balls stand, as the minor's radius goes: the picture's size, and each one's middle and radius. */
export const SHELF = { width: 4.5, height: 2.95, minor: { x: 1.2, r: 1 }, mini: { x: 3.4, r: 0.72 } };

export interface ShelfState {
  fill: Record<Small, number>;
  spilling: Record<Small, boolean>;
  /** Counts up with each drop caught. */
  splash: Record<Small, number>;
}

/** Where a small ball's mouth is, in the window's pixels. */
export type LocateSmall = (kind: Small) => { x: number; y: number } | null;

export const isSmall = (ball: Ball): ball is Small => ball !== 'fizz';

/**
 * The minor and mini balls, on a shelf of their own: three.js (shelfScene.ts), or drawn flat where
 * there's no WebGL.
 */
export function Shelf({ locate, ...state }: ShelfState & { locate: { current: LocateSmall | null } }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<ShelfScene | null>(null);
  const [failed, setFailed] = useState(false);
  const latest = useRef<ShelfState>(state);
  latest.current = state;

  useEffect(() => {
    let alive = true;
    let watch: ResizeObserver | null = null;
    const lost = (e: Event) => { e.preventDefault(); if (alive) setFailed(true); };
    const surface = canvas.current!;
    surface.addEventListener('webglcontextlost', lost);
    import('./shelfScene.ts')
      .then(({ createShelfScene }) => {
        if (!alive) return;
        const s = createShelfScene(surface, matchMedia('(prefers-reduced-motion: reduce)').matches);
        scene.current = s;
        s.setState(latest.current);
        const fit = () => s.resize(surface.clientWidth, surface.clientHeight);
        fit();
        watch = new ResizeObserver(fit);
        watch.observe(surface);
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
  }, SMALL.flatMap((k) => [state.fill[k], state.spilling[k], state.splash[k]]));

  locate.current = (kind) => {
    const at = box.current?.getBoundingClientRect();
    const { x, r } = SHELF[kind];
    return at ? { x: at.left + (at.width * x) / SHELF.width, y: at.top + at.height * (1 - (r * 2.28) / SHELF.height) } : null;
  };

  return (
    <div class="fz-shelf">
      <div ref={box} class="fz-shelf-balls" style={{ aspectRatio: `${SHELF.width} / ${SHELF.height}` }}>
        {failed ? <Flat {...state} /> : <canvas ref={canvas} aria-hidden="true" />}
      </div>
      <div class="fz-shelf-board">
        {SMALL.map((k) => <span key={k} style={{ left: `${(SHELF[k].x / SHELF.width) * 100}%` }}>{k === 'mini' ? 'Mini' : 'Minor'}</span>)}
      </div>
    </div>
  );
}

function Flat({ fill, spilling }: ShelfState) {
  const { width, height } = SHELF;
  return (
    <svg viewBox={`0 0 ${width * 100} ${height * 100}`} aria-hidden="true">
      {SMALL.map((k) => {
        const { x, r } = SHELF[k];
        const { hi, mid } = SMALL_BREWS[k];
        const full = 2 * r * fill[k];
        // The brew's top is a chord of the glass.
        const half = Math.sqrt(Math.max(0, r * r - (full - r) ** 2)) * 0.93;
        const top = height - full;
        const at = (n: number) => (n * 100).toFixed(1);
        return (
          <g key={k} stroke="#23163a" stroke-width="7" stroke-linejoin="round">
            <path d={`M${at(x - r * 0.25)} ${at(height - r * 1.9)} V${at(height - r * 2.26)} H${at(x + r * 0.25)} V${at(height - r * 1.9)}`} fill="#dff3fa55" />
            <circle cx={at(x)} cy={at(height - r)} r={at(r * 0.97)} fill="#dff3fa33" />
            <path d={`M${at(x - half)} ${at(top)} A${at(r * 0.93)} ${at(r * 0.93)} 0 ${full > r ? 1 : 0} 0 ${at(x + half)} ${at(top)}Z`} fill={mid} stroke="none" />
            {spilling[k] && <circle cx={at(x)} cy={at(height - r * 2.3)} r={at(r * 0.4)} fill={hi} />}
          </g>
        );
      })}
    </svg>
  );
}
