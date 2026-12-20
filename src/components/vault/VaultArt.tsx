import { useEffect, useRef, useState } from 'preact/hooks';
import { Download, Moon, RotateCcw, Rotate3D, Sun } from 'lucide-preact';
import type { watchScene } from './watchScene.ts';
import './vaultArt.css';

const catalogue = {
  watch: {
    name:'Deepwater 300', file:'deepwater-300', run:3, price:'$250,000', editionView:'Caseback',
    alt:'BOLEX Deepwater 300 in stainless steel with a black dial',
    views:['Classic','Dial','Profile','Caseback'],
  },
  coins: {
    name:'BC Gold Coins', file:'bc-gold-coins', run:10, price:'$100,000', editionView:'Reverse',
    alt:'Five gold coins with raised BC initials',
    views:['Set','Front','Edge','Reverse'],
  },
  card: {
    name:'Chuggo', file:'chuggo', run:15, price:'$50,000', editionView:'Grade',
    alt:'Chuggo sits beside his unicycle, resting an arm on a planted shovel as rain falls over a distant circus',
    views:['Front','Holo','Art','Grade','Back'],
  },
} as const;
const item = new URLSearchParams(location.search).get('item');
const key = item === 'card' || item === 'coins' ? item : 'watch';
const {name,file,run,views,editionView,price,alt} = catalogue[key];
const filename = file + '.png';
const still = '/art/vault/' + filename;
type View = typeof views[number];
type Scene = Pick<ReturnType<typeof watchScene>, 'dispose' | 'rotate' | 'setEdition'> & {
  photograph(side?: 'Front' | 'Back'): string;
  view(view: View): void;
  turnBezel?(): void;
  setNight?(on: boolean): void;
};

async function loadScene(canvas: HTMLCanvasElement, signal: AbortSignal): Promise<Scene> {
  if (key === 'card') {
    const {cardScene} = await import('./cardScene.ts');
    return cardScene(canvas,signal);
  }
  const create = key === 'coins'
    ? (await import('./coinScene.ts')).coinScene
    : (await import('./watchScene.ts')).watchScene;
  signal.throwIfAborted();
  return create(canvas);
}

