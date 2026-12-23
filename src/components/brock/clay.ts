/**
 * Sculpting in clay: lumps pressed together until there are no joins, then skinned over with a mesh.
 * Each lump is a distance (how far any point is from its surface), so two can be blended by blending
 * the distances. Lumps belong to bones, and the skin near more than one is shared between them, so
 * a shoulder or an elbow bends instead of coming apart.
 *
 * It's a lot of sums, so it's done off to one side (mould.ts, in a worker), without three.js.
 */

export type P3 = [number, number, number];
/** A colour as light, not as it's written: 0 to 1 each of red, green and blue. */
export type Tint = [number, number, number];

export const tint = (hex: string): Tint => [1, 3, 5].map((i) => {
  const c = parseInt(hex.slice(i, i + 2), 16) / 255;
  return c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}) as Tint;
/** Lays one colour over another, as thickly as `t`. */
export const over = (c: Tint, top: Tint, t: number) => { for (let i = 0; i < 3; i++) c[i] += (top[i] - c[i]) * t; };

export interface Lump {
  bone: number;
  /** How softly it runs into the rest. */
  blend: number;
  /** Pressed in, not added on. */
  cut: boolean;
  far(x: number, y: number, z: number): number;
}
interface LumpOptions { bone?: number; blend?: number; cut?: boolean; turn?: P3; in?: ArrayLike<number> }

/** Where a bone is and which way it's turned, down the columns of a 4 × 4 matrix: how three.js writes them. */
const HERE = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const moved = (m: ArrayLike<number>, [x, y, z]: P3): P3 => [0, 1, 2].map((r) => m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r]) as P3;

/** An egg: `size` is its radius each way. `in` places it in a bone's own space. */
export function egg(at: P3, size: P3, { bone = 0, blend = 0.05, cut = false, turn = [0, 0, 0], in: space = HERE }: LumpOptions = {}): Lump {
  const [[cx, sx], [cy, sy], [cz, sz]] = turn.map((t) => [Math.cos(t), Math.sin(t)]);
  // Its own three axes, turned about x, then y, then z, and then with the bone
  const [ox, oy, oz] = moved(space, at);
  const [e0, e4, e8, e1, e5, e9, e2, e6, e10] = ([[cy * cz, cx * sz + sx * sy * cz, sx * sz - cx * sy * cz], [-cy * sz, cx * cz - sx * sy * sz, sx * cz + cx * sy * sz], [sy, -sx * cy, cx * cy]] as P3[])
    .flatMap((v) => { const w = moved(space, v); return [w[0] - space[12], w[1] - space[13], w[2] - space[14]]; });
  const e12 = -(e0 * ox + e4 * oy + e8 * oz);
  const e13 = -(e1 * ox + e5 * oy + e9 * oz);
  const e14 = -(e2 * ox + e6 * oy + e10 * oz);
  const [a, b, c] = size;
  return {
    bone, blend, cut,
    far(x, y, z) {
      const u = (e0 * x + e4 * y + e8 * z + e12) / a;
      const v = (e1 * x + e5 * y + e9 * z + e13) / b;
      const w = (e2 * x + e6 * y + e10 * z + e14) / c;
      const k = Math.sqrt(u * u + v * v + w * w);
      const g = Math.sqrt((u * u) / (a * a) + (v * v) / (b * b) + (w * w) / (c * c));
      return g < 1e-6 ? -Math.min(a, b, c) : (k * (k - 1)) / g;
    },
  };
}

/** A rounded rod from one point to another, as thick at each end as it's told. */
export function rod(from: P3, to: P3, r0: number, r1: number, { bone = 0, blend = 0.05, cut = false, in: space = HERE }: LumpOptions = {}): Lump {
  const [px, py, pz] = moved(space, from);
  const [qx, qy, qz] = moved(space, to);
  const [dx, dy, dz] = [qx - px, qy - py, qz - pz];
  const l = dx * dx + dy * dy + dz * dz;
  return {
    bone, blend, cut,
    far(x, y, z) {
      const t = Math.min(1, Math.max(0, ((x - px) * dx + (y - py) * dy + (z - pz) * dz) / l));
      const u = x - px - dx * t;
      const v = y - py - dy * t;
      const w = z - pz - dz * t;
      return Math.sqrt(u * u + v * v + w * w) - (r0 + (r1 - r0) * t);
    },
  };
}

