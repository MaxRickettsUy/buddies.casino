import type { PaySymbol, Tile } from '../../../shared/brock.ts';

/*
 * The symbols: gems, each with a colour and a cut of its own, in flat, bright facets. Each fills a
 * 100 × 100 box. No ids inside, so any number of them can share a page.
 */

/** Each symbol in words, more than one of it. */
export const NAMES: Record<PaySymbol, string> = { emerald: 'emeralds', amethyst: 'amethysts', sapphire: 'sapphires', ruby: 'rubies', topaz: 'topazes', tourmaline: 'tourmalines', opal: 'opals', sunstone: 'sunstones' };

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

const Topaz = () => (
  <>
    <Cut
      rim={[[39, 10], [61, 10], [93, 70], [82, 89], [18, 89], [7, 70]]}
      table={[[45, 36], [55, 36], [70, 64], [66, 71], [34, 71], [30, 64]]}
      shades={['#ffd9a0', '#ff8a12', '#d95700', '#c04a00', '#ff9d2e', '#ffbe63']} face="#ff9f1f" />
    <Glint x={36} y={31} />
  </>
);
const Tourmaline = () => (
  <>
    <Cut
      rim={[[50, 3], [66, 24], [82, 50], [80, 74], [64, 92], [36, 92], [20, 74], [18, 50], [34, 24]]}
      table={[[50, 31], [57, 42], [65, 54], [64, 66], [57, 74], [43, 74], [36, 66], [35, 54], [43, 42]]}
      shades={['#ff7fd0', '#f53cb0', '#d91a94', '#b30d78', '#c91488', '#ea2fa5', '#ff70c8', '#ffb8e6', '#ffa1dc']} face="#ff58c0" />
    <Glint x={33} y={38} />
  </>
);
/** White, with every other colour in it. */
const Opal = () => (
  <>
    <Cut rim={ring(10, 46, 18, 0.86)} table={ring(10, 27, 18, 0.86)} shades={['#9d8bff', '#6fd8ff', '#5ff0c0', '#c8f77a', '#ffe27a', '#ffb08a', '#ff9fd8', '#ffd0f0', '#fff', '#c9b8ff']} face="#e4f3ff" />
    <polygon points="28,44 42,30 50,50 36,62" fill="#a8ecff" /><polygon points="42,30 63,31 50,50" fill="#ffc4ec" /><polygon points="63,31 75,48 50,50" fill="#fff0a6" />
    <polygon points="75,48 64,68 50,50" fill="#a5f7d2" /><polygon points="64,68 43,71 50,50" fill="#cdb6ff" /><polygon points="43,71 36,62 50,50" fill="#ffd2b8" />
    <polygon points="28,44 42,30 47,42 35,55" fill="#fff" opacity="0.7" />
    <Glint x={29} y={27} />
  </>
);
/** The best of them: a gold star, cut to a point each way. */
const Sunstone = () => {
  const [tips, dips] = [ring(8, 48, -90), ring(8, 34, -67.5)];
  const [lit, dark] = [['#fff7b8', '#ffe45c', '#ffb300', '#f08a00', '#e07800', '#f59300', '#ffd02e', '#fff0a0'], ['#ffd83a', '#ffb800', '#e88200', '#c96400', '#c96400', '#ffa600', '#ffe873', '#ffe04a']];
  return (
    <>
      <polygon points={points(tips.flatMap((p, i) => [p, dips[i]]))} fill="#ffb300" {...line} stroke-width="8" />
      {tips.map((p, i) => (
        <g key={i}>
          <polygon points={points([p, dips[i], [50, 50]])} fill={lit[i]} />
          <polygon points={points([p, dips[(i + 7) % 8], [50, 50]])} fill={dark[i]} />
        </g>
      ))}
      <polygon points={points(ring(8, 21, -67.5))} fill="#fff3a0" stroke="#ff9d00" stroke-width="2" stroke-linejoin="round" />
      <polygon points={points([...ring(8, 21, -67.5).slice(4), [50, 50]])} fill="#fff" opacity="0.75" />
      <Glint x={29} y={24} r={13} />
    </>
  );
};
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
  <g transform="rotate(42 50 50) translate(0 1)">
    <rect x="42.5" y="20" width="15" height="79" rx="6.5" fill="#c4702c" {...line} />
    <path d="M47.5 36 V76" stroke="#f0a860" stroke-width="3.5" stroke-linecap="round" />
    <path d="M45 82 H55 M45 89 H55" stroke="#7a3a12" stroke-width="3.5" />
    <path d="M0 45 Q14 5 50 3 Q86 5 100 45 Q80 27 50 26 Q20 27 0 45Z" fill="#dbe8fb" {...line} />
    <path d="M9 34 Q24 21 50 20 Q76 21 91 34 Q96 38 97 41 Q79 26.5 50 25 Q21 26.5 3 41 Q5 37 9 34Z" fill="#8fa8d6" />
    <path d="M67 8.5 Q80 12 88 25" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" />
    <rect x="37" y="-1" width="26" height="33" rx="5" fill="#ffb400" {...line} />
    <path d="M43 5.5 V24" stroke="#fff0a0" stroke-width="4" stroke-linecap="round" />
    <Glint x={24} y={17} r={11} />
  </g>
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
  // What it's worth is on a plate as wide as it needs.
  const plate = 20 + (prize?.length ?? 0) * 13;
  return (
    <>
      <path d="M24 10 H76 L97 38 L50 95 L3 38Z" fill={c} {...line} stroke-width="9" />
      <path d="M24 10 L3 38 H28Z" fill={b} /><path d="M24 10 H50 L28 38Z" fill={a} /><path d="M50 10 L72 38 H28Z" fill={b} /><path d="M50 10 H76 L72 38Z" fill={a} /><path d="M76 10 L97 38 H72Z" fill={c} />
      <path d="M3 38 H28 L50 95Z" fill={c} /><path d="M28 38 H72 L50 95Z" fill={a} opacity="0.85" /><path d="M72 38 H97 L50 95Z" fill={d} />
      <Glint x={27} y={18} r={13} />
      {prize && (
        <>
          <rect x={50 - plate / 2} y="40" width={plate} height="33" rx="9" fill="#fff" {...line} />
          <text x="50" y="66" text-anchor="middle" fill={INK} class="bb-prize" font-size={prize.length > 5 ? 23 : 27}>{prize}</text>
        </>
      )}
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

const DRAWN: Record<Exclude<Tile, 'diamond'>, () => preact.JSX.Element> = { emerald: Emerald, amethyst: Amethyst, sapphire: Sapphire, ruby: Ruby, topaz: Topaz, tourmaline: Tourmaline, opal: Opal, sunstone: Sunstone, wild: Wild, pick: Pick, rock: Rock };

/** A symbol; for a diamond, `prize` is what's written on it, and `gem` what's in it in bets, which picks its colour. */
export function Symbol({ tile, prize, gem = 1 }: { tile: Tile; prize?: string; gem?: number }) {
  const Drawn = tile === 'diamond' ? null : DRAWN[tile];
  return (
    <svg class="bb-symbol" viewBox="0 0 100 100" aria-hidden="true">
      {Drawn ? <Drawn /> : <Diamond prize={prize} gem={gem} />}
    </svg>
  );
}
