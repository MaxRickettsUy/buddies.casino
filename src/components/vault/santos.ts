import * as T from 'three';
import { articulatedBand, box, disc, ink, movement, part, polygon } from './watchParts.ts';
import { caps, grain, print } from './watchPrint.ts';

const tau = 2*Math.PI;

function rounded(w: number, h: number, r: number) {
  const p = new T.Shape();
  const x=w/2, y=h/2;
  p.moveTo(x-r,y);
  p.lineTo(-x+r,y);
  p.absarc(-x+r,y-r,r,tau/4,tau/2,false);
  p.lineTo(-x,-y+r);
  p.absarc(-x+r,-y+r,r,tau/2,3*tau/4,false);
  p.lineTo(x-r,-y);
  p.absarc(x-r,-y+r,r,3*tau/4,tau,false);
  p.lineTo(x,y-r);
  p.absarc(x-r,y-r,r,0,tau/4,false);
  return p;
}

// Map the face in millimetres so the grain, numerals and engraving stay square.
function mapped(g: T.BufferGeometry, size: number) {
  const {position,uv} = g.attributes;
  for (let i=0; i<position.count; i++) uv.setXY(i,.5+position.getX(i)/size,.5+position.getY(i)/size);
  return g;
}

function plate(group: T.Group, mat: T.Material, shape: T.Shape, z: number, depth: number, bevel: number) {
  const g = new T.ExtrudeGeometry(shape,{depth,bevelSize:bevel,bevelThickness:bevel,bevelSegments:3,curveSegments:24});
  return part(group,mapped(g,42),mat,0,0,z);
}

// Tall individual strokes and fine serifs keep the clockmaker's IIII and VIII
// legible even when the square dial is reduced to a catalogue thumbnail.
function numeral(c: CanvasRenderingContext2D, label: string, x: number, width: number) {
  const advances = Array.from(label,ch=>ch==='I' ? .91 : 1.84);
  const total = advances.reduce((a,b)=>a+b,0);
  c.save();
  c.translate(x,-10.27);
  c.scale(width/total,1);
  c.translate(-total/2,0);
  for (const [index,ch] of Array.from(label).entries()) {
    const w=advances[index];
    if (ch==='I') c.fillRect(.205,-2,.5,4);
    else if (ch==='V') {
      c.fill(new Path2D('M0 -2 H.54 L1.07 1.08 L1.67 -2 H1.84 L1.04 2.14 H.82 Z'));
    } else {
      c.fill(new Path2D('M0 -2 H.56 L1.84 2 H1.28 Z'));
      c.fill(new Path2D('M1.66 -2 H1.84 L.18 2 H0 Z'));
    }
    for (const y of [-2.1,1.98]) {
      if (ch==='I') c.fillRect(.014,y,w-.028,.12);
      else if (ch==='X' || y<0) {
        const thick = y<0 ? .76 : .42;
        c.fillRect(-.02,y,thick,.12);
        c.fillRect(w-(1.18-thick),y,1.2-thick,.12);
      }
    }
    c.translate(w,0);
  }
  c.restore();
}

function dialPrint() {
  return print(26,1536,c=>{
    const opal=c.createRadialGradient(-5,-8,0,0,0,17);
    ['#fffefa','#f6f5ee','#e7e6e0','#c6c5c2'].forEach((v,i)=>opal.addColorStop(i/3,v));
    c.fillStyle=opal;
    c.fillRect(-13,-13,26,26);
    c.fillStyle=c.strokeStyle='#0e1018';
    const rows = [
      ['XI','XII','I'], ['II','III','IIII'], ['V','VI','VII'], ['VIII','IX','X'],
    ];
    const widths = [[4.18,5.68,1.45],[2.68,4.31,4.62],[3.35,4.35,4.62],[4.82,4.46,3.24]];
    for (const [i,row] of rows.entries()) {
      c.save();
      c.rotate(i*tau/4);
      for (let j=0; j<3; j++) numeral(c,row[j],(j-1)*5.52,widths[i][j]);
      c.restore();
    }
    for (const r of [7.09,7.77]) {
      c.lineWidth=.09;
      c.strokeRect(-r,-r,r*2,r*2);
    }
    for (let i=0; i<4; i++) {
      c.save();
      c.rotate(i*tau/4);
      for (let k=-7; k<=7; k++) {
        const w=k%5===0 ? .32 : .093;
        c.fillRect(k*.982-w/2,-7.75,w,.65);
      }
      c.restore();
    }
    caps(c,'BARTIER',-5.18,1.97,.045,true);
    caps(c,'AUTOMATIC',5.13,.78,.117);
  });
}

