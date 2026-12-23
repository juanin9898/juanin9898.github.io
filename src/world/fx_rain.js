// 潮見港 · 太阳雨 — Sunshower rain.
// Two layers of thin warm-gold streaks built as LineSegments with per-vertex
// colours + alpha (620 streaks total):
//   - far/soft (360): NormalBlending pale gold -> cream, so streaks read against
//     the bright sky haze and white clouds as well as over the harbour.
//   - near/bright (260): AdditiveBlending warm gold -> near-white, giving the
//     sunlit glow against water, roofs and stone (HDR target -> bloom picks up
//     the brightest tips softly).
// Slant (0.36, -1, 0.18) falls toward +X/+Z with the wind. Each streak fades
// near the top/bottom of the air volume; density/opacity follow ATMOS.rain and
// brightness follows ATMOS.sun. Geometry lives in x/z [-12.5, 12.5], y [0.2, 12.5].

import * as THREE from 'three';
import { mulberry32, TAU } from '../core/utils.js';
import { wrap } from './fx_common.js';

const Y_MIN = 0.2;
const Y_MAX = 12.5;
const HALF = 12.5;
const SPAN_Y = Y_MAX - Y_MIN;
const SPAN_XZ = HALF * 2;
// Slant vector ~ (0.36, -1, 0.18), normalized. Shared by every streak.
const SLANT = new THREE.Vector3(0.36, -1, 0.18).normalize();

const RAIN_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uDensity;
  uniform float uOpacity;
  uniform float uBrightness;
  uniform float uYMin;
  uniform float uYMax;
  attribute vec3 aColor;
  attribute float aAlpha;
  attribute float aSeed;
  attribute float aPhase;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    // Density threshold: streaks drop out smoothly as ATMOS.rain weakens.
    float on = smoothstep(aSeed - 0.02, aSeed + 0.02, uDensity);
    // Fade near floor of the volume and near the top ceiling.
    float fadeIn = smoothstep(uYMin, uYMin + 1.6, position.y);
    float fadeOut = 1.0 - smoothstep(uYMax - 1.5, uYMax, position.y);
    // Gentle shimmer so streaks glint like sunlit rain.
    float shim = 0.84 + 0.16 * sin(uTime * (5.0 + aSeed * 7.0) + aPhase);
    vAlpha = on * aAlpha * fadeIn * fadeOut * shim * uOpacity;
    vColor = aColor * uBrightness;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RAIN_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    if (vAlpha < 0.002) discard;
    gl_FragColor = vec4(vColor, vAlpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function makeRainLayer(opts) {
  const {
    count,
    seed,
    lenMin,
    lenMax,
    speedMin,
    speedMax,
    alphaMin,
    alphaMax,
    opacity,
    tailColor,
    headColor,
    renderOrder,
    name,
    blending = THREE.AdditiveBlending,
  } = opts;

  const rng = mulberry32(seed);
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 6);
  const col = new Float32Array(count * 6);
  const alp = new Float32Array(count * 2);
  const seedAttr = new Float32Array(count * 2);
  const phaseAttr = new Float32Array(count * 2);
  const heads = new Float32Array(count * 3);
  const lens = new Float32Array(count);
  const speeds = new Float32Array(count);

  const cTail = new THREE.Color(tailColor);
  const cHead = new THREE.Color(headColor);

  for (let i = 0; i < count; i++) {
    heads[i * 3] = (rng() * 2 - 1) * HALF;
    heads[i * 3 + 1] = Y_MIN + rng() * SPAN_Y;
    heads[i * 3 + 2] = (rng() * 2 - 1) * HALF;
    lens[i] = lenMin + (lenMax - lenMin) * rng();
    speeds[i] = speedMin + (speedMax - speedMin) * rng();
    const a = alphaMin + (alphaMax - alphaMin) * rng();
    const sd = rng();
    const ph = rng() * TAU;
    // vertex 0 = tail (upper, gold, dimmer), vertex 1 = head (leading, near-white)
    for (let k = 0; k < 2; k++) {
      const o = i * 2 + k;
      seedAttr[o] = sd;
      phaseAttr[o] = ph;
      alp[o] = a * (k === 0 ? 0.52 : 1.0);
      const c = k === 0 ? cTail : cHead;
      col[o * 3] = c.r;
      col[o * 3 + 1] = c.g;
      col[o * 3 + 2] = c.b;
    }
  }

  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aAlpha', new THREE.BufferAttribute(alp, 1));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seedAttr, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phaseAttr, 1));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uDensity: { value: 1 },
      uOpacity: { value: 1 },
      uBrightness: { value: 1 },
      uYMin: { value: Y_MIN },
      uYMax: { value: Y_MAX },
    },
    vertexShader: RAIN_VERT,
    fragmentShader: RAIN_FRAG,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending,
    toneMapped: false,
    fog: false,
  });

  const lines = new THREE.LineSegments(geo, mat);
  lines.name = name;
  lines.frustumCulled = false;
  lines.renderOrder = renderOrder;
  lines.raycast = () => {};
  lines.castShadow = false;
  lines.receiveShadow = false;

  function writePositions() {
    for (let i = 0; i < count; i++) {
      const hx = heads[i * 3];
      const hy = heads[i * 3 + 1];
      const hz = heads[i * 3 + 2];
      const L = lens[i];
      const o = i * 6;
      // tail sits above/behind the head along -SLANT
      pos[o] = hx - SLANT.x * L;
      pos[o + 1] = hy - SLANT.y * L;
      pos[o + 2] = hz - SLANT.z * L;
      pos[o + 3] = hx;
      pos[o + 4] = hy;
      pos[o + 5] = hz;
    }
  }
  writePositions();

  function update(dt, env) {
    const dtc = dt;
    for (let i = 0; i < count; i++) {
      const v = speeds[i] * env.windSpeed * dtc;
      let y = heads[i * 3 + 1] + SLANT.y * v;
      if (y < Y_MIN) y += SPAN_Y;
      heads[i * 3] = wrap(heads[i * 3] + SLANT.x * v, -HALF, SPAN_XZ);
      heads[i * 3 + 1] = y;
      heads[i * 3 + 2] = wrap(heads[i * 3 + 2] + SLANT.z * v, -HALF, SPAN_XZ);
    }
    writePositions();
    geo.attributes.position.needsUpdate = true;

    const rainK = env.rainK;
    mat.uniforms.uTime.value = env.time;
    mat.uniforms.uDensity.value = Math.min(1, rainK);
    // Opacity follows rain density gently; warmer/brighter when the sun is out.
    mat.uniforms.uOpacity.value = opacity * (0.55 + 0.45 * Math.min(1.15, rainK));
    mat.uniforms.uBrightness.value = (0.84 + 0.26 * env.sunK) * (0.94 + 0.06 * env.windSpeed * env.windSpeed);
  }

  return { lines, update };
}

