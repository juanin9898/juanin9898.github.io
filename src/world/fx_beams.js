// 潮見港 · 太阳雨 — Sunbeams, dust motes and wet sparkles.
// 7 shafts (4 broad + 3 nearer accents) as tapered billboarded strips all merged
// into ONE additive mesh with a procedural gradient/fan shader (no texture),
// aligned with the key light: dir = normalize(-LIGHTS.sunPos) = (0.415,-0.784,-0.461).
// Each primary shaft also carries a fainter crossed strip so it keeps volume
// when orbiting. Very low opacity (0.05-0.12), pulsing gently with ATMOS.sun.
// 40 soft dust motes drift inside the beams + 14 sparse 4-point star sparkles
// twinkle above wet water / puddles / the quay edge.

import * as THREE from 'three';
import { BASE, LIGHTS } from '../core/constants.js';
import { mulberry32, TAU, smoothstep } from '../core/utils.js';
import {
  createBillboardPool,
  starTexture,
  sampleWaterPoint,
  samplePuddlePoint,
  WATER_SURFACE_Y,
} from './fx_common.js';

const CAM_POS = new THREE.Vector3(28.5, 19.5, 31.5); // default camera, for billboard framing
const SEG = 18;

// land = where the shaft lands (y = water or quay), topY = where it enters the sky.
// wTop -> wBot = strip width in world units (gentle cone widening downward).
const SHAFTS = [
  // four large primary shafts
  { land: [2.0, WATER_SURFACE_Y, 1.5], topY: 16.2, wTop: 2.6, wBot: 5.6, alpha: 0.12, phase: 0.0, cross: true, primary: true },
  { land: [8.5, WATER_SURFACE_Y, 0.0], topY: 16.0, wTop: 2.6, wBot: 5.8, alpha: 0.115, phase: 1.9, cross: true, primary: true },
  { land: [7.0, WATER_SURFACE_Y, -8.5], topY: 15.6, wTop: 2.0, wBot: 4.4, alpha: 0.11, phase: 3.4, cross: true, primary: true },
  { land: [-4.2, 0.0, 5.0], topY: 15.8, wTop: 2.2, wBot: 4.6, alpha: 0.11, phase: 4.8, cross: true, primary: true },
  // three nearer accent shafts into front-right water / near the boats
  { land: [6.6, WATER_SURFACE_Y, 5.4], topY: 12.4, wTop: 0.8, wBot: 2.2, alpha: 0.155, phase: 1.1, cross: false },
  { land: [9.6, WATER_SURFACE_Y, 8.6], topY: 11.6, wTop: 0.7, wBot: 1.9, alpha: 0.15, phase: 2.7, cross: false },
  { land: [10.2, WATER_SURFACE_Y, 3.5], topY: 12.0, wTop: 0.75, wBot: 2.0, alpha: 0.15, phase: 5.6, cross: false },
];

