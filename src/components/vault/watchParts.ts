import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const tau = Math.PI * 2;
type Parent = T.Object3D;
type Point = [number, number];

export function part(parent: Parent, geometry: T.BufferGeometry, material: T.Material, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(geometry, material);
  mesh.position.set(x,y,z);
  parent.add(mesh);
  return mesh;
}

export function box(parent: Parent, mat: T.Material, w: number, h: number, d: number, r: number, x: number, y: number, z: number) {
  return part(parent, new RoundedBoxGeometry(w,h,d,2,r), mat, x,y,z);
}

export function disc(parent: Parent, mat: T.Material, r: number, depth: number, z: number, x = 0, y = 0) {
  const g = new T.CylinderGeometry(r,r,depth,r > 8 ? 160 : 48).rotateX(Math.PI/2);
  return part(parent,g,mat,x,y,z);
}

// Turn an axial cross-section on a lathe. The outer rim runs from the back toward the face.
export function turned(parent: Parent, mat: T.Material, profile: Point[]) {
  const points = [...profile,profile[0]].map(([r,z]) => new T.Vector2(r,z));
  return part(parent, new T.LatheGeometry(points,192).rotateX(Math.PI/2), mat);
}

export function polygon(parent: Parent, mat: T.Material, path: Point[], z: number, depth: number, bevel: number) {
  const shape = new T.Shape(path.map(([x,y]) => new T.Vector2(x,y)));
  const g = new T.ExtrudeGeometry(shape, {depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3});
  return part(parent,g,mat,0,0,z);
}

/** A whole coin edge in one draw call. */
export function teeth(parent: Parent, mat: T.Material, radius: number, count: number, w: number, h: number, z: number) {
  const tooth = new RoundedBoxGeometry(w,.6,h,1,.12).translate(0,radius,z);
  const row = Array.from({length: count}, (_,i) => tooth.clone().rotateZ(i * tau / count));
  part(parent,mergeGeometries(row),mat);
  tooth.dispose();
  row.forEach(g => g.dispose());
}

export function ink(map: T.Texture) {
  return new T.MeshBasicMaterial({map, transparent:true, depthWrite:false, toneMapped:false});
}

export function articulatedBand(root: Parent, count: number, makeLink: (link: T.Group, i: number, length: number) => void) {
  // The two halves meet at the clasp. Bend each successive hinge from the last
  // pin instead of stretching a band when the caseback is inspected.
  const path = new T.CatmullRomCurve3([
    new T.Vector3(0,21,-1.6), new T.Vector3(0,29,-7), new T.Vector3(0,34,-18),
    new T.Vector3(0,34,-32), new T.Vector3(0,29,-45), new T.Vector3(0,18,-53),
    new T.Vector3(0,0,-56),
  ]);
  const points = path.getSpacedPoints(count);
  const chains = [-1,1].map(sign => {
    const links = points.slice(1).map((end,i) => {
      const start = points[i];
      const length = start.distanceTo(end);
      const angle = Math.atan2(end.z-start.z,end.y-start.y);
      const link = new T.Group();
      root.add(link);
      makeLink(link,i,length);
      // The lower half faces down the bracelet with its outer face still pointing out.
      link.rotation.z = sign < 0 ? Math.PI : 0;
      return {link, length, angle};
    });
    return (open: number) => {
      let y = 21, z = -1.6;
      for (const {link,length,angle} of links) {
        const a = T.MathUtils.lerp(angle,-.17,open);
        const dy = Math.cos(a)*length, dz = Math.sin(a)*length;
        link.rotation.x = sign*a;
        link.position.set(0,sign*(y+dy/2),z+dz/2);
        y += dy;
        z += dz;
      }
    };
  });
  return (open: number) => chains.forEach(bend => bend(open));
}

export function movement(hour: T.Group, minute: T.Group, seconds: T.Group, calendar?: T.MeshBasicMaterial,
  datePrint?: (day: number) => T.Texture) {
  let lastDay = 0;
  function setTime(time: Date) {
    const s = time.getSeconds()+time.getMilliseconds()/1000;
    const m = time.getMinutes()+s/60;
    hour.rotation.z = -(time.getHours()%12+m/60)*tau/12;
    minute.rotation.z = -m*tau/60;
    seconds.rotation.z = -s*tau/60;
    if (!calendar || !datePrint || lastDay === time.getDate()) return;
    lastDay = time.getDate();
    calendar.map?.dispose();
    calendar.map = datePrint(lastDay);
    calendar.needsUpdate = true;
  }
  setTime(new Date());
  return setTime;
}
