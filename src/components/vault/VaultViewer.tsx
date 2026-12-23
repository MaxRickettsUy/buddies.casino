import { Moon, Rotate3D, RotateCcw, Sun } from 'lucide-preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { VAULT_BY_ID, type VaultItemId } from '../../../shared/vault.ts';
import { championCards } from './championCards.ts';
import { isNecklace, necklaces } from './necklaces.ts';
import type { WatchModel, watchScene } from './watchScene.ts';

type Scene = Pick<ReturnType<typeof watchScene>, 'dispose' | 'rotate' | 'setEdition'> & {
  view(view: string): void;
  turn?(): void;
  setNight?(on: boolean): void;
};

interface ViewerMeta {
  views: readonly string[];
  watch?: WatchModel;
  rotor?: boolean;
  card?: keyof typeof championCards;
  backStill?: string;
}

const VIEWER_META: Record<VaultItemId, ViewerMeta> = {
  jersey: {
    views: ['Front', 'Angle', 'Signature', 'Plate', 'Back'],
    backStill: '/art/vault/assman-jersey-back.png',
  },
  chuggo: { views: championCards.card.views, card: 'card' },
  buck: { views: championCards.buck.views, card: 'buck' },
  alexsama: { views: championCards.alexsama.views, card: 'alexsama' },
  wagie: { views: championCards.wagie.views, card: 'wagie' },
  coins: {
    views: ['Set', 'Front', 'Edge', 'Reverse'],
  },
  'trough-chain': { views: necklaces['trough-chain'].views },
  'shovel-chain': { views: necklaces['shovel-chain'].views },
  'fizzball-chain': { views: necklaces['fizzball-chain'].views },
  deepwater: {
    views: ['Classic', 'Dial', 'Profile', 'Caseback'],
    watch: 'watch',
  },
  'royal-flush': {
    views: ['Classic', 'Dial', 'Profile', 'Caseback'],
    watch: 'royal-flush',
    rotor: true,
  },
  santos: {
    views: ['Classic', 'Dial', 'Profile', 'Caseback'],
    watch: 'santos',
  },
  nautilus: {
    views: ['Classic', 'Dial', 'Profile', 'Caseback'],
    watch: 'nautilus',
    rotor: true,
  },
};

async function loadScene(
  itemId: VaultItemId,
  canvas: HTMLCanvasElement,
  signal: AbortSignal,
): Promise<Scene> {
  const meta = VIEWER_META[itemId];
  if (meta.card) {
    const { cardScene } = await import('./cardScene.ts');
    return (await cardScene(canvas, signal, championCards[meta.card])) as Scene;
  }
  if (itemId === 'jersey') {
    const { jerseyScene } = await import('./jerseyScene.ts');
    return (await jerseyScene(canvas, signal, VAULT_BY_ID.jersey.run)) as Scene;
  }
  if (itemId === 'coins') {
    const { coinScene } = await import('./coinScene.ts');
    signal.throwIfAborted();
    return coinScene(canvas) as Scene;
  }
  if (isNecklace(itemId)) {
    const createNecklace = await necklaces[itemId].scene();
    signal.throwIfAborted();
    return createNecklace(canvas, VAULT_BY_ID[itemId].run) as Scene;
  }
  const { watchScene: createWatch } = await import('./watchScene.ts');
  signal.throwIfAborted();
  return createWatch(canvas, meta.watch ?? 'watch') as Scene;
}

/**
 * Interactive 3D Vault item viewer (dynamically imports three.js scenes on demand).
 * Falls back to the rendered still PNG when WebGL is unavailable or reduced motion is preferred.
 */
