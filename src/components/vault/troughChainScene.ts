import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type P3, lathe, sweep } from '../fizzbeard/sculpt.ts';
import { inspectionScene } from './inspectionScene.ts';
import { type Metals, bail, clasp, claspY, copies, curbChain, engraving, metal, whiteGold } from './necklace.ts';
import { box, part, polygon } from './watchParts.ts';

const poses = {
  Front:   { yaw: -.2, pitch: .2, span: 97, focus: 17 },
  Chain:   { yaw: 0, pitch: 0, span: 276, focus: 92 },
  Trough:  { yaw: .36, pitch: .52, span: 66, focus: 1 },
  Clasp:   { yaw: 0, pitch: .14, span: 35, focus: claspY },
  Back:    { yaw: -Math.PI, pitch: .06, span: 84, focus: 8 },
};

const tau = Math.PI * 2;

// The trough's rim, floor and half-measurements at each. The ends and long sides all splay outward.
const rim = 5, floor = -17;
const lerp = (y: number, top: number, bottom: number) => T.MathUtils.lerp(bottom,top,(y-floor)/(rim-floor));
const halfWidth = (y: number) => lerp(y,30,26);
const halfDepth = (y: number) => lerp(y,10.5,7.6);

/** Wood grain cut into the metal, as heights: long fibres, parting round a few knots. */
function grain() {
  const canvas = document.createElement('canvas');
  const w = canvas.width = 1024, h = canvas.height = 128;
  const c = canvas.getContext('2d')!;
  const image = c.createImageData(w,h);
  const knots = [[170,40],[520,92],[845,34]];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let u = y + 3*Math.sin(x*.011) + 1.6*Math.sin(x*.031);
      for (const [kx,ky] of knots) {
        const d = Math.hypot((x-kx)/3.4,y-ky);
        u += (y < ky ? -1 : 1)*13*Math.exp(-d*d/260);
      }
      const fibre = Math.sin(u*.62) + .55*Math.sin(u*1.43+x*.006) + .35*Math.sin(u*2.9-x*.013);
      image.data.set([0,1,2].map(() => 140+48*fibre).concat(255),(y*w+x)*4);
    }
  }
  c.putImageData(image,0,0);
  const map = new T.CanvasTexture(canvas);
  map.anisotropy = 8;
  return map;
}

