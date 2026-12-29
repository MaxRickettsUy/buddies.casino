import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Dice } from '../../../shared/craps.ts';
import { GLASS_ALPHA } from '../fizzbeard/brew.ts';
import { DOME, FACES, HALF, POPS, type Throw, lengthOf, poseAt, resting, throwFor } from './dicePhysics.ts';
import { createSign } from './sign.ts';

/**
 * The bubble craps machine in three.js: a glass drum on a round base, a green canopy dripping over
 * its top, the neon over that, and two dice inside, thrown by the floor (dicePhysics.ts). It draws
 * only while something moves.
 */

export interface DomeScene {
  /** Throws the dice from where they lie to land on these. */
  roll(dice: Dice, on: { knock: (hard: number) => void; landed: () => void }): void;
  /** Straight to the end of a throw, without the rest of its knocks. */
  finish(): void;
  /** The neon, for a win. */
  celebrate(): void;
  resize(width: number, height: number): void;
  dispose(): void;
}

/** What each pip layout puts where, in steps from the middle of a face. */
const PIPS: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [[-1, 1], [1, -1]],
  3: [[-1, 1], [0, 0], [1, -1]],
  4: [[-1, 1], [1, 1], [-1, -1], [1, -1]],
  5: [[-1, 1], [1, 1], [0, 0], [-1, -1], [1, -1]],
  6: [[-1, 1], [-1, 0], [-1, -1], [1, 1], [1, 0], [1, -1]],
};

function pipGeometry() {
  const facing = new THREE.Vector3(0, 0, 1);
  const spin = new THREE.Quaternion();
  return mergeGeometries(
    FACES.flatMap(({ face, normal }) =>
      PIPS[face].map(([x, y]) => {
        const pip = new THREE.CircleGeometry(HALF * 0.185, 24);
        pip.translate(x * HALF * 0.5, y * HALF * 0.5, HALF + 0.002);
        pip.applyQuaternion(spin.setFromUnitVectors(facing, new THREE.Vector3(...normal)));
        return pip;
      }),
    ),
  );
}

