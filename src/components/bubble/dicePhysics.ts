import { Quaternion, Vector3 } from 'three';
import type { Dice } from '../../../shared/craps.ts';

/**
 * How the two dice move in the dome: thrown up by the floor, off the glass and each other, and down
 * to rest. Nothing here decides a roll. The server already has, and this looks through throws until
 * one lands on its numbers by itself, so the dice never have to be nudged onto a face.
 */

/** The dome's inside, in the scene's units, and half a die's side. */
export const DOME = { radius: 1.55, height: 3.7 };
export const HALF = 0.4;

const STEP = 1 / 180;
const GRAVITY = 15;
/** Frames kept a second. */
export const FPS = 60;
const KEEP = Math.round(1 / STEP / FPS);
/** When the floor throws them, in seconds, and how hard. */
export const POPS = [{ at: 0, up: 7.6 }, { at: 0.72, up: 6.4 }];
const LONGEST = 3.4;

/** Which face is on each side of a die: opposite faces add up to 7. */
export const FACES: { face: number; normal: [number, number, number] }[] = [
  { face: 1, normal: [0, 1, 0] }, { face: 6, normal: [0, -1, 0] },
  { face: 2, normal: [0, 0, 1] }, { face: 5, normal: [0, 0, -1] },
  { face: 3, normal: [1, 0, 0] }, { face: 4, normal: [-1, 0, 0] },
];

export interface Pose { p: Vector3; q: Quaternion }
export type Pair = [Pose, Pose];
export interface Throw {
  /** Both dice at every frame, the last one at rest: x, y, z and the turn's x, y, z, w, for one and then the other. */
  frames: Float32Array;
  count: number;
  /** When something was hit, in seconds, and how hard from 0 to 1, for the sound. */
  knocks: { at: number; hard: number }[];
}

interface Body extends Pose { v: Vector3; w: Vector3 }
const UP = new Vector3(0, 1, 0);
const CORNERS = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => new Vector3(x, y, z).multiplyScalar(HALF * 0.96))));
const NORMALS = FACES.map(({ face, normal }) => ({ face, n: new Vector3(...normal) }));
const r = new Vector3();
const at = new Vector3();
const n = new Vector3();
const j = new Vector3();
const a = new Vector3();
const turn = new Quaternion();

/** The face on top, and how flat the die is lying: 1 is dead flat. */
export function topOf(q: Quaternion) {
  let best = { face: 0, flat: -1 };
  for (const { face, n: normal } of NORMALS) {
    const y = a.copy(normal).applyQuaternion(q).y;
    if (y > best.flat) best = { face, flat: y };
  }
  return best;
}

/** At rest side by side on the floor with these faces up. */
export function resting([x, y]: Dice): Pair {
  const lie = (face: number, px: number, pz: number, yaw: number): Pose => ({
    p: new Vector3(px, HALF, pz),
    q: new Quaternion().setFromAxisAngle(UP, yaw).multiply(new Quaternion().setFromUnitVectors(NORMALS.find((f) => f.face === face)!.n, UP)),
  });
  return [lie(x, -0.52, 0.3, 0.35), lie(y, 0.52, 0.12, -0.25)];
}

const INERTIA = (2 / 3) * HALF * HALF;

/** Pushes back at a point `r` from the die's middle, along `n`, with a little grip. Returns how hard it hit. */
function bounce(b: Body, bounciness: number, grip: number) {
  at.crossVectors(b.w, r).add(b.v);
  const into = at.dot(n);
  if (into >= 0) return 0;
  const lever = j.crossVectors(r, n).lengthSq() / INERTIA;
  const push = (-(1 + (into < -0.6 ? bounciness : 0)) * into) / (1 + lever);
  j.copy(n).multiplyScalar(push);
  // Grip works against the slide, up to a share of the push.
  at.addScaledVector(n, -into);
  const slide = at.length();
  if (slide > 1e-5) {
    at.divideScalar(slide);
    const arm = a.crossVectors(r, at).lengthSq() / INERTIA;
    j.addScaledVector(at, -Math.min(grip * push, slide / (1 + arm)));
  }
  b.v.add(j);
  b.w.addScaledVector(a.crossVectors(r, j), 1 / INERTIA);
  return -into;
}

