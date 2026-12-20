import * as T from 'three';
import { articulatedBand, box, disc, ink, movement, part, polygon, teeth, turned } from './watchParts.ts';
import { caps, grain, print } from './watchPrint.ts';

const tau = Math.PI*2;
const polar = (radius: number, angle: number) => new T.Vector2(Math.sin(angle)*radius, Math.cos(angle)*radius);

// Radius is measured to the flats. Each corner has a short, rounded transition.
function octagon(radius: number, inset: number) {
  const corners = Array.from({length:8},(_,i) => polar(radius/Math.cos(tau/16),(i+.5)*tau/8));
  const path = new T.Shape();
  for (let i=0; i<8; i++) {
    const p = corners[i];
    const a = p.clone().lerp(corners[(i+7)%8],inset);
    const b = p.clone().lerp(corners[(i+1)%8],inset);
    if (!i) path.moveTo(a.x,a.y);
    else path.lineTo(a.x,a.y);
    path.quadraticCurveTo(p.x,p.y,b.x,b.y);
  }
  path.closePath();
  return path;
}

function shell(parent: T.Group, mat: T.Material, radius: number, bore: number, z: number, height: number, bevel: number) {
  const shape = octagon(radius,.155);
  if (bore) shape.holes.push(new T.Path().absarc(0,0,bore,0,tau,false));
  const geometry = new T.ExtrudeGeometry(shape,{
    depth:height,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2,curveSegments:72,
  });
  const {position,uv} = geometry.attributes;
  for (let i=0; i<position.count; i++) uv.setXY(i,.5+position.getX(i)/44,.5+position.getY(i)/44);
  part(parent,geometry,mat,0,0,z);
}

// The dial is engraved as a grid of small stepped squares with a fine circular cut.
function dial() {
  return print(32,1536,c => {
    c.fillStyle = '#06172c';
    c.fillRect(-16,-16,32,32);
    const step = .885;
    const facet = c.createLinearGradient(-.4,-.4,.4,.4);
    ['#b0ddff','#6daced','#215893','#1c426a','#0a203e'].forEach((color,i) => facet.addColorStop(i/4,color));
    for (let i=-17; i<=17; i++) {
      for (let j=-17; j<=17; j++) {
        if (Math.hypot(i,j)>16.8) continue;
        c.save();
        c.translate(i*step,j*step);
        c.fillStyle = facet;
        c.fillRect(-.408,-.408,.816,.816);
        c.fillStyle = '#22578d';
        c.fillRect(-.337,-.337,.674,.674);
        c.restore();
      }
    }
    c.strokeStyle = '#8bd1ff49';
    c.lineWidth = .021;
    for (let r=.1; r<14.6; r+=.094) {
      c.beginPath();
      c.arc(0,0,r,0,tau);
      c.stroke();
    }
    const shade = c.createRadialGradient(-5,-7,.5,0,0,15);
    shade.addColorStop(0,'#89d3ff55');
    shade.addColorStop(.55,'#072d5726');
    shade.addColorStop(1,'#010925ab');
    c.fillStyle = shade;
    c.fillRect(-16,-16,32,32);
    c.strokeStyle = '#091e37';
    c.lineWidth = 1.65;
    c.beginPath();
    c.arc(0,0,15.19,0,tau);
    c.stroke();
    c.fillStyle = '#fcffff';
    for (let i=0; i<60; i++) {
      c.save();
      c.rotate(i*tau/60);
      const major = i%5 === 0;
      c.fillRect(major ? -.13 : -.06,-15.25,major ? .26 : .12,major ? .81 : .55);
      c.restore();
    }
    c.shadowColor = '#000c';
    c.shadowBlur = 4;
    c.shadowOffsetY = 2;
    crest(c,2.5,-8.15);
    caps(c,'BAUDEMARS',-5.94,1.52,.065,true);
    caps(c,'ROYAL FLUSH',5.84,1.04,.13,true);
    caps(c,'AUTOMATIC',7.31,.69,.17);
  });
}

function backRing(n: number) {
  return print(39,1536,c => {
    c.fillStyle = '#111821';
    function arc(label: string, bottom: boolean) {
      Array.from(label).forEach((ch,i) => {
        c.save();
        c.rotate((i-(label.length-1)/2)*(bottom ? -.056 : .066));
        caps(c,ch,bottom ? 15.3 : -15.3,1.2,0,true);
        c.restore();
      });
    }
    arc('BAUDEMARS',false);
    arc('0'+n+' / 03',true);
    for (const s of [-1,1]) {
      c.save();
      c.rotate(s*Math.PI/2);
      caps(c,s<0 ? 'THE VAULT' : 'ROYAL FLUSH',-15.35,.88,.13);
      c.restore();
    }
  });
}

