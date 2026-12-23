import type { JSX } from 'preact';

const GAP = 34;
/** What's on each reel, from the bottom up. It stops on the sevens: at rest on one, and on the other when the lever's pulled. */
const REELS = [
  ['bell', 'seven', 'cherry', 'gem', 'bell', 'seven', 'gem'],
  ['cherry', 'seven', 'gem', 'bell', 'cherry', 'seven', 'bell'],
  ['gem', 'seven', 'bell', 'cherry', 'gem', 'seven', 'cherry'],
];

const SYMBOLS: Record<string, JSX.Element> = {
  seven: <path d="M-9 -12H10V-6.5C5 0 2.2 5 1.6 12.5H-6.4C-5.6 4.5 -2.4 -1 2.6 -5.2H-4.2L-5.2 -2.4H-9Z" fill="#e0202f" stroke="#7a0a16" stroke-width="1.3" stroke-linejoin="round" />,
  cherry: (
    <>
      <path d="M-5 5C-4 -3 0 -8 6 -11C5 -4 6 0 6 4" fill="none" stroke="#3f7d2a" stroke-width="2" stroke-linecap="round" />
      <circle cx="-5" cy="7" r="5.6" fill="#e0202f" /><circle cx="6" cy="6" r="5.6" fill="#c3142a" />
      <circle cx="-7" cy="5" r="1.5" fill="#ffb3b0" /><circle cx="4" cy="4" r="1.5" fill="#ffb3b0" />
    </>
  ),
  gem: (
    <>
      <path d="M-7 -8H7L12 -1.5L0 12L-12 -1.5Z" fill="#35b8ff" stroke="#0c4f9c" stroke-width="1.2" stroke-linejoin="round" />
      <path d="M-7 -8L-4 -1.5L0 -8L4 -1.5L7 -8M-12 -1.5H12M-4 -1.5L0 12L4 -1.5" fill="none" stroke="#dff5ff" stroke-width="1" stroke-linejoin="round" />
    </>
  ),
  bell: (
    <>
      <circle cy="9.5" r="3" fill="#a86610" />
      <path d="M0 -12C7 -12 7.5 -4 8 1C8.3 4 11 5 11 8.5H-11C-11 5 -8.3 4 -8 1C-7.5 -4 -7 -12 0 -12Z" fill="#ffc832" stroke="#9a5a0c" stroke-width="1.2" stroke-linejoin="round" />
      <path d="M-4 -6C-5 -3 -5 0 -5.3 3" fill="none" stroke="#fff3bd" stroke-width="1.8" stroke-linecap="round" />
    </>
  ),
};

