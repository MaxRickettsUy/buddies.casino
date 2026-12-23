import { useId } from 'preact/hooks';
import { FLAVOURS } from '../../../shared/fizzbeard.ts';

/**
 * The flat stand-in for the 3D cast (Cast.tsx), for devices without WebGL.
 *
 * Fizzbeard with his arms round the Brewball, drinking from it through a silly straw. Everything
 * that moves is a class on a group (fizzbeard.css): his mood for a moment, and how tipsy he is.
 */

export type Mood = 'idle' | 'hiccup' | 'swig' | 'cheer' | 'alarm';

const INK = '#23163a';
const line = { stroke: INK, 'stroke-width': 5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' } as const;

/** Flavours in ball order, as the colours the brew and the fizz are drawn in. */
export const brewOf = (flavour: number) => {
  const f = FLAVOURS[flavour % FLAVOURS.length];
  return { '--brew-hi': f.hi, '--brew-mid': f.mid, '--brew-lo': f.lo };
};

/** A name over one or two lines, split where the longer line is shortest. */
function lines(name: string) {
  const words = name.split(' ');
  const splits = words.map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]);
  return splits.sort((a, b) => Math.max(a[0].length, a[1].length) - Math.max(b[0].length, b[1].length))[0].filter(Boolean);
}

/** The foam his beard is made of: [x, y, r], back to front. */
const BEARD: [number, number, number][] = [
  [468, 600, 26], [444, 566, 34], [488, 560, 32], [420, 516, 38], [470, 512, 42], [508, 500, 32], [404, 456, 42], [456, 452, 46], [506, 440, 40],
  [384, 398, 44], [436, 390, 50], [492, 380, 44], [356, 340, 40], [404, 336, 48], [456, 330, 48], [498, 322, 34], [334, 292, 32], [474, 280, 34],
];
const BUBBLES: [number, number, number][] = [[180, 640, 7], [225, 668, 5], [262, 630, 9], [300, 676, 6], [338, 640, 8], [384, 660, 5], [205, 590, 5], [322, 596, 6], [408, 612, 7], [152, 600, 4], [284, 560, 5], [360, 572, 4]];
const WAVE = 'M0 14 Q50 -6 100 14 T200 14 T300 14 T400 14 T500 14 T600 14 T700 14 V470 H0Z';

const starAt = (x: number, y: number, r: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = ((-90 + i * 36) * Math.PI) / 180;
    const d = i % 2 ? r * 0.45 : r;
    return `${(x + d * Math.cos(a)).toFixed(1)},${(y + d * Math.sin(a)).toFixed(1)}`;
  }).join(' ');

interface Props {
  /** How full the ball looks, 0 to 1. */
  fill: number;
  flavour: number;
  mood?: Mood;
  /** 0 sober to 1 as far gone as he gets. */
  tipsy?: number;
  /** The brew is running over. */
  spilling?: boolean;
  /** Counts up with each drop caught, to set the surface rocking. */
  splash?: number;
}

