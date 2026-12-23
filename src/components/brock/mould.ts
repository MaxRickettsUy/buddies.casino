import { type Lump, type Skinned, type Tint, both, egg, over, rod, skinned, tint } from './clay.ts';

/**
 * Brock's shape: every muscle and stitch of him that's clay. miner.ts gives him bones, hair and
 * something to do. This is run in a worker (mould.worker.ts), so three.js stays out of it.
 */

/** How high his hips are, and how long his bones. */
export const HIP = 0.9;
export const UPPER = 0.44;
export const FORE = 0.43;
export const SHIN = 0.45;
/** While he's being shaped he's on tiptoe with his arms out, so that nothing touches. */
export const ANKLE = HIP - 0.1 - SHIN * 1.9;

/** The order his bones come in: from each of ARMS, an upper arm, shoulder, biceps and forearm; from each of LEGS, a thigh and shin. */
const TORSO = 0;
const ARMS = [1, 5];
const LEGS = [9, 11];
const SIDES = [-1, 1] as const;

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const step = (a: number, b: number, x: number) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const coat = (base: Tint, ...coats: [Tint, number][]) => {
  const c: Tint = [...base];
  for (const [top, t] of coats) over(c, top, clamp01(t));
  return c;
};

export type Moulds = Record<'body' | 'vest' | 'braces' | 'jeans' | 'boot' | 'glove' | 'head', Skinned>;

