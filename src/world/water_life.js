// 潮見港 · 太阳雨 — Animated underwater life: swaying ribbon seaweed / kelp
// clumps (GPU vertex sway), small cel-shaded fish schools on closed loops and
// rising bubbles drifting from seabed vents.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BASE } from '../core/constants.js';
import { toonRamp, mulberry32, randRange, TAU, smoothstep, clamp } from '../core/utils.js';

const SY = BASE.seabedY; // -5.02
const WY = BASE.waterY; // -1.15
const C = (hex) => new THREE.Color(hex);

// ---------------------------------------------------------------------------
// 1. Seaweed / kelp
// ---------------------------------------------------------------------------
const KELP_VERT = /* glsl */ `
  uniform float uTime;
  uniform float uCurrent;
  attribute float aParam;
  attribute float aPhase;
  attribute float aSide;
  attribute float aTone;
  varying float vParam;
  varying float vSide;
  varying float vTone;
  varying vec3 vWorld;

  void main() {
    vec3 pos = position;
    float s = aParam;
    float bend = s * s;
    float w1 = sin(uTime * 0.85 + aPhase + s * 2.2);
    float w2 = sin(uTime * 0.52 + aPhase * 1.6 + s * 1.4 + 1.0);
    float w3 = sin(uTime * 1.45 + aPhase * 2.1 + s * 4.2 + 0.4);

    vec2 amp = vec2(0.20, 0.16) * bend * uCurrent;
    pos.x += amp.x * (w1 + 0.18 * w2 * sin(aPhase * 3.0 + s * 3.0));
    pos.z += amp.y * (w2 + 0.27 * w1);
    pos.y -= bend * (0.045 * abs(w1) + 0.02 * w3 * w3);

    // ribbon flutter across the blade width
    pos.x += aSide * 0.028 * s * w3;
    pos.z += aSide * 0.020 * s * w1;

    // keep every blade inside the water volume
    pos.x = clamp(pos.x, -0.92, 11.74);
    pos.z = clamp(pos.z, -11.74, 11.74);
    pos.y = min(pos.y, -1.45);

    vParam = s;
    vSide = aSide;
    vTone = aTone;
    vWorld = pos;
    gl_Position = projectionMatrix * viewMatrix * vec4(pos, 1.0);
  }
`;