function engraving(n: number) {
  return print(32,1024,c=>{
    c.fillStyle=c.strokeStyle='#1a2028';
    c.lineWidth=.08;
    c.beginPath();
    c.roundRect(-12,-12,24,24,3.4);
    c.stroke();
    c.font='italic 4.5px Georgia, serif';
    c.fillText('Bartier',0,-6.6);
    caps(c,'SANTOS',-1.8,1.33,.38,true);
    caps(c,'AUTOMATIC',.28,.82,.19);
    c.fillRect(-3.3,2.64,6.6,.09);
    caps(c,'THE VAULT',5.07,.88,.26);
    caps(c,'No. 0'+n+'  /  03',7.98,1.38,.105,true);
  });
}

// Each end of the bezel sweeps out toward the bracelet between the lugs.
function bezelShape() {
  const p=new T.Shape();
  p.moveTo(-15.97,9.4);
  p.lineTo(-15.97,-9.4);
  p.bezierCurveTo(-15.97,-15,-10.13,-15.1,-10.13,-20.65);
  p.lineTo(10.13,-20.65);
  p.bezierCurveTo(10.13,-15.1,15.97,-15,15.97,-9.4);
  p.lineTo(15.97,9.4);
  p.bezierCurveTo(15.97,15,10.13,15.1,10.13,20.65);
  p.lineTo(-10.13,20.65);
  p.bezierCurveTo(-10.13,15.1,-15.97,15,-15.97,9.4);
  p.closePath();
  p.holes.push(rounded(26.4,26.4,4.12));
  return p;
}

// Roll the case and bezel down to the first bracelet hinge.
const bend = .043, shoulder = 12.3;
function curve(g: T.BufferGeometry) {
  const {position,normal}=g.attributes;
  const n=new T.Vector3();
  for (let i=0; i<position.count; i++) {
    const y=position.getY(i);
    const d=Math.max(0,Math.abs(y)-shoulder);
    position.setZ(i,position.getZ(i)-bend*d*d);
    n.fromBufferAttribute(normal,i);
    n.y+=Math.sign(y)*2*bend*d*n.z;
    n.normalize();
    normal.setXYZ(i,n.x,n.y,n.z);
  }
}

