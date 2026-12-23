import type { PaySymbol, Tile } from '../../../shared/brock.ts';

/*
 * The symbols: cut gems in flat, bright facets, and what Brock keeps in his locker. Each fills a
 * 100 × 100 box. No ids inside, so any number of them can share a page.
 */

/** Each symbol in words, more than one of it. */
export const NAMES: Record<PaySymbol, string> = { emerald: 'emeralds', amethyst: 'amethysts', sapphire: 'sapphires', ruby: 'rubies', lantern: 'lanterns', shaker: 'protein shakes', dumbbell: 'dumbbells', helmet: 'hard hats' };

const INK = '#240a4a';
const line = { stroke: INK, 'stroke-width': 4.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' } as const;

type XY = readonly [number, number];
const points = (p: readonly XY[]) => p.map((xy) => xy.join(',')).join(' ');
/** A gem from an outline and the smaller table inside it: a facet for each side, lit from the top left. */
function Cut({ rim, table, shades, face }: { rim: XY[]; table: XY[]; shades: string[]; face: string }) {
  return (
    <>
      <polygon points={points(rim)} fill={shades[0]} {...line} stroke-width="9" />
      {rim.map((p, i) => {
        const j = (i + 1) % rim.length;
        return <polygon key={i} points={points([p, rim[j], table[j], table[i]])} fill={shades[i % shades.length]} />;
      })}
      <polygon points={points(table)} fill={face} />
      <polygon points={points([table[0], table[1], [(table[1][0] + table[2][0]) / 2, (table[1][1] + table[2][1]) / 2], [(table[0][0] + table[table.length - 1][0]) / 2, (table[0][1] + table[table.length - 1][1]) / 2]])} fill="#fff" opacity="0.38" />
    </>
  );
}
const ring = (n: number, r: number, turn = 0, sy = 1): XY[] => Array.from({ length: n }, (_, i) => {
  const a = ((turn + (i * 360) / n) * Math.PI) / 180;
  return [Number((50 + r * Math.cos(a)).toFixed(1)), Number((50 + r * sy * Math.sin(a)).toFixed(1))] as const;
});
const Glint = ({ x, y, r = 11 }: { x: number; y: number; r?: number }) => (
  <path class="bb-glint" d={`M${x} ${y - r} Q${x + r * 0.14} ${y - r * 0.14} ${x + r} ${y} Q${x + r * 0.14} ${y + r * 0.14} ${x} ${y + r} Q${x - r * 0.14} ${y + r * 0.14} ${x - r} ${y} Q${x - r * 0.14} ${y - r * 0.14} ${x} ${y - r}Z`} fill="#fff" />
);

const Emerald = () => (
  <>
    <Cut
      rim={[[30, 8], [70, 8], [86, 24], [86, 76], [70, 92], [30, 92], [14, 76], [14, 24]]}
      table={[[39, 26], [61, 26], [68, 33], [68, 67], [61, 74], [39, 74], [32, 67], [32, 33]]}
      shades={['#7dffb0', '#22e07a', '#0fb85d', '#07964a', '#067a3f', '#0a8f4b', '#19c96d', '#4df598']} face="#2bf08a" />
    <Glint x={30} y={24} />
  </>
);
const Amethyst = () => (
  <>
    <Cut
      rim={[[50, 5], [80, 26], [88, 58], [50, 95], [12, 58], [20, 26]]}
      table={[[50, 27], [65, 37], [69, 55], [50, 74], [31, 55], [35, 37]]}
      shades={['#c56bff', '#9a35f0', '#7315c9', '#8a24e0', '#b04dff', '#e6a8ff']} face="#c266ff" />
    <Glint x={32} y={30} />
  </>
);
const Sapphire = () => (
  <>
    <Cut rim={ring(8, 43, 22.5)} table={ring(8, 24, 22.5)} shades={['#1b62f0', '#0f47c4', '#0d3da8', '#1552db', '#3c8bff', '#7cc0ff', '#5aa8ff', '#2f7dff']} face="#3f97ff" />
    <Glint x={31} y={30} />
  </>
);
const Ruby = () => (
  <>
    <Cut
      rim={[[50, 24], [68, 9], [90, 22], [91, 48], [50, 93], [9, 48], [10, 22], [32, 9]]}
      table={[[50, 41], [63, 30], [73, 36], [73, 49], [50, 73], [27, 49], [27, 36], [37, 30]]}
      shades={['#ff5b7f', '#f51e4d', '#cf0a38', '#a8042b', '#c90835', '#ff3d66', '#ff9bb0', '#ff7d98']} face="#ff3866" />
    <Glint x={28} y={27} />
  </>
);

const Lantern = () => (
  <>
    <path d="M30 30 Q30 5 50 5 Q70 5 70 30" fill="none" {...line} stroke-width="10" />
    <path d="M30 30 Q30 5 50 5 Q70 5 70 30" fill="none" stroke="#ffd23f" stroke-width="3.5" />
    <path d="M27 30 H73 L79 78 H21Z" fill="#fff27a" {...line} />
    <path d="M50 38 Q68 56 60 68 Q56 76 50 76 Q44 76 40 68 Q32 56 50 38Z" fill="#ff8a1f" />
    <path d="M50 52 Q59 62 55 70 Q50 76 45 70 Q41 62 50 52Z" fill="#fffbe0" />
    <path d="M36 32 L32 76 M64 32 L68 76" stroke={INK} stroke-width="4" />
    <path d="M24 20 H76 L80 33 H20Z" fill="#ff5a36" {...line} />
    <path d="M17 76 H83 V88 Q83 94 77 94 H23 Q17 94 17 88Z" fill="#ff5a36" {...line} />
    <path d="M29 26 H50 M25 83 H48" stroke="#ffb59f" stroke-width="4" stroke-linecap="round" />
  </>
);
const Shaker = () => (
  <g transform="rotate(8 50 50)">
    <path d="M24 32 H76 L70 88 Q69 95 62 95 H38 Q31 95 30 88Z" fill="#ff5fc4" {...line} />
    <path d="M26 47 H74 L70 88 Q69 93 62 93 H50 V47Z" fill="#d92f9d" opacity="0.6" />
    <path d="M20 20 H80 V34 H20Z" fill="#fff" {...line} />
    <path d="M36 6 H58 V20 H36Z" fill="#33d6ff" {...line} />
    <path d="M62 10 Q76 6 78 20" fill="none" {...line} />
    {/* A flexed arm: it's that sort of milkshake. */}
    <path d="M36 80 Q34 66 40 56 L49 55 Q52 60 47 64 Q58 60 64 68 Q67 78 57 81 Q46 84 36 80Z" fill="#fff" stroke={INK} stroke-width="3" stroke-linejoin="round" />
    <path d="M30 52 L33 74" stroke="#ffc4ea" stroke-width="5" stroke-linecap="round" />
  </g>
);
const Dumbbell = () => (
  <g transform="rotate(-24 50 50)">
    <path d="M30 43 H70 V57 H30Z" fill="#e8f0ff" {...line} />
    <path d="M36 44 V56 M43 44 V56 M50 44 V56 M57 44 V56 M64 44 V56" stroke="#8ba0cf" stroke-width="3" />
    {[[14, '#ffb400', '#ffdf6b'], [72, '#ff8a00', '#ffb84a']].map(([x, c, hi]) => (
      <g key={x}>
        <rect x={x} y="19" width="15" height="62" rx="6" fill={c as string} {...line} />
        <path d={`M${Number(x) + 5} 27 V56`} stroke={hi as string} stroke-width="4.5" stroke-linecap="round" />
      </g>
    ))}
    {[[2, 0], [87, 1]].map(([x]) => <rect key={x} x={x} y="30" width="11" height="40" rx="5" fill="#ff4d3d" {...line} />)}
  </g>
);
const Helmet = () => (
  <>
    <path d="M12 66 Q10 16 50 14 Q90 16 88 66Z" fill="#ffd400" {...line} />
    <path d="M62 16 Q88 24 88 66 H70 Q74 34 62 16Z" fill="#f09a00" />
    <path d="M42 13 Q50 9 58 13 L61 64 H39Z" fill="#ffe96b" {...line} stroke-width="3.5" />
    <path d="M4 66 Q50 54 96 66 Q99 78 90 80 Q50 68 10 80 Q1 78 4 66Z" fill="#ffc000" {...line} />
    <circle cx="50" cy="44" r="15" fill="#e8f0ff" {...line} />
    <circle cx="50" cy="44" r="9" fill="#7df0ff" />
    <path d="M45 41 Q47 37 51 37" stroke="#fff" stroke-width="3.5" fill="none" stroke-linecap="round" />
    <path d="M20 54 Q20 34 32 26" stroke="#fff6b8" stroke-width="5.5" fill="none" stroke-linecap="round" />
  </>
);
const Wild = () => (
  <>
    <path d="M62 24 Q66 8 80 12" fill="none" {...line} stroke-width="8" />
    <path d="M62 24 Q66 8 80 12" fill="none" stroke="#ffe6b0" stroke-width="3" />
    <path class="bb-fuse" d="M84 0 L87 9 L96 7 L90 14 L97 21 L87 20 L84 29 L80 20 L71 22 L77 14 L71 6 L80 9Z" fill="#fff04a" stroke="#ff7a00" stroke-width="3" stroke-linejoin="round" />
    {[[14, '#ff3b30', '#ff8d80'], [60, '#e01b22', '#ff7468'], [36, '#ff4a36', '#ffa595']].map(([x, c, hi]) => (
      <g key={x}>
        <rect x={x} y="20" width="26" height="72" rx="7" fill={c as string} {...line} />
        <path d={`M${Number(x) + 7} 28 V84`} stroke={hi as string} stroke-width="5" stroke-linecap="round" />
      </g>
    ))}
    <path d="M3 49 H97 L92 62 L97 75 H3 L8 62Z" fill="#ffe100" {...line} />
    <text x="50" y="71.5" text-anchor="middle" fill={INK} class="bb-wild-text">WILD</text>
  </>
);
const Pick = () => (
  <>
    <circle cx="50" cy="50" r="46" fill="#ff9d00" {...line} />
    <circle cx="50" cy="50" r="38" fill="#ffe14a" />
    <path d="M22 88 L66 34" stroke={INK} stroke-width="16" stroke-linecap="round" />
    <path d="M22 88 L66 34" stroke="#c9752f" stroke-width="8" stroke-linecap="round" />
    <path d="M26 80 L60 38" stroke="#f0a860" stroke-width="2.5" stroke-linecap="round" />
    <path d="M22 18 Q62 8 84 34 Q97 52 88 86 Q80 58 66 44 Q52 28 22 18Z" fill="#e9f3ff" {...line} />
    <path d="M84 34 Q97 52 88 86 Q80 58 66 44Z" fill="#9fb6dd" />
    <path d="M58 40 L70 28 L80 38 L68 50Z" fill="#ffb400" {...line} stroke-width="3.5" />
    <Glint x={34} y={18} r={13} />
  </>
);

/** A diamond's colours by what's in it: rarer ones aren't blue. */
const tierOf = (prize: number) => (prize >= 100 ? 5 : prize >= 25 ? 4 : prize >= 10 ? 3 : prize >= 5 ? 2 : prize >= 2 ? 1 : 0);
const ICE = [
  ['#e9fdff', '#a6f2ff', '#58d8ff', '#1fa8f0'],
  ['#dcffee', '#8dffd0', '#2fe8a5', '#0bb57c'],
  ['#fff9c9', '#ffe95c', '#ffc400', '#f08f00'],
  ['#ffe1f4', '#ff9ede', '#ff4fc0', '#d11a92'],
  ['#ffe0da', '#ff9d8a', '#ff4a35', '#cc1717'],
  ['#ffffff', '#ffe95c', '#ff5fc4', '#4a6dff'],
] as const;
const Diamond = ({ prize, gem }: { prize?: string; gem: number }) => {
  const [a, b, c, d] = ICE[tierOf(gem)];
  return (
    <>
      <path d="M24 10 H76 L97 38 L50 95 L3 38Z" fill={c} {...line} stroke-width="9" />
      <path d="M24 10 L3 38 H28Z" fill={b} /><path d="M24 10 H50 L28 38Z" fill={a} /><path d="M50 10 L72 38 H28Z" fill={b} /><path d="M50 10 H76 L72 38Z" fill={a} /><path d="M76 10 L97 38 H72Z" fill={c} />
      <path d="M3 38 H28 L50 95Z" fill={c} /><path d="M28 38 H72 L50 95Z" fill={a} opacity="0.85" /><path d="M72 38 H97 L50 95Z" fill={d} />
      <Glint x={27} y={18} r={13} />
      {prize && <text x="50" y="63" text-anchor="middle" class="bb-prize" style={{ fontSize: prize.length > 5 ? '24px' : prize.length > 4 ? '29px' : '35px' }}>{prize}</text>}
    </>
  );
};
const Rock = () => (
  <>
    <path d="M10 30 L30 8 L66 6 L92 26 L95 66 L74 92 L32 94 L6 70Z" fill="#b9622a" stroke="#6d3010" stroke-width="4.5" stroke-linejoin="round" />
    <path d="M10 30 L30 8 L66 6 L52 34 L24 44Z" fill="#e99a55" /><path d="M66 6 L92 26 L78 48 L52 34Z" fill="#d27c3a" />
    <path d="M24 44 L52 34 L78 48 L64 74 L34 72Z" fill="#c86f31" /><path d="M78 48 L92 26 L95 66 L74 92 L64 74Z" fill="#94481a" /><path d="M34 72 L64 74 L74 92 L32 94Z" fill="#a3531f" />
  </>
);

const DRAWN: Record<Exclude<Tile, 'diamond'>, () => preact.JSX.Element> = { emerald: Emerald, amethyst: Amethyst, sapphire: Sapphire, ruby: Ruby, lantern: Lantern, shaker: Shaker, dumbbell: Dumbbell, helmet: Helmet, wild: Wild, pick: Pick, rock: Rock };

/** A symbol; for a diamond, `prize` is what's written on it, and `gem` what's in it in bets, which picks its colour. */
export function Symbol({ tile, prize, gem = 1 }: { tile: Tile; prize?: string; gem?: number }) {
  const Drawn = tile === 'diamond' ? null : DRAWN[tile];
  return (
    <svg class="bb-symbol" viewBox="0 0 100 100" aria-hidden="true">
      {Drawn ? <Drawn /> : <Diamond prize={prize} gem={gem} />}
    </svg>
  );
}
