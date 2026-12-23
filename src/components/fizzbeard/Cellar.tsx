/** Fizzbeard's cellar, behind him: a moonlit arch, a shelf of empties, a lantern and a barrel. */

const INK = '#23163a';
const STONES: [number, number, number][] = [[24, 60, 92], [150, 40, 78], [470, 30, 110], [30, 520, 88], [520, 190, 74], [500, 450, 100], [20, 640, 70], [440, 118, 60], [700, 60, 100], [900, 30, 90], [1180, 50, 110], [1400, 34, 90]];

const Bottle = ({ x, h, c, w = 34 }: { x: number; h: number; c: string; w?: number }) => (
  <g transform={`translate(${x} ${296 - h})`}>
    <path d={`M${w * 0.34} 0 H${w * 0.66} V${h * 0.3} Q${w} ${h * 0.42} ${w} ${h * 0.55} V${h} H0 V${h * 0.55} Q0 ${h * 0.42} ${w * 0.34} ${h * 0.3}Z`} fill={c} stroke={INK} stroke-width="4" stroke-linejoin="round" />
    <path d={`M${w * 0.24} ${h * 0.58} V${h * 0.86}`} stroke="#fff" stroke-opacity="0.4" stroke-width="4" stroke-linecap="round" />
  </g>
);

/** `bottles` leaves out the shelf of empties, where the small balls stand (Shelf.tsx). */
export function Cellar({ bottles = true }: { bottles?: boolean }) {
  return (
    <svg class="fz-cellar" viewBox="0 0 1600 900" preserveAspectRatio="xMinYMax slice" aria-hidden="true">
      <rect width="1600" height="900" fill="#2c3350" />
      {STONES.map(([x, y, w]) => <rect key={`${x}-${y}`} x={x} y={y} width={w} height="38" rx="9" fill="#3a4364" />)}
      {/* The arch, and the moon in it */}
      <path d="M236 330 V170 A100 100 0 0 1 436 170 V330Z" fill="#4a5578" stroke={INK} stroke-width="5" />
      <path d="M256 330 V172 A80 80 0 0 1 416 172 V330Z" fill="#16264f" stroke={INK} stroke-width="4" />
      <circle cx="296" cy="150" r="27" fill="#ffeeb8" />
      <circle cx="307" cy="143" r="22" fill="#16264f" />
      <path d="M336 92 V330 M256 220 H416" stroke={INK} stroke-width="6" />
      {/* Shelf of empties */}
      {bottles && (
        <>
          <Bottle x={18} h={92} c="#4f8f77" /><Bottle x={58} h={66} c="#b0673b" w={40} /><Bottle x={106} h={104} c="#8a5fa8" w={30} /><Bottle x={144} h={74} c="#c39a3e" w={38} /><Bottle x={190} h={56} c="#5d86b8" w={36} />
          <rect x="0" y="296" width="238" height="18" rx="4" fill="#7a4a28" stroke={INK} stroke-width="4" />
          <path d="M36 314 V344 M196 314 V344" stroke={INK} stroke-width="9" stroke-linecap="round" />
        </>
      )}
      {/* Barrel */}
      <path d="M-70 900 C-96 780 -96 690 -70 590 H92 C120 690 120 780 92 900Z" fill="#8a5a30" stroke={INK} stroke-width="5" />
      <path d="M-20 590 C-34 690 -34 790 -20 900 M42 590 C56 690 56 790 42 900" fill="none" stroke="#5d3819" stroke-width="5" />
      <path d="M-82 646 Q12 672 104 646 M-90 740 Q12 768 112 740" fill="none" stroke="#c9a45c" stroke-width="15" />
      {/* Lantern, on its chain */}
      <g class="fz-lantern">
        <path d="M548 0 V70" stroke={INK} stroke-width="6" />
        <circle cx="548" cy="118" r="120" fill="#ffc56b" opacity="0.13" />
        <circle cx="548" cy="118" r="70" fill="#ffc56b" opacity="0.2" />
        <path d="M524 88 L534 70 H562 L572 88Z M520 152 H576 V164 H520Z" fill="#7a4a28" stroke={INK} stroke-width="4" stroke-linejoin="round" />
        <path d="M526 88 H570 V152 H526Z" fill="#ffd98a" stroke={INK} stroke-width="4" />
        <path d="M548 140 Q534 126 548 102 Q562 126 548 140Z" fill="#ff9d1e" />
      </g>
    </svg>
  );
}