function exhibitionBack(root: T.Group, satin: T.Material, bright: T.Material, dark: T.Material, glass: T.Material) {
  const back = new T.Group();
  back.rotation.y = Math.PI;
  root.add(back);
  const gold = new T.MeshStandardMaterial({color:0xffc36d,metalness:.65,roughness:.32});
  const ruby = new T.MeshStandardMaterial({color:0xbd1746,metalness:.28,roughness:.18});
  shell(back,bright,17.45,13.5,3.22,1.16,.39);
  shell(back,satin,17.28,13.62,4.76,.1,.06);
  const serial = ink(backRing(1));
  part(back,new T.CircleGeometry(19.5,144),serial,0,0,4.94);
  for (let i=0; i<8; i++) {
    const p = polar(16.32,(i+.5)*tau/8);
    disc(back,dark,.89,.09,4.95,p.x,p.y);
    disc(back,bright,.77,.09,5,p.x,p.y);
    box(back,dark,1.43,.14,.04,.02,p.x,p.y,5.06).rotation.z = i*1.78;
  }
  disc(back,dark,13.45,.3,3.35);
  const engine = print(27,768,c => {
    for (let y=-14; y<14; y+=.94) {
      for (let x=-14; x<14; x+=1.28) {
        const polish = c.createConicGradient(0,x,y);
        ['#252e39','#a6b2ba','#29333b','#87929b','#252e39'].forEach((v,i)=>polish.addColorStop(i/4,v));
        c.fillStyle=polish;
        c.beginPath();
        c.arc(x,y,.93,0,tau);
        c.fill();
      }
    }
  });
  part(back,new T.CircleGeometry(13.34,128),new T.MeshBasicMaterial({map:engine,color:0x949baa}),0,0,3.52);
  // Brass wheels, jeweled pivots and two bridges beneath the winding weight.
  for (const [x,y,r] of [[-5.6,4.9,4.76],[2.18,6.7,3.16],[6.9,2.36,3.26],[-6,-3.63,3.66],[3.4,-5,5.2]]) {
    const wheel = new T.Group();
    back.add(wheel);
    wheel.position.set(x,y,3.69);
    disc(wheel,dark,r-.24,.16,0);
    disc(wheel,bright,r*.5,.14,.015);
    turned(wheel,gold,[[r-.59,.08],[r-.17,.08],[r-.17,.19],[r-.59,.19]]);
    teeth(wheel,gold,r-.15,Math.round(11*r),.23,.15,.075);
    for (let i=0; i<3; i++) box(wheel,gold,.36,2*r-.6,.12,.04,0,0,.16).rotation.z=i*tau/6;
    disc(wheel,bright,1.12,.18,.2);
    disc(wheel,ruby,.5,.09,.33);
  }
  for (const sign of [-1,1]) {
    const bridge = box(back,satin,2.12,11,.32,.14,sign*9.9,0,4.08);
    bridge.rotation.z = -.25;
    for (const y of [-4,4]) disc(back,bright,.54,.16,4.31,sign*9.9+y*.25,y);
  }
  const rotor = new T.Group();
  back.add(rotor);
  const weight = new T.Shape();
  weight.absarc(0,0,12.67,Math.PI+.18,tau-.18,false);
  weight.absarc(0,0,9.32,tau-.18,Math.PI+.18,true);
  weight.closePath();
  part(rotor,new T.ExtrudeGeometry(weight,{depth:.25,bevelThickness:.08,bevelSize:.09,bevelSegments:2,curveSegments:64}),gold,0,0,4.52);
  for (const a of [-1.08,0,1.08]) {
    const p = polar(-5.2,-a);
    box(rotor,gold,1.53,10.5,.34,.12,p.x,p.y,4.65).rotation.z = a;
  }
  const rotorMark = print(26,768,c => {
    c.fillStyle = '#402813';
    crest(c,2.2,11);
    for (const s of [-1,1]) {
      const word = s===1 ? 'CALIBRE' : 'B • 41';
      Array.from(word).forEach((letter,i) => {
        c.save();
        c.rotate(.61*s-(i-(word.length-1)/2)*.088);
        caps(c,letter,11,1.05,0,true);
        c.restore();
      });
    }
  });
  part(rotor,new T.CircleGeometry(13,96),ink(rotorMark),0,0,4.88);
  disc(back,gold,2.45,.4,4.63);
  disc(back,bright,1.66,.2,4.87);
  disc(back,dark,.96,.1,5);
  disc(back,glass,13.37,.15,5.16).renderOrder = 2;
  return {
    rotor,
    setEdition(n: number) {
      serial.map?.dispose();
      serial.map = backRing(n);
    },
  };
}

