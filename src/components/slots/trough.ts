import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { lathe } from '../fizzbeard/sculpt.ts';
import type { PigState } from './pigScene.ts';

const { sin, cos, PI } = Math;
const { damp, smoothstep } = THREE.MathUtils;

// Continuous oak grain across the full width of the front board. Warp the
// growth rings around knots, with fine, broken streaks along the fibres.
function oak() {
  const c = document.createElement('canvas');
  const w = c.width = 1536, h = c.height = 112;
  const ctx = c.getContext('2d')!;
  const pixels = ctx.createImageData(w,h);
  let seed = 251;
  for (let x = 0; x < w; x++) {
    const warp = 2.4*sin(0.017*x) + 1.9*cos(0.031*x) + 0.6*sin(0.08*x);
    for (let y = 0; y < h; y++) {
      const dx = (x%417-213)/5;
      const dy = y-44-15*sin(Math.floor(x/417)*7);
      const d = Math.hypot(dx,dy);
      const knot = Math.max(0,1-d/36);
      const u = y + warp + 2*sin(x*0.008 + y*0.2) + knot*knot*dy*3;
      const grain = sin(1.1*u + 2*sin(0.34*u)) + 0.6*sin(3.1*u + 0.018*x) + 0.42*cos(9*u);
      seed = Math.imul(seed,1664525) + 1013904223 | 0;
      const light = 0.86 + 0.13*grain + 0.14*sin(u*0.36) + 0.105*seed/2147483648
        + knot*(0.24*cos(d*1.7)-0.25) + 0.19*cos(PI*y/h) + 0.04*cos(x*0.025);
      const i = 4*(y*w+x);
      pixels.data[i] = 177*light;
      pixels.data[i+1] = 85*light;
      pixels.data[i+2] = 39*light;
      pixels.data[i+3] = 255;
    }
  }
  ctx.putImageData(pixels,0,0);
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// Local y is height above the rim. Local z runs from the far rail (0) to
// the front plank (226). Tilt the entire trough to see down into the soup.
export function makeTrough(scene: THREE.Scene) {
  const root = new THREE.Group();
  root.rotation.x = 0.34;
  scene.add(root);
  const grain = oak();
  const wood = new THREE.MeshStandardMaterial({ map: grain, bumpMap: grain, bumpScale: 0.86, roughness: 0.42 });
  const brass = new THREE.MeshStandardMaterial({ color: '#ffbf57', metalness: 0.71, roughness: 0.28 });
  const copper = new THREE.MeshStandardMaterial({ color: '#c87540', metalness: 0.66, roughness: 0.39 });
  const trim = new THREE.MeshStandardMaterial({ color: '#562513' });
  const enamel = new THREE.MeshStandardMaterial({ color: '#125032', roughness: 0.3 });
  const sphere = new THREE.SphereGeometry(1,20,12);
  function add(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) {
    const mesh = new THREE.Mesh(geo,mat);
    mesh.position.set(x,y,z);
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function plank(mat: THREE.Material, w: number, h: number, d: number, x: number, y: number, z: number, bevel = 4) {
    return add(root,new RoundedBoxGeometry(w,h,d,2,bevel),mat,x,y,z);
  }
  function stud(parent: THREE.Object3D, mat: THREE.Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    const m = add(parent,sphere,mat,x,y,z);
    m.scale.set(w,h,d);
    return m;
  }

  plank(wood,1274,84,25,0,-42,12);
  for (const side of [-1,1]) {
    // The ends splay outward to meet the wider front rim.
    const end = plank(wood,29,84,228,side*664,-42,113);
    const pos = end.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) pos.setX(i,pos.getX(i) + side*pos.getZ(i)*0.39);
    end.geometry.computeVertexNormals();
  }
  plank(wood,1440,86,27,0,-43,212,6);
  plank(wood,1448,19,35,0,-8,212,5);
  plank(trim,1436,4,3,0,-20,225,1);
  plank(brass,1434,2,3,0,-23,226,1);
  plank(copper,1432,7,6,0,-78,225,2);
  for (const x of [-637,-284,284,637]) {
    plank(trim,44,87,36,x,-42,212,6);
    plank(copper,37,87,39,x,-41,212,6);
    for (const side of [-1,1]) {
      plank(brass,3,84,40,x+side*14,-40,212,1.5);
    }
    for (const y of [-17,-61]) {
      stud(root,trim,x,y,231,7,7,2);
      stud(root,brass,x,y,233,5.5,5.5,4);
    }
    plank(copper,32,41,29,x*0.87,-19,12);
  }

  // Enamel kitchen badge. Give this space to the round multiplier when active.
  const badge = new THREE.Group();
  root.add(badge);
  badge.position.set(0,-48,228);
  stud(badge,trim,0,-2,0,53,29,5);
  stud(badge,brass,0,0,3,51,28,6);
  stud(badge,enamel,0,0,6,46,24,6);
  stud(badge,brass,0,0,11,26,16,5);
  for (const s of [-1,1]) {
    stud(badge,trim,9*s,0,16,3.8,6,1);
    stud(badge,brass,36*s,0,12,2.5,2.5,2);
    for (let i = 0; i < 3; i++) {
      for (const dir of [-1,1]) {
        const leaf = stud(badge,brass,s*(60+i*20),dir*7,1,12-i,4,2);
        leaf.rotation.z = s*dir*0.44;
      }
    }
    stud(badge,brass,s*121,0,1,16,3.5,2);
  }

  const soup = new THREE.MeshPhongMaterial({
    color:'#ffb916', specular:'#fff9cf', shininess:35, emissive:'#e36004', vertexColors:true,
  });
  const surface = new THREE.PlaneGeometry(2,184,208,26).rotateX(-PI/2);
  const pos = surface.getAttribute('position');
  const light = new Float32Array(pos.count);
  const distance = new Float32Array(pos.count);
  const colors = new THREE.BufferAttribute(new Float32Array(3*pos.count),3);
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i), z = pos.getZ(i)+112;
    pos.setXYZ(i, u*(612+z*0.39),0,z);
    light[i] = 0.32 + 0.66*smoothstep(z,21,68) - 0.27*Math.pow(u,8);
  }
  surface.setAttribute('color',colors);
  const broth = add(root,surface,soup,0,-21,0);
  const golden = new THREE.MeshPhongMaterial({color:'#ffb111', specular:'#fff5c4', shininess:24});
  const splash = new THREE.Group();
  root.add(splash);
  const drops = Array.from({length:15}, (_,i) => {
    const size = 3 + i%4;
    return stud(splash,golden,0,0,0,size,size*1.3,size);
  });
  // The pan pours into the centre of this scalloped splash.
  const lip = lathe([[6,-7],[12,1],[15,9],[24,20],[31,25],[34,24],[34,21],[29,10],[36,4],[52,1],[65,-6]],112);
  const edge = lip.getAttribute('position');
  for (let i = 0; i < edge.count; i++) {
    const x = edge.getX(i), y = edge.getY(i), z = edge.getZ(i);
    const a = Math.atan2(x,z), wave = 0.54*sin(7*a)+0.31*cos(5*a)+0.15*sin(11*a);
    const r = 1 + wave*0.34*smoothstep(y,0,25);
    edge.setXYZ(i,x*r, y + 20*wave*smoothstep(y,3,24),z*r);
  }
  lip.computeVertexNormals();
  const crown = add(splash,lip,golden,0,0,0);

  const garnish = vegetables(root);
  const bubbles = new THREE.InstancedMesh(sphere,golden,52);
  bubbles.frustumCulled = false;
  const bubble = new THREE.Object3D();
  root.add(bubbles);
  // Darken just below the larger ingredients to seat them in the broth.
  for (const g of garnish) {
    for (let i = 0; i < pos.count; i++) {
      const dx = (pos.getX(i)-g.position.x)/36, dz = (pos.getZ(i)-g.position.z)/29;
      light[i] *= 1 - 0.66*Math.exp(-dx*dx-dz*dz);
    }
  }

  function layout(portrait: boolean) {
    root.position.set(portrait ? 627 : 836, portrait ? -1040 : -694, 148);
    root.scale.set(portrait ? 1.04 : 1, portrait ? 1.46 : 1, portrait ? 1.45 : 1);
    splash.position.set(portrait ? -449 : -479,0,113);
    for (let i = 0; i < pos.count; i++) {
      distance[i] = Math.hypot(pos.getX(i)-splash.position.x, pos.getZ(i)-splash.position.z);
    }
    badge.scale.y = portrait ? 0.8 : 0.92;
    badge.position.y = portrait ? -40 : -44;
  }

  let level = 0, last = 0;
  function pose({phase,night,fill}: PigState, t: number, since: number) {
    const dt = t && last ? Math.max(0,t-last) : 1;
    last = t;
    level = damp(level,fill,5,dt);
    const impact = phase === 'match' ? smoothstep(since,0.76,0.92) : phase === 'drop' ? 1-smoothstep(since,0,0.39) : 0;
    badge.visible = !night && phase !== 'match' && phase !== 'drop';
    broth.position.y = -19 + level*9;
    soup.emissiveIntensity = 0.045 + level*0.14 + (night ? 0.19 : 0);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const r = distance[i];
      const drift = sin(x*0.026+z*0.035-t*1.4);
      const wave = sin(x*0.08+z*0.10+t*2.8+2*drift) + sin(x*0.038-z*0.073-t*2);
      const ripple = 7*cos(r*0.18-t*10)*Math.max(0,1-r/124);
      const eddy = sin(0.16*z - 0.116*x + 1.7*wave - 1.2*t);
      const crest = Math.max(0, wave + 0.7*eddy + 0.12*ripple);
      const l = light[i]*(0.68 + 0.09*wave + 0.18*eddy + 0.09*drift);
      const glint = 1.65*smoothstep(crest,1.48,2.75);
      colors.setXYZ(i,l+glint, 0.12+l*l+glint, l+27*glint);
      pos.setY(i,(1.45+impact*3)*wave + 1.05*eddy + ripple);
    }
    colors.needsUpdate = pos.needsUpdate = true;
    surface.computeVertexNormals();
    splash.position.y = broth.position.y;
    crown.scale.y = 1 + 0.15*sin(t*9);
    crown.rotation.y = 0.16*sin(t*4);
    drops.forEach((drop,i) => {
      const u = (t*(1.3+i%3*0.21) + i*0.37)%1;
      const a = 2.4*i;
      drop.position.set(cos(a)*(20+68*u), (145+i%4*26)*u*(1-u), sin(a)*(15+52*u));
      drop.rotation.z = cos(a)*(2*u-1);
    });
    for (let i = 0; i < bubbles.count; i++) {
      const size = (4+i%8)*(0.67 + 0.33*sin(3*t+i))*(1+impact);
      bubble.scale.set(size,size*0.75,size);
      bubble.position.set(((i*307)%1210)-605,broth.position.y + sin(t*2+i)*2,57+(i*41)%108);
      bubble.updateMatrix();
      bubbles.setMatrixAt(i,bubble.matrix);
    }
    bubbles.instanceMatrix.needsUpdate = true;
    garnish.forEach((g,i) => {
      g.position.y = broth.position.y + 1.9*sin(t*2 + i) + impact*4;
      g.rotation.z = 0.055*cos(i*3) + 0.04*sin(t*1.6 + i*3);
    });
  }
  return { layout, pose, splash, dispose: () => grain.dispose() };
}

