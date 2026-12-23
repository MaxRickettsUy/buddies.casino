/** `n` evenly spaced angles round the door, in degrees. */
const around = (n: number) => Array.from({ length: n }, (_, i) => (i * 360) / n);

/**
 * The Vault's round steel door, shut in its brass frame, with its hinges, the bolts that lock it, a
 * ring of rivets, a combination dial and a brass handwheel (the one on the Vault's shopping bag).
 * The lobby draws it whole; the opening's pop-up (VaultOpening.tsx) draws the `frame` and the `slab`
 * apart, one over the other, so the door can swing.
 */
export function VaultDoor({ class: className, part }: { class?: string; part?: 'frame' | 'slab' }) {
  return (
    <svg class={className} viewBox="0 0 208 200" aria-hidden="true">
      <defs>
        <linearGradient id="va-brass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#f8e8ba" />
          <stop offset="0.45" stop-color="#c9a45c" />
          <stop offset="1" stop-color="#7d5f28" />
        </linearGradient>
        <linearGradient id="va-steel" x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0" stop-color="#c3c8cd" />
          <stop offset="0.5" stop-color="#7b8187" />
          <stop offset="1" stop-color="#43474c" />
        </linearGradient>
        <linearGradient id="va-dish" x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0" stop-color="#4b5056" />
          <stop offset="1" stop-color="#8b9197" />
        </linearGradient>
        <linearGradient id="va-bolt" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#6c7278" />
          <stop offset="0.4" stop-color="#eef1f3" />
          <stop offset="1" stop-color="#5b6066" />
        </linearGradient>
      </defs>

      {part !== 'slab' && (
        <>
          {/* Hinges, behind the frame */}
          {[58, 116].map((y) => (
            <g key={y}>
              <rect x="1" y={y} width="30" height="26" rx="4" fill="url(#va-steel)" stroke="#26292c" stroke-width="1.5" />
              <path d={`M 2 ${y + 9} H 20 M 2 ${y + 17} H 20`} stroke="#26292c" stroke-width="1.5" opacity="0.7" />
            </g>
          ))}

          <g transform="translate(108 100)">
            {/* Brass frame, and the dark gap the bolts cross */}
            <circle r="96" fill="url(#va-brass)" />
            <circle r="96" fill="none" stroke="#5e4619" stroke-width="1.5" />
            <circle r="88" fill="#15171a" stroke="#5e4619" stroke-width="2" />
            {around(12).map((a) => (
              <rect key={a} x="-6" y="-89" width="12" height="18" rx="2" fill="url(#va-bolt)" transform={`rotate(${a + 15})`} />
            ))}
          </g>
        </>
      )}

      {part !== 'frame' && (
        <g transform="translate(108 100)">
          {/* The door: a steel slab with a bevelled edge, riveted round its rim */}
          <circle r="78" fill="url(#va-steel)" />
          <circle r="77" fill="none" stroke="#eef1f3" stroke-width="1.5" opacity="0.45" />
          {around(24).map((a) => (
            <g key={a} transform={`rotate(${a}) translate(0 -69)`}>
              <circle cy="0.8" r="3" fill="#2b2e32" />
              <circle r="2.4" fill="#d3d8dc" />
            </g>
          ))}

          {/* Its sunken face, brushed: the light catches it in two opposite wedges */}
          <circle r="61" fill="url(#va-dish)" stroke="#2b2e32" stroke-width="2.5" />
          <path d="M 0 0 L -52 -30 A 60 60 0 0 1 -30 -52 Z M 0 0 L 52 30 A 60 60 0 0 1 30 52 Z" fill="#fff" opacity="0.16" />
          {around(48).map((a, i) => (
            <path
              key={a}
              d={i % 4 ? 'M 0 -56 V -52' : 'M 0 -56 V -48'}
              transform={`rotate(${a})`}
              stroke={i % 4 ? '#d3d8dc' : '#f0d899'}
              stroke-width={i % 4 ? 1.2 : 2.4}
            />
          ))}
          <circle r="44" fill="none" stroke="#2b2e32" stroke-width="1.5" opacity="0.7" />

          {/* The handwheel, over its shadow */}
          <g class="art-vault-wheel">
            <g transform="translate(2 4)" stroke="#111315" stroke-width="10" stroke-linecap="round" opacity="0.45">
              {around(5).map((a) => (
                <path key={a} d="M 0 0 V -37" transform={`rotate(${a})`} />
              ))}
            </g>
            {around(5).map((a) => (
              <g key={a} transform={`rotate(${a})`}>
                <path d="M -4.5 0 L -3 -37 H 3 L 4.5 0 Z" fill="#dcb96c" />
                <path d="M 0 0 V -37 H 3 L 4.5 0 Z" fill="#8a6a2e" opacity="0.65" />
                <circle cy="-38" r="6.8" fill="url(#va-brass)" stroke="#5e4619" stroke-width="1" />
              </g>
            ))}
            <circle r="17" fill="url(#va-brass)" stroke="#5e4619" stroke-width="1.5" />
            <circle r="10.5" fill="none" stroke="#6f5220" stroke-width="1.5" />
            <circle r="4" fill="#5e4619" />
          </g>
        </g>
      )}
    </svg>
  );
}
