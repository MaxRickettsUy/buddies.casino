import * as T from 'three';
import { box, part } from './watchParts.ts';

/** What every Vault necklace shares: the curb chain, bail, numbered clasp and stone setting. */

/** The clasp's height above the pendant, and the bail's, where the pendant hangs. */
export const claspY = 214;
export const bailY = 42;

const tau = Math.PI * 2;
type Point = [number, number, number];

/** The metals a necklace is made in: its body, its polished trim, and the panels engraved on it. */
export interface Metals {
  body: T.Material;
  bright: T.Material;
  satin: [string, string, string];
  line: string;
  letters: string;
}

export function metal(color: number, roughness: number, metalness = .93) {
  return new T.MeshStandardMaterial({color, roughness, metalness});
}

export function copies(parent: T.Group, geometry: T.BufferGeometry, material: T.Material, placements: T.Matrix4[]) {
  const mesh = new T.InstancedMesh(geometry, material, placements.length);
  placements.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
  parent.add(mesh);
}

// A curb link twists at each crossing. Plane off the high points of the
// wire as on a diamond-cut chain, leaving flat, reflective faces.
export function curbChain(root: T.Group, gold: T.Material) {
  const loop = new T.CatmullRomCurve3(Array.from({length: 32}, (_, i) => {
    const a = tau*i/32;
    return new T.Vector3(5.4*Math.cos(a) + 1.1*Math.sin(a), 3.7*Math.sin(a), 1.65*Math.sin(2*a));
  }), true);
  const link = new T.TubeGeometry(loop, 80, 1.52, 16, true);
  const {position} = link.attributes;
  for (let i = 0; i < position.count; i++) {
    position.setZ(i, T.MathUtils.clamp(position.getZ(i), -2.51, 2.51));
    position.setY(i, T.MathUtils.clamp(position.getY(i), -4.88, 4.88));
  }
  link.computeVertexNormals();

  const matrices = [new T.Matrix4().makeTranslation(0,bailY,0)];
  const path = new T.CatmullRomCurve3([
    new T.Vector3(0,bailY,0), new T.Vector3(14,46,0), new T.Vector3(49,79,0),
    new T.Vector3(77,123,0), new T.Vector3(75,177,0), new T.Vector3(49,207,0),
    new T.Vector3(14,claspY,0),
  ]);
  const count = Math.round(path.getLength()/5.65);
  for (let i = 1; i <= count; i++) {
    const p = path.getPointAt(i/count);
    const tangent = path.getTangentAt(i/count);
    const angle = Math.atan2(tangent.y,tangent.x);
    for (const side of [-1,1]) {
      matrices.push(new T.Matrix4().makeRotationZ(side*angle).setPosition(side*p.x,p.y,0));
    }
  }
  copies(root, link, gold, matrices);
}

// A brilliant's crown has eight star facets, eight kites and sixteen
// upper girdle facets. The table shows the reflected pavilion underneath.
function brilliant() {
  const points: number[] = [];
  const ring = (a: number, r: number, z: number): Point => [r*Math.cos(a), r*Math.sin(a), z];
  const table = (i: number) => ring(i*tau/8, .55, .36);
  const star = (i: number) => ring((i+.5)*tau/8, .78, .255);
  const edge = (i: number) => ring(i*tau/16, 1, 0);
  for (let i=0; i<8; i++) {
    const t = table(i), s = star(i), e = edge(i*2);
    points.push(...t, ...s, ...table(i+1));
    points.push(...t, ...star(i-1), ...e, ...t, ...e, ...s);
    points.push(...s, ...e, ...edge(i*2+1), ...s, ...edge(i*2+1), ...edge(i*2+2));
    const mid = ring((i+.5)*tau/8, .51, .28);
    points.push(0,0,.21, ...t, ...mid, 0,0,.21, ...mid, ...table(i+1));
    points.push(...t, ...table(i+1), ...mid);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(points,3));
  geometry.computeVertexNormals();
  return geometry;
}