const KELP_FRAG = /* glsl */ `
  uniform vec3 uColDark;
  uniform vec3 uColMid;
  uniform vec3 uColLight;
  uniform vec3 uColOlive;
  uniform vec3 uColRib;
  varying float vParam;
  varying float vSide;
  varying float vTone;
  varying vec3 vWorld;

  void main() {
    float s = clamp(vParam, 0.0, 1.0);
    float tv = vTone;
    vec3 col = mix(uColDark, uColMid, smoothstep(0.04, 0.50, s + (tv - 0.5) * 0.32));
    col = mix(col, uColLight, smoothstep(0.60, 0.98, s + (tv - 0.5) * 0.25));
    col = mix(col, uColOlive, smoothstep(0.70, 0.96, tv) * smoothstep(0.20, 0.85, s) * 0.60);

    // cel bands along the blade
    float band = sin(s * 15.0 - 0.8 + tv * 7.0);
    col *= 0.90 + 0.14 * smoothstep(0.45, 0.72, band);

    // darker edges, pale central rib
    float as = abs(vSide);
    col = mix(col, col * 0.68, smoothstep(0.58, 1.0, as) * 0.60);
    float rib = 1.0 - smoothstep(0.0, 0.24, as);
    col = mix(col, uColRib, rib * 0.34 * smoothstep(0.02, 0.35, s));

    if (!gl_FrontFacing) col *= 0.88;
    col *= 0.95 + 0.08 * sin(vWorld.x * 1.3 + vWorld.z * 0.9 + s * 3.0 + tv * 5.0);

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// Clumps: x, z, height, blades, spread, width, leanX, leanZ, leanAmt, tone
const CLUMPS = [
  { x: 11.02, z: 2.15, h: 3.25, n: 11, spread: 0.34, w: 0.21, lx: -0.75, lz: -0.66, lean: 0.40, tone: 0.38, seed: 11 },
  { x: 10.80, z: 6.45, h: 2.75, n: 10, spread: 0.30, w: 0.20, lx: -0.62, lz: -0.78, lean: 0.36, tone: 0.58, seed: 22 },
  { x: 11.16, z: -1.75, h: 2.95, n: 10, spread: 0.30, w: 0.20, lx: -0.82, lz: 0.45, lean: 0.38, tone: 0.30, seed: 33 },
  { x: 8.10, z: 11.12, h: 2.80, n: 11, spread: 0.34, w: 0.21, lx: -0.45, lz: -0.90, lean: 0.36, tone: 0.72, seed: 44 },
  { x: 5.30, z: 11.18, h: 2.50, n: 9, spread: 0.30, w: 0.20, lx: -0.20, lz: -0.98, lean: 0.34, tone: 0.48, seed: 55 },
  { x: 2.20, z: 10.05, h: 2.30, n: 8, spread: 0.28, w: 0.19, lx: -0.55, lz: -0.84, lean: 0.34, tone: 0.84, seed: 66 },
];

function buildSeaweedGeometry() {
  const SEG = 12;
  const pos = [];
  const param = [];
  const phase = [];
  const side = [];
  const tone = [];
  const idx = [];

  const rng = mulberry32(0x5ea1);
  let vBase = 0;

  for (const cl of CLUMPS) {
    for (let b = 0; b < cl.n; b++) {
      const r = mulberry32(cl.seed * 977 + b * 131 + 7);
      const ang = r() * TAU;
      const rr = cl.spread * Math.sqrt(r());
      const rx = cl.x + Math.cos(ang) * rr;
      const rz = cl.z + Math.sin(ang) * rr;
      const h = cl.h * (0.5 + 0.5 * Math.pow(r(), 0.75));
      const w0 = cl.w * (0.72 + 0.55 * r());
      const az = Math.atan2(cl.lz, cl.lx) + (r() - 0.5) * 1.25;
      const dx = Math.cos(az), dz = Math.sin(az);
      const lean = cl.lean * (0.55 + 0.65 * r());
      const twist = (r() - 0.5) * 1.7;
      const curl = (r() - 0.5) * 1.7;
      const ph = r() * TAU;
      const tn = clamp(cl.tone + (r() - 0.5) * 0.42, 0.0, 1.0);

      for (let k = 0; k <= SEG; k++) {
        const s = k / SEG;
        const bendS = Math.pow(s, 1.6);
        const lateral = curl * Math.sin(s * 2.4 + ph * 0.25) * s * 0.11 * h;
        let cx = rx + dx * lean * h * bendS - dz * lateral;
        let cz = rz + dz * lean * h * bendS + dx * lateral;
        const cy = SY + 0.03 + h * (s - 0.06 * Math.pow(s, 3.0) * lean);
        // keep rest pose inside the tank
        cx = clamp(cx, -0.8, 11.55);
        cz = clamp(cz, -11.55, 11.55);

        const ws = w0 * (0.5 + 0.5 * smoothstep(0.03, 0.32, s)) * (1.0 - 0.9 * smoothstep(0.5, 1.0, s));
        const sa = az + Math.PI / 2 + twist * s;
        const sx = Math.cos(sa) * ws * 0.5;
        const sz = Math.sin(sa) * ws * 0.5;

        // left, right
        pos.push(cx - sx, cy, cz - sz, cx + sx, cy, cz + sz);
        param.push(s, s);
        phase.push(ph, ph);
        side.push(-1, 1);
        tone.push(tn, tn);
      }
      for (let k = 0; k < SEG; k++) {
        const a = vBase + k * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      vBase += (SEG + 1) * 2;
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aParam', new THREE.Float32BufferAttribute(param, 1));
  geo.setAttribute('aPhase', new THREE.Float32BufferAttribute(phase, 1));
  geo.setAttribute('aSide', new THREE.Float32BufferAttribute(side, 1));
  geo.setAttribute('aTone', new THREE.Float32BufferAttribute(tone, 1));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  return geo;
}

function buildSeaweed() {
  const mat = new THREE.ShaderMaterial({
    name: 'SeaweedShader',
    uniforms: {
      uTime: { value: 0 },
      uCurrent: { value: 1 },
      uColDark: { value: C(0x1c6668) },
      uColMid: { value: C(0x3a9675) },
      uColLight: { value: C(0x86cf8c) },
      uColOlive: { value: C(0xa9c268) },
      uColRib: { value: C(0xccf0b4) },
    },
    vertexShader: KELP_VERT,
    fragmentShader: KELP_FRAG,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(buildSeaweedGeometry(), mat);
  mesh.name = 'seaweed';
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.frustumCulled = false;
  return mesh;
}

// ---------------------------------------------------------------------------
// 2. Fish
// ---------------------------------------------------------------------------
const fishBodyGeoCache = new Map();

function makeFishVariant(kind, bodyHex, stripeHex, bellyHex, tailHex, stripeAmt, bars) {
  const key = `${kind}|${bodyHex}|${stripeHex}|${bellyHex}|${tailHex}|${stripeAmt}|${bars}`;
  if (fishBodyGeoCache.has(key)) return fishBodyGeoCache.get(key);

  // --- body: lathe profile along +Z (nose at +Z) ---
  const profile = [
    [0.012, -0.50], [0.052, -0.41], [0.100, -0.26], [0.132, -0.06],
    [0.128, 0.10], [0.104, 0.25], [0.066, 0.38], [0.010, 0.49],
  ].map((p) => new THREE.Vector2(p[0], p[1]));
  let body = new THREE.LatheGeometry(profile, 12);
  body.rotateX(Math.PI / 2);
  body.scale(0.62, 1.0, 1.0);
  body = body.toNonIndexed();
  {
    const pos = body.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const cBody = C(bodyHex), cStripe = C(stripeHex), cBelly = C(bellyHex), tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 0.135;
      const z = pos.getZ(i);
      tmp.copy(cBelly).lerp(cBody, smoothstep(-0.85, -0.22, y));
      tmp.lerp(cStripe, smoothstep(0.22, 0.82, y) * stripeAmt);
      if (bars) {
        const bar = Math.sin(z * 17.0 + y * 2.2);
        tmp.lerp(cStripe, smoothstep(0.25, 0.7, bar) * smoothstep(-0.25, 0.25, y) * 0.62);
      } else {
        // lateral sheen band
        const lat = 1.0 - smoothstep(0.03, 0.20, Math.abs(y + 0.02));
        tmp.lerp(cStripe, lat * 0.28);
      }
      cols[i * 3] = tmp.r; cols[i * 3 + 1] = tmp.g; cols[i * 3 + 2] = tmp.b;
    }
    body.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  }

  // --- fins (non-indexed, vertex coloured) ---
  const cFin = C(tailHex);
  const finPos = [
    // dorsal fin (in YZ plane)
    0, 0.105, 0.16, 0, 0.27, -0.04, 0, 0.08, -0.19,
    // anal fin
    0, -0.10, -0.06, 0, -0.20, -0.16, 0, -0.075, -0.20,
    // left pectoral
    0.055, -0.015, 0.17, 0.20, -0.085, 0.04, 0.055, -0.06, 0.03,
    // right pectoral
    -0.055, -0.015, 0.17, -0.055, -0.06, 0.03, -0.20, -0.085, 0.04,
  ];
  const finCount = finPos.length / 3;
  const finCols = new Float32Array(finCount * 3);
  const finUvs = new Float32Array(finCount * 2);
  for (let i = 0; i < finCount; i++) { finCols[i * 3] = cFin.r; finCols[i * 3 + 1] = cFin.g; finCols[i * 3 + 2] = cFin.b; }
  const fins = new THREE.BufferGeometry();
  fins.setAttribute('position', new THREE.Float32BufferAttribute(finPos, 3));
  fins.setAttribute('color', new THREE.BufferAttribute(finCols, 3));
  fins.setAttribute('uv', new THREE.BufferAttribute(finUvs, 2));
  fins.computeVertexNormals();

  const merged = mergeGeometries([body, fins], false);
  merged.computeBoundingSphere();

  // --- tail (separate mesh for wagging), pivot at its base ---
  const tailPos = [
    0, 0.055, 0.02, 0, 0.22, -0.34, 0, 0.0, -0.12,
    0, 0.055, 0.02, 0, 0.0, -0.12, 0, -0.055, 0.02,
    0, -0.055, 0.02, 0, 0.0, -0.12, 0, -0.21, -0.33,
  ];
  const tail = new THREE.BufferGeometry();
  tail.setAttribute('position', new THREE.Float32BufferAttribute(tailPos, 3));
  tail.computeVertexNormals();

  // --- eyes (merged, single basic mesh) ---
  const eyeL = new THREE.SphereGeometry(0.03, 7, 5);
  eyeL.translate(0.05, 0.038, 0.345);
  const eyeR = new THREE.SphereGeometry(0.03, 7, 5);
  eyeR.translate(-0.05, 0.038, 0.345);
  const eyes = mergeGeometries([eyeL.toNonIndexed(), eyeR.toNonIndexed()], false);
  eyes.computeBoundingSphere();

  const variant = { body: merged, tail, eyes };
  fishBodyGeoCache.set(key, variant);
  return variant;
}

const VARIANTS = {
  orange: { bodyHex: 0xff8a4e, stripeHex: 0xf0623a, bellyHex: 0xfff0d6, tailHex: 0xffa25e, stripeAmt: 0.75, bars: false },
  coral: { bodyHex: 0xff7f6a, stripeHex: 0xe9584e, bellyHex: 0xfff1e2, tailHex: 0xff9a80, stripeAmt: 0.7, bars: true },
  yellow: { bodyHex: 0xffd75e, stripeHex: 0xf2a63c, bellyHex: 0xfff8df, tailHex: 0xffe07e, stripeAmt: 0.68, bars: false },
  silver: { bodyHex: 0xd9eef0, stripeHex: 0x3f95a4, bellyHex: 0xfafffc, tailHex: 0x9fd6dc, stripeAmt: 0.85, bars: false },
  cream: { bodyHex: 0xffe6b0, stripeHex: 0xe9764a, bellyHex: 0xfffaf0, tailHex: 0xffc98a, stripeAmt: 0.78, bars: true },
};

function makeFish(kindKey, scale, rng) {
  const v = VARIANTS[kindKey] || VARIANTS.orange;
  const geos = makeFishVariant(kindKey, v.bodyHex, v.stripeHex, v.bellyHex, v.tailHex, v.stripeAmt, v.bars);
  const g = new THREE.Group();
  g.name = `fish-${kindKey}`;

  const bodyMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toonRamp(), vertexColors: true, side: THREE.DoubleSide });
  const body = new THREE.Mesh(geos.body, bodyMat);
  body.castShadow = false;
  body.receiveShadow = false;
  body.frustumCulled = false;
  g.add(body);

  const tailMat = new THREE.MeshToonMaterial({ color: v.tailHex, gradientMap: toonRamp(), side: THREE.DoubleSide });
  const tail = new THREE.Mesh(geos.tail, tailMat);
  tail.position.z = -0.465;
  tail.castShadow = false;
  tail.receiveShadow = false;
  tail.frustumCulled = false;
  g.add(tail);

  const eyeMat = fishEyeMat();
  const eyes = new THREE.Mesh(geos.eyes, eyeMat);
  eyes.castShadow = false;
  eyes.receiveShadow = false;
  eyes.frustumCulled = false;
  g.add(eyes);

  g.scale.setScalar(scale);
  g.userData.tail = tail;
  g.userData.body = body;
  return g;
}

let _fishEyeMat = null;
function fishEyeMat() {
  if (!_fishEyeMat) {
    _fishEyeMat = new THREE.MeshBasicMaterial({ color: 0x1b3340, toneMapped: false });
  }
  return _fishEyeMat;
}

// Closed swimming loops (x, y, z) — kept clear of glass, tetrapods and kelp roots.
const SCHOOLS = [
  {
    name: 'front-orange',
    speed: 0.038,
    lateral: 0.34,
    vertical: 0.20,
    scale: [0.48, 0.64],
    kinds: ['orange', 'orange', 'coral', 'yellow', 'orange', 'coral', 'yellow'],
    points: [
      [3.5, -3.2, 9.2], [5.0, -2.7, 8.4], [6.6, -2.9, 8.15], [7.55, -3.3, 8.5],
      [7.25, -3.95, 9.85], [5.6, -4.05, 9.85], [4.2, -3.7, 9.7],
    ],
  },
  {
    name: 'right-reef',
    speed: 0.044,
    lateral: 0.28,
    vertical: 0.20,
    scale: [0.44, 0.6],
    kinds: ['coral', 'cream', 'silver', 'coral', 'orange', 'silver'],
    points: [
      [9.75, -2.8, 5.2], [10.0, -2.4, 3.6], [9.6, -2.8, 2.3], [9.05, -3.35, 1.6],
      [8.85, -3.3, 3.0], [9.0, -3.05, 4.9], [9.25, -3.05, 6.6], [9.6, -2.85, 7.2],
    ],
  },
  {
    name: 'mid-yellow',
    speed: 0.055,
    lateral: 0.3,
    vertical: 0.14,
    scale: [0.34, 0.46],
    kinds: ['yellow', 'yellow', 'silver', 'cream', 'yellow'],
    points: [
      [7.0, -2.3, 2.0], [8.4, -2.1, 2.9], [8.0, -2.45, 4.8], [6.6, -2.72, 5.2], [5.8, -2.55, 3.6],
    ],
  },
];

function buildFish() {
  const g = new THREE.Group();
  g.name = 'fish-schools';
  const rng = mulberry32(0xf15a);
  const agents = [];

  for (const sc of SCHOOLS) {
    const curve = new THREE.CatmullRomCurve3(sc.points.map((p) => new THREE.Vector3(...p)), true, 'catmullrom', 0.5);
    curve.arcLengthDivisions = 200;
    const n = sc.kinds.length;
    for (let i = 0; i < n; i++) {
      const scale = randRange(rng, sc.scale[0], sc.scale[1]);
      const fish = makeFish(sc.kinds[i], scale, rng);
      g.add(fish);
      agents.push({
        fish,
        curve,
        tail: fish.userData.tail,
        body: fish.userData.body,
        speed: sc.speed * randRange(rng, 0.94, 1.06),
        offsetU: i / n + randRange(rng, -0.025, 0.025),
        lateral: randRange(rng, -1, 1) * sc.lateral,
        vertical: randRange(rng, -1, 1) * sc.vertical,
        phase: randRange(rng, 0, TAU),
        wagSpeed: randRange(rng, 9.5, 12.5) * (0.55 / scale) * 0.85,
        wagAmp: randRange(rng, 0.42, 0.58),
      });
    }
  }

  const up = new THREE.Vector3(0, 1, 0);
  const P = new THREE.Vector3();
  const T = new THREE.Vector3();
  const S = new THREE.Vector3();

  function update(t) {
    for (const a of agents) {
      let u = (t * a.speed + a.offsetU) % 1;
      if (u < 0) u += 1;
      a.curve.getPointAt(u, P);
      a.curve.getTangentAt(u, T);
      S.crossVectors(up, T);
      if (S.lengthSq() > 1e-6) S.normalize();
      const bob = 0.055 * Math.sin(t * 0.9 + a.phase * 2.0);
      const x = P.x + S.x * a.lateral;
      const y = clamp(P.y + a.vertical + bob, -4.25, -1.95);
      const z = P.z + S.z * a.lateral;
      const wag = Math.sin(t * a.wagSpeed + a.phase);
      const yaw = Math.atan2(T.x, T.z) + 0.07 * wag;
      const pitch = -Math.asin(clamp(T.y, -0.85, 0.85));
      a.fish.position.set(x, y, z);
      a.fish.rotation.order = 'YXZ';
      a.fish.rotation.set(pitch + 0.04 * Math.sin(t * 1.7 + a.phase * 1.3), yaw, 0.13 * Math.sin(t * 0.8 + a.phase), 'YXZ');
      a.tail.rotation.y = wag * a.wagAmp + 0.12 * wag;
      a.body.rotation.y = 0.05 * wag;
    }
  }

  // initial placement
  update(0);
  return { group: g, update };
}

// ---------------------------------------------------------------------------
// 3. Rising bubbles (instanced)
// ---------------------------------------------------------------------------
const BUBBLE_VENTS = [
  [8.55, 10.62], [10.45, 5.05], [6.08, 11.1], [11.05, 2.85], [5.3, 9.0],
];

function buildBubbles() {
  const N = 22;
  const geo = new THREE.SphereGeometry(1, 8, 6);
  const mat = new THREE.MeshBasicMaterial({
    color: 0xe9fffb,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, N);
  mesh.name = 'bubbles';
  mesh.renderOrder = 4;
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;

  const rng = mulberry32(0xb0bb1e);
  const bubbles = [];
  for (let i = 0; i < N; i++) {
    const vent = BUBBLE_VENTS[i % BUBBLE_VENTS.length];
    bubbles.push({
      vx: vent[0] + randRange(rng, -0.18, 0.18),
      vz: vent[1] + randRange(rng, -0.18, 0.18),
      off: rng(),
      speed: randRange(rng, 0.16, 0.26), // fraction of column per second
      rise: randRange(rng, 3.1, 3.5),    // top at SY + rise (+0.08 base) -> below waterY
      wob: randRange(rng, 0.04, 0.13),
      wobF: randRange(rng, 1.2, 2.6),
      ph: randRange(rng, 0, TAU),
      rad: randRange(rng, 0.022, 0.058),
    });
  }

  const dummy = new THREE.Object3D();
  function update(t) {
    for (let i = 0; i < N; i++) {
      const b = bubbles[i];
      let k = (t * b.speed + b.off) % 1;
      if (k < 0) k += 1;
      const y = SY + 0.08 + k * b.rise;
      const topFade = 1.0 - smoothstep(0.86, 1.0, k);
      const pop = smoothstep(0.0, 0.04, k);
      const s = b.rad * (0.7 + 0.3 * Math.sin(t * 3.1 + b.ph)) * topFade * pop;
      dummy.position.set(
        b.vx + Math.sin(t * b.wobF + b.ph + k * 9.0) * b.wob,
        y,
        b.vz + Math.cos(t * b.wobF * 0.8 + b.ph * 1.7 + k * 7.0) * b.wob
      );
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(s, s * 0.92, s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  update(0);
  return { mesh, update };
}

// ---------------------------------------------------------------------------
// Public builder
// ---------------------------------------------------------------------------
export function createUnderwaterLife() {
  const group = new THREE.Group();
  group.name = 'underwater-life';

  const seaweed = buildSeaweed();
  group.add(seaweed);
  const kelpUniforms = seaweed.material.uniforms;

  const fish = buildFish();
  group.add(fish.group);

  const bubbles = buildBubbles();
  group.add(bubbles.mesh);

  function update(t, wind = 1) {
    kelpUniforms.uTime.value = t;
    kelpUniforms.uCurrent.value = clamp(wind, 0.75, 1.3);
    fish.update(t);
    bubbles.update(t);
  }

  return { group, update };
}
