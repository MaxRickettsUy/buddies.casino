import * as T from 'three';
import { articulatedBand, box, disc, ink, movement, part, polygon, teeth, turned } from './watchParts.ts';
import { caps, grain, print } from './watchPrint.ts';
import { wheelTrain } from './wheelTrain.ts';

const tau = 2*Math.PI;

// The eight subtly bowed sides flow into short, round corners. Use the same
// outline for the dial, gasket, crystal and both edges of the bezel.
function porthole(r: number) {
  const path = new T.Shape();
  const point = (a: number, scale: number) => new T.Vector2(Math.sin(a)*scale*r,Math.cos(a)*scale*r);
  for (let i=0; i<8; i++) {
    const a = i*tau/8;
    const p = point(a-.29,1.026);
    const q = point(a+.29,1.026);
    const mid = point(a,1.017);
    const corner = point(a+tau/16,1.045);
    const end = point(a+tau/8-.29,1.026);
    if (!i) path.moveTo(p.x,p.y);
    path.quadraticCurveTo(mid.x,mid.y,q.x,q.y);
    path.quadraticCurveTo(corner.x,corner.y,end.x,end.y);
  }
  path.closePath();
  return path;
}

function mapped(g: T.BufferGeometry, width: number) {
  const {position,uv} = g.attributes;
  for (let i=0; i<position.count; i++) uv.setXY(i,.5+position.getX(i)/width,.5+position.getY(i)/width);
  return g;
}

function casing(root: T.Group, material: T.Material, radius: number, bore: number, base: number, depth: number, bevel: number) {
  const shape = porthole(radius);
  if (bore) shape.holes.push(porthole(bore));
  const g = new T.ExtrudeGeometry(shape,{depth,bevelSize:bevel,bevelThickness:bevel,bevelSegments:4,curveSegments:16});
  part(root,mapped(g,40),material,0,0,base);
}

function dialPrint() {
  return print(34,1536,c=>{
    const blue = c.createRadialGradient(-3,-6,0,0,0,16.5);
    ['#598ca8','#396787','#214766','#112f4a','#071728'].forEach((v,i)=>blue.addColorStop(i/4,v));
    c.fillStyle=blue;
    c.fillRect(-17,-17,34,34);
    for (let i=-16; i<=16; i++) {
      const y = i*1.06;
      const rib = c.createLinearGradient(0,y-.53,0,y+.53);
      rib.addColorStop(0,'#020b16d9');
      rib.addColorStop(.07,'#bce4ff74');
      rib.addColorStop(.19,'#bce4ff16');
      rib.addColorStop(.6,'#00132907');
      rib.addColorStop(.9,'#0011293d');
      rib.addColorStop(1,'#020917ed');
      c.fillStyle=rib;
      c.fillRect(-17,y-.53,34,1.065);
    }
    c.fillStyle='#f6fbff';
    for (let i=0; i<60; i++) {
      const angle = i*tau/60;
      const r = 15.48-.235*Math.cos(8*angle);
      c.beginPath();
      c.arc(Math.sin(angle)*r,-Math.cos(angle)*r,i%5 ? .092 : .135,0,tau);
      c.fill();
    }
    c.shadowColor='#001120';
    c.shadowBlur=3;
    c.shadowOffsetY=2;
    caps(c,'BATEK BHILIPPE',-7.35,1.44,.047,true);
    caps(c,'GENÈVE',-5.9,.84,.11,true);
    for (const side of [-1,1]) {
      c.save();
      c.translate(side*2.08,14.55);
      c.rotate(-side*.085);
      caps(c,side<0 ? 'SWISS' : 'MADE',0,.52,.06);
      c.restore();
    }
  });
}

// Round-ended batons have a narrow polished shoulder around the phosphor.
function baton(group:T.Group, mat:T.Material, width:number, height:number, depth:number, x:number, y:number, z:number) {
  const p=new T.Shape();
  const bevel=depth*.26;
  const r=width/2-bevel, d=(height-width)/2;
  p.absarc(0,d,r,0,Math.PI,false);
  p.absarc(0,-d,r,Math.PI,tau,false);
  p.closePath();
  part(group,new T.ExtrudeGeometry(p,{
    depth:depth-2*bevel,bevelSize:bevel,bevelThickness:bevel,bevelSegments:3,curveSegments:12,
  }),mat,x,y,z-depth/2+bevel);
}

