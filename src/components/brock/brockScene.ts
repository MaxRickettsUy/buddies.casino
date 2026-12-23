import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { type P3, bend, lathe } from '../fizzbeard/sculpt.ts';
import { HIT, REACH, createBrock } from './miner.ts';
import { crackTexture, earthTexture, glintTexture } from './textures.ts';

/**
 * Brock's mine in three.js, cut away from the side, with Brock (miner.ts) digging towards the
 * diamonds. Loaded on its own, the first time a machine is shown (Mine.tsx).
 *
 * The floor of the tunnel is y = 0, and the diamonds start at x = VEIN. The rock between is one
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

const VEIN = 2.72;
const FACE = [1.5, 2.5] as const;
/** The light off the diamonds once they're in the tunnel. */
const DAZZLE = new THREE.Color('#ffe9f4');
const CEILING = 3.12;
/** The part of the mine that always shows, whatever the canvas's shape: middle and size. */
const VIEW = { x: 1.02, y: 1.36, w: 3.6, h: 3.95 };

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export async function createMineScene(canvas: HTMLCanvasElement, options: MineOptions = {}): Promise<MineScene> {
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
  // Open at the diamonds' end
  const ground = new THREE.Shape(points([[-16, -5], [VEIN + 0.12, -5], [VEIN - 0.05, -2], [VEIN + 0.06, 0], [-15.5, 0], ...roof(CEILING, VEIN + 0.04, 0.06).reverse(), [VEIN - 0.04, 3.4], [VEIN, 8], [-16, 8]]));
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

  // ─── Brock ───
  const steel = new THREE.MeshPhysicalMaterial({ color: '#dfe9f5', metalness: 0.9, roughness: 0.24 });
  const brock = await createBrock({ gem, ice, wood, gold, steel });
  scene.add(brock.group);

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
  // ─── Moving it ───
  let state: MineState = { progress: 0, mood: 'idle', hits: 0, smashes: 0, open: false };
  let first = true;
  let time = 0;
  let swingAt = -10;
  let big = false;
  let landed = true;
  let progress = 0;
  let flex = 0;
  let shake = 0;
  let light = 0;
  const spot = new THREE.Vector3();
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
      const at = spot.set(brock.group.position.x + REACH - 0.05, 1.45, 0.45);
      chips.throw(big ? 40 : 14, at, big ? 1.5 : 1, 0.055);
      if (open || state.progress > 0.55) jewels.throw(open ? 9 : 3, at, 1.1, 0.12);
    }
    if (landed) progress += (state.progress - progress) * settle;
    const faceAt = mix(FACE[0], FACE[1], progress);
    plug.position.x = faceAt;
    plug.visible = !open;
    cracks.opacity = clamp01((progress - 0.25) * 1.5) * (0.65 + 0.35 * Math.sin(time * 3));
    const aim = (open ? VEIN : faceAt) - REACH;
    brock.group.position.x += (aim - brock.group.position.x) * (jump ? 1 : 1 - Math.exp(-dt * 4.5));

    // Him: a swing, or a flex, or getting his breath
    flex += ((mood === 'flex' ? 1 : 0) - flex) * (jump ? 1 : 1 - Math.exp(-dt * 11));
    brock.move({ time, since, flex, progress, open, shake });

    // The mine
    chips.move(dt);
    jewels.move(dt);
    shake *= Math.exp(-dt * 7);
    camera.position.x = VIEW.x + Math.sin(time * 61) * shake * 0.05;
    camera.position.y = VIEW.y + 0.25 + Math.sin(time * 53) * shake * 0.06;
    light += ((open ? 1 : 0) - light) * settle;
    glow.intensity = 1.5 + progress * 5 - light * 1.5 + Math.sin(time * 4) * light;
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
  }

  let frame = 0;
  let last = 0;
  let gone = false;
  const draw = () => { if (!gone) renderer.render(scene, camera); };
  /** Everything where it's heading, for a still. */
  const rest = () => { first = true; time = 2.05; landed = true; brock.calm(); pose(0); draw(); };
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
      brock.dispose();
      key.shadow.map?.dispose();
      for (const s of shared) s.dispose();
      depths.removeFromParent();
      renderer.dispose();
    },
  };
}
