import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** The few ways the shapes of Fizzbeard (fizzScene.ts) and Brock (../brock/miner.ts) are made: sweeping, turning on a lathe, and sticking things on. */

export type P3 = [number, number, number];

interface SweepOptions {
  /** Rings along the path, and points round each. */
  along?: number;
  around?: number;
  /** How deep it is towards `face`, against its width. */
  squash?: number;
  /** Which way its flat side looks; it must never run along the path. */
  face?: P3;
  /** Swells the surface in or out at `t` along and angle `a` round, as a fraction of its radius. */
  grooveAt?: (t: number, a: number) => number;
  ends?: 'round' | 'open';
  /** How much of each end is rounded off, of the whole length. Worked out from its width if left out. */
  cap?: number;
}

/** A smooth curve through evenly spaced numbers. */
function through(values: number[], t: number) {
  const at = Math.min(0.99999, Math.max(0, t)) * (values.length - 1);
  const i = Math.floor(at);
  const u = at - i;
  const [a, b, c, d] = [values[Math.max(0, i - 1)], values[i], values[i + 1], values[Math.min(values.length - 1, i + 2)]];
  return Math.max(0, 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3));
}

function framed(curve: THREE.Curve<THREE.Vector3>, t: number, face: THREE.Vector3) {
  const p = curve.getPoint(t);
  const tangent = curve.getTangent(t);
  const n = face.clone().addScaledVector(tangent, -face.dot(tangent)).normalize();
  return { p, tangent, n, b: new THREE.Vector3().crossVectors(tangent, n) };
}

const curveOf = (path: P3[]) => new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)), false, 'centripetal');

/** A shape drawn along a path, as thick at each point as `radii` says: locks of hair, sleeves, fingers, the hat. */
export function sweep(path: P3[], radii: number[], { along = 32, around = 24, squash = 1, face = [0, 0, 1], grooveAt, ends = 'round', cap }: SweepOptions = {}) {
  const curve = curveOf(path);
  const toward = new THREE.Vector3(...face);
  const length = curve.getLength();
  const position = new Float32Array((along + 1) * (around + 1) * 3);
  const uv = new Float32Array((along + 1) * (around + 1) * 2);
  const index: number[] = [];
  const point = new THREE.Vector3();
  const round = (s: number, r: number) => {
    const share = cap ?? Math.min(0.45, (r * 0.9) / length);
    return s >= share ? 1 : Math.sqrt(Math.max(0, 1 - (1 - s / share) ** 2));
  };
  const [startR, endR] = [through(radii, 0), through(radii, 1)];
  for (let i = 0; i <= along; i++) {
    // Rings bunch towards the ends, where the rounding needs them.
    const s = i / along;
    const t = ends === 'round' ? s - Math.sin(2 * Math.PI * s) * 0.09 : s;
    const { p, n, b } = framed(curve, t, toward);
    let r = through(radii, t);
    if (ends === 'round') r *= round(t, startR) * round(1 - t, endR);
    for (let j = 0; j <= around; j++) {
      const a = (j / around) * Math.PI * 2;
      const k = r * (1 + (grooveAt?.(t, a) ?? 0));
      point.copy(p).addScaledVector(n, Math.cos(a) * k * squash).addScaledVector(b, Math.sin(a) * k);
      const v = i * (around + 1) + j;
      point.toArray(position, v * 3);
      uv.set([(j / around) * Math.max(1, Math.round(startR * 14)), t * length * 2.4], v * 2);
      if (i < along && j < around) index.push(v, v + 1, v + around + 1, v + 1, v + around + 2, v + around + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  // The first and last points of a ring are the same place: shade them alike, so no seam shows.
  const normal = g.getAttribute('normal') as THREE.BufferAttribute;
  for (let i = 0; i <= along; i++) {
    const [v, w] = [i * (around + 1), i * (around + 1) + around];
    point.set(normal.getX(v) + normal.getX(w), normal.getY(v) + normal.getY(w), normal.getZ(v) + normal.getZ(w)).normalize();
    normal.setXYZ(v, point.x, point.y, point.z);
    normal.setXYZ(w, point.x, point.y, point.z);
  }
  return g;
}

/** Strands: `ridges` grooves, `deep` as a fraction of the radius, winding `twist` radians along the lock. */
export const groove = (ridges: number, deep: number, twist: number) => (t: number, a: number) =>
  deep * (Math.abs(Math.cos((a * ridges + twist * t * 2) / 2)) - 0.6) + deep * 0.3 * Math.cos(a * (ridges * 2 + 1) - twist * t);

export const lathe = (profile: [number, number][], around: number) => new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), around);

/** A puffy five-pointed star, facing +z. */
export function star(r: number, depth: number) {
  const s = new THREE.Shape();
  const points = Array.from({ length: 10 }, (_, i) => {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const d = i % 2 ? r * 0.5 : r;
    return new THREE.Vector2(Math.cos(a) * d, Math.sin(a) * d);
  });
  // Points rounded off, by cutting each corner with a curve through it.
  points.forEach((p, i) => {
    const before = points[(i + 9) % 10].clone().lerp(p, 0.78);
    const after = p.clone().lerp(points[(i + 1) % 10], 0.22);
    if (i) s.lineTo(before.x, before.y);
    else s.moveTo(before.x, before.y);
    s.quadraticCurveTo(p.x, p.y, after.x, after.y);
  });
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: depth * 0.9, bevelSize: r * 0.12, bevelSegments: 5, curveSegments: 6 }).translate(0, 0, -depth / 2);
}

