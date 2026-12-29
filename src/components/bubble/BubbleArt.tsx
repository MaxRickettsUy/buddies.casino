import { useEffect, useRef } from 'preact/hooks';
import './bubble.css';

/**
 * /bubble-art: the dome without its sign, filling the window, for the lobby's still picture
 * (public/art/bubble.png, at 600 by 600). Development only. Screenshot it once `window.artReady`
 * is set, with nothing behind it (Chrome's --default-background-color=00000000).
 */
export function BubbleArt() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let dispose = () => {};
    void import('./domeScene.ts').then(({ createDomeScene }) => {
      if (!canvas.current) return;
      const s = createDomeScene(canvas.current, { dice: [5, 3], still: true, portrait: true });
      s.resize(canvas.current.clientWidth, canvas.current.clientHeight);
      dispose = s.dispose;
      requestAnimationFrame(() => requestAnimationFrame(() => ((window as unknown as { artReady: boolean }).artReady = true)));
    });
    return () => dispose();
  }, []);
  document.title = 'Bubble Craps art | buddies.casino';
  return (
    <div class="bub-room bub-art">
      <canvas ref={canvas} />
    </div>
  );
}