const BEAM_VERT = /* glsl */ `
  uniform float uTime;
  attribute vec3 aColor;
  attribute vec4 aParam; // x: alpha, y: phase, zw: horizontal sway direction
  varying vec2 vUv;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vPhase;
  void main() {
    vUv = uv;
    vColor = aColor;
    vAlpha = aParam.x;
    vPhase = aParam.y;
    vec3 p = position;
    // gentle sway, growing toward the lower foot of the shaft
    float sway = sin(uTime * 0.3 + aParam.y + uv.y * 1.7) * 0.6
               + sin(uTime * 0.51 + aParam.y * 2.3) * 0.22;
    p.x += aParam.z * sway * uv.y;
    p.z += aParam.w * sway * uv.y;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const BEAM_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uSunPulse;
  varying vec2 vUv;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vPhase;
  void main() {
    float across = vUv.x;
    float along = vUv.y; // 0 at the cloud gap, 1 at the landing point
    // soft edges across the strip + fade at both ends
    float edge = smoothstep(0.0, 0.3, across) * (1.0 - smoothstep(0.7, 1.0, across));
    float len = smoothstep(0.03, 0.2, along) * (1.0 - smoothstep(0.7, 0.99, along));
    // faint lengthwise ray strands inside the wedge
    float strands = 0.72 + 0.28 * sin(across * 12.0 + vPhase * 2.0 + along * 3.5)
                         * (0.62 + 0.38 * sin(across * 25.0 + vPhase * 1.3));
    float shimmer = 0.86 + 0.14 * sin(uTime * 0.52 + vPhase * 3.0 + across * 4.5 - along * 5.0);
    float a = vAlpha * edge * len * strands * shimmer * uSunPulse;
    if (a < 0.0015) discard;
    gl_FragColor = vec4(vColor, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function buildBeams(rng) {
  const dir = new THREE.Vector3(-LIGHTS.sunPos[0], -LIGHTS.sunPos[1], -LIGHTS.sunPos[2]).normalize();
  const beamColor = new THREE.Color(0xffedc2);
  const positions = [];
  const uvs = [];
  const colors = [];
  const params = [];
  const indices = [];
  const frames = [];

  for (const sh of SHAFTS) {
    const L = new THREE.Vector3(sh.land[0], sh.land[1], sh.land[2]);
    const sTop = (sh.topY - L.y) / dir.y; // negative: up & back toward the sun side
    const T = L.clone().addScaledVector(dir, sTop);
    const mid = L.clone().addScaledVector(dir, sTop * 0.5);

    // width axis: perpendicular to the beam, lying in the plane facing the default camera
    const toCam = CAM_POS.clone().sub(mid);
    const n = toCam.addScaledVector(dir, -toCam.dot(dir)).normalize();
    const w = new THREE.Vector3().crossVectors(dir, n).normalize();
    const w2 = new THREE.Vector3().crossVectors(dir, w).normalize();

    frames.push({ T, L, w, wTop: sh.wTop, wBot: sh.wBot, primary: !!sh.primary });

    const planes = [{ w, mul: 1 }];
    if (sh.cross) planes.push({ w: w2, mul: 0.42 });

    for (const pl of planes) {
      const sway = new THREE.Vector2(pl.w.x, pl.w.z);
      if (sway.lengthSq() < 1e-6) sway.set(1, 0);
      else sway.normalize();
      const phase = sh.phase + (pl.mul < 1 ? 1.7 : 0);
      const base = positions.length / 3;
      for (let i = 0; i <= SEG; i++) {
        const u = i / SEG;
        const cx = T.x + (L.x - T.x) * u;
        const cy = T.y + (L.y - T.y) * u;
        const cz = T.z + (L.z - T.z) * u;
        const hw = 0.5 * (sh.wTop + (sh.wBot - sh.wTop) * Math.pow(u, 0.85));
        // left vertex
        positions.push(cx - pl.w.x * hw, cy - pl.w.y * hw, cz - pl.w.z * hw);
        uvs.push(0, u);
        colors.push(beamColor.r, beamColor.g, beamColor.b);
        params.push(sh.alpha * pl.mul, phase, sway.x, sway.y);
        // right vertex
        positions.push(cx + pl.w.x * hw, cy + pl.w.y * hw, cz + pl.w.z * hw);
        uvs.push(1, u);
        colors.push(beamColor.r, beamColor.g, beamColor.b);
        params.push(sh.alpha * pl.mul, phase, sway.x, sway.y);
      }
      for (let i = 0; i < SEG; i++) {
        const a = base + i * 2;
        indices.push(a, a + 1, a + 2, a, a + 2, a + 3);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aColor', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('aParam', new THREE.Float32BufferAttribute(params, 4));
  geo.setIndex(indices);

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunPulse: { value: 1 },
    },
    vertexShader: BEAM_VERT,
    fragmentShader: BEAM_FRAG,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
    fog: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'fx-sunshafts';
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.raycast = () => {};
  mesh.castShadow = false;
  mesh.receiveShadow = false;

  return { mesh, mat, frames };
}

// createBeams() -> { group, update(time, dt, env) }
// env: { sunK, rainbow }
export function createBeams() {
  const group = new THREE.Group();
  group.name = 'fx-beams';
  const rng = mulberry32(0xbea35);

  const { mesh, mat, frames } = buildBeams(rng);
  group.add(mesh);

  const cMoteA = new THREE.Color(0xfff2cc);
  const cMoteB = new THREE.Color(0xffe7ac);
  const cSparkGold = new THREE.Color(0xffe6a2);
  const cSparkCream = new THREE.Color(0xfff6df);

  // --- dust motes drifting inside the primary shafts -------------------------
  const MOTES = 40;
  const motes = createBillboardPool({
    count: MOTES,
    name: 'fx-beam-motes',
    renderOrder: 7,
    softness: 0.12,
  });
  group.add(motes.mesh);

  const primaries = frames.filter((f) => f.primary);
  const moteDefs = [];
  for (let i = 0; i < MOTES; i++) {
    const f = primaries[i % primaries.length];
    moteDefs.push({
      f,
      u0: rng(),
      du: 0.008 + rng() * 0.012, // loops along the shaft every ~50-120 s
      across: (rng() * 2 - 1) * 0.34,
      bobA: 0.06 + rng() * 0.12,
      bobF: 0.4 + rng() * 0.6,
      ph: rng() * TAU,
      twF: 0.7 + rng() * 1.6,
      size: 0.055 + rng() * 0.07,
      col: rng() < 0.5 ? cMoteA : cMoteB,
    });
  }

  // --- sparse warm-gold star sparkles over wet water / puddles / quay edge ---
  const SPARKLES = 14;
  const sparkles = createBillboardPool({
    count: SPARKLES,
    map: starTexture(),
    name: 'fx-wet-sparkles',
    renderOrder: 7,
  });
  group.add(sparkles.mesh);
  const tmpPt = { x: 0, z: 0, y: 0 };
  const sparkDefs = [];
  for (let i = 0; i < SPARKLES; i++) {
    let x;
    let y;
    let z;
    const r = rng();
    if (r < 0.58) {
      sampleWaterPoint(rng, tmpPt, 0.15);
      x = tmpPt.x;
      z = tmpPt.z;
      y = BASE.waterY + 0.3 + rng() * 0.75;
    } else if (r < 0.86) {
      samplePuddlePoint(rng, tmpPt, 0.7);
      x = tmpPt.x;
      z = tmpPt.z;
      y = 0.22 + rng() * 0.4;
    } else {
      // wet concrete strip just inside the quay edge (clear of the steps cut-out)
      x = -1.45 - rng() * 0.9;
      z = -4.5 + rng() * 13.5;
      y = 0.25 + rng() * 0.45;
    }
    sparkDefs.push({
      x,
      y,
      z,
      period: 3.0 + rng() * 3.4,
      off: rng() * 6,
      size: 0.26 + rng() * 0.24,
      col: rng() < 0.55 ? cSparkGold : cSparkCream,
      ph: rng() * TAU,
    });
  }

  function update(time, dt, env) {
    const sunK = env.sunK ?? 0.7;
    const rainbow = env.rainbow ?? 0;
    // gentle breathing + sun coupling (+ a touch of lift during the rainbow lull)
    const pulse =
      (0.58 + 0.42 * sunK) * (0.86 + 0.14 * Math.sin(time * 0.42 + 0.9)) * (1 + 0.12 * rainbow);
    mat.uniforms.uTime.value = time;
    mat.uniforms.uSunPulse.value = pulse;

    // motes
    motes.begin();
    const moteGain = 0.5 + 0.5 * sunK;
    for (let i = 0; i < MOTES; i++) {
      const m = moteDefs[i];
      let uu = m.u0 + time * m.du;
      uu -= Math.floor(uu);
      const u = 0.14 + 0.72 * uu;
      const f = m.f;
      const cx = f.T.x + (f.L.x - f.T.x) * u;
      const cy = f.T.y + (f.L.y - f.T.y) * u;
      const cz = f.T.z + (f.L.z - f.T.z) * u;
      const width = f.wTop + (f.wBot - f.wTop) * Math.pow(u, 0.85);
      const bob = m.bobA * Math.sin(time * m.bobF + m.ph);
      const side = m.across * width * 0.42 + bob;
      const x = cx + f.w.x * side;
      const y = cy + 0.6 * m.bobA * Math.cos(time * m.bobF * 1.3 + m.ph);
      const z = cz + f.w.z * side;
      const envU = smoothstep(0, 0.1, uu) * (1 - smoothstep(0.88, 1.0, uu));
      const tw = 0.5 + 0.5 * Math.sin(time * m.twF + m.ph * 3.1);
      const alpha = 0.62 * envU * (0.32 + 0.68 * tw * tw) * moteGain * (1 + 0.1 * rainbow);
      if (alpha > 0.012) motes.push(x, y, z, m.size, m.col, alpha);
    }
    motes.commit();

    // wet sparkles
    sparkles.begin();
    const DUTY = 0.34;
    for (let i = 0; i < SPARKLES; i++) {
      const s = sparkDefs[i];
      const p = ((time + s.off) % s.period) / s.period;
      if (p >= DUTY) continue;
      const q = p / DUTY;
      const sQ = Math.sin(q * Math.PI);
      const alpha =
        0.78 * Math.pow(sQ, 1.3) * (0.78 + 0.22 * Math.sin(time * 9.0 + s.ph)) * (0.55 + 0.45 * sunK);
      if (alpha <= 0.01) continue;
      const size = s.size * (0.45 + 0.65 * sQ);
      const y = s.y + 0.05 * Math.sin(time * 0.8 + s.ph);
      sparkles.push(s.x, y, s.z, size, s.col, alpha);
    }
    sparkles.commit();
  }

  return { group, update };
}
