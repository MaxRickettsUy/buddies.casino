import * as T from 'three';
import { type P3, lathe, sweep } from '../fizzbeard/sculpt.ts';
import { inspectionScene } from './inspectionScene.ts';
import { type Metals, bail, bailY, clasp, claspY, copies, curbChain, engraving, metal, sapphire, stoneSetting, whiteGold } from './necklace.ts';
import { part } from './watchParts.ts';

const poses = {
  Front:   { yaw: -.16, pitch: .06, span: 100, focus: 15 },
  Chain:   { yaw: 0, pitch: 0, span: 276, focus: 92 },
  Fizzball: { yaw: .42, pitch: .2, span: 66, focus: 6 },
  Clasp:   { yaw: 0, pitch: .14, span: 35, focus: claspY },
  Back:    { yaw: -Math.PI, pitch: .1, span: 87, focus: 9 },
};

const tau = Math.PI * 2;
// The bottle's radius and the height of its middle.
const R = 22, middle = -1.7;
/** How far from the top of the ball, as an angle, the brew comes up to. */
const surface = 1.33;
const up = new T.Vector3(0,1,0), out = new T.Vector3(0,0,1);

const around = (polar: number, turn: number) =>
  new T.Vector3(Math.sin(polar)*Math.sin(turn),Math.cos(polar),Math.sin(polar)*Math.cos(turn));

/** The same number from 0 to 1 every time for `i`. */
function dice(i: number, salt: number) {
  const x = Math.sin(i*12.9898+salt*78.233)*43758.5453;
  return x-Math.floor(x);
}

/** Fizzbeard's round bottle (../fizzbeard/ball.ts), with its screw neck and rolled lip. */
function bottle(ball: T.Group, {body,bright}: Metals) {
  const profile: [number,number][] = [];
  for (let a = -Math.PI/2; a < 1.27; a += .03) profile.push([Math.max(.001,R*Math.cos(a)),R*Math.sin(a)]);
  profile.push([6.3,21.5],[5.9,22.1]);
  // Two turns of thread, then the lip.
  for (const y of [22.6,24.1]) profile.push([5.9,y],[6.5,y+.3],[6.65,y+.55],[6.5,y+.8],[5.9,y+1.1]);
  profile.push([5.9,25.8],[6.5,26],[7.1,26.4],[7.3,26.95],[7.1,27.5],[6.5,27.9],[5.6,27.9],[4.9,27.4],[4.7,25]);
  part(ball,lathe(profile,160),bright);
  // Its stopper, with the eye it hangs by.
  part(ball,lathe([[5.1,26],[5.1,28.6],[4.9,29.2],[4.3,29.6],[.01,29.9]],96),body);
}