// createRain() -> { group, update(time, dt, env) }
// env: { rainK, sunK, wind }
export function createRain() {
  const group = new THREE.Group();
  group.name = 'fx-rain';

  // Far/soft layer: normal blending with warm pale-gold so streaks stay visible
  // against the bright sky haze and white clouds as well as over the water.
  const far = makeRainLayer({
    name: 'fx-rain-far',
    count: 360,
    seed: 0x5a17,
    lenMin: 0.28,
    lenMax: 0.5,
    speedMin: 6.0,
    speedMax: 7.8,
    alphaMin: 0.4,
    alphaMax: 0.66,
    opacity: 0.86,
    tailColor: 0xffb84f,
    headColor: 0xffde96,
    renderOrder: 7,
    blending: THREE.NormalBlending,
  });

  // Near/bright layer: additive warm gold -> near white for the sunlit glow.
  const near = makeRainLayer({
    name: 'fx-rain-near',
    count: 260,
    seed: 0xb21c,
    lenMin: 0.46,
    lenMax: 0.75,
    speedMin: 7.2,
    speedMax: 8.9,
    alphaMin: 0.4,
    alphaMax: 0.72,
    opacity: 0.92,
    tailColor: 0xffb95a,
    headColor: 0xffecbc,
    renderOrder: 8,
    blending: THREE.AdditiveBlending,
  });

  group.add(far.lines, near.lines);

  function update(time, dt, env) {
    const wind = env.wind ?? 1;
    // Keep the slant steady (the wind is baked into the direction); breeze only nudges speed.
    const windSpeed = 1 + 0.08 * (wind - 1);
    const e = {
      time,
      rainK: env.rainK,
      sunK: env.sunK,
      windSpeed,
    };
    far.update(dt, e);
    near.update(dt, e);
  }

  return { group, update };
}
