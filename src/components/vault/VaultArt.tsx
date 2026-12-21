import { useEffect, useRef, useState } from 'preact/hooks';
import { Download, Moon, RotateCcw, Rotate3D, Sun } from 'lucide-preact';
import type { WatchModel, watchScene } from './watchScene.ts';
import { championCards } from './championCards.ts';
import { VAULT_BY_ID } from '../../../shared/vault.ts';
import './vaultArt.css';

const formatPrice = (n: number) => '$' + n.toLocaleString('en-US');

const chain = VAULT_BY_ID['jesus-piece'];
const bracelet = VAULT_BY_ID['tennis-bracelet'];
const catalogue = {
  watch: {
    name:VAULT_BY_ID.deepwater.shortName, file:'deepwater-300', run:VAULT_BY_ID.deepwater.run, price:formatPrice(VAULT_BY_ID.deepwater.price), editionView:'Caseback',
    alt:VAULT_BY_ID.deepwater.alt,
    views:['Classic','Dial','Profile','Caseback'],
  },
  'royal-flush': {
    name:VAULT_BY_ID['royal-flush'].shortName, file:'royal-flush', run:VAULT_BY_ID['royal-flush'].run, price:formatPrice(VAULT_BY_ID['royal-flush'].price), editionView:'Caseback',
    alt:VAULT_BY_ID['royal-flush'].alt,
    views:['Classic','Dial','Profile','Caseback'],
  },
  santos: {
    name:VAULT_BY_ID.santos.shortName, file:'bartier-santos', run:VAULT_BY_ID.santos.run, price:formatPrice(VAULT_BY_ID.santos.price), editionView:'Caseback',
    alt:VAULT_BY_ID.santos.alt,
    views:['Classic','Dial','Profile','Caseback'],
  },
  nautilus: {
    name:VAULT_BY_ID.nautilus.shortName, file:'batek-nautilus', run:VAULT_BY_ID.nautilus.run, price:formatPrice(VAULT_BY_ID.nautilus.price), editionView:'Caseback',
    alt:VAULT_BY_ID.nautilus.alt,
    views:['Classic','Dial','Profile','Caseback'],
  },
  coins: {
    name:VAULT_BY_ID.coins.shortName, file:'bc-gold-coins', run:VAULT_BY_ID.coins.run, price:formatPrice(VAULT_BY_ID.coins.price), editionView:'Reverse',
    alt:VAULT_BY_ID.coins.alt,
    views:['Set','Front','Edge','Reverse'],
  },
  'jesus-piece': {
    name:chain.shortName, file:'jesus-piece', run:chain.run, price:formatPrice(chain.price), editionView:'Reverse',
    alt:chain.alt,
    views:['Front','Chain','Detail','Reverse'],
  },
  'tennis-bracelet': {
    name:bracelet.shortName, file:bracelet.artKey, run:bracelet.run, price:formatPrice(bracelet.price), editionView:'Clasp',
    alt:bracelet.alt,
    views:['Front','Top','Diamonds','Clasp'],
  },
  ...championCards,
  jersey: {
    name:VAULT_BY_ID.jersey.shortName, file:'assman-jersey', run:VAULT_BY_ID.jersey.run, price:formatPrice(VAULT_BY_ID.jersey.price), editionView:'Plate',
    alt:VAULT_BY_ID.jersey.alt,
    views:['Front','Angle','Signature','Plate','Back'],
  },
} as const;
const item = new URLSearchParams(location.search).get('item');
const key = item && Object.hasOwn(catalogue,item) ? item as keyof typeof catalogue : 'watch';
const royal = key === 'royal-flush';
const rotor = royal || key === 'nautilus';
const watch: WatchModel | null = key === 'watch' || rotor || key === 'santos' ? key : null;
const product = catalogue[key];
const card = 'roster' in product ? product : null;
const {name,file,run,views,editionView,price,alt} = product;
const editionLabels: Partial<Record<keyof typeof catalogue,string>> = {
  coins:'coin', 'jesus-piece':'chain', 'tennis-bracelet':'bracelet',
};
const editionLabel = card ? 'card' : editionLabels[key] ?? key;
type View = typeof views[number];
type Scene = Pick<ReturnType<typeof watchScene>, 'dispose' | 'rotate' | 'setEdition'> & {
  photograph(side?: 'Front' | 'Back'): string;
  view(view: View): void;
  turn?(): void;
  setNight?(on: boolean): void;
};