/** One throw from where the dice lie, or null if they're still moving, stacked or leaning at the end. */
function simulate(from: Pair, random: () => number): (Throw & { dice: Dice }) | null {
  const bodies: Body[] = from.map(({ p, q }) => ({ p: p.clone(), q: q.clone(), v: new Vector3(), w: new Vector3() }));
  const frames = new Float32Array((Math.ceil(LONGEST * FPS) + 2) * 14);
  const knocks: Throw['knocks'] = [];
  let count = 0;
  let still = 0;
  let pop = 0;
  const keep = () => {
    bodies.forEach(({ p, q }, i) => frames.set([p.x, p.y, p.z, q.x, q.y, q.z, q.w], count * 14 + i * 7));
    count++;
  };
  keep();
  for (let step = 0; step * STEP < LONGEST; step++) {
    const time = step * STEP;
    if (pop < POPS.length && time >= POPS[pop].at) {
      for (const b of bodies) {
        if (b.p.y > HALF * 2.4) continue;
        const angle = random() * Math.PI * 2;
        const across = 0.6 + random() * 1.7;
        b.v.set(Math.cos(angle) * across, POPS[pop].up * (0.82 + random() * 0.3), Math.sin(angle) * across);
        b.w.set(random() - 0.5, random() - 0.5, random() - 0.5).normalize().multiplyScalar(9 + random() * 9);
      }
      knocks.push({ at: time, hard: 1 });
      pop++;
    }
    let hardest = 0;
    for (const b of bodies) {
      b.v.y -= GRAVITY * STEP;
      b.p.addScaledVector(b.v, STEP);
      const speed = b.w.length();
      if (speed > 1e-6) b.q.premultiply(turn.setFromAxisAngle(a.copy(b.w).divideScalar(speed), speed * STEP)).normalize();
      // Its corners against the floor and the glass.
      let sunk = 0;
      let out = 0;
      let touching = 0;
      const outward = { x: 0, z: 0 };
      for (const corner of CORNERS) {
        r.copy(corner).applyQuaternion(b.q);
        const y = b.p.y + r.y;
        if (y < 0) {
          touching++;
          sunk = Math.max(sunk, -y);
          n.copy(UP);
          hardest = Math.max(hardest, bounce(b, 0.36, 0.42));
        }
        const x = b.p.x + r.x;
        const z = b.p.z + r.z;
        const far = Math.hypot(x, z);
        if (far > DOME.radius) {
          if (far - DOME.radius > out) {
            out = far - DOME.radius;
            outward.x = x / far;
            outward.z = z / far;
          }
          n.set(-x / far, 0, -z / far);
          hardest = Math.max(hardest, bounce(b, 0.5, 0.12));
        }
      }
      b.p.y += sunk * 0.6;
      b.p.x -= outward.x * out;
      b.p.z -= outward.z * out;
      if (touching) {
        b.w.multiplyScalar(0.985);
        b.v.x *= 0.99;
        b.v.z *= 0.99;
      }
    }
    // Each other, as balls a little wider than the dice, so they never pass through or stack.
    const [one, two] = bodies;
    n.subVectors(one.p, two.p);
    const apart = n.length();
    const reach = HALF * 2.55;
    if (apart < reach && apart > 1e-6) {
      n.divideScalar(apart);
      const closing = at.subVectors(one.v, two.v).dot(n);
      if (closing < 0) {
        one.v.addScaledVector(n, -0.75 * closing);
        two.v.addScaledVector(n, 0.75 * closing);
        hardest = Math.max(hardest, -closing);
      }
      one.p.addScaledVector(n, (reach - apart) / 2);
      two.p.addScaledVector(n, (apart - reach) / 2);
    }
    if (hardest > 0.9 && time - (knocks[knocks.length - 1]?.at ?? -1) > 0.04) knocks.push({ at: time, hard: Math.min(1, hardest / 7) });
    if (step % KEEP === KEEP - 1) keep();
    const quiet = pop === POPS.length && time > POPS[pop - 1].at + 0.3 && bodies.every((b) => b.v.lengthSq() < 0.05 && b.w.lengthSq() < 0.09 && b.p.y < HALF * 1.1 && topOf(b.q).flat > 0.9992);
    still = quiet ? still + 1 : 0;
    if (still > 14) break;
  }
  if (still <= 14) return null;
  // The last hair to dead flat, over a few frames.
  const settle = 8;
  const start = bodies.map(({ p, q }) => ({ p: p.clone(), q: q.clone() }));
  const flat = bodies.map((b) => {
    const { face } = topOf(b.q);
    const normal = NORMALS.find((f) => f.face === face)!.n.clone().applyQuaternion(b.q);
    return { p: new Vector3(b.p.x, HALF, b.p.z), q: new Quaternion().setFromUnitVectors(normal, UP).multiply(b.q).normalize() };
  });
  for (let i = 1; i <= settle && (count + 1) * 14 <= frames.length; i++) {
    bodies.forEach((b, d) => {
      b.p.lerpVectors(start[d].p, flat[d].p, i / settle);
      b.q.slerpQuaternions(start[d].q, flat[d].q, i / settle);
    });
    keep();
  }
  return { frames: frames.slice(0, count * 14), count, knocks, dice: [topOf(flat[0].q).face, topOf(flat[1].q).face] };
}

/** A throw from where the dice lie that lands on `dice`, or null if a long look finds none. */
export function throwFor(from: Pair, dice: Dice, random = Math.random, tries = 700): Throw | null {
  for (let i = 0; i < tries; i++) {
    const t = simulate(from, random);
    if (t && t.dice[0] === dice[0] && t.dice[1] === dice[1]) return t;
  }
  return null;
}

/** Both dice `time` seconds into a throw, between its frames, into `into`. */
export function poseAt({ frames, count }: Throw, time: number, into: Pair) {
  const f = Math.min(count - 1, Math.max(0, time * FPS));
  const i = Math.floor(f);
  const k = Math.min(count - 1, i + 1);
  into.forEach(({ p, q }, d) => {
    const x = i * 14 + d * 7;
    const y = k * 14 + d * 7;
    p.fromArray(frames, x).lerp(a.fromArray(frames, y), f - i);
    q.fromArray(frames, x + 3).slerp(turn.fromArray(frames, y + 3), f - i);
  });
}

export const lengthOf = (t: Throw) => (t.count - 1) / FPS;