/** The slot room's scene, as the games' doors have theirs: a one-armed bandit on the felt. Pointing at the door pulls its arm. */
export function SlotMachineArt() {
  return (
    <div class="art art-bandit" aria-hidden="true">
      <div class="art-felt">
        <svg viewBox="0 0 160 134">
          <defs>
            <linearGradient id="bandit-red" x1="0" x2="1">
              <stop offset="0" stop-color="#8d0f20" /><stop offset=".16" stop-color="#e8394a" /><stop offset=".5" stop-color="#c81c32" /><stop offset=".85" stop-color="#a01226" /><stop offset="1" stop-color="#650817" />
            </linearGradient>
            <linearGradient id="bandit-gold" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="#fff1b8" /><stop offset=".35" stop-color="#f0c052" /><stop offset=".7" stop-color="#b87a20" /><stop offset="1" stop-color="#e6b550" />
            </linearGradient>
            <linearGradient id="bandit-reel" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stop-color="#3a2414" stop-opacity=".75" /><stop offset=".25" stop-color="#3a2414" stop-opacity="0" /><stop offset=".75" stop-color="#3a2414" stop-opacity="0" /><stop offset="1" stop-color="#3a2414" stop-opacity=".75" />
            </linearGradient>
            <linearGradient id="bandit-steel" x1="0" x2="1">
              <stop offset="0" stop-color="#8d949c" /><stop offset=".4" stop-color="#fff" /><stop offset="1" stop-color="#767d86" />
            </linearGradient>
            <radialGradient id="bandit-ball" cx=".35" cy=".3" r=".8">
              <stop offset="0" stop-color="#ffb0a8" /><stop offset=".35" stop-color="#ee2d3d" /><stop offset="1" stop-color="#7a0a18" />
            </radialGradient>
            <clipPath id="bandit-window"><rect x="33" y="43" width="82" height="38" rx="3" /></clipPath>
          </defs>
          <ellipse cx="76" cy="127" rx="66" ry="6" fill="#000" opacity=".4" />

          {/* The arm, which turns about the hub on the machine's side */}
          <rect x="122" y="66" width="12" height="20" rx="4" fill="url(#bandit-gold)" stroke="#5a340a" stroke-width="1" />
          <g class="bandit-arm">
            <path d="M133 76L143 40" stroke="#4a4f56" stroke-width="7" stroke-linecap="round" />
            <path d="M133 76L143 40" stroke="url(#bandit-steel)" stroke-width="5" stroke-linecap="round" />
            <circle cx="144" cy="34" r="9" fill="url(#bandit-ball)" stroke="#560612" stroke-width="1" />
          </g>
          <circle cx="132" cy="76" r="6" fill="url(#bandit-gold)" stroke="#5a340a" stroke-width="1" />

          {/* The cabinet, with a lit sign on top */}
          <path d="M22 40C22 14 46 5 74 5S126 14 126 40V118Q126 126 118 126H30Q22 126 22 118Z" fill="url(#bandit-red)" stroke="url(#bandit-gold)" stroke-width="3" />
          <path d="M34 35C36 19 52 13 74 13S112 19 114 35Z" fill="#3b0612" stroke="url(#bandit-gold)" stroke-width="1.6" />
          <text x="74" y="30.5" text-anchor="middle" class="bandit-sign">JACKPOT</text>
          {[[30, 31], [36, 19.5], [47, 12.2], [60, 8.6], [74, 7.6], [88, 8.6], [101, 12.2], [112, 19.5], [118, 31]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="2.1" fill="#fff6c4" stroke="#ffb52e" stroke-width=".9" />)}

          {/* The reels */}
          <rect x="28" y="38" width="92" height="48" rx="6" fill="url(#bandit-gold)" stroke="#5a340a" stroke-width="1" />
          <g clip-path="url(#bandit-window)">
            <rect x="33" y="43" width="82" height="38" fill="#2a0a0c" />
            {REELS.map((reel, i) => (
              <g key={i} transform={`translate(${46 + i * 28} 62)`}>
                <rect x="-13" y="-19" width="26" height="38" fill="#fffaf0" />
                <g class="bandit-reel" style={{ '--reel': i }}>
                  {reel.map((s, j) => <g key={j} transform={`translate(0 ${(1 - j) * GAP})`}>{SYMBOLS[s]}</g>)}
                </g>
              </g>
            ))}
            <rect x="33" y="43" width="82" height="38" fill="url(#bandit-reel)" />
            <path d="M33 62H115" stroke="#e0202f" stroke-width="1" opacity=".5" />
          </g>
          <path d="M28 57L35 62L28 67ZM120 57L113 62L120 67Z" fill="#e0202f" stroke="#fff1b8" stroke-width=".8" stroke-linejoin="round" />

          {/* Buttons, the coin slot, and the tray */}
          {['#ffd23f', '#3ddc84', '#ffd23f'].map((c, i) => <rect key={i} x={33 + i * 17} y="91" width="13" height="6.5" rx="3" fill={c} stroke="#5a340a" stroke-width=".9" />)}
          <rect x="98" y="90" width="16" height="8.5" rx="2.5" fill="url(#bandit-gold)" stroke="#5a340a" stroke-width=".9" />
          <path d="M102.5 94.200H109.5" stroke="#3b1a07" stroke-width="1.8" stroke-linecap="round" />
          <path d="M36 103H112Q116 103 115 107L112.5 117Q111.5 121 107 121H41Q36.5 121 35.5 117L33 107Q32 103 36 103Z" fill="#2c0710" stroke="url(#bandit-gold)" stroke-width="2" />
          {[[50, 114], [98, 114.5], [62, 115], [86, 115], [74, 113], [56, 109.5], [92, 110], [68, 109], [80, 109]].map(([x, y], i) => (
            <g key={i} transform={`translate(${x} ${y})`}>
              <ellipse rx="8" ry="4.2" fill="url(#bandit-gold)" stroke="#7a4a10" stroke-width=".9" />
              <ellipse rx="4.8" ry="2.2" fill="none" stroke="#8a5a1c" stroke-width=".7" />
            </g>
          ))}
        </svg>
      </div>
    </div>
  );
}
