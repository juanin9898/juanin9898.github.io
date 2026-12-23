// 潮見港 · 太阳雨 — Rare watercolor rainbow + the rain-lull event that reveals it.
//
// Event schedule: first lull at ~20.5-25.5 s from start (or ~2.6 s when the URL
// has `?rainbow=1`), then every 48-85 s after the previous lull ends. Total lull
// length 8.0 s: ATMOS.rain eases 1 -> 0.32 over 1.8 s, holds, and eases back to
// 1 over 2.2 s (easeInOutCubic). The rainbow fades in over 1.8 s, holds 4.0 s,
// fades out over 2.2 s (easeInOutSine), at most ~0.42 alpha, normal blending.
//
// Arc: vertical plane facing the default camera (rotation.y = PI/4), centred at
// (0.6, -0.5, -13.8) behind the back quay / breakwater, radii 7.15..8.7 (7 pale
// pastel bands coral -> peach -> cream-yellow -> mint -> sky cyan -> periwinkle
// -> lilac), spanning 10..170 deg with wide soft fades at both feet and soft
// inner/outer edges in the shader. Only drawn while the event is active.

import * as THREE from 'three';
import { mulberry32, randRange, clamp } from '../core/utils.js';
import { easeInOutCubic, easeInOutSine, clamp01 } from './fx_common.js';

const CENTER = [0.6, -0.5, -13.8];
const YAW = Math.PI / 4;
const R_IN = 7.15;
const R_OUT = 8.7;
const A0 = THREE.MathUtils.degToRad(10);
const A1 = THREE.MathUtils.degToRad(170);
const SEGS = 96;
const MAX_OPACITY = 0.42;

// Event envelope (seconds)
const DURATION = 8.0;
const FADE_IN = 1.8;
const FADE_OUT = 2.2;
const LULL_DEPTH = 0.68; // 1 -> 0.32 -> 1

// Pastel palette, outer (0) -> inner (6)
const PALETTE = [0xffb09c, 0xffcb9c, 0xffeaa8, 0xb6ebc2, 0xa7daf2, 0xb1bdf5, 0xceb6f0];

