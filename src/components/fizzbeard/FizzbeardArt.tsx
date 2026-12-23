import { useEffect, useRef } from 'preact/hooks';
import { Cellar } from './Cellar.tsx';
import type { Mood } from './Fizzbeard.tsx';
import './fizzbeard.css';

/**
 * /fizzbeard-art: Fizzbeard alone, filling the window, for the lobby's still picture of him
 * (public/art/fizzbeard.jpg) and for looking at the model. Development only. To make the picture
 * again, open this at 960 by 480, screenshot it, and save that as a JPEG;
 * `window.artReady` is set once it is. `?mood=`, `?fill=`, `?flavour=`, `?tipsy=` and `?spill=1`
 * pose him, and `?full=1` frames all of him, as at the machine.
 */
export function FizzbeardArt() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    let dispose = () => {};
    void import('./fizzScene.ts').then(async ({ createCastScene }) => {
      await document.fonts.load('italic 800 80px "Bodoni Moda Variable"');
      if (!canvas.current) return;
      const s = createCastScene(canvas.current, {
        still: !q.has('move'),
        // Closer in than at the table: his face, and the top of the ball.
        camera: q.has('full') ? undefined : { at: [0.3, 1.5, 9], look: [0.3, 1.3, 0], fov: 18.5 },
      });
      s.setState({ fill: Number(q.get('fill') ?? 0.8), flavour: Number(q.get('flavour') ?? 0), mood: (q.get('mood') ?? 'idle') as Mood, tipsy: Number(q.get('tipsy') ?? 0), spilling: q.has('spill'), splash: 0 });
      s.resize(window.innerWidth, window.innerHeight);
      dispose = s.dispose;
      requestAnimationFrame(() => requestAnimationFrame(() => ((window as unknown as { artReady: boolean }).artReady = true)));
    });
    return () => dispose();
  }, []);
  document.title = "Fizzbeard's Folly art | buddies.casino";
  return (
    <div style={{ position: 'fixed', inset: 0, background: '#2c3350' }}>
      <div style={{ position: 'absolute', inset: 0, filter: 'blur(1px)' }}><Cellar /></div>
      <canvas ref={canvas} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
    </div>
  );
}
