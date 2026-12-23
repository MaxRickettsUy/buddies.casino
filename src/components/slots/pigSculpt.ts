import * as THREE from 'three';
import { lathe, sweep } from '../fizzbeard/sculpt.ts';

const { abs, exp, sin, cos, PI } = Math;
const bell = (x: number, y = 0) => exp(-x*x - y*y);

// Work in the local coordinates of each piece. Paint colour and soft contact
// shadows while shaping the vertices, so the shading moves with the sculpture.
export function sculpt(g: THREE.BufferGeometry, shape: (p: THREE.Vector3, c: THREE.Color) => void) {
  const positions = g.getAttribute('position');
  const colors = new Float32Array(positions.count * 3);
  const p = new THREE.Vector3(), c = new THREE.Color();
  let changed = false;
  for (let i = 0; i < positions.count; i++) {
    shape(p.fromBufferAttribute(positions, i), c.set(0xffffff));
    if (p.x !== positions.getX(i) || p.y !== positions.getY(i) || p.z !== positions.getZ(i)) {
      changed = true;
      positions.setXYZ(i, p.x, p.y, p.z);
    }
    c.toArray(colors, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  // Colour-only passes keep the averaged normals along the seams of sweeps.
  if (changed) g.computeVertexNormals();
  return g;
}

// Broad cheeks and a short bridge let the eyes sit flush in the face.
export function cheeks(chef: boolean) {
  const blush = new THREE.Color('#ff6374'), shade = new THREE.Color('#d34f58');
  return sculpt(new THREE.SphereGeometry(1, 96, 64), (p, color) => {
    const { x, y, z } = p;
    const a = abs(x), front = Math.max(0, z);
    const apple = bell((a-0.64)/0.26, (y+0.16)/0.19);
    const jaw = bell((y+0.34)/0.5);
    const muzzle = bell(x/0.39, (y+0.07)/0.31);
    p.x *= 98 + jaw*(chef ? 13 : 8);
    p.y *= chef ? 95 : 91;
    p.z *= 88 + 7*apple + 6*jaw + 9*muzzle;
    color.set(chef ? '#ffae98' : '#ffbbad')
      .lerp(blush, apple*0.94)
      .lerp(shade, front*(0.78*muzzle + 0.25*bell((a-0.44)/0.18, (y-0.2)/0.19)))
      .multiplyScalar(1 - 0.43*bell((y+1)/0.23) - (chef ? 0.45*bell((y-0.68)/0.13) : 0));
  });
}

// A single rounded button with two small, shallow dimples.
export function snout() {
  const profile: [number,number][] = [[36,-9],[39,-5],[40,1],[40,6],[39,10],[37,13],[34,15]];
  for (let r = 33; r >= 0; r--) profile.push([r, 20 - 0.004*r*r]);
  const inner = new THREE.Color('#8b3546'), light = new THREE.Color('#ffb4ac');
  return sculpt(lathe(profile, 88).rotateX(PI/2), (p, color) => {
    p.y *= 0.68;
    const d = Math.hypot((abs(p.x)-13)/6.5, p.y/9.1);
    color.set('#ff8189').lerp(light, 0.53*bell((p.z-14)/3));
    if (p.z > 15) {
      p.z += 0.65*bell((d-1.22)/0.22) - 4.8/(1+d**8);
      color.lerp(inner, 1/(1+(d/1.04)**12));
    }
  });
}

export function foldedEar() {
  const rim = new THREE.Color('#ffbba7'), inner = new THREE.Color('#e65666');
  return sculpt(new THREE.SphereGeometry(1, 56, 36), (p, color) => {
    const { x, y, z } = p;
    const cup = bell(x/0.74, (y+0.04)/0.78);
    p.x = 38*x*(1-0.37*y) + 15*y;
    p.y = 44*y;
    p.z = 17*z + 13*y*y - (z > 0 ? 24*cup*z : 0);
    color.set('#ff9c96').lerp(rim, bell((z-0.53)/0.16))
      .lerp(inner, THREE.MathUtils.smoothstep(z,0.57,0.86));
  });
}

export function toquePuffs() {
  return sculpt(new THREE.SphereGeometry(1, 144, 48), (p, color) => {
    const { x, y, z } = p;
    const a = Math.atan2(x, z);
    const pleat = 14*a + 0.8*sin(5*a + y) + 1.3*y;
    const gather = (1 - cos(pleat))/2;
    const fold = gather**3 * (1 - y*y);
    const r = 92 + 4*sin(5*a) - 15*fold;
    p.set(r*x - 5*y, 76 + 41*y + 4*sin(a*5) - fold*4, r*z);
    color.multiplyScalar(1 - 0.6*fold - 0.3*bell((y+0.65)/0.26));
  });
}

export function jacket() {
  const linen = sweep([[0,-300,0],[0,-72,0],[8,51,0],[-14,150,0],[-24,216,0]], [170,181,183,155,96],
    { squash: 0.86, cap: 0.08, along: 96, around: 124 });
  // Use one weave across the garment regardless of the path length.
  const uv = linen.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i)/480, uv.getY(i)/480);
  const warmShadow = new THREE.Color('#ac5741');
  return sculpt(linen, (p, color) => {
    const { x, y, z } = p;
    // Pleats fan down from the apron knot. Shorter creases bunch over the sash.
    const a = Math.atan2(x, z);
    const folds = sin(17*a + y*0.018) + 0.55*sin(29*a + y*0.036);
    const drape = THREE.MathUtils.smoothstep(-y, 10, 140);
    const wrinkle = sin(y*0.21 - a*3) * bell((y - 25)/48, (a+0.65)/0.75);
    const r = 1 + 0.039*folds*drape + 0.027*wrinkle;
    p.x *= r;
    p.z *= r;
    const shade = 0.55*bell((y+18)/21) + 0.63*bell((x+30)/120,(y-98)/77)
      + 0.45*bell((x-97)/54,(y-177)/66) + 0.58*bell((x-100)/115,(y+99)/105);
    color.set('#fff5e7').lerp(warmShadow, Math.min(0.86,shade))
      .multiplyScalar((1 + folds*drape*0.19 + 0.19*wrinkle) * Math.max(0.44, 1-0.6*shade));
  });
}

// Drape a triangular napkin around the neck. Measure the checks before the
// folds so they bend with the cloth and stay square at the point.
export function napkin() {
  const g = new THREE.PlaneGeometry(2, 1, 72, 36);
  const uv = g.getAttribute('uv');
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), t = pos.getY(i) + 0.5;
    uv.setXY(i, (x*132 + 12*t)/26, t*(20 + 83*(1-abs(x)))/26);
  }
  return sculpt(g, (p, color) => {
    const x = p.x, t = p.y + 0.5;
    const a = 1.64*x - 0.23;
    const h = (1-t)*(23 + 84*(1-Math.hypot(x,0.065)));
    const fold = 4*sin(13*x + 0.06*h) + 2*cos(23*x - 0.01*h);
    const rolled = 4*cos(0.44*h) * bell(h/22);
    const radius = 80 + fold + rolled - 0.18*h;
    p.set(radius*sin(a), -76 + 35*x*x - h, radius*cos(a) + 0.12*h);
    color.multiplyScalar((1 - 0.62*bell(h/11)) * (0.84 + 0.032*fold + 0.045*rolled));
  });
}
