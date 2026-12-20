import * as T from 'three';
import { deepwater } from './deepwater.ts';
import { royalFlush } from './royalFlush.ts';
import { nautilus } from './nautilus.ts';
import { santos } from './santos.ts';
import { createStudio } from './studio.ts';

const poses = {
  Classic: { yaw: -.32, pitch: .16, roll: -.20, span: 74, open: 0 },
  Dial: { yaw: 0, pitch: 0, roll: 0, span: 52, open: 0 },
  Profile: { yaw: -1.46, pitch: .04, roll: 0, span: 84, open: 0 },
  Caseback: { yaw: -Math.PI, pitch: 0, roll: 0, span: 52, open: 1 },
};
export type View = keyof typeof poses;
type Pose = typeof poses[View];

type WatchRig = {
  root: T.Group;
  openBracelet(open: number): void;
  setTime(time: Date): void;
  setEdition(n: number): void;
  rotor?: T.Object3D;
  bezel?: T.Object3D;
  setNight?(on: boolean): void;
};

const watches = { watch: deepwater, 'royal-flush': royalFlush, santos, nautilus };
export type WatchModel = keyof typeof watches;

export function watchScene(canvas: HTMLCanvasElement, model: WatchModel) {
  const watch: WatchRig = watches[model]();
  const rotor = Boolean(watch.rotor);
  const wheel = watch.rotor ?? watch.bezel ?? null;
  const studio = createStudio(canvas, watch.root);
  const { scene, key } = studio;
  let night = false;
  const views = model === 'santos' ? {
    ...poses, Dial: {...poses.Dial,span:46}, Caseback: {...poses.Caseback,span:46},
  } : poses;
  const current = {...views.Classic};
  const target = {...current};
  let targetAngle = 0;
  const pivot = new T.Vector3();

  function draw(pose: Pose, time: Date, angle: number, dark: boolean) {
    const {yaw,pitch,roll,span,open} = pose;
    // As the watch turns to profile, shift the focus from the face to the centre of the band.
    const offset = 25 * Math.abs(Math.sin(yaw)) * (1-open);
    watch.root.rotation.set(pitch,yaw,roll,'ZXY');
    watch.root.position.copy(pivot.set(0,0,offset).applyQuaternion(watch.root.quaternion));
    watch.root.position.z -= offset;
    watch.openBracelet(open);
    if (wheel) wheel.rotation.z = angle;
    watch.setTime(time);
    watch.setNight?.(dark);
    scene.environmentIntensity = dark ? .018 : .52;
    key.intensity = dark ? .035 : .75;
    studio.render(span);
  }

  let frame = 0, last = 0;
  function animate(now: number) {
    frame = requestAnimationFrame(animate);
    // The seconds hand sweeps eight times per second, like a 4 Hz movement.
    const moving = (Object.keys(current) as (keyof Pose)[]).some(k => target[k] !== current[k]) || targetAngle !== (wheel?.rotation.z ?? 0);
    if (!moving && now-last < 125) return;
    const t = Math.min(.065,(now-last)/1000);
    last = now;
    function step(from: number, to: number, speed = 10) {
      return Math.abs(from-to)<.0001 ? to : T.MathUtils.damp(from,to,speed,t);
    }
    for (const k of Object.keys(current) as (keyof Pose)[]) current[k] = step(current[k],target[k]);
    // Wait until the caseback faces the viewer before starting the rotor.
    const angle = wheel?.rotation.z ?? 0;
    const waiting = rotor && target.open === 1 && current.open < .95;
    const next = step(angle,targetAngle,rotor ? 3.8 : 10);
    draw(current,new Date(),waiting ? angle : next,night);
  }
  animate(performance.now());

  return {
    view(view: View) {
      Object.assign(target,views[view]);
      // Take the short way round, even after multiple turns by hand.
      current.yaw = target.yaw + Math.atan2(Math.sin(current.yaw-target.yaw),Math.cos(current.yaw-target.yaw));
    },
    rotate(dx: number, dy: number) {
      target.yaw += dx;
      target.pitch = T.MathUtils.clamp(target.pitch+dy,-1.4,1.4);
    },
    turn() { if (wheel) targetAngle += rotor ? 2*Math.PI : Math.PI/6; },
    setNight(on: boolean) { night = on; },
    setEdition: watch.setEdition,
    // Reproducible catalogue photograph, independent of the current inspection view.
    photograph() {
      const z = wheel?.rotation.z ?? 0;
      return studio.photograph(
        () => draw(poses.Classic,new Date(2026,0,8,10,9,32),0,false),
        () => draw(current,new Date(),z,night),
      );
    },
    dispose() {
      cancelAnimationFrame(frame);
      studio.dispose();
    },
  };
}