/** The canopy: a rounded cap whose hem runs down in drips, long and short, all the way round. */
function canopyGeometry() {
  const around = 260;
  const down = 26;
  const drips = [0.62, 0.3, 0.5, 0.22, 0.7, 0.36, 0.56, 0.26, 0.48, 0.66, 0.3, 0.54, 0.24, 0.6, 0.34, 0.5];
  const at: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= around; i++) {
    // Joined up at the back.
    const turn = (i / around + 0.5) * Math.PI * 2;
    const along = (i / around) * drips.length;
    const drip = Math.floor(along) % drips.length;
    const across = (along % 1) * 2 - 1;
    const hem = 0.1 + drips[drip] * Math.sqrt(Math.max(0, 1 - Math.abs(across) ** 2.4));
    for (let j = 0; j <= down; j++) {
      const v = j / down;
      // Over the top and round the shoulder in the first 60%, then straight down to the hem.
      const bend = Math.min(1, v / 0.6) * (Math.PI / 2);
      const radius = 2.02 * Math.sin(bend) ** 0.62;
      const y = 0.62 * Math.cos(bend) ** 0.8 - (Math.max(0, v - 0.6) / 0.4) * (0.26 + hem);
      // The hem curls in a little, so it reads as thick.
      const r = radius - (v > 0.94 ? (v - 0.94) * 1.1 : 0);
      at.push(Math.sin(turn) * r, y, Math.cos(turn) * r);
      if (i < around && j < down) {
        const k = i * (down + 1) + j;
        index.push(k, k + 1, k + down + 1, k + 1, k + down + 2, k + down + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** A soft round glow, to add over what's behind it. */
function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  fade.addColorStop(0, 'rgb(255 255 255 / 0.8)');
  fade.addColorStop(0.4, 'rgb(255 255 255 / 0.22)');
  fade.addColorStop(1, 'rgb(255 255 255 / 0)');
  g.fillStyle = fade;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

/** What the camera takes in: the whole machine, or the dice, from higher up so their tops show. */
const WHOLE = { middle: 2.68, tall: 8.9, wide: 6.5, lift: 0.3 };
const CLOSE = { middle: 1.0, tall: 3.5, wide: 3.7, lift: 0.62 };
/** The same on a phone held upright: the whole tube, from low enough that the canopy doesn't hide a flying die. */
const CLOSE_TALL = { middle: 1.35, tall: 3.5, wide: 4.3, lift: 0.4 };
/** The lobby's picture: the glass and the dice flying in it, from the drips of the canopy to the ring of light. */
const PORTRAIT = { middle: 1.22, tall: 5, wide: 5.8, lift: 0.33 };
const FOV = 26;
/** How long the camera stays on the dice once they've landed. */
const HOLD = 2;
const PARTY = 1.9;

export function createDomeScene(canvas: HTMLCanvasElement, { dice: first, still = false, portrait = false }: { dice: Dice; still?: boolean; portrait?: boolean }): DomeScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 1, 300);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.03);
  room.dispose();
  pmrem.dispose();
  scene.environment = env.texture;
  scene.environmentIntensity = 0.38;

  const put = (geometry: THREE.BufferGeometry, material: THREE.Material, y = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = y;
    scene.add(mesh);
    return mesh;
  };
  const dark = new THREE.MeshStandardMaterial({ color: '#1c1b20', roughness: 0.42, metalness: 0.35 });
  const lit = (color: string, strength: number) => new THREE.MeshStandardMaterial({ color: '#000', emissive: color, emissiveIntensity: strength });

  // ─── The base, its ring of light and the felt ───
  const profile = [[0, -1.5], [1.55, -1.5], [1.62, -1.42], [1.5, -1.15], [1.75, -1.02], [2.42, -0.86], [2.62, -0.68], [2.64, -0.56], [2.55, -0.36], [2.2, -0.12], [1.85, 0.02], [1.72, 0.05], [1.63, 0.03], [1.62, -0.1]];
  put(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 96), dark);
  put(new THREE.TorusGeometry(2.62, 0.055, 12, 120).rotateX(Math.PI / 2), lit('#ff0f05', 1.5), -0.62);
  const felt = put(new THREE.CylinderGeometry(1.6, 1.6, 0.1, 80), new THREE.MeshStandardMaterial({ color: '#12873a', roughness: 0.95 }), -0.05);
  felt.receiveShadow = true;

  // ─── The glass, its posts and the canopy ───
  const glass = new THREE.MeshPhysicalMaterial({ color: '#0b1012', roughness: 0.04, clearcoat: 1, transparent: true, depthWrite: false, side: THREE.DoubleSide, envMap: env.texture, envMapIntensity: 2.6 });
  glass.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', GLASS_ALPHA);
  };
  put(new THREE.CylinderGeometry(1.64, 1.64, DOME.height + 0.2, 96, 1, true), glass, DOME.height / 2 + 0.1).renderOrder = 2;
  for (const turn of [0.75, 2.4, 3.88, 5.53]) {
    const post = put(new THREE.CylinderGeometry(0.075, 0.075, DOME.height + 0.4, 16), dark, DOME.height / 2);
    post.position.x = Math.sin(turn) * 1.8;
    post.position.z = Math.cos(turn) * 1.8;
  }
  put(new THREE.CylinderGeometry(1.72, 1.72, 0.14, 64), dark, DOME.height + 0.12);
  put(canopyGeometry(), new THREE.MeshPhysicalMaterial({ color: '#0d6b41', roughness: 0.36, clearcoat: 0.5, clearcoatRoughness: 0.3, side: THREE.DoubleSide }), DOME.height + 0.12);

  // ─── The neck, the light bar and the neon ───
  put(new THREE.CylinderGeometry(0.95, 1.15, 0.7, 48), dark, DOME.height + 0.92);
  const bar = lit('#bfe4ff', 2.2);
  const barMesh = put(new THREE.CapsuleGeometry(0.1, 1.5, 8, 20).rotateZ(Math.PI / 2), bar, DOME.height + 1.06);
  barMesh.position.z = 1.2;
  const sign = createSign(dark);
  sign.group.position.set(0, DOME.height + 1.95, 0.75);
  sign.group.rotation.x = -0.06;
  scene.add(sign.group);
  const glowMap = glowTexture();
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color: '#ff3a1c', opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.scale.set(8.5, 4.2, 1);
  halo.position.set(0, DOME.height + 1.85, 0.2);
  scene.add(halo);
  halo.visible = sign.group.visible = !portrait;

  // ─── Light: a lamp in the canopy, the room, and what the neon throws ───
  const lamp = new THREE.SpotLight('#fff6e6', 62, 0, 0.62, 0.55);
  lamp.position.set(0.25, DOME.height + 0.9, 0.5);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.camera.near = 0.8;
  lamp.shadow.camera.far = 6;
  lamp.shadow.radius = 5;
  lamp.shadow.bias = -0.0006;
  const key = new THREE.DirectionalLight('#dfe9ff', 1.5);
  key.position.set(-3, 4.5, 7);
  const neonLight = new THREE.PointLight('#ff4a28', 14, 9);
  neonLight.position.set(0, DOME.height + 1.5, 2.2);
  scene.add(lamp, lamp.target, key, neonLight);

  // ─── The dice ───
  const ivory = new THREE.MeshPhysicalMaterial({ color: '#fbf8f1', roughness: 0.24, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  const ink = new THREE.MeshStandardMaterial({ color: '#0c0c0e', roughness: 0.35 });
  const body = new RoundedBoxGeometry(HALF * 2, HALF * 2, HALF * 2, 6, HALF * 0.27);
  const pips = pipGeometry();
  const models = [0, 1].map(() => {
    const die = new THREE.Group();
    const cube = new THREE.Mesh(body, ivory);
    cube.castShadow = cube.receiveShadow = true;
    die.add(cube, new THREE.Mesh(pips, ink));
    scene.add(die);
    return die;
  });

  const far = portrait ? PORTRAIT : WHOLE;
  const pose = resting(first);
  if (portrait) {
    // Caught in the air.
    pose[0].p.set(-0.5, 1.02, 0.45);
    pose[0].q.setFromEuler(new THREE.Euler(0.75, 0.5, 0.42));
    pose[1].p.set(0.52, 1.95, 0.1);
    pose[1].q.setFromEuler(new THREE.Euler(-0.5, 0.75, -0.5));
  }
  let flying: { path: Throw; began: number; knock: (hard: number) => void; landed: () => void; heard: number } | null = null;
  /** 0 is the whole machine, 1 the dice. */
  let zoom = 0;
  let holdUntil = 0;
  let partyFrom = -Infinity;
  let aspect = 1;
  const look = new THREE.Vector3();

  function draw() {
    models.forEach((m, i) => {
      m.position.copy(pose[i].p);
      m.quaternion.copy(pose[i].q);
    });
    const k = zoom * zoom * (3 - 2 * zoom);
    const mix = (of: 'middle' | 'tall' | 'wide' | 'lift') => far[of] + ((aspect < 0.8 ? CLOSE_TALL : CLOSE)[of] - far[of]) * k;
    const reach = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const away = Math.max(mix('tall') / 2, mix('wide') / 2 / aspect) / reach;
    look.set(0, mix('middle'), 0);
    camera.position.set(0, look.y + Math.sin(mix('lift')) * away, Math.cos(mix('lift')) * away);
    camera.lookAt(look);
    renderer.render(scene, camera);
  }

  let frame = 0;
  let last = 0;
  function tick(now: number) {
    frame = 0;
    const dt = Math.min(0.05, Math.max(0, now - last) / 1000);
    last = now;
    let busy = false;
    if (flying) {
      busy = true;
      const f = flying;
      const time = (now - f.began) / 1000;
      poseAt(f.path, time, pose);
      while (f.heard < f.path.knocks.length && f.path.knocks[f.heard].at <= time) f.knock(f.path.knocks[f.heard++].hard);
      // The floor kicks as it throws them.
      felt.position.y = -0.05 + POPS.reduce((y, { at }) => y + (time >= at && time < at + 0.16 ? Math.sin(((time - at) / 0.16) * Math.PI) * 0.09 : 0), 0);
      if (time >= lengthOf(f.path)) {
        flying = null;
        holdUntil = now + HOLD * 1000;
        f.landed();
      }
    }
    const aim = flying || now < holdUntil ? 1 : 0;
    if (zoom !== aim) zoom = aim ? Math.min(1, zoom + dt / 0.8) : Math.max(0, zoom - dt / 1.1);
    const party = (now - partyFrom) / 1000;
    const on = party < PARTY ? 1 + 0.75 * Math.max(0, Math.sin(party * 19)) * (1 - party / PARTY) : 1;
    sign.glow.value = on;
    bar.emissiveIntensity = 2.2 * on;
    neonLight.intensity = 14 * on;
    halo.material.opacity = 0.5 * on;
    draw();
    if (busy || flying || zoom !== aim || now < holdUntil || zoom > 0 || party < PARTY) wake();
  }
  function wake() {
    frame ||= requestAnimationFrame(tick);
  }
  const start = () => {
    last = performance.now();
    wake();
  };

  return {
    roll(dice, { knock, landed }) {
      const path = still ? null : throwFor(pose, dice);
      if (!path) {
        // Moving pictures are off, or nothing landed on these: they're simply there.
        resting(dice).forEach((rest, i) => { pose[i].p.copy(rest.p); pose[i].q.copy(rest.q); });
        flying = null;
        draw();
        landed();
        return;
      }
      flying = { path, began: performance.now(), knock, landed, heard: 0 };
      start();
    },
    finish() {
      if (!flying) return;
      poseAt(flying.path, Infinity, pose);
      felt.position.y = -0.05;
      flying = null;
      holdUntil = performance.now() + HOLD * 1000;
      start();
    },
    celebrate() {
      if (still) return;
      partyFrom = performance.now();
      start();
    },
    resize(width, height) {
      if (!width || !height) return;
      aspect = camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height, false);
      draw();
    },
    dispose() {
      cancelAnimationFrame(frame);
      const made = new Set<{ dispose(): void }>([env, glowMap, halo.material, lamp]);
      scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        made.add(o.geometry as THREE.BufferGeometry);
        made.add(o.material as THREE.Material);
      });
      for (const m of made) m.dispose();
      renderer.dispose();
    },
  };
}
