// 潮見港 · 太阳雨 — Drips from roofs, eaves, lamp shades, umbrella rim and boat cabins.
// 22 staggered anchors. Each cycle: a glassy pale-gold droplet swells/hangs on
// the edge (0.22-0.42 s), releases, accelerates under gravity (-9.8), stretches
// slightly and lands on water/quay -> a small ring splash (via fx_ripples) and,
// for ~1 in 4 drops, an occasional golden star glint mid-fall.

import * as THREE from 'three';
import { BASE, LAMP_POSTS, WAITROOM } from '../core/constants.js';
import { mulberry32, randRange } from '../core/utils.js';
import { createBillboardPool, starTexture, WATER_SURFACE_Y } from './fx_common.js';

const LAND_Y = 0.024;
const DROP_CAP = 24;
const GLINT_CAP = 8;
const GRAVITY = 9.8;

const cSplashWater = new THREE.Color(0xe4fdf7);
const cSplashLand = new THREE.Color(0xfff7e8);
const cGlintGold = new THREE.Color(0xfff0c0);
const cGlintWhite = new THREE.Color(0xfffaf0);

function landInfo(x, z) {
  // raised entrance step / apron in front of the waiting-room glass
  if (
    x > WAITROOM.frontX &&
    x < WAITROOM.frontX + 0.66 &&
    z > WAITROOM.glassZMin - 0.1 &&
    z < WAITROOM.glassZMax + 0.1
  ) {
    return { y: 0.081, water: false };
  }
  if (x <= -1.2) return { y: LAND_Y, water: false };
  if (x <= 5.0 && z <= -5.8) return { y: LAND_Y, water: false };
  return { y: BASE.waterY + 0.02, water: true };
}

function buildAnchors(rng) {
  const anchors = [];
  const add = (x, y, z, opts) => {
    const li = landInfo(x, z);
    anchors.push({
      x,
      y,
      z,
      ty: li.y,
      water: li.water,
      minI: opts.minI,
      maxI: opts.maxI,
      swellMin: opts.swellMin ?? 0.24,
      swellMax: opts.swellMax ?? 0.4,
      size: opts.size ?? 1.0,
      glintChance: opts.glintChance ?? 0.26,
      nextT: randRange(rng, 0.25, 2.2),
    });
  };

  // 1. Umbrella rim — 4 points on the raised, quay-side arc of the tilted vinyl
  //    umbrella (props_umbrella.js: canopy radius 0.57, tilt 0.88 rad, low rim
  //    touches the quay near (-1.55, 0.05, 8.39), high rim near (-1.29, 0.93, 7.66)).
  //    World rim points below are sampled from that transform (with UMBRELLA
  //    x=-1.5, z=8.22, yaw=0.55); all sit on the quay, clear of the steps cut-out.
  {
    const rim = [
      [-1.91, 0.203, 8.096],
      [-1.982, 0.44, 7.868],
      [-1.825, 0.733, 7.663],
      [-1.426, 0.924, 7.623],
    ];
    for (let i = 0; i < rim.length; i++) {
      add(rim[i][0], rim[i][1], rim[i][2], {
        minI: 0.9,
        maxI: 2.3,
        swellMin: 0.22,
        swellMax: 0.38,
        size: 0.9,
        glintChance: 0.32,
      });
    }
  }

  // 2. Lamp ring shades — under the rim, offset toward the camera (+X/+Z).
  LAMP_POSTS.forEach((lp, i) => {
    const a = 0.6 + ((i * 1.7) % 0.9) + 0.25 * i;
    const off = 0.36;
    let x = lp.x + Math.cos(a) * off;
    let z = lp.z + Math.sin(a) * off;
    // stay on the back quay for the breakwater-root lamp
    if (lp.x > 4.0) {
      x = Math.min(x, 4.86);
      z = Math.min(z, -6.08);
    }
    add(x, lp.h - 0.15, z, { minI: 1.5, maxI: 3.4, swellMin: 0.26, swellMax: 0.42, size: 0.95 });
  });

  // 3. Boat cabin roof eaves — 2 corners per boat, slightly inside the roof
  //    slab, on the camera-facing side. World points are derived from the real
  //    wheelhouses in boats.js (LAYOUTS.cabin + HULL_SPECS via deckYAtZ):
  //      roofY = deckYAtZ(zc) - 0.012 + cabin.H + 0.038;  y = BASE.waterY + roofY - 0.05
  //      roofW = cabin.W + 0.17, roofL = (zFront - zBack) + 0.2, corner inset ~0.05
  //    (shio world roof ≈ 0.48, sakae ≈ 0.39, umikaze ≈ 0.50, minato ≈ 0.31).
  {
    const eaves = [
      // 第七 潮風丸 (yaw PI) — +X roof eave
      [1.32, 0.48, 1.29],
      [1.33, 0.48, -0.09],
      // 栄丸 (yaw 0) — +X roof eave
      [1.23, 0.39, 5.64],
      [1.23, 0.39, 6.8],
      // UMIKAZE (yaw -PI/2) — +Z roof eave (two corners)
      [2.54, 0.5, -3.5],
      [0.84, 0.5, -3.5],
      // 港丸 (yaw PI/2) — +Z roof eave
      [6.84, 0.31, -3.49],
      [7.8, 0.31, -3.49],
    ];
    for (let i = 0; i < eaves.length; i++) {
      add(eaves[i][0], eaves[i][1], eaves[i][2], {
        minI: 1.5,
        maxI: 3.4,
        swellMin: 0.26,
        swellMax: 0.44,
        size: 1.0,
        glintChance: 0.24,
      });
    }
  }

  // 4. Warehouse front (+X) eave: hangs just under the front gutter
  //    (buildings_warehouse.js gutter at x=-6.52, y=3.0, along z -7.07..-0.23).
  add(-6.52, 2.925, -5.65, { minI: 1.4, maxI: 3.2, swellMin: 0.28, swellMax: 0.45, size: 1.04 });
  add(-6.52, 2.925, -2.65, { minI: 1.4, maxI: 3.2, swellMin: 0.28, swellMax: 0.45, size: 1.04 });

  // 5. Waiting-room front (+X) gutter (x=-8.355, y=2.39); drips land on the
  //    concrete entrance step (handled by landInfo) between gutter brackets.
  add(-8.355, 2.325, 4.8, { minI: 1.2, maxI: 2.8, swellMin: 0.24, swellMax: 0.4, size: 0.98 });
  add(-8.355, 2.325, 6.5, { minI: 1.2, maxI: 2.8, swellMin: 0.24, swellMax: 0.4, size: 0.98 });

  // 6. Vending machine canopy edge.
  add(-10.02, 2.06, 8.98, { minI: 1.0, maxI: 2.4, swellMin: 0.22, swellMax: 0.36, size: 0.9, glintChance: 0.3 });

  return anchors;
}