// Openwork octagon around the maker's initial, repeated on the crown and rotor.
function crest(c: CanvasRenderingContext2D, size: number, y: number) {
  c.save();
  c.translate(0,y);
  c.strokeStyle = c.fillStyle;
  c.lineWidth = size*.045;
  c.beginPath();
  for (let i=0; i<8; i++) {
    const p = polar(size*.55,(i+.5)*tau/8);
    c.lineTo(p.x,p.y);
  }
  c.closePath();
  c.stroke();
  caps(c,'B',.03*size,.91*size,0,true);
  c.restore();
}

export function royalFlush() {
  const root = new T.Group();
  const satin = new T.MeshStandardMaterial({color:0xd6dde1,map:grain(768),metalness:.88,roughness:.32});
  const bright = new T.MeshStandardMaterial({color:0xf2f7ff,metalness:.97,roughness:.12});
  const steel = new T.MeshStandardMaterial({color:0xa6b1bf,metalness:.85,roughness:.29});
  const dark = new T.MeshStandardMaterial({color:0x121a22,metalness:.38,roughness:.45});
  const glass = new T.MeshPhysicalMaterial({color:0xbfdcff,metalness:.38,roughness:.07,transparent:true,opacity:.055,depthWrite:false});
  const lume = new T.MeshStandardMaterial({color:0xe2f7ff,emissive:0xedffff,roughness:.35});

  // Continuous shoulders taper into the first bracelet link.
  const shoulders: [number,number][] = [
    [-20.2,8.2],[-14.2,21.45],[14.2,21.45],[20.2,8.2],
    [20.2,-8.2],[14.2,-21.45],[-14.2,-21.45],[-20.2,-8.2],
  ];
  polygon(root,bright,shoulders,-2.75,3.9,.55);
  const top = polygon(root,satin,shoulders,1.6,.1,.04);
  const {position,uv} = top.geometry.attributes;
  for (let i=0; i<position.count; i++) uv.setXY(i,.5+position.getX(i)/42,.5+position.getY(i)/44);
  const openBracelet = articulatedBand(root,15,(link,i,length) => {
    const width = Math.max(17.8,26.8-i*1.54);
    const clasp = i>=13;
    box(link,bright,width,length-.55,2.93,.39,0,0,0);
    box(link,satin,width-.53,length-.68,.33,.14,0,0,1.4);
    box(link,steel,width-.53,length-.68,.32,.14,0,0,-1.4);
    for (const sign of [-1,1]) {
      const x = width*.246*sign;
      box(link,dark,3.84,3.12,2.87,.32,x,-length/2,0);
      box(link,bright,3.56,2.77,3.28,.34,x,-length/2,0);
      box(link,steel,3.23,2.42,.18,.08,x,-length/2,1.62);
      const pin = disc(link,dark,.53,.13,0,sign*width/2,0);
      pin.rotation.y = Math.PI/2;
    }
    if (clasp) box(link,satin,width-.4,length-.09,1.1,.3,0,0,-1.89);
  });
  openBracelet(0);

  const crown = new T.Group();
  root.add(crown);
  crown.position.set(20.46,0,-.64);
  crown.rotation.y = Math.PI/2;
  disc(crown,dark,2.85,.98,.21);
  disc(crown,bright,3.07,.36,.7);
  const hex = (r: number) => Array.from({length:6},(_,i):[number,number] => {
    const p = polar(r,i*tau/6);
    return [p.x,p.y];
  });
  polygon(crown,bright,hex(3.21),1,2.27,.19);
  polygon(crown,steel,hex(2.9),3.47,.1,.02);
  const stamp = print(5,256,c => { c.fillStyle='#0b151f'; crest(c,3.72,0); });
  part(crown,new T.CircleGeometry(2.45,64),ink(stamp),0,0,3.62);

  // Black gasket, polished chamfer and vertically brushed, fixed bezel.
  shell(root,dark,19.14,15.4,1.81,.55,.08);
  shell(root,bright,18.82,16.38,2.84,1.33,.52);
  shell(root,satin,18.73,16.2,4.7,.13,.085);
  turned(root,steel,[[15.24,2],[16.01,2],[16.01,4.63],[15.75,4.71],[15.24,2.2]]);
  for (let i=0; i<8; i++) {
    const a = (i+.5)*tau/8;
    const p = polar(18.03,a);
    const screw = new T.Group();
    root.add(screw);
    screw.position.set(p.x,p.y,4.93);
    screw.rotation.z = -a;
    polygon(screw,dark,hex(1.39),0,.015,.012);
    polygon(screw,bright,hex(1.18),.06,.06,.058);
    polygon(screw,satin,hex(1.12),.18,.01,.009);
    box(screw,dark,1.94,.17,.04,.018,0,0,.21);
  }
  const face = new T.MeshBasicMaterial({map:dial(),toneMapped:false});
  part(root,new T.CircleGeometry(15.39,160),face,0,0,2.24);
  for (let i=0; i<12; i++) {
    if (i===3) continue;
    const marker = new T.Group();
    marker.rotation.z = -i*tau/12;
    root.add(marker);
    for (const x of i===0 ? [-.69,.69] : [0]) {
      box(marker,dark,1.21,4.15,.19,.066,x,12.11,2.36);
      box(marker,bright,1.05,4.02,.38,.085,x,12.18,2.54);
      box(marker,lume,.6,3.48,.06,.03,x,12.18,2.75);
    }
  }
  const halo = new T.MeshBasicMaterial({
    transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    map:print(6,128,c => {
      const fade = c.createRadialGradient(0,0,0,0,0,3);
      fade.addColorStop(0,'#2dffdb88');
      fade.addColorStop(.5,'#04cdbb3a');
      fade.addColorStop(1,'#009fb000');
      c.fillStyle = fade;
      c.fillRect(-3,-3,6,6);
    }),
  });
  for (let i=0; i<12; i++) {
    if (i===3) continue;
    const a = i*tau/12, p = polar(12.1,a);
    part(root,new T.PlaneGeometry(4,8),halo,p.x,p.y,2.29).rotation.z=-a;
  }
  const calendar = new T.MeshBasicMaterial({toneMapped:false});
  box(root,steel,3.49,2.86,.16,.09,11.91,0,2.36);
  part(root,new T.PlaneGeometry(3.2,2.54),calendar,11.91,0,2.46);
  const hour = new T.Group(), minute = new T.Group(), seconds = new T.Group();
  root.add(hour,minute,seconds);
  function hand(parent: T.Group, length: number, w: number, z: number) {
    polygon(parent,bright,[[-w,-.9],[w,-.9],[w,length-.93],[0,length],[-w,length-.93]],z,.18,.06);
    box(parent,lume,2*w-.37,length-2.45,.06,.025,0,length/2+.08,z+.26);
  }
  hand(hour,10.15,.61,3);
  hand(minute,13.99,.46,3.42);
  box(seconds,bright,.175,18.35,.125,.047,0,5.5,4.06);
  box(seconds,bright,.43,2.17,.14,.068,0,-2.7,4.06);
  disc(root,bright,.94,1.38,3.68);
  disc(root,dark,.42,.09,4.41);
  disc(root,glass,15.78,.32,4.75).renderOrder = 2;
  const setTime = movement(hour,minute,seconds,calendar,day => print(3.2,256,c => {
    c.fillStyle = '#0b2341';
    c.fillRect(-1.6,-1.6,3.2,3.2);
    c.fillStyle = '#f4fcff';
    c.font = 'bold 2.17px Arial';
    c.fillText(String(day),0,.1);
  }));
  const {rotor,setEdition} = exhibitionBack(root,satin,bright,dark,glass);
  return {
    root, rotor, openBracelet, setTime, setEdition,
    setNight(on: boolean) {
      halo.visible = on;
      lume.emissive.set(on ? 0x54ffdd : 0xf4ffff);
      lume.emissiveIntensity = on ? 1.35 : .57;
      face.color.setScalar(on ? .045 : 1);
      calendar.color.setScalar(on ? .045 : 1);
    },
  };
}
