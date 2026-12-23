import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { type P3, bend, fuse, lathe, sweep } from '../fizzbeard/sculpt.ts';
import { createQuitter } from './quitter.ts';
import { crackTexture, earthTexture, glintTexture } from './textures.ts';

/**
 * Brock's mine in three.js, cut away from the side: Brock in the top tunnel, digging towards the
 * diamonds, and the man who gave up in the one below. Loaded on its own, the first time a machine
 * is shown (Mine.tsx).
 *
 * The floor of Brock's tunnel is y = 0, and the diamonds start at x = VEIN. The rock between is one
 * plug that slides into the diamonds, and is cut off there, as the tunnel is dug.
 */

export type Mood = 'idle' | 'flex' | 'rush';

export interface MineState {
  /** How far the tunnel has got, 0 to 1. */
  progress: number;
  mood: Mood;
  /** Counts up with each swing of the pickaxe; it lands HIT_MS later. */
  hits: number;
  /** Counts up with each swing that smashes a reel: bigger, and it shakes the mine. */
  smashes: number;
  /** The rock is gone and the diamonds are open. */
  open: boolean;
}

export interface MineScene {
  setState(s: MineState): void;
  /** Where the pickaxe lands, as fractions of the canvas from its top left. */
  locate(): { x: number; y: number };
  resize(width: number, height: number): void;
  dispose(): void;
}

export interface MineOptions {
  /** Hold still: draw only when something changes (for people who ask for less motion). */
  still?: boolean;
  /** For looking at one moment of a swing, in seconds. */
  freeze?: number;
}

/** From the start of a swing to the pickaxe landing. */
export const HIT_MS = 250;
const HIT = HIT_MS / 1000;
const SWING = 0.7;

const VEIN = 2.72;
const FACE = [0.98, 2.5] as const;
/** How far in front of him his pickaxe lands. */
const REACH = 1.55;
const SIZE = 1.14;
/** The light off the diamonds once they're in the tunnel. */
const DAZZLE = new THREE.Color('#ffe9f4');
const CEILING = 3.02;
/** The part of the mine that always shows, whatever the canvas's shape: middle and size. */
const VIEW = { x: 1.0, y: 0.98, w: 4.75, h: 5.1 };

const V = (p: P3) => new THREE.Vector3(...p);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Where everything he moves is: the pickaxe's end and angle, his back, how free his far hand is, and how far up the handle the near one is. */
interface Pose { x: number; y: number; z: number; a: number; yaw: number; lean: number; dip: number; free: number; grip: number }
const REST: Pose = { x: 0.24, y: 0.9, z: 0.46, a: 1.18, yaw: 0.72, lean: 0.06, dip: 0, free: 0, grip: 0.42 };
const BACK: Pose = { x: -0.02, y: 1.66, z: 0.42, a: 2.5, yaw: 0.42, lean: -0.16, dip: 0.02, free: 0, grip: 0.42 };
const LAND: Pose = { x: 0.42, y: 1.02, z: 0.3, a: 0.92, yaw: 1.02, lean: 0.34, dip: 0.12, free: 0, grip: 0.42 };
const FLEX: Pose = { x: -0.86, y: 1.28, z: 0.55, a: 1.5, yaw: 0.2, lean: -0.08, dip: 0, free: 1, grip: 0.86 };
const between = (a: Pose, b: Pose, t: number) => Object.fromEntries((Object.keys(a) as (keyof Pose)[]).map((k) => [k, mix(a[k], b[k], t)])) as unknown as Pose;
const ease = (t: number) => t * t * (3 - 2 * t);

function swinging(t: number): Pose {
  if (t < 0.15) return between(REST, BACK, ease(t / 0.15));
  if (t < HIT) return between(BACK, LAND, ((t - 0.15) / (HIT - 0.15)) ** 2);
  if (t < HIT + 0.07) return LAND;
  return between(LAND, REST, ease(clamp01((t - HIT - 0.07) / (SWING - HIT - 0.07))));
}

