import * as THREE from 'three';
import type { PigState } from './pigScene.ts';
import { cheeks, foldedEar, jacket, napkin, sculpt, snout, toquePuffs } from './pigSculpt.ts';
import { groove, lathe, star, sweep, weave, type P3 } from '../fizzbeard/sculpt.ts';

const { cos, sin, PI } = Math;
const { lerp, damp } = THREE.MathUtils;
type Parent = THREE.Object3D;
const clay = (color: string, roughness = 0.47) => new THREE.MeshStandardMaterial({ color, roughness });

function group(parent: Parent, x = 0, y = 0, z = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

function gingham() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#fff4d7';
  c.fillRect(0, 0, 32, 32);
  c.fillStyle = '#be0012a8';
  c.fillRect(0, 0, 16, 32);
  c.fillRect(0, 0, 32, 16);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function makePigs(scene: THREE.Scene) {
  const peach = clay('#ffab99'), skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.56 });
  const cream = clay('#fff0df', 0.69), scarlet = clay('#c91220'), burgundy = clay('#780820');
  const smileInk = clay('#652437'), tongue = clay('#ff7988');
  const hoof = clay('#663335'), hair = clay('#3e2022', 0.62);
  const espresso = clay('#281625', 0.28), amber = clay('#75402c', 0.36);
  const glint = new THREE.MeshBasicMaterial({ color: '#fffdf0' });
  const gold = clay('#ffb529', 0.24);
  gold.metalness = 0.68;
  const grain = weave();
  cream.bumpMap = grain;
  cream.bumpScale = 0.48;
  skin.bumpMap = grain;
  skin.bumpScale = 0.09;
  const noseSkin = skin.clone();
  noseSkin.roughness = 0.32;
  noseSkin.bumpScale = 0.1;
  const checks = new THREE.MeshStandardMaterial({ map: gingham(), vertexColors: true, roughness: 0.77, side: THREE.DoubleSide });
  const sphere = new THREE.SphereGeometry(1, 28, 20);
  const starShape = star(10, 1);
  const crownPoint = new THREE.ConeGeometry(24, 32, 4);

  function mesh(parent: Parent, geo: THREE.BufferGeometry, mat: THREE.Material, at: P3 = [0, 0, 0]) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...at);
    m.castShadow = m.receiveShadow = mat !== glint;
    parent.add(m);
    return m;
  }
  function oval(parent: Parent, mat: THREE.Material, at: P3, x: number, y: number, z: number) {
    const m = mesh(parent, sphere, mat, at);
    m.scale.set(x, y, z);
    return m;
  }
  function curl(parent: Parent, mat: THREE.Material, points: P3[], radii: number[], squash = 1) {
    return mesh(parent, sweep(points, radii, { squash, around: 14, along: 24 }), mat);
  }

  const skull = cheeks(false), nose = snout(), ear = foldedEar();
  const cloth = cream.clone();
  cloth.vertexColors = true;
  function toque(head: Parent) {
    const hat = group(head, -8, 59, -13);
    hat.rotation.x = 0.07;
    hat.rotation.z = 0.24;
    mesh(hat, lathe([[0,0],[67,0],[71,2],[72,5],[71,7],[69,8],[66,39],[68,42],[69,45],[67,49],[0,49]], 72), cream);
    mesh(hat, toquePuffs(), cloth);
    const crown = group(hat, 0, 5, 0);
    crown.rotation.z = -0.04;
    crown.scale.set(1.065,0.92,1.065);
    mesh(crown, lathe([[66,0],[74,0],[75,5],[72,7],[72,19],[73,22],[70,24],[64,24],[66,0]], 48), gold);
    for (let i = 0; i < 10; i++) {
      const a = i * PI / 5;
      const point = group(crown, sin(a) * 70, 19, cos(a) * 70);
      point.rotation.y = a;
      mesh(point, crownPoint, gold, [0, 12, 0]).scale.z = 0.24;
      oval(point, gold, [0,29,0], 5,5,5);
      oval(point, scarlet, [0,-5,5], 6,8,4);
    }
    return crown;
  }

  function partyHat(head: Parent, plum: boolean) {
    const hat = group(head, 17, 78, 0);
    hat.rotation.z = -0.32;
    mesh(hat, new THREE.ConeGeometry(48, 100, 32), plum ? clay('#762091') : scarlet, [0,50,0]);
    mesh(hat, new THREE.TorusGeometry(46, 6, 10, 48), gold).rotation.x = PI / 2;
    for (const h of [10, 68]) {
      mesh(hat, new THREE.TorusGeometry(48 - 0.48*h, 2, 8, 32), gold, [0,h,0]).rotation.x = PI/2;
    }
    mesh(hat, sweep([[0,88,0],[0,104,0],[0,118,0]], [10,16,6],
      { around: 48, cap: 0.49, grooveAt: groove(12,0.4,0.3) }), gold);
    for (const [x,y,z] of [[0,28,34],[-20,54,12],[22,18,33],[6,69,14]]) {
      mesh(hat, starShape, gold, [x,y,z]).rotation.set(-0.45,x/40,0.2);
    }
    return hat;
  }

  function makeHead(parent: Parent, chef: boolean, younger = false) {
    const head = group(parent);
    mesh(head, chef ? cheeks(true) : skull, skin);
    const hat = chef ? toque(head) : partyHat(head, younger);
    if (!chef) {
      const tuft = group(head, 0, 85, 14);
      tuft.scale.x = younger ? -1 : 1;
      for (let i = 0; i < 3; i++) {
        const x = i*8;
        curl(tuft, peach, [[x-12,-6,0],[x-6,10,2],[x+9,23-4*i,5]], [8,6,0.2]);
      }
    }
    const muzzle = mesh(head, nose, noseSkin, [0,-6,96]);
    muzzle.scale.setScalar(chef ? 0.84 : 0.93);
    const mouth = group(head, 0, chef ? -42 : -40, 89);
    mouth.rotation.x = 0.43;
    // A small curved smile at rest. The pink of the lower lip stays inside
    // the open smile even at the top of a bounce.
    const closed = curl(mouth, smileInk,
      [[-20,3,2],[-12,-4,5],[0,-7,6],[12,-4,5],[20,3,2]], [1.5,2.7,2.8,2.7,1.5]);
    const smile = group(mouth);
    const grin = sculpt(new THREE.SphereGeometry(1,32,18), p => {
      p.set(25*p.x, 14*p.y + 10*p.x*p.x - 5, 6*p.z + 4 - 4*p.x*p.x);
    });
    mesh(smile, grin, smileInk);
    oval(smile, tongue, [0,-12,8], 12,5.6,2);
    const gasp = oval(mouth, smileInk, [0,-4,6], 9,11,4);
    const sides = [-1,1].map(side => {
      const half = group(head);
      half.scale.x = side;
      const flop = group(half, chef ? 87 : 79, chef ? 46 : 65, 0);
      flop.rotation.y = 0.33;
      mesh(flop, ear, skin);

      // The pupils and highlights sit on the same curved surface. Rotate
      // them together to follow the reels without exposing a ring of white.
      const eye = group(half, 46, chef ? 17 : 19, 81);
      eye.rotation.y = 0.42;
      eye.scale.setScalar(chef ? 0.92 : younger ? 1.09 : 1);
      const open = group(eye);
      oval(open, amber, [0,0,0], 14,17,8);
      const gaze = group(open,0,0,1);
      oval(gaze, espresso, [0,1,0], 13.4,15.8,8.5);
      oval(gaze, glint, [-4*side,7,8.2], 4.2,4.4,1.5);
      oval(gaze, glint, [4*side,-4,8.6], 1.9,2,1);
      const happy = curl(eye, hair, [[-15,-3,2],[-9,4,3],[0,7,4],[9,4,3],[15,-3,1]], [1,3.4,3.7,3.4,1]);
      const brow = group(half, 47, 46, 67);
      brow.rotation.y = 0.47;
      curl(brow, hair, [[-13,-2,2],[-6,3,3],[5,4,2],[14,0,-1]], [1,chef ? 4 : 2.7,chef ? 4 : 2.5,0.5]);

      const whisker = group(half, 0, -22, 105);
      if (chef) {
        mesh(whisker, sweep([[-4,0,0],[15,-2,3],[34,-7,-1],[51,-4,-10],[60,6,-16],[56,13,-17],[51,11,-17]],
          [5,11,9,6,3.5,1.9,0.45], { grooveAt: groove(8,0.13,1.5), around: 36, along: 40 }), hair);
      }
      return { open, happy, gaze, brow, whisker, flop, side };
    });
    function pose({ phase, night, ribs }: PigState, t: number, jump: number) {
      hat.visible = night;
      const cheer = !ribs && phase === 'match';
      const laugh = cheer || night || (!chef && !younger);
      smile.visible = !ribs && laugh;
      closed.visible = !ribs && !laugh;
      gasp.visible = ribs;
      smile.scale.y = (cheer ? 1.07 : 0.9) + 0.05*sin(4*t);
      const blink = Math.min(1, Math.abs((t + (chef ? 1 : younger ? 2.4 : 0)) % 4.6 - 3.7) * 10);
      const squint = (chef && phase === 'idle') || cheer;
      const look = 0.08 + 0.09*anticipation*sin(5*t);
      for (const { open, happy, gaze, brow, whisker, flop, side } of sides) {
        open.visible = !squint && (ribs || blink > 0.19);
        open.scale.y = ribs ? 1.06 : Math.max(0.18,blink);
        happy.visible = !open.visible;
        gaze.rotation.y = (chef ? 1 : -1) * look * side;
        gaze.rotation.x = chef ? 0.08 : -0.1;
        brow.rotation.z = lerp(0.03 + 0.06*side, -0.37, shock);
        brow.position.y = lerp(squint ? 41 : 46, 53, shock);
        whisker.rotation.z = 0.04*sin(3*t) + anticipation*sin(19*t)*0.18;
        flop.rotation.z = (chef ? -0.88 : younger ? -0.5 : -0.7) + 0.055*sin(3*t+side) + jump*0.2 - shock*0.25;
      }
    }
    return { head, pose };
  }

  const chef = group(scene);
  const cook = makeHead(chef, true);
  const coat = group(chef, 0, -285, -55);
  const panel = mesh(coat, jacket(), cloth);
  const buttonRim = new THREE.TorusGeometry(9,1.6,8,32);
  // Seat the brass buttons on the curved panel, following its surface normal.
  const pin = new THREE.Raycaster();
  for (const [x,y] of [[56,121],[68,72],[80,25],[135,107],[155,62],[168,15]]) {
    pin.set(new THREE.Vector3(x,y,220), new THREE.Vector3(0,0,-1));
    const hit = pin.intersectObject(panel)[0];
    if (!hit) continue;
    const button = group(coat,x,y,hit.point.z+1);
    button.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),hit.face!.normal);
    mesh(button, buttonRim, gold);
    oval(button,gold,[0,0,1],9,9,6);
  }
  // A tied waist sash and piping along the double-breasted jacket.
  curl(coat, cream, [[-179,4,49],[-132,-3,120],[-21,-20,166],[99,-2,145],[178,7,60]], [13,16,18,13,9]);
  curl(coat, cream, [[-158,-2,119],[-106,-29,143],[-12,-32,166],[96,-15,147]], [6,9,6,3]);
  oval(coat,cream,[-125,-10,144], 17,22,19);
  curl(coat, cream, [[-126,-7,147],[-159,-29,149],[-205,-54,155]], [12,24,6],0.36);
  curl(coat, cream, [[-124,-10,145],[-142,-61,142],[-167,-127,135]], [10,22,14],0.3);
  curl(coat, cream, [[32,153,118],[41,98,149],[56,18,155]], [1.5,2,1.5]);
  const scarf = group(chef,0,-97,0);
  scarf.rotation.z = -0.16;
  oval(scarf, burgundy, [0,0,0], 137,24,122);
  function fabric(parent: Parent, material: THREE.Material, points: P3[], radii: number[], thickness = 0.6) {
    return mesh(parent, sweep(points, radii, { squash: thickness, around: 44, grooveAt: groove(6,0.29,1.5) }), material);
  }
  fabric(scarf,scarlet,[[-131,9,24],[-80,9,100],[19,0,118],[111,-2,80]], [5,18,16,9]);
  fabric(scarf,scarlet,[[-118,0,62],[-57,-11,108],[39,-11,119],[105,-4,88]], [3,11,9,5]);
  fabric(scarf,scarlet,[[83,-19,112],[104,-4,114],[121,14,110]], [14,22,12], 1.1);
  fabric(scarf,scarlet,[[94,-11,105],[82,-42,136],[72,-95,140]], [10,20,1]);
  fabric(scarf,scarlet,[[104,-6,94],[141,-26,95],[178,-64,78]], [8,18,1]);
  const arm = group(chef);
  fabric(arm, cream, [[-175,-192,0],[-150,-169,54],[-108,-151,111],[-68,-169,139]], [65,82,77,55], 1);
  for (let i = 0; i < 3; i++) {
    const roll = sculpt(new THREE.TorusGeometry(62-i*3,13,16,68), (p, c) => {
      const a = Math.atan2(p.y,p.x);
      p.z += 4*sin(4*a+i) + 1.5*sin(7*a);
      c.multiplyScalar(0.9 + 0.1*sin(4*a+i));
    });
    mesh(arm, roll, cloth, [-118+i*17,-152-i*7,145+i*13]).rotation.set(0.42,0.94,0);
  }
  const forearm = sweep([[-122,-146,132],[-76,-164,177],[-40,-181,206],[-6,-208,218]], [55,48,44,37], { around: 48 });
  mesh(arm, sculpt(forearm, (p,c) => {
    const cuff = Math.exp(-(((p.x+94)/28)**2));
    c.set('#ffad96').multiplyScalar(1 - cuff*0.48);
  }), skin);
  const grip = group(arm, -11,-202,223);
  oval(grip, peach, [0,3,0], 43,34,30);
  for (const side of [-1,1]) {
    oval(grip, hoof, [side*14,-10,21], 18,24,18).rotation.z = side*0.09;
  }

  function piglet(younger: boolean) {
    const pig = group(scene);
    const kid = makeHead(pig, false, younger);
    mesh(pig, sculpt(new THREE.SphereGeometry(1,40,24), (p,c) => {
      c.set('#ff9e89').multiplyScalar(0.68 - 0.29*p.y);
    }), skin, [23,-140,-37]).scale.set(97,102,80);
    const knot = group(pig, 84,-64,0);
    oval(knot,scarlet,[0,0,0],14,13,14);
    curl(knot,scarlet,[[3,3,-4],[20,21,1],[41,28,-5]], [4,11,1],0.55);
    curl(knot,scarlet,[[4,2,-3],[27,1,6],[42,-9,-4]], [5,13,1],0.55);
    const bib = mesh(pig, napkin(), checks);
    bib.rotation.z = younger ? 0.05 : -0.07;
    const feet = [-1,1].map(side => {
      const leg = group(pig);
      const reach = younger && side === 1;
      const foreleg = sweep([[side*58+20,reach ? -50 : -88,-30],[side*88+7,reach ? -93 : -128,12],
        [side*84-3,-158,55],[side*82-12,-194,87]], [37,36,26,26],
        { around: 32, cap: 0.18 });
      mesh(leg, sculpt(foreleg,(p,c) => {
        c.set('#ffb29f').multiplyScalar(1 - 0.42*Math.exp(-(((p.y+193)/12)**2)) - 0.28*Math.exp(-(((p.y+89)/38)**2)));
      }), skin);
      for (const toe of [-1,1]) {
        const x = side*82-15+toe*10;
        curl(leg, hoof, [[x+6,-178,86],[x,-191,101],[x+4*toe-6,-209,108]], [10,12,6]);
      }
      return leg;
    });
    return { pig, kid, feet, bib };
  }
  const kids = [piglet(false), piglet(true)];

  function layout(portrait: boolean) {
    chef.position.set(portrait ? 22 : 161, portrait ? -417 : -295, 0);
    cook.head.position.x = portrait ? 20 : 0;
    cook.head.scale.setScalar(portrait ? 1.1 : 1.21);
    coat.position.y = portrait ? -405 : -285;
    coat.scale.set(portrait ? 0.83 : 1, portrait ? 1.55 : 1, 1);
    scarf.scale.x = portrait ? 0.85 : 1;
    arm.position.set(portrait ? 18 : -13, portrait ? -134 : 2, 0);
    grip.rotation.z = portrait ? -1.02 : -0.49;
    kids.forEach(({ pig, feet }, i) => {
      // In portrait the two diners queue behind the same rail. In landscape
      // the younger one leans over the near corner of the trough.
      if (portrait) pig.position.set(1177, i ? -890 : -648, i ? 112 : -124);
      else pig.position.set(i ? 1570 : 1453, i ? -630 : -510, i ? 335 : 125);
      pig.scale.setScalar(portrait ? 0.91 : 0.92);
      feet[0].position.set(portrait ? 16 : 0, portrait ? 8 : i ? 60 : -12, 0);
      feet[1].position.set(portrait ? -44 : i ? -35 : -88, portrait ? 4 : i ? -30 : -22, 0);
    });
  }

  // Follow the reel phases without snapping back to idle on a skip or drop.
  let lastTime = 0, anticipation = 0, shock = 0;
  function pose(state: PigState, t: number, since: number) {
    const { phase, ribs } = state;
    const match = phase === 'match';
    const dt = !t || !lastTime ? 1 : Math.max(0,t-lastTime);
    lastTime = t;
    shock = damp(shock, ribs ? 1 : 0, 20, dt);
    anticipation = damp(anticipation, phase === 'roll' ? 1 : 0, 12, dt);
    const breath = sin(2*t);
    const lift = match && !ribs ? 5*sin(12*since) : 0;
    cook.head.rotation.set(
      lerp(-0.07 + 0.11*anticipation, 0.04, shock),
      lerp(0.29 + 0.04*sin(t*1.8), 0.44, shock),
      0.12 + 0.025*breath - 0.05*anticipation, 'ZXY');
    cook.head.position.y = 2.6*breath + lift + 8*shock - 4*anticipation;
    scarf.position.y = -97 + 1.6*breath + lift*0.35;
    cook.pose(state, t, 0);
    kids.forEach(({ kid, bib }, i) => {
      const beat = (since - 0.13*i) / 0.42;
      const jump = match && !ribs && beat > 0 && beat < 2 ? sin(PI*beat)**2 : 0;
      const lean = 4*anticipation - 6*shock;
      kid.head.position.set(-lean, 9*shock + 3*sin(2.7*t+i*2) + 17*jump - lean, lean);
      kid.head.rotation.set(
        (i ? -0.06 : -0.1) - 0.09*jump + 0.05*anticipation,
        (i ? -0.21 : -0.31) + 0.036*sin(t*2+i) - 0.07*shock,
        (i ? -0.12 : 0.07) + 0.05*sin(t*2+i*3), 'ZXY');
      bib.position.y = jump*9 - lean*0.6;
      kid.pose(state, t, jump);
    });
  }
  function dispose() {
    grain.dispose();
    checks.map?.dispose();
  }
  return { layout, pose, dispose, grip };
}
