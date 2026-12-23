import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SMALL_BREWS } from '../../../shared/fizzbeard.ts';
import { createBall } from './ball.ts';
import { SHELF, SMALL, type ShelfState } from './Shelf.tsx';

/** The minor and mini balls on Fizzbeard's shelf (Shelf.tsx), in the same glass as his own. */

export interface ShelfScene {
  setState(s: ShelfState): void;
  resize(width: number, height: number): void;
  dispose(): void;
}

export function createShelfScene(canvas: HTMLCanvasElement, still = false): ShelfScene {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pmrem.fromScene(room, 0.03);
  room.dispose();
  pmrem.dispose();
  scene.environment = env.texture;
  scene.environmentIntensity = 0.42;
  const key = new THREE.DirectionalLight('#ffe2b8', 2.7);
  key.position.set(-3.4, 5.2, 6);
  scene.add(key);

  // Flat on, so the shelf's measurements are the picture's, but tipped a little to see the brew's top.
  const camera = new THREE.OrthographicCamera(-SHELF.width / 2, SHELF.width / 2, SHELF.height / 2, -SHELF.height / 2, 1, 20);
  const middle = new THREE.Vector3(SHELF.width / 2, SHELF.height / 2, 0);
  camera.position.copy(middle).add(new THREE.Vector3(0, 1.1, 10));
  camera.lookAt(middle);

  const balls = SMALL.map((kind) => {
    const { x, r } = SHELF[kind];
    const model = createBall({ bubbles: 22, froth: 170 });
    model.group.position.set(x, r, 0);
    model.group.scale.setScalar(r);
    scene.add(model.group);
    return { kind, model };
  });

  let state: ShelfState | null = null;
  let first = true;
  let time = 0;
  const pose = (dt: number) => {
    if (!state) return;
    time += dt;
    for (const [i, { kind, model }] of balls.entries())
      model.update({ dt, time: time + i * 7.3, jump: first, fill: state.fill[kind], brew: SMALL_BREWS[kind], push: Math.sin(time * 0.9 + i * 2) * 0.35, rattling: state.spilling[kind], spilling: state.spilling[kind] });
    first = false;
    renderer.render(scene, camera);
  };
  const rest = () => { first = true; time = 1.7; pose(0); };

  let frame = 0;
  let last = 0;
  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    const calm = !!state && balls.every(({ kind, model }) => !state!.spilling[kind] && model.calm(state!.fill[kind]));
    if (calm && now - last < 30) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    pose(dt);
  };
  if (!still) frame = requestAnimationFrame((now) => { last = now; loop(now); });

  return {
    setState(next) {
      for (const { kind, model } of balls) if (state && next.splash[kind] !== state.splash[kind]) model.knock();
      state = next;
      if (still) rest();
    },
    resize(width, height) {
      if (!width || !height) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height, false);
      if (still) rest();
    },
    dispose() {
      cancelAnimationFrame(frame);
      const shared = new Set<{ dispose(): void }>([env]);
      scene.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        if (o instanceof THREE.InstancedMesh) shared.add(o);
        shared.add(o.geometry as THREE.BufferGeometry);
        shared.add(o.material as THREE.Material);
      });
      for (const s of shared) s.dispose();
      renderer.dispose();
    },
  };
}
