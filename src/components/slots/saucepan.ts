import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { lathe, sweep, type P3 } from '../fizzbeard/sculpt.ts';
import { sculpt } from './pigSculpt.ts';

const { sin, cos, PI, sqrt } = Math;
const { lerp, smoothstep } = THREE.MathUtils;

// Staggered hammer marks. Wrap the height field around the copper wall so
// each dimple catches the same lights as the rolled rim.
function hammerMarks() {
  const w = 512, h = 96;
  const pixels = new Uint8Array(w*h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = (y + 0.9*cos(x*PI/8))/12;
      const u = (x + 2*sin(y*0.38))/12.8 + 0.5*(Math.floor(v)%2);
      const r = (u-Math.floor(u)-0.5)**2 + (v-Math.floor(v)-0.5)**2;
      pixels[y*w+x] = 255*(1-Math.max(0,1-3.5*r)**2);
    }
  }
  const map = new THREE.DataTexture(pixels,w,h,THREE.RedFormat);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = map.needsUpdate = true;
  return map;
}

export function makeSaucepan(scene: THREE.Scene, grip: THREE.Object3D, splash: THREE.Object3D) {
  const pivot = new THREE.Group();
  const pot = new THREE.Group();
  scene.add(pivot);
  pivot.add(pot);
  const marks = hammerMarks();
  const metal = (color: string, roughness: number) => new THREE.MeshStandardMaterial({
    color, roughness, metalness: 0.79, envMap: scene.environment, envMapIntensity: 0.29,
  });
  const brass = metal('#ffb439',0.25);
  const copper = metal('#ff9058',0.29);
  copper.bumpMap = marks;
  copper.bumpScale = 0.57;
  copper.vertexColors = true;
  const inside = metal('#813818',0.39);
  inside.bumpMap = marks;
  inside.bumpScale = 0.46;
  const walnut = new THREE.MeshStandardMaterial({color:'#592623',roughness:0.39});
  const soup = new THREE.MeshPhongMaterial({color:'#ffac12',specular:'#fff5c4',shininess:28,emissive:'#7c3302',emissiveIntensity:0.34});
  function add(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material) {
    const m = new THREE.Mesh(geometry,material);
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  const ball = new THREE.SphereGeometry(1,24,16);
  function oval(parent: THREE.Object3D, mat: THREE.Material, at: P3, w: number, h: number, d: number) {
    const m = add(parent,ball,mat);
    m.position.set(...at);
    m.scale.set(w,h,d);
    return m;
  }

  // The opening is at local y = 0. The wall has a rounded heel and a
  // separate, darker lining, visible right down to the base.
  const reflectedSoup = new THREE.Color('#ff974c');
  const burnished = new THREE.Color('#a54836');
  const shell = lathe([[0,-105],[65,-105],[74,-104],[81,-101],[87,-96],[91,-88],[93,-78],[94,-65],[94,-50],[93,-25],[92,-10],[92,0]],128);
  for (let i=0; i<shell.attributes.uv.count; i++) {
    shell.attributes.uv.setY(i,shell.attributes.position.getY(i)/105);
  }
  add(pot,sculpt(shell,(p,c) => {
    const a = Math.atan2(p.x,p.z);
    const bounce = Math.exp(-(((a+0.36)/0.23)**2));
    const polish = Math.exp(-(((a+1.8)/0.27)**2));
    const dark = Math.exp(-(((a+1.05)/0.44)**2));
    c.set('#ffe2c5').lerp(reflectedSoup,bounce)
      .lerp(burnished,dark)
      .multiplyScalar((0.66+1.1*polish+0.85*bounce)*(1-0.55*smoothstep(p.y,-16,0)));
  }),copper);
  add(pot,lathe([[88,0],[88,-12],[89,-30],[90,-50],[90,-70],[87,-86],[82,-93],[70,-99],[0,-99]],128),inside);
  for (const [y,r,tube] of [[0,90,4.5],[-10,92.5,1.4],[-89,90,1.8]]) {
    const ring = new THREE.TorusGeometry(r,tube,12,128).rotateX(PI/2);
    add(pot,ring,brass).position.y = y;
  }

  // A turned handle passes through the hoof. The curved brass shank connects
  // its ferrule to the riveted plate on the pan in either framing.
  const handle = lathe([[0,-13],[14,-12],[14,10],[14,40],[16,47],[15,53],[12,63],[0,63]],36);
  add(grip,handle.rotateZ(-PI/2),walnut).position.z = 12;
  const ferrule = lathe([[0,50],[15,50],[17,52],[16,55],[14,57],[14,61],[12,63],[0,63]],36);
  add(grip,ferrule.rotateZ(-PI/2),brass).position.z = 12;
  const plate = new THREE.Group();
  pot.add(plate);
  oval(plate,inside,[0,-36,91],21,29,6);
  oval(plate,brass,[0,-36,94],19,27,6);
  for (const y of [-51,-21]) oval(plate,brass,[0,y,99],5,5,4);
  const shank = add(pivot,new THREE.BufferGeometry(),brass);
  let lastLayout: boolean | undefined;

  // A curved sheet of soup runs up to the lowest point on the rim (+z).
  const pool = new THREE.PlaneGeometry(2,2,48,24);
  sculpt(pool,(p,c) => {
    const x = p.x*87, edge = sqrt(88**2-x*x);
    const z = lerp(Math.min(edge,-18+0.003*x*x),edge,(1-p.y)/2);
    c.multiplyScalar(0.33+0.67*smoothstep(z,-15,50));
    p.set(x, -48+0.57*z+4*sin(x/9+z/11)*cos(z/6)+1.5*sin(x/5+z/6),z);
  });
  const stew = soup.clone();
  stew.vertexColors = true;
  add(pot,pool,stew);
  const pea = new THREE.MeshStandardMaterial({color:'#93be1a',roughness:0.34});
  const carrot = new THREE.MeshStandardMaterial({color:'#fc5b07',roughness:0.36});
  const dice = new RoundedBoxGeometry(22,21,22,2,4);
  add(pot,dice,carrot).position.set(-10,-34,17);
  const chunk = add(pot,dice,carrot);
  chunk.position.set(19,-23,41);
  chunk.rotation.set(0.6,0.8,0.3);
  for (const [x,z,r] of [[-34,17,9],[-47,30,8],[35,22,8],[49,16,6],[40,44,8]]) {
    oval(pot,pea,[x,-45+0.57*z,z],r,r,r);
  }
  for (let i=0; i<17; i++) {
    const x = 56*sin(i*2.4), z = 1+i*4, r = 6+i%6;
    oval(pot,soup,[x,-49+z*0.57,z],r,r,r);
  }

  // A little of the thick soup clings to the rolled edge and drips off
  // separately from the main pour.
  const spill = sweep([[-42,-27,38],[-39,-10,65],[-32,5,83],[-30,4,92],[-34,0,110]],
    [13,16,14,9,4],{face:[1,0,0],cap:0.09});
  add(pot,spill,soup);
  oval(pot,soup,[-13,3,85],21,12,13);
  const bead = oval(scene,soup,[0,0,0],5,7,5);
  const flow = pouringSoup(scene,soup);
  function layout(portrait: boolean) {
    if (portrait === lastLayout) return;
    lastLayout = portrait;
    pivot.rotation.z = 0;
    grip.getWorldPosition(pivot.position);
    pot.position.set(portrait ? 81 : 139, portrait ? -141 : -110, 67);
    pot.scale.setScalar(portrait ? 1.07 : 1);
    const axis = new THREE.Vector3(0.72,portrait ? 0.23 : 0.43,portrait ? 0.66 : 0.54).normalize();
    const right = new THREE.Vector3(axis.z,0,-axis.x).normalize();
    const down = new THREE.Vector3().crossVectors(right,axis);
    pot.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right,axis,down));
    plate.rotation.y = portrait ? -2.59 : -2.39;
    const stem = new THREE.Vector3(58,0,12).applyQuaternion(grip.quaternion);
    const socket = pivot.worldToLocal(plate.localToWorld(new THREE.Vector3(0,-36,96)));
    const elbow = stem.clone().lerp(socket,0.5).add(new THREE.Vector3(8,7,0));
    shank.geometry.dispose();
    shank.geometry = sweep([stem.toArray(),elbow.toArray(),socket.toArray()],[11,9,13],{face:[1,0,0],cap:0.15});
  }
  function pose(t: number) {
    pivot.rotation.z = 0.017*sin(1.9*t);
    const age = (t*1.55+0.34)%1;
    pot.localToWorld(bead.position.set(-34,0,106));
    bead.position.y -= 77*age*age;
    const r = 5.4*(1-smoothstep(age,0.72,0.92));
    bead.scale.set(r,r*(1+age),r);
    flow(pot,splash,t);
  }
  return { layout, pose, dispose: () => marks.dispose() };
}

