import * as T from 'three';
import { box, part } from './watchParts.ts';
import { inspectionScene } from './inspectionScene.ts';

const tau = Math.PI * 2;
const count = 50; // 50 × 0.10 ct
const pitch = 3.38;
const claspLength = 9;
const radius = (count*pitch + claspLength)/tau;

const poses = {
  Front: {yaw:-.53, pitch:-.96, span:64, focus:0},
  Top: {yaw:0, pitch:0, span:67, focus:0},
  Diamonds: {yaw:-.08, pitch:-1.15, span:11, focus:-radius},
  Clasp: {yaw:.04, pitch:1.15, span:18, focus:radius},
};

// Round brilliant, with the girdle in the XY plane. Split the table into
// triangular reflections of the pavilion so it flashes as the wrist turns.
function brilliant() {
  const vertices: number[] = [], normals: number[] = [], colours: number[] = [];
  function ring(i: number, r: number, z: number) {
    return new T.Vector3(r*Math.cos(i*tau/16),r*Math.sin(i*tau/16),z);
  }
  function facet(a: T.Vector3,b: T.Vector3,c: T.Vector3,light: number,normal?: T.Vector3) {
    const n = normal ?? new T.Triangle(a,b,c).getNormal(new T.Vector3());
    for (const p of [a,b,c]) {
      vertices.push(p.x,p.y,p.z);
      normals.push(n.x,n.y,n.z);
      colours.push(light*.87,light*.94,light);
    }
  }
  // Break up the broad faces with smaller reflections. Their virtual normals
  // point at different studio panels, giving each cut a moving highlight.
  function flash(a: T.Vector3,b: T.Vector3,c: T.Vector3,i: number) {
    const split = a.clone().lerp(b,.5).lerp(c,.38);
    facet(a,b,split,2.6);
    facet(b,c,split,i%2 ? .28 : 2.8,ring(i+5,.65,.76).normalize());
    facet(c,a,split,i%2 ? 1.9 : .38,ring(i-3,.43,.9).normalize());
  }
  const centre = new T.Vector3(0,0,.48);
  const point = new T.Vector3(0,0,-1.34);
  for (let i=0;i<16;i++) {
    const a = ring(i,1.53,0), b = ring(i+1,1.53,0);
    const c = ring(i,1.53,-.07), d = ring(i+1,1.53,-.07);
    const star = ring(i%2 ? i : i+1,1.14,.32);
    const table = ring(i%2 ? i+1 : i,.86,.48);
    facet(a,c,d,1.6);
    facet(a,d,b,1.6);
    facet(c,point,d,i%2 ? 1.6 : .38);
    flash(a,b,star,i);
    if (i%2) {
      flash(star,b,table,i+2);
      flash(star,table,ring(i-1,.86,.48),i-1);
    } else {
      flash(a,star,table,i-2);
    }
    const mid = ring(i%2 ? i : i+1,.795,.48);
    const inner = ring(i%2 ? i : i+1,.38,.48);
    const arrow = ring(i%2 ? i+1 : i,.52,.48);
    const glint = ring(i+6,.76,.65).normalize();
    facet(centre,i%2 ? inner : arrow,i%2 ? arrow : inner,i%2 ? .16 : 2.6,ring(i,.48,.88).normalize());
    facet(arrow,i%2 ? inner : table,i%2 ? table : inner,i%2 ? 3.5 : .55,ring(i+2,.7,.71).normalize());
    facet(inner,i%2 ? mid : table,i%2 ? table : mid,i%2 ? 2.3 : .46,glint);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  return geo;
}

function inscription(edition: number, run: number) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;
  const satin = ctx.createLinearGradient(0,0,1024,230);
  satin.addColorStop(0,'#aaaeb3');
  satin.addColorStop(.35,'#fffdfa');
  satin.addColorStop(1,'#b1b7c2');
  ctx.fillStyle = satin;
  ctx.fillRect(0,0,1024,320);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#27303b';
  ctx.font = 'bold 54px Georgia, serif';
  ctx.fillText('T H E   V A U L T',512,89);
  ctx.font = 'bold 104px Times New Roman, serif';
  ctx.fillText('No. ' + String(edition).padStart(2,'0') + ' / ' + run,512,227);
  ctx.font = 'bold 44px Georgia, serif';
  ctx.fillText('750',108,175);
  ctx.fillText('5 CT',908,175);
  for (const x of [212,810]) ctx.fillRect(x,88,3,144);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

export function tennisBraceletScene(canvas: HTMLCanvasElement, run: number) {
  const root = new T.Group();
  const whiteGold = new T.MeshStandardMaterial({color:0xfff9ef,metalness:.93,roughness:.17});
  const dark = new T.MeshStandardMaterial({color:0x59616d,metalness:.82,roughness:.32});
  const diamond = new T.MeshStandardMaterial({
    vertexColors:true,metalness:.69,roughness:.06,emissive:0x243045,
  });

  // Each link rides the same arc, leaving the length of the box clasp free.
  // Local +Z points out through the diamond. Instance each part across the row.
  const links = Array.from({length:count},(_,i) => {
    const angle = (claspLength/2+(i+.5)*pitch)/radius;
    return new T.Matrix4().makeRotationZ(angle)
      .multiply(new T.Matrix4().makeTranslation(0,radius,0))
      .multiply(new T.Matrix4().makeRotationX(-Math.PI/2));
  });
  function repeat(geo: T.BufferGeometry, mat: T.Material, offsets = [new T.Matrix4()]) {
    const mesh = new T.InstancedMesh(geo,mat,count*offsets.length);
    links.forEach((link,i) => offsets.forEach((offset,j) => {
      const matrix = link.clone().multiply(offset);
      if (mat === diamond) matrix.multiply(new T.Matrix4().makeRotationZ(i*2.4));
      mesh.setMatrixAt(i*offsets.length+j,matrix);
    }));
    root.add(mesh);
  }
  repeat(brilliant().translate(0,0,.82),diamond);
  // Open galleries admit light beneath each stone.
  repeat(new T.TorusGeometry(1.24,.18,10,40).translate(0,0,.39),whiteGold);
  repeat(new T.TorusGeometry(1.06,.23,10,40).translate(0,0,-.91),whiteGold);
  const prongs = Array.from({length:4},(_,i) => new T.Matrix4().makeRotationZ((i+.5)*tau/4));
  repeat(new T.CapsuleGeometry(.19,1.94,5,12).rotateX(Math.PI/2).rotateY(.21)
    .translate(1.34,0,.03),whiteGold,prongs);
  repeat(new T.SphereGeometry(.235,16,10).translate(1.52,0,1.02),whiteGold,prongs);
  repeat(new T.CylinderGeometry(.36,.36,1.08,20).rotateZ(Math.PI/2)
    .translate(1.31,0,-.56),whiteGold,[new T.Matrix4(),new T.Matrix4().makeRotationZ(Math.PI)]);
  repeat(new T.CylinderGeometry(.32,.32,1.64,16).translate(1.65,0,-.56),whiteGold);
  repeat(new T.CylinderGeometry(.17,.17,1.68,16).translate(1.65,0,-.56),dark);

  const clasp = new T.Group();
  root.add(clasp);
  clasp.position.y = radius;
  clasp.rotation.x = -Math.PI/2;
  const engraving = new T.MeshStandardMaterial({map:inscription(1,run),metalness:.56,roughness:.38});
  box(clasp,whiteGold,8.96,3.34,2.24,.32,0,0,0);
  box(clasp,dark,7.88,2.66,.1,.04,0,0,1.1);
  part(clasp,new T.PlaneGeometry(7.65,2.43),engraving,0,0,1.16);
  for (const side of [-1,1]) {
    box(clasp,whiteGold,.42,3.44,2.31,.12,side*4.22,0,0);
    box(clasp,whiteGold,1,1.68,1.1,.22,side*4.59,0,-.48);
    // Hinged safety catches on either side of the clasp.
    for (const x of [-2.5,2.5]) {
      part(clasp,new T.CylinderGeometry(.38,.38,.52,24),whiteGold,x,side*1.86,0);
    }
    box(clasp,whiteGold,5.55,.32,.49,.15,0,side*2.02,0);
  }
  function setEdition(n: number) {
    engraving.map?.dispose();
    engraving.map = inscription(n,run);
  }
  return inspectionScene(canvas,root,{...poses,Back:poses.Clasp},setEdition,() => 1);
}
