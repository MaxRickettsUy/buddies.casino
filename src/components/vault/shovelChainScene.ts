import * as T from 'three';
import { inspectionScene } from './inspectionScene.ts';
import { box, part } from './watchParts.ts';

const claspY = 214;
const poses = {
  Front:   { yaw: -.16, pitch: .04, span: 111, focus: 15 },
  Chain:   { yaw: 0, pitch: 0, span: 276, focus: 92 },
  Pendant: { yaw: .28, pitch: -.11, span: 76, focus: -1.5 },
  Clasp:   { yaw: 0, pitch: .14, span: 35, focus: claspY },
  Back:    { yaw: -Math.PI, pitch: 0, span: 93, focus: 5 },
};

const tau = Math.PI * 2;
type Point = [number, number, number];

function metal(color: number, roughness: number, metalness = .93) {
  return new T.MeshStandardMaterial({color, roughness, metalness});
}

function copies(parent: T.Group, geometry: T.BufferGeometry, material: T.Material, placements: T.Matrix4[]) {
  const mesh = new T.InstancedMesh(geometry, material, placements.length);
  placements.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
  parent.add(mesh);
}

// A curb link twists at each crossing. Plane off the high points of the
// wire as on a diamond-cut chain, leaving flat, reflective faces.
function curbChain(root: T.Group, gold: T.Material) {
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

  const matrices = [new T.Matrix4().makeTranslation(0,42,0)];
  const path = new T.CatmullRomCurve3([
    new T.Vector3(0,42,0), new T.Vector3(14,46,0), new T.Vector3(49,79,0),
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

// Flash alternating bright and dark studio strips across the cuts as the
// stone turns. Slight dispersion at strip edges gives the facets their fire.
function diamondMaterial() {
  return new T.ShaderMaterial({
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
      varying vec3 n, eye, local;
      void main() {
        vec3 r = reflect(-normalize(eye), normalize(n));
        float strip = 12. * r.x + 7. * r.y + 5. * sin(4. * r.y - r.z);
        // Cool reflected color in the shadows, with white table highlights.
        float hue = .5 + .5 * sin(9. * r.x - 11. * r.y);
        vec3 fire = mix(vec3(.035,.32,1.),vec3(.44,.11,.96),hue);
        float light = sin(strip + dot(local.xy, vec2(1.4,1.9)));
        vec3 color = mix(vec3(.012,.018,.10), fire, smoothstep(-1.,-.24,light));
        color = mix(color, vec3(.93,.97,1.), smoothstep(-.35,.65,light));
        color += pow(max(0.,cos(16.*r.y - 7.*r.x)),12.) * 1.4;
        color += .62 * smoothstep(.89,.985,length(local.xy));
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
        vec3 facing = normalMatrix * vec3(0.,0.,1.);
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

function pendant(root: T.Group, gold: T.Material, bright: T.Material) {
  const settings: T.Matrix4[] = [];
  const prongs: T.Matrix4[] = [];
  function stone(x: number, y: number, z: number, r: number) {
    const a = settings.length * 2.4;
    const matrix = new T.Matrix4().makeRotationZ(a).scale(new T.Vector3(r,r,r));
    settings.push(matrix.setPosition(x,y,z));
    for (let i=0; i<3; i++) {
      const angle = (i+.25)*tau/3;
      prongs.push(new T.Matrix4().makeScale(r,r,r).setPosition(x+r*Math.cos(angle),y+r*Math.sin(angle),z+.04));
    }
  }
  function cast(shape: T.Shape, depth: number, bevel: number) {
    const g = new T.ExtrudeGeometry(shape, {
      depth, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 24,
    });
    part(root,g,gold,0,0,-depth/2);
  }

  // Rounded digging blade, with a polished gold margin around the pavé.
  const blade = new T.Shape();
  blade.moveTo(-12,-6);
  blade.lineTo(12,-6);
  blade.quadraticCurveTo(13.2,-6,13.2,-7.2);
  blade.bezierCurveTo(13.2,-24,12,-29,0,-35.2);
  blade.bezierCurveTo(-12,-29,-13.2,-24,-13.2,-7.2);
  blade.quadraticCurveTo(-13.2,-6,-12,-6);
  cast(blade,2.5,.74);
  // Stagger the large stones around the socket and taper toward the tip.
  [5,4,5,4,3,2].forEach((count,row) => {
    for (let i=0; i<count; i++) {
      const x = (i-(count-1)/2)*4.94;
      if (row === 0 && x === 0) continue;
      stone(x,-8.72-row*4.26,2.26,2.33);
    }
  });

  // Stem, ferrules, and the open D grip.
  box(root,gold,6.2,27,4.5,.7,0,6,0);
  for (let i = 0; i < 4; i++) stone(0,-2.14+i*5.42,2.54,2.54);
  for (const y of [-5.65,17.8]) box(root,bright,7,1.3,5,.39,0,y,0);
  const socket = new T.Shape();
  socket.moveTo(-2.4,-6);
  socket.lineTo(2.4,-6);
  socket.lineTo(1.35,-9.7);
  socket.quadraticCurveTo(0,-12.8,-1.35,-9.7);
  socket.closePath();
  cast(socket,4.35,.5);

  const grip = new T.Shape();
  grip.moveTo(-7.6,31.6);
  grip.lineTo(7.6,31.6);
  grip.quadraticCurveTo(9.3,31.6,9.1,29.6);
  grip.bezierCurveTo(8.7,23,6.9,21,2.2,18.1);
  grip.lineTo(-2.2,18.1);
  grip.bezierCurveTo(-6.9,21,-8.7,23,-9.1,29.6);
  grip.quadraticCurveTo(-9.3,31.6,-7.6,31.6);
  const hole = new T.Path();
  hole.moveTo(-5.65,28);
  hole.bezierCurveTo(-5.4,20.7,5.4,20.7,5.65,28);
  hole.closePath();
  grip.holes.push(hole);
  cast(grip,3,.65);
  for (let i=-2; i<=2; i++) stone(3.61*i,29.9,2.36,1.69);
  for (const side of [-1,1]) {
    for (const [x,y] of [[7.16,26.52],[5.86,23.55],[3.39,21.44]]) {
      stone(side*x,y,2.36,1.49);
    }
  }
  stone(0,20.44,2.36,1.86);

  // Hollow bail wraps around the chain with a narrow joint at the grip.
  const bail = new T.Shape();
  bail.absellipse(0,0,7.6,5.4,0,tau,false,0);
  const opening = new T.Path();
  opening.absellipse(0,0,5.95,3.55,0,tau,true,0);
  bail.holes.push(opening);
  const sleeve = new T.ExtrudeGeometry(bail,{depth:7,curveSegments:48,bevelSegments:4,bevelThickness:.42,bevelSize:.42});
  sleeve.translate(0,0,-3.5).rotateX(Math.PI/2).rotateZ(Math.PI/2);
  part(root,sleeve,gold,0,42,0);
  part(root,new T.TorusGeometry(2.6,.95,16,48),bright,0,33.1,0);
  stone(0,42,6,3.36);
  const bezel = new T.CylinderGeometry(1.045,1.09,.36,32).rotateX(Math.PI/2).translate(0,0,-.19);
  copies(root,bezel,metal(0xaa742e,.31),settings);
  copies(root,brilliant(),diamondMaterial(),settings);
  copies(root,new T.SphereGeometry(.11,10,8),bright,prongs);
  copies(root,new T.PlaneGeometry(4,4),glints(),settings);
}

// A recessed, brushed panel keeps the engraving legible between highlights.
function engraving(root: T.Group, width: number, height: number, y: number, z: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = Math.round(768*height/width);
  const c = canvas.getContext('2d')!;
  const {width:w,height:h} = canvas;
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  const plate = part(root,new T.PlaneGeometry(width,height),
    new T.MeshStandardMaterial({map, metalness:.34, roughness:.46}),0,y,z);
  if (z < 0) plate.rotation.y = Math.PI;
  return (title: string, legend: string) => {
    const satin = c.createLinearGradient(0,0,w,h);
    satin.addColorStop(0,'#c58935');
    satin.addColorStop(.42,'#fff0b4');
    satin.addColorStop(1,'#d99b49');
    c.fillStyle = satin;
    c.fillRect(0,0,w,h);
    c.strokeStyle = '#89501b';
    c.lineWidth = 4;
    c.strokeRect(8,8,w-16,h-16);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#4b250b';
    c.font = 'bold ' + h*.22 + 'px Arial';
    c.fillText(title,w/2,h*.31);
    c.font = 'bold ' + h*.32 + 'px Georgia';
    c.fillText(legend,w/2,h*.67);
    map.needsUpdate = true;
  };
}

export function shovelChainScene(canvas: HTMLCanvasElement, run: number) {
  const root = new T.Group();
  const gold = metal(0xffc355,.21,.86);
  const bright = metal(0xffda84,.16);
  curbChain(root,gold);
  pendant(root,gold,bright);
  engraving(root,16,7,-19,-2.01)('SHOVELTOSS','750');

  box(root,gold,20,11,5.6,1.1,0,claspY,0);
  for (const side of [-1,1]) {
    box(root,bright,1.25,11.35,5.95,.37,side*8.95,claspY,0);
    box(root,bright,7,1.5,3,.55,2.9,claspY+side*5.55,0);
  }
  const stamp = engraving(root,15.7,8,claspY,2.83);
  const setEdition = (n: number) => stamp('18K  ·  750', 'No. ' + String(n).padStart(2,'0') + ' / ' + run);
  setEdition(1);
  return inspectionScene(canvas,root,poses,setEdition,({span}) => Math.max(.68,31/span));
}
