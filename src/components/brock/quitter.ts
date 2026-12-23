import * as THREE from 'three';
import { type P3, fuse, lathe, sweep } from '../fizzbeard/sculpt.ts';

/**
 * The other miner, in the tunnel under Brock's: one swing short of the diamonds, and on his way
 * home. He faces +z, and is turned to walk left. Small on screen, so he's simply made.
 */
export function createQuitter({ hat, wood, steel }: { hat: THREE.Material; wood: THREE.Material; steel: THREE.Material }) {
  const skin = new THREE.MeshPhysicalMaterial({ color: '#e0a57c', roughness: 0.6 });
  const shirt = new THREE.MeshStandardMaterial({ color: '#eef2f5', roughness: 0.9 });
  const trousers = new THREE.MeshStandardMaterial({ color: '#7d8a3c', roughness: 0.9 });
  const boots = new THREE.MeshStandardMaterial({ color: '#4a2c1a', roughness: 0.8 });
  const dark = new THREE.MeshStandardMaterial({ color: '#2a1a1a', roughness: 0.4 });
  const add = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material) => {
    const m = new THREE.Mesh(geometry, material);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const ball = (parent: THREE.Object3D, material: THREE.Material, at: P3, size: P3) => {
    const m = add(parent, new THREE.SphereGeometry(1, 18, 14), material);
    m.position.set(...at);
    m.scale.set(...size);
  };

  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);
  group.scale.setScalar(0.42);
  // Round shoulders, and a paunch
  add(body, sweep([[0, 0.86, 0], [0, 1.08, 0.05], [0, 1.34, 0.04], [0, 1.58, 0.16]], [0.2, 0.25, 0.22, 0.13], { along: 24, around: 28, squash: 0.85 }), shirt);
  add(body, sweep([[0, 0.72, 0], [0, 0.92, 0]], [0.17, 0.215], { along: 12, around: 24, squash: 0.85 }), trousers);
  const head = new THREE.Group();
  head.position.set(0, 1.68, 0.26);
  body.add(head);
  ball(head, skin, [0, 0, 0], [0.15, 0.175, 0.16]);
  ball(head, skin, [0, -0.02, 0.17], [0.045, 0.05, 0.06]);
  for (const side of [-1, 1]) {
    ball(head, dark, [side * 0.06, 0.02, 0.145], [0.018, 0.022, 0.015]);
    add(head, sweep([[side * 0.02, 0.075, 0.15], [side * 0.1, 0.05, 0.125]], [0.012, 0.012], { along: 6, around: 8 }), dark);
    ball(head, skin, [side * 0.15, -0.01, 0], [0.025, 0.045, 0.035]);
  }
  add(head, sweep([[-0.055, -0.115, 0.13], [0, -0.09, 0.15], [0.055, -0.115, 0.13]], [0.01, 0.013, 0.01], { along: 12, around: 8 }), dark);
  add(head, lathe([[0.25, 0.05], [0.255, 0.065], [0.18, 0.08], [0.165, 0.15], [0.09, 0.215], [0, 0.23]], 28), hat);
  fuse(head);

  const limb = (at: P3, parts: [P3[], number[], THREE.Material][]) => {
    const g = new THREE.Group();
    g.position.set(...at);
    body.add(g);
    for (const [path, radii, m] of parts) add(g, sweep(path, radii, { along: 14, around: 16 }), m);
    fuse(g);
    return g;
  };
  const legs = [-1, 1].map((side) => limb([side * 0.1, 0.8, 0], [
    [[[0, 0, 0], [0, -0.36, 0.04], [0, -0.7, 0]], [0.1, 0.085, 0.085], trousers],
    [[[0, -0.72, -0.05], [0, -0.75, 0.18]], [0.075, 0.07], boots],
  ]));
  const arms = [-1, 1].map((side) => limb([side * 0.2, 1.46, 0.1], [
    [[[0, 0, 0], [side * 0.05, -0.24, -0.02], [side * 0.04, -0.34, 0.02]], [0.075, 0.065, 0.06], shirt],
    [[[side * 0.04, -0.32, 0.01], [side * 0.03, -0.6, 0.08]], [0.042, 0.04], skin],
  ]));
  // His pickaxe drags behind him.
  const pick = new THREE.Group();
  pick.position.set(0.05, -0.6, 0.08);
  arms[1].add(pick);
  add(pick, sweep([[0, 0.05, 0.05], [0, -0.42, -0.95]], [0.03, 0.03], { along: 8, around: 10 }), wood);
  add(pick, sweep([[-0.34, -0.42, -0.82], [0, -0.42, -0.95], [0.34, -0.42, -0.82]], [0.01, 0.05, 0.01], { along: 20, around: 10, face: [0, 1, 0] }), steel);

  let turn = 0;
  return {
    group,
    /** `walk` is how far he's gone; `sorry` is him hearing what he's missed. */
    update(time: number, walk: number, sorry: boolean) {
      turn += ((sorry ? 1 : 0) - turn) * 0.12;
      const stride = Math.sin(walk * 17) * (1 - turn);
      group.rotation.y = -1.25 + turn * 2.3;
      body.position.y = Math.abs(Math.cos(walk * 17)) * 0.03 * (1 - turn) + turn * Math.abs(Math.sin(time * 7)) * 0.1;
      body.rotation.x = 0.16 * (1 - turn);
      head.rotation.x = 0.5 * (1 - turn) - turn * 0.2;
      legs.forEach((l, i) => (l.rotation.x = stride * (i ? 0.42 : -0.42)));
      // Hands on his head, once he's heard.
      arms[0].rotation.set(stride * 0.25 - turn * 2.7, 0, turn * -0.25);
      arms[1].rotation.set(stride * -0.1 - turn * 0.2, 0, 0);
    },
  };
}
