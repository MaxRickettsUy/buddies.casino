import { useEffect, useRef } from 'preact/hooks';
import type { Tile } from '../../../shared/brock.ts';
import type { Mood } from './brockScene.ts';
import { Symbol } from './Symbols.tsx';
import './brock.css';

/** The picture's reels, left to right: three, so they still read at the size of a door. */
const REELS: Tile[][] = [['ruby', 'sunstone', 'emerald'], ['diamond', 'wild', 'sapphire'], ['amethyst', 'sunstone', 'opal']];

/**
 * /brock-art: Brock and his reels, filling the window, for the lobby's still picture
 * (public/art/brock.jpg, at 960 by 540), and with `?alone`, only the mine, for the picture shown
 * when a device can't do WebGL (public/art/brock-mine.jpg, at 1200 by 580). Development only.
 * Screenshot it once `window.artReady` is set, and save that as a JPEG. `?mood=`, `?progress=`,
 * `?open` and `?freeze=` (seconds into a swing) pose him.
 */
export function BrockArt() {
  const q = new URLSearchParams(location.search);
  const alone = q.has('alone');
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let dispose = () => {};
    void import('./brockScene.ts').then(async ({ createMineScene }) => {
      await document.fonts.load('italic 800 80px "Bodoni Moda Variable"');
      if (!canvas.current) return;
      const s = await createMineScene(canvas.current, { still: true, freeze: q.has('freeze') ? Number(q.get('freeze')) : undefined });
      if (!canvas.current) return s.dispose();
      s.setState({ progress: Number(q.get('progress') ?? 0.75), mood: (q.get('mood') ?? 'idle') as Mood, hits: 0, smashes: 0, open: q.has('open') });
      s.resize(canvas.current.clientWidth, canvas.current.clientHeight);
      dispose = s.dispose;
      requestAnimationFrame(() => requestAnimationFrame(() => ((window as unknown as { artReady: boolean }).artReady = true)));
    });
    return () => dispose();
  }, []);
  document.title = 'Brock Bottom art | buddies.casino';
  return (
    <div class="bb-room" style={{ position: 'fixed', inset: 0, padding: 0, overflow: 'hidden', containerType: 'inline-size' }}>
      <canvas ref={canvas} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
      {!alone && (
        <div class="bb-frame" style={{ left: '49cqw', top: '2.5cqw', width: '49cqw', height: '51.25cqw' }}>
          <div class="bb-reels" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
            {REELS.map((reel, col) => (
              <div key={col} class="bb-reel">
                <div class="bb-strip">
                  {reel.map((tile, row) => <div key={row} class={`bb-cell bb-on-${tile}${row === 1 ? ' lit' : ''}`}><Symbol tile={tile} prize="$500" gem={100} /></div>)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
