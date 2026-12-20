import * as T from 'three';
import { createStudio } from './studio.ts';

type Pose = { yaw: number; pitch: number; span: number; focus: number };

// A mounted collectible pivots around the detail being inspected.
export function inspectionScene<V extends string>(
  canvas: HTMLCanvasElement, root: T.Group, poses: Record<V | 'Front' | 'Back', Pose>,
  setEdition: (n: number) => void, minAspect: (pose: Pose) => number,
) {
  const studio = createStudio(canvas,root);
  studio.scene.environmentIntensity = .84;
  const current = {...poses.Front};
  const goal = {...current};
  const axes = ['yaw','pitch','span','focus'] as const;
  let frame = 0, last = 0;

  function draw(pose: Pose) {
    const {yaw,pitch,span,focus} = pose;
    root.rotation.set(pitch,yaw,0,'YXZ');
    root.position.set(0,-focus,0).applyQuaternion(root.quaternion);
    studio.render(span,minAspect(pose));
  }
  function wake() {
    if (!frame) frame = requestAnimationFrame(animate);
  }
  function animate(now: number) {
    frame = 0;
    const dt = Math.min(.065,(now-last)/1000);
    last = now;
    for (const k of axes) {
      const a = current[k], b = goal[k];
      current[k] = Math.abs(b-a) < .0001 ? b : T.MathUtils.damp(a,b,10,dt);
    }
    draw(current);
    if (axes.some(k => current[k] !== goal[k])) wake();
  }
  studio.onResize(wake);
  draw(current);
  return {
    view(view: V) {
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