// Reuse the same rings as the pan tips and the soup level rises. The pour
// spreads across the lip, then accelerates and narrows on the way down.
function pouringSoup(scene: THREE.Scene, soup: THREE.Material) {
  const around = 32, along = 36;
  const geo = new THREE.CylinderGeometry(1,1,1,around,along,true);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  pos.setUsage(THREE.DynamicDrawUsage);
  const stream = new THREE.Mesh(geo,soup);
  stream.frustumCulled = false;
  scene.add(stream);
  const from = new THREE.Vector3(), lip = new THREE.Vector3(), to = new THREE.Vector3();
  return (pot: THREE.Group, splash: THREE.Object3D, t: number) => {
    pot.localToWorld(from.set(-8,-52,3));
    pot.localToWorld(lip.set(10,9,85));
    splash.getWorldPosition(to);
    for (let i=0; i<=along; i++) {
      const u = i/along, v = 1-u;
      const x = v*v*from.x + 2*u*v*(to.x-4) + u*u*to.x;
      const y = v*v*from.y + 2*u*v*(lip.y+7) + u*u*(to.y-6);
      const z = v*v*from.z + 2*u*v*(lip.z+39) + u*u*to.z;
      const ripple = 1.7*cos(21*u-8*t) + 1.2*sin(35*u-13*t);
      const radius = (17 + 36*v*v + ripple)*smoothstep(u,0,0.19);
      for (let j=0; j<=around; j++) {
        const a = 2*PI*j/around + PI;
        const fold = 1 + 0.13*cos(5*a+3*u) + 0.075*sin(8*a+6*u+sin(4*t));
        pos.setXYZ(i*(around+1)+j, x+sin(a)*radius*fold, y, z+cos(a)*(radius*(1-0.32*v))*fold);
      }
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  };
}