/** The larger of two distances, rounding off the edge between them by `k`: what's in both shapes. */
export const both = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + (h * h * k) / 4;
};

function distance(lumps: readonly Lump[], x: number, y: number, z: number) {
  let d = 1e3;
  for (let i = 0; i < lumps.length; i++) {
    const l = lumps[i];
    const f = l.far(x, y, z);
    d = l.cut ? both(d, -f, l.blend) : -both(-d, -f, l.blend);
  }
  return d;
}

export interface ClayOptions {
  /** The corners of a box round it, and the size of its mesh's squares. */
  from: P3;
  to: P3;
  cell: number;
  /** Changes the distance at a point: to cut cloth from the shape of what's under it, or to crease it. */
  trim?: (d: number, x: number, y: number, z: number) => number;
  /** The colour at a point. `hollow` is 0 on a bulge to 1 deep in a crease. */
  paint: (x: number, y: number, z: number, hollow: number) => Tint;
  /** Repeats of a cloth's weave for each unit across. */
  weave?: number;
  /** How far the skin is shared across a joint. Leave it out if nothing bends. */
  soft?: number;
}

const BLOCK = 6;

/** A mesh, ready to be made into a three.js geometry. */
export interface Skinned { position: Float32Array; normal: Float32Array; color: Float32Array; uv: Float32Array; index: Uint32Array; skinIndex?: Uint16Array; skinWeight?: Float32Array }

