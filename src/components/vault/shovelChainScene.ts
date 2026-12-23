import * as T from 'three';
import { inspectionScene } from './inspectionScene.ts';
import { type Metals, bail, bailY, clasp, claspY, curbChain, diamond, engraving, metal, stoneSetting, yellowGold } from './necklace.ts';
import { box, part } from './watchParts.ts';

const poses = {
  Front:   { yaw: -.16, pitch: .04, span: 111, focus: 15 },
  Chain:   { yaw: 0, pitch: 0, span: 276, focus: 92 },
  Pendant: { yaw: .28, pitch: -.11, span: 76, focus: -1.5 },
  Clasp:   { yaw: 0, pitch: .14, span: 35, focus: claspY },
  Back:    { yaw: -Math.PI, pitch: 0, span: 93, focus: 5 },
};

function pendant(root: T.Group, metals: Metals) {
  const {body:gold,bright} = metals;
  const {stone,finish} = stoneSetting();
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

  bail(root,metals);
  stone(0,bailY,6,3.36);
  finish(root,diamond,metal(0xaa742e,.31),bright);
}

export function shovelChainScene(canvas: HTMLCanvasElement, run: number) {
  const root = new T.Group();
  const metals = yellowGold();
  curbChain(root,metals.body);
  pendant(root,metals);
  const {plate,engrave} = engraving(root,new T.PlaneGeometry(16,7),16/7,metals);
  plate.position.set(0,-19,-2.01);
  plate.rotation.y = Math.PI;
  engrave('SHOVELTOSS','750');
  const setEdition = clasp(root,metals,run);
  return inspectionScene(canvas,root,poses,setEdition,({span}) => Math.max(.68,31/span));
}
