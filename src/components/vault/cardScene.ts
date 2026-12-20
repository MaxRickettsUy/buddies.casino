import * as T from 'three';
import { cardBack, cardFace, gradingLabel } from './cardPrint.ts';
import { createStudio } from './studio.ts';
import type { ChampionCard } from './championCards.ts';
import backUrl from './shoveltoss-back.jpg';

const poses = {
  Front: { yaw: 0, pitch: 0, span: 144, focus: 0 },
  Holo: { yaw: -.38, pitch: .115, span: 152, focus: 0 },
  Art: { yaw: 0, pitch: 0, span: 96, focus: -14 },
  Grade: { yaw: 0, pitch: 0, span: 77, focus: 51 },
  Back: { yaw: -Math.PI, pitch: 0, span: 144, focus: 0 },
};
export type CardView = keyof typeof poses;
type Pose = typeof poses[CardView];

function rounded(w: number, h: number, r: number) {
  const path = new T.Shape();
  const x = w/2, y = h/2;
  path.moveTo(-x+r,-y);
  path.lineTo(x-r,-y);
  path.quadraticCurveTo(x,-y,x,-y+r);
  path.lineTo(x,y-r);
  path.quadraticCurveTo(x,y,x-r,y);
  path.lineTo(-x+r,y);
  path.quadraticCurveTo(-x,y,-x,y-r);
  path.lineTo(-x,-y+r);
  path.quadraticCurveTo(-x,-y,-x+r,-y);
  return path;
}

function printPlane(w: number, h: number, r: number) {
  const geometry = new T.ShapeGeometry(rounded(w,h,r));
  const {position,uv} = geometry.attributes;
  for (let i=0; i<position.count; i++) {
    uv.setXY(i,position.getX(i)/w+.5,position.getY(i)/h+.5);
  }
  return geometry;
}