/** All of him, given where each bone is while he's being shaped. */
export function moulds(bones: readonly ArrayLike<number>[]): Moulds {
  const chest: Lump[] = [];
  const [at, t] = [bones[TORSO], TORSO];
  chest.push(
    egg([0, 0.12, 0], [0.225, 0.3, 0.155], { in: at, bone: t }),
    egg([0, 0.5, -0.03], [0.33, 0.34, 0.205], { in: at, bone: t, blend: 0.1 }),
    egg([0, 0.74, -0.05], [0.4, 0.115, 0.14], { in: at, bone: t, blend: 0.1 }),
    rod([0, 0.74, -0.03], [0, 1.1, 0.03], 0.15, 0.135, { in: at, bone: t, blend: 0.08 }),
  );
  for (const side of SIDES) {
    chest.push(
      // Lats, out like wings, and the slope from his neck to his shoulders
      egg([side * 0.28, 0.45, -0.05], [0.13, 0.3, 0.15], { in: at, bone: t, blend: 0.08, turn: [0, 0, side * -0.32] }),
      rod([side * 0.05, 0.99, -0.05], [side * 0.36, 0.82, -0.05], 0.1, 0.09, { in: at, bone: t, blend: 0.08 }),
      rod([side * 0.03, 0.8, 0.115], [side * 0.11, 1.04, 0.05], 0.028, 0.034, { in: at, bone: t, blend: 0.04 }),
      rod([side * 0.05, 0.795, 0.12], [side * 0.34, 0.83, 0.05], 0.026, 0.03, { in: at, bone: t, blend: 0.05 }),
      egg([side * 0.178, 0.61, 0.125], [0.2, 0.145, 0.12], { in: at, bone: t, blend: 0.035, turn: [0.1, side * 0.22, side * 0.16] }),
    );
    for (let i = 0; i < 3; i++) {
      chest.push(
        egg([side * 0.066, 0.05 + i * 0.118, 0.118 + i * 0.024], [0.068, 0.058, 0.056], { in: at, bone: t, blend: 0.022, turn: [0, 0, side * 0.08] }),
        egg([side * (0.2 + i * 0.03), 0.17 + i * 0.085, 0.085 + i * 0.012], [0.06, 0.036, 0.07], { in: at, bone: t, blend: 0.03, turn: [0, 0, side * 0.7] }),
      );
    }
  }
  const limbs: Lump[] = [];
  for (const first of ARMS) {
    const [a, d, b, e] = [0, 1, 2, 3].map((i) => first + i);
    const [u, f] = [bones[a], bones[e]];
    limbs.push(
      // Three heads to a shoulder
      egg([0, -0.055, 0.075], [0.135, 0.115, 0.2], { in: u, bone: d, blend: 0.08 }),
      egg([0.075, 0.035, 0.07], [0.115, 0.115, 0.19], { in: u, bone: d, blend: 0.03, turn: [0, -0.1, 0] }),
      egg([-0.075, 0.035, 0.07], [0.115, 0.115, 0.19], { in: u, bone: d, blend: 0.03, turn: [0, 0.1, 0] }),
      rod([0, 0, 0.05], [0, 0, UPPER], 0.1, 0.078, { in: u, bone: a, blend: 0.05 }),
      egg([0.045, -0.06, 0.25], [0.078, 0.078, 0.15], { in: u, bone: a, blend: 0.03 }),
      egg([-0.045, -0.06, 0.27], [0.074, 0.076, 0.14], { in: u, bone: a, blend: 0.03 }),
      egg([0, 0.058, 0.255], [0.098, 0.1, 0.145], { in: u, bone: b, blend: 0.03 }),
      rod([0, 0, 0], [0, 0, FORE], 0.08, 0.06, { in: f, bone: e, blend: 0.05 }),
      egg([0.03, 0.0, 0.13], [0.088, 0.088, 0.155], { in: f, bone: e, blend: 0.05 }),
      egg([-0.052, 0.03, 0.12], [0.055, 0.064, 0.15], { in: f, bone: e, blend: 0.022, turn: [0, 0.12, 0] }),
    );
  }
  const [bare, flush, shade, stubble, soot] = ['#ea9058', '#e04c30', '#9c3c18', '#8a5a48', '#5d3a2c'].map(tint);
  /** Dirt from the day's work: a smear here and there. */
  const dirt = (x: number, y: number, z: number) => clamp01(Math.sin(x * 9.7 + y * 4.1) * Math.sin(y * 11.3 - z * 7.7) * Math.sin(z * 13.1 + x * 5.3) * 3 - 1.1);
  const shape = [...chest, ...limbs];
  const body = skinned(shape, {
    from: [-1.12, 0.78, -0.4], to: [1.12, 2.08, 0.66], cell: 0.02, soft: 0.045,
    paint: (x, y, z, hollow) => coat(bare, [shade, (hollow - 0.12) * 1.15], [flush, 0.08], [soot, dirt(x, y, z) * 0.3]),
  });

  // His vest: the same shape, a little fuller, cut away at the neck and arms
  const draped = shape.map((l) => ({ ...l, blend: l.blend * 1.7 }));
  const [canvas, shadow, grime, hem] = ['#fff4e0', '#b98a78', '#c79a6a', '#6b5a4a'].map(tint);
  const edge = (x: number, y: number, z: number) => {
    const [ax, h] = [Math.abs(x), y - HIP];
    const neckline = (h - mix(0.62, 0.52, step(-0.06, 0.06, z)) - ax * ax * 9 - 400 * Math.max(0, ax - 0.155) ** 2) / (1 + ax * 9);
    return Math.max(neckline, ax - mix(0.46, 0.262, step(0.28, 0.64, h)));
  };
  const vest = skinned(draped, {
    from: [-0.5, 0.8, -0.36], to: [0.5, 1.92, 0.42], cell: 0.018, soft: 0.045, weave: 5,
    trim: (d, x, y, z) => both(d - 0.013, edge(x, y, z), 0.012),
    // Ribbed, with a hem round the edges
    paint: (x, y, z, hollow) => coat(canvas, [shadow, (hollow - 0.1) * 1.1], [grime, dirt(x, y, z) * 0.6 + step(0.35, 0, y - HIP) * 0.22], [hem, edge(x, y, z) > -0.022 ? 0.24 : 0.03 + 0.03 * Math.sin(x * 210)]),
  });

  // Braces, over his shoulders to his belt
  const plain = tint('#ffffff');
  const strap = (x: number, y: number) => Math.abs(Math.abs(x) - mix(0.165, 0.215, step(0, 0.7, y - HIP))) - 0.03;
  const braces = skinned(draped, {
    from: [-0.34, 0.84, -0.4], to: [0.34, 2.1, 0.46], cell: 0.0155, soft: 0.045, weave: 3,
    trim: (d, x, y) => both(d - 0.03, strap(x, y), 0.012),
    paint: () => plain,
  });

  // Jeans, faded at the front and bunched at the knees and boots
  const lower: Lump[] = [
    egg([0, HIP - 0.1, 0], [0.225, 0.19, 0.17], { bone: t }),
    egg([0, HIP, 0], [0.232, 0.12, 0.165], { bone: t, blend: 0.08 }),
    ...SIDES.map((side) => egg([side * 0.095, HIP - 0.13, -0.075], [0.125, 0.13, 0.12], { bone: t, blend: 0.03 })),
    ...LEGS.flatMap((thigh) => [
      rod([0, 0, 0], [0, 0, SHIN], 0.142, 0.1, { in: bones[thigh], bone: thigh, blend: 0.04 }),
      egg([0, 0.03, 0.18], [0.128, 0.125, 0.2], { in: bones[thigh], bone: thigh, blend: 0.05 }),
      rod([0, 0, 0], [0, 0, SHIN - 0.02], 0.1, 0.09, { in: bones[thigh + 1], bone: thigh + 1, blend: 0.05 }),
      egg([0, -0.03, 0.13], [0.1, 0.095, 0.15], { in: bones[thigh + 1], bone: thigh + 1, blend: 0.05 }),
    ]),
  ];
  const [indigo, faded, ink] = ['#2a5fd0', '#86b2f5', '#142c78'].map(tint);
  const knee = bones[LEGS[0] + 1][13];
  const bunch = (y: number) => Math.exp(-(((y - knee) / 0.07) ** 2)) * 0.6 + Math.exp(-(((y - ANKLE - 0.07) / 0.08) ** 2));
  const jeans = skinned(lower, {
    from: [-0.5, ANKLE - 0.08, -0.32], to: [0.52, 1.0, 0.36], cell: 0.021, soft: 0.05, weave: 4,
    trim: (d, x, y, z) => both(both(d + 0.011 * bunch(y) * Math.sin(y * 105 + Math.sin(x * 14 + z * 9) * 2.2), y - HIP - 0.03, 0.015), ANKLE - 0.03 - y, 0.02),
    paint: (_x, y, z, hollow) => coat(indigo, [faded, step(0.02, 0.16, z) * 0.6 * (0.7 + 0.3 * Math.sin(y * 40))], [ink, (hollow - 0.1) * 1.2]),
  });

  // ─── Boots and gloves ───
  const [hide, sole, scuff] = ['#8a4517', '#2a1510', '#c98345'].map(tint);
  const boot = skinned([
    egg([0, 0.12, -0.01], [0.105, 0.105, 0.11]),
    egg([0, 0.075, 0.07], [0.098, 0.082, 0.17], { blend: 0.07 }),
    egg([0, 0.07, 0.19], [0.108, 0.082, 0.1], { blend: 0.02 }),
    egg([0, 0.06, -0.05], [0.09, 0.07, 0.08], { blend: 0.04 }),
    ...[0, 1, 2].map((i) => rod([-0.055, 0.135 + i * 0.03, 0.13 - i * 0.036], [0.055, 0.135 + i * 0.03, 0.13 - i * 0.036], 0.013, 0.013, { blend: 0.008 })),
  ], {
    from: [-0.17, -0.03, -0.19], to: [0.17, 0.34, 0.33], cell: 0.0125,
    trim: (d, _x, y) => both(d - (y < 0.042 ? 0.014 : 0), -y, 0.012),
    paint: (_x, y, z, hollow) => (y < 0.044 ? sole : coat(hide, [scuff, step(0.14, 0.24, z) * 0.6], [sole, (hollow - 0.15) * 0.9])),
  });

  // A glove shut round +x, with his arm behind it at −z
  const finger = (x: number, r: number): Lump[] => ([[0.062, -0.06], [0.08, 0.012], [0.05, 0.072], [-0.02, 0.078], [-0.055, 0.035]] as const).slice(0, -1).map(([y, z], i, all) => {
    const [y2, z2] = ([...all, [-0.055, 0.035]] as const)[i + 1];
    return rod([x, y, z], [x, y2, z2], r, r * 0.96, { blend: 0.011 });
  });
  const [buff, seam, worn] = ['#cf6f1c', '#5e260a', '#f0a850'].map(tint);
  const glove = skinned([
    egg([0, 0, -0.055], [0.108, 0.088, 0.062]),
    rod([0, 0, -0.08], [0, 0, -0.17], 0.068, 0.07, { blend: 0.04 }),
    rod([-0.08, 0, 0.01], [0.08, 0, 0.01], 0.05, 0.05, { blend: 0.02 }),
    ...[-0.076, -0.026, 0.025, 0.074].flatMap((x, i) => finger(x, [0.028, 0.031, 0.031, 0.029][i])),
    rod([0.075, -0.045, -0.06], [0.122, -0.01, 0.015], 0.036, 0.034, { blend: 0.03 }),
    rod([0.122, -0.01, 0.015], [0.085, 0.045, 0.09], 0.034, 0.028, { blend: 0.012 }),
  ], {
    from: [-0.15, -0.13, -0.26], to: [0.19, 0.14, 0.15], cell: 0.0095,
    paint: (_x, _y, z, hollow) => coat(buff, [worn, step(0.06, 0.1, z) * 0.4], [seam, (hollow - 0.12) * 1.1]),
  });

  // ─── His head ───
  const skull: Lump[] = [
    egg([0, 0.07, -0.03], [0.238, 0.25, 0.255]),
    // A jaw like the front of a truck
    egg([0, -0.13, 0.04], [0.19, 0.145, 0.185], { blend: 0.08 }),
    egg([0, -0.235, 0.155], [0.092, 0.062, 0.07], { blend: 0.05 }),
    rod([-0.15, 0.108, 0.175], [0, 0.092, 0.222], 0.042, 0.04, { blend: 0.05 }),
    rod([0.15, 0.108, 0.175], [0, 0.092, 0.222], 0.042, 0.04, { blend: 0.05 }),
    ...SIDES.flatMap((side) => [
      egg([side * 0.135, -0.165, 0.02], [0.082, 0.088, 0.11], { blend: 0.06 }),
      egg([side * 0.14, -0.045, 0.155], [0.075, 0.055, 0.066], { blend: 0.05 }),
      egg([side * 0.098, 0.035, 0.275], [0.066, 0.052, 0.062], { blend: 0.04, cut: true }),
      egg([side * 0.252, 0.0, -0.03], [0.034, 0.08, 0.058], { blend: 0.025, turn: [0, side * 0.45, side * -0.12] }),
      egg([side * 0.285, 0.005, -0.012], [0.02, 0.048, 0.03], { blend: 0.02, cut: true, turn: [0, side * 0.45, 0] }),
      egg([side * 0.05, -0.062, 0.268], [0.036, 0.032, 0.042], { blend: 0.018 }),
      egg([side * 0.028, -0.094, 0.285], [0.014, 0.014, 0.018], { blend: 0.012, cut: true }),
    ]),
    rod([0, 0.085, 0.215], [0, -0.035, 0.3], 0.03, 0.046, { blend: 0.035 }),
    egg([0, -0.055, 0.3], [0.06, 0.052, 0.055], { blend: 0.03 }),
    rod([0, -0.27, 0.235], [0, -0.225, 0.245], 0.012, 0.01, { blend: 0.025, cut: true }),
  ];
  const head = skinned(skull, {
    from: [-0.34, -0.36, -0.34], to: [0.34, 0.36, 0.4], cell: 0.0125,
    paint: (x, y, z, hollow) => {
      const near = (a: number, b: number, c: number, r: number) => Math.exp(-((Math.abs(x) - a) ** 2 + (y - b) ** 2 + (z - c) ** 2) / (r * r));
      const chin = clamp01((-0.085 - y + Math.abs(x) * 0.3) / 0.07) * clamp01((z + 0.05) / 0.09);
      return coat(bare,
        [flush, near(0.15, -0.05, 0.2, 0.09) * 0.5 + near(0, -0.05, 0.34, 0.075) * 0.6 + near(0.27, 0, -0.02, 0.07) * 0.45],
        [shade, hollow - 0.12 + near(0.098, 0.03, 0.22, 0.07) * 0.35],
        [stubble, chin * 0.62],
        [soot, near(0.17, -0.02, 0.19, 0.045) * (x > 0 ? 0.5 : 0) + dirt(x, y, z) * 0.3]);
    },
  });
  return { body, vest, braces, jeans, boot, glove, head };
}
