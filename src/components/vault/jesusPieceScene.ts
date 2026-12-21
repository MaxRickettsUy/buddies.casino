import * as T from 'three';
import { inspectionScene } from './inspectionScene.ts';
import { jesusRelief } from './jesusRelief.ts';

const tau = Math.PI*2;
const poses = {
  Front:   { yaw:-.13, pitch:.04, span:58, focus:10 },
  Chain:   { yaw:0, pitch:0, span:141, focus:50 },
  Detail:  { yaw:-.31, pitch:.06, span:38, focus:1 },
  Reverse: { yaw:-Math.PI, pitch:0, span:43, focus:3 },
};

function necklace(gold: T.Material) {
  // A curb link twists in opposite directions on either side of its long
  // axis so the links interlock while lying flat against the wearer.
  const loop = new T.CatmullRomCurve3(Array.from({length:32},(_,i) => {
    const a = tau*i/32;
    return new T.Vector3(3.62*Math.cos(a),2.52*Math.sin(a),1.37*Math.sin(2*a));
  }),true);
  const link = new T.TubeGeometry(loop,64,1.13,12,true);
  const pos = link.attributes.position;
  for (let i=0;i<pos.count;i++) {
    pos.setZ(i,T.MathUtils.clamp(pos.getZ(i),-2.08,2.08));
  }
  link.computeVertexNormals();
  const path = new T.CatmullRomCurve3([
    new T.Vector3(0,23,0),new T.Vector3(12,30,0),new T.Vector3(30,60,-5),
    new T.Vector3(35,91,-11),new T.Vector3(24,106,-17),new T.Vector3(0,111,-20),
    new T.Vector3(-24,106,-17),new T.Vector3(-35,91,-11),new T.Vector3(-30,60,-5),
    new T.Vector3(-12,30,0),
  ],true);
  const count = Math.round(path.getLength()/4.65);
  const chain = new T.InstancedMesh(link,gold,count);
  for (let i=0;i<count;i++) {
    const p = path.getPointAt(i/count), tangent = path.getTangentAt(i/count);
    chain.setMatrixAt(i,new T.Matrix4().makeRotationZ(Math.atan2(tangent.y,tangent.x)).setPosition(p));
  }
  return chain;
}

function hallmark(edition: number, run: number) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const c = canvas.getContext('2d')!;
  c.translate(512,512);
  c.fillStyle = '#ffce73';
  c.fillRect(-512,-512,1024,1024);
  c.strokeStyle = '#a35b16';
  for (let i=0;i<240;i++) {
    c.rotate(tau/240);
    c.beginPath();
    c.moveTo(0,365);
    c.lineTo(0,510);
    c.stroke();
  }
  c.fillStyle = '#512508';
  c.textAlign = 'center';
  c.font = 'bold 47px Georgia,serif';
  c.fillText('T H E   V A U L T',0,-160);
  c.font = 'bold 236px Times New Roman,serif';
  c.fillText(String(edition).padStart(2,'0'),0,70);
  c.font = 'bold 46px Times New Roman,serif';
  c.fillText('O F   ' + run,0,158);
  c.font = 'bold 38px Times New Roman,serif';
  c.fillText('18K  ·  750',0,268);
  for (const y of [-121,200]) c.fillRect(-165,y,330,4);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

// Faceted crowns with alternating light and dark pavilion reflections.
function diamonds(centres: T.Vector3[]) {
  const vertices: number[] = [], colours: number[] = [];
  function facet(a: T.Vector3,b: T.Vector3,c: T.Vector3,light: number) {
    for (const p of [a,b,c]) {
      vertices.push(p.x,p.y,p.z);
      colours.push(.88*light,.95*light,light);
    }
  }
  function corner(i: number,r: number,z: number) {
    return new T.Vector3(r*Math.cos(tau*i/16),r*Math.sin(tau*i/16),z);
  }
  for (let i=0;i<16;i++) {
    const a = corner(i,.64,0), b = corner(i+1,.64,0);
    const c = corner(i+.5,.34,.28), d = corner(i+1.5,.34,.28);
    facet(a,b,c,i%2 ? .32 : 2.4);
    facet(c,b,d,i%2 ? 1.8 : .63);
    facet(c,d,new T.Vector3(0,0,.32),i%3 ? 1.4 : .24);
  }
  const cut = new T.BufferGeometry();
  cut.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  cut.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  cut.computeVertexNormals();
  const stones = new T.InstancedMesh(cut,new T.MeshStandardMaterial({
    vertexColors:true,metalness:.49,roughness:.09,emissive:0x384255,
  }),centres.length);
  centres.forEach((p,i) => stones.setMatrixAt(i,new T.Matrix4().makeRotationZ(i*2.4).setPosition(p)));
  return stones;
}

