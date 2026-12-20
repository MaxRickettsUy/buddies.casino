import * as T from 'three';
import { box, disc, part, teeth, turned } from './watchParts.ts';
import { print } from './watchPrint.ts';

// The two exhibition backs share the train. The case, weight and engraving differ.
export function wheelTrain(back: T.Group, satin: T.Material, bright: T.Material, dark: T.Material, gold: T.Material) {
  const tau = Math.PI * 2;
  const ruby = new T.MeshStandardMaterial({color:0xbd1746,metalness:.28,roughness:.18});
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
}