// createDrips({ spawnRing }) -> { group, update(time, dt, env) }
export function createDrips(env = {}) {
  const group = new THREE.Group();
  group.name = 'fx-drips';

  const rng = mulberry32(0x0d819);
  const anchors = buildAnchors(rng);

  // --- droplets (instanced glossy ellipsoids) ------------------------------
  const dropGeo = new THREE.SphereGeometry(1, 10, 8);
  const dropMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffd183,
    emissiveIntensity: 0.52,
    roughness: 0.12,
    metalness: 0.0,
  });
  const drops = new THREE.InstancedMesh(dropGeo, dropMat, DROP_CAP);
  drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  drops.count = DROP_CAP;
  drops.frustumCulled = false;
  drops.castShadow = false;
  drops.receiveShadow = false;
  drops.raycast = () => {};
  drops.name = 'fx-droplets';
  drops.renderOrder = 6;
  const dropArr = drops.instanceMatrix.array;
  dropArr.fill(0);
  const white = new THREE.Color(1, 1, 1);
  for (let i = 0; i < DROP_CAP; i++) drops.setColorAt(i, white);
  drops.instanceColor.setUsage(THREE.DynamicDrawUsage);
  const dropColArr = drops.instanceColor.array;
  const tmpCol = new THREE.Color();
  group.add(drops);

  const dSlots = [];
  for (let i = 0; i < DROP_CAP; i++) {
    dSlots.push({
      active: false,
      a: null,
      state: 0,
      t: 0,
      swellDur: 0.3,
      x: 0,
      y: 0,
      z: 0,
      vy: 0,
      size: 1,
      grow: 1,
      stretch: 1,
      glint: false,
      glintAt: 0.4,
      glinted: false,
      ty: 0,
      water: false,
      tint: 0,
    });
  }
  let dCursor = 0;

  // --- golden glint stars ----------------------------------------------------
  const glints = createBillboardPool({
    count: GLINT_CAP,
    map: starTexture(),
    name: 'fx-drip-glints',
    renderOrder: 8,
    blending: THREE.AdditiveBlending,
  });
  group.add(glints.mesh);
  const gSlots = [];
  for (let i = 0; i < GLINT_CAP; i++) {
    gSlots.push({ active: false, x: 0, y: 0, z: 0, age: 0, life: 0.36, size: 0.4, col: cGlintGold });
  }
  let gCursor = 0;

  function spawnGlint(x, y, z) {
    for (let n = 0; n < GLINT_CAP; n++) {
      const idx = (gCursor + n) % GLINT_CAP;
      const g = gSlots[idx];
      if (g.active) continue;
      gCursor = (idx + 1) % GLINT_CAP;
      g.active = true;
      g.x = x;
      g.y = y;
      g.z = z;
      g.age = 0;
      g.life = 0.3 + rng() * 0.16;
      g.size = 0.32 + rng() * 0.22;
      g.col = rng() < 0.6 ? cGlintGold : cGlintWhite;
      return true;
    }
    return false;
  }

  function spawnDrop(a) {
    for (let n = 0; n < DROP_CAP; n++) {
      const idx = (dCursor + n) % DROP_CAP;
      const d = dSlots[idx];
      if (d.active) continue;
      dCursor = (idx + 1) % DROP_CAP;
      d.active = true;
      d.a = a;
      d.state = 0;
      d.t = 0;
      d.swellDur = randRange(rng, a.swellMin, a.swellMax);
      d.x = a.x;
      d.y = a.y;
      d.z = a.z;
      d.vy = 0;
      d.size = a.size * (0.9 + rng() * 0.22);
      d.grow = 0.32;
      d.stretch = 1.12;
      d.glint = rng() < a.glintChance;
      d.glintAt = 0.28 + rng() * 0.4;
      d.glinted = false;
      d.ty = a.ty;
      d.water = a.water;
      d.tint = rng();
      return true;
    }
    return false;
  }

  function update(time, dt, env2) {
    const spawnRing = env2.spawnRing || env.spawnRing;

    // 1. schedule new hang-and-release cycles
    for (let i = 0; i < anchors.length; i++) {
      const a = anchors[i];
      a.nextT -= dt;
      if (a.nextT <= 0) {
        a.nextT = randRange(rng, a.minI, a.maxI);
        spawnDrop(a);
      }
    }

    // 2. simulate + write packed instance matrices (inactive -> zero matrix)
    let used = 0;
    for (let i = 0; i < DROP_CAP; i++) {
      const d = dSlots[i];
      if (!d.active) continue;
      d.t += dt;
      if (d.state === 0) {
        // hanging: swell and sag slightly on the edge
        const s = Math.min(1, d.t / d.swellDur);
        d.y = d.a.y - 0.035 * s * s;
        d.grow = 0.32 + 0.68 * s;
        d.stretch = 1.12 + 0.22 * s;
        if (d.t >= d.swellDur) {
          d.state = 1;
          d.t = 0;
          d.vy = -0.05;
        }
      } else {
        // free fall under gravity, stretching with speed
        d.vy -= GRAVITY * dt;
        d.y += d.vy * dt;
        d.grow = 1;
        d.stretch = 1 + Math.min(1, -d.vy / 7) * 0.85;
        if (d.glint && !d.glinted) {
          const total = Math.max(0.05, d.a.y - d.ty);
          if ((d.a.y - d.y) / total >= d.glintAt) {
            d.glinted = true;
            spawnGlint(d.x, d.y, d.z);
          }
        }
        if (d.y <= d.ty) {
          // landing splash ring
          if (spawnRing) {
            if (d.water) {
              spawnRing({
                additive: true,
                x: d.x,
                y: WATER_SURFACE_Y + 0.006,
                z: d.z,
                r0: 0.035,
                r1: 0.2 + rng() * 0.1,
                life: 0.72 + rng() * 0.22,
                peak: 0.62,
                color: cSplashWater,
                attack: 0.04,
              });
            } else {
              spawnRing({
                additive: false,
                x: d.x,
                y: d.ty + 0.007,
                z: d.z,
                r0: 0.03,
                r1: 0.12 + rng() * 0.07,
                life: 0.45 + rng() * 0.2,
                peak: 0.5,
                color: cSplashLand,
                attack: 0.035,
              });
            }
          }
          d.active = false;
          continue;
        }
      }
      if (used >= DROP_CAP) continue;
      const o = used * 16;
      const rx = 0.034 * d.size * d.grow;
      const ry = rx * 2.0 * d.stretch;
      dropArr[o] = rx;
      dropArr[o + 1] = 0;
      dropArr[o + 2] = 0;
      dropArr[o + 3] = 0;
      dropArr[o + 4] = 0;
      dropArr[o + 5] = ry;
      dropArr[o + 6] = 0;
      dropArr[o + 7] = 0;
      dropArr[o + 8] = 0;
      dropArr[o + 9] = 0;
      dropArr[o + 10] = rx;
      dropArr[o + 11] = 0;
      dropArr[o + 12] = d.x;
      dropArr[o + 13] = d.y;
      dropArr[o + 14] = d.z;
      dropArr[o + 15] = 1;
      // pale gold glassy body, slightly brighter near the end of a fall
      const glow = d.state === 0 ? 0.55 : 0.62 + 0.3 * d.tint * Math.min(1, -d.vy / 5);
      tmpCol.setRGB(1.0, 0.88 + 0.07 * d.tint, 0.62 + 0.2 * d.tint + 0.1 * glow);
      drops.setColorAt(used, tmpCol);
      used++;
    }
    drops.count = used;
    drops.instanceMatrix.needsUpdate = true;
    drops.instanceColor.needsUpdate = true;

    // 3. glint stars
    glints.begin();
    for (let i = 0; i < GLINT_CAP; i++) {
      const g = gSlots[i];
      if (!g.active) continue;
      g.age += dt;
      const p = g.age / g.life;
      if (p >= 1) {
        g.active = false;
        continue;
      }
      const s = Math.sin(p * Math.PI);
      const size = g.size * (0.55 + 0.55 * s);
      const alpha = 0.9 * Math.pow(s, 1.4) * (0.82 + 0.18 * Math.sin(g.age * 48));
      if (alpha > 0.005) glints.push(g.x, g.y, g.z, size, g.col, alpha);
    }
    glints.commit();
  }

  return { group, update, anchors };
}
