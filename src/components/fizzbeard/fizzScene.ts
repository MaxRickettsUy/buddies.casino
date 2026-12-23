import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { FLAVOURS } from '../../../shared/fizzbeard.ts';
import type { Mood } from './Fizzbeard.tsx';
import { type P3, groove, lathe, on, star, sweep, weave } from './sculpt.ts';
import { GLASS_ALPHA, LIQUID_FRAGMENT, LIQUID_VERTEX } from './brew.ts';

/**
 * Fizzbeard and the Brewball in three.js, sculpted here from swept and turned shapes. Loaded on
 * its own, the first time a machine is shown (Cast.tsx).
 *
 * The ball is a unit sphere at the origin, sitting on the bar; he stands behind it with one arm
 * round it, his wand in the other hand and his beard over its shoulder. What the machine asks for
 * (how full, which mood, how tipsy) is only ever aimed at: every frame moves a little closer.
 */

export interface CastState {
  /** How full the ball looks, 0 to 1. */
  fill: number;
  flavour: number;
  mood: Mood;
  /** 0 sober to 1 as far gone as he gets. */
  tipsy: number;
  spilling: boolean;
  /** Counts up with each drop caught. */
  splash: number;
}

export interface CastScene {
  setState(s: CastState): void;
  /** Where the bottle's mouth or the wand's star is, as fractions of the canvas from its top left. */
  locate(what: 'neck' | 'wand'): { x: number; y: number };
  resize(width: number, height: number): void;
  dispose(): void;
}

export interface CastOptions {
  /** Hold still: draw only when something changes (for people who ask for less motion). */
  still?: boolean;
  /** Another camera, for the lobby's picture. */
  camera?: { at: P3; look: P3; fov: number };
}

const HAT = 0.27; // where it sits on his head
const BROW = 0.195;

const V = (p: P3) => new THREE.Vector3(...p);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
/** Out and back over `ms`, with a quick start. */
const kick = (since: number, seconds: number) => (since < 0 || since > seconds ? 0 : Math.sin(Math.PI * (since / seconds) ** 0.6));

