// 潮見港 · 太阳雨 — FX shared helpers (tiny math, billboard pools, star sprite texture).
// Owned by the weather/fx layer. Everything here is pooled / allocation-light.

import * as THREE from 'three';
import { canvasTexture, TAU } from '../core/utils.js';
import { BASE, PUDDLES } from '../core/constants.js';

// --- harbour sampling helpers (shared by ripples + sparkles) ----------------
/**
 * Random point inside the L-shaped harbour water polygon (with a small margin).
 * out = { x, z }. `backChance` biases toward the back-right basin beyond the
 * breakwater root.
 */
export function sampleWaterPoint(rng, out = {}, backChance = 0.2) {
  if (rng() < backChance) {
    out.x = 5.25 + rng() * 6.5;
    out.z = -11.75 + rng() * 5.7;
  } else {
    out.x = -0.95 + rng() * 12.7;
    out.z = -5.55 + rng() * 17.3;
  }
  return out;
}

/**
 * Random point inside one of the PUDDLES ellipses. Matches the puddle mesh
 * transform in water_puddles.js: world = (x + cr*ex - sr*ez, z + sr*ex + cr*ez),
 * where 1.0 ellipse unit = pd.rx / pd.rz and the visible edge fades near 0.9-1.0.
 * Also returns `pd`, `rr` (normalised radius 0..inset) and `aa` (ellipse angle)
 * so callers can size rings to stay inside the puddle.
 */
export function samplePuddlePoint(rng, out = {}, inset = 0.72) {
  const pd = PUDDLES[Math.min(PUDDLES.length - 1, Math.floor(rng() * PUDDLES.length))];
  const rr = Math.sqrt(rng()) * inset;
  const aa = rng() * TAU;
  const lx = Math.cos(aa) * rr * pd.rx;
  const lz = Math.sin(aa) * rr * pd.rz;
  const c = Math.cos(pd.rot);
  const s = Math.sin(pd.rot);
  out.x = pd.x + lx * c - lz * s;
  out.z = pd.z + lx * s + lz * c;
  out.y = 0.025;
  out.pd = pd;
  out.rr = rr;
  out.aa = aa;
  return out;
}

export const WATER_SURFACE_Y = BASE.waterY + 0.02;
export const PUDDLE_SURFACE_Y = 0.025;

// --- small easing / wrap helpers -------------------------------------------
export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function easeInOutCubic(t) {
  t = clamp01(t);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function easeInOutSine(t) {
  return 0.5 - 0.5 * Math.cos(Math.PI * clamp01(t));
}

export function easeOutCubic(t) {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

/** Positive modulo wrap: maps v into [min, min + size). */
export function wrap(v, min, size) {
  let x = (v - min) % size;
  if (x < 0) x += size;
  return min + x;
}

// --- shared 1x1 white texture (so the billboard sampler is always valid) ----
let _whiteTex = null;
function whitePixel() {
  if (_whiteTex) return _whiteTex;
  _whiteTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1, THREE.RGBAFormat);
  _whiteTex.needsUpdate = true;
  _whiteTex.colorSpace = THREE.NoColorSpace;
  return _whiteTex;
}

// --- soft 4/8-point star sprite (drawn once, shared by glints + sparkles) ---
let _starTex = null;
export function starTexture() {
  if (_starTex) return _starTex;
  _starTex = canvasTexture(
    64,
    64,
    (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const cx = w / 2;
      const cy = h / 2;
      // soft halo
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, w * 0.5);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.16, 'rgba(255,250,236,0.72)');
      g.addColorStop(0.42, 'rgba(255,240,208,0.16)');
      g.addColorStop(1, 'rgba(255,240,208,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      // main 4-point star
      const drawStar = (R, r, rot, fill) => {
        ctx.fillStyle = fill;
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + rot;
          const rad = i % 2 === 0 ? R : r;
          const x = cx + Math.cos(a) * rad;
          const y = cy + Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.fill();
      };
      drawStar(w * 0.46, w * 0.052, -Math.PI / 2, 'rgba(255,255,255,0.96)');
      drawStar(w * 0.26, w * 0.038, -Math.PI / 2 + Math.PI / 4, 'rgba(255,250,240,0.58)');
    },
    { anisotropy: 1 }
  );
  return _starTex;
}

// --- billboarded instanced sprite pool --------------------------------------
// Packs active sprites contiguously each frame. `push()` takes a linear RGB
// color (THREE.Color) + alpha; `commit()` uploads. One draw call per pool.
//
// opts: { count, map, blending, renderOrder, name, softness, depthTest, opacity }
export function createBillboardPool(opts = {}) {
  const count = opts.count ?? 32;
  const geo = new THREE.PlaneGeometry(1, 1);
  const tints = new Float32Array(count * 4);
  const tintAttr = new THREE.InstancedBufferAttribute(tints, 4);
  tintAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aTint', tintAttr);

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: opts.map || whitePixel() },
      uUseMap: { value: opts.map ? 1.0 : 0.0 },
      uSoft: { value: opts.softness ?? 0.15 },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aTint;
      varying vec2 vUv;
      varying vec4 vTint;
      void main() {
        vUv = uv;
        vTint = aTint;
        vec3 center = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float sx = length(instanceMatrix[0].xyz);
        float sy = length(instanceMatrix[1].xyz);
        vec4 mv = modelViewMatrix * vec4(center, 1.0);
        mv.xy += position.xy * vec2(sx, sy);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uUseMap;
      uniform float uSoft;
      varying vec2 vUv;
      varying vec4 vTint;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        vec3 rgb = vTint.rgb;
        float shape;
        if (uUseMap > 0.5) {
          vec4 t = texture2D(uMap, vUv);
          rgb *= t.rgb;
          shape = t.a;
        } else {
          shape = 1.0 - smoothstep(uSoft, 1.0, d);
          shape *= shape;
        }
        float a = vTint.a * shape;
        if (a < 0.003) discard;
        gl_FragColor = vec4(rgb, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: opts.depthTest !== false,
    blending: opts.blending ?? THREE.AdditiveBlending,
    toneMapped: false,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.raycast = () => {};
  mesh.name = opts.name ?? 'fx-billboards';
  if (opts.renderOrder != null) mesh.renderOrder = opts.renderOrder;

  const matArr = mesh.instanceMatrix.array;
  let used = 0;

  return {
    mesh,
    capacity: count,
    material: mat,
    begin() {
      used = 0;
    },
    push(x, y, z, size, color, alpha, stretchY = 1) {
      if (used >= count) return;
      const o = used * 16;
      const sy = size * stretchY;
      matArr[o] = size;
      matArr[o + 1] = 0;
      matArr[o + 2] = 0;
      matArr[o + 3] = 0;
      matArr[o + 4] = 0;
      matArr[o + 5] = sy;
      matArr[o + 6] = 0;
      matArr[o + 7] = 0;
      matArr[o + 8] = 0;
      matArr[o + 9] = 0;
      matArr[o + 10] = 1;
      matArr[o + 11] = 0;
      matArr[o + 12] = x;
      matArr[o + 13] = y;
      matArr[o + 14] = z;
      matArr[o + 15] = 1;
      const t = used * 4;
      tints[t] = color.r;
      tints[t + 1] = color.g;
      tints[t + 2] = color.b;
      tints[t + 3] = alpha;
      used++;
    },
    commit() {
      mesh.count = used;
      mesh.instanceMatrix.needsUpdate = true;
      tintAttr.needsUpdate = true;
    },
  };
}