/** The trough itself: planked sides, banded and riveted, on two feet. */
function boards(root: T.Group, {body,bright}: Metals, wood: T.Material) {
  // Three planks to a side. Each leans with the side and widens towards the rim.
  const height = (rim-floor)/3;
  for (const side of [-1,1]) {
    for (let i = 0; i < 3; i++) {
      const y = floor+height*(i+.5);
      const plank = box(root,wood,2,height-.35,2.2,.5,0,0,0).geometry;
      const at = plank.getAttribute('position');
      for (let k = 0; k < at.count; k++) {
        const py = y+at.getY(k);
        at.setXYZ(k,at.getX(k)*halfWidth(py),py,side*(halfDepth(py)-1.1)+at.getZ(k));
      }
      plank.computeVertexNormals();
    }
    // The board behind the seams.
    const lean = Math.atan2(halfDepth(rim)-halfDepth(floor),rim-floor);
    const back = box(root,body,51,21.4,1,.2,0,(rim+floor)/2,side*(halfDepth((rim+floor)/2)-1.35));
    back.rotation.x = side*lean;
  }
  for (const side of [-1,1]) {
    const lean = Math.atan2(halfWidth(rim)-halfWidth(floor),rim-floor);
    const end = new T.Group();
    end.position.set(side*(halfWidth(floor)-.4),floor,0);
    end.rotation.set(0,side*Math.PI/2,0);
    const plate = new T.Group();
    plate.rotation.x = lean;
    end.add(plate);
    root.add(end);
    const top = rim-floor;
    polygon(plate,wood,[[-7.4,0],[7.4,0],[10.3,top],[-10.3,top]],-.9,1.4,.4);
    // A foot across each end, and the eyelet the chain holds.
    box(root,body,4.6,3.4,20,.8,side*21.5,floor-1.5,0);
    box(root,bright,5.2,1,20.8,.4,side*21.5,floor-3.5,0);
    const eye = part(root,new T.TorusGeometry(1.75,.62,14,36),bright,side*28.6,rim+3.1,0);
    eye.rotation.y = .35*side;
  }
  box(root,body,51,1.4,14.4,.4,0,floor+.2,0);

  // A polished rail round the rim, mitred with a ball at each corner.
  const [w,d] = [halfWidth(rim),halfDepth(rim)];
  for (const side of [-1,1]) {
    box(root,bright,2*w+1.4,2.6,2.9,.85,0,rim+.4,side*(d-.7));
    box(root,bright,2.9,2.6,2*d,.85,side*(w-.5),rim+.4,0);
  }

  // Iron straps, in the metal, down the front and back with a rivet at each end.
  const rivets: T.Matrix4[] = [];
  for (const side of [-1,1]) {
    const lean = Math.atan2(halfDepth(rim)-halfDepth(floor),rim-floor);
    for (const x of [-26.4,-15.6,15.6,26.4]) {
      const strap = box(root,body,3.7,21.6,1,.35,x*.985,(rim+floor)/2-.4,side*(halfDepth((rim+floor)/2)+.3));
      strap.rotation.x = side*lean;
      if (Math.abs(x) > 20) strap.rotation.z = -Math.sign(x)*.16;
      for (const y of [rim-3.6,floor+3]) {
        const splay = Math.abs(x) > 20 ? Math.sign(x)*(y-(rim+floor)/2)*.16 : 0;
        rivets.push(new T.Matrix4().makeScale(1.02,1.02,.72).setPosition(x*.985+splay,y,side*(halfDepth(y)+.85)));
      }
    }
  }
  copies(root,new T.SphereGeometry(1,24,16),bright,rivets);
}

/** A pig's snout on an oval badge, as on the trough in the Shoppe. */
function badge(root: T.Group, {body,bright}: Metals, satin: T.Material) {
  const at = new T.Group();
  at.position.set(0,-6.2,halfDepth(-6.2)+.1);
  at.rotation.x = Math.atan2(halfDepth(rim)-halfDepth(floor),rim-floor);
  root.add(at);
  const dome = new T.SphereGeometry(1,64,40);
  function oval(mat: T.Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    part(at,dome,mat,x,y,z).scale.set(w,h,d);
  }
  oval(body,0,0,0,10.6,7.5,1.3);
  const rope = part(at,new T.TorusGeometry(1,.075,14,96),bright,0,0,.65);
  rope.scale.set(9.7,6.65,9);
  oval(satin,0,0,.6,8.9,5.95,1.1);
  // The snout stands proud, with a rolled edge and two deep nostrils.
  const snout = new T.Shape();
  snout.absellipse(0,0,4.7,3.35,0,tau,false,0);
  for (const side of [-1,1]) {
    const nostril = new T.Path();
    nostril.absellipse(side*1.75,.1,.78,1.3,0,tau,true,side*-.16);
    snout.holes.push(nostril);
  }
  part(at,new T.ExtrudeGeometry(snout,{depth:1.5,bevelSize:.5,bevelThickness:.55,bevelSegments:8,curveSegments:48}),bright,0,0,1.1);
  oval(metal(0x3b3c40,.5,.8),0,0,1.1,4.2,2.9,.75);
}

