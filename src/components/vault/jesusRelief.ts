import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Point = [number, number, number];
const tau = Math.PI * 2;

// Model the casting as a convex face with the brow, eyes, cheekbones, nose
// and lips struck into it. The fine chased lines follow the same surface.
function relief(x: number, y: number) {
  const u = Math.abs(x);
  const mound = (cx: number, cy: number, w: number, h: number) =>
    Math.exp(-(((u-cx)/w)**2 + ((y-cy)/h)**2));
  return 2.4 + 5.8 * Math.sqrt(Math.max(0,1-(x/9)**2-((y-2)/13)**2))
    + .74*mound(3.1,3.9+.16*u,2.5,.8) - 1.1*mound(3.5,2,2.5,1.37)
    + .69*mound(3.36,1.74,1.55,.61) + .8*mound(4.95,-.38,2,1.6)
    - .46*mound(5.25,-3.4,1.3,2) + 1.8*mound(0,.1,1,3.8)
    + 2.4*mound(0,-2.18,1.06,1.13) + 1.18*mound(1.37,-2.57,.63,.7)
    - .37*mound(.94,-3.02,.45,.24) + 1.1*mound(0,-5.2,3.2,1.87)
    + .66*mound(.71,-5.13,.94,.34) + .78*mound(0,-5.93,1.64,.44)
    + 1.62*mound(0,-8.27,2.65,1.4);
}