export function Fizzbeard({ fill, flavour, mood = 'idle', tipsy = 0, spilling, splash = 0 }: Props) {
  const id = useId();
  const tag = lines(FLAVOURS[flavour % FLAVOURS.length].name);
  return (
    <svg class={`fz-cast fz-mood-${mood}${spilling ? ' fz-spilling' : ''}`} viewBox="0 0 620 760" aria-hidden="true" style={{ ...brewOf(flavour), '--tipsy': tipsy }}>
      <defs>
        <clipPath id={`${id}ball`}><circle cx="285" cy="530" r="190" /></clipPath>
        <linearGradient id={`${id}brew`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="var(--brew-hi)" />
          <stop offset="0.28" stop-color="var(--brew-mid)" />
          <stop offset="0.85" stop-color="var(--brew-lo)" />
        </linearGradient>
        <radialGradient id={`${id}glass`} cx="0.42" cy="0.36" r="0.64">
          <stop offset="0.62" stop-color="#fff" stop-opacity="0" />
          <stop offset="0.86" stop-color="#1b0f33" stop-opacity="0.16" />
          <stop offset="1" stop-color="#1b0f33" stop-opacity="0.55" />
        </radialGradient>
        <radialGradient id={`${id}glow`}>
          <stop offset="0.5" stop-color="var(--brew-mid)" stop-opacity="0.5" />
          <stop offset="1" stop-color="var(--brew-mid)" stop-opacity="0" />
        </radialGradient>
      </defs>

      <circle class="fz-glow" cx="285" cy="530" r="300" fill={`url(#${id}glow)`} style={{ opacity: 0.25 + fill * 0.75 }} />

      <g class="fz-wizard">
        {/* Robe */}
        <path d="M250 760 C250 560 290 400 368 318 L470 312 C560 372 610 560 616 760Z" fill="#4a52c4" {...line} />
        <path d="M470 312 C560 372 610 560 616 760 H540 C540 600 520 440 470 312Z" fill="#343a94" />
        <polygon points={starAt(566, 540, 15)} fill="#f6c544" />
        <polygon points={starAt(560, 690, 19)} fill="#f6c544" />
        <path d="M590 610 a16 16 0 1 0 6 28 a20 20 0 0 1 -6 -28Z" fill="#f6c544" />

        <g class="fz-head">
          {/* A beard of foam, inked once round the outside */}
          <g class="fz-beard">
            {BEARD.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r + 5} fill={INK} />)}
            {BEARD.map(([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} fill="#fff6e2" />)}
            {BEARD.map(([x, y, r], i) => <path key={i} d={`M${x + r * 0.7} ${y + r * 0.2} A${r * 0.75} ${r * 0.75} 0 0 1 ${x - r * 0.3} ${y + r * 0.68}`} fill="none" stroke="#dfcdb0" stroke-width="6" stroke-linecap="round" />)}
          </g>
          {/* Ears and face */}
          <ellipse cx="318" cy="226" rx="17" ry="22" fill="#e79a72" {...line} />
          <ellipse cx="484" cy="220" rx="17" ry="22" fill="#e79a72" {...line} />
          <path d="M326 170 Q322 290 402 296 Q482 290 478 166Z" fill="#f6b98e" {...line} />
          <ellipse class="fz-flush" cx="346" cy="248" rx="21" ry="15" fill="#f0586a" />
          <ellipse class="fz-flush" cx="458" cy="244" rx="21" ry="15" fill="#f0586a" />
          {/* Eyes, one lid lower than the other */}
          <g class="fz-eyes">
            <ellipse cx="368" cy="210" rx="24" ry="22" fill="#fffdf5" {...line} stroke-width="4" />
            <ellipse cx="436" cy="206" rx="25" ry="23" fill="#fffdf5" {...line} stroke-width="4" />
            <g class="fz-pupils">
              <circle cx="376" cy="216" r="9" fill={INK} />
              <circle cx="427" cy="213" r="9" fill={INK} />
              <circle cx="379" cy="212" r="3" fill="#fff" />
              <circle cx="430" cy="209" r="3" fill="#fff" />
            </g>
            <path class="fz-lid" d="M343 212 A25 23 0 0 1 393 210 Q368 200 343 212Z" fill="#e79a72" {...line} stroke-width="4" />
            <path class="fz-lid" d="M410 202 A26 24 0 0 1 462 210 Q436 194 410 202Z" fill="#e79a72" {...line} stroke-width="4" />
          </g>
          {/* Moustache, mouth, nose */}
          <ellipse class="fz-mouth" cx="382" cy="290" rx="15" ry="11" fill="#6a1830" {...line} stroke-width="4" />
          <path d="M404 262 Q376 250 350 270 Q328 286 304 272 Q314 306 352 302 Q388 300 404 276 Q424 300 460 298 Q496 298 506 264 Q482 282 460 266 Q430 248 404 262Z" fill="#fffaf0" {...line} />
          <circle class="fz-nose" cx="403" cy="243" r="25" fill="#ef4b52" {...line} />
          <path d="M389 238 Q392 228 402 226" fill="none" stroke="#ffc1bd" stroke-width="6" stroke-linecap="round" />
          {/* The hat: slouched, with a bottle cap on the end */}
          <g class="fz-hat">
            <path d="M286 172 Q400 214 522 160 Q548 146 530 134 Q400 176 280 146 Q258 152 286 172Z" fill="#343a94" {...line} />
            <path d="M312 158 C326 104 342 60 392 34 C452 6 540 18 570 86 C578 108 560 116 548 102 C528 78 500 70 484 82 C486 108 494 128 500 146 Q400 180 312 158Z" fill="#4a52c4" {...line} />
            <path d="M484 82 C486 108 494 128 500 146 Q470 158 440 162 C446 130 446 100 436 76 Q460 62 484 82Z" fill="#343a94" />
            <path d="M318 138 Q400 164 494 124 L500 146 Q400 180 312 158Z" fill="#f6c544" {...line} stroke-width="4" />
            <polygon points={starAt(384, 96, 19)} fill="#ffe28a" />
            <polygon points={starAt(428, 50, 11)} fill="#ffe28a" />
            <circle cx="562" cy="112" r="15" fill="#e2352f" {...line} stroke-width="4" />
            <circle cx="562" cy="112" r="6" fill="#ffd7cf" />
          </g>
          {/* Brows over the brim's shadow, one up */}
          <path d="M342 188 Q362 172 390 184" fill="none" stroke="#fffaf0" stroke-width="13" stroke-linecap="round" />
          <path d="M414 180 Q440 162 466 180" fill="none" stroke="#fffaf0" stroke-width="13" stroke-linecap="round" />
        </g>
      </g>

      {/* The Brewball */}
      <g class="fz-ball">
        <circle cx="285" cy="530" r="197" fill="#d6ecf2" opacity="0.2" />
        <g clip-path={`url(#${id}ball)`}>
          <g class="fz-level" style={{ transform: `translateY(${730 - fill * 400}px)` }}>
            <g key={splash} class={splash ? 'fz-slosh' : ''}>
              <path class="fz-wave back" d={WAVE} fill="var(--brew-hi)" opacity="0.65" />
              <path class="fz-wave" d={WAVE} fill={`url(#${id}brew)`} />
            </g>
          </g>
          <g class="fz-bubbles" style={{ opacity: Math.min(1, fill * 1.4) }}>
            {BUBBLES.map(([x, y, r], i) => <circle key={x} cx={x} cy={y} r={r} fill="var(--brew-hi)" stroke="#fff" stroke-width="1.5" style={{ '--i': i, '--rise': `${-Math.max(0, fill * 400 - (730 - y))}px` }} />)}
          </g>
        </g>
        <circle cx="285" cy="530" r="195" fill={`url(#${id}glass)`} />
        <circle cx="285" cy="530" r="197" fill="none" {...line} stroke-width="6" />
        <circle cx="285" cy="530" r="190" fill="none" stroke="#fff" stroke-opacity="0.35" stroke-width="4" />
        <path d="M122 500 Q134 408 208 370" fill="none" stroke="#fff" stroke-opacity="0.85" stroke-width="17" stroke-linecap="round" />
        <path d="M118 548 Q118 540 119 532" fill="none" stroke="#fff" stroke-opacity="0.85" stroke-width="15" stroke-linecap="round" />
        <path d="M340 696 Q420 668 448 594" fill="none" stroke="#fff" stroke-opacity="0.3" stroke-width="10" stroke-linecap="round" />
        {/* Neck: a screw thread, its cap long gone */}
        <path d="M236 350 V302 H334 V350 Q285 336 236 350Z" fill="#cfe6ee" fill-opacity="0.75" {...line} />
        <path d="M238 318 L332 326 M238 332 L332 340" stroke={INK} stroke-width="4" stroke-opacity="0.6" />
        <path d="M250 306 V340" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity="0.8" />
        <ellipse cx="285" cy="300" rx="54" ry="13" fill="#ecf7fa" {...line} />
        <ellipse cx="285" cy="300" rx="40" ry="7" fill="#3a2a5c" />
      </g>

      {/* The straw, with a loop in it for no good reason */}
      <g class="fz-straw">
        <path d="M276 306 L290 228 C298 176 250 168 246 204 C242 240 300 244 330 262 L376 284" fill="none" stroke={INK} stroke-width="19" stroke-linecap="round" />
        <path d="M276 306 L290 228 C298 176 250 168 246 204 C242 240 300 244 330 262 L376 284" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" />
        <path class="fz-sip" d="M276 306 L290 228 C298 176 250 168 246 204 C242 240 300 244 330 262 L376 284" fill="none" stroke="var(--brew-mid)" stroke-width="10" pathLength={100} />
      </g>

      {/* It runs over: foam up out of the neck and down the glass */}
      <g class="fz-foam">
        {([[285, 292, 40], [246, 304, 26], [326, 304, 28], [262, 274, 24], [310, 270, 26], [222, 334, 22], [350, 336, 24], [200, 372, 18], [372, 376, 20], [184, 416, 14], [388, 424, 15]] as const).map(([x, y, r], i) => (
          <circle key={x} cx={x} cy={y} r={r} fill={i % 3 ? '#fffaf0' : 'var(--brew-hi)'} stroke="var(--brew-mid)" stroke-width="3" style={{ '--i': i }} />
        ))}
      </g>

      {/* A label tied to the neck: what's in it this time */}
      <g class="fz-tag">
        <path d="M244 344 Q206 352 178 392" fill="none" stroke="#7a4a1e" stroke-width="4" />
        <g transform="rotate(-13 140 430)">
          <path d="M62 396 L84 378 H206 Q216 378 216 388 V470 Q216 480 206 480 H72 Q62 480 62 470Z" fill="#fff1cf" {...line} stroke-width="4" />
          <circle cx="178" cy="394" r="6" fill="#7a4a1e" />
          {tag.map((t, i) => <text key={t} class="fz-tag-text" x="139" y={(tag.length === 1 ? 442 : 426) + i * 30} text-anchor="middle">{t}</text>)}
        </g>
      </g>

      {/* Fingers round the far side, and the wand arm in front */}
      <g class="fz-fingers">
        {[0, 1, 2, 3].map((i) => <rect key={i} x={78 + (i === 0 || i === 3 ? 6 : 0)} y={560 + i * 23} width="50" height="25" rx="12.5" fill="#f6b98e" {...line} stroke-width="4" />)}
      </g>
      <g class="fz-arm">
        <g class="fz-wand">
          <path d="M520 536 L578 384" stroke={INK} stroke-width="17" stroke-linecap="round" />
          <path d="M520 536 L578 384" stroke="#8a5327" stroke-width="8" stroke-linecap="round" />
          <polygon class="fz-spark" points={starAt(583, 370, 27)} fill="#ffe45c" {...line} stroke-width="4" />
        </g>
        <path d="M600 760 C612 660 590 580 540 536 Q500 524 484 566 C500 620 500 690 470 760Z" fill="#5a63d8" {...line} />
        <path d="M546 534 Q500 520 482 568 L498 582 Q512 550 552 556Z" fill="#f6c544" {...line} stroke-width="4" />
        <path d="M498 560 Q484 530 508 514 Q536 504 548 528 Q552 546 540 554 Q516 548 498 560Z" fill="#f6b98e" {...line} />
        <path d="M512 524 Q526 520 536 530 M508 536 Q522 531 532 540" fill="none" stroke={INK} stroke-width="3" stroke-linecap="round" />
      </g>
    </svg>
  );
}
