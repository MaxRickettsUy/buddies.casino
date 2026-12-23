/** The casino's initials, cut the same as on the Vault's gold coins (vault/goldCoins.ts). */
const INITIALS = 'M-12.1 7L-5.5 7C1.4 7 1.7 .7 -3.4 -.06C1.18 -1.14 .72 -7 -5.8 -7L-12.1 -7L-12.1 -6.43Q-10.25 -6.43 -10.25 -5.25L-10.25 5.25Q-10.25 6.43 -12.1 6.43Z'
  + 'M-7.45 -.55L-7.45 -6.18L-6.55 -6.18C-2.45 -6.18 -2.45 -.55 -6.55 -.55ZM-7.45 6.16L-7.45 .32L-6.55 .32C-1.95 .32 -1.95 6.16 -6.55 6.16Z'
  + 'M11.92 -7.15L11.46 -7.15Q11.1 -6.23 10.17 -6.67C4.68 -9.13 .65 -4.45 .65 .1C.65 7.52 8.26 10.16 12.58 4.13L12.07 3.67C8.8 8.05 3.9 6.94 3.9 -.23C3.9 -7.3 9.98 -8.76 11.6 -2.45L12.2 -2.45Z';

/** The BC medallion, on a game of our own that you won't find at other casinos. */
export function BcBadge() {
  return (
    <svg class="bc-badge" viewBox="-20 -20 40 40" role="img" aria-label="Buddies Exclusive">
      <title>Buddies Exclusive</title>
      <defs>
        <linearGradient id="bc-rim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#fff3c4" /><stop offset=".3" stop-color="#e0b04e" /><stop offset=".55" stop-color="#8a5a1c" /><stop offset=".78" stop-color="#e9bf63" /><stop offset="1" stop-color="#7a4c14" />
        </linearGradient>
        <radialGradient id="bc-enamel" cx=".5" cy=".28" r=".8">
          <stop offset="0" stop-color="#a3202f" /><stop offset=".6" stop-color="#5e0f1c" /><stop offset="1" stop-color="#2f060d" />
        </radialGradient>
        <linearGradient id="bc-gold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#fffbe2" /><stop offset=".5" stop-color="#ffdc84" /><stop offset="1" stop-color="#e2a23a" />
        </linearGradient>
      </defs>
      <circle r="19.6" fill="url(#bc-rim)" />
      <circle r="17.1" fill="url(#bc-enamel)" stroke="#3b1a07" stroke-width=".7" />
      <path d="M-14.6 -6.2A15.9 15.9 0 0 1 14.6 -6.2" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width=".9" stroke-linecap="round" />
      <g transform="translate(-.2 .1) scale(1.13)" fill-rule="evenodd">
        <path d={INITIALS} transform="translate(.3 .8)" fill="#23040a" />
        <path d={INITIALS} fill="url(#bc-gold)" stroke="url(#bc-gold)" stroke-width=".35" />
      </g>
    </svg>
  );
}
