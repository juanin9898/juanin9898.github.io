// 潮見港 · 太阳雨 — Water module (orchestrator).
//
//   export function createWater() -> THREE.Group  (not auto-added to the scene)
//
// Contents:
//   • Harbour top surface: Reflector (1024² RT) with a custom posterizing
//     shader that turns the true planar reflection into crisp cut-paper colour
//     bands (teal / deep blue / cyan / cream-white) that deform with slow waves.
//   • Quay rain puddles: second Reflector (512² RT), one merged transparent mesh.
//   • Translucent sea-glass cutaway faces at x = 12.01 and z = 12.01.
//   • Foam crest rings around tetrapod clusters, numbered mooring buoys,
//     meniscus strips, drifting mist sprites.
//   • Underwater seabed / tires / anchor chain / kelp / fish / bubbles
//     (water_under.js + water_life.js), seen through the glass and cutaway.

import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  BASE, BOATS, TETRA_CLUSTERS, WATER_POLY, ATMOS,
} from '../core/constants.js';
import {
  onUpdate, shapeFromXZ, canvasTexture, toon, mulberry32, TAU, FONT_LATIN, clamp, torus, cyl,
} from '../core/utils.js';
import {
  HARBOR_SHADER, CUTAWAY_VERT, CUTAWAY_FRAG, FOAM_RING_VERT, FOAM_RING_FRAG,
} from './water_glsl.js';
import { createPuddles } from './water_puddles.js';
import { createUnderwaterStatic } from './water_under.js';
import { createUnderwaterLife } from './water_life.js';

const C = (hex) => new THREE.Color(hex);
const WATER_Y = BASE.waterY; // -1.15
const BOT_Y = BASE.bottomY; // -5.25

// Floating numbered mooring buoys (kept clear of the corner tetrapod cluster
// at (10.45, 10.35) and of all boat berths).
export const BUOY_DEFS = [
  {
    x: 10.3, z: 5.7, number: '17', phase: 0.4, yaw: 0.06, seed: 0x17,
    opt: {
      body: '#ff7b4d', cap: '#f6efdc', band: '#f6efdc', accent: '#21495a',
      numFill: '#fff8e8', numStroke: '#21495a', capHex: 0xf6efdc, bandHex: 0xf6efdc,
    },
  },
  {
    x: 6.55, z: 10.45, number: '08', phase: 2.1, yaw: 0.2, seed: 0x08,
    opt: {
      body: '#f4efdf', cap: '#3aa7a2', band: '#3aa7a2', accent: '#2f8f8a',
      numFill: '#1f5370', numStroke: '#fffaf0', capHex: 0x3aa7a2, bandHex: 0x3aa7a2,
    },
  },
];

// ---------------------------------------------------------------------------
// 1. Harbour top surface (Reflector #1)
// ---------------------------------------------------------------------------
function buildHarborSurface() {
  const geo = new THREE.ShapeGeometry(shapeFromXZ(WATER_POLY));
  // NOTE: geometry stays in shape XY (normal +Z); the mesh is rotated flat so
  // Reflector's local +Z mirror normal maps to world +Y.
  const reflector = new Reflector(geo, {
    clipBias: 0.003,
    textureWidth: 1024,
    textureHeight: 1024,
    color: 0xffffff,
    shader: HARBOR_SHADER,
    multisample: 4,
  });
  reflector.name = 'harbor-water';
  reflector.rotation.x = -Math.PI / 2;
  reflector.position.y = WATER_Y;
  reflector.castShadow = false;
  reflector.receiveShadow = false;

  const mat = reflector.material;
  mat.toneMapped = false;
  mat.side = THREE.FrontSide;
  mat.depthWrite = true;
  mat.depthTest = true;

  const u = mat.uniforms;

  // boat berth data -> berth shadows, hull halos, waterline foam
  for (let i = 0; i < 4; i++) {
    const b = BOATS[i];
    if (b) {
      u.uBoats.value[i].set(b.x, b.z, b.beam * 0.5 * 0.94, b.length * 0.5 * 0.90);
      u.uBoatRot.value[i].set(Math.sin(b.yaw), Math.cos(b.yaw), 0, 0.7 + i * 1.9);
    } else {
      u.uBoats.value[i].set(900, 900, 0.5, 0.5);
      u.uBoatRot.value[i].set(0, 1, 0, i);
    }
  }

  // tetrapod footprints + foam rings
  for (let i = 0; i < 4; i++) {
    const tc = TETRA_CLUSTERS[i];
    if (tc) u.uTetras.value[i].set(tc.x, tc.z, tc.spread + tc.size * 0.34, 0.6 + i * 1.73);
    else u.uTetras.value[i].set(900 + i * 50, 900, 0.5, i);
  }

  // buoy collar foam
  for (let i = 0; i < 3; i++) {
    const b = BUOY_DEFS[i];
    if (b) u.uBuoys.value[i].set(b.x, b.z, 0.295, b.phase + i * 0.7);
    else u.uBuoys.value[i].set(900 + i * 50, 900, 0, 0);
  }

  return { reflector, uniforms: u };
}