async function loadScene(canvas: HTMLCanvasElement, signal: AbortSignal): Promise<Scene> {
  if (card) {
    const {cardScene} = await import('./cardScene.ts');
    return cardScene(canvas,signal,card);
  }
  if (key === 'jersey') {
    const {jerseyScene} = await import('./jerseyScene.ts');
    return jerseyScene(canvas,signal,run);
  }
  if (key === 'jesus-piece') {
    const {jesusPieceScene} = await import('./jesusPieceScene.ts');
    signal.throwIfAborted();
    return jesusPieceScene(canvas,run);
  }
  if (key === 'tennis-bracelet') {
    const {tennisBraceletScene} = await import('./tennisBraceletScene.ts');
    signal.throwIfAborted();
    return tennisBraceletScene(canvas,run);
  }
  if (key === 'coins') {
    const {coinScene} = await import('./coinScene.ts');
    signal.throwIfAborted();
    return coinScene(canvas);
  }
  const {watchScene} = await import('./watchScene.ts');
  signal.throwIfAborted();
  return watchScene(canvas,watch ?? 'watch');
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
  const back = view === 'Back' && (interactive || key === 'jersey');
  const filename = file + (back ? '-back' : '') + '.png';
  const still = '/art/vault/' + filename;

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
    a.download = filename;
    a.href = scene.current?.photograph(back ? 'Back' : 'Front') ?? still;
    a.click();
  }

  return <main class={'vault-art va-' + (card ? 'card' : key) + (night && active ? ' undersea' : '')}>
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
          /> : <img src={still} alt={back ? 'ASSMAN above number 69 on the back of the blue hockey jersey' : alt} />}
          {mode === 'loading' && <span role="status">Loading {name}…</span>}
        </div>
        {interactive && <>
          <div class="va-hint"><Rotate3D size={17}/> Drag to rotate</div>
          <div class="va-views" role="group" aria-label="Viewing angle">
            {views.map(v => <button key={v} aria-pressed={view===v} onClick={() => inspect(v)}>{v}</button>)}
          </div>
        </>}
        {!active && key === 'jersey' && <button onClick={() => setView(back ? 'Front' : 'Back')}>
          {back ? 'Show front' : 'Show back'}
        </button>}
        {mode === 'still' && <button onClick={() => {
          setView(views[0]);
          setMode('loading');
        }}>View in 3D</button>}
        {mode === 'unavailable' && <span class="va-hint">Still view · 3D requires WebGL</span>}
      </section>
      <section class="va-details">
        {card ? <>
          <div class="va-label va-maker">Shoveltoss</div>
          <h1>{name} <em>Holo</em></h1>
          <p>First edition &ensp;·&ensp; #{card.roster} / 020 &ensp;·&ensp; Gem Mint 10</p>
        </> : key === 'jersey' ? <>
          <div class="va-label va-maker">Shoveltoss</div>
          <h1>Assman’s <em>Hockey Jersey</em></h1>
          <p>No. 69 &ensp;·&ensp; Signed in black ink &ensp;·&ensp; Walnut frame</p>
        </> : key === 'jesus-piece' ? <>
          <div class="va-label va-maker">{chain.maker}</div>
          <h1>{chain.shortName} <em>Chain</em></h1>
          <p>{chain.subtitle}</p>
        </> : key === 'tennis-bracelet' ? <>
          <div class="va-label va-maker">{bracelet.maker}</div>
          <h1>Tennis <em>Bracelet</em></h1>
          <p>{bracelet.subtitle}</p>
        </> : key === 'coins' ? <>
          <div class="va-label va-maker">The Vault</div>
          <h1>BC Gold <em>Coins</em></h1>
          <p>5 × 200 g &ensp;·&ensp; 999.9 fine gold &ensp;·&ensp; Reeded edge</p>
        </> : key === 'santos' ? <>
          <div class="va-label va-maker">Bartier</div>
          <h1><em>Santos</em></h1>
          <p>35.1 mm &ensp;·&ensp; Stainless steel &ensp;·&ensp; Silver opaline</p>
        </> : key === 'nautilus' ? <>
          <div class="va-label va-maker">Batek Bhilippe</div>
          <h1><em>Nautilus</em></h1>
          <p>40 mm &ensp;·&ensp; Stainless steel &ensp;·&ensp; Ribbed blue dial</p>
        </> : royal ? <>
          <div class="va-label va-maker">Baudemars</div>
          <h1>Royal <em>Flush</em></h1>
          <p>41 mm &ensp;·&ensp; Stainless steel &ensp;·&ensp; Midnight blue</p>
        </> : <>
          <div class="va-label va-maker">Bolex</div>
          <h1>Deepwater <em>300</em></h1>
          <p>41 mm &ensp;·&ensp; 904L stainless steel &ensp;·&ensp; Black ceramic</p>
        </>}
        <dl>
          <div><dt>Vault value</dt><dd>{price} <small>chips</small></dd></div>
          <div><dt>Numbered edition</dt><dd>
            {!interactive ? 'Run of '+run : !watch ? (
              <select aria-label={'Inspect '+editionLabel+' edition'} value={edition} onChange={e => chooseEdition(Number(e.currentTarget.value))}>
                {Array.from({length:run}, (_,i) =>
                  <option key={i} value={i+1}>No. {String(i+1).padStart(2,'0')} of {run}</option>
                )}
              </select>
            ) : [1,2,3].map(n =>
              <button key={n} aria-label={'Inspect edition '+n} aria-pressed={edition===n} onClick={() => chooseEdition(n)}>0{n}</button>
            )}
          </dd></div>
        </dl>
        {interactive && watch && key !== 'santos' && <div class="va-tools">
          <button onClick={() => {
            if (rotor) inspect('Caseback');
            else if (view !== 'Classic' && view !== 'Dial') inspect('Dial');
            scene.current?.turn?.();
          }}><RotateCcw size={17}/>{rotor ? 'Spin rotor' : 'Turn bezel'}</button>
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