/** Sapphires for the brew, set in level rows on an axis of their own, so it lies tilted in the ball. */
function brew(ball: T.Group, metals: Metals) {
  const tilt = new T.Quaternion().setFromEuler(new T.Euler(.1,0,.17));
  const {stone,finish} = stoneSetting();
  const beads: T.Matrix4[] = [];
  function set(polar: number, turn: number, r: number, lift = .22) {
    const n = around(polar,turn).applyQuaternion(tilt);
    const at = n.clone().multiplyScalar(R+lift);
    stone(at.x,at.y,at.z,r,new T.Quaternion().setFromUnitVectors(out,n));
  }
  function bead(polar: number, turn: number, r: number, lift: number) {
    const n = around(polar,turn).applyQuaternion(tilt).multiplyScalar(R+lift);
    beads.push(new T.Matrix4().makeScale(r,r,r).setPosition(n));
  }

  const rows = 10;
  const step = (Math.PI-surface)/rows;
  const r = R*step/2*1.03;
  for (let row = 0; row < rows; row++) {
    const polar = surface+step*(row+.5);
    const count = Math.floor(tau*Math.sin(polar)*R/(2.09*r));
    for (let i = 0; i < count; i++) set(polar,(i+(row%2)*.5)*tau/count,r);
  }
  set(Math.PI,0,r*.72);

  // A head of fizz along the top of the brew.
  const line = part(ball,new T.TorusGeometry(Math.sin(surface-.02)*(R+.1),.5,12,180).rotateX(Math.PI/2),metals.bright);
  line.position.copy(up).applyQuaternion(tilt).multiplyScalar(Math.cos(surface-.02)*R);
  line.quaternion.copy(tilt);
  const foam = 74;
  for (let i = 0; i < foam; i++) {
    const turn = i*tau/foam;
    const size = .75+.65*dice(i,1);
    bead(surface-.055-size*.012,turn,size,.05);
    if (i%2) bead(surface-.115-.05*dice(i,2),turn+.03,.45+.65*dice(i,3),.02);
    if (i%5 === 0) bead(surface-.2-.07*dice(i,4),turn+.05,.3+.35*dice(i,5),.02);
  }
  copies(ball,new T.SphereGeometry(1,24,16),metals.bright,beads);

  // Bubbles on their way up to the neck, on both faces.
  for (const [turn,polar,size] of [[-.52,.86,1.75],[-.2,.62,1.05],[.16,.93,1.3],[.4,.68,1.7],[.72,.95,1.05],[-.9,.68,1.1],[.06,.44,.8],
    [1.35,.82,1.5],[-1.5,.86,1.4],[1.8,.6,.95],[-1.95,.6,1]]) {
    const n = around(polar,turn);
    const at = n.clone().multiplyScalar(R+.24);
    stone(at.x,at.y,at.z,size,new T.Quaternion().setFromUnitVectors(out,n));
  }
  finish(ball,sapphire,metal(0xd5d3cd,.26),metals.bright);
}

/** The straw he drinks through, bent at its ridges, with a sapphire-blue lining. */
function straw(ball: T.Group, {bright}: Metals) {
  const path: P3[] = [[2.2,27,2.6],[4.2,32,4],[6.1,36.4,5],[8,38.6,5.5],[11,39.6,6],[17.6,41.2,7]];
  const ridges = (t: number) => t > .43 && t < .71 ? .15*Math.sin((t-.43)/.28*tau*6) : 0;
  part(ball,sweep(path,[1.45,1.45],{along:260,around:28,ends:'open',grooveAt:ridges}),bright);
  const lining = metal(0x123a9c,.25,.7);
  lining.side = T.DoubleSide;
  part(ball,sweep(path,[1.22,1.22],{along:80,around:24,ends:'open'}),lining);
  const [a,b] = [path[4],path[5]].map(p => new T.Vector3(...p));
  const lip = part(ball,new T.TorusGeometry(1.33,.2,10,40),bright,b.x,b.y,b.z);
  lip.quaternion.setFromUnitVectors(out,b.sub(a).normalize());
}

export function fizzballChainScene(canvas: HTMLCanvasElement, run: number) {
  const root = new T.Group();
  const metals = whiteGold();
  curbChain(root,metals.body);
  bail(root,metals);
  const top = stoneSetting();
  top.stone(0,bailY,6,3.36);
  top.finish(root,sapphire,metal(0xd5d3cd,.26),metals.bright);

  const ball = new T.Group();
  ball.position.y = middle;
  root.add(ball);
  bottle(ball,metals);
  brew(ball,metals);
  straw(ball,metals);
  const eye = part(root,new T.TorusGeometry(2.3,.8,16,48),metals.bright,0,middle+31.6,0);
  eye.rotation.y = Math.PI/2;

  // Curved to the glass, on the back above the brew.
  const [wide,tall] = [.98,.36];
  const panel = new T.SphereGeometry(R+.12,64,32,-Math.PI/2-wide/2,wide,.58,tall);
  const {engrave} = engraving(ball,panel,wide*Math.sin(.58+tall/2)/tall,metals);
  engrave("FIZZBEARD'S FOLLY",'750');
  const setEdition = clasp(root,metals,run);
  return inspectionScene(canvas,root,poses,setEdition,({span}) => Math.max(.68,50/span));
}