// ---------------------------------------------------------------------------
// Guards so the two Reflectors never render each other's pass recursively.
// While reflector A renders its mirror RT, reflector B is hidden (and vice
// versa) — guarantees exactly two extra scene passes per frame.
// ---------------------------------------------------------------------------
function installReflectorGuards(a, b, state) {
  const wrap = (self, other) => {
    const orig = self.onBeforeRender;
    self.onBeforeRender = function (renderer, scene, camera) {
      if (state.depth > 0) return;
      state.depth++;
      const otherWasVisible = other.visible;
      other.visible = false;
      try {
        orig.call(this, renderer, scene, camera);
      } finally {
        other.visible = otherWasVisible;
        state.depth--;
      }
    };
  };
  wrap(a, b);
  wrap(b, a);
}

// ---------------------------------------------------------------------------
// 2. Translucent cutaway glass faces
// ---------------------------------------------------------------------------
function buildCutawayWalls() {
  const grp = new THREE.Group();
  grp.name = 'cutaway-glasses';
  const H = WATER_Y - BOT_Y; // 4.1
  const yMid = (WATER_Y + BOT_Y) / 2;
  const list = [];

  const makeMat = (axis, range, seed) => new THREE.ShaderMaterial({
    name: 'CutawayGlass',
    uniforms: {
      uTime: { value: 0 },
      uRain: { value: 1 },
      uAxis: { value: axis },
      uSeed: { value: seed },
      uAlphaScale: { value: 1.0 },
      uRange: { value: new THREE.Vector2(range[0], range[1]) },
      uTopY: { value: WATER_Y },
      uBotY: { value: BOT_Y },
      uColTop: { value: C(0x82e2d6) },
      uColMid: { value: C(0x38bbb9) },
      uColDeep: { value: C(0x15788f) },
      uColRim: { value: C(0xcdf8ef) },
      uColSun: { value: C(0xf6fff0) },
      uColCaustic: { value: C(0xcaf7ea) },
      uColBubble: { value: C(0xecfffb) },
      uColMeniscus: { value: C(0xf8fffc) },
    },
    vertexShader: CUTAWAY_VERT,
    fragmentShader: CUTAWAY_FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    side: THREE.FrontSide,
    toneMapped: false,
    blending: THREE.NormalBlending,
  });

  // +X face: plane at x = 12.01, spanning z in [-12, 12.01], facing +X
  const zMin = -12.0, zMax = 12.01;
  const matX = makeMat(1.0, [zMin, zMax], 0.37);
  const mX = new THREE.Mesh(new THREE.PlaneGeometry(zMax - zMin, H), matX);
  mX.rotation.y = Math.PI / 2;
  mX.position.set(12.01, yMid, (zMin + zMax) / 2);
  mX.renderOrder = 6;
  mX.name = 'cutaway-glass-x';
  mX.castShadow = false;
  mX.receiveShadow = false;
  grp.add(mX);
  list.push({ mesh: mX, mat: matX });

  // +Z face: plane at z = 12.01, spanning x in [-1.2, 12.01], facing +Z
  const xMin = -1.2, xMax = 12.01;
  const matZ = makeMat(0.0, [xMin, xMax], 0.71);
  const mZ = new THREE.Mesh(new THREE.PlaneGeometry(xMax - xMin, H), matZ);
  mZ.position.set((xMin + xMax) / 2, yMid, 12.01);
  mZ.renderOrder = 6;
  mZ.name = 'cutaway-glass-z';
  mZ.castShadow = false;
  mZ.receiveShadow = false;
  grp.add(mZ);
  list.push({ mesh: mZ, mat: matZ });

  // Back closure for the back-right harbour notch (x 5..12.01 at z = -12):
  // foundation's outer -Z face stops at x = 5, so this deeper-teal glass panel
  // finishes the tank for orbit views from behind. It faces -Z (culled from
  // the default front view).
  const matBack = makeMat(0.0, [5.0, 12.01], 0.93);
  matBack.uniforms.uAlphaScale.value = 1.55;
  const mBack = new THREE.Mesh(new THREE.PlaneGeometry(12.01 - 5.0, H), matBack);
  mBack.rotation.y = Math.PI;
  mBack.position.set((5.0 + 12.01) / 2, yMid, -12.004);
  mBack.renderOrder = 6;
  mBack.name = 'cutaway-glass-back';
  mBack.castShadow = false;
  mBack.receiveShadow = false;
  grp.add(mBack);
  list.push({ mesh: mBack, mat: matBack });

  // thin bright meniscus strips along the top edges (meet cleanly at the corner)
  const stripMat = new THREE.MeshBasicMaterial({ color: 0xdcfcf4, toneMapped: false });
  const sB = new THREE.Mesh(new THREE.BoxGeometry(7.05, 0.034, 0.034), stripMat);
  sB.position.set(8.505, WATER_Y - 0.011, -12.006);
  sB.name = 'meniscus-back';
  grp.add(sB);
  const sX = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.034, 24.03), stripMat);
  sX.position.set(12.012, WATER_Y - 0.011, 0.0);
  sX.name = 'meniscus-x';
  grp.add(sX);
  const sZ = new THREE.Mesh(new THREE.BoxGeometry(13.25, 0.034, 0.034), stripMat);
  sZ.position.set(5.405, WATER_Y - 0.011, 12.012);
  sZ.name = 'meniscus-z';
  grp.add(sZ);

  return { group: grp, list };
}