/** Slops to the brim, all cast in the same gold: broth running over, a corn cob, a carrot, an apple. */
function slops(root: T.Group, {body,bright}: Metals, satin: T.Material) {
  const surface = new T.PlaneGeometry(56,18,150,50).rotateX(-Math.PI/2);
  const at = surface.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i), z = at.getZ(i);
    const edge = (1-(x/28)**6)*(1-(z/9)**4);
    at.setY(i,rim+.2+edge*(1.5+.42*Math.sin(x*.62+z*.5)+.34*Math.sin(z*.9-x*.31)+.2*Math.sin(x*1.3-z*.8)));
  }
  surface.computeVertexNormals();
  part(root,surface,bright);

  // It has slopped over the front rail in a few runs, each fatter at its foot.
  function run(x: number, length: number, r: number) {
    const top = rim+1.5, z = halfDepth(rim);
    const path: P3[] = [[x,top+.25,z-4],[x,top+.55,z-1.2],[x,top-.35,z+.85]];
    for (const t of [.4,.75,1]) {
      const y = top-length*t;
      path.push([x+.25*Math.sin(x+t*3),y,halfDepth(y)+.95]);
    }
    part(root,sweep(path,[r*1.9,r*1.65,r*1.25,r*.86,r*.92,r*1.2],{along:70,around:32,squash:.62,face:[0,.55,1]}),bright);
  }
  run(-22.2,8.6,1.15);
  run(-19.3,13.4,1.35);
  run(-11.4,6.1,1.15);
  run(10.8,9.3,1.25);
  run(20.9,6.4,1.1);

  // Corn cob, its rows of kernels tapering to the tip, half out of its husk.
  const cob = new T.Group();
  cob.position.set(-15.5,rim+3.6,-.5);
  cob.rotation.set(.1,.25,-1.02);
  root.add(cob);
  const kernels: T.Matrix4[] = [];
  const girth = (t: number) => 2.75*Math.sqrt(1-Math.max(0,t-.12)**2.5);
  for (let row = 0; row < 14; row++) {
    const t = row/14.3;
    for (let k = 0; k < 13; k++) {
      const a = (k+(row%2)*.5)*tau/13, r = girth(t);
      const q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),a);
      kernels.push(new T.Matrix4().compose(new T.Vector3(r*Math.sin(a),-2+row*1.02,r*Math.cos(a)),q,new T.Vector3(.7*r/2.75,.58,.62)));
    }
  }
  copies(cob,new T.SphereGeometry(1,14,10),bright,kernels);
  part(cob,lathe([[.01,-3.4],...Array.from({length:15}, (_,i): [number,number] => [girth(i/14.3)*.98,-2+i*1.02]),[.01,12.6]],40),body);
  for (const [a,lean] of [[-.9,.42],[.6,.3],[2.2,.36],[3.9,.4]]) {
    const husk = part(cob,sweep([[0,-3.4,1.4],[0,1,3.3],[0,5,3.7],[0,8.4,3.6+lean*6]],[1.1,2.3,1.75,.12],{along:36,around:20,squash:.13}),satin);
    husk.rotation.y = a;
  }

  // Carrot, ringed, with its top on.
  const carrot = new T.Group();
  carrot.position.set(13.4,rim+3.2,.4);
  carrot.rotation.set(.12,-.2,.98);
  root.add(carrot);
  const root_: [number,number][] = Array.from({length:44}, (_,i) => {
    const t = i/43;
    return [Math.max(.01,(3-1.9*(1-t))*Math.min(1,Math.sqrt((1-t)*9))*(1-.07*(i%7 === 3 ? 1 : 0))),-6+13.4*t];
  });
  part(carrot,lathe(root_,56),body);
  const fronds: T.BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) {
    const a = i*tau/7, r = i%2 ? 2.8 : 1.5;
    fronds.push(sweep([[0,6.9,0],[.5*r*Math.cos(a),9.2,.5*r*Math.sin(a)],[r*Math.cos(a),11.7+(i%3),r*Math.sin(a)]],[.36,.5,.3],{along:18,around:10}));
  }
  part(carrot,mergeGeometries(fronds),satin);

  // An apple bobbing in the middle, with its stalk and a leaf.
  const apple = new T.Group();
  apple.position.set(-1,rim+4.1,-.4);
  apple.rotation.set(.22,.3,-.2);
  root.add(apple);
  part(apple,lathe(Array.from({length:49}, (_,i): [number,number] => {
    const a = i*Math.PI/48;
    return [Math.max(.01,4.7*Math.sin(a)*(1+.08*Math.cos(a+Math.PI))),-4*Math.cos(a)-1.5*Math.exp(-((Math.PI-a)**2)*5)];
  }),72),satin);
  part(apple,sweep([[0,2,0],[.1,3.6,0],[.7,5.4,.1]],[.3,.27,.42],{along:18,around:12}),bright);
  part(apple,sweep([[.2,3.9,0],[1.7,5,.4],[3.6,5.1,.5]],[.1,1.05,.05],{along:24,around:16,squash:.2,face:[0,1,.35]}),bright);

  // Peas and bubbles in the gaps.
  const small: T.Matrix4[] = [];
  for (const [x,z,r] of [[5.6,4.4,1.5],[7.9,5.6,1],[4.4,6.7,.85],[-7.2,5.2,1.45],[-9.2,6.5,.95],[-6.1,7.1,.7],[-23.6,3.4,1.5],[-25.4,5.4,.9],
    [23.3,4.6,1.35],[25.2,2.6,.95],[22.2,6.8,.8],[17.2,6.6,1.1],[-14,6.9,1.1],[1.4,7.2,.75],[6.4,-5.5,1.4],[-8.4,-5.8,1.5],[-20.4,-5.8,1.2],[23.8,-4.9,1.5]]) {
    small.push(new T.Matrix4().makeScale(r,r,r).setPosition(x,rim+1.7+r*.35,z));
  }
  copies(root,new T.SphereGeometry(1,28,18),bright,small);
}