// A swept, tapering lock. Fluting across its section cuts multiple strands
// into a single smooth curl and preserves a solid silhouette in profile.
function lock(points: T.Vector3[], width: number, grooves = 3) {
  const curve = new T.CatmullRomCurve3(points);
  const steps = Math.min(48,points.length * 8), sides = grooves * 12;
  const geo = new T.PlaneGeometry(1,1,sides,steps);
  const pos = geo.attributes.position;
  for (let i=0; i<=steps; i++) {
    const t = i/steps, p = curve.getPoint(t), v = curve.getTangent(t);
    const radius = width * (.025 + Math.sin(Math.PI * t**.81)**.64);
    const across = new T.Vector3(-v.y,v.x,0).normalize();
    const out = new T.Vector3().crossVectors(v,across);
    for (let j=0; j<=sides; j++) {
      const a = -tau*j/sides;
      const r = radius * (1 - .17*Math.cos(grooves*a + 1.5*t)**6);
      const q = p.clone().addScaledVector(across,r*Math.cos(a)).addScaledVector(out,r*Math.sin(a));
      pos.setXYZ(i*(sides+1)+j,q.x,q.y,q.z);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

export function jesusRelief(gold: T.Material, antique: T.Material) {
  const head = new T.Group();
  const satin = new T.MeshStandardMaterial({color:0xffbf60, metalness:.76, roughness:.46});
  const face = new T.SphereGeometry(1,224,160);
  const pos = face.attributes.position;
  for (let i=0; i<pos.count; i++) {
    const x = pos.getX(i)*9, y = pos.getY(i)*13+2;
    pos.setXYZ(i,x,y,pos.getZ(i) > 0 ? relief(x,y) : 2.4 + 3*pos.getZ(i));
  }
  face.computeVertexNormals();
  head.add(new T.Mesh(face,satin));

  const hair: T.BufferGeometry[] = [], lines: T.BufferGeometry[] = [];
  for (const s of [-1,1]) {
    function curl(w: number, ...path: Point[]) {
      hair.push(lock(path.map(([x,y,z]) => new T.Vector3(s*x,y,z)),w));
    }
    function chase(w: number, path: [number,number][], raised = false) {
      const curve = new T.SplineCurve(path.map(([x,y]) => new T.Vector2(s*x,y)));
      const points = curve.getPoints(24).map(({x,y}) => new T.Vector3(x,y,relief(x,y)));
      (raised ? hair : lines).push(lock(points,w,1));
    }
    chase(.32,[[.94,3.68],[2.3,3.99],[4.28,4.04],[6.52,3.39]]);
    chase(.16,[[1.49,1.57],[3.08,1.19],[4.66,1.43],[5.85,2.01]]);
    chase(.14,[[1.45,1.77],[3.22,2.08],[4.52,2.16],[5.4,1.99]],true);
    chase(.16,[[.47,-3.14],[1.06,-2.91],[1.64,-3.04]]);
    chase(.11,[[0,-5.63],[.84,-5.46],[2.31,-5.54]]);

    // Centre part, waves at the temples and the longer locks behind the jaw.
    curl(2.52,[.1,11,4],[4,12,3],[9,9,2],[10,2,2],[11,-5,1],[9,-11,1],[6,-13,1]);
    curl(2.35,[1,13,2],[7,10,2],[9,3,2],[7,-6,2],[4,-11,2],[.1,-14,2]);
    curl(2.08,[-.47,13,2],[.48,13.52,4],[4.2,13.07,3.6],[8.84,10,3],[10,6,2]);
    curl(1.92,[-.35,12,5.5],[3.6,13.1,4.7],[7.2,11.64,3.9],[10.83,6.4,2.8],[10,3,3]);
    curl(1.68,[-.33,10.5,6.22],[2.28,11.7,5.66],[5.4,9.93,5.45],[8.1,5.3,5],[7.89,1,4],[9.36,-3,4],[8,-8.1,4]);
    curl(1.41,[-.12,11.53,6.3],[2.56,9.73,6],[5.3,7.9,6],[7.15,4.58,5],[7.23,1.4,5]);
    curl(1.06,[.03,13.88,3.1],[.9,12,6],[.63,10.4,6.82],[2.84,8.77,6.7],[5.87,7.2,6]);
    curl(1.63,[9.5,7.5,3],[11,3,3],[10.2,-1,3.5],[12,-6,3],[11.6,-9,3],[13,-10,2]);
    curl(1.35,[8.4,2,4],[9,-2,4.1],[10.44,-6.48,4],[9.4,-10.5,3.5],[10.3,-12.4,3]);
    curl(1.16,[8,-1,4],[8.48,-6,4],[6.6,-10,3.7],[7.38,-13.3,2.52]);

    // Beard, forked at the chin, and the two swept ends of the moustache.
    curl(2.6,[6,-4,2],[4,-8,2],[2,-12,2],[.1,-15,2]);
    curl(.89,[7.06,.42,5],[6.14,-2.24,6],[4.92,-3.56,6.32],[5.76,-6.04,6.63],[5.7,-8.12,6]);
    curl(.72,[5.82,-2.36,6.3],[4.78,-3.38,6.9],[4.88,-5,6.7],[6,-7.08,6]);
    curl(1.58,[7.41,1.27,4.3],[6.58,-3,5],[7,-6.19,5.1],[5.45,-10,4.68],[5.8,-13.56,3.66]);
    curl(1.33,[6.42,-2.7,5.1],[5,-5.6,6.3],[5.64,-8,6],[3.7,-11.27,5],[3.47,-14.3,3.44]);
    curl(1.29,[4.25,-5.24,6],[3.58,-8.4,6.4],[2.67,-10,5.64],[2.24,-13.2,4],[.5,-15.2,2.2]);
    curl(1.12,[2.19,-6.23,6.42],[1.67,-8.38,7],[.9,-11,5.9],[1.07,-13.21,4],[.16,-14.7,3]);
    curl(.84,[.03,-6.54,7.65],[.62,-8.3,7.4],[.22,-10.19,6.7],[.7,-11.8,5.88]);
    curl(.94,[-.03,-3.91,9.12],[1.48,-4.16,8.86],[3.45,-5.15,7.56],[4.4,-7.19,6.92],[5.8,-8.2,6]);
    curl(.63,[.21,-3.66,8.96],[2.1,-3.72,8.21],[4.25,-4.84,7.25],[5.42,-6.74,6.86]);
  }
  head.add(new T.Mesh(mergeGeometries(hair),gold),new T.Mesh(mergeGeometries(lines),antique));
  return head;
}