export function santos() {
  const root=new T.Group();
  const brushed=new T.MeshStandardMaterial({map:grain(640),color:0xd9dfe3,metalness:.82,roughness:.32});
  const polish=new T.MeshStandardMaterial({color:0xe1e6ee,metalness:.91,roughness:.145});
  const bezel=polish.clone();
  bezel.roughness=.21;
  const pins=polish.clone();
  pins.metalness=.77;
  pins.roughness=.28;
  const slot=new T.MeshStandardMaterial({color:0x191c21,metalness:.54,roughness:.41});
  const glass=new T.MeshPhysicalMaterial({color:0xddeaff,roughness:.045,metalness:.14,transparent:true,depthWrite:false,opacity:.048});
  function screw(parent: T.Group, mat: T.Material, x: number,y: number,z: number,r: number,a: number) {
    disc(parent,slot,r,.048,z,x,y);
    disc(parent,mat,r*.9,.077,z+.047,x,y);
    box(parent,slot,r*1.74,.16,.045,.018,x,y,z+.093).rotation.z=a;
  }

  const openBracelet=articulatedBand(root,14,(link,i,len)=>{
    const width=Math.max(17.1,21.36-i*.72);
    box(link,polish,width,len-.07,2.87,.44,0,0,0);
    box(link,brushed,width-.53,len-.29,2.99,.3,0,0,0);
    for (const sign of [-1,1]) {
      screw(link,pins,sign*(width/2-2.3),0,1.49,.88,(i*1.24+sign*.49));
      disc(link,slot,.4,.08,0,sign*width/2,0).rotation.y=Math.PI/2;
    }
    if (i===13) box(link,brushed,width-.4,len-.05,.95,.24,0,0,-1.71);
  });

  // Tapered shoulders and softly rounded corners surround the inset crystal.
  const body=new T.Shape();
  body.moveTo(-17,10);
  body.lineTo(-17,-10);
  body.quadraticCurveTo(-17,-14.8,-11,-20.49);
  body.lineTo(11,-20.49);
  body.quadraticCurveTo(17,-14.8,17,-10);
  body.lineTo(17,10);
  body.quadraticCurveTo(17,14.8,11,20.49);
  body.lineTo(-11,20.49);
  body.quadraticCurveTo(-17,14.8,-17,10);
  curve(plate(root,polish,body,-2.28,3.74,.5).geometry);
  curve(plate(root,brushed,body,1.96,.14,.05).geometry);
  curve(plate(root,bezel,bezelShape(),2.51,1.3,.32).geometry);
  for (const x of [-1,1]) for (const y of [-1,1]) {
    screw(root,brushed,x*14.52,y*8.81,4.14,.97,x*y*.62+.28);
    const sloped = new T.Group();
    sloped.position.set(x*8.81,y*14.6,4.14-bend*(14.6-shoulder)**2);
    sloped.rotation.x = -y*Math.atan(2*bend*(14.6-shoulder));
    root.add(sloped);
    screw(sloped,brushed,0,0,0,.98,x*y*1.09-.6);
  }

  // Crown guards and seven-sided crown with a faceted blue stone.
  for (const sign of [-1,1]) {
    const guard=polygon(root,brushed,[[16.9,3.29],[19.01,3.29],[18.25,5.1],[16.9,6.28]],-1.84,2.99,.23);
    guard.scale.y=sign;
  }
  const crown=new T.Group();
  root.add(crown);
  crown.position.set(17.45,0,-.22);
  crown.rotation.y=Math.PI/2;
  disc(crown,slot,2.48,.6,.2);
  polygon(crown,bezel,Array.from({length:7},(_,i):[number,number]=>[2.86*Math.cos(i*tau/7),2.86*Math.sin(i*tau/7)]),.49,1.91,.18);
  disc(crown,polish,2.35,.22,2.64);
  const jewel=new T.MeshPhysicalMaterial({color:0x0633b2,metalness:.4,roughness:.13,clearcoat:1,flatShading:true,emissive:0x03174f});
  part(crown,new T.IcosahedronGeometry(2.13,0),jewel,0,0,2.64).scale.z=.61;

  const face=new T.MeshBasicMaterial({map:dialPrint(),toneMapped:false});
  part(root,mapped(new T.ShapeGeometry(rounded(26,26,4),24),26),face,0,0,2.19);
  plate(root,glass,rounded(25.86,25.86,3.88),4.18,.13,.075).renderOrder=2;
  const hour=new T.Group(), minute=new T.Group(), seconds=new T.Group();
  root.add(hour,minute,seconds);
  const blue=new T.MeshStandardMaterial({color:0x083897,metalness:.73,roughness:.22,emissive:0x001650});
  const navy=new T.MeshStandardMaterial({color:0x00133f,metalness:.74,roughness:.24,emissive:0x00082e});
  function sword(group: T.Group,len: number,w: number,z: number) {
    polygon(group,navy,[[-w*.28,-.87],[w*.28,-.87],[w,2.86],[0,len],[-w,2.86]],z,.12,.045);
    polygon(group,blue,[[0,-.87],[w*.28,-.87],[w,2.86],[0,len]],z+.17,.02,.009);
  }
  sword(hour,7.25,.61,2.7);
  sword(minute,10.8,.49,3.14);
  box(seconds,navy,.142,15.65,.086,.035,0,4.45,3.68);
  box(seconds,blue,.275,1.76,.12,.04,0,-2.55,3.68);
  disc(root,navy,.82,1.15,3.26);
  disc(root,polish,.44,.1,3.88);
  disc(root,blue,.24,.085,3.97);
  const setTime=movement(hour,minute,seconds);

  const back=new T.Group();
  root.add(back);
  back.rotation.y=Math.PI;
  plate(back,polish,rounded(31.75,31.75,5.26),3,.72,.32);
  plate(back,brushed,rounded(31.38,31.38,4.9),4.04,.1,.04);
  const serial=ink(engraving(1));
  part(back,new T.PlaneGeometry(32,32),serial,0,0,4.2);
  for (const x of [-1,1]) for (const y of [-1,1]) {
    screw(back,polish,x*13.81,y*8.72,4.18,.92,x*y*.93);
    screw(back,polish,x*8.72,y*13.81,4.18,.92,x*y*1.57);
  }
  return {
    root,openBracelet,setTime,
    setEdition(n: number) {
      serial.map?.dispose();
      serial.map=engraving(n);
    },
    setTwoTone(on: boolean) {
      bezel.color.setHex(on ? 0xffc15a : 0xe1e6ee);
      pins.color.copy(bezel.color);
    },
  };
}
