/**
 * The brew's shader (fizzScene.ts). It's drawn on a sphere just inside the glass, cut off at the
 * surface, which tilts and ripples. Looking down past the cut you see the inside of the far wall:
 * that's painted as the top of the liquid, which is what it looks like from there.
 */
export const LIQUID_VERTEX = /* glsl */ `
varying vec3 vAt;
varying vec3 vNormalView;
varying vec3 vToEye;
void main() {
  vAt = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vNormalView = normalize(normalMatrix * normal);
  vToEye = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;

export const LIQUID_FRAGMENT = /* glsl */ `
uniform float uLevel, uRipple, uTime;
uniform vec2 uTilt;
uniform vec3 uHi, uMid, uLo;
varying vec3 vAt;
varying vec3 vNormalView;
varying vec3 vToEye;

float hash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) {
  vec3 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float cloud(vec3 p) { return noise(p) * 0.6 + noise(p * 2.1 + 3.7) * 0.28 + noise(p * 4.3 - 1.3) * 0.12; }

void main() {
  float surface = uLevel + dot(vAt.xz, uTilt)
    + uRipple * (sin(vAt.x * 7.0 + uTime * 3.1) + sin(vAt.z * 6.0 - uTime * 2.3 + vAt.x * 3.0) * 0.7);
  float below = surface - vAt.y;
  if (below < 0.0) discard;
  vec3 colour;
  if (gl_FrontFacing) {
    float facing = clamp(dot(normalize(vNormalView), normalize(vToEye)), 0.0, 1.0);
    // Swirling, as if someone had just stirred it.
    float turn = uTime * 0.12 + vAt.y * 1.6;
    vec3 q = vec3(vAt.x * cos(turn) - vAt.z * sin(turn), vAt.y, vAt.x * sin(turn) + vAt.z * cos(turn));
    float swirl = cloud(q * 2.3 + cloud(q * 1.7 - uTime * 0.05) * 1.6);
    colour = mix(uHi, uMid, smoothstep(0.0, 0.5, below + swirl * 0.25 - 0.1));
    colour = mix(colour, uLo, smoothstep(0.45, 1.75, below + (swirl - 0.5) * 0.7));
    colour = mix(colour, uHi, smoothstep(0.55, 0.78, swirl) * 0.5);
    // Lit through from behind: brightest in the middle, with a bright rim.
    colour *= 0.72 + 0.5 * facing;
    colour += uHi * pow(1.0 - facing, 3.0) * 0.55;
    // Gold dust
    vec3 cell = q * 26.0 + vec3(0.0, -uTime * 0.7, 0.0);
    float dust = step(0.986, hash(floor(cell))) * smoothstep(0.45, 0.1, length(fract(cell) - 0.5));
    colour += (uHi + 0.4) * dust * (0.55 + 0.45 * sin(uTime * 4.0 + hash(floor(cell) + 9.0) * 40.0)) * 0.9;
    // A line of froth where it meets the glass
    float bead = 0.028 + 0.016 * noise(vec3(vAt.x * 16.0, vAt.z * 16.0, uTime * 0.6));
    colour = mix(colour, mix(uHi, vec3(1.0), 0.65), smoothstep(bead, bead * 0.45, below));
  } else {
    float froth = cloud(vec3(vAt.xz * 7.0, uTime * 0.25));
    colour = mix(uHi, vec3(1.0), 0.18 + 0.5 * smoothstep(0.42, 0.7, froth));
    colour *= 0.93;
  }
  gl_FragColor = vec4(colour, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Glass you see through face on, that whitens at its edges and wherever it catches the light. */
export const GLASS_ALPHA = /* glsl */ `
float edgeOn = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.6);
float caught = max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b));
outgoingLight += vec3(0.62, 0.82, 0.95) * edgeOn * 0.7;
diffuseColor.a = clamp(0.035 + edgeOn * 0.62 + smoothstep(0.75, 2.2, caught) * 0.6, 0.0, 0.94);
#include <opaque_fragment>`;
