import * as THREE from 'three';

/** The machine's neon: CRAPS in fat glass tubes along an arc, each letter drawn as a few strokes. */

type Stroke = [number, number][];
const arc = (x: number, y: number, r: number, from: number, to: number): Stroke =>
  Array.from({ length: 13 }, (_, i) => {
    const a = THREE.MathUtils.degToRad(from + ((to - from) * i) / 12);
    return [x + Math.cos(a) * r, y + Math.sin(a) * r];
  });
const BOWL: Stroke = [[-0.25, 0.42], [-0.1, 0.42], ...arc(0.03, 0.2, 0.22, 90, -90), [-0.1, -0.02], [-0.25, -0.02]];
const STEM: Stroke = [[-0.25, -0.42], [-0.25, 0.42]];
/** One tall and centred on 0, before the tube's thickness. */
const LETTERS: Stroke[][] = [
  [arc(0.04, 0, 0.42, 48, 312)],
  [STEM, BOWL, [[0.02, -0.02], [0.27, -0.42]]],
  [[[-0.33, -0.42], [0, 0.42]], [[0, 0.42], [0.33, -0.42]], [[-0.2, -0.16], [0.2, -0.16]]],
  [STEM, BOWL],
  [[...arc(0, 0.21, 0.22, 25, 262), ...arc(0, -0.21, 0.22, 82, -155)]],
];

function tubes(strokes: Stroke[], radius: number, material: THREE.Material) {
  const group = new THREE.Group();
  const cap = new THREE.SphereGeometry(radius, 16, 12);
  for (const stroke of strokes) {
    const points = stroke.map(([x, y]) => new THREE.Vector3(x, y, 0));
    const curve = points.length === 2 ? new THREE.LineCurve3(points[0], points[1]) : new THREE.CatmullRomCurve3(points, false, 'centripetal');
    group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, points.length * 3, radius, 16), material));
    for (const end of [points[0], points[points.length - 1]]) {
      const ball = new THREE.Mesh(cap, material);
      ball.position.copy(end);
      group.add(ball);
    }
  }
  return group;
}

/** Lit from inside: pale where you look straight into the tube, deep red at its edges. */
const neon = () =>
  new THREE.ShaderMaterial({
    uniforms: { glow: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vV;
      void main() {
        vec4 at = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-at.xyz);
        gl_Position = projectionMatrix * at;
      }`,
    fragmentShader: /* glsl */ `
      uniform float glow; varying vec3 vN; varying vec3 vV;
      void main() {
        float k = pow(max(dot(normalize(vN), normalize(vV)), 0.0), 1.7);
        gl_FragColor = vec4(mix(vec3(0.72, 0.0, 0.0), vec3(1.0, 0.2, 0.07), k) * glow, 1.0);
        #include <colorspace_fragment>
      }`,
  });

/** The sign, its middle at 0 and about five wide. `glow` is how brightly it's lit, 1 at rest. */
export function createSign(dark: THREE.Material) {
  const group = new THREE.Group();
  const lit = neon();
  const curve = 6.2;
  LETTERS.forEach((strokes, i) => {
    const turn = (2 - i) * 0.168;
    const letter = new THREE.Group();
    const backing = tubes(strokes, 0.33, dark);
    backing.scale.z = 0.55;
    backing.position.z = -0.2;
    letter.add(backing, tubes(strokes, 0.155, lit));
    letter.scale.setScalar(1.12);
    letter.rotation.z = turn;
    letter.position.set(-Math.sin(turn) * curve, (Math.cos(turn) - 1) * curve + 0.32, 0);
    group.add(letter);
  });
  return { group, glow: lit.uniforms.glow as { value: number } };
}
