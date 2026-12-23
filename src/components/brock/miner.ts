import * as THREE from 'three';
import { type P3, fuse, groove, iris, lathe, sweep, weave } from '../fizzbeard/sculpt.ts';
import type { Skinned } from './clay.ts';
import { ANKLE, FORE, HIP, type Moulds, SHIN, UPPER, moulds } from './mould.ts';

/**
 * Brock: his bones, what's on them (mould.ts, in clay), his hair, hat and pickaxe, and how he moves. He stands at y = 0 facing +z, and is
 * turned towards the rock on his right. His skin, vest and jeans are each one piece, shaped with
 * his arms held out and then bent into whatever he's doing.
 */

/** From the start of a swing to the pickaxe landing. */
export const HIT_MS = 250;
export const HIT = HIT_MS / 1000;
export const SWING = 0.7;
/** How far in front of him his pickaxe lands. */
export const REACH = 1.6;
const SIZE = 1.14;

/** Where everything he moves is: the pickaxe's end and angle, his back, how free his far hand is, and how far up the handle the near one is. */
interface Pose { x: number; y: number; z: number; a: number; yaw: number; lean: number; dip: number; free: number; grip: number }
const REST: Pose = { x: 0.26, y: 0.92, z: 0.5, a: 0.84, yaw: 0.62, lean: 0.05, dip: 0, free: 0, grip: 0.42 };
const BACK: Pose = { x: -0.06, y: 1.6, z: 0.56, a: 2.5, yaw: 0.36, lean: -0.16, dip: 0.02, free: 0, grip: 0.42 };
const LAND: Pose = { x: 0.42, y: 1.02, z: 0.36, a: 0.92, yaw: 0.95, lean: 0.32, dip: 0.12, free: 0, grip: 0.42 };
const FLEX: Pose = { x: -0.86, y: 1.22, z: 0.55, a: 1.5, yaw: 0.2, lean: -0.08, dip: 0, free: 1, grip: 0.86 };

const V = (p: P3) => new THREE.Vector3(...p);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * (3 - 2 * t);
const between = (a: Pose, b: Pose, t: number) => Object.fromEntries((Object.keys(a) as (keyof Pose)[]).map((k) => [k, mix(a[k], b[k], t)])) as unknown as Pose;

function swinging(t: number): Pose {
  if (t < 0.15) return between(REST, BACK, ease(t / 0.15));
  if (t < HIT) return between(BACK, LAND, ((t - 0.15) / (HIT - 0.15)) ** 2);
  if (t < HIT + 0.07) return LAND;
  return between(LAND, REST, ease(clamp01((t - HIT - 0.07) / (SWING - HIT - 0.07))));
}

export interface Moment {
  time: number;
  /** Seconds since his last swing began. */
  since: number;
  /** How far into a flex he is, and how far the tunnel has got, 0 to 1. */
  flex: number;
  progress: number;
  open: boolean;
  shake: number;
}

const NECK = new THREE.Vector3(0, 0.92, 0.02);
const SIDES = [-1, 1] as const;

let cast: Promise<Moulds> | null = null;
/** His clay, shaped once in a worker and kept; or here, if there can't be one. */
const shaped = (bones: number[][]) => (cast ??= new Promise<Moulds>((done) => {
  const here = () => done(moulds(bones));
  try {
    const worker = new Worker(new URL('./mould.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }: MessageEvent<Moulds>) => { worker.terminate(); done(data); };
    worker.onerror = () => { worker.terminate(); here(); };
    worker.postMessage(bones);
  } catch { here(); }
}));

function geometryOf(m: Skinned) {
  const g = new THREE.BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3], ['uv', 2], ['skinWeight', 4]] as const) if (m[name]) g.setAttribute(name, new THREE.BufferAttribute(m[name], size));
  if (m.skinIndex) g.setAttribute('skinIndex', new THREE.BufferAttribute(m.skinIndex, 4));
  g.setIndex(new THREE.BufferAttribute(m.index, 1));
  return g;
}

