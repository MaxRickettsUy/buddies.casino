import type { PaySymbol, Tile } from '../../../shared/fizzbeard.ts';

/*
 * The symbols, drawn in the same ink and flat shading as Fizzbeard himself (Fizzbeard.tsx).
 * Each fills a 100 × 100 box. No ids inside, so any number of them can share a page. A fizz
 * takes the colour of whatever's in its ball (--brew-*): the small balls' are smaller, and named.
 */

/** Each symbol in words, more than one of it. */
export const NAMES: Record<PaySymbol, string> = { lime: 'limes', cherry: 'cherries', orange: 'oranges', berry: 'blueberries', toadstool: 'toadstools', book: 'spellbooks', cat: 'cats', hat: 'hats' };

const INK = '#23163a';
const line = { stroke: INK, 'stroke-width': 4, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' } as const;

/** Points of an n-pointed star. */
const star = (cx: number, cy: number, r: number, inner = 0.45, n = 5, turn = -90) =>
  Array.from({ length: n * 2 }, (_, i) => {
    const a = ((turn + (i * 180) / n) * Math.PI) / 180;
    const d = i % 2 ? r * inner : r;
    return `${(cx + d * Math.cos(a)).toFixed(1)},${(cy + d * Math.sin(a)).toFixed(1)}`;
  }).join(' ');

const Lime = () => (
  <>
    <circle cx="50" cy="51" r="38" fill="#4faa2c" {...line} />
    <circle cx="50" cy="51" r="31" fill="#eef9c4" />
    {Array.from({ length: 8 }, (_, i) => (
      <path key={i} d="M50 47 L42 26 Q50 20 58 26 Z" fill={i % 2 ? '#9bd93f' : '#aee653'} transform={`rotate(${i * 45 + 10} 50 51)`} />
    ))}
    <path d="M20 40 Q26 22 44 17" fill="none" stroke="#c9f08a" stroke-width="4" stroke-linecap="round" />
  </>
);

const Cherry = () => (
  <>
    <path d="M33 58 Q36 30 62 12 M68 62 Q70 34 62 12" fill="none" stroke={INK} stroke-width="9" stroke-linecap="round" />
    <path d="M33 58 Q36 30 62 12 M68 62 Q70 34 62 12" fill="none" stroke="#6c9b2e" stroke-width="3.5" stroke-linecap="round" />
    <path d="M62 14 Q78 2 94 14 Q82 28 62 14Z" fill="#6fbf3a" {...line} />
    <circle cx="31" cy="68" r="21" fill="#e01f3d" {...line} />
    <circle cx="69" cy="73" r="20" fill="#c5122f" {...line} />
    <path d="M18 64 Q20 53 30 52" fill="none" stroke="#ff9aa6" stroke-width="5" stroke-linecap="round" />
    <path d="M57 70 Q59 60 67 59" fill="none" stroke="#ff7f90" stroke-width="5" stroke-linecap="round" />
  </>
);

const Orange = () => (
  <g transform="rotate(-18 50 50)">
    <path d="M6 38 H94 A44 44 0 0 1 6 38Z" fill="#f58a13" {...line} />
    <path d="M14 42 H86 A36 34 0 0 1 14 42Z" fill="#fff0cc" />
    {[-62, -31, 0, 31, 62].map((a) => (
      <path key={a} d="M50 46 L43 69 Q50 75 57 69Z" fill={a % 62 ? '#ffa934' : '#ffb84d'} transform={`rotate(${a} 50 42)`} />
    ))}
  </g>
);

const Berry = () => (
  <>
    <path d="M52 34 Q70 6 92 20 Q82 42 52 34Z" fill="#5fae45" {...line} />
    {([[50, 36, 20, '#4c63d8'], [31, 64, 22, '#3a4cc0'], [69, 66, 23, '#5570ea']] as const).map(([x, y, r, c]) => (
      <g key={x}>
        <circle cx={x} cy={y} r={r} fill={c} {...line} />
        <polygon points={star(x + 2, y + 1, r * 0.48, 0.5)} fill="#1f2a78" />
        <path d={`M${x - r * 0.65} ${y - r * 0.1} Q${x - r * 0.55} ${y - r * 0.62} ${x - r * 0.05} ${y - r * 0.68}`} fill="none" stroke="#b7c4ff" stroke-width="4" stroke-linecap="round" />
      </g>
    ))}
  </>
);

const Toadstool = () => (
  <>
    <path d="M37 50 Q42 74 32 88 Q50 97 68 88 Q58 74 63 50Z" fill="#f6e8cf" {...line} />
    <path d="M55 54 Q56 76 60 88 Q64 89 67 87 Q58 74 62 54Z" fill="#d9c39f" />
    <path d="M6 54 Q8 12 50 10 Q92 12 94 54 Q72 65 50 64 Q28 65 6 54Z" fill="#e2352f" {...line} />
    <path d="M12 55 Q30 62 50 61 Q70 62 88 55 Q70 52 50 53 Q30 52 12 55Z" fill="#a81c28" />
    {([[30, 34, 9, 8], [55, 24, 10, 8], [76, 41, 8, 7], [50, 46, 6, 5]] as const).map(([x, y, rx, ry]) => (
      <ellipse key={x} cx={x} cy={y} rx={rx} ry={ry} fill="#fff4e2" />
    ))}
  </>
);

const Book = () => (
  <g transform="rotate(-9 50 50)">
    <path d="M18 14 H78 Q84 14 84 20 V82 H22 Q14 82 14 76 V18 Q14 14 18 14Z" fill="#2f8f86" {...line} />
    <path d="M22 74 H84 V88 H22 Q14 88 14 81 Q14 74 22 74Z" fill="#f7ecd0" {...line} />
    <path d="M24 80 H82" stroke="#c9b68c" stroke-width="2.5" />
    <path d="M14 18 H27 V74 H20 Q14 75 14 80Z" fill="#1f6a66" />
    <circle cx="55" cy="43" r="19" fill="#f6c544" {...line} stroke-width="3" />
    <path d="M62 31 A14 14 0 1 0 64 53 A17 17 0 0 1 62 31Z" fill="#8a4f12" />
    <polygon points={star(62, 42, 7)} fill="#8a4f12" />
    <path d="M84 40 H93 V56 H84" fill="#f6c544" {...line} stroke-width="3" />
  </g>
);

const Cat = () => (
  <>
    <path d="M14 10 L36 27 Q50 22 64 27 L86 10 Q93 38 86 60 Q78 90 50 90 Q22 90 14 60 Q7 38 14 10Z" fill="#3b2a55" {...line} />
    <path d="M20 21 L33 31 L21 42Z M80 21 L67 31 L79 42Z" fill="#e88aa5" />
    <ellipse cx="33" cy="52" rx="11" ry="12" fill="#ffe04d" {...line} stroke-width="3" />
    <ellipse cx="67" cy="52" rx="11" ry="12" fill="#ffe04d" {...line} stroke-width="3" />
    {/* Half-shut: he has had some too. */}
    <path d="M20 49 Q33 36 46 49Z M54 45 Q67 36 80 53Z" fill="#54407a" stroke={INK} stroke-width="3" stroke-linejoin="round" />
    <path d="M33 47 V61 M67 49 V61" stroke={INK} stroke-width="5" stroke-linecap="round" />
    <path d="M45 66 H55 L50 72Z" fill="#e88aa5" />
    <path d="M50 72 Q48 80 40 78 M50 72 Q52 80 60 78" fill="none" stroke="#f3d8ff" stroke-width="3" stroke-linecap="round" />
    <path d="M6 62 L24 66 M7 76 L25 72 M94 62 L76 66 M93 76 L75 72" stroke="#cdb9e8" stroke-width="2.5" stroke-linecap="round" />
  </>
);

const Hat = () => (
  <>
    <ellipse cx="50" cy="78" rx="46" ry="13" fill="#343a94" {...line} />
    <path d="M20 76 Q34 52 38 30 Q42 8 66 8 Q86 10 90 30 Q76 22 68 32 Q72 56 80 76 Q50 88 20 76Z" fill="#4a52c4" {...line} />
    <path d="M68 32 Q72 56 80 76 Q72 80 62 81 Q62 52 56 32 Q60 26 68 32Z" fill="#343a94" />
    <path d="M25 67 Q50 80 76 66 L80 76 Q50 88 20 76Z" fill="#f6c544" {...line} stroke-width="3" />
    <circle cx="90" cy="31" r="6" fill="#f6c544" {...line} stroke-width="3" />
    <polygon points={star(46, 52, 9)} fill="#ffe28a" />
    <polygon points={star(57, 22, 6)} fill="#ffe28a" />
  </>
);

const Wild = () => (
  <>
    <polygon points={star(50, 48, 48, 0.7, 9)} fill="#ff9d1e" {...line} />
    <polygon points={star(50, 48, 37, 0.72, 9)} fill="#ffe45c" />
    <polygon points={star(50, 40, 20, 0.45)} fill="#fff8d2" />
    <path d="M4 58 Q50 40 96 58 L92 82 Q50 64 8 82Z" fill="#c21f63" {...line} />
    <text x="50" y="74" text-anchor="middle" fill="#fff" class="fz-wild-text">Wild</text>
  </>
);

const Fizz = () => (
  <>
    <circle cx="50" cy="52" r="38" fill="var(--brew-mid)" {...line} />
    <path d="M13 48 Q30 38 50 48 T87 48 A38 38 0 0 1 13 48Z" fill="var(--brew-lo)" opacity="0.55" />
    <circle cx="38" cy="64" r="7" fill="var(--brew-hi)" />
    <circle cx="59" cy="74" r="5" fill="var(--brew-hi)" />
    <circle cx="64" cy="55" r="9" fill="var(--brew-hi)" />
    <circle cx="49" cy="46" r="4" fill="var(--brew-hi)" />
    <path d="M22 44 Q27 26 44 22" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" />
    <circle cx="78" cy="14" r="7" fill="var(--brew-hi)" {...line} stroke-width="3" />
    <circle cx="91" cy="30" r="4.5" fill="var(--brew-hi)" {...line} stroke-width="3" />
  </>
);

/** A small ball's fizz: the same drop, with its ball's name on a ribbon. */
const SmallFizz = ({ name, scale }: { name: string; scale: number }) => (
  <>
    <g transform={`translate(${50 - 50 * scale} ${42 - 50 * scale}) scale(${scale})`}><Fizz /></g>
    <path d="M10 66 H90 L84 78 L90 90 H10 L16 78Z" fill="#fff3d6" {...line} stroke-width="3.5" />
    <text x="50" y="86" text-anchor="middle" fill={INK} class="fz-ball-text">{name}</text>
  </>
);
const Mini = () => <SmallFizz name="Mini" scale={0.7} />;
const Minor = () => <SmallFizz name="Minor" scale={0.86} />;

const DRAWN: Record<Tile, () => preact.JSX.Element> = { lime: Lime, cherry: Cherry, orange: Orange, berry: Berry, toadstool: Toadstool, book: Book, cat: Cat, hat: Hat, wild: Wild, mini: Mini, minor: Minor, fizz: Fizz };

export function Symbol({ tile }: { tile: Tile }) {
  const Drawn = DRAWN[tile];
  return (
    <svg class={`fz-symbol fz-of-${tile}`} viewBox="0 0 100 100" aria-hidden="true">
      <Drawn />
    </svg>
  );
}
