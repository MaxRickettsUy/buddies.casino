import { useEffect, useRef } from 'preact/hooks';
import { FLAVOURS, type Tile } from '../../../shared/fizzbeard.ts';
import { Cellar } from './Cellar.tsx';
import type { Mood } from './Fizzbeard.tsx';
import { Symbol } from './Symbols.tsx';
import './fizzbeard.css';

/** The picture's reels, left to right: three, so they still read at the size of a door. */
const REELS: Tile[][] = [['cherry', 'hat', 'lime'], ['book', 'wild', 'toadstool'], ['fizz', 'hat', 'cat']];

/**
 * /fizzbeard-art: Fizzbeard beside his reels, filling the window, for the lobby's still picture
 * (public/art/fizzbeard.jpg). `?alone` leaves the reels out, for looking at the model. Development only. To make the picture
 * again, open this at 960 by 540, screenshot it, and save that as a JPEG;
 * `window.artReady` is set once it is. `?mood=`, `?fill=`, `?flavour=`, `?tipsy=` and `?spill=1`
 * pose him, and `?full=1` frames all of him, as at the machine.
 */
export function FizzbeardArt() {
  const q = new URLSearchParams(location.search);
  const reels = !q.has('alone') && !q.has('full');
  const brew = FLAVOURS[Number(q.get('flavour') ?? 0) % FLAVOURS.length];
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let dispose = () => {};
    void import('./fizzScene.ts').then(async ({ createCastScene }) => {
      await document.fonts.load('italic 800 80px "Bodoni Moda Variable"');
      if (!canvas.current) return;
      const s = createCastScene(canvas.current, {
        still: !q.has('move'),
        // Closer in than at the table: his face, and the top of the ball. Beside the reels, he's off to the left.
        camera: q.has('full') ? undefined : reels ? { at: [1.5, 1.5, 9], look: [1.5, 1.3, 0], fov: 19.6 } : { at: [0.3, 1.5, 9], look: [0.3, 1.3, 0], fov: 18.5 },
      });
      s.setState({ fill: Number(q.get('fill') ?? 0.8), flavour: Number(q.get('flavour') ?? 0), mood: (q.get('mood') ?? 'idle') as Mood, tipsy: Number(q.get('tipsy') ?? 0), spilling: q.has('spill'), splash: 0 });
      s.resize(canvas.current.clientWidth, canvas.current.clientHeight);
      dispose = s.dispose;
      requestAnimationFrame(() => requestAnimationFrame(() => ((window as unknown as { artReady: boolean }).artReady = true)));
    });
    return () => dispose();
  }, []);
  document.title = "Fizzbeard's Folly art | buddies.casino";
  return (
    <div class="fz-room" style={{ position: 'fixed', inset: 0, padding: 0, overflow: 'hidden', background: '#2c3350', containerType: 'inline-size', '--brew-hi': brew.hi, '--brew-mid': brew.mid, '--brew-lo': brew.lo }}>
      <div style={{ position: 'absolute', inset: 0, filter: 'blur(1px)' }}><Cellar /></div>
      <canvas ref={canvas} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
      {reels && (
        <div class="fz-frame" style={{ left: '54.5cqw', top: '3cqw', width: '43.5cqw', height: '50.25cqw' }}>
          <div class="fz-reels" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
            {REELS.map((reel, col) => (
              <div key={col} class="fz-reel">
                <div class="fz-strip">
                  {reel.map((tile, row) => <div key={row} class={`fz-cell${row === 1 ? ' lit' : ''}`}><Symbol tile={tile} /></div>)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