export async function createBrock({ gem, ice, wood, gold, steel }: { gem: THREE.BufferGeometry; ice: THREE.Material; wood: THREE.Material; gold: THREE.Material; steel: THREE.Material }) {
  // ─── What he's made of ───
  const weaveMap = weave();
  const eyeMap = iris(['#bfe9ff', '#3f9fe8', '#1c5fb8', '#0d2c5c']);
  const flesh = { roughness: 0.46, sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ff7a4a'), emissive: '#5a1c0c', emissiveIntensity: 0.14, clearcoat: 0.14, clearcoatRoughness: 0.4 };
  const skin = new THREE.MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, ...flesh });
  const lidSkin = new THREE.MeshPhysicalMaterial({ color: '#cf7d50', ...flesh, side: THREE.DoubleSide });
  const cloth = (sheen: string, bumpScale: number) => new THREE.MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.82, sheen: 0.45, sheenRoughness: 0.5, sheenColor: new THREE.Color(sheen), bumpMap: weaveMap, bumpScale });
  const cotton = cloth('#fff3dc', 0.5);
  const denim = cloth('#9cc0ff', 0.9);
  const leather = new THREE.MeshPhysicalMaterial({ color: '#7d3d18', roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.5, bumpMap: weaveMap, bumpScale: 0.25 });
  const boots = new THREE.MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.4 });
  const top = new THREE.MeshPhysicalMaterial({ color: '#8a4517', roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.4 });
  const glove = new THREE.MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.6, sheen: 0.4, sheenColor: new THREE.Color('#ffd58a') });
  const shell = new THREE.MeshPhysicalMaterial({ color: '#ffc800', roughness: 0.42, clearcoat: 0.4, clearcoatRoughness: 0.2, envMapIntensity: 0.55 });
  const hair = new THREE.MeshPhysicalMaterial({ color: '#6b3112', roughness: 0.55, sheen: 0.8, sheenRoughness: 0.35, sheenColor: new THREE.Color('#ff9f52') });
  const white = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.18, clearcoat: 1 });
  const eyeball = new THREE.MeshPhysicalMaterial({ color: '#ffffff', map: eyeMap, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03 });
  const dark = new THREE.MeshStandardMaterial({ color: '#3b0b12', roughness: 0.6 });
  const lash = new THREE.MeshStandardMaterial({ color: '#4a1e10', roughness: 0.6 });
  const beam = new THREE.MeshStandardMaterial({ color: '#fffbe0', emissive: '#fff0a8', emissiveIntensity: 1.5 });

  const add = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material) => {
    const m = new THREE.Mesh(geometry, material);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const ellipsoid = (parent: THREE.Object3D, material: THREE.Material, at: P3, size: P3, turn: P3 = [0, 0, 0], detail = 24) => {
    const m = add(parent, new THREE.SphereGeometry(1, detail, Math.round(detail * 0.75)), material);
    m.position.set(...at);
    m.rotation.set(...turn);
    m.scale.set(...size);
    return m;
  };

  // ─── His bones ───
  const group = new THREE.Group();
  /** In the order mould.ts counts them. */
  const bones: THREE.Bone[] = [];
  const bone = (parent: THREE.Object3D = group, at: P3 = [0, 0, 0]) => {
    const b = new THREE.Bone();
    b.position.set(...at);
    parent.add(b);
    bones.push(b);
    return b;
  };
  const torso = bone();
  torso.rotation.order = 'YXZ';
  const arms = SIDES.map((side) => {
    const upper = bone();
    return { side, upper, delt: bone(), bicep: bone(upper, [0, 0.03, 0.25]), fore: bone(), fist: new THREE.Group(), cuff: new THREE.Group(), set: new THREE.Quaternion(), from: new THREE.Vector3() };
  });
  const legs = ([[-1, [-0.36, 0, 0.2]], [1, [0.42, 0, -0.16]]] as const).map(([side, foot]) => ({ side, foot: V([...foot]), thigh: bone(), shin: bone() }));

  const spot = new THREE.Vector3();
  const [S, T, E, dir, side3, axis] = Array.from({ length: 6 }, () => new THREE.Vector3());
  const basis = new THREE.Matrix4();
  /** Lays a bone from one point to another, with `inside` on its +y. */
  const lay = (b: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3, inside: THREE.Vector3) => {
    const z = axis.copy(to).sub(from).normalize();
    const y = inside.clone().addScaledVector(z, -inside.dot(z)).normalize();
    b.quaternion.setFromRotationMatrix(basis.makeBasis(side3.crossVectors(y, z), y, z));
    b.position.copy(from);
  };
  /** Bends a two-bone limb from S to T, its joint (left in E) out towards `pole`. Returns how bent it is, 0 to 1. */
  const reach = (a: THREE.Object3D, b: THREE.Object3D, la: number, lb: number, pole: THREE.Vector3) => {
    dir.copy(T).sub(S);
    const d = Math.min(dir.length(), (la + lb) * 0.998);
    dir.normalize();
    T.copy(S).addScaledVector(dir, d);
    const cos = clamp01((la * la + d * d - lb * lb) / (2 * la * d));
    const out = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
    E.copy(S).addScaledVector(dir, la * cos).addScaledVector(out, la * Math.sqrt(1 - cos * cos));
    out.negate();
    lay(a, S, E, out);
    lay(b, E, T, out);
    return 1 - d / (la + lb);
  };

  // How he's held while he's sculpted
  torso.position.set(0, HIP, 0);
  for (const { side, upper, delt, fore, set } of arms) {
    S.set(side * 0.46, HIP + 0.76, -0.03);
    T.set(S.x + side * 0.46, S.y - 0.42, S.z + 0.44);
    reach(upper, fore, UPPER, FORE, V([side * 0.3, -0.5, -0.6]));
    delt.position.copy(S);
    delt.quaternion.copy(upper.quaternion);
    set.copy(upper.quaternion);
  }
  for (const { side, thigh, shin } of legs) {
    S.set(side * 0.12, HIP - 0.1, 0);
    T.set(side * 0.27, ANKLE, 0);
    reach(thigh, shin, SHIN, SHIN, V([0.5, 0, 0.87]));
  }
  group.updateMatrixWorld(true);
  const shaping = shaped(bones.map((b) => [...b.matrixWorld.elements]));
  const skeleton = new THREE.Skeleton(bones);
  const wear = (geometry: THREE.BufferGeometry, material: THREE.Material) => {
    const m = new THREE.SkinnedMesh(geometry, material);
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    group.add(m);
    m.updateMatrixWorld(true);
    m.bind(skeleton, m.matrixWorld);
  };

  // ─── His skin and clothes, moulded round them ───
  const clay = await shaping;
  wear(geometryOf(clay.body), skin);
  wear(geometryOf(clay.vest), cotton);
  wear(geometryOf(clay.braces), leather);
  wear(geometryOf(clay.jeans), denim);

  const belt = new THREE.Group();
  torso.add(belt);
  add(belt, sweep([[0, -0.04, 0], [0, 0.05, 0]], [0.252, 0.254], { along: 10, around: 64, squash: 0.77, cap: 0.14 }), leather);
  for (const side of SIDES) for (const z of [1, -1]) ellipsoid(belt, gold, [side * 0.165, 0.058, z * 0.165], [0.03, 0.03, 0.022], [0, side * z * 0.45, 0]);
  // A big gold buckle, with a diamond in it, naturally
  add(belt, sweep([[0, 0.005, 0.185], [0, 0.005, 0.225]], [0.092, 0.086], { along: 10, around: 40, face: [0, 1, 0], squash: 0.78, cap: 0.3 }), gold);
  const stone = add(belt, gem.clone().scale(0.085, 0.085, 0.085), ice);
  stone.position.set(0, 0.005, 0.222);
  stone.rotation.x = Math.PI / 2;

  // ─── Boots and gloves ───
  const bootShape = geometryOf(clay.boot);
  legs.forEach(({ side, foot, shin }) => {
    const m = add(group, bootShape, boots);
    m.position.copy(foot);
    m.rotation.y = side > 0 ? 1.15 : 0.7;
    // The top of the boot goes with his shin, and his jeans are tucked into it.
    add(shin, lathe([[0.095, SHIN - 0.19], [0.12, SHIN - 0.21], [0.133, SHIN - 0.198], [0.13, SHIN - 0.178], [0.118, SHIN - 0.165], [0.107, SHIN - 0.08], [0.103, SHIN + 0.02], [0.07, SHIN + 0.075], [0, SHIN + 0.09]], 40).rotateX(Math.PI / 2), top);
  });

  const gloveShape = geometryOf(clay.glove);
  for (const { fist, cuff } of arms) {
    group.add(fist, cuff);
    add(fist, gloveShape, glove);
    add(cuff, lathe([[0.07, FORE - 0.12], [0.09, FORE - 0.205], [0.106, FORE - 0.215], [0.108, FORE - 0.2], [0.1, FORE - 0.19], [0.076, FORE - 0.09], [0.066, FORE - 0.06]], 36).rotateX(Math.PI / 2), leather);
    add(cuff, new THREE.TorusGeometry(0.1035, 0.008, 8, 40).translate(0, 0, FORE - 0.187), gold);
    fuse(cuff);
  }

  // ─── His head ───
  const head = new THREE.Group();
  head.rotation.order = 'YXZ';
  group.add(head);
  add(head, geometryOf(clay.head), skin);

  const eyes = SIDES.map((side) => {
    const socket = new THREE.Group();
    socket.position.set(side * 0.095, 0.032, 0.196);
    head.add(socket);
    const ball = add(socket, new THREE.SphereGeometry(0.062, 36, 28), eyeball);
    ball.castShadow = false;
    const half = new THREE.SphereGeometry(0.0675, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2);
    const [upper, under] = [add(socket, half, lidSkin), add(socket, half, lidSkin)];
    add(upper, new THREE.TorusGeometry(0.0675, 0.0062, 8, 36).rotateX(Math.PI / 2), lash).castShadow = false;
    under.rotation.x = Math.PI + 0.42;
    return { side, ball, upper };
  });
  const brows = SIDES.map((side) => {
    const g = new THREE.Group();
    head.add(g);
    for (let i = 0; i < 3; i++) add(g, sweep([[side * -0.082, -0.02 + i * 0.013, 0.012], [side * -0.02, 0.01 + i * 0.013, 0.024], [side * 0.05, 0.014 + i * 0.013, 0.004], [side * (0.105 + i * 0.01), -0.012 + i * 0.02, -0.05]], [0.014, 0.029, 0.024, 0.003], { along: 24, around: 20, grooveAt: groove(5, 0.2, 2) }), hair);
    fuse(g);
    return { side, g };
  });
  // A grin, under a moustache with ambitions
  const grin = new THREE.Group();
  grin.position.set(0, -0.158, 0.222);
  head.add(grin);
  ellipsoid(grin, dark, [0, 0, 0], [0.088, 0.036, 0.03]);
  ellipsoid(grin, white, [0, 0.011, 0.008], [0.076, 0.021, 0.028]);
  const lip = add(head, sweep([[-0.075, -0.168, 0.222], [0, -0.195, 0.25], [0.075, -0.168, 0.222]], [0.007, 0.018, 0.007], { along: 20, around: 14 }), new THREE.MeshPhysicalMaterial({ color: '#c9604a', roughness: 0.4, clearcoat: 0.3 }));
  for (const side of SIDES) {
    for (const [dy, dz, long, r] of [[0, 0.014, 1, 0.047], [-0.02, 0.002, 0.88, 0.036], [0.02, -0.004, 0.84, 0.032]] as const) {
      add(head, sweep([[side * 0.006, -0.108 + dy, 0.292 + dz], [side * 0.09 * long, -0.122 + dy, 0.29 + dz], [side * 0.18 * long, -0.168 + dy, 0.225 + dz], [side * 0.258 * long, -0.158 + dy, 0.165 + dz], [side * 0.29 * long, -0.09 + dy, 0.155 + dz], [side * 0.255 * long, -0.058 + dy, 0.175 + dz]], [r * 0.75, r, r * 0.92, r * 0.58, r * 0.3, 0.003], { along: 40, around: 26, grooveAt: groove(6, 0.16, 3) }), hair);
    }
    // Sideburns, and what shows below his hat
    for (let i = 0; i < 4; i++) {
      const z = 0.075 - i * 0.075;
      add(head, sweep([[side * (0.225 - i * 0.004), 0.12, z], [side * (0.25 + (i > 1 ? 0.006 : 0)), 0.03, z], [side * (0.236 - i * 0.012), -0.07 - (i % 2) * 0.03, z + 0.012], [side * (0.215 - i * 0.02), -0.14 - (i % 2) * 0.04, z + 0.026]], [0.03, 0.036, 0.028, 0.003], { along: 24, around: 20, grooveAt: groove(5, 0.18, 3) }), hair);
    }
  }
  for (let i = 0; i < 7; i++) {
    const a = Math.PI + (i / 6 - 0.5) * 1.9;
    const [x, z] = [Math.sin(a), Math.cos(a)];
    add(head, sweep([[x * 0.225, 0.1, z * 0.255 - 0.02], [x * 0.25, -0.04, z * 0.265 - 0.02], [x * 0.21, -0.19 - (i % 2) * 0.03, z * 0.22 - 0.02]], [0.045, 0.052, 0.004], { along: 20, around: 20, grooveAt: groove(5, 0.18, 3) }), hair);
  }
  fuse(head);

  // The hard hat: ribs, a turned-up brim, and a lamp on a strap
  const hat = new THREE.Group();
  hat.position.set(0, 0.125, -0.02);
  hat.rotation.x = -0.12;
  hat.scale.set(1, 1, 1.09);
  head.add(hat);
  /** How high the crown is, this far from the middle. */
  const crown = (r: number) => 0.275 * (1 - Math.min(1, r / 0.284) ** 2.5) ** 0.55;
  add(hat, lathe([...Array.from({ length: 22 }, (_, i): [number, number] => { const r = 0.284 * Math.sin(((1 - i / 21) * Math.PI) / 2); return [r, crown(r)]; })], 64), shell);
  const brim = lathe([[0.25, 0.012], [0.3, -0.004], [0.345, -0.014], [0.358, -0.006], [0.352, 0.01], [0.3, 0.022], [0.27, 0.05]], 72);
  {
    const p = brim.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      const front = Math.max(0, z / 0.355) ** 2;
      p.setXYZ(i, x * (1 - front * 0.05), y - front * 0.03 + (x / 0.355) ** 2 * 0.022, z * (1 + front * 0.16));
    }
    brim.computeVertexNormals();
  }
  add(hat, brim, shell);
  for (const x of [-0.09, 0, 0.09]) {
    const run = [-0.262, -0.235, -0.17, -0.09, 0, 0.09, 0.17, 0.235, 0.262].map((z): P3 => [x, crown(Math.hypot(x, x ? z * 0.95 : z)) - 0.004, x ? z * 0.95 : z]);
    add(hat, sweep(run, x ? [0.004, 0.014, 0.018, 0.018, 0.018, 0.014, 0.004] : [0.012, 0.026, 0.031, 0.031, 0.031, 0.026, 0.012], { along: 44, around: 16, face: [1, 0, 0] }), shell);
  }
  add(hat, lathe([[0.284, 0.03], [0.29, 0.036], [0.287, 0.072], [0.279, 0.078]], 64), leather);
  add(hat, new THREE.CylinderGeometry(0.066, 0.078, 0.06, 32).rotateX(Math.PI / 2).translate(0, 0.112, 0.282), steel);
  add(hat, new THREE.TorusGeometry(0.066, 0.013, 12, 40).translate(0, 0.112, 0.314), gold);
  ellipsoid(hat, beam, [0, 0.112, 0.31], [0.057, 0.057, 0.02]);
  fuse(hat);

  // ─── The pickaxe: its handle along +x, the point that lands on −y ───
  const LENGTH = 1.12;
  const axe = new THREE.Group();
  group.add(axe);
  add(axe, sweep([[-0.13, 0, 0], [-0.05, 0, 0], [0.4, 0.008, 0], [LENGTH + 0.09, 0, 0]], [0.046, 0.034, 0.03, 0.04], { along: 50, around: 24, face: [0, 1, 0], grooveAt: groove(7, 0.05, 1.5) }), wood);
  add(axe, sweep([[LENGTH - 0.2, -0.54, 0], [LENGTH - 0.05, -0.28, 0], [LENGTH + 0.01, 0, 0], [LENGTH - 0.05, 0.28, 0], [LENGTH - 0.2, 0.54, 0]], [0.007, 0.046, 0.072, 0.046, 0.007], { along: 60, around: 20, squash: 0.72, grooveAt: (_t, a) => 0.09 * Math.cos(a * 4) }), steel);
  add(axe, sweep([[LENGTH + 0.01, -0.095, 0], [LENGTH + 0.012, 0.095, 0]], [0.088, 0.088], { along: 12, around: 28, squash: 0.86, cap: 0.2 }), gold);
  for (const y of [-0.085, 0.085]) add(axe, new THREE.TorusGeometry(0.083, 0.011, 8, 32).rotateX(Math.PI / 2).scale(1, 1, 0.86).translate(LENGTH + 0.01, y, 0), gold);
  fuse(axe);
  fuse(belt);
  group.scale.setScalar(SIZE);

  // ─── Moving him ───
  let blinkAt = 2;
  let gazeAt = 0;
  const gaze = new THREE.Vector2();
  const gazeTo = new THREE.Vector2(0.25, -0.1);
  const [turned, along, across] = [new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3()];

  return {
    group,
    /** Settles whatever he does by chance, for a still. */
    calm() { blinkAt = gazeAt = 1e9; gaze.copy(gazeTo.set(0.25, -0.1)); },
    move({ time, since, flex, progress, open, shake }: Moment) {
      const p = between(since < SWING ? swinging(since) : REST, FLEX, flex);
      const breath = Math.sin(time * 2.1);
      const pumping = flex * Math.sin(time * 9);
      const pump = 0.94 + progress * 0.12 + (open ? 0.08 : 0) + flex * 0.08;
      torso.position.set(-0.02 + p.lean * 0.12, HIP - p.dip + breath * 0.006 + flex * Math.abs(Math.sin(time * 4.5)) * 0.03, 0);
      torso.rotation.set(p.lean, p.yaw + pumping * 0.05, 0);
      torso.scale.set(1 + (pump - 1) * 0.3, 1, 1 + (pump - 1) * 0.3 + breath * 0.01);
      torso.updateMatrix();

      axe.position.set(p.x, p.y, p.z);
      axe.rotation.set(0, 0.1 * (1 - flex), p.a + shake * Math.sin(time * 70) * 0.03);
      along.set(1, 0, 0).applyQuaternion(axe.quaternion);
      for (const { side, from } of arms) from.set(side * 0.46 * (1 + (pump - 1) * 0.4), 0.76 + (side > 0 ? p.free * 0.05 : 0), -0.03).applyMatrix4(torso.matrix);
      // The pickaxe comes to his hands: wherever a pose puts it, it's brought to where both can hold it.
      for (let i = 0; i < 12; i++) {
        for (const { side, from } of arms) {
          spot.copy(from).sub(axe.position).addScaledVector(along, side < 0 ? -p.grip : 0);
          const over = spot.length() - (UPPER + FORE) * 0.985;
          if (over > 0) axe.position.addScaledVector(spot.normalize(), over * (side < 0 ? 1 : 1 - p.free));
        }
      }
      for (const { side, upper, delt, bicep, fore, fist, cuff, set, from } of arms) {
        const free = side > 0 ? p.free : 0;
        S.copy(from);
        // His near hand is higher up the handle. The far one lets go to flex.
        T.copy(axe.position).addScaledVector(along, side < 0 ? p.grip : 0);
        T.lerp(spot.set(S.x + 0.3, S.y + 0.42 + pumping * 0.03, S.z + 0.14), free);
        const pole = side < 0 ? V([-0.75, -0.55 - 0.1 * flex, 0.4]) : V([0.35 + flex, -0.7 + flex * 0.2, -0.5 + flex * 0.2]);
        const bent = reach(upper, fore, UPPER, FORE, pole);
        const bulge = pump * (0.84 + bent * 0.62);
        bicep.scale.set(bulge, bulge * (1 + free * 0.12 + Math.max(0, pumping) * 0.08), 1 + bent * 0.1);
        // The shoulder goes most of the way round with the arm, and the back the rest.
        delt.position.copy(S);
        delt.quaternion.copy(torso.quaternion).multiply(set).slerp(upper.quaternion, 0.62);
        delt.scale.setScalar(pump);
        cuff.position.copy(fore.position);
        cuff.quaternion.copy(fore.quaternion);
        // Shut round the handle, with his wrist behind it
        const z = across.copy(T).sub(E).addScaledVector(along, -across.dot(along)).normalize();
        fist.quaternion.setFromRotationMatrix(basis.makeBasis(along, side3.crossVectors(z, along), z)).slerp(turned.copy(fore.quaternion), free);
        fist.position.copy(T);
      }
      for (const { side, foot, thigh, shin } of legs) {
        S.set(side * 0.12, -0.1, 0).applyMatrix4(torso.matrix);
        T.set(foot.x, 0.14, foot.z);
        reach(thigh, shin, SHIN, SHIN, V([0.9, 0.1, 0.4]));
      }

      head.position.copy(NECK).applyMatrix4(torso.matrix);
      head.position.y += 0.26;
      head.rotation.set(0.03 + p.lean * 0.35 - flex * 0.1, mix(0.56, 0.05, flex) + Math.sin(time * 0.7) * 0.05 + gaze.x * 0.08, pumping * 0.04);
      if (time > gazeAt) {
        gazeAt = time + 1.4 + Math.random() * 2.6;
        gazeTo.set(Math.random() * 1.3 - 0.35, Math.random() * 0.6 - 0.35);
      }
      const strain = since < HIT + 0.1 ? 1 : 0;
      gaze.lerp(strain ? spot.set(0.7, -0.1, 0) as unknown as THREE.Vector2 : gazeTo, 0.16);
      if (time > blinkAt + 0.15) blinkAt = time + 1.6 + Math.random() * 3;
      const blink = time > blinkAt ? Math.sin((Math.PI * (time - blinkAt)) / 0.15) : 0;
      for (const { side, ball, upper } of eyes) {
        ball.rotation.set(-gaze.y * 0.3, gaze.x * 0.4 * (1 - flex) - side * 0.06, 0);
        upper.rotation.set(-0.62 + clamp01(0.17 + strain * 0.18 - flex * 0.08 + Math.max(0, blink)) * 1.35, 0, side * 0.1);
      }
      for (const { side, g } of brows) {
        g.position.set(side * 0.1, 0.108 + flex * (side > 0 ? 0.035 + pumping * 0.012 : 0.006) - strain * 0.014, 0.232);
        g.rotation.z = side * (0.24 + strain * 0.16 - flex * 0.2);
      }
      const wide = flex * 0.5 + strain * 0.4 + (open ? 0.25 : 0);
      grin.scale.set(1.05 + flex * 0.1, 0.95 + wide, 1);
      lip.position.y = -wide * 0.028;
    },
    dispose() { for (const map of [weaveMap, eyeMap]) map.dispose(); skeleton.dispose(); },
  };
}
