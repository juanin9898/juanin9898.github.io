// 潮見港 · 太阳雨 — Rain ripples + tiny impact flecks.
// Two instanced ring pools (additive pale-cyan rings on harbour water, normal
// warm-white rings on puddles & wet quay for drip landings) plus one billboard
// pool of short-lived splash dots. Rings expand 0.05 -> 0.35..0.55 and fade
// over 0.7-1.3 s; spawn rate follows ATMOS.rain. `spawnRing()` is reused by
// the drip module for its landing splashes.

import * as THREE from 'three';
import { mulberry32, clamp } from '../core/utils.js';
import {
  WATER_SURFACE_Y,
  PUDDLE_SURFACE_Y,
  createBillboardPool,
  sampleWaterPoint,
  samplePuddlePoint,
} from './fx_common.js';

const RING_IN = 0.84;
const RING_OUT = 1.0;

const RING_VERT = /* glsl */ `
  attribute vec4 aTint;
  varying float vR;
  varying vec4 vTint;
  void main() {
    vR = length(position.xz);
    vTint = aTint;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`;

const RING_FRAG = /* glsl */ `
  varying float vR;
  varying vec4 vTint;
  void main() {
    float shape = smoothstep(0.84, 0.885, vR) * (1.0 - smoothstep(0.955, 1.0, vR));
    float a = vTint.a * shape;
    if (a < 0.003) discard;
    gl_FragColor = vec4(vTint.rgb, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function makeRingPool({ capacity, additive, name, renderOrder }) {
  const geo = new THREE.RingGeometry(RING_IN, RING_OUT, 36, 1);
  geo.rotateX(-Math.PI / 2);
  const tints = new Float32Array(capacity * 4);
  const tintAttr = new THREE.InstancedBufferAttribute(tints, 4);
  tintAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aTint', tintAttr);

  const mat = new THREE.ShaderMaterial({
    vertexShader: RING_VERT,
    fragmentShader: RING_FRAG,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    side: THREE.FrontSide,
    toneMapped: false,
    fog: false,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, capacity);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.count = capacity;
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.raycast = () => {};
  mesh.name = name;
  mesh.renderOrder = renderOrder;
  // zero everything initially (degenerate matrices -> nothing drawn)
  mesh.instanceMatrix.array.fill(0);

  const slots = [];
  for (let i = 0; i < capacity; i++) {
    slots.push({
      active: false,
      age: 0,
      delay: 0,
      life: 1,
      x: 0,
      y: 0,
      z: 0,
      r0: 0.05,
      r1: 0.4,
      peak: 0.6,
      attack: 0.06,
      cr: 1,
      cg: 1,
      cb: 1,
    });
  }
  let cursor = 0;

  function spawn(x, y, z, r0, r1, life, peak, color, delay, attack) {
    for (let n = 0; n < capacity; n++) {
      const idx = (cursor + n) % capacity;
      const s = slots[idx];
      if (s.active) continue;
      cursor = (idx + 1) % capacity;
      s.active = true;
      s.age = 0;
      s.delay = delay;
      s.life = life;
      s.x = x;
      s.y = y;
      s.z = z;
      s.r0 = r0;
      s.r1 = r1;
      s.peak = peak;
      s.attack = attack;
      s.cr = color.r;
      s.cg = color.g;
      s.cb = color.b;
      return true;
    }
    return false;
  }

  const arr = mesh.instanceMatrix.array;
  function update(dt) {
    for (let i = 0; i < capacity; i++) {
      const s = slots[i];
      const o = i * 16;
      let draw = false;
      let r = 0;
      let alpha = 0;
      if (s.active) {
        if (s.delay > 0) {
          s.delay -= dt;
          if (s.delay <= 0) {
            s.delay = 0;
            s.age = 0;
          }
        } else {
          s.age += dt;
          const p = s.age / s.life;
          if (p >= 1) {
            s.active = false;
          } else {
            // easeOut expansion: quick pop, then a lingering drift outwards
            const pe = 1 - Math.pow(1 - p, 2.4);
            r = s.r0 + (s.r1 - s.r0) * pe;
            const att = Math.min(1, s.age / s.attack);
            alpha = s.peak * att * Math.pow(1 - p, 1.6);
            draw = alpha > 0.004;
          }
        }
      }
      if (draw) {
        arr[o] = r;
        arr[o + 1] = 0;
        arr[o + 2] = 0;
        arr[o + 3] = 0;
        arr[o + 4] = 0;
        arr[o + 5] = 1;
        arr[o + 6] = 0;
        arr[o + 7] = 0;
        arr[o + 8] = 0;
        arr[o + 9] = 0;
        arr[o + 10] = r;
        arr[o + 11] = 0;
        arr[o + 12] = s.x;
        arr[o + 13] = s.y;
        arr[o + 14] = s.z;
        arr[o + 15] = 1;
        const t = i * 4;
        tints[t] = s.cr;
        tints[t + 1] = s.cg;
        tints[t + 2] = s.cb;
        tints[t + 3] = alpha;
      } else {
        // degenerate (zero) matrix -> rasterises nothing
        for (let k = 0; k < 16; k++) arr[o + k] = 0;
        const t = i * 4;
        tints[t + 3] = 0;
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    tintAttr.needsUpdate = true;
  }

  return { mesh, spawn, update, slots };
}

// createRipples() -> { group, update(time, dt, env), spawnRing(spec), }
// env: { rainK, sunK }
export function createRipples() {
  const group = new THREE.Group();
  group.name = 'fx-ripples';

  const rng = mulberry32(0x71a9);
  const waterY = WATER_SURFACE_Y;
  const surfY = PUDDLE_SURFACE_Y;

  // 100 pooled ring meshes total (62 additive water rings + 38 warm surface rings).
  const waterPool = makeRingPool({ capacity: 62, additive: true, name: 'fx-ripples-water', renderOrder: 4 });
  // surface rings draw after the puddle reflector (renderOrder 5 in water_puddles.js)
  const surfacePool = makeRingPool({ capacity: 38, additive: false, name: 'fx-ripples-surface', renderOrder: 6 });
  group.add(waterPool.mesh, surfacePool.mesh);

  // --- impact flecks (tiny upward splash dots) -----------------------------
  const FLECK_COUNT = 26;
  const flecks = createBillboardPool({
    count: FLECK_COUNT,
    name: 'fx-splash-flecks',
    renderOrder: 7,
    softness: 0.1,
  });
  group.add(flecks.mesh);
  const fSlots = [];
  for (let i = 0; i < FLECK_COUNT; i++) {
    fSlots.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, age: 0, life: 0.3, size: 0.1, peak: 0.8, col: null });
  }
  let fCursor = 0;

  // linear-space colors (THREE.Color converts sRGB hex -> linear working space)
  const cWaterCyan = new THREE.Color(0xdffcf5);
  const cWaterCream = new THREE.Color(0xfff3da);
  const cSurfWarm = new THREE.Color(0xfffbf1);
  const cSurfGold = new THREE.Color(0xffeecb);
  const cFleckWater = new THREE.Color(0xf4fffb);
  const cFleckLand = new THREE.Color(0xfff8ea);

  const tmpPt = { x: 0, z: 0, y: 0 };

  function spawnFleck(x, y, z, strength, color) {
    for (let n = 0; n < FLECK_COUNT; n++) {
      const idx = (fCursor + n) % FLECK_COUNT;
      const f = fSlots[idx];
      if (f.active) continue;
      fCursor = (idx + 1) % FLECK_COUNT;
      f.active = true;
      f.x = x;
      f.y = y;
      f.z = z;
      f.vx = (rng() - 0.5) * 0.55;
      f.vy = (0.52 + rng() * 0.5) * strength;
      f.vz = (rng() - 0.5) * 0.55;
      f.age = 0;
      f.life = 0.22 + rng() * 0.12;
      f.size = (0.07 + rng() * 0.055) * (0.85 + 0.3 * strength);
      f.peak = 0.66 + rng() * 0.26;
      f.col = color;
      return true;
    }
    return false;
  }

  /**
   * Generic ring spawner (also used by drips for landing splashes).
   * spec: { x, y, z, r0?, r1?, life?, peak?, color, additive?, delay?, attack? }
   */
  function spawnRing(spec) {
    const pool = spec.additive ? waterPool : surfacePool;
    return pool.spawn(
      spec.x,
      spec.y,
      spec.z,
      spec.r0 ?? 0.05,
      spec.r1 ?? 0.4,
      spec.life ?? 1.0,
      spec.peak ?? 0.6,
      spec.color || cSurfWarm,
      spec.delay ?? 0,
      spec.attack ?? 0.06
    );
  }

  // --- ambient spawning -----------------------------------------------------
  const RATE = 50; // impacts per second at ATMOS.rain = 1
  let spawnAcc = 0;

  function spawnAmbient() {
    if (rng() < 0.57) {
      // harbour water
      sampleWaterPoint(rng, tmpPt, 0.2);
      const x = tmpPt.x;
      const z = tmpPt.z;
      const r1 = 0.34 + rng() * 0.22;
      const life = 0.8 + rng() * 0.5;
      const peak = 0.46 + rng() * 0.28;
      const warm = rng() < 0.32;
      const col = warm ? cWaterCream : cWaterCyan;
      spawnRing({ additive: true, x, y: waterY, z, r0: 0.05, r1, life, peak, color: col, attack: 0.07 });
      // occasional softer echo ring trailing behind the main one
      if (rng() < 0.3) {
        spawnRing({
          additive: true,
          x,
          y: waterY,
          z,
          r0: 0.04,
          r1: r1 * 0.66,
          life: life * 0.85,
          peak: peak * 0.55,
          color: col,
          attack: 0.08,
          delay: 0.1 + rng() * 0.1,
        });
      }
      if (rng() < 0.3) spawnFleck(x, waterY + 0.03, z, 0.75 + rng() * 0.45, cFleckWater);
    } else {
      // puddles on the quay
      samplePuddlePoint(rng, tmpPt, 0.62);
      const x = tmpPt.x;
      const z = tmpPt.z;
      const pd = tmpPt.pd;
      // keep the expanding ring inside the visible puddle ellipse
      const ellR = Math.hypot(Math.cos(tmpPt.aa) * pd.rx, Math.sin(tmpPt.aa) * pd.rz);
      const maxR = Math.max(0.13, 0.93 * (1 - tmpPt.rr) * ellR);
      const r1 = Math.min(0.24 + rng() * 0.18, maxR);
      const life = 0.65 + rng() * 0.4;
      const peak = 0.4 + rng() * 0.22;
      const col = rng() < 0.5 ? cSurfWarm : cSurfGold;
      spawnRing({ additive: false, x, y: surfY, z, r0: 0.04, r1, life, peak, color: col, attack: 0.055 });
      if (rng() < 0.22) spawnFleck(x, surfY + 0.005, z, 0.45 + rng() * 0.3, cFleckLand);
    }
  }

  function update(time, dt, env) {
    const rainK = clamp(env.rainK ?? 1, 0, 1.25);
    spawnAcc += RATE * rainK * dt;
    // Guard against long hitches (dt is already clamped by the caller)
    let budget = 6;
    while (spawnAcc >= 1 && budget-- > 0) {
      spawnAcc -= 1;
      spawnAmbient();
    }
    if (spawnAcc > 4) spawnAcc = 4;

    waterPool.update(dt);
    surfacePool.update(dt);

    // flecks
    flecks.begin();
    for (let i = 0; i < FLECK_COUNT; i++) {
      const f = fSlots[i];
      if (!f.active) continue;
      f.age += dt;
      const p = f.age / f.life;
      if (p >= 1) {
        f.active = false;
        continue;
      }
      f.vy -= 5.4 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.z += f.vz * dt;
      const att = Math.min(1, f.age / 0.022);
      const alpha = f.peak * att * Math.pow(1 - p, 1.3);
      const size = f.size * (1 - 0.35 * p);
      if (alpha > 0.004) flecks.push(f.x, f.y, f.z, size, f.col, alpha);
    }
    flecks.commit();
  }

  return { group, update, spawnRing };
}
