import * as T from 'three';
import { inspectionScene } from './inspectionScene.ts';
import frontUrl from './assman-jersey.png';
import backUrl from './assman-jersey-back.png';

const poses = {
  Front: { yaw:0, pitch:0, span:135, focus:0 },
  Angle: { yaw:-.53, pitch:.12, span:149, focus:0 },
  Signature: { yaw:0, pitch:0, span:22, focus:-24 },
  Plate: { yaw:0, pitch:0, span:66, focus:-38 },
  Back: { yaw:-Math.PI, pitch:0, span:135, focus:0 },
};

function surface(w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext('2d')!);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

// Grain follows each mitred rail. Use the same pattern on every export.
function walnut() {
  return surface(1024,128,c => {
    c.fillStyle = '#542f20';
    c.fillRect(0,0,1024,128);
    for (let i=0; i<420; i++) {
      const y = i*.34-6;
      c.strokeStyle = i%3 ? '#160d0b42' : '#e99b6040';
      c.lineWidth = .65+.55*Math.sin(i*73);
      c.beginPath();
      c.moveTo(0,y);
      c.bezierCurveTo(360,y+7*Math.sin(i*.07),690,y+6*Math.sin(i*.12),1024,y);
      c.stroke();
    }
  });
}

function plate(n: number, run: number) {
  return surface(1120,208,c => {
    const brass = c.createLinearGradient(0,0,1120,130);
    ['#ae793e','#f7dba0','#d5a361','#f5d9a0','#bb884a'].forEach((color,i) => brass.addColorStop(i/4,color));
    c.fillStyle = brass;
    c.fillRect(0,0,1120,208);
    for (let i=0; i<208; i++) {
      c.fillStyle = i%3 ? '#ffefcd18' : '#5a351216';
      c.fillRect(0,i,1120,1);
    }
    c.strokeStyle = c.fillStyle = '#392210';
    c.lineWidth = 3;
    c.strokeRect(12,12,1096,184);
    c.textAlign = 'center';
    c.font = 'bold 79px Georgia, serif';
    c.letterSpacing = '12px';
    c.fillText('ASSMAN',566,101);
    c.font = 'bold 34px Arial, sans-serif';
    c.letterSpacing = '5px';
    const number = run === 1 ? '1 OF 1' : 'No. '+String(n).padStart(2,'0')+' / '+run;
    c.fillText('SHOVELTOSS   •   '+number,563,158);
  });
}

function mat(image: HTMLImageElement) {
  return surface(1610,1442,c => {
    const shade = c.createRadialGradient(805,620,180,805,720,1000);
    shade.addColorStop(0,'#536374');
    shade.addColorStop(.78,'#273140');
    shade.addColorStop(1,'#0d121a');
    c.fillStyle = shade;
    c.fillRect(0,0,1610,1442);
    // Cast the shadow from the actual outline, including the gaps under the sleeves.
    c.shadowColor = '#000b';
    c.shadowBlur = 24;
    c.shadowOffsetY = 17;
    // Keep the cloth itself off the mat so it cannot show twice at an angle.
    c.shadowOffsetX = 1615;
    c.drawImage(image,70-1610,100,1470,1057);
    c.shadowOffsetX = 5;
    c.fillStyle = '#0d1016';
    c.fillRect(410,1215,790,154);
  });
}

function displayCase(front: HTMLImageElement, back: HTMLImageElement, run: number) {
  const root = new T.Group();
  const wood = new T.MeshStandardMaterial({map:walnut(),roughness:.42});
  const brass = new T.MeshStandardMaterial({color:0xf0bd73,metalness:.82,roughness:.3});
  const ebony = new T.MeshStandardMaterial({color:0x211714,roughness:.38});
  const glass = new T.MeshPhysicalMaterial({
    color:0xe2f3ff,transparent:true,opacity:.045,roughness:.08,metalness:.42,depthWrite:false,
  });
  const engraving = new T.MeshBasicMaterial({map:plate(1,run),toneMapped:false});

  function add(parent: T.Group, geometry: T.BufferGeometry, material: T.Material, y: number, z: number) {
    const mesh = new T.Mesh(geometry,material);
    mesh.position.set(0,y,z);
    parent.add(mesh);
    return mesh;
  }

  // Each rail runs along local X. The cut ends meet at 45 degrees.
  function rails(parent: T.Group, inset: number, width: number, z: number, depth: number, material: T.Material) {
    for (let i=0; i<4; i++) {
      const x = (i%2 ? 56 : 62)-inset, y = (i%2 ? 62 : 56)-inset;
      const profile = new T.Shape();
      profile.moveTo(-x,y);
      profile.lineTo(x,y);
      profile.lineTo(x-width,y-width);
      profile.lineTo(-x+width,y-width);
      profile.closePath();
      const bevel = Math.min(.23,width*.24);
      const geometry = new T.ExtrudeGeometry(profile,{
        depth, bevelSize:bevel, bevelThickness:bevel, bevelSegments:3,
      });
      const {position,uv} = geometry.attributes;
      for (let j=0; j<position.count; j++) {
        uv.setXY(j,position.getX(j)/(2*x)+.5,(y-position.getY(j)+position.getZ(j))/(width+depth));
      }
      add(parent,geometry,material,0,z).rotation.z = i*Math.PI/2;
    }
  }
  rails(root,0,4.7,-3.4,6.8,wood);
  for (const image of [front,back]) {
    const side = new T.Group();
    if (image === back) side.rotation.y = Math.PI;
    root.add(side);
    rails(side,.3,.45,3.45,.32,ebony);
    rails(side,1.1,2.25,3.4,.62,wood);
    rails(side,3.8,.48,3.45,.46,brass);
    rails(side,4.7,.64,0,3.4,ebony);
    const lining = new T.MeshBasicMaterial({map:mat(image),toneMapped:false});
    add(side,new T.PlaneGeometry(115,103),lining,0,.02);
    const fabric = new T.Texture(image);
    fabric.colorSpace = T.SRGBColorSpace;
    fabric.anisotropy = 8;
    fabric.needsUpdate = true;
    const knit = new T.MeshBasicMaterial({map:fabric,alphaTest:.48,toneMapped:false});
    add(side,new T.PlaneGeometry(105,75.5),knit,6.6,1.05);
    add(side,new T.BoxGeometry(56.6,11,.66),brass,-40.75,.45);
    add(side,new T.PlaneGeometry(56,10.4),engraving,-40.75,.8);
    for (const x of [-25,25]) {
      const stud = add(side,new T.SphereGeometry(.72,20,12),brass,-40.75,.82);
      stud.position.x = x;
      stud.scale.z = .42;
    }
    add(side,new T.PlaneGeometry(114,102),glass,0,3.18);
  }
  return {
    root,
    setEdition(n: number) {
      engraving.map?.dispose();
      engraving.map = plate(n,run);
    },
  };
}

export async function jerseyScene(canvas: HTMLCanvasElement, signal: AbortSignal, run: number) {
  const [front,back] = await Promise.all([frontUrl,backUrl].map(async url => {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  }));
  signal.throwIfAborted();
  const {root,setEdition} = displayCase(front,back,run);
  return inspectionScene(canvas,root,poses,setEdition,() => 1);
}