/** Skins the lumps over: a net with a point in each square the surface goes through, drawn tight onto it. */
export function skinned(lumps: readonly Lump[], { from, to, cell, trim = (d) => d, paint, weave = 1, soft }: ClayOptions): Skinned {
  const n = from.map((v, i) => Math.ceil((to[i] - v) / cell) + 1);
  const [nx, ny, nz] = n;
  const d = new Float32Array(nx * ny * nz);
  // The lumps that matter in each block of the box; none, if the surface doesn't come through it
  const [bx, by] = [Math.ceil(nx / BLOCK), Math.ceil(ny / BLOCK)];
  const local: Lump[][] = [];
  const blockOf = (i: number, j: number, k: number) => Math.floor(i / BLOCK) + bx * (Math.floor(j / BLOCK) + by * Math.floor(k / BLOCK));
  const reach = (BLOCK * cell * Math.sqrt(3)) / 2;
  for (let k0 = 0; k0 < nz; k0 += BLOCK) for (let j0 = 0; j0 < ny; j0 += BLOCK) for (let i0 = 0; i0 < nx; i0 += BLOCK) {
    const [cx, cy, cz] = [i0, j0, k0].map((v, i) => from[i] + (v + BLOCK / 2) * cell);
    const whole = trim(distance(lumps, cx, cy, cz), cx, cy, cz);
    const near = Math.abs(whole) < reach * 2;
    const some = near ? lumps.filter((l) => l.far(cx, cy, cz) < Math.max(0, whole) + reach * 2.6 + l.blend) : [];
    local[blockOf(i0, j0, k0)] = some;
    for (let k = k0; k < Math.min(nz, k0 + BLOCK); k++) for (let j = j0; j < Math.min(ny, j0 + BLOCK); j++) for (let i = i0; i < Math.min(nx, i0 + BLOCK); i++) {
      const x = from[0] + i * cell;
      const y = from[1] + j * cell;
      const z = from[2] + k * cell;
      d[i + nx * (j + ny * k)] = near ? trim(distance(some, x, y, z), x, y, z) : whole;
    }
  }

  const at: number[] = [];
  const owner: number[] = [];
  const index: number[] = [];
  const point = new Int32Array(d.length).fill(-1);
  const step = [1, nx, nx * ny];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const o = i + nx * (j + ny * k);
    // All in or all out, as most squares are
    const inside = d[o] < 0;
    if (d[o + 1] < 0 === inside && d[o + nx] < 0 === inside && d[o + nx + 1] < 0 === inside && d[o + step[2]] < 0 === inside && d[o + step[2] + 1] < 0 === inside && d[o + step[2] + nx] < 0 === inside && d[o + step[2] + nx + 1] < 0 === inside) continue;
    let crossings = 0;
    const sum = [0, 0, 0];
    for (let axis = 0; axis < 3; axis++) {
      const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
      for (let c = 0; c < 4; c++) {
        const a = o + (c & 1 ? step[u] : 0) + (c & 2 ? step[v] : 0);
        const [p, q] = [d[a], d[a + step[axis]]];
        if (p < 0 === q < 0) continue;
        crossings++;
        sum[axis] += p / (p - q);
        if (c & 1) sum[u]++;
        if (c & 2) sum[v]++;
      }
    }
    if (!crossings) continue;
    point[o] = at.length / 3;
    owner.push(blockOf(i, j, k));
    at.push(from[0] + (i + sum[0] / crossings) * cell, from[1] + (j + sum[1] / crossings) * cell, from[2] + (k + sum[2] / crossings) * cell);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const o = i + nx * (j + ny * k);
    for (let axis = 0; axis < 3; axis++) {
      const [inside, next] = [d[o] < 0, d[o + step[axis]] < 0];
      if (inside === next) continue;
      const [u, v] = [step[(axis + 1) % 3], step[(axis + 2) % 3]];
      const [a, b, c, e] = [point[o - u - v], point[o - v], point[o], point[o - u]];
      if (inside) index.push(a, b, c, a, c, e);
      else index.push(a, c, b, a, e, c);
    }
  }

  const count = at.length / 3;
  const [normal, colour, uv] = [new Float32Array(count * 3), new Float32Array(count * 3), new Float32Array(count * 2)];
  const [bones, weights] = [new Uint16Array(count * 4), new Float32Array(count * 4)];
  let mine: readonly Lump[] = lumps;
  const field = (x: number, y: number, z: number) => trim(distance(mine, x, y, z), x, y, z);
  const E = cell * 0.35;
  for (let i = 0; i < count; i++) {
    let [x, y, z] = [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]];
    let [u, v, w] = [0, 0, 0];
    mine = local[owner[i]].length ? local[owner[i]] : lumps;
    for (let pass = 0; pass < 2; pass++) {
      const a = field(x + E, y - E, z - E);
      const b = field(x - E, y - E, z + E);
      const c = field(x - E, y + E, z - E);
      const e = field(x + E, y + E, z + E);
      [u, v, w] = [a - b - c + e, -a - b + c + e, -a + b - c + e];
      const steep = Math.sqrt(u * u + v * v + w * w) || 1;
      [u, v, w] = [u / steep, v / steep, w / steep];
      if (pass) break;
      // The middle of those four is as good as the point itself.
      const off = Math.max(-cell, Math.min(cell, (a + b + c + e) / 4 / Math.max(0.5, steep / (4 * E))));
      [x, y, z] = [x - u * off, y - v * off, z - w * off];
    }
    at[i * 3] = x; at[i * 3 + 1] = y; at[i * 3 + 2] = z;
    normal.set([u, v, w], i * 3);
    uv.set([(x + z * 0.8) * weave, y * weave], i * 2);
    const out = 0.05;
    colour.set(paint(x, y, z, 1 - Math.min(1, Math.max(0, field(x + u * out, y + v * out, z + w * out) / out))), i * 3);
    if (soft) {
      const close = new Map<number, number>();
      for (const l of mine) if (!l.cut) close.set(l.bone, Math.min(close.get(l.bone) ?? 1e3, l.far(x, y, z)));
      const least = Math.min(...close.values());
      const shares = [...close].map(([bone, far]) => [bone, Math.exp((least - far) / soft)]).sort((a, b) => b[1] - a[1]).slice(0, 4);
      const all = shares.reduce((s, [, w]) => s + w, 0);
      shares.forEach(([bone, w], j) => { bones[i * 4 + j] = bone; weights[i * 4 + j] = w / all; });
    }
  }
  return { position: new Float32Array(at), normal, color: colour, uv, index: new Uint32Array(index), ...(soft ? { skinIndex: bones, skinWeight: weights } : {}) };
}