function seal(c: CanvasRenderingContext2D, width: number, y: number) {
  c.save();
  c.translate(0,y);
  c.scale(width/4,width/4);
  c.strokeStyle=c.fillStyle;
  c.lineWidth=.085;
  c.beginPath();
  c.arc(0,0,1.95,0,tau);
  c.stroke();
  for (const side of [-1,1]) {
    c.save();
    c.scale(side,1);
    c.font='bold 2.58px Georgia, serif';
    c.fillText('B',.68,.05);
    c.restore();
  }
  c.restore();
}

function inscription(n: number) {
  return print(34,1280,c=>{
    c.fillStyle='#111a22';
    function arc(text: string, angle: number, lower = false) {
      Array.from(text).forEach((letter,i)=>{
        c.save();
        c.rotate(angle+(i-(text.length-1)/2)*(lower ? -.07 : .07));
        caps(c,letter,lower ? 15 : -15,1.11,0,true);
        c.restore();
      });
    }
    arc('BATEK BHILIPPE',0);
    arc('NAUTILUS',tau/4);
    arc('THE VAULT',-tau/4);
    arc('No. 0'+n+' / 03',0,true);
    c.rotate(tau/8);
    for (let i=0; i<4; i++) {
      c.rotate(tau/4);
      c.fillRect(-.24,-15.24,.48,.48);
    }
  });
}

function displayBack(root: T.Group, satin: T.Material, polish: T.Material, dark: T.Material, glass: T.Material) {
  const back = new T.Group();
  back.rotation.y=Math.PI;
  root.add(back);
  const gold = new T.MeshStandardMaterial({color:0xffcc78,metalness:.78,roughness:.29});
  turned(back,polish,[[13.36,2.75],[17.55,2.75],[17.5,3.65],[16.6,4.75],[13.58,4.75],[13.36,4.48]]);
  turned(back,satin,[[13.63,4.74],[16.44,4.74],[16.38,4.84],[13.68,4.84]]);
  const label = ink(inscription(1));
  part(back,new T.CircleGeometry(17,160),label,0,0,4.87);
  wheelTrain(back,satin,polish,dark,gold);

  // Solid half-moon winding mass with sunburst brushing and an engraved rim.
  const rotor = new T.Group();
  back.add(rotor);
  const weight = new T.Shape();
  weight.absarc(0,0,12.87,Math.PI,tau,false);
  weight.lineTo(0,2.4);
  weight.closePath();
  part(rotor,new T.ExtrudeGeometry(weight,{depth:.28,bevelSize:.11,bevelThickness:.09,bevelSegments:3,curveSegments:72}),gold,0,0,4.46);
  const foil = print(26,1024,c=>{
    const sweep=c.createConicGradient(.18,0,0);
    ['#f7cc78','#fff0bd','#b77a32','#fdcf78','#9e621e','#ffe4a3','#cb8833','#f7cc78'].forEach((v,i)=>sweep.addColorStop(i/7,v));
    c.fillStyle=sweep;
    c.beginPath();
    c.arc(0,0,12.77,0,Math.PI);
    c.fill();
    for (let i=0; i<300; i++) {
      c.save();
      c.rotate((i+.5)*Math.PI/300-Math.PI/2);
      c.fillStyle = i%3 ? '#ffebc139' : '#7136053c';
      c.fillRect(0,2,.021,10.72);
      c.restore();
    }
    c.strokeStyle='#765218';
    for (const r of [10.25,12.31,12.49]) {
      c.beginPath();
      c.lineWidth=.065;
      c.arc(0,0,r,.025,Math.PI-.025);
      c.stroke();
    }
    c.fillStyle='#70420c';
    seal(c,4.93,6.47);
    const title='B A T E K   B H I L I P P E';
    Array.from(title).forEach((ch,i)=>{
      c.save();
      c.rotate(((title.length-1)/2-i)*.063);
      caps(c,ch,11.29,1.02,0,true);
      c.restore();
    });
  });
  part(rotor,new T.CircleGeometry(13,128),ink(foil),0,0,4.85);
  disc(back,gold,2.57,.34,4.72);
  disc(back,polish,1.98,.17,4.97);
  disc(back,dark,1.28,.09,5.1);
  disc(back,gold,.77,.085,5.18);
  disc(back,glass,13.43,.13,5.33).renderOrder=2;
  return {
    rotor,
    setEdition(n: number) {
      label.map?.dispose();
      label.map=inscription(n);
    },
  };
}