// ---------------------------------------------------------------------------
// 3. Foam crest rings around tetrapod clusters
// ---------------------------------------------------------------------------
function makeFoamRingGeometry(R) {
  const N = 96;
  const inner = R - 0.50;
  const outer = R + 0.64;
  const pos = [];
  const idx = [];
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * TAU;
    const c = Math.cos(a), s = Math.sin(a);
    pos.push(c * inner, 0, s * inner, c * outer, 0, s * outer);
  }
  for (let i = 0; i < N; i++) {
    const a = i * 2;
    // CCW seen from above -> +Y normal (FrontSide: culled from the mirror camera below)
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function buildFoamRings() {
  const grp = new THREE.Group();
  grp.name = 'tetra-foam-rings';
  const rings = [];
  TETRA_CLUSTERS.forEach((tc, i) => {
    const baseR = tc.spread + tc.size * 0.34;
    const R = baseR + 0.38;
    const mat = new THREE.ShaderMaterial({
      name: 'FoamRingShader',
      uniforms: {
        uTime: { value: 0 },
        uSeed: { value: 0.6 + i * 1.7 },
        uR: { value: R },
        uHeight: { value: WATER_Y },
        uPulse: { value: 1 },
        uColFoam: { value: C(0xf5fffb) },
        uColShade: { value: C(0xa8ece2) },
      },
      vertexShader: FOAM_RING_VERT,
      fragmentShader: FOAM_RING_FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.FrontSide,
      toneMapped: false,
      blending: THREE.NormalBlending,
    });
    const m = new THREE.Mesh(makeFoamRingGeometry(R), mat);
    m.position.set(tc.x, WATER_Y + 0.014, tc.z);
    m.renderOrder = 3;
    m.name = `foam-ring-${tc.name}`;
    m.castShadow = false;
    m.receiveShadow = false;
    grp.add(m);
    rings.push({ mesh: m, mat, phase: i * 1.9 + 0.4, dir: i % 2 === 0 ? 1 : -1 });
  });
  return { group: grp, rings };
}

// ---------------------------------------------------------------------------
// 4. Numbered mooring buoys
// ---------------------------------------------------------------------------
function makeBuoyTexture(number, opt, seed) {
  const rng = mulberry32(seed * 7919 + 3);
  return canvasTexture(768, 384, (ctx, W, H) => {
    ctx.fillStyle = opt.body;
    ctx.fillRect(0, 0, W, H);

    // gentle vertical volume shading (top lit, faint algae-dark waterline)
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(255,255,255,0.30)');
    g.addColorStop(0.22, 'rgba(255,255,255,0.06)');
    g.addColorStop(0.5, 'rgba(0,0,0,0)');
    g.addColorStop(0.80, 'rgba(10,60,80,0.07)');
    g.addColorStop(1, 'rgba(18,74,92,0.45)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // polar cap band (canvas top = sphere top)
    ctx.fillStyle = opt.cap;
    ctx.fillRect(0, 0, W, H * 0.17);
    ctx.fillStyle = opt.accent;
    ctx.globalAlpha = 0.85;
    ctx.fillRect(0, H * 0.17, W, H * 0.016);
    ctx.globalAlpha = 1;

    // marine band just below the equator
    ctx.fillStyle = opt.band;
    ctx.fillRect(0, H * 0.60, W, H * 0.145);
    ctx.fillStyle = opt.accent;
    ctx.globalAlpha = 0.9;
    ctx.fillRect(0, H * 0.585, W, H * 0.014);
    ctx.fillRect(0, H * 0.745, W, H * 0.014);
    ctx.globalAlpha = 1;

    // painted numbers on front (u = 0.375) and back (u = 0.875)
    for (const u of [0.375, 0.875]) {
      ctx.save();
      ctx.translate(W * u, H * 0.395);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `900 ${Math.floor(H * 0.30)}px ${FONT_LATIN}`;
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.floor(H * 0.05);
      ctx.strokeStyle = opt.numStroke;
      ctx.strokeText(number, 0, 0);
      ctx.fillStyle = opt.numFill;
      ctx.fillText(number, 0, 0);
      ctx.restore();
    }

    // weathering: scratches, scuffs, faded patches
    for (let i = 0; i < 150; i++) {
      const x = rng() * W, y = rng() * H;
      ctx.globalAlpha = 0.05 + rng() * 0.1;
      ctx.fillStyle = rng() < 0.5 ? '#ffffff' : '#21495a';
      ctx.beginPath();
      ctx.ellipse(x, y, 1 + rng() * 5, 1 + rng() * 3, rng() * 3, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 0.16;
    ctx.strokeStyle = '#fff8e8';
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const x = rng() * W, y = H * (0.2 + rng() * 0.5);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rng() - 0.5) * 40, y + (rng() - 0.5) * 10);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // waterline stain
    ctx.fillStyle = 'rgba(26,86,96,0.30)';
    ctx.fillRect(0, H * 0.9, W, H * 0.1);
  }, { anisotropy: 8 });
}

function makeBuoy(def) {
  const g = new THREE.Group();
  g.name = `buoy-${def.number}`;

  const bodyMat = toon(0xffffff, { map: makeBuoyTexture(def.number, def.opt, def.seed) });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.27, 28, 20), bodyMat);
  body.scale.set(1, 0.93, 1);
  body.castShadow = true;
  body.receiveShadow = false;
  body.name = 'buoy-body';
  g.add(body);

  const bandMat = toon(def.opt.bandHex);
  // raised equator bumper ring
  g.add(torus(0.266, 0.022, bandMat, {
    rs: 8, ts: 30, rot: [Math.PI / 2, 0, 0], pos: [0, -0.035, 0], cast: false, receive: false,
  }));
  // top collar
  const collarMat = toon(def.opt.capHex);
  g.add(torus(0.135, 0.034, collarMat, {
    rs: 8, ts: 24, rot: [Math.PI / 2, 0, 0], pos: [0, 0.232, 0], cast: false, receive: false,
  }));
  // little cap dome
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.128, 14, 8, 0, TAU, 0, Math.PI / 2), collarMat);
  cap.scale.set(1, 0.42, 1);
  cap.position.y = 0.242;
  cap.castShadow = false;
  cap.receiveShadow = false;
  g.add(cap);

  // stem + eye bolt
  const ironMat = toon(0x3d565e);
  g.add(cyl(0.03, 0.042, 0.085, ironMat, { pos: [0, 0.292, 0], segments: 10, cast: false, receive: false }));
  const eye = torus(0.062, 0.023, ironMat, { rs: 7, ts: 18, pos: [0, 0.39, 0], cast: false, receive: false });
  eye.rotation.y = 0.75;
  g.add(eye);

  // short chain descending into the water
  const linkBase = new THREE.TorusGeometry(0.046, 0.017, 6, 12);
  const start = new THREE.Vector3(0, 0.375, 0);
  const dir = new THREE.Vector3(0.26, -1.0, 0.08).normalize();
  const parts = [];
  for (let i = 0; i < 9; i++) {
    const p = start.clone().addScaledVector(dir, 0.068 * (i + 0.85));
    p.x += 0.022 * Math.sin(i * 0.85 + 0.6);
    const geo = linkBase.clone();
    if (i % 2 === 1) geo.rotateY(Math.PI / 2);
    geo.rotateZ((i % 2 === 0 ? 1 : -1) * 0.16);
    geo.translate(p.x, p.y, p.z);
    parts.push(geo);
  }
  const chainGeo = mergeGeometries(parts, false);
  const chain = new THREE.Mesh(chainGeo, toon(0x41575d));
  chain.name = 'buoy-chain';
  chain.castShadow = false;
  chain.receiveShadow = false;
  g.add(chain);

  g.position.set(def.x, WATER_Y + 0.05, def.z);
  g.rotation.y = def.yaw;
  return g;
}