/** Development catalogue and still export. No inventory or player connection. */
export default function VaultArt() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<Scene | null>(null);
  const drag = useRef<{x: number; y: number; id: number} | null>(null);
  const [mode,setMode] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'still' : 'loading');
  const [view,setView] = useState<View | null>(views[0]);
  const [night,setNight] = useState(false);
  const [edition,setEdition] = useState(1);
  const interactive = mode === 'ready';
  const active = interactive || mode === 'loading';

  useEffect(() => {
    document.title = name + ' · The Vault | buddies.casino';
    if (!active) return;
    const element = canvas.current!;
    function lost() { setMode('unavailable'); }
    element.addEventListener('webglcontextlost',lost);
    const load = new AbortController();
    loadScene(element,load.signal).then(model => {
      if (load.signal.aborted) return model.dispose();
      scene.current = model;
      setMode('ready');
    }).catch(error => {
      if (load.signal.aborted) return;
      console.error(error);
      setMode('unavailable');
    });
    return () => {
      element.removeEventListener('webglcontextlost',lost);
      load.abort();
      scene.current?.dispose();
      scene.current = null;
    };
  },[active]);

  function inspect(next: View) {
    if (next === 'Caseback' || next === 'Profile') {
      setNight(false);
      scene.current?.setNight?.(false);
    }
    setView(next);
    scene.current?.view(next);
  }
  function chooseEdition(n: number) {
    scene.current?.setEdition(n);
    setEdition(n);
    inspect(editionView);
  }
  function rotate(x: number,y: number) {
    setView(null);
    scene.current?.rotate(x,y);
  }
  function save() {
    const a = document.createElement('a');
    const back = interactive && view === 'Back';
    a.download = back ? file + '-back.png' : filename;
    a.href = scene.current?.photograph(back ? 'Back' : 'Front') ?? still;
    a.click();
  }

  return <main class={'vault-art va-' + key + (night && active ? ' undersea' : '')}>
    <header>
      <span class="wordmark small">buddies.casino</span>
      <nav aria-label="Vault collectibles">
        {Object.entries(catalogue).map(([id,product]) =>
          <a key={id} href={id === 'watch' ? '/vault-art' : '/vault-art?item='+id}
            aria-current={id === key ? 'page' : undefined}>{product.name}</a>
        )}
      </nav>
      <button onClick={save} disabled={mode === 'loading'}><Download size={16}/> Save PNG</button>
    </header>
    <div class="va-spread">
      <section class="va-show" aria-label={'Inspect '+name}>
        <div class="va-stage">
          {active ? <canvas ref={canvas} tabIndex={0} aria-label={name+'. Drag or use arrow keys to rotate.'}
            onPointerDown={e => {
              if (!e.isPrimary) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              drag.current = {x:e.clientX,y:e.clientY,id:e.pointerId};
            }}
            onPointerMove={e => {
              const d = drag.current;
              if (!d || d.id !== e.pointerId) return;
              const scale = Math.PI/e.currentTarget.clientWidth;
              rotate((e.clientX-d.x)*scale,(e.clientY-d.y)*scale);
              d.x = e.clientX;
              d.y = e.clientY;
            }}
            onLostPointerCapture={() => { drag.current = null; }}
            onKeyDown={e => {
              if (!e.key.startsWith('Arrow')) return;
              e.preventDefault();
              rotate(e.key==='ArrowRight' ? .2 : e.key==='ArrowLeft' ? -.2 : 0,
                e.key==='ArrowDown' ? .2 : e.key==='ArrowUp' ? -.2 : 0);
            }}
          /> : <img src={still} alt={alt} />}
          {mode === 'loading' && <span role="status">Loading {name}…</span>}
        </div>
        {interactive && <>
          <div class="va-hint"><Rotate3D size={17}/> Drag to rotate</div>
          <div class="va-views" role="group" aria-label="Viewing angle">
            {views.map(v => <button key={v} aria-pressed={view===v} onClick={() => inspect(v)}>{v}</button>)}
          </div>
        </>}
        {mode === 'still' && <button onClick={() => setMode('loading')}>View in 3D</button>}
        {mode === 'unavailable' && <span class="va-hint">Still view · 3D requires WebGL</span>}
      </section>
      <section class="va-details">
        {key === 'card' ? <>
          <div class="va-label va-maker">Shoveltoss</div>
          <h1>Chuggo <em>Holo</em></h1>
          <p>First edition &ensp;·&ensp; #007 / 020 &ensp;·&ensp; Gem Mint 10</p>
        </> : key === 'coins' ? <>
          <div class="va-label va-maker">The Vault</div>
          <h1>BC Gold <em>Coins</em></h1>
          <p>5 × 200 g &ensp;·&ensp; 999.9 fine gold &ensp;·&ensp; Reeded edge</p>
        </> : <>
          <div class="va-label va-maker">Bolex</div>
          <h1>Deepwater <em>300</em></h1>
          <p>41 mm &ensp;·&ensp; 904L stainless steel &ensp;·&ensp; Black ceramic</p>
        </>}
        <dl>
          <div><dt>Vault value</dt><dd>{price} <small>chips</small></dd></div>
          <div><dt>Numbered edition</dt><dd>
            {!interactive ? 'Run of '+run : key !== 'watch' ? (
              <select aria-label={key === 'card' ? 'Inspect card edition' : 'Inspect coin edition'} value={edition} onChange={e => chooseEdition(Number(e.currentTarget.value))}>
                {Array.from({length:run}, (_,i) =>
                  <option key={i} value={i+1}>No. {String(i+1).padStart(2,'0')} of {run}</option>
                )}
              </select>
            ) : [1,2,3].map(n =>
              <button key={n} aria-label={'Inspect edition '+n} aria-pressed={edition===n} onClick={() => chooseEdition(n)}>0{n}</button>
            )}
          </dd></div>
        </dl>
        {interactive && key === 'watch' && <div class="va-tools">
          <button onClick={() => {
            if (view !== 'Classic' && view !== 'Dial') inspect('Dial');
            scene.current?.turnBezel?.();
          }}><RotateCcw size={17}/> Turn bezel</button>
          <button aria-pressed={night} onClick={() => {
            if (!night && view !== 'Classic' && view !== 'Dial') inspect('Dial');
            setNight(!night);
            scene.current?.setNight?.(!night);
          }}>{night ? <Sun size={17}/> : <Moon size={17}/>}{night ? 'Daylight' : 'Night lume'}</button>
        </div>}
      </section>
    </div>
  </main>;
}