export function VaultViewer({
  itemId,
  edition,
  onNightChange,
}: {
  itemId: VaultItemId;
  edition: number;
  onNightChange?: (night: boolean) => void;
}) {
  const item = VAULT_BY_ID[itemId];
  const meta = VIEWER_META[itemId];
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<Scene | null>(null);
  const drag = useRef<{ x: number; y: number; id: number } | null>(null);
  const [mode, setMode] = useState<'loading' | 'ready' | 'still' | 'unavailable'>(() =>
    typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches ? 'still' : 'loading',
  );
  const [view, setView] = useState<string | null>(meta.views[0]);
  const [night, setNight] = useState(false);

  const interactive = mode === 'ready';
  const active = interactive || mode === 'loading';
  const showBackStill = !active && view === 'Back' && Boolean(meta.backStill);
  const stillSrc = showBackStill ? meta.backStill! : item.image;

  useEffect(() => {
    setNight(false);
    onNightChange?.(false);
    setView(meta.views[0]);
    setMode(
      typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches ? 'still' : 'loading',
    );
  }, [itemId]);

  useEffect(() => {
    if (!active) return;
    const element = canvas.current;
    if (!element) return;
    const onLost = () => setMode('unavailable');
    element.addEventListener('webglcontextlost', onLost);
    const load = new AbortController();
    loadScene(itemId, element, load.signal)
      .then((model) => {
        if (load.signal.aborted) {
          model.dispose();
          return;
        }
        model.setEdition(edition);
        scene.current = model;
        setMode('ready');
      })
      .catch(() => {
        if (load.signal.aborted) return;
        setMode('unavailable');
      });
    return () => {
      element.removeEventListener('webglcontextlost', onLost);
      load.abort();
      scene.current?.dispose();
      scene.current = null;
    };
  }, [itemId, active]);

  useEffect(() => {
    scene.current?.setEdition(edition);
  }, [edition]);

  function inspect(next: string) {
    if (next === 'Caseback' || next === 'Profile') {
      setNight(false);
      onNightChange?.(false);
      scene.current?.setNight?.(false);
    }
    setView(next);
    scene.current?.view(next);
  }

  function rotate(x: number, y: number) {
    setView(null);
    scene.current?.rotate(x, y);
  }

  const hasWatchTools = interactive && Boolean(meta.watch) && itemId !== 'santos';

  return (
    <div class={`vv-wrap${meta.card ? ' vv-card' : ''}`}>
      <div class="vv-stage">
        {active ? (
          <canvas
            ref={canvas}
            tabIndex={0}
            aria-label={`${item.name}. Drag or use arrow keys to rotate.`}
            onPointerDown={(e) => {
              if (!e.isPrimary) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId };
            }}
            onPointerMove={(e) => {
              const d = drag.current;
              if (!d || d.id !== e.pointerId) return;
              const scale = Math.PI / Math.max(1, e.currentTarget.clientWidth);
              rotate((e.clientX - d.x) * scale, (e.clientY - d.y) * scale);
              d.x = e.clientX;
              d.y = e.clientY;
            }}
            onLostPointerCapture={() => {
              drag.current = null;
            }}
            onKeyDown={(e) => {
              if (!e.key.startsWith('Arrow')) return;
              e.preventDefault();
              rotate(
                e.key === 'ArrowRight' ? 0.2 : e.key === 'ArrowLeft' ? -0.2 : 0,
                e.key === 'ArrowDown' ? 0.2 : e.key === 'ArrowUp' ? -0.2 : 0,
              );
            }}
          />
        ) : (
          <img
            src={stillSrc}
            alt={showBackStill ? 'ASSMAN above number 69 on the back of the blue hockey jersey' : item.alt}
          />
        )}
        {mode === 'loading' && (
          <span class="vv-loading" role="status">
            Loading {item.shortName}…
          </span>
        )}
      </div>

      {interactive && (
        <div class="vv-controls">
          <div class="vv-hint">
            <Rotate3D size={15} aria-hidden="true" /> Drag to rotate
          </div>
          <div class="vv-views" role="group" aria-label="Viewing angle">
            {meta.views.map((v) => (
              <button key={v} type="button" aria-pressed={view === v} onClick={() => inspect(v)}>
                {v}
              </button>
            ))}
          </div>
          {hasWatchTools && (
            <div class="vv-tools">
              <button
                type="button"
                onClick={() => {
                  if (meta.rotor) inspect('Caseback');
                  else if (view !== 'Classic' && view !== 'Dial') inspect('Dial');
                  scene.current?.turn?.();
                }}
              >
                <RotateCcw size={15} aria-hidden="true" />
                {meta.rotor ? 'Spin rotor' : 'Turn bezel'}
              </button>
              <button
                type="button"
                aria-pressed={night}
                onClick={() => {
                  const next = !night;
                  if (next && view !== 'Classic' && view !== 'Dial') inspect('Dial');
                  setNight(next);
                  onNightChange?.(next);
                  scene.current?.setNight?.(next);
                }}
              >
                {night ? <Sun size={15} aria-hidden="true" /> : <Moon size={15} aria-hidden="true" />}
                {night ? 'Daylight' : 'Night lume'}
              </button>
            </div>
          )}
        </div>
      )}

      {!active && (
        <div class="vv-controls">
          <div class="vv-tools">
            {meta.backStill && (
              <button type="button" onClick={() => setView(showBackStill ? 'Front' : 'Back')}>
                {showBackStill ? 'Show front' : 'Show back'}
              </button>
            )}
            {mode === 'still' && (
              <button
                type="button"
                onClick={() => {
                  setView(meta.views[0]);
                  setMode('loading');
                }}
              >
                View in 3D
              </button>
            )}
          </div>
          {mode === 'unavailable' && <span class="vv-hint">Still view · 3D requires WebGL</span>}
        </div>
      )}
    </div>
  );
}