export function createMineScene(canvas: HTMLCanvasElement, options: MineOptions = {}): MineScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  // Neutral keeps the colours as bright as they're picked.
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.localClippingEnabled = true;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0b5fae');
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.03);
  room.dispose();
  pmrem.dispose();
  scene.environment = env.texture;
  scene.environmentIntensity = 0.5;
  const camera = new THREE.PerspectiveCamera(20, 1, 1, 60);

  const key = new THREE.DirectionalLight('#fff3dc', 2.1);
  key.position.set(-2.4, 5.6, 8);
  key.target.position.set(1, 1, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 3.6, bottom: -3.6, near: 2, far: 18 });
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 4;
  const rim = new THREE.DirectionalLight('#9fd0ff', 1.9);
  rim.position.set(5, 3, -3);
  const lamp = new THREE.PointLight('#ffc766', 5, 6, 1.6);
  lamp.position.set(-0.7, 2.6, 0.9);
  const glow = new THREE.PointLight('#4fe0ff', 4, 6, 1.5);
  glow.position.set(VEIN - 0.2, 1.5, 0.9);
  scene.add(key, key.target, rim, lamp, glow);

  const add = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, shadow = true) => {
    const m = new THREE.Mesh(geometry, material);
    m.castShadow = m.receiveShadow = shadow;
    parent.add(m);
    return m;
  };
  const ellipsoid = (parent: THREE.Object3D, material: THREE.Material, at: P3, size: P3, turn: P3 = [0, 0, 0], detail = 28) => {
    const m = add(parent, new THREE.SphereGeometry(1, detail, Math.round(detail * 0.75)), material);
    m.position.set(...at);
    m.rotation.set(...turn);
    m.scale.set(...size);
    return m;
  };

  // ─── The ground, cut away ───
  const earthMap = earthTexture();
  const earth = new THREE.MeshStandardMaterial({ map: earthMap, roughness: 0.95 });
  const inner = new THREE.MeshStandardMaterial({ color: '#b45a1e', roughness: 1 });
  /** A tunnel's roof, right to left. */
  const roof = (y: number, end: number, bump: number) => Array.from({ length: 60 }, (_, i): [number, number] => {
    const x = mix(end, -15.5, i / 59);
    return [x, y + Math.sin(x * 3.1) * bump + Math.sin(x * 7.3 + 1) * bump * 0.5];
  });
  const points = (list: [number, number][]) => list.map(([x, y]) => new THREE.Vector2(x, y));
  // Brock's tunnel is open at the diamonds' end. The other one stops just short of them.
  const ground = new THREE.Shape(points([[-16, -5], [VEIN + 0.12, -5], [VEIN - 0.05, -2], [VEIN + 0.06, 0], [-15.5, 0], ...roof(CEILING, VEIN + 0.04, 0.06).reverse(), [VEIN - 0.04, 3.4], [VEIN, 8], [-16, 8]]));
  const end = VEIN - 0.5;
  ground.holes.push(new THREE.Path(points([[-15.5, -1.42], [end, -1.42], [end + 0.22, -1.16], [end + 0.24, -0.7], ...roof(-0.4, end, 0.03)])));
  add(scene, new THREE.ExtrudeGeometry(ground, { depth: 2.3, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.05, bevelSegments: 2, curveSegments: 6 }).translate(0, 0, -1.5), [earth, inner] as unknown as THREE.Material);
  const back = add(scene, new THREE.PlaneGeometry(24, 9).translate(-9 + VEIN, 1, -1.5), new THREE.MeshStandardMaterial({ color: '#7a35c9', emissive: '#4b1597', emissiveIntensity: 0.5, roughness: 1 }));
  back.castShadow = false;

  // Props: beams, and a lantern on the wall
  const wood = new THREE.MeshStandardMaterial({ color: '#8a4a1c', roughness: 0.8 });
  const gold = new THREE.MeshPhysicalMaterial({ color: '#ffc021', metalness: 0.85, roughness: 0.25, clearcoat: 0.5 });
  for (const x of [-0.95, -3.9]) {
    for (const z of [-1.25, 0.62]) add(scene, new THREE.BoxGeometry(0.2, CEILING, 0.2).translate(x, CEILING / 2, z), wood);
    add(scene, new THREE.BoxGeometry(0.36, 0.24, 2.2).translate(x, CEILING - 0.12, -0.32), wood);
  }
  const flame = new THREE.MeshBasicMaterial({ color: '#fff0a0' });
  const lantern = new THREE.Group();
  lantern.position.set(-0.62, 2.68, -0.3);
  scene.add(lantern);
  add(lantern, lathe([[0, -0.44], [0.13, -0.44], [0.13, -0.4], [0.1, -0.38]], 20), gold);
  add(lantern, lathe([[0.1, -0.16], [0.13, -0.14], [0.05, -0.05], [0, -0.04]], 20), gold);
  ellipsoid(lantern, flame, [0, -0.27, 0], [0.085, 0.11, 0.085], [0, 0, 0], 16).castShadow = false;
  add(lantern, new THREE.CylinderGeometry(0.01, 0.01, 0.3).translate(0, 0.1, 0), gold);

  // ─── The rock still to dig ───
  const cut = [new THREE.Plane(new THREE.Vector3(-1, 0, 0), VEIN + 0.02)];
  const rock = new THREE.MeshStandardMaterial({ map: earthMap, color: '#ffb98a', roughness: 0.95, flatShading: true, clippingPlanes: cut });
  const plugLength = VEIN - FACE[0] + 0.2;
  const plugShape = new THREE.BoxGeometry(plugLength, CEILING + 0.16, 2.24, 8, 14, 10).translate(plugLength / 2, CEILING / 2, -0.36);
  {
    const uv = plugShape.getAttribute('uv') as THREE.BufferAttribute;
    bend(plugShape, (p) => {
      const near = 1 - clamp01(p.x / 0.7);
      const lump = Math.sin(p.y * 5.1 + p.z * 2.3) * 0.5 + Math.sin(p.y * 11.7 - p.z * 7.9) * 0.35 + Math.sin(p.z * 9.1 + p.y * 3) * 0.3;
      // Hollowed where the pickaxe lands.
      p.x += near * (lump * 0.09 + 0.2 * Math.exp(-((p.y - 1.5) ** 2) / 0.5) - 0.1);
    });
    const at = plugShape.getAttribute('position');
    for (let i = 0; i < at.count; i++) uv.setXY(i, at.getX(i) + at.getZ(i) * 0.5, at.getY(i));
  }
  const plug = new THREE.Group();
  scene.add(plug);
  add(plug, plugShape, rock);
  const crackMap = crackTexture();
  const cracks = new THREE.MeshBasicMaterial({ map: crackMap, color: '#7df0ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, clippingPlanes: cut });
  add(plug, new THREE.PlaneGeometry(plugLength, CEILING).translate(plugLength / 2 + 0.05, CEILING / 2, 0.79), cracks, false);

  // ─── The diamonds ───
  const gem = lathe([[0, -0.62], [0.56, 0], [0.56, 0.07], [0.34, 0.3], [0, 0.3]], 8).toNonIndexed();
  gem.computeVertexNormals();
  const ice = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.08, metalness: 0.62, flatShading: true, envMapIntensity: 2.6, emissive: '#0077e6', emissiveIntensity: 0.3, iridescence: 0.6, iridescenceIOR: 1.6 });
  const tints = ['#3fd9ff', '#a8f3ff', '#16b4ff', '#e4fcff', '#2f8dff', '#35f0e0', '#ff62d2'].map((c) => new THREE.Color(c));
  const random = (() => { let s = 7; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
  const spots: P3[] = [];
  for (let x = VEIN; x < VEIN + 8.2; x += 0.32) for (let y = -2.4; y < 4.6; y += 0.32) for (const z of [0.15, 0.62]) spots.push([x + (random() - 0.35) * 0.3 + (z < 0.5 ? 0.16 : 0), y + (random() - 0.5) * 0.3, z + random() * 0.2]);
  const vein = new THREE.InstancedMesh(gem, ice, spots.length);
  const dummy = new THREE.Object3D();
  spots.forEach((p, i) => {
    dummy.position.set(...p);
    dummy.rotation.set(random() * 6, random() * 6, random() * 6);
    dummy.scale.setScalar(0.24 + random() * 0.22);
    dummy.updateMatrix();
    vein.setMatrixAt(i, dummy.matrix);
    vein.setColorAt(i, tints[Math.floor(random() * (i % 5 ? 6 : 7))]);
  });
  vein.frustumCulled = false;
  scene.add(vein);
  const depths = add(scene, new THREE.PlaneGeometry(12, 10).translate(VEIN + 6, 1, 0), new THREE.MeshBasicMaterial({ color: '#0553c4' }), false);

  // Light catching them
  const glintMap = glintTexture();
  const glints = Array.from({ length: 26 }, (_, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glintMap, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    // Most by the tunnel, where they show in every layout.
    s.position.set(VEIN + 0.1 + (i < 14 ? random() * 0.8 : random() * 6), -1.4 + random() * 4.8, 1.05);
    s.userData.at = random() * 6;
    scene.add(s);
    return s;
  });

  // ─── What Brock is made of ───
  const flesh = { roughness: 0.36, clearcoat: 0.55, clearcoatRoughness: 0.32, sheen: 0.4, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ff8a4d'), emissive: '#6a2206', emissiveIntensity: 0.16 };
  const skin = new THREE.MeshPhysicalMaterial({ color: '#e8955a', ...flesh });
  /** His back and front: skin, with a stringer vest painted on by where each point is on him. */
  const vested = new THREE.MeshPhysicalMaterial({ color: '#e8955a', ...flesh });
  vested.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 spot;\nvarying vec3 vSpot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = spot;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vSpot;
        float vest() {
          float x = abs(vSpot.x);
          float neck = vSpot.z > 0.0 ? 0.5 + x * x * 16.0 : 0.62 + x * x * 12.0;
          float side = mix(0.42, 0.235, smoothstep(0.3, 0.62, vSpot.y));
          return smoothstep(0.006, -0.006, vSpot.y - neck) * smoothstep(0.006, -0.006, x - side);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float cloth = vest();
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.02, 0.5, 0.1), cloth);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.8, cloth);')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat *= 1.0 - cloth;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 1.0 - cloth;');
  };
  const denim = new THREE.MeshPhysicalMaterial({ color: '#2f6be0', roughness: 0.8, sheen: 0.5, sheenColor: new THREE.Color('#9cc0ff') });
  const leather = new THREE.MeshPhysicalMaterial({ color: '#7a3d17', roughness: 0.5, clearcoat: 0.3 });
  const glove = new THREE.MeshPhysicalMaterial({ color: '#ffa51f', roughness: 0.55, clearcoat: 0.2 });
  const shell = new THREE.MeshPhysicalMaterial({ color: '#ffd000', roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 });
  const steel = new THREE.MeshPhysicalMaterial({ color: '#dfe9f5', metalness: 0.9, roughness: 0.22 });
  const hair = new THREE.MeshPhysicalMaterial({ color: '#5b2b10', roughness: 0.55, sheen: 0.6, sheenColor: new THREE.Color('#d98a4a') });
  const white = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.15, clearcoat: 1 });
  const black = new THREE.MeshPhysicalMaterial({ color: '#1a0f12', roughness: 0.2, clearcoat: 1 });
  const beam = new THREE.MeshStandardMaterial({ color: '#fffbe0', emissive: '#fff3b0', emissiveIntensity: 1.6 });

  const brock = new THREE.Group();
  brock.scale.setScalar(SIZE);
  scene.add(brock);
  const HIP = 0.9;
  const torso = new THREE.Group();
  torso.rotation.order = 'YXZ';
  brock.add(torso);

  /** A lump of his torso, which remembers where on him it is for the vest. `about` leaves it free to move there. */
  const lump = (at: P3, size: P3, turn: P3 = [0, 0, 0], about?: P3, detail = 40) => {
    const g = new THREE.SphereGeometry(1, detail, Math.round(detail * 0.75));
    dummy.position.set(...at);
    dummy.rotation.set(...turn);
    dummy.scale.set(...size);
    dummy.updateMatrix();
    g.applyMatrix4(dummy.matrix);
    g.setAttribute('spot', (g.getAttribute('position') as THREE.BufferAttribute).clone());
    const m = add(torso, g, vested);
    if (about) { g.translate(-about[0], -about[1], -about[2]); m.position.set(...about); }
    return m;
  };
  const still = new THREE.Group();
  torso.add(still);
  lump([0, 0.16, 0], [0.235, 0.27, 0.165]);
  lump([0, 0.5, -0.02], [0.4, 0.36, 0.225]);
  lump([0, 0.74, -0.04], [0.46, 0.15, 0.17]);
  for (const side of [-1, 1]) {
    // Lats, out like wings, then the cobbles down his sides and front
    lump([side * 0.33, 0.47, -0.04], [0.15, 0.31, 0.16], [0, 0, side * -0.32]);
    lump([side * 0.17, 0.86, -0.06], [0.23, 0.1, 0.12], [0, 0, side * -0.42]);
    for (let i = 0; i < 3; i++) {
      lump([side * 0.072, 0.045 + i * 0.112, 0.135 + i * 0.022], [0.068, 0.054, 0.05], [0, 0, side * 0.06], undefined, 20);
      lump([side * (0.2 + i * 0.03), 0.14 + i * 0.085, 0.09 + i * 0.012], [0.055, 0.04, 0.06], [0, 0, side * 0.7], undefined, 16);
    }
  }
  fuse(torso);
  const pecs = [-1, 1].map((side) => ({ side, m: lump([side * 0.185, 0.58, 0.155], [0.205, 0.155, 0.115], [0.1, side * 0.22, side * 0.12], [side * 0.2, 0.62, 0.08]) }));

  // Belt and hips
  const hips = new THREE.Group();
  torso.add(hips);
  add(hips, sweep([[0, -0.2, 0], [0, -0.08, 0], [0, 0.03, 0]], [0.2, 0.25, 0.245], { along: 16, around: 40, squash: 0.76, cap: 0.2 }), denim);
  add(hips, sweep([[0, -0.035, 0], [0, 0.045, 0]], [0.258, 0.258], { along: 8, around: 44, squash: 0.75, cap: 0.12 }), leather);
  add(hips, new THREE.BoxGeometry(0.15, 0.11, 0.04).translate(0, 0.005, 0.2), gold);
  const buckle = add(hips, gem.clone().scale(0.07, 0.07, 0.07), ice);
  buckle.position.set(0, 0.005, 0.235);
  buckle.rotation.x = Math.PI / 2;

  // ─── His head ───
  const neck = new THREE.Vector3(0, 0.9, -0.01);
  add(torso, sweep([[0, 0.76, -0.03], [0, 0.9, 0], [0, 1.02, 0.02]], [0.17, 0.135, 0.13], { along: 14, around: 28 }), skin);
  const head = new THREE.Group();
  head.rotation.order = 'YXZ';
  brock.add(head);
  const face = new THREE.SphereGeometry(0.2, 56, 44);
  bend(face, (p) => {
    // A jaw like the front of a truck.
    const low = clamp01((0.03 - p.y) / 0.2);
    p.x *= 1 + low * 0.42;
    p.z *= 1 + low * 0.2;
    p.y *= 1.12 + low * 0.06;
    if (p.y < -0.17) p.y = -0.17 - (p.y + 0.17) * -0.45;
    p.z += 0.03 * Math.exp(-((p.x / 0.09) ** 2) - ((p.y + 0.18) / 0.06) ** 2) - 0.014 * Math.exp(-((p.x / 0.018) ** 2) - ((p.y + 0.19) / 0.05) ** 2);
  });
  {
    // Stubble
    const at = face.getAttribute('position');
    const colours = new Float32Array(at.count * 3);
    const [bare, rough, c] = [new THREE.Color('#e8955a'), new THREE.Color('#9a5f43'), new THREE.Color()];
    for (let i = 0; i < at.count; i++) {
      const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
      const chin = clamp01((-0.055 - y + Math.abs(x) * 0.22) / 0.05) * clamp01((z + 0.06) / 0.08);
      c.copy(bare).lerp(rough, chin * 0.75).toArray(colours, i * 3);
    }
    face.setAttribute('color', new THREE.BufferAttribute(colours, 3));
  }
  add(head, face, new THREE.MeshPhysicalMaterial({ color: '#ffffff', vertexColors: true, ...flesh, clearcoat: 0.25 }));
  for (const side of [-1, 1]) {
    ellipsoid(head, skin, [side * 0.205, 0.0, -0.01], [0.03, 0.058, 0.042], [0, side * 0.4, 0], 18);
    ellipsoid(head, skin, [side * 0.1, -0.035, 0.165], [0.06, 0.036, 0.034], [0, 0, side * 0.2], 18);
    add(head, sweep([[side * 0.2, 0.1, 0.02], [side * 0.215, 0.02, 0.05], [side * 0.235, -0.06, 0.07]], [0.03, 0.035, 0.012], { along: 14, around: 14 }), hair);
  }
  ellipsoid(head, skin, [0, 0.075, 0.178], [0.13, 0.03, 0.035], [0, 0, 0], 20);
  add(head, sweep([[0, 0.06, 0.19], [0, 0.0, 0.225], [0, -0.03, 0.235]], [0.022, 0.032, 0.042], { along: 16, around: 18 }), skin);
  // A moustache with ambitions
  for (const side of [-1, 1]) add(head, sweep([[0, -0.068, 0.232], [side * 0.075, -0.075, 0.232], [side * 0.15, -0.115, 0.19], [side * 0.195, -0.09, 0.155], [side * 0.2, -0.055, 0.15]], [0.026, 0.036, 0.028, 0.015, 0.004], { along: 26, around: 18, grooveAt: (_t, a) => 0.1 * Math.cos(a * 5) }), hair);
  const grin = new THREE.Group();
  grin.position.set(0, -0.128, 0.222);
  head.add(grin);
  ellipsoid(grin, black, [0, 0, 0], [0.085, 0.04, 0.022], [-0.1, 0, 0], 24);
  ellipsoid(grin, white, [0, 0.012, 0.008], [0.072, 0.022, 0.02], [-0.1, 0, 0], 24);
  const lids = new THREE.MeshPhysicalMaterial({ color: '#cf7a45', roughness: 0.5 });
  const eyes = [-1, 1].map((side) => {
    const g = new THREE.Group();
    g.position.set(side * 0.078, 0.035, 0.172);
    head.add(g);
    ellipsoid(g, white, [0, 0, 0], [0.043, 0.04, 0.03], [0, 0, 0], 22).castShadow = false;
    const pupil = ellipsoid(g, black, [0, 0, 0.022], [0.021, 0.023, 0.014], [0, 0, 0], 16);
    ellipsoid(pupil, white, [0.35, 0.4, 0.75], [0.3, 0.3, 0.3], [0, 0, 0], 8).castShadow = false;
    const lid = ellipsoid(g, lids, [0, 0.03, 0.002], [0.047, 0.028, 0.034], [0, 0, 0], 18);
    return { g, pupil, lid };
  });
  const brows = [-1, 1].map((side) => {
    const m = add(head, sweep([[side * -0.055, -0.012, 0.012], [0, 0.012, 0.016], [side * 0.065, 0, -0.02]], [0.017, 0.024, 0.008], { along: 14, around: 12 }), hair);
    m.position.set(side * 0.085, 0.092, 0.198);
    return { side, m };
  });
  // The hard hat, with a diamond on it, naturally
  const hat = new THREE.Group();
  hat.position.set(0, 0.085, -0.01);
  hat.rotation.x = -0.1;
  head.add(hat);
  add(hat, lathe([[0.232, 0], [0.24, 0.03], [0.225, 0.11], [0.165, 0.185], [0.08, 0.215], [0, 0.222]], 44), shell);
  const rimHat = lathe([[0.2, 0.0], [0.285, -0.012], [0.292, 0.002], [0.24, 0.026]], 44);
  bend(rimHat, (p) => { if (p.z > 0) { p.z *= 1 + 0.26 * (p.z / 0.29) ** 2; p.y -= 0.02 * (p.z / 0.29) ** 2; } });
  add(hat, rimHat, shell);
  add(hat, sweep([[0, 0.05, -0.23], [0, 0.17, -0.165], [0, 0.23, 0], [0, 0.17, 0.165], [0, 0.07, 0.228]], [0.024, 0.034, 0.036, 0.034, 0.024], { along: 30, around: 14, face: [1, 0, 0] }), shell);
  add(hat, new THREE.CylinderGeometry(0.062, 0.07, 0.06, 24).rotateX(Math.PI / 2).translate(0, 0.095, 0.245), steel);
  add(hat, new THREE.CylinderGeometry(0.05, 0.05, 0.02, 24).rotateX(Math.PI / 2).translate(0, 0.095, 0.275), beam);

  // ─── Arms: each bone runs along its own +z, with the inside of the elbow on +y ───
  const UPPER = 0.44;
  const FORE = 0.43;
  const arms = [-1, 1].map((side) => {
    const upper = new THREE.Group();
    const fore = new THREE.Group();
    const fist = new THREE.Group();
    brock.add(upper, fore, fist);
    const delt = new THREE.Group();
    upper.add(delt);
    ellipsoid(delt, skin, [0, -0.005, 0.045], [0.205, 0.205, 0.215], [0, 0, 0], 36);
    ellipsoid(delt, skin, [0.07, -0.05, 0.07], [0.14, 0.135, 0.195], [0, 0, 0], 28);
    ellipsoid(delt, skin, [-0.07, -0.05, 0.07], [0.14, 0.135, 0.195], [0, 0, 0], 28);
    fuse(delt);
    add(upper, sweep([[0, 0, 0.02], [0, 0, UPPER * 0.55], [0, 0, UPPER + 0.02]], [0.12, 0.115, 0.085], { along: 20, around: 28, face: [0, 1, 0] }), skin);
    ellipsoid(upper, skin, [0.03, -0.065, 0.24], [0.115, 0.11, 0.17], [0, 0, 0], 28);
    ellipsoid(upper, skin, [-0.045, -0.06, 0.25], [0.085, 0.09, 0.15], [0, 0, 0], 28);
    fuse(upper);
    const bicep = new THREE.Group();
    bicep.position.set(0, 0.03, 0.245);
    upper.add(bicep);
    ellipsoid(bicep, skin, [0, 0.03, 0], [0.122, 0.118, 0.15], [0, 0, 0], 32);
    // A vein, for the avoidance of doubt
    add(bicep, sweep([[0.03, 0.137, -0.09], [0.0, 0.15, -0.02], [0.035, 0.144, 0.04], [0.015, 0.12, 0.1]], [0.004, 0.0075, 0.007, 0.004], { along: 20, around: 8 }), skin);
    fuse(bicep);
    add(fore, sweep([[0, 0, -0.03], [0, 0.012, 0.12], [0, 0, 0.27], [0, 0, FORE]], [0.082, 0.118, 0.085, 0.06], { along: 28, around: 30, face: [0, 1, 0] }), skin);
    ellipsoid(fore, skin, [0.045, 0.035, 0.12], [0.07, 0.07, 0.15], [0, 0, 0], 24);
    add(fore, sweep([[0, 0, FORE - 0.13], [0, 0, FORE - 0.03]], [0.086, 0.074], { along: 12, around: 26, face: [0, 1, 0], cap: 0.2 }), glove);
    fuse(fore);
    // A fist, closed round +x
    ellipsoid(fist, glove, [0, 0, -0.005], [0.098, 0.085, 0.088], [0, 0, 0], 24);
    for (let i = 0; i < 4; i++) ellipsoid(fist, glove, [-0.072 + i * 0.048, 0.012, 0.062], [0.028, 0.066, 0.045], [0, 0, 0], 14);
    ellipsoid(fist, glove, [side * 0.05, 0.072, 0.03], [0.062, 0.032, 0.036], [0, 0, 0.2], 14);
    fuse(fist);
    return { side, upper, fore, fist, bicep, delt };
  });

  // ─── Legs. He has never heard of them ───
  const SHIN = 0.45;
  const legs = [[-1, V([-0.36, 0, 0.2])], [1, V([0.42, 0, -0.16])]].map(([s, foot]) => {
    const side = s as number;
    const thigh = new THREE.Group();
    const shin = new THREE.Group();
    const boot = new THREE.Group();
    brock.add(thigh, shin, boot);
    add(thigh, sweep([[0, 0, -0.03], [0, 0, 0.2], [0, 0, SHIN + 0.03]], [0.135, 0.128, 0.09], { along: 20, around: 26, face: [0, 1, 0] }), denim);
    add(shin, sweep([[0, 0, -0.03], [0, -0.01, 0.15], [0, 0, SHIN - 0.04]], [0.088, 0.096, 0.09], { along: 20, around: 26, face: [0, 1, 0], grooveAt: (t) => 0.06 * Math.sin(t * 40) * clamp01((t - 0.7) * 5) }), denim);
    add(boot, sweep([[0, 0.05, 0], [0, 0.2, -0.01]], [0.085, 0.095], { along: 12, around: 24, cap: 0.15 }), leather);
    ellipsoid(boot, leather, [0, 0.065, 0.075], [0.085, 0.075, 0.15], [0, 0, 0], 24);
    add(boot, new THREE.BoxGeometry(0.165, 0.035, 0.31).translate(0, 0.018, 0.055), black);
    boot.position.copy(foot as THREE.Vector3);
    boot.rotation.y = side > 0 ? 1.2 : 0.75;
    fuse(boot);
    return { side, foot: foot as THREE.Vector3, thigh, shin };
  });

  // ─── The pickaxe: its handle along +x, the point that lands on -y ───
  const LENGTH = 1.12;
  const axe = new THREE.Group();
  brock.add(axe);
  add(axe, sweep([[-0.12, 0, 0], [0.4, 0.008, 0], [LENGTH + 0.07, 0, 0]], [0.036, 0.029, 0.037], { along: 24, around: 16 }), wood);
  add(axe, sweep([[LENGTH - 0.17, -0.5, 0], [LENGTH - 0.03, -0.26, 0], [LENGTH + 0.02, 0, 0], [LENGTH - 0.03, 0.26, 0], [LENGTH - 0.17, 0.5, 0]], [0.012, 0.045, 0.066, 0.045, 0.012], { along: 44, around: 16, squash: 0.8 }), steel);
  add(axe, new THREE.BoxGeometry(0.16, 0.13, 0.13).translate(LENGTH + 0.01, 0, 0), gold);
  fuse(axe);
  fuse(hips);
  fuse(hat);

  // ─── Bits that fly ───
  interface Bit { p: THREE.Vector3; v: THREE.Vector3; spin: THREE.Vector3; r: THREE.Euler; size: number; life: number }
  const flying = (geometry: THREE.BufferGeometry, material: THREE.Material, count: number) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    scene.add(mesh);
    const bits: Bit[] = Array.from({ length: count }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), spin: new THREE.Vector3(), r: new THREE.Euler(), size: 0, life: 0 }));
    let next = 0;
    return {
      mesh,
      throw(n: number, from: THREE.Vector3, force: number, size: number) {
        for (let i = 0; i < n; i++) {
          const b = bits[next++ % count];
          b.p.copy(from).add(new THREE.Vector3(0, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5));
          b.v.set(-(0.5 + Math.random() * 2.2) * force, (0.4 + Math.random() * 2.8) * force, (Math.random() - 0.15) * 1.6 * force);
          b.spin.set(Math.random() * 14 - 7, Math.random() * 14 - 7, Math.random() * 14 - 7);
          b.size = size * (0.5 + Math.random());
          b.life = 1.1 + Math.random() * 0.7;
        }
      },
      move(dt: number) {
        bits.forEach((b, i) => {
          b.life -= dt;
          if (b.life > 0) {
            b.v.y -= 9 * dt;
            b.p.addScaledVector(b.v, dt);
            b.r.x += b.spin.x * dt;
            b.r.y += b.spin.y * dt;
            if (b.p.y < 0.05 && b.v.y < 0) { b.p.y = 0.05; b.v.multiplyScalar(0.45); b.v.y *= -0.8; b.spin.multiplyScalar(0.5); }
          }
          dummy.position.copy(b.p);
          dummy.rotation.copy(b.r);
          dummy.scale.setScalar(b.life > 0 ? b.size * clamp01(b.life * 4) : 0);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
        });
        mesh.instanceMatrix.needsUpdate = true;
      },
    };
  };
  const chips = flying(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: '#c9712b', roughness: 0.9, flatShading: true }), 70);
  const jewels = flying(gem, ice, 60);
  const quitter = createQuitter({ hat: shell, wood, steel });
  quitter.group.position.set(1.2, -1.42, 0.1);
  scene.add(quitter.group);

  // ─── Moving it ───
  let state: MineState = { progress: 0, mood: 'idle', hits: 0, smashes: 0, open: false };
  let first = true;
  let time = 0;
  let swingAt = -10;
  let big = false;
  let landed = true;
  let progress = 0;
  let flex = 0;
  let walk = 0;
  let shake = 0;
  let light = 0;
  let blinkAt = 2;
  let bounceAt = 3;
  let left = -1.6;
  const spot = new THREE.Vector3();
  const [S, T, E, dir, side3, axis] = Array.from({ length: 6 }, () => new THREE.Vector3());
  const basis = new THREE.Matrix4();

  /** Lays a bone from one point to another, with `inside` on its +y. */
  const lay = (bone: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3, inside: THREE.Vector3) => {
    const z = axis.copy(to).sub(from).normalize();
    const y = inside.clone().addScaledVector(z, -inside.dot(z)).normalize();
    basis.makeBasis(side3.crossVectors(y, z), y, z);
    bone.quaternion.setFromRotationMatrix(basis);
    bone.position.copy(from);
  };
  /** Bends a two-bone limb from S to T, its joint out towards `pole`. Returns how bent it is, 0 to 1. */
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

  function pose(dt: number) {
    time += dt;
    const jump = first;
    first = false;
    const settle = jump ? 1 : 1 - Math.exp(-dt * 6);
    const since = options.freeze ?? time - swingAt;
    const { mood, open } = state;

    if (!landed && since >= HIT) {
      landed = true;
      shake = big ? 1 : 0.4;
      const at = spot.set(brock.position.x + REACH - 0.05, 1.45, 0.45);
      chips.throw(big ? 40 : 14, at, big ? 1.5 : 1, 0.055);
      if (open || state.progress > 0.55) jewels.throw(open ? 9 : 3, at, 1.1, 0.12);
    }
    if (landed) progress += (state.progress - progress) * settle;
    const faceAt = mix(FACE[0], FACE[1], progress);
    plug.position.x = faceAt;
    plug.visible = !open;
    cracks.opacity = clamp01((progress - 0.25) * 1.5) * (0.65 + 0.35 * Math.sin(time * 3));
    const aim = (open ? VEIN : faceAt) - REACH;
    const step = (aim - brock.position.x) * (jump ? 1 : 1 - Math.exp(-dt * 4.5));
    brock.position.x += step;

    // Him: a swing, or a flex, or getting his breath
    flex += ((mood === 'flex' ? 1 : 0) - flex) * (jump ? 1 : 1 - Math.exp(-dt * 11));
    const swing = since < SWING ? swinging(since) : REST;
    const p = between(swing, FLEX, flex);
    const breath = Math.sin(time * 2.1);
    const pumping = flex * Math.sin(time * 9);
    const pump = 0.94 + progress * 0.16 + (open ? 0.12 : 0) + flex * 0.1;
    torso.position.set(-0.02 + p.lean * 0.12, HIP - p.dip + breath * 0.006 + flex * Math.abs(Math.sin(time * 4.5)) * 0.03, 0);
    torso.rotation.set(p.lean, p.yaw + pumping * 0.05, 0);
    torso.scale.set(1 + (pump - 1) * 0.35, 1, 1 + (pump - 1) * 0.35 + breath * 0.008);
    torso.updateMatrixWorld(true);

    if (time > bounceAt + 1.1) bounceAt = time + 3 + Math.random() * 4;
    const beat = time > bounceAt || flex > 0.5 ? Math.sin((time - bounceAt) * 17) : 0;
    for (const { side, m } of pecs) {
      const up = Math.max(0, beat * side);
      m.scale.set(pump, pump * (1 - up * 0.1), pump * (1 + up * 0.22));
      m.position.y = 0.62 + up * 0.022;
    }

    const [ax, ay] = [Math.cos(p.a), Math.sin(p.a)];
    const shiver = shake * Math.sin(time * 70) * 0.03;
    axe.position.set(p.x, p.y, p.z);
    axe.rotation.set(0, 0.1 * (1 - flex), p.a + shiver);
    for (const arm of arms) {
      S.set(arm.side * 0.48 * (1 + (pump - 1) * 0.5), 0.76, -0.03).applyMatrix4(torso.matrix);
      // His near hand is higher up the handle. The far one lets go to flex.
      const grip = arm.side < 0 ? p.grip : 0;
      T.set(p.x + ax * grip, p.y + ay * grip, p.z - 0.1 * grip);
      if (arm.side > 0) T.lerp(spot.set(S.x + 0.3, S.y + 0.42 + pumping * 0.03, S.z + 0.12), p.free);
      const pole = arm.side < 0 ? spot.set(-0.75, -0.55 - 0.1 * flex, 0.5) : spot.set(0.35 + flex, -0.7 + flex * 0.2, -0.5 + flex * 0.2);
      const bent = reach(arm.upper, arm.fore, UPPER, FORE, pole.clone());
      const bulge = pump * (0.86 + bent * 0.75);
      arm.bicep.scale.set(bulge, bulge * (1 + flex * 0.12 + Math.max(0, pumping) * 0.08), 1 + bent * 0.1);
      arm.delt.scale.setScalar(pump);
      arm.fist.position.copy(T);
      if (arm.side > 0 && p.free > 0.5) arm.fist.quaternion.copy(arm.fore.quaternion);
      else arm.fist.quaternion.copy(axe.quaternion);
    }
    for (const leg of legs) {
      S.set(leg.side * 0.115, -0.1, 0).applyMatrix4(torso.matrix);
      T.set(leg.foot.x, 0.14, leg.foot.z);
      reach(leg.thigh, leg.shin, SHIN, SHIN, spot.set(0.9, 0.1, 0.4).clone());
    }

    head.position.copy(neck).applyMatrix4(torso.matrix);
    head.position.y += 0.16;
    head.rotation.set(0.05 + p.lean * 0.35 - flex * 0.1, mix(0.62, 0.05, flex) + Math.sin(time * 0.7) * 0.06, pumping * 0.04);
    if (time > blinkAt + 0.14) blinkAt = time + 1.6 + Math.random() * 3;
    const shut = time > blinkAt ? 1 : 0;
    const strain = since < HIT + 0.1 ? 1 : 0;
    for (const { pupil, lid } of eyes) {
      pupil.position.x = mix(0.012, 0, flex);
      lid.position.y = 0.032 - shut * 0.028 - strain * 0.008;
      lid.scale.y = 0.028 + shut * 0.016;
    }
    for (const { side, m } of brows) {
      m.position.y = 0.09 + flex * (side > 0 ? 0.035 + pumping * 0.012 : 0.004) - strain * 0.012;
      m.rotation.z = side * (0.12 + strain * 0.25 - flex * 0.2);
    }
    grin.scale.set(1 + flex * 0.12, 0.8 + flex * 0.55 + strain * 0.35, 1);

    // The mine
    chips.move(dt);
    jewels.move(dt);
    shake *= Math.exp(-dt * 7);
    camera.position.x = VIEW.x + Math.sin(time * 61) * shake * 0.05;
    camera.position.y = VIEW.y + 0.25 + Math.sin(time * 53) * shake * 0.06;
    light += ((open ? 1 : 0) - light) * settle;
    glow.intensity = 1.5 + progress * 5 + light * 3 + Math.sin(time * 4) * light * 1.5;
    glow.position.x = mix(VEIN - 0.1, 1.6, light);
    // Blue light on warm skin comes out green, so it whitens as the diamonds pour in.
    glow.color.set('#4fe0ff').lerp(DAZZLE, light);
    ice.emissiveIntensity = 0.3 + light * 0.3 + Math.sin(time * 2.4) * 0.05;
    lamp.intensity = 4.5 + Math.sin(time * 9) * 0.5 + Math.sin(time * 23) * 0.3;
    lantern.rotation.z = Math.sin(time * 1.6) * 0.06 + shake * Math.sin(time * 14) * 0.2;
    for (const s of glints) {
      const shine = Math.max(0, Math.sin(time * 1.7 + s.userData.at)) ** 6 * (1 + light * 0.7);
      s.scale.setScalar(0.02 + shine * 0.75);
      s.material.rotation = time * 0.4 + s.userData.at;
    }

    // Below, someone has had enough: he walks off, and starts again from the end once he's gone.
    if (!open) walk += dt * 0.2;
    const from = VEIN - 1.0;
    const span = from - (left - 0.7);
    quitter.update(time, walk, open);
    quitter.group.position.x = from - (walk % span);
  }

  let frame = 0;
  let last = 0;
  let gone = false;
  const draw = () => { if (!gone) renderer.render(scene, camera); };
  /** Everything where it's heading, for a still. */
  const rest = () => { first = true; time = 2.05; blinkAt = 9; bounceAt = 9; landed = true; walk = 0.55; pose(0); draw(); };
  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    // Half the frames are plenty while he's only breathing.
    const calm = state.mood === 'idle' && !state.open && time - swingAt > 1.8;
    if (calm && now - last < 30) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    pose(dt);
    draw();
  };
  const holding = options.still || options.freeze !== undefined;
  walk = 0.3;
  if (!holding) frame = requestAnimationFrame((now) => { last = now; loop(now); });

  return {
    setState(next) {
      const was = state;
      state = next;
      if (!first && (next.hits !== was.hits || next.smashes !== was.smashes)) {
        big = next.smashes !== was.smashes;
        // Straight into the next swing, if he's still coming out of the last.
        swingAt = time;
        landed = false;
      }
      if (next.open && !was.open && !first && !holding) {
        shake = 1.6;
        const at = new THREE.Vector3(VEIN - 0.3, 1.6, 0.4);
        chips.throw(60, at, 2, 0.09);
        jewels.throw(50, at, 2.1, 0.17);
      }
      if (holding) rest();
    },
    locate() {
      spot.set((state.open ? VEIN : mix(FACE[0], FACE[1], progress)) + 0.02, 1.45, 0.45).project(camera);
      return { x: (spot.x + 1) / 2, y: (1 - spot.y) / 2 };
    },
    resize(width, height) {
      if (!width || !height) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height, false);
      // Wide, he has the left of the picture, and the diamonds run on behind the reels. The camera
      // stays square in front of him: only what it can see is moved over.
      const middle = Math.min(0.5, (VIEW.w / VIEW.h) * (height / width) * 0.5);
      const full = width * Math.max(middle, 1 - middle) * 2;
      const tall = 2 * Math.atan(Math.max(VIEW.h, (VIEW.w * height) / width) / 2 / 15);
      camera.fov = THREE.MathUtils.radToDeg(tall);
      camera.aspect = full / height;
      camera.position.set(VIEW.x, VIEW.y + 0.25, 15.6);
      camera.lookAt(VIEW.x, VIEW.y, 0);
      camera.setViewOffset(full, height, full / 2 - width * middle, 0, width, height);
      left = VIEW.x - (VIEW.h * width * middle) / height;
      if (holding) rest();
    },
    dispose() {
      gone = true;
      cancelAnimationFrame(frame);
      const shared = new Set<{ dispose(): void }>([earthMap, crackMap, glintMap, env, gem]);
      scene.traverse((o) => {
        if (o instanceof THREE.Sprite) shared.add(o.material);
        if (!(o instanceof THREE.Mesh)) return;
        if (o instanceof THREE.InstancedMesh) shared.add(o);
        shared.add(o.geometry as THREE.BufferGeometry);
        for (const m of Array.isArray(o.material) ? o.material : [o.material]) shared.add(m as THREE.Material);
      });
      key.shadow.map?.dispose();
      for (const s of shared) s.dispose();
      depths.removeFromParent();
      renderer.dispose();
    },
  };
}