function buildBuoys() {
  const grp = new THREE.Group();
  grp.name = 'mooring-buoys';
  const items = BUOY_DEFS.map((def) => {
    const mesh = makeBuoy(def);
    grp.add(mesh);
    return { mesh, def };
  });
  return { group: grp, items };
}

// ---------------------------------------------------------------------------
// 5. Drifting mist over the back bay / far water
// ---------------------------------------------------------------------------
function makeMistTexture() {
  return canvasTexture(256, 128, (ctx, W, H) => {
    ctx.clearRect(0, 0, W, H);
    const blob = (cx, cy, rx, ry, a) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(rx, ry);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, `rgba(255,255,255,${a})`);
      g.addColorStop(0.5, `rgba(255,255,255,${a * 0.55})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, TAU);
      ctx.fill();
      ctx.restore();
    };
    blob(128, 70, 122, 46, 0.82);
    blob(84, 58, 70, 30, 0.5);
    blob(176, 78, 76, 32, 0.5);
    blob(120, 58, 46, 20, 0.4);
  });
}

function buildMist() {
  const grp = new THREE.Group();
  grp.name = 'water-mist';
  const tex = makeMistTexture();
  // [x, y, z, width, height, opacity, driftAmp, speed, phase]
  const DEFS = [
    [4.4, -0.55, -7.3, 5.4, 1.45, 0.12, 0.55, 0.11, 0.3],
    [6.6, -0.6, -7.9, 6.2, 1.55, 0.11, 0.65, 0.09, 1.7],
    [8.9, -0.52, -7.2, 4.8, 1.35, 0.11, 0.5, 0.12, 2.6],
    [10.75, -0.62, -5.85, 3.8, 1.25, 0.09, 0.4, 0.1, 4.1],
    [7.4, -0.45, -11.1, 5.6, 1.65, 0.13, 0.6, 0.08, 5.2],
    [11.1, -0.58, 0.3, 2.8, 0.9, 0.065, 0.35, 0.13, 0.9],
  ];
  const sprites = DEFS.map(([x, y, z, w, h, op, drift, speed, phase], i) => {
    const mat = new THREE.SpriteMaterial({
      map: tex,
      color: 0xf0fbfa,
      transparent: true,
      opacity: op,
      depthWrite: false,
      depthTest: true,
      toneMapped: false,
      fog: false,
      rotation: (i % 2 === 0 ? 1 : -1) * 0.05,
    });
    const s = new THREE.Sprite(mat);
    s.position.set(x, y, z);
    s.scale.set(w, h, 1);
    s.renderOrder = 8;
    s.name = `mist-${i}`;
    grp.add(s);
    return { sprite: s, mat, x, y, z, op, drift, speed, phase };
  });
  return { group: grp, sprites };
}

// ---------------------------------------------------------------------------
// 6. Public factory
// ---------------------------------------------------------------------------
export function createWater() {
  const group = new THREE.Group();
  group.name = 'water';

  const passState = { depth: 0 };

  // --- harbour surface (Reflector #1) ---
  const harbor = buildHarborSurface();
  group.add(harbor.reflector);

  // --- quay puddles (Reflector #2) ---
  const puddles = createPuddles();
  group.add(puddles.reflector);

  // keep the two mirror passes from nesting
  installReflectorGuards(harbor.reflector, puddles.reflector, passState);

  // --- cutaway glass faces + meniscus ---
  const walls = buildCutawayWalls();
  group.add(walls.group);

  // --- tetrapod foam crest rings ---
  const foamRings = buildFoamRings();
  group.add(foamRings.group);

  // --- mooring buoys ---
  const buoys = buildBuoys();
  group.add(buoys.group);

  // --- mist ---
  const mist = buildMist();
  group.add(mist.group);

  // --- underwater world (static + animated life) ---
  const underStatic = createUnderwaterStatic();
  group.add(underStatic.group);
  const underLife = createUnderwaterLife();
  group.add(underLife.group);

  // --- per-frame update ---
  onUpdate((t, dt) => {
    const time = ATMOS.time > 0 ? ATMOS.time : (t || 0);
    const rain = clamp(ATMOS.rain ?? 1, 0.25, 1.35);
    const sunGain = clamp(ATMOS.sun ?? 1, 0.7, 1.15);
    const wind = clamp(ATMOS.wind ?? 1, 0.75, 1.3);

    // water surface
    harbor.uniforms.uTime.value = time;
    harbor.uniforms.uRain.value = rain;
    harbor.uniforms.uSunGain.value = sunGain;

    // puddles
    puddles.uniforms.uTime.value = time;
    puddles.uniforms.uRain.value = rain;

    // cutaway glass
    for (const w of walls.list) {
      w.mat.uniforms.uTime.value = time;
      w.mat.uniforms.uRain.value = rain;
    }

    // foam crest rings: gentle churn (pulse/scale/spin)
    for (const r of foamRings.rings) {
      r.mat.uniforms.uTime.value = time;
      r.mat.uniforms.uPulse.value = 0.88 + 0.12 * Math.sin(time * 0.95 + r.phase);
      r.mesh.rotation.y = time * 0.07 * r.dir + r.phase;
      r.mesh.scale.setScalar(1.0 + 0.028 * Math.sin(time * 0.72 + r.phase * 1.3));
    }

    // buoys: bob + roll + slow yaw wander
    for (const { mesh, def } of buoys.items) {
      const ph = def.phase;
      const bob = 0.032 * Math.sin(time * 0.95 + ph) + 0.011 * Math.sin(time * 1.7 + ph * 2.0);
      mesh.position.y = WATER_Y + 0.05 + bob;
      mesh.rotation.y = def.yaw + 0.22 * Math.sin(time * 0.42 + ph);
      mesh.rotation.x = 0.07 * Math.sin(time * 1.05 + ph + 0.7);
      mesh.rotation.z = 0.06 * Math.sin(time * 0.85 + ph * 1.6);
    }

    // drifting mist
    for (const s of mist.sprites) {
      s.sprite.position.x = s.x + Math.sin(time * s.speed + s.phase) * s.drift;
      s.sprite.position.z = s.z + Math.cos(time * s.speed * 0.6 + s.phase) * s.drift * 0.25;
      s.mat.opacity = s.op * (0.84 + 0.16 * Math.sin(time * 0.27 + s.phase * 1.3));
    }

    // underwater
    underStatic.seabedMat.uniforms.uTime.value = time;
    underLife.update(time, wind);
  });

  return group;
}