/** Two short cable chains, from the ring under the bail to the trough's ends. */
function hangers(root: T.Group, {bright}: Metals) {
  const loop = new T.CatmullRomCurve3(Array.from({length:24}, (_,i) => {
    const a = tau*i/24;
    return new T.Vector3(1.95*Math.cos(a),1.12*Math.sin(a),0);
  }),true);
  const link = new T.TubeGeometry(loop,48,.46,12,true);
  const links: T.Matrix4[] = [];
  const count = 12;
  for (const side of [-1,1]) {
    const from = new T.Vector3(side*1.6,30.6,0), to = new T.Vector3(side*28,rim+4.9,0);
    const along = to.clone().sub(from);
    const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(1,0,0),along.clone().normalize());
    for (let i = 0; i < count; i++) {
      const turn = new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),i%2 ? Math.PI/2+.2 : .2);
      const at = from.clone().addScaledVector(along,(i+.5)/count);
      links.push(new T.Matrix4().compose(at,q.clone().multiply(turn),new T.Vector3(1,1,1)));
    }
  }
  copies(root,link,bright,links);
}

export function troughChainScene(canvas: HTMLCanvasElement, run: number) {
  const root = new T.Group();
  const metals = whiteGold();
  const texture = grain();
  const wood = new T.MeshStandardMaterial({color:0xcfccc5, metalness:.88, roughness:.36, bumpMap:texture, bumpScale:2.2});
  const satin = metal(0xd9d6cf,.38,.88);
  curbChain(root,metals.body);
  bail(root,metals);
  hangers(root,metals);
  boards(root,metals,wood);
  badge(root,metals,satin);
  slops(root,metals,satin);
  const {plate,engrave} = engraving(root,new T.PlaneGeometry(24,9),24/9,metals);
  plate.position.set(0,-6,-halfDepth(-6)-.25);
  plate.rotation.set(-Math.atan2(halfDepth(rim)-halfDepth(floor),rim-floor),Math.PI,0);
  engrave('LE SHOPPE DE SLOPPE','750');
  const setEdition = clasp(root,metals,run);
  return inspectionScene(canvas,root,poses,setEdition,({span}) => Math.max(.68,68/span));
}