const RB_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const RB_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform vec3 uC0;
  uniform vec3 uC1;
  uniform vec3 uC2;
  uniform vec3 uC3;
  uniform vec3 uC4;
  uniform vec3 uC5;
  uniform vec3 uC6;
  varying vec2 vUv;

  vec3 rbPalette(float t) {
    vec3 c = mix(uC0, uC1, smoothstep(0.0, 0.1667, t));
    c = mix(c, uC2, smoothstep(0.1667, 0.3333, t));
    c = mix(c, uC3, smoothstep(0.3333, 0.5, t));
    c = mix(c, uC4, smoothstep(0.5, 0.6667, t));
    c = mix(c, uC5, smoothstep(0.6667, 0.8333, t));
    c = mix(c, uC6, smoothstep(0.8333, 1.0, t));
    return c;
  }

  void main() {
    float t = clamp(vUv.y, 0.0, 1.0); // 0 inner .. 1 outer
    // hand-painted wobble of the band boundaries
    float wob = 0.02 * sin(vUv.x * 21.0 + 0.8) + 0.012 * sin(vUv.x * 43.0 + vUv.y * 11.0 + 1.7);
    float s = clamp(1.0 - t + wob, 0.0, 1.0); // 0 outer coral .. 1 inner lilac
    vec3 col = rbPalette(s);
    // 7 soft bands
    float bands = 0.78 + 0.22 * cos(s * 6.0 * 6.2831853);
    // soft inner / outer edges
    float radial = smoothstep(0.0, 0.22, t) * (1.0 - smoothstep(0.78, 1.0, t));
    // dissolve into mist at both feet of the arc
    float ang = smoothstep(0.0, 0.19, vUv.x) * (1.0 - smoothstep(0.81, 1.0, vUv.x));
    // slow breathing drift
    float drift = 0.9 + 0.1 * sin(uTime * 0.7 + vUv.x * 12.0 + t * 5.0);
    float a = uOpacity * radial * ang * bands * drift;
    if (a < 0.002) discard;
    // watercolor bleed: wash band edges slightly toward warm paper white
    float edgeWash = 1.0 - smoothstep(0.06, 0.42, min(t, 1.0 - t));
    col = mix(col, vec3(1.0, 0.975, 0.94), 0.24 * edgeWash);
    // a touch less saturation so it never reads as neon
    float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
    col = mix(vec3(l), col, 0.9);
    gl_FragColor = vec4(col, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function buildArcGeometry() {
  const pos = [];
  const uvs = [];
  const idx = [];
  for (let i = 0; i <= SEGS; i++) {
    const f = i / SEGS;
    const a = A0 + (A1 - A0) * f;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    // inner vertex (uv.y = 0)
    pos.push(ca * R_IN, sa * R_IN, 0);
    uvs.push(f, 0);
    // outer vertex (uv.y = 1)
    pos.push(ca * R_OUT, sa * R_OUT, 0);
    uvs.push(f, 1);
  }
  for (let i = 0; i < SEGS; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  return geo;
}

// createRainbow() -> { group, state, update(dt, time) }
// state: { elapsed, rainFactor (1 at rest -> 0.32 in lull), rainbow (0..1), active }
export function createRainbow() {
  const group = new THREE.Group();
  group.name = 'fx-rainbow';

  const rng = mulberry32(0x5b0a7);
  let testMode = false;
  try {
    if (typeof window !== 'undefined' && window.location && window.location.search) {
      testMode = new URLSearchParams(window.location.search).get('rainbow') === '1';
    }
  } catch (e) {
    testMode = false;
  }

  const uniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
  };
  for (let i = 0; i < PALETTE.length; i++) {
    uniforms['uC' + i] = { value: new THREE.Color(PALETTE[i]) };
  }

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: RB_VERT,
    fragmentShader: RB_FRAG,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
    fog: false,
  });

  const mesh = new THREE.Mesh(buildArcGeometry(), mat);
  mesh.name = 'fx-rainbow-arc';
  mesh.position.set(CENTER[0], CENTER[1], CENTER[2]);
  mesh.rotation.y = YAW;
  mesh.frustumCulled = false;
  mesh.renderOrder = 1; // far behind the harbour: draw early among transparents
  mesh.raycast = () => {};
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.visible = false;
  group.add(mesh);

  const state = {
    elapsed: 0,
    nextStart: testMode ? 2.6 : randRange(rng, 20.5, 25.5),
    eventStart: -1,
    rainFactor: 1,
    rainbow: 0,
    active: false,
    testMode,
    events: 0,
  };

  function update(dt, time) {
    state.elapsed += dt;
    if (state.eventStart < 0 && state.elapsed >= state.nextStart) {
      state.eventStart = state.elapsed;
      state.events++;
    }

    let env = 0;
    let rb = 0;
    if (state.eventStart >= 0) {
      const p = state.elapsed - state.eventStart;
      if (p >= DURATION) {
        state.eventStart = -1;
        state.nextStart = state.elapsed + randRange(rng, 48, 85);
      } else {
        // rain lull envelope: easeInOut down (1.8 s), hold, easeInOut up (2.2 s)
        const down = easeInOutCubic(p / FADE_IN);
        const up = easeInOutCubic((p - (DURATION - FADE_OUT)) / FADE_OUT);
        env = down * (1 - up);
        // rainbow: fade in 1.8 s, hold 4.0 s, fade out 2.2 s
        const fin = easeInOutSine(p / FADE_IN);
        const fout = 1 - easeInOutSine((p - (DURATION - FADE_OUT)) / FADE_OUT);
        const breath = 0.93 + 0.07 * Math.sin(p * 1.7) * Math.sin(p * 0.9 + 0.6);
        rb = clamp01(Math.min(fin, fout)) * breath;
      }
    }

    state.rainFactor = 1 - LULL_DEPTH * env;
    state.rainbow = clamp(rb, 0, 1);
    state.active = state.eventStart >= 0;

    const visible = state.rainbow > 0.003;
    mesh.visible = visible;
    if (visible) {
      uniforms.uOpacity.value = MAX_OPACITY * state.rainbow;
      uniforms.uTime.value = time;
    }
  }

  return { group, mesh, state, update };
}
