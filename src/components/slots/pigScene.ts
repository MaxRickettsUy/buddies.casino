import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { makeSaucepan } from './saucepan.ts';
import { makeTrough } from './trough.ts';
import { makePigs } from './pigModels.ts';
import type { Phase } from './reels.ts';

export interface PigState {
  phase: Phase;
  fill: number;
  night: boolean;
  ribs: boolean;
}

export function createPigScene(canvas: HTMLCanvasElement, state: () => PigState) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const room = new RoomEnvironment();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(room, 0.04);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.18;
  room.dispose();
  pmrem.dispose();
  const camera = new THREE.OrthographicCamera(0, 1, 0, -1, 1, 3000);
  camera.position.z = 1600;

  const key = new THREE.DirectionalLight('#fff4e8', 3.1);
  key.position.set(1550, 860, 860);
  key.target.position.set(800, -480, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(1536, 1024);
  Object.assign(key.shadow.camera, { left:-1120, right:1120, top:750, bottom:-860, near:100, far:2900 });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = 1.5;
  key.shadow.bias = -0.0004;
  key.shadow.radius = 3;
  const rim = new THREE.DirectionalLight('#ffce85', 5.5);
  rim.position.set(-5, 3, -6);
  const bounce = new THREE.HemisphereLight('#ffdcdf', '#ff7954', 0.29);
  const edge = new THREE.DirectionalLight('#ffdeb4', 4.3);
  edge.position.set(4, 2, -5);
  const soup = new THREE.DirectionalLight('#ff9c4e', 0.58);
  soup.position.set(1, -6, 2);
  scene.add(key, key.target, rim, bounce, edge, soup);
  const pigs = makePigs(scene);
  const trough = makeTrough(scene);
  const pan = makeSaucepan(scene, pigs.grip, trough.splash);

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let disposed = false;
  let frame = 0, last = 0, start = 0, phase: Phase | undefined;
  function draw(now: number) {
    const current = state();
    if (current.phase !== phase) {
      phase = current.phase;
      start = now;
    }
    last = now;
    rim.color.set(current.night ? '#bd8aff' : '#ffce85');
    const t = reduced.matches ? 0 : now / 1000;
    const since = reduced.matches ? 0 : (now-start) / 1000;
    pigs.pose(current, t, since);
    trough.pose(current, t, since);
    pan.pose(t);
    renderer.render(scene, camera);
  }
  function tick(now: number) {
    if (disposed || reduced.matches) return;
    const fps = phase === 'idle' ? 24 : 30;
    if (now - last >= 1000 / fps - 1) draw(now);
    frame = requestAnimationFrame(tick);
  }
  function refresh() {
    cancelAnimationFrame(frame);
    draw(performance.now());
    if (!reduced.matches) frame = requestAnimationFrame(tick);
  }
  reduced.addEventListener('change', refresh);

  return {
    resize(width: number, height: number) {
      const density = Math.min(1.2, canvas.clientWidth * window.devicePixelRatio / width);
      renderer.setSize(Math.round(width*density), Math.round(height*density), false);
      camera.right = width;
      camera.bottom = -height;
      camera.updateProjectionMatrix();
      pigs.layout(width === height);
      trough.layout(width === height);
      pan.layout(width === height);
      refresh();
    },
    update() {
      if (reduced.matches) refresh();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      reduced.removeEventListener('change', refresh);
      env.dispose();
      pigs.dispose();
      trough.dispose();
      pan.dispose();
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      scene.traverse(node => {
        if (node instanceof THREE.InstancedMesh) node.dispose();
        if (node instanceof THREE.Mesh) {
          geometries.add(node.geometry);
          materials.add(node.material);
        }
      });
      geometries.forEach(g => g.dispose());
      materials.forEach(m => m.dispose());
      key.shadow.dispose();
      renderer.dispose();
    },
  };
}