/** Lays something flat on a swept shape, at `t` along it and angle `a` round from its face. */
export function on(o: THREE.Object3D, path: P3[], radii: number[], t: number, a: number, squash: number, turn: number, lift: number) {
  const { p, tangent, n, b } = framed(curveOf(path), t, new THREE.Vector3(0, 0, 1));
  const r = through(radii, t);
  const out = n.clone().multiplyScalar(Math.cos(a) / squash).addScaledVector(b, Math.sin(a)).normalize();
  o.position.copy(p).addScaledVector(n, Math.cos(a) * r * squash).addScaledVector(b, Math.sin(a) * r).addScaledVector(out, lift);
  const side = new THREE.Vector3().crossVectors(tangent, out).normalize();
  o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, new THREE.Vector3().crossVectors(out, side), out));
  o.rotateZ(turn);
}

/** Felted wool, as heights for a bump map. */
export function weave() {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  const image = g.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const thread = Math.sin((x * Math.PI) / 4) * ((y >> 3) % 2 ? 1 : -1) + Math.sin((y * Math.PI) / 4) * ((x >> 3) % 2 ? 1 : -1);
      const v = 128 + thread * 26 + (Math.random() - 0.5) * 60;
      image.data.set([v, v, v, 255], (y * size + x) * 4);
    }
  }
  g.putImageData(image, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

/** An eyeball's skin: the iris's four colours from the middle out, and bloodshot or not. The sphere's +z is a quarter of the way along. */
export function iris(rings: readonly [string, string, string, string], bloodshot = false) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fbf6ee';
  g.fillRect(0, 0, 1024, 512);
  const x = 256;
  const y = 256;
  g.strokeStyle = 'rgba(214,70,60,.38)';
  for (let i = 0; bloodshot && i < 26; i++) {
    const a = i * 2.4;
    g.lineWidth = 1 + (i % 3) * 0.6;
    g.beginPath();
    g.moveTo(x + Math.cos(a) * 190, y + Math.sin(a) * 190);
    g.quadraticCurveTo(x + Math.cos(a + 0.12) * 150, y + Math.sin(a + 0.12) * 150, x + Math.cos(a - 0.03) * (104 + (i % 4) * 9), y + Math.sin(a - 0.03) * (104 + (i % 4) * 9));
    g.stroke();
  }
  const ring = g.createRadialGradient(x, y, 18, x, y, 78);
  ring.addColorStop(0, rings[0]);
  ring.addColorStop(0.45, rings[1]);
  ring.addColorStop(0.82, rings[2]);
  ring.addColorStop(1, rings[3]);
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

/** Joins the shapes directly in a group that are made of the same stuff. */
export function fuse(group: THREE.Object3D) {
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
export function bend(g: THREE.BufferGeometry, move: (p: THREE.Vector3) => void) {
  const at = g.getAttribute('position') as THREE.BufferAttribute;
  const p = new THREE.Vector3();
  for (let i = 0; i < at.count; i++) {
    move(p.fromBufferAttribute(at, i));
    at.setXYZ(i, p.x, p.y, p.z);
  }
  g.computeVertexNormals();
}