// Disperse the studio light across the film as the slab turns. The printed
// image remains fixed to the stock, with finer sparkles in the reflective trim.
function hologram(map: T.Texture) {
  const material = new T.MeshBasicMaterial({map, toneMapped:false});
  const tilt = new T.Vector2();
  material.onBeforeCompile = shader => {
    shader.uniforms.tilt = {value:tilt};
    shader.fragmentShader = 'uniform vec2 tilt;\n' + shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      vec2 p = vMapUv;
      float sweep = p.x - .62 * p.y + tilt.x * 1.6 + tilt.y * 1.2;
      vec3 rainbow = .52 + .48 * cos(6.283 * (sweep*1.65 + vec3(0., .67, .33)));
      float gleam = pow(.5 + .5 * cos(7.5 * sweep - 4.), 7.);
      float rim = 1. - step(.021, min(p.x,1.-p.x)) * step(.015,min(p.y,1.-p.y));
      float power = .12 + .38 * min(1., length(tilt)*2.8);
      vec2 grid = p*vec2(64.,89.6);
      vec2 cell = floor(grid);
      vec2 d = abs(fract(grid)-.5);
      float dust = fract(sin(dot(cell,vec2(13.4, 91.7))) * 43758.54);
      float glint = max(0., 1. - 2.*length(d) - 8.*min(d.x,d.y));
      float sparkle = glint * step(.91,dust) * pow(.5 + .5*cos(37.*sweep + 87.*dust),12.);
      float lines = .9 + .1 * sin((p.x+.9*p.y)*510.);
      diffuseColor.rgb += rainbow * (power * gleam * lines + 1.5 * sparkle);
      diffuseColor.rgb = mix(diffuseColor.rgb, rainbow + .28, .52 * rim);
    `);
  };
  return {material, tilt};
}

function slab(card: ChampionCard, front: HTMLImageElement, back: HTMLImageElement) {
  const root = new T.Group();
  const clear = new T.MeshPhysicalMaterial({
    color:0xc5ddff, transparent:true, opacity:.085, depthWrite:false,
    roughness:.075, metalness:.25, side:T.DoubleSide,
  });
  const acrylic = clear.clone();
  acrylic.opacity = .38;
  acrylic.roughness = .17;
  const lip = clear.clone();
  lip.opacity = .63;
  lip.metalness = .5;

  function add(g: T.BufferGeometry, m: T.Material, y: number, z: number, back = false) {
    const part = new T.Mesh(g,m);
    part.position.set(0,y,z);
    if (back) part.rotation.y = Math.PI;
    root.add(part);
    return part;
  }
  // Extruded rings keep the viewing windows clear. Each half of the shell
  // has its own raised edge and a stepped recess for the card and label.
  function rail(w: number,h: number,r: number,thickness: number,depth: number,y: number,z: number,m: T.Material) {
    const ring = rounded(w,h,r);
    ring.holes.push(rounded(w-2*thickness,h-2*thickness,Math.max(.1,r-thickness)));
    const bevel = Math.min(thickness*.35,.35);
    const g = new T.ExtrudeGeometry(ring,{depth,bevelThickness:bevel,bevelSize:bevel,bevelSegments:3});
    add(g,m,y,z-depth/2);
  }
  rail(81,136,3.4,2.6,5.2,0,0,acrylic);
  rail(76,131,2.4,1.25,3.9,0,0,acrylic);
  rail(74,24,1.3,1.4,3.8,51,0,acrylic);
  rail(70,95,1.4,2.1,3.6,-14,0,acrylic);
  rail(65.5,90.6,3.5,.52,2.3,-14,0,lip);
  for (const side of [-1,1]) {
    rail(79.8,134.8,3,.53,.4,0,side*2.8,lip);
    rail(74.1,129.1,1.4,.48,.48,0,side*2.35,lip);
    const cover = add(printPlane(78,133,3),clear,0,side*2.5);
    cover.renderOrder = 2;
    add(new T.BoxGeometry(74,.78,.8),lip,36.2,side*1.8);
  }
  const foil = hologram(cardFace(card,front));
  const stock = new T.MeshStandardMaterial({color:0xa3b2cb,roughness:.35});
  const paper = new T.ExtrudeGeometry(rounded(64,89.6,3.6),{depth:.54,bevelEnabled:false});
  add(paper,stock,-14,-.27);
  add(printPlane(64,89.6,3.6),foil.material,-14,.31);
  const ink = (map: T.Texture) => new T.MeshBasicMaterial({map,toneMapped:false});
  add(printPlane(64,89.6,3.6),ink(cardBack(back)),-14,-.31,true);
  const labels = [false,true].map(reverse => {
    const material = ink(gradingLabel(card,1,reverse));
    add(printPlane(70,19.44,.38),material,51,reverse ? -.22 : .22,reverse);
    return material;
  });
  return {
    root, tilt:foil.tilt,
    setEdition(n: number) {
      labels.forEach((m,i) => {
        m.map?.dispose();
        m.map = gradingLabel(card,n,i===1);
      });
    },
  };
}

async function loadArt(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
  return image;
}

export async function cardScene(canvas: HTMLCanvasElement, signal: AbortSignal, card: ChampionCard) {
  const [front, back] = await Promise.all([loadArt(card.art), loadArt(backUrl)]);
  signal.throwIfAborted();
  const {root, tilt, setEdition} = slab(card, front, back);
  const studio = createStudio(canvas,root);
  studio.scene.environmentIntensity = .84;
  const current = {...poses.Front};
  const goal = {...current};
  const axes = Object.keys(current) as (keyof Pose)[];
  let frame = 0, last = 0;

  function draw({yaw,pitch,span,focus}: Pose) {
    root.rotation.set(pitch,yaw,0,'YXZ');
    root.position.set(0,-focus,0).applyQuaternion(root.quaternion);
    tilt.set(Math.sin(yaw),Math.sin(pitch));
    // Keep at least 76 mm across the frame while zooming into the label.
    studio.render(span, Math.max(.65,76/span));
  }
  function wake() {
    if (!frame) frame = requestAnimationFrame(animate);
  }
  function animate(now: number) {
    frame = 0;
    const dt = Math.min(.065,(now-last)/1000);
    last = now;
    for (const k of axes) {
      current[k] = Math.abs(goal[k]-current[k]) < .0001 ? goal[k] : T.MathUtils.damp(current[k],goal[k],10,dt);
    }
    draw(current);
    if (axes.some(k => current[k] !== goal[k])) wake();
  }
  studio.onResize(wake);
  draw(current);
  return {
    view(view: CardView) {
      Object.assign(goal,poses[view]);
      const delta = current.yaw-goal.yaw;
      current.yaw = goal.yaw + Math.atan2(Math.sin(delta),Math.cos(delta));
      wake();
    },
    rotate(dx: number,dy: number) {
      goal.yaw += dx;
      goal.pitch = T.MathUtils.clamp(goal.pitch+dy,-1.15,1.15);
      wake();
    },
    setEdition(n: number) {
      setEdition(n);
      wake();
    },
    photograph(side: 'Front' | 'Back' = 'Front') {
      return studio.photograph(() => draw(poses[side]), () => draw(current));
    },
    dispose() {
      cancelAnimationFrame(frame);
      studio.dispose();
    },
  };
}