export function nautilus() {
  const root = new T.Group();
  const satin = new T.MeshStandardMaterial({map:grain(768),color:0xd9dfe6,metalness:.88,roughness:.34});
  const polish = new T.MeshStandardMaterial({color:0xe3e9ee,metalness:.94,roughness:.105});
  const silver = new T.MeshStandardMaterial({color:0xe6effa,metalness:.74,roughness:.245});
  const dark = new T.MeshStandardMaterial({color:0x152332,metalness:.52,roughness:.32});
  const lume = new T.MeshStandardMaterial({color:0xf5fff3,emissive:0xefefe1,roughness:.48});
  const glass = new T.MeshPhysicalMaterial({
    color:0xb5d3ff,metalness:.23,roughness:.065,transparent:true,depthWrite:false,opacity:.047,
  });

  // Each polished centre link straddles the hinge between two broad H links.
  const linkFinish = polish.clone();
  linkFinish.roughness=.185;
  const openBracelet = articulatedBand(root,13,(link,i,length)=>{
    const width = Math.max(16.2,24.9-i*1.44);
    const center = width*.45;
    box(link,polish,width,length-.09,2.87,.48,0,0,0);
    box(link,satin,width-.55,length-.24,3.01,.35,0,0,0);
    box(link,dark,center+.08,length*.68,2.99,.47,0,-length/2,.015);
    const bridge=box(link,linkFinish,center,length*.67,3.39,.68,0,-length/2,.07);
    const {position,normal}=bridge.geometry.attributes;
    const n=new T.Vector3();
    for (let j=0;j<position.count;j++) {
      const y=position.getY(j);
      position.setZ(j,position.getZ(j)-.053*y*y);
      n.fromBufferAttribute(normal,j);
      n.y+=.106*y*n.z;
      n.normalize();
      normal.setXYZ(j,n.x,n.y,n.z);
    }
    for (const sign of [-1,1]) {
      disc(link,dark,.49,.06,0,sign*width/2,0).rotation.y=Math.PI/2;
      disc(link,silver,.36,.08,0,sign*width/2,0).rotation.y=Math.PI/2;
    }
    if (i===12) box(link,satin,width-.68,length-.15,.8,.32,0,0,-1.64);
  });

  for (const sign of [-1,1]) {
    const shoulder = polygon(root,satin,[[-16.4,9.6],[16.4,9.6],[12.74,20.86],[-12.74,20.86]],-2.67,3.96,.29);
    mapped(shoulder.geometry,36);
    const {position,normal}=shoulder.geometry.attributes;
    const n=new T.Vector3();
    for (let j=0;j<position.count;j++) {
      const d=Math.max(0,position.getY(j)-14);
      position.setZ(j,position.getZ(j)-.033*d*d);
      n.fromBufferAttribute(normal,j);
      n.y+=.066*d*n.z;
      n.normalize();
      normal.setXYZ(j,n.x,n.y,n.z);
    }
    shoulder.scale.y=sign;
  }
  casing(root,polish,18.81,0,-2.67,3.35,.43);
  casing(root,dark,18.86,15.9,1.14,.36,.085);
  casing(root,polish,18.44,16.39,2.02,1.61,.49);
  casing(root,satin,18.33,16.28,4.12,.085,.068);

  // Porthole hinges. The split cheek on the right protects the fluted crown.
  for (const sign of [-1,1]) {
    const h=sign===1 ? 3.01 : 12.54;
    const ys=sign===1 ? [-4.76,4.76] : [0];
    for (const y of ys) {
      box(root,polish,4.32,h,4.83,.53,19.15*sign,y,-.46);
      box(root,satin,2.78,h-.37,.33,.15,19.73*sign,y,1.93);
      box(root,dark,.15,h-.58,.1,.033,19.6*sign,y,2.1);
    }
  }
  const crown=new T.Group();
  crown.rotation.y=tau/4;
  crown.position.set(18.8,0,-.46);
  root.add(crown);
  disc(crown,dark,2.35,1.1,.49);
  turned(crown,polish,[[0,.48],[2.69,.48],[2.97,.75],[2.97,3.24],[2.61,3.59],[0,3.59]]);
  teeth(crown,silver,2.91,32,.28,2.28,2);
  const stamp = print(5,256,c=>{ c.fillStyle='#132435'; seal(c,4,0); });
  part(crown,new T.CircleGeometry(2.5,64),ink(stamp),0,0,3.61);

  const dial = new T.MeshBasicMaterial({map:dialPrint(),toneMapped:false});
  part(root,mapped(new T.ShapeGeometry(porthole(16.21),24),34),dial,0,0,1.64);
  const glow = new T.MeshBasicMaterial({
    blending:T.AdditiveBlending,transparent:true,depthWrite:false,
    map:print(6,128,c=>{
      const g=c.createRadialGradient(0,0,0,0,0,3);
      g.addColorStop(0,'#7affae87');
      g.addColorStop(1,'#17b5ac00');
      c.fillStyle=g;
      c.fillRect(-3,-3,6,6);
    }),
  });
  for (let i=0;i<12;i++) {
    if (i===3) continue;
    const index=new T.Group();
    index.rotation.z=-i*tau/12;
    root.add(index);
    const y=i%3 ? 13.25 : 12.99;
    for (const x of i===0 ? [-.81,.81] : [0]) {
      box(index,dark,1.51,4.17,.17,.08,x,y,1.75);
      box(index,polish,1.37,4.04,.37,.15,x,y,1.98);
      box(index,lume,.87,3.46,.14,.068,x,y,2.21);
      part(index,new T.PlaneGeometry(4.5,7.64),glow,x,y-.44,1.68);
    }
  }
  const calendar=new T.MeshBasicMaterial({toneMapped:false});
  box(root,dark,3.93,3.19,.14,.06,12.78,0,1.79);
  box(root,silver,3.75,3.01,.13,.05,12.78,0,1.92);
  part(root,new T.PlaneGeometry(3.43,2.76),calendar,12.78,0,2.01);
  const hour=new T.Group(),minute=new T.Group(),seconds=new T.Group();
  root.add(hour,minute,seconds);
  function hand(parent:T.Group,length:number,width:number,z:number) {
    baton(parent,polish,width,length+1.04,.21,0,(length-1.04)/2,z);
    baton(parent,lume,width-.53,length-1.72,.086,0,(length+1.02)/2,z+.15);
  }
  hand(hour,10.36,1.59,2.65);
  hand(minute,14.34,1.28,3.1);
  box(seconds,silver,.16,19.13,.1,.04,0,5.75,3.55);
  box(seconds,silver,.37,2.66,.115,.05,0,-2.68,3.55);
  disc(root,polish,.86,1.31,3.13);
  disc(root,silver,.53,.065,3.82);
  disc(root,dark,.28,.055,3.9);
  const crystal = part(root,new T.ShapeGeometry(porthole(15.91),24),glass,0,0,4.29);
  crystal.renderOrder=2;

  const setTime=movement(hour,minute,seconds,calendar,day=>print(3.43,256,c=>{
    c.fillStyle='#fffefa';
    c.fillRect(-1.72,-1.72,3.44,3.44);
    c.fillStyle='#0a1320';
    c.font='bold 2.25px Arial';
    c.fillText(String(day),0,.125);
  }));
  const {rotor,setEdition}=displayBack(root,satin,polish,dark,glass);
  return {
    root,openBracelet,setTime,rotor,setEdition,
    setNight(on:boolean) {
      lume.emissive.setHex(on ? 0x5cfba4 : 0xefefe1);
      lume.emissiveIntensity=on ? 1.28 : .57;
      glow.visible=on;
      dial.color.setScalar(on ? .038 : 1);
      calendar.color.setScalar(on ? .058 : 1);
    },
  };
}