export function jesusPieceScene(canvas: HTMLCanvasElement, run: number) {
  const root = new T.Group();
  const gold = new T.MeshStandardMaterial({color:0xffb738,metalness:.92,roughness:.23});
  const bright = new T.MeshStandardMaterial({color:0xffcd62,metalness:.94,roughness:.16});
  const antique = new T.MeshStandardMaterial({color:0x643208,metalness:.74,roughness:.45});
  const engraving = new T.MeshStandardMaterial({map:hallmark(1,run),metalness:.64,roughness:.42});
  const gems: T.Vector3[] = [];
  function add(geo: T.BufferGeometry, mat: T.Material, x=0,y=0,z=0) {
    const mesh = new T.Mesh(geo,mat);
    mesh.position.set(x,y,z);
    root.add(mesh);
    return mesh;
  }
  root.add(necklace(bright),jesusRelief(gold,antique));

  // Gold halo with a channel of round stones and a signed reverse.
  add(new T.CylinderGeometry(15,15,2.2,144).rotateX(Math.PI/2),gold,0,3,-.94);
  for (const z of [-2,.18]) {
    add(new T.TorusGeometry(14.86,.27,12,144),bright,0,3,z);
    add(new T.TorusGeometry(13.08,.23,12,144),bright,0,3,z);
  }
  add(new T.RingGeometry(13.23,14.72,144),antique,0,3,.18);
  for (let i=0;i<62;i++) {
    const a = i*tau/62;
    gems.push(new T.Vector3(14*Math.cos(a),3+14*Math.sin(a),.26));
  }
  add(new T.CircleGeometry(12.97,144),engraving,0,3,-2.06).rotation.y = Math.PI;
  add(new T.TorusGeometry(9.45,.15,10,128),bright,0,3,-2.07);

  // A hollow bail threads around the low point of the chain.
  const bail = new T.Shape();
  bail.absellipse(0,0,4.1,5.7,0,tau,false,0);
  const opening = new T.Path();
  opening.absellipse(0,0,3,4.47,0,tau,true,0);
  bail.holes.push(opening);
  add(new T.ExtrudeGeometry(bail,{
    depth:5.6,bevelThickness:.19,bevelSize:.19,bevelSegments:4,curveSegments:48,
  }).translate(0,0,-2.8).rotateY(Math.PI/2),gold,0,23);
  for (let i=-2;i<=2;i++) {
    for (let j=-1;j<=1;j++) {
      gems.push(new T.Vector3(j*1.49,23+i*1.38,4.35-.12*i*i));
    }
  }
  for (const x of [-2.56,2.56]) {
    add(new T.TorusGeometry(4.26,.19,10,100).scale(1,1.36,1).rotateY(Math.PI/2),bright,x,23);
  }

  // Two crossing thorn branches wrap from temple to temple.
  for (const side of [-1,1]) {
    function branch(t: number) {
      return new T.Vector3(
        11.94*Math.sin(t),
        7.01+side*.78*Math.cos(8*t)+.87*t*t,
        3.95+4.44*Math.cos(t)-.33*t**6,
      );
    }
    const curve = new T.CatmullRomCurve3(Array.from({length:65},(_,i) => branch((i-32)*.047)));
    add(new T.TubeGeometry(curve,128,.54,10),side===1 ? bright : gold);
    for (let i=-5;i<=5;i++) {
      const p = branch(.25*i);
      const dir = new T.Vector3(.85*side,i%2 ? -1 : 1,.73).normalize();
      const thorn = add(new T.ConeGeometry(.41,2.5,10),bright);
      thorn.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir);
      thorn.position.copy(p).addScaledVector(dir,1.05);
    }
  }
  root.add(diamonds(gems));
  function setEdition(n: number) {
    engraving.map?.dispose();
    engraving.map = hallmark(n,run);
  }
  return inspectionScene(canvas,root,{...poses,Back:poses.Reverse},setEdition,() => .94);
}