// Cluster the cut vegetables so they bob together. Kernels, peas, tomato
// halves and little sprigs share one instanced sphere per cluster.
function vegetables(parent: THREE.Group) {
  const carrot = new THREE.MeshStandardMaterial({color:'#ff7311'});
  const potato = new THREE.MeshStandardMaterial({color:'#ffdf84'});
  const round = new THREE.SphereGeometry(1,14,10);
  const diced = new RoundedBoxGeometry(25,24,24,2,4);
  const glaze = new THREE.MeshStandardMaterial({ roughness:0.41 });
  const transform = new THREE.Object3D();
  const color = new THREE.Color();
  return [-560,-284,-136,38,210,391,539].map((x,i) => {
    const g = new THREE.Group();
    g.position.set(x,0,97+24*cos(i*2.8));
    g.rotation.y = 0.45*sin(i*4.8);
    g.scale.setScalar(0.91+0.13*sin(i*4.2));
    parent.add(g);
    const pieces = new THREE.InstancedMesh(round,glaze,38);
    pieces.receiveShadow = true;
    pieces.count = 0;
    g.add(pieces);
    function piece(tint: string, dx: number, y: number, z: number, w: number, h: number, d: number, angle = 0) {
      transform.position.set(dx,y,z);
      transform.scale.set(w,h,d);
      transform.rotation.set(0,0,angle);
      transform.updateMatrix();
      pieces.setMatrixAt(pieces.count,transform.matrix);
      pieces.setColorAt(pieces.count++,color.set(tint));
    }
    if (i%3 === 2) {
      for (let row = 0; row < 5; row++) {
        for (let k = 0; k < 6; k++) {
          const angle = (k-2.5)*0.53;
          piece(row%2 ? '#ffca24' : '#ffdc39', (row-2)*10, 16*cos(angle)-4, 16*sin(angle)+row*3, 6.5,7,6);
        }
      }
    } else if (i%2 === 0) {
      for (let j = 0; j < 5; j++) {
        piece(j%2 ? '#548410' : '#a6c735',(j-2)*6,8,3*j,7,19,6,(2-j)*0.56);
      }
    } else {
      piece('#e52c0b',0,-4,0,23,21,21);
      for (const s of [-1,1]) {
        piece('#77a719',s*8,16,0,12,4,6,s*0.38);
      }
      piece('#a8cc33',13,19,0,17,5,6,0.68);
    }
    const side = i%2 ? 1 : -1;
    piece('#89b522',side*39,1,13,10,10,10);
    piece('#679304',side*53,1,0,8,8,8);
    piece('#b0d13a',side*61,-1,15,9,9,9);
    const dice = new THREE.Mesh(diced, i%2 ? carrot : potato);
    dice.position.set(-side*(55+i%3*7),-2,20*sin(i*2));
    dice.rotation.set(0.55*i,0.4,0.7);
    g.add(dice);
    return g;
  });
}