export function createCastScene(canvas: HTMLCanvasElement, options: CastOptions = {}): CastScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  // Neutral keeps the brew and the hat as saturated as they're picked.
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.03);
  room.dispose();
  pmrem.dispose();
  scene.environment = env.texture;
  scene.environmentIntensity = 0.42;

  const view = options.camera ?? { at: [0.1, 1.5, 10] as P3, look: [0.1, 0.76, 0] as P3, fov: 24 };
  const camera = new THREE.PerspectiveCamera(view.fov, 1, 1, 40);
  camera.position.set(...view.at);
  camera.lookAt(V(view.look));

  // A lamp over the bar, the moon behind him, and the brew's own light.
  const key = new THREE.DirectionalLight('#ffe2b8', 2.7);
  key.position.set(-3.4, 5.2, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -2.2, right: 2.6, top: 3, bottom: -2.2, near: 2, far: 16 });
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.025;
  key.shadow.radius = 5;
  const moon = new THREE.DirectionalLight('#86a8ff', 3.2);
  moon.position.set(4.5, 3.5, -4.5);
  const fillLight = new THREE.DirectionalLight('#ffb27a', 0.5);
  fillLight.position.set(5, 0.5, 5);
  const glow = new THREE.PointLight('#ffffff', 0, 5, 1.7);
  glow.position.set(0.25, 0.75, 0.75);
  scene.add(key, moon, fillLight, glow);

  // ─── What he's made of ───
  const weaveMap = weave();
  const cloth = (color: string, sheen: string) =>
    new THREE.MeshPhysicalMaterial({ color, roughness: 0.78, sheen: 0.5, sheenRoughness: 0.45, sheenColor: new THREE.Color(sheen), bumpMap: weaveMap, bumpScale: 0.6 });
  const robeCloth = cloth('#303ab8', '#8fa2ff');
  const hatCloth = cloth('#2c36b0', '#93a5ff');
  const lining = cloth('#7a1f4f', '#ff8fb8');
  const band = lining.clone();
  band.side = THREE.DoubleSide;
  const inside = new THREE.MeshStandardMaterial({ color: '#2b0d2c', roughness: 0.95 });
  const gold = new THREE.MeshPhysicalMaterial({ color: '#f3b33a', metalness: 0.88, roughness: 0.28, clearcoat: 0.4 });
  const skin = new THREE.MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.48, sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ff7a55'), emissive: '#5a1c0c', emissiveIntensity: 0.16 });
  const hands = new THREE.MeshPhysicalMaterial({ color: '#f4b186', roughness: 0.5, sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ff7a55'), emissive: '#5a1c0c', emissiveIntensity: 0.16 });
  const nail = new THREE.MeshPhysicalMaterial({ color: '#ffd0b5', roughness: 0.3, clearcoat: 0.6 });
  const hair = new THREE.MeshPhysicalMaterial({ color: '#f6ecda', roughness: 0.62, sheen: 0.7, sheenRoughness: 0.35, sheenColor: new THREE.Color('#fff3dc') });
  const wood = new THREE.MeshPhysicalMaterial({ color: '#7b4522', roughness: 0.55, clearcoat: 0.3, clearcoatRoughness: 0.4 });
  const dark = new THREE.MeshStandardMaterial({ color: '#3b0b18', roughness: 0.7 });
  const lit = new THREE.MeshStandardMaterial({ color: '#ffb810', emissive: '#ff9d00', emissiveIntensity: 0.3, roughness: 0.35 });

  const add = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, shadow = true) => {
    const m = new THREE.Mesh(geometry, material);
    m.castShadow = m.receiveShadow = shadow;
    parent.add(m);
    return m;
  };
  const ellipsoid = (parent: THREE.Object3D, material: THREE.Material, at: P3, size: P3, detail = 32) => {
    const m = add(parent, new THREE.SphereGeometry(1, detail, Math.round(detail * 0.75)), material);
    m.position.set(...at);
    m.scale.set(...size);
    return m;
  };

  // ─── His body: he rocks about his feet, off the bottom of the picture ───
  const wizard = new THREE.Group();
  wizard.position.set(0.95, -1.5, -0.7);
  scene.add(wizard);
  const body = new THREE.Group();
  body.position.set(-0.95, 1.5, 0.7);
  wizard.add(body);

  const robeShape = { path: [[1.02, -1.7, -0.75], [1.0, -0.9, -0.75], [0.95, -0.1, -0.72], [0.86, 0.55, -0.66], [0.78, 0.98, -0.55], [0.76, 1.22, -0.45]] as P3[], radii: [0.92, 0.82, 0.7, 0.62, 0.45, 0.24] };
  /** Presses cloth back to the far side of the glass, where it would have gone through it. */
  const hug = (g: THREE.BufferGeometry) => {
    bend(g, (p) => {
      const room = 1.07 ** 2 - p.x ** 2 - p.y ** 2;
      if (room > 0 && Math.abs(p.z) < Math.sqrt(room)) p.z = -Math.sqrt(room);
    });
    return g;
  };
  add(body, hug(sweep(robeShape.path, robeShape.radii, { along: 90, around: 128, squash: 0.8, cap: 0.05, grooveAt: (t, a) => 0.075 * (1 - t) ** 1.3 * Math.cos(9 * a + Math.sin(a * 2) + t * 2.5) })), robeCloth);
  for (const [t, a, r, turn] of [[0.27, 0.72, 0.1, 0.2], [0.13, 0.42, 0.075, -0.3]] as const) {
    const s = add(body, star(r, 0.02), gold);
    on(s, robeShape.path, robeShape.radii, t, a, 0.8, turn, 0.012);
  }
  // A gold-edged collar
  add(body, sweep([[0.38, 1.0, -0.35], [0.55, 0.92, 0.0], [0.85, 0.9, 0.08], [1.14, 0.98, -0.1], [1.25, 1.1, -0.42]], [0.05, 0.09, 0.1, 0.09, 0.05], { along: 40, face: [0, 1, 0] }), gold);

  // ─── His head ───
  const head = new THREE.Group();
  head.position.set(0.74, 1.5, -0.12);
  head.rotation.set(0.06, -0.2, 0.05);
  body.add(head);
  const face = new THREE.SphereGeometry(0.45, 72, 56);
  {
    const at = face.getAttribute('position') as THREE.BufferAttribute;
    const colours = new Float32Array(at.count * 3);
    const p = new THREE.Vector3();
    const base = new THREE.Color('#f6b78c');
    const flush = new THREE.Color('#e4574a');
    const shade = new THREE.Color('#c97a55');
    const c = new THREE.Color();
    const near = (x: number, y: number, z: number, r: number) => Math.exp(-((p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2) / (r * r));
    for (let i = 0; i < at.count; i++) {
      p.fromBufferAttribute(at, i);
      const cheeks = near(0.26, -0.1, 0.35, 0.15) + near(-0.26, -0.1, 0.35, 0.15);
      const sockets = near(0.16, 0.07, 0.4, 0.105) + near(-0.16, 0.07, 0.4, 0.105);
      const brow = near(0.17, 0.2, 0.38, 0.12) + near(-0.17, 0.2, 0.38, 0.12);
      const bags = near(0.17, -0.045, 0.42, 0.06) + near(-0.17, -0.045, 0.42, 0.06);
      const bridge = near(0, 0.06, 0.45, 0.075);
      c.copy(base).lerp(flush, clamp01(cheeks * 0.72 + bridge * 0.45)).lerp(shade, clamp01(sockets * 0.5));
      c.toArray(colours, i * 3);
      p.multiplyScalar(1 + 0.17 * cheeks - 0.15 * sockets + 0.1 * brow + 0.045 * bags + 0.1 * bridge);
      at.setXYZ(i, p.x, p.y, p.z);
    }
    face.setAttribute('color', new THREE.BufferAttribute(colours, 3));
    face.computeVertexNormals();
  }
  add(head, face, skin);
  for (const side of [-1, 1]) {
    const ear = ellipsoid(head, hands, [side * 0.46, 0.0, 0.0], [0.07, 0.13, 0.1]);
    ear.rotation.set(0, side * 0.5, side * -0.2);
    ellipsoid(head, new THREE.MeshStandardMaterial({ color: '#c96a50', roughness: 0.7 }), [side * 0.492, 0.0, 0.055], [0.035, 0.08, 0.05]);
  }

  // A drinker's nose
  const noseSkin = new THREE.MeshPhysicalMaterial({ color: '#e5484a', roughness: 0.34, clearcoat: 0.45, clearcoatRoughness: 0.35, sheen: 0.5, sheenColor: new THREE.Color('#ffb0a0'), emissive: '#a01010', emissiveIntensity: 0.14 });
  const nose = new THREE.Group();
  nose.position.set(0, -0.05, 0.5);
  head.add(nose);
  ellipsoid(nose, noseSkin, [0, 0, 0.03], [0.128, 0.118, 0.12], 40);
  for (const side of [-1, 1]) ellipsoid(nose, noseSkin, [side * 0.088, -0.035, -0.01], [0.06, 0.052, 0.062]);

  // Eyes, with lids that close over them
  const white = new THREE.MeshPhysicalMaterial({ color: '#ffffff', map: iris(), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03 });
  const lidSkin = new THREE.MeshPhysicalMaterial({ color: '#d98a63', roughness: 0.5, side: THREE.DoubleSide, sheen: 0.4, sheenColor: new THREE.Color('#ff7a55') });
  const eyes = [-1, 1].map((side) => {
    const socket = new THREE.Group();
    socket.position.set(side * 0.158, 0.062, 0.355);
    head.add(socket);
    const ball = add(socket, new THREE.SphereGeometry(0.112, 40, 30), white);
    ball.castShadow = false;
    const half = new THREE.SphereGeometry(0.12, 36, 16, 0, Math.PI * 2, 0, Math.PI / 2);
    const upper = add(socket, half, lidSkin);
    const lower = add(socket, half, lidSkin);
    const lash = add(upper, new THREE.TorusGeometry(0.12, 0.0085, 8, 40).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#8a4636', roughness: 0.6 }));
    lash.castShadow = false;
    lower.rotation.x = Math.PI + 0.5;
    return { side, ball, upper };
  });
  const brows = [-1, 1].map((side) => {
    const g = new THREE.Group();
    g.position.set(side * 0.17, BROW, 0.45);
    head.add(g);
    for (let i = 0; i < 4; i++) {
      const y = i * 0.016;
      add(g, sweep([[side * -0.12, -0.03 + y, 0.02], [side * -0.02, 0.025 + y, 0.045], [side * 0.1, 0.02 + y, 0.01], [side * (0.19 + i * 0.012), -0.035 + y * 1.6, -0.07]], [0.02, 0.042, 0.036, 0.004], { along: 24, around: 24, grooveAt: groove(5, 0.16, 2) }), hair);
    }
    return { side, g };
  });

  // Mouth, under the moustache
  const mouth = ellipsoid(head, dark, [0.0, -0.29, 0.5], [0.085, 0.03, 0.06]);
  const lip = add(head, sweep([[-0.1, -0.3, 0.51], [0.0, -0.335, 0.55], [0.1, -0.3, 0.51]], [0.012, 0.03, 0.012], { along: 20 }), new THREE.MeshPhysicalMaterial({ color: '#cc5a50', roughness: 0.4, clearcoat: 0.3 }));

  for (const side of [-1, 1]) {
    // Moustache: three locks a side, waxed up at the ends
    for (const [dy, dz, len, r] of [[0, 0.02, 1, 0.082], [-0.04, 0.0, 0.86, 0.066], [0.032, -0.012, 0.8, 0.055]] as const) {
      add(head, sweep([[side * 0.015, -0.15 + dy, 0.5 + dz], [side * 0.17 * len, -0.18 + dy, 0.52 + dz], [side * 0.36 * len, -0.235 + dy, 0.42 + dz], [side * 0.54 * len, -0.18 + dy, 0.3 + dz], [side * 0.6 * len, -0.06 + dy, 0.27 + dz], [side * 0.53 * len, -0.015 + dy, 0.29 + dz]], [r * 0.7, r, r * 0.95, r * 0.6, r * 0.32, 0.006], { along: 40, around: 28, grooveAt: groove(6, 0.13, 3) }), hair);
    }
    // Hair, down from under the hat
    for (let i = 0; i < 4; i++) {
      const z = 0.12 - i * 0.13;
      add(head, sweep([[side * 0.4, 0.17, z], [side * 0.5, 0.0, z], [side * (0.53 + i * 0.01), -0.22, z + 0.02], [side * (0.44 + (i % 2) * 0.1), -0.46 - i * 0.04, z + 0.04]], [0.07, 0.1, 0.085, 0.006], { along: 30, around: 26, grooveAt: groove(5, 0.14, 4) }), hair);
    }
  }

  // The beard: three layers of locks from his jaw, which part round the ball and hang over it.
  const beard = new THREE.Group();
  body.add(beard);
  /** Keeps a lock on the outside of the glass. */
  const drape = (p: THREE.Vector3, clear: number) => (p.length() < 1 + clear ? p.setLength(1 + clear) : p);
  for (const [count, spread, length, r, depth] of [[9, 1.35, 1.32, 0.13, -0.1], [8, 1.15, 1.08, 0.125, 0.0], [6, 0.85, 0.74, 0.108, 0.07]] as const) {
    for (let i = 0; i < count; i++) {
      const u = (i / (count - 1)) * 2 - 1;
      const a = u * spread;
      const root = V([0.74 + 0.36 * Math.sin(a - 0.1), 1.24 + 0.07 * Math.abs(u) ** 2, -0.14 + 0.38 * Math.cos(a) + depth * 0.5]);
      const reach = length * (1 - 0.34 * u * u) * (1 + 0.07 * Math.sin(i * 5.3 + length * 9));
      const path = [0, 0.22, 0.45, 0.68, 0.88, 1].map((t, k): P3 => {
        const p = root.clone();
        p.x += (0.27 + 0.13 * u) * t * reach + Math.sin(t * 5.5 + i * 1.9) * 0.05 * t;
        p.y -= reach * t * 0.93;
        p.z += (0.2 - 0.06 * Math.abs(u)) * Math.sin(t * 2.6) + depth * 0.6;
        // The very end turns back up.
        if (k === 5) { p.x += 0.045 * (i % 2 ? 1 : -1); p.y += 0.02; }
        drape(p, 0.1 + depth * 0.7 + (k > 3 ? -0.02 : 0.02));
        return [p.x, p.y, p.z];
      });
      add(beard, sweep(path, [r * 0.75, r * 1.05, r * 1.1, r * 0.92, r * 0.62, 0.02], { along: 40, around: 32, grooveAt: groove(6, 0.13, 3.5 + (i % 3)) }), hair);
    }
  }

  // ─── The hat ───
  const hat = new THREE.Group();
  hat.position.set(0.01, HAT, -0.05);
  hat.rotation.set(-0.27, 0, -0.1);
  head.add(hat);
  const cone = { path: [[0, 0.0, 0], [-0.03, 0.22, 0], [-0.03, 0.46, -0.02], [0.05, 0.68, -0.03], [0.24, 0.84, -0.01], [0.48, 0.86, 0.04], [0.65, 0.72, 0.09], [0.7, 0.55, 0.12]] as P3[], radii: [0.49, 0.43, 0.34, 0.265, 0.2, 0.145, 0.095, 0.045] };
  // Slumped: folds bunch where it bends.
  add(hat, sweep(cone.path, cone.radii, { along: 110, around: 72, grooveAt: (t, a) => 0.05 * Math.sin(t * 46 + Math.cos(a) * 2.2) * Math.exp(-(((t - 0.5) / 0.2) ** 2)) + 0.03 * Math.sin(a * 3 + t * 7) }), hatCloth);
  const brim = lathe([[0.36, 0.05], [0.5, 0.03], [0.68, 0.0], [0.8, 0.015], [0.825, 0.035], [0.8, 0.055], [0.68, 0.045], [0.5, 0.08], [0.36, 0.1]], 96);
  bend(brim, (p) => {
    const a = Math.atan2(p.z, p.x);
    const r = Math.hypot(p.x, p.z);
    p.y += ((r - 0.4) / 0.42) * (0.075 * Math.sin(a * 2 + 0.7) + 0.035 * Math.sin(a * 3 - 1)) - (r > 0.5 ? (r - 0.5) * 0.12 : 0);
    p.z *= 0.92;
  });
  add(hat, brim, hatCloth);
  const edge = new THREE.TorusGeometry(0.822, 0.016, 10, 120).rotateX(Math.PI / 2).translate(0, 0.035, 0);
  bend(edge, (p) => {
    const a = Math.atan2(p.z, p.x);
    p.y += 0.075 * Math.sin(a * 2 + 0.7) + 0.035 * Math.sin(a * 3 - 1) - 0.04;
    p.z *= 0.92;
  });
  add(hat, edge, gold);
  add(hat, lathe([[0.485, 0.06], [0.505, 0.075], [0.485, 0.185], [0.46, 0.195]], 72), lining);
  for (const y of [0.066, 0.19]) add(hat, new THREE.TorusGeometry(y < 0.1 ? 0.498 : 0.468, 0.012, 8, 80).rotateX(Math.PI / 2).translate(0, y, 0), gold);
  const buckle = add(hat, new THREE.TorusGeometry(0.075, 0.018, 8, 4, Math.PI * 2).rotateZ(Math.PI / 4), gold);
  buckle.position.set(-0.03, 0.125, 0.5);
  for (const [t, a, r, turn] of [[0.27, 0.25, 0.085, 0.2], [0.36, -0.72, 0.05, -0.4], [0.46, -0.25, 0.05, 0.5], [0.63, 0.45, 0.045, 0.1], [0.22, 0.95, 0.05, 0], [0.8, 0.2, 0.034, 0.3]] as const) {
    const s = add(hat, star(r, 0.014), gold);
    on(s, cone.path, cone.radii, t, a, 1, turn, 0.008);
  }
  // A bell on the end
  const bell = new THREE.Group();
  bell.position.set(0.71, 0.5, 0.12);
  hat.add(bell);
  ellipsoid(bell, gold, [0, -0.06, 0], [0.072, 0.072, 0.072]);
  add(bell, new THREE.TorusGeometry(0.072, 0.01, 8, 32).rotateX(Math.PI / 2).translate(0, -0.06, 0), gold);
  ellipsoid(bell, dark, [0, -0.115, 0.03], [0.02, 0.022, 0.03], 12);

  /** A sleeve's end: a gold-edged band, and the lining you see into. */
  const cuffs: THREE.Group[] = [];
  const cuff = (parent: THREE.Object3D, at: P3, way: P3, r: number) => {
    const g = new THREE.Group();
    g.position.set(...at);
    g.lookAt(V(at).add(V(way)));
    parent.add(g);
    cuffs.push(g);
    add(g, new THREE.CylinderGeometry(r * 1.03, r * 1.0, 0.13, 56, 1, true).rotateX(Math.PI / 2), band);
    for (const z of [-0.065, 0.065]) add(g, new THREE.TorusGeometry(r * 1.02, 0.024, 12, 64).translate(0, 0, z), gold);
    add(g, new THREE.CircleGeometry(r * 1.0, 48).translate(0, 0, 0.0), inside);
  };

  // ─── The arm round the ball: its sleeve behind, its fingers round the far side ───
  const far = [[0.35, 0.72, -0.95], [-0.25, 0.42, -1.22], [-0.8, 0.0, -1.0], [-1.1, -0.18, -0.52]] as P3[];
  add(body, hug(sweep(far, [0.27, 0.26, 0.24, 0.23], { along: 70, around: 64, face: [0, 1, 0], ends: 'open', grooveAt: (t, a) => 0.05 * Math.sin(t * 26 + a) })), robeCloth);
  cuff(body, [-1.13, -0.19, -0.5], [-0.35, -0.1, 1], 0.23);
  const grip = new THREE.Group();
  scene.add(grip);
  ellipsoid(grip, hands, [-1.13, -0.24, -0.2], [0.085, 0.24, 0.2]);
  for (let i = 0; i < 4; i++) {
    const y = -0.03 - i * 0.135;
    const ring = Math.sqrt(1 - y * y) + 0.075;
    const reach = [0.52, 0.64, 0.62, 0.46][i];
    // Along the glass, round to the front.
    const path = [-0.24, 0.05, reach * 0.6, reach].map((a): P3 => [-ring * Math.cos(a), y + a * 0.03, ring * Math.sin(a)]);
    add(grip, sweep(path, [0.07, 0.073, 0.07, 0.058], { along: 30, around: 24, face: [0, 1, 0], grooveAt: (t) => 0.06 * Math.exp(-(((t - 0.52) / 0.07) ** 2)) }), hands);
    const tip = V(path[3]);
    const n = add(grip, new THREE.SphereGeometry(1, 20, 14), nail);
    n.position.copy(tip).addScaledVector(tip.clone().setY(0).normalize(), 0.045);
    n.scale.set(0.034, 0.034, 0.018);
    n.lookAt(n.position.clone().add(tip.clone().setY(0)));
  }

  // ─── The wand arm ───
  const arm = new THREE.Group();
  arm.position.set(1.36, 0.62, -0.42);
  body.add(arm);
  const local = (p: P3): P3 => [p[0] - 1.36, p[1] - 0.62, p[2] + 0.42];
  add(arm, sweep(([[1.16, 0.82, -0.5], [1.44, 0.52, -0.4], [1.55, 0.06, -0.12], [1.45, -0.22, 0.24], [1.3, -0.17, 0.5]] as P3[]).map(local), [0.26, 0.29, 0.28, 0.26, 0.235], { along: 64, around: 56, ends: 'open', grooveAt: (t, a) => 0.045 * Math.sin(t * 24 + Math.sin(a) * 2) * (1 - t * 0.6) }), robeCloth);
  cuff(arm, local([1.3, -0.17, 0.5]), [-0.42, 0.14, 1], 0.232);
  add(arm, sweep(([[1.34, -0.19, 0.42], [1.26, -0.13, 0.62]] as P3[]).map(local), [0.13, 0.1], { along: 10, around: 28 }), hands);
  const wrist = new THREE.Group();
  wrist.position.set(...local([1.23, -0.06, 0.68]));
  wrist.rotation.z = -0.34;
  arm.add(wrist);
  ellipsoid(wrist, hands, [0.0, 0.0, 0.0], [0.115, 0.135, 0.1]);
  for (let i = 0; i < 4; i++) {
    const y = 0.092 - i * 0.062;
    add(wrist, sweep([[0.085, y, 0.0], [0.1, y, 0.085], [0.02, y - 0.004, 0.138], [-0.065, y - 0.008, 0.1], [-0.05, y - 0.01, 0.05]], [0.034, 0.038, 0.037, 0.034, 0.028], { along: 26, around: 20, face: [0, 1, 0] }), hands);
  }
  add(wrist, sweep([[-0.08, -0.03, 0.03], [-0.1, 0.05, 0.08], [-0.05, 0.13, 0.12], [0.01, 0.15, 0.13]], [0.042, 0.042, 0.038, 0.03], { along: 24, around: 20 }), hands);
  add(wrist, sweep([[0.0, -0.27, 0.065], [0.01, 0.0, 0.065], [-0.012, 0.28, 0.06], [0.015, 0.55, 0.065], [0.0, 0.8, 0.065]], [0.036, 0.033, 0.029, 0.026, 0.02], { along: 70, around: 24, grooveAt: (t, a) => 0.12 * Math.sin(t * 34 + a * 2) + 0.06 * Math.sin(a * 5 + t * 12) }), wood);
  ellipsoid(wrist, gold, [0, -0.28, 0.065], [0.05, 0.05, 0.05], 20);
  const spark = add(wrist, star(0.165, 0.055), lit);
  spark.position.set(0, 0.9, 0.065);
  const sparkLight = new THREE.PointLight('#ffc846', 0.55, 2.2, 1.8);
  sparkLight.position.copy(spark.position).setZ(-0.25);
  wrist.add(sparkLight);

  // ─── The Brewball ───
  const ball = new THREE.Group();
  scene.add(ball);
  const brew = {
    uLevel: { value: -1 }, uTilt: { value: new THREE.Vector2() }, uRipple: { value: 0.012 }, uTime: { value: 0 },
    uHi: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uLo: { value: new THREE.Color() },
  };
  const liquid = new THREE.Mesh(new THREE.SphereGeometry(0.945, 96, 72), new THREE.ShaderMaterial({ uniforms: brew, vertexShader: LIQUID_VERTEX, fragmentShader: LIQUID_FRAGMENT, side: THREE.DoubleSide }));
  ball.add(liquid);

  const glassOf = (side: THREE.Side) => {
    const m = new THREE.MeshPhysicalMaterial({ color: '#000000', roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.1, transparent: true, depthWrite: false, side });
    m.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', GLASS_ALPHA); };
    return m;
  };
  // One turned profile, sphere to screw neck to rolled lip.
  const profile: [number, number][] = [];
  for (let a = -Math.PI / 2; a < 1.3; a += 0.045) profile.push([Math.max(0.0001, Math.cos(a)), Math.sin(a)]);
  profile.push([0.255, 0.985], [0.245, 1.02], [0.245, 1.05], [0.268, 1.068], [0.245, 1.086], [0.245, 1.12], [0.268, 1.138], [0.245, 1.156], [0.245, 1.2], [0.262, 1.215], [0.292, 1.232], [0.3, 1.255], [0.288, 1.278], [0.262, 1.286], [0.238, 1.275], [0.225, 1.24], [0.222, 1.0]);
  const bottle = lathe(profile, 120);
  const back = new THREE.Mesh(bottle, glassOf(THREE.BackSide));
  const front = new THREE.Mesh(bottle, glassOf(THREE.FrontSide));
  back.renderOrder = 1;
  front.renderOrder = 6;
  ball.add(back, front);
  // The window it's always lit by, painted on the glass
  const shine = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.78, depthWrite: false, toneMapped: false });
  const softShine = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.2, depthWrite: false, toneMapped: false });
  const onGlass = (points: [number, number][], radii: number[], m: THREE.Material) => {
    const path = points.map(([lon, lat]): P3 => [1.004 * Math.sin(lon) * Math.cos(lat), 1.004 * Math.sin(lat), 1.004 * Math.cos(lon) * Math.cos(lat)]);
    const s = new THREE.Mesh(sweep(path, radii, { along: 40, around: 16, squash: 0.03 }), m);
    s.renderOrder = 7;
    ball.add(s);
  };
  onGlass([[-1.0, -0.12], [-1.0, 0.1], [-0.93, 0.32], [-0.8, 0.5]], [0.026, 0.056, 0.06, 0.022], shine);
  onGlass([[-0.97, -0.34], [-0.98, -0.27]], [0.03, 0.03], shine);
  onGlass([[0.42, -0.86], [0.78, -0.7], [1.04, -0.42], [1.14, -0.12]], [0.012, 0.04, 0.04, 0.01], softShine);

  // Bubbles, just inside the glass where they catch the light
  const BUBBLES = 46;
  const bubbleGlass = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.08, transparent: true, opacity: 0.5, envMapIntensity: 2.4, clearcoat: 1, depthWrite: false });
  const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), bubbleGlass, BUBBLES);
  bubbles.renderOrder = 4;
  bubbles.frustumCulled = false;
  ball.add(bubbles);
  const seeds = Array.from({ length: BUBBLES }, (_, i) => ({ lon: ((i * 0.618) % 1) * 2.6 - 1.3, size: 0.012 + ((i * 0.37) % 1) ** 2 * 0.034, speed: 0.1 + ((i * 0.73) % 1) * 0.16, phase: (i * 0.291) % 1 }));

  // The straw: clear, with a loop in it for no good reason, so you can see him drink
  const strawPath: P3[] = [[-0.14, -0.72, 0.0], [-0.08, 0.1, 0.02], [-0.02, 0.9, 0.03], [0.05, 1.32, 0.08], [0.05, 1.56, 0.14]];
  for (let i = 0; i <= 9; i++) {
    const a = -0.35 + (i / 9) * (Math.PI * 2 - 0.55);
    strawPath.push([-0.13 + 0.185 * Math.cos(a), 1.74 + 0.185 * Math.sin(a), 0.16 + i * 0.022]);
  }
  strawPath.push([0.24, 1.42, 0.42], [0.46, 1.27, 0.46], [0.66, 1.235, 0.3]);
  const plastic = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.08, transparent: true, opacity: 0.42, clearcoat: 1, envMapIntensity: 1.6, depthWrite: false });
  const straw = new THREE.Mesh(sweep(strawPath, [0.043, 0.043], { along: 220, around: 18, ends: 'open' }), plastic);
  straw.renderOrder = 5;
  scene.add(straw);
  const SIP = { along: 220, around: 12 };
  const sipBrew = new THREE.MeshStandardMaterial({ roughness: 0.25, emissiveIntensity: 0.45 });
  const sip = new THREE.Mesh(sweep(strawPath, [0.029, 0.029], { ...SIP, ends: 'open' }), sipBrew);
  sip.geometry.setDrawRange(0, 0);
  scene.add(sip);

  // The label, on a string round the neck
  const string = new THREE.MeshStandardMaterial({ color: '#a8743d', roughness: 0.9 });
  add(ball, new THREE.TorusGeometry(0.262, 0.014, 8, 60).rotateX(Math.PI / 2 + 0.12).translate(0, 1.02, 0), string);
  const tag = new THREE.Group();
  tag.position.set(-0.24, 0.99, 0.13);
  ball.add(tag);
  add(tag, sweep([[0, 0, 0], [-0.13, -0.04, 0.24], [-0.27, -0.14, 0.6]], [0.011, 0.011], { along: 16, around: 8 }), string);
  const card = new THREE.Shape();
  card.moveTo(-0.29, 0.2); card.lineTo(-0.38, 0.09); card.lineTo(-0.38, -0.22); card.quadraticCurveTo(-0.38, -0.26, -0.34, -0.26);
  card.lineTo(0.34, -0.26); card.quadraticCurveTo(0.38, -0.26, 0.38, -0.22); card.lineTo(0.38, 0.16); card.quadraticCurveTo(0.38, 0.2, 0.34, 0.2); card.closePath();
  const eyelet = new THREE.Path();
  eyelet.absarc(0.2, 0.13, 0.026, 0, Math.PI * 2, true);
  card.holes.push(eyelet);
  const label = labelTexture();
  const paper = new THREE.MeshStandardMaterial({ map: label.texture, roughness: 0.85 });
  const cardGeometry = new THREE.ExtrudeGeometry(card, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.006, bevelSegments: 2, curveSegments: 10 });
  {
    // Flat across the front, 0 to 1.
    const at = cardGeometry.getAttribute('position');
    const uv = cardGeometry.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < at.count; i++) uv.setXY(i, (at.getX(i) + 0.4) / 0.8, (at.getY(i) + 0.28) / 0.5);
  }
  const cardMesh = add(tag, cardGeometry, paper);
  cardMesh.position.set(-0.45, -0.27, 0.62);
  cardMesh.rotation.set(-0.12, -0.42, 0.2);

  // Its cap, off and forgotten on the bar
  const cap = new THREE.Group();
  cap.position.set(-1.02, -1.04, 0.86);
  cap.rotation.set(0.35, 0.3, 0.1);
  scene.add(cap);
  const capGloss = new THREE.MeshPhysicalMaterial({ color: '#1d1a26', roughness: 0.35, clearcoat: 0.7 });
  add(cap, sweep([[0, -0.085, 0], [0, 0.085, 0]], [0.24, 0.23], { along: 14, around: 160, face: [0, 0, 1], cap: 0.12, grooveAt: (_t, a) => 0.022 * Math.sign(Math.cos(a * 28)) }), capGloss);
  add(cap, new THREE.CylinderGeometry(0.19, 0.19, 0.01, 48).translate(0, 0.088, 0), gold);
  add(cap, star(0.11, 0.015).rotateX(-Math.PI / 2).translate(0, 0.1, 0), gold);

  // ─── Running over: froth heaped on the neck and creeping down the glass ───
  const FROTH = 300;
  const froth = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 13, 9), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.3, clearcoat: 0.6, sheen: 0.5 }), FROTH);
  froth.castShadow = froth.receiveShadow = true;
  froth.frustumCulled = false;
  froth.visible = false;
  ball.add(froth);
  const blobs = Array.from({ length: FROTH }, (_, i) => {
    const h = i / FROTH;
    const a = i * 2.39996;
    const r = 0.04 + dice(i, 1) ** 2 * 0.075;
    const aside = (dice(i, 2) - 0.5) * 0.2;
    // The first fifth heaps up in the mouth; the rest runs down in five streams.
    if (h < 0.2) return { at: V([Math.cos(a) * 0.24 * Math.sqrt(h * 5), 1.3 + (0.2 - h) * 1.1, Math.sin(a) * 0.24 * Math.sqrt(h * 5)]), r: r * 1.25, delay: h };
    const stream = i % 5;
    const down = (h - 0.2) / 0.8;
    const lon = [-1.0, -0.35, 0.25, 0.85, 2.6][stream] + Math.sin(down * 5 + stream) * 0.08 + aside;
    if (down < 0.22) return { at: V([Math.sin(lon) * 0.3, 1.26 - down * 1.1, Math.cos(lon) * 0.3]), r, delay: 0.2 + down * 0.4 };
    const lat = 1.24 - (down - 0.22) * [1.5, 1.15, 1.7, 1.05, 1][stream];
    return { at: V([Math.sin(lon) * Math.cos(lat), Math.sin(lat), Math.cos(lon) * Math.cos(lat)]).multiplyScalar(1.02), r: r * (1 - down * 0.35), delay: 0.2 + down * 0.8 };
  });

  // Whatever never moves within its group is drawn in one go.
  for (const g of [body, head, hat, bell, nose, beard, grip, arm, wrist, cap, tag, ...brows.map((b) => b.g), ...cuffs]) fuse(g);

  // ─── Moving it ───
  let state: CastState = { fill: 0.12, flavour: 0, mood: 'idle', tipsy: 0, spilling: false, splash: 0 };
  let first = true;
  let level = 0.12;
  let tipsy = 0;
  let lids = 0.4;
  let openness = 0;
  let sipping = 0;
  let spill = 0;
  let moodAt = -10;
  const tilt = new THREE.Vector2();
  const tiltSpeed = new THREE.Vector2();
  let ripple = 0;
  const gaze = new THREE.Vector2();
  const gazeTo = new THREE.Vector2();
  let gazeAt = 0;
  let blinkAt = 2;
  const colours = { hi: new THREE.Color(), mid: new THREE.Color(), lo: new THREE.Color() };
  const target = new THREE.Color();
  const matrix = new THREE.Matrix4();
  const spot = new THREE.Vector3();
  const size = new THREE.Vector3();
  const noTurn = new THREE.Quaternion();
  let time = 0;

  function pose(dt: number) {
    time += dt;
    const settle = first ? 1 : 1 - Math.exp(-dt * 5);
    const quick = first ? 1 : 1 - Math.exp(-dt * 14);
    first = false;
    const since = time - moodAt;
    const { mood } = state;

    level += (state.fill - level) * settle;
    tipsy += (state.tipsy - tipsy) * settle;
    const f = FLAVOURS[state.flavour % FLAVOURS.length];
    colours.hi.lerp(target.set(f.hi), settle);
    colours.mid.lerp(target.set(f.mid), settle);
    colours.lo.lerp(target.set(f.lo), settle);
    brew.uHi.value.copy(colours.hi);
    brew.uMid.value.copy(colours.mid);
    brew.uLo.value.copy(colours.lo);
    sipBrew.color.copy(colours.mid);
    sipBrew.emissive.copy(colours.mid);
    glow.color.copy(colours.mid);
    glow.intensity = 0.5 + level * 1.9 + tipsy * 0.8;

    // The brew: a spring that's knocked by each drop and by his swaying.
    const sway = Math.sin(time * (1.15 + tipsy * 0.5));
    tiltSpeed.x += (-tilt.x * 55 - tiltSpeed.x * 2.4 + sway * (0.5 + tipsy * 2.4)) * dt;
    tiltSpeed.y += (-tilt.y * 48 - tiltSpeed.y * 2.4) * dt;
    if (mood === 'alarm') tiltSpeed.x += (Math.random() - 0.5) * 60 * dt;
    tilt.addScaledVector(tiltSpeed, dt);
    tilt.clampLength(0, 0.32);
    ripple *= Math.exp(-dt * 2.2);
    brew.uTilt.value.copy(tilt);
    brew.uRipple.value = 0.01 + ripple;
    brew.uTime.value = time;
    const surface = -0.93 + level * 1.82;
    brew.uLevel.value = surface;
    seeds.forEach((b, i) => {
      const rise = (time * b.speed + b.phase) % 1;
      const y = -0.88 + rise * (surface + 0.86);
      const ring = Math.sqrt(Math.max(0, 0.956 ** 2 - y * y));
      const lon = b.lon + Math.sin(time * 1.6 + i) * 0.035;
      const s = b.size * Math.min(1, rise * 7, (1 - rise) * 9) * (surface > -0.8 ? 1 : 0);
      bubbles.setMatrixAt(i, matrix.compose(spot.set(Math.sin(lon) * ring, y, Math.cos(lon) * ring), noTurn, size.setScalar(Math.max(0.0001, s))));
    });
    bubbles.instanceMatrix.needsUpdate = true;
    const rattle = mood === 'alarm' ? Math.sin(time * 62) * 0.012 : 0;
    ball.rotation.z = rattle;
    tag.rotation.set(0.03 * Math.sin(time * 1.3), 0, 0.035 * sway + rattle * 6 + tilt.x * 0.25);

    // Him
    const hic = mood === 'hiccup' ? since : -1;
    const jump = kick(hic, 0.42);
    const cheer = mood === 'cheer' ? clamp01(since * 4) : 0;
    const gulp = mood === 'swig' ? Math.sin(since * 17) : 0;
    wizard.rotation.z = -sway * (0.011 + tipsy * 0.036) - cheer * Math.sin(time * 11) * 0.03;
    wizard.position.y = -1.5 + cheer * Math.abs(Math.sin(time * 11)) * 0.07;
    body.scale.y = 1 + Math.sin(time * 1.9) * 0.004;
    head.position.y = 1.5 + jump * 0.09 + gulp * 0.008 + Math.sin(time * 1.9) * 0.006;
    head.rotation.set(0.06 - jump * 0.16 - cheer * 0.12 + gulp * 0.02, -0.2 + gaze.x * 0.12, 0.05 - Math.sin(time * 1.15 - 0.7) * (0.018 + tipsy * 0.07));
    beard.position.y = jump * 0.05;
    beard.rotation.z = -sway * 0.006;
    const hop = kick(hic - 0.05, 0.6);
    hat.position.y = HAT + hop * 0.24 + cheer * Math.abs(Math.sin(time * 11 - 0.6)) * 0.035;
    hat.rotation.z = -0.1 - hop * 0.16;
    bell.rotation.z = Math.sin(time * 2.3) * (0.12 + tipsy * 0.2) + (hop + cheer) * Math.sin(time * 19) * 0.5;
    nose.scale.setScalar(1 + tipsy * 0.09);
    noseSkin.emissiveIntensity = 0.14 + tipsy * 0.6;

    // Eyes: drifting about, and blinking
    if (time > gazeAt) {
      gazeAt = time + 1.2 + Math.random() * 2.6;
      gazeTo.set(Math.random() * 1.7 - 1, Math.random() * 0.7 - 0.4);
    }
    if (mood === 'swig' || mood === 'alarm') gazeTo.set(-0.95, -0.75);
    if (mood === 'cheer' || mood === 'hiccup') gazeTo.set(0.75, 0);
    gaze.lerp(gazeTo, first ? 1 : 1 - Math.exp(-dt * (8 - tipsy * 5)));
    if (time > blinkAt + 0.16) blinkAt = time + 1.6 + Math.random() * 3.5;
    const blink = time > blinkAt ? Math.sin((Math.PI * (time - blinkAt)) / 0.16) : 0;
    const wide = mood === 'alarm' || mood === 'hiccup';
    lids += ((wide ? -0.16 : mood === 'cheer' ? 0.25 : 0.4 + tipsy * 0.24) - lids) * quick;
    for (const { side, ball: eye, upper } of eyes) {
      // The more he's had, the less they agree.
      eye.rotation.set(-gaze.y * 0.32 + side * tipsy * 0.1, gaze.x * 0.42 - side * (0.05 + tipsy * 0.2) + 0.16, 0);
      const drop = clamp01(lids + (side > 0 ? 0.0 : 0.09) + Math.max(0, blink));
      upper.rotation.x = -0.62 + drop * 1.35;
      upper.rotation.z = side * -0.12;
    }
    for (const { side, g } of brows) {
      g.position.y = BROW + (wide ? 0.07 : 0) + jump * 0.04 + (side > 0 ? 0.018 : 0) + cheer * 0.03;
      g.rotation.z = side * (wide ? -0.2 : -0.1 + (side > 0 ? 0.16 : 0));
    }
    openness += ((mood === 'alarm' || mood === 'cheer' ? 1 : jump) - openness) * quick;
    mouth.scale.set(0.085 + openness * 0.02, 0.03 + openness * 0.075, 0.06);
    mouth.position.y = -0.29 - openness * 0.05;
    lip.position.y = -openness * 0.1;

    // The wand
    const flick = hic >= 0 && hic < 0.8 ? Math.sin(hic * 13) * Math.exp(-hic * 3.2) : 0;
    wrist.rotation.z = -0.34 + flick * 0.55 + Math.sin(time * 1.4) * 0.03 + cheer * Math.sin(time * 9) * 0.35;
    arm.rotation.z = flick * 0.1 + cheer * 0.12;
    const flare = Math.max(kick(hic - 0.12, 0.6), cheer * 0.5);
    spark.scale.setScalar(1 + flare * 0.55 + Math.sin(time * 3.1) * 0.03);
    spark.rotation.z = Math.sin(time * 0.9) * 0.16 + flare * 1.2;
    lit.emissiveIntensity = 0.3 + flare * 2.4 + Math.sin(time * 3.1) * 0.15;
    sparkLight.intensity = 0.55 + flare * 4;

    // The straw fills from the ball, and empties the same way
    sipping += ((mood === 'swig' ? 1 : 0) - sipping) * (mood === 'swig' ? quick : settle);
    sip.geometry.setDrawRange(0, Math.floor(clamp01(sipping * 1.04) * SIP.along) * SIP.around * 6);

    spill = state.spilling ? Math.min(1.6, spill + dt * 1.25) : 0;
    froth.visible = spill > 0;
    if (froth.visible) {
      blobs.forEach((b, i) => {
        const grown = clamp01((spill - b.delay) * 4.5);
        const s = b.r * grown * (1 + 0.1 * Math.sin(time * 13 + i * 2));
        froth.setMatrixAt(i, matrix.compose(spot.copy(b.at), noTurn, size.setScalar(Math.max(0.0001, s))));
        froth.setColorAt(i, target.copy(colours.hi).lerp(WHITE, i % 4 ? 0.72 : 0.1));
      });
      froth.instanceMatrix.needsUpdate = true;
      froth.instanceColor!.needsUpdate = true;
    }
  }

  let frame = 0;
  let last = 0;
  let gone = false;
  const draw = () => { if (!gone) renderer.render(scene, camera); };
  /** Everything where it's heading, for a still. */
  const rest = () => { first = true; time = 1.7; moodAt = time - 0.2; blinkAt = 9; spill = state.spilling ? 1.6 : 0; pose(0); draw(); };
  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    // Half the frames are plenty while he's only swaying.
    const calm = state.mood === 'idle' && !state.spilling && ripple < 0.004 && Math.abs(state.fill - level) < 0.004;
    if (calm && now - last < 30) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    pose(dt);
    draw();
  };
  if (!options.still) frame = requestAnimationFrame((now) => { last = now; loop(now); });

  return {
    setState(next) {
      const was = state;
      state = next;
      if (next.mood !== was.mood || (next.mood === 'swig' && next.splash !== was.splash)) moodAt = time;
      if (next.splash !== was.splash) {
        tiltSpeed.x += 0.9;
        tiltSpeed.y -= 0.6;
        ripple = 0.035;
      }
      if (next.flavour !== was.flavour || first) label.write(FLAVOURS[next.flavour % FLAVOURS.length].name, () => options.still && draw());
      if (options.still) rest();
    },
    locate(what) {
      if (what === 'neck') spot.set(0, 1.28, 0);
      else spark.getWorldPosition(spot);
      spot.project(camera);
      return { x: (spot.x + 1) / 2, y: (1 - spot.y) / 2 };
    },
    resize(width, height) {
      if (!width || !height) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      if (options.still) rest();
    },
    dispose() {
      gone = true;
      cancelAnimationFrame(frame);
      const shared = new Set<{ dispose(): void }>([weaveMap, label.texture, env]);
      scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        if (o instanceof THREE.InstancedMesh) shared.add(o);
        shared.add(o.geometry as THREE.BufferGeometry);
        const m = o.material as THREE.Material & { map?: THREE.Texture | null };
        if (m.map) shared.add(m.map);
        shared.add(m);
      });
      key.shadow.map?.dispose();
      for (const s of shared) s.dispose();
      renderer.dispose();
    },
  };
}