/** A stone's colours, in linear light: its shadows, the fire in them, its lit facets and its sparkle. */
interface Gem { deep: Point; fire: [Point, Point]; light: Point; flash: Point }
export const diamond: Gem = { deep: [.012,.018,.10], fire: [[.035,.32,1],[.44,.11,.96]], light: [.93,.97,1], flash: [1,1,1] };
export const sapphire: Gem = { deep: [.001,.002,.022], fire: [[.002,.03,.34],[.016,.008,.2]], light: [.012,.095,.66], flash: [.3,.46,.8] };

// Flash alternating bright and dark studio strips across the cuts as the
// stone turns. Slight dispersion at strip edges gives the facets their fire.
function gemMaterial({deep,fire,light,flash}: Gem) {
  return new T.ShaderMaterial({
    uniforms: {
      deep: {value: new T.Vector3(...deep)}, light: {value: new T.Vector3(...light)}, flash: {value: new T.Vector3(...flash)},
      fireA: {value: new T.Vector3(...fire[0])}, fireB: {value: new T.Vector3(...fire[1])},
    },
    vertexShader: `
      varying vec3 n, eye, local;
      void main() {
        vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.);
        n = normalMatrix * mat3(instanceMatrix) * normal;
        eye = -p.xyz;
        local = position;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      uniform vec3 deep, fireA, fireB, light, flash;
      varying vec3 n, eye, local;
      void main() {
        vec3 r = reflect(-normalize(eye), normalize(n));
        float strip = 12. * r.x + 7. * r.y + 5. * sin(4. * r.y - r.z);
        // Cool reflected color in the shadows, with white table highlights.
        float hue = .5 + .5 * sin(9. * r.x - 11. * r.y);
        vec3 fire = mix(fireA,fireB,hue);
        float glow = sin(strip + dot(local.xy, vec2(1.4,1.9)));
        vec3 color = mix(deep, fire, smoothstep(-1.,-.24,glow));
        color = mix(color, light, smoothstep(-.35,.65,glow));
        color += pow(max(0.,cos(16.*r.y - 7.*r.x)),12.) * 1.4 * flash;
        color += .62 * flash * smoothstep(.89,.985,length(local.xy));
        gl_FragColor = vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  });
}

// A few facets catch the strip light head-on. Move these highlights with
// the viewing angle, so a necklace at rest needs no animation loop.
function glints() {
  return new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `
      varying vec2 d;
      varying float intensity;
      void main() {
        vec3 facing = normalMatrix * normalize(mat3(instanceMatrix) * vec3(0.,0.,1.));
        vec3 center = instanceMatrix[3].xyz;
        float phase = dot(center.xy, vec2(2.7,5.3)) + dot(facing.xy, vec2(11.,8.));
        intensity = pow(max(0.,cos(phase)),28.) * smoothstep(.25,.88,facing.z);
        d = position.xy * .5;
        vec4 p = modelViewMatrix * instanceMatrix * vec4(position.xy, .47, 1.);
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec2 d;
      varying float intensity;
      void main() {
        float radius = length(d);
        float rays = exp(-60.*abs(d.x*d.y) - 3.*radius);
        float glow = exp(-12.*radius*radius);
        float alpha = intensity * (2.*rays + .45*glow) * (1.-smoothstep(.5,1.,radius));
        gl_FragColor = vec4(.94,.98,1.,min(alpha,1.));
      }`,
  });
}

/** Collects round stones, then sets them all at once, each in a bezel with three beads holding it. */
export function stoneSetting() {
  const settings: T.Matrix4[] = [];
  const prongs: T.Matrix4[] = [];
  const upright = new T.Quaternion();
  return {
    /** A stone of radius `r`, facing +z unless it's turned. */
    stone(x: number, y: number, z: number, r: number, turn = upright) {
      const size = new T.Vector3(r,r,r);
      const at = new T.Vector3(x,y,z);
      const spin = new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),settings.length*2.4);
      settings.push(new T.Matrix4().compose(at,turn.clone().multiply(spin),size));
      for (let i=0; i<3; i++) {
        const angle = (i+.25)*tau/3;
        const bead = new T.Vector3(r*Math.cos(angle),r*Math.sin(angle),.04).applyQuaternion(turn).add(at);
        prongs.push(new T.Matrix4().compose(bead,upright,size));
      }
    },
    finish(root: T.Group, gem: Gem, bezels: T.Material, beads: T.Material) {
      const bezel = new T.CylinderGeometry(1.045,1.09,.36,32).rotateX(Math.PI/2).translate(0,0,-.19);
      copies(root,bezel,bezels,settings);
      copies(root,brilliant(),gemMaterial(gem),settings);
      copies(root,new T.SphereGeometry(.11,10,8),beads,prongs);
      copies(root,new T.PlaneGeometry(4,4),glints(),settings);
    },
  };
}

/** A hollow bail round the chain, and the ring below it that the pendant hangs from. */
export function bail(root: T.Group, {body,bright}: Metals) {
  const shape = new T.Shape();
  shape.absellipse(0,0,7.6,5.4,0,tau,false,0);
  const opening = new T.Path();
  opening.absellipse(0,0,5.95,3.55,0,tau,true,0);
  shape.holes.push(opening);
  const sleeve = new T.ExtrudeGeometry(shape,{depth:7,curveSegments:48,bevelSegments:4,bevelThickness:.42,bevelSize:.42});
  sleeve.translate(0,0,-3.5).rotateX(Math.PI/2).rotateZ(Math.PI/2);
  part(root,sleeve,body,0,bailY,0);
  part(root,new T.TorusGeometry(2.6,.95,16,48),bright,0,33.1,0);
}

// A recessed, brushed panel keeps the engraving legible between highlights.
export function engraving(root: T.Group, geometry: T.BufferGeometry, aspect: number, {satin: tones, line, letters}: Metals) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = Math.round(768/aspect);
  const c = canvas.getContext('2d')!;
  const {width:w,height:h} = canvas;
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  const plate = part(root,geometry,new T.MeshStandardMaterial({map, metalness:.34, roughness:.46}));
  function engrave(title: string, legend: string) {
    const satin = c.createLinearGradient(0,0,w,h);
    satin.addColorStop(0,tones[0]);
    satin.addColorStop(.42,tones[1]);
    satin.addColorStop(1,tones[2]);
    c.fillStyle = satin;
    c.fillRect(0,0,w,h);
    c.strokeStyle = line;
    c.lineWidth = 4;
    c.strokeRect(8,8,w-16,h-16);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = letters;
    c.font = 'bold ' + h*.22 + 'px Arial';
    c.fillText(title,w/2,h*.31,w*.88);
    c.font = 'bold ' + h*.32 + 'px Georgia';
    c.fillText(legend,w/2,h*.67);
    map.needsUpdate = true;
  }
  return {plate,engrave};
}

/** The box clasp, stamped with the edition. Returns what changes the number on it. */
export function clasp(root: T.Group, metals: Metals, run: number) {
  const {body,bright} = metals;
  box(root,body,20,11,5.6,1.1,0,claspY,0);
  for (const side of [-1,1]) {
    box(root,bright,1.25,11.35,5.95,.37,side*8.95,claspY,0);
    box(root,bright,7,1.5,3,.55,2.9,claspY+side*5.55,0);
  }
  const {plate,engrave} = engraving(root,new T.PlaneGeometry(15.7,8),15.7/8,metals);
  plate.position.set(0,claspY,2.83);
  const setEdition = (n: number) => engrave('18K  ·  750', 'No. ' + String(n).padStart(2,'0') + ' / ' + run);
  setEdition(1);
  return setEdition;
}

export const yellowGold = (): Metals => ({
  body: metal(0xffc355,.21,.86), bright: metal(0xffda84,.16),
  satin: ['#c58935','#fff0b4','#d99b49'], line: '#89501b', letters: '#4b250b',
});

/** Cooler than silver's white, with a trace of the gold left in it. */
export const whiteGold = (): Metals => ({
  body: metal(0xe9e6df,.2,.9), bright: metal(0xfbf9f4,.12),
  satin: ['#a9aaab','#f6f5f1','#b9b9b8'], line: '#77787a', letters: '#2c2e33',
});
