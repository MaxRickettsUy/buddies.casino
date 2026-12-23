import { useEffect, useId, useRef, useState } from 'preact/hooks';
import type { createPigScene, PigState } from './pigScene.ts';

// Cover the painted cast and cookware in each painting's native coordinates.
// Only the desktop deck and spin wheel need to overlap the 3D scene.
const wide = {
  width: 1672, height: 941,
  wings: 'M0 112 L55 110 L79 90 L144 90 L167 106 L201 108 L225 99 L333 102 L333 169 L351 169 L351 404 L361 480 V870 H0 Z M1360 240 H1672 V850 H1513 L1513 752 L1330 706 L1330 694 L1347 643 L1347 568 Q1360 550 1360 532 Z',
  front: 'M0 869 L48 866 L64 839 L36 846 L66 820 L46 805 L83 818 L75 791 L98 809 L120 794 L136 842 H1292 Q1330 844 1335 835 C1351 750 1495 744 1514 834 L1535 827 L1569 843 L1622 846 L1672 826 V941 H0 Z',
};
const square = {
  width: 1254, height: 1254,
  wings: 'M0 160 H161 V296 L163 303 L180 326 L182 366 V812 L188 875 V1086 H0 Z M1084 372 H1254 V1088 H1073 V1027 L1084 980 V943 L1072 917 V837 L1084 806 V718 L1072 695 V612 L1084 590 Z',
  front: '',
};

export function Pigs({ onReady, ...state }: PigState & { onReady: (ready: boolean) => void }) {
  const id = useId();
  const surface = useRef<HTMLCanvasElement>(null);
  const sceneRef = useRef<ReturnType<typeof createPigScene> | null>(null);
  const latest = useRef(state);
  latest.current = state;
  const [layout, setLayout] = useState<typeof wide | null>(null);

  useEffect(() => sceneRef.current?.update(), [state.phase, state.ribs, state.night, state.fill]);

  useEffect(() => {
    const canvas = surface.current!;
    let alive = true;
    const observer = new ResizeObserver(fit);
    function fit() {
      const scene = sceneRef.current;
      if (!scene || !canvas.clientWidth) return;
      const portrait = canvas.clientWidth < canvas.clientHeight * 1.2;
      const layout = portrait ? square : wide;
      scene.resize(layout.width, layout.height);
      setLayout(layout);
      onReady(true);
    }
    function stop() {
      alive = false;
      observer.disconnect();
      sceneRef.current?.dispose();
      sceneRef.current = null;
    }
    function fallback() {
      if (!alive) return;
      setLayout(null);
      onReady(false);
      stop();
    }
    canvas.addEventListener('webglcontextlost', fallback);
    import('./pigScene.ts').then(({ createPigScene }) => {
      if (!alive) return;
      sceneRef.current = createPigScene(canvas, () => latest.current);
      observer.observe(canvas);
    }).catch(fallback);
    return () => {
      canvas.removeEventListener('webglcontextlost', fallback);
      stop();
    };
  }, [onReady]);

  const layer = layout ?? wide;
  return (
    <div class={'sl-cast' + (state.night ? ' night' : '')} aria-hidden="true" style={{ visibility: layout ? 'visible' : 'hidden' }}>
      <svg width="0" height="0">
        {(['wings', 'front'] as const).map(part => layer[part] &&
          <clipPath id={id + part} key={part} clipPathUnits="objectBoundingBox">
            <path transform={`scale(${1 / layer.width} ${1 / layer.height})`} d={layer[part]} />
          </clipPath>
        )}
      </svg>
      <div class="sl-wings" style={{ clipPath: `url(#${id}wings)` }} />
      <canvas ref={surface} />
      {layer.front && <div class="sl-front" style={{ clipPath: `url(#${id}front)` }} />}
    </div>
  );
}