/** A number from 0 to 1 that's always the same for `i`. */
function dice(i: number, salt: number) {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

const WHITE = new THREE.Color('#ffffff');

/** Joins the shapes directly in a group that are made of the same stuff. */
function fuse(group: THREE.Object3D) {
  const alike = new Map<THREE.Material, THREE.Mesh<THREE.BufferGeometry, THREE.Material>[]>();
  for (const o of group.children) {
    if (!(o instanceof THREE.Mesh) || o.children.length) continue;
    alike.set(o.material, [...(alike.get(o.material) ?? []), o]);
  }
  for (const [material, meshes] of alike) {
    if (meshes.length < 2) continue;
    const parts = meshes.map((m) => {
      m.updateMatrix();
      const g = m.geometry.applyMatrix4(m.matrix);
      if (!g.index) g.setIndex(Array.from({ length: g.getAttribute('position').count }, (_, i) => i));
      return g;
    });
    const one = new THREE.Mesh(mergeGeometries(parts), material);
    one.castShadow = one.receiveShadow = true;
    group.remove(...meshes);
    for (const g of parts) g.dispose();
    group.add(one);
  }
}

/** Moves every point of a shape, then works its shading out again. */
function bend(g: THREE.BufferGeometry, move: (p: THREE.Vector3) => void) {
  const at = g.getAttribute('position') as THREE.BufferAttribute;
  const p = new THREE.Vector3();
  for (let i = 0; i < at.count; i++) {
    move(p.fromBufferAttribute(at, i));
    at.setXYZ(i, p.x, p.y, p.z);
  }
  g.computeVertexNormals();
}

/** An eyeball's skin: hazel, a little bloodshot. The sphere's +z is a quarter of the way along. */
function iris() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fbf6ee';
  g.fillRect(0, 0, 1024, 512);
  const x = 256;
  const y = 256;
  g.strokeStyle = 'rgba(214,70,60,.38)';
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4;
    g.lineWidth = 1 + (i % 3) * 0.6;
    g.beginPath();
    g.moveTo(x + Math.cos(a) * 190, y + Math.sin(a) * 190);
    g.quadraticCurveTo(x + Math.cos(a + 0.12) * 150, y + Math.sin(a + 0.12) * 150, x + Math.cos(a - 0.03) * (104 + (i % 4) * 9), y + Math.sin(a - 0.03) * (104 + (i % 4) * 9));
    g.stroke();
  }
  const ring = g.createRadialGradient(x, y, 18, x, y, 78);
  ring.addColorStop(0, '#f0c14b');
  ring.addColorStop(0.45, '#5fae7e');
  ring.addColorStop(0.82, '#2b7a78');
  ring.addColorStop(1, '#123c46');
  g.fillStyle = ring;
  g.beginPath(); g.arc(x, y, 78, 0, 7); g.fill();
  for (let i = 0; i < 70; i++) {
    const a = (i / 70) * Math.PI * 2;
    g.strokeStyle = i % 2 ? 'rgba(255,240,170,.35)' : 'rgba(10,50,60,.3)';
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(x + Math.cos(a) * 34, y + Math.sin(a) * 34); g.lineTo(x + Math.cos(a) * 72, y + Math.sin(a) * 72); g.stroke();
  }
  g.fillStyle = '#120a14';
  g.beginPath(); g.arc(x, y, 38, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** The paper tag's print, written again for each flavour. */
function labelTexture() {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 480;
  const g = c.getContext('2d')!;
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  let wanted = '';
  const print = (name: string) => {
    g.fillStyle = '#f7e6bd';
    g.fillRect(0, 0, 768, 480);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = i % 2 ? 'rgba(150,100,40,.07)' : 'rgba(255,255,255,.12)';
      g.fillRect((i * 97.3) % 768, (i * 61.7) % 480, 14, 2);
    }
    g.strokeStyle = '#8a5a2b';
    g.lineWidth = 5;
    g.strokeRect(62, 118, 644, 312);
    const words = name.split(' ');
    const splits = words.map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')].filter(Boolean));
    const rows = splits.sort((a, b) => Math.max(...a.map((s) => s.length)) - Math.max(...b.map((s) => s.length)))[0];
    g.fillStyle = '#3a1730';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let px = 132;
    do { px -= 4; g.font = `italic 800 ${px}px "Bodoni Moda Variable", Didot, Georgia, serif`; } while (Math.max(...rows.map((r) => g.measureText(r).width)) > 590);
    rows.forEach((r, i) => g.fillText(r, 384, 276 + (i - (rows.length - 1) / 2) * px * 1.02));
    texture.needsUpdate = true;
  };
  return {
    texture,
    write(name: string, then?: () => void) {
      wanted = name;
      print(name);
      // Again once the lettering's font is in, if it wasn't.
      void document.fonts?.load('italic 800 80px "Bodoni Moda Variable"').then(() => { if (wanted === name) { print(name); then?.(); } });
    },
  };
}
