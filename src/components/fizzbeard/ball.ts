import * as THREE from 'three';
import { GLASS_ALPHA, LIQUID_FRAGMENT, LIQUID_VERTEX } from './brew.ts';
import { type P3, lathe, sweep } from './sculpt.ts';

/**
 * A round bottle of brew: Fizzbeard's own (fizzScene.ts), and the small ones on his shelf
 * (shelfScene.ts). A unit sphere at its group's origin, its mouth at y = 1.28.
 */

export interface BallState {
  dt: number;
  time: number;
  /** Go straight there rather than move towards it. */
  jump: boolean;
  fill: number;
  brew: { hi: string; mid: string; lo: string };
  /** How hard it's being swayed. */
  push: number;
  rattling: boolean;
  spilling: boolean;
}

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const V = (p: P3) => new THREE.Vector3(...p);
const WHITE = new THREE.Color('#ffffff');

/** A number from 0 to 1 that's always the same for `i`. */
function dice(i: number, salt: number) {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/** `bubbles` in the brew, and blobs of `froth` when it runs over. */
export function createBall(options: { bubbles: number; froth: number }) {
  const ball = new THREE.Group();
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
  const BUBBLES = options.bubbles;
  const bubbleGlass = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.08, transparent: true, opacity: 0.5, envMapIntensity: 2.4, clearcoat: 1, depthWrite: false });
  const bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), bubbleGlass, BUBBLES);
  bubbles.renderOrder = 4;
  bubbles.frustumCulled = false;
  ball.add(bubbles);
  const seeds = Array.from({ length: BUBBLES }, (_, i) => ({ lon: ((i * 0.618) % 1) * 2.6 - 1.3, size: 0.012 + ((i * 0.37) % 1) ** 2 * 0.034, speed: 0.1 + ((i * 0.73) % 1) * 0.16, phase: (i * 0.291) % 1 }));

  // Running over: froth heaped on the neck and creeping down the glass
  const FROTH = options.froth;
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

  let level = 0.12;
  let ripple = 0;
  let spill = 0;
  const tilt = new THREE.Vector2();
  const tiltSpeed = new THREE.Vector2();
  const colours = { hi: new THREE.Color(), mid: new THREE.Color(), lo: new THREE.Color() };
  const target = new THREE.Color();
  const matrix = new THREE.Matrix4();
  const spot = new THREE.Vector3();
  const size = new THREE.Vector3();
  const noTurn = new THREE.Quaternion();

  function update({ dt, time, jump, fill, brew: to, push, rattling, spilling }: BallState) {
    const settle = jump ? 1 : 1 - Math.exp(-dt * 5);
    level += (fill - level) * settle;
    colours.hi.lerp(target.set(to.hi), settle);
    colours.mid.lerp(target.set(to.mid), settle);
    colours.lo.lerp(target.set(to.lo), settle);
    brew.uHi.value.copy(colours.hi);
    brew.uMid.value.copy(colours.mid);
    brew.uLo.value.copy(colours.lo);

    // The brew: a spring that's knocked by each drop and by being swayed.
    tiltSpeed.x += (-tilt.x * 55 - tiltSpeed.x * 2.4 + push) * dt;
    tiltSpeed.y += (-tilt.y * 48 - tiltSpeed.y * 2.4) * dt;
    if (rattling) tiltSpeed.x += (Math.random() - 0.5) * 60 * dt;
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
    ball.rotation.z = rattling ? Math.sin(time * 62) * 0.012 : 0;

    spill = spilling ? (jump ? 1.6 : Math.min(1.6, spill + dt * 1.25)) : 0;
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

  return {
    group: ball,
    tilt,
    colours,
    get level() { return level; },
    update,
    /** A drop has gone in. */
    knock() {
      tiltSpeed.x += 0.9;
      tiltSpeed.y -= 0.6;
      ripple = 0.035;
    },
    /** Nothing going on but the bubbles. */
    calm: (fill: number) => ripple < 0.004 && Math.abs(fill - level) < 0.004,
  };
}
