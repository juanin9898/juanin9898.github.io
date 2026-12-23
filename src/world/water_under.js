// 潮見港 · 太阳雨 — Static underwater world seen through the cutaway glass.
// Seabed (painted shader + instanced pebbles), rocks, shells, sunk tires,
// heavy rusty anchor chain + old stock anchor, sunken crate and rope coil.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BASE, COLORS, WATER_POLY } from '../core/constants.js';
import {
  toon, toonRamp, canvasTexture, mulberry32, randRange, pick, TAU, shapeFromXZ,
  rbox, box, cyl, sphere, torus, cone,
} from '../core/utils.js';

const SY = BASE.seabedY; // -5.02
const WY = BASE.waterY; // -1.15

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------
function inWater(x, z, margin = 0.25) {
  if (x < -1.2 + margin || x > 12 - margin || z < -12 + margin || z > 12 - margin) return false;
  if (z < -5.8 + margin && x < 5.0 + margin) return false;
  return true;
}

function paintGeo(geo, hex) {
  const c = new THREE.Color(hex);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

function mat4FromBasis(x, y, z, pos) {
  const m = new THREE.Matrix4();
  m.makeBasis(x, y, z);
  m.setPosition(pos);
  return m;
}

// ---------------------------------------------------------------------------
// 1. Seabed
// ---------------------------------------------------------------------------
const SB_X0 = -1.2, SB_X1 = 12.0, SB_Z0 = -12.0, SB_Z1 = 12.0;

function makeSeabedTexture() {
  const W = 1024, H = 1024;
  const rng = mulberry32(0x5ea);
  const sxU = W / (SB_X1 - SB_X0);
  const syU = H / (SB_Z1 - SB_Z0);
  const px = (x) => (x - SB_X0) * sxU;
  const py = (z) => (SB_Z1 - z) * syU;

  return canvasTexture(W, H, (ctx) => {
    // base gradient: warm pale sand toward the front-right windows, cooler teal-sand deep
    const g = ctx.createLinearGradient(px(11.5), py(11.5), px(1.5), py(-8));
    g.addColorStop(0, '#dde1c8');
    g.addColorStop(0.42, '#c8dbc9');
    g.addColorStop(0.75, '#b0d0c5');
    g.addColorStop(1, '#98c2bd');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    const blob = (x, z, rx, rz, rot, style, alpha) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(px(x), py(z));
      ctx.rotate(rot);
      ctx.scale(rx * sxU, rz * syU);
      ctx.fillStyle = style;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, TAU);
      ctx.fill();
      ctx.restore();
    };

    // broad watercolour sand pools
    for (let i = 0; i < 26; i++) {
      const front = rng() < 0.55;
      const x = front ? randRange(rng, 0.5, 11.4) : randRange(rng, 2.0, 11.4);
      const z = front ? randRange(rng, 7.0, 11.4) : randRange(rng, -11.2, 11.2);
      blob(
        x, z, randRange(rng, 1.2, 3.0), randRange(rng, 0.9, 2.2), randRange(rng, -0.5, 0.5),
        pick(rng, ['#f0e7ca', '#e9e2c4', '#b4d6c8', '#c9e0cf', '#a6cdc5', '#dfe3c8']),
        randRange(rng, 0.22, 0.42)
      );
    }

    // soft dune ripple bands
    ctx.lineCap = 'round';
    for (let k = 0; k < 30; k++) {
      const z0 = -11.6 + k * 0.8 + randRange(rng, -0.3, 0.3);
      ctx.beginPath();
      for (let x = -1.4; x <= 12.1; x += 0.35) {
        const z = z0 + 0.34 * Math.sin(x * 0.82 + k * 1.7) + 0.16 * Math.sin(x * 1.9 + k * 0.7);
        const X = px(x), Y = py(z);
        if (x === -1.4) ctx.moveTo(X, Y);
        else ctx.lineTo(X, Y);
      }
      const light = k % 2 === 0;
      ctx.strokeStyle = light ? 'rgba(245,240,216,0.30)' : 'rgba(92,150,148,0.20)';
      ctx.lineWidth = randRange(rng, 4.5, 11);
      ctx.stroke();
    }

    // fine sand speckle
    const speckCols = ['#f2ecd4', '#a7c4bc', '#e1dcc2', '#7faeaa', '#cfe2d2', '#6e9fa0'];
    for (let i = 0; i < 3600; i++) {
      const x = randRange(rng, -1.2, 12), z = randRange(rng, -12, 12);
      if (!inWater(x, z, -0.5)) continue;
      ctx.globalAlpha = randRange(rng, 0.18, 0.42);
      ctx.fillStyle = pick(rng, speckCols);
      ctx.beginPath();
      ctx.arc(px(x), py(z), randRange(rng, 0.8, 2.3), 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // painted pebble field (dense near the front / right cutaway windows)
    const pebCols = ['#9fb9b4', '#82a7a6', '#e9e1c9', '#cbc5b0', '#67979c', '#d8d3c0', '#abc2ba', '#f1ead6', '#7fa6a8'];
    const drawPebble = (x, z, r, col) => {
      const a = r * sxU, b = r * syU;
      ctx.save();
      ctx.translate(px(x), py(z));
      ctx.rotate(randRange(rng, -0.6, 0.6));
      // contact shadow
      ctx.globalAlpha = 0.34;
      ctx.fillStyle = '#35666e';
      ctx.beginPath();
      ctx.ellipse(a * 0.16, b * 0.28, a * 1.05, b * 0.92, 0, 0, TAU);
      ctx.fill();
      // body
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.ellipse(0, 0, a, b, 0, 0, TAU);
      ctx.fill();
      // top-left light
      ctx.globalAlpha = 0.4;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(-a * 0.28, -b * 0.3, a * 0.42, b * 0.32, -0.3, 0, TAU);
      ctx.fill();
      ctx.restore();
    };
    for (let i = 0; i < 880; i++) {
      let x, z;
      const roll = rng();
      if (roll < 0.42) {
        x = randRange(rng, 0.2, 11.6);
        z = randRange(rng, 8.6, 11.6);
      } else if (roll < 0.8) {
        x = randRange(rng, 9.4, 11.6);
        z = randRange(rng, -11.6, 11.6);
      } else {
        x = randRange(rng, 0.4, 11.6);
        z = randRange(rng, -7.5, 11.6);
      }
      if (!inWater(x, z, 0.2)) continue;
      drawPebble(x, z, randRange(rng, 0.018, 0.07), pick(rng, pebCols));
    }
    // larger painted stones
    for (let i = 0; i < 54; i++) {
      let x, z;
      if (rng() < 0.7) {
        if (rng() < 0.5) { x = randRange(rng, 1.0, 11.5); z = randRange(rng, 8.8, 11.5); }
        else { x = randRange(rng, 9.6, 11.5); z = randRange(rng, -3.5, 11.5); }
      } else {
        x = randRange(rng, 2.0, 11.4); z = randRange(rng, -7.0, 11.4);
      }
      if (!inWater(x, z, 0.3)) continue;
      drawPebble(x, z, randRange(rng, 0.075, 0.15), pick(rng, pebCols));
    }

    // painted shells: scallop fans + spiral strokes
    ctx.globalAlpha = 1;
    const shellCols = ['#fff4e0', '#ffe0cc', '#ffecb8', '#eaf3e8', '#ffd2c2', '#f7f1dd'];
    for (let i = 0; i < 26; i++) {
      const x = rng() < 0.65 ? randRange(rng, 0.5, 11.5) : randRange(rng, 3.5, 8.5);
      const z = rng() < 0.65 ? (rng() < 0.5 ? randRange(rng, 9.0, 11.6) : randRange(rng, 1.5, 11.6)) : randRange(rng, 5.5, 10.6);
      if (!inWater(x, z, 0.25)) continue;
      const r = randRange(rng, 0.07, 0.16) * sxU * 0.42;
      ctx.save();
      ctx.translate(px(x), py(z));
      ctx.rotate(randRange(rng, 0, TAU));
      const col = pick(rng, shellCols);
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = '#3c6f78';
      ctx.beginPath();
      ctx.ellipse(1.5, 2.2, r * 1.15, r * 1.0, 0, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = 0.95;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, -1.02, 1.02);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(150,120,100,0.45)';
      ctx.lineWidth = 1;
      for (let k = -2; k <= 2; k++) {
        const a = k * 0.38;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r * 0.15, Math.sin(a) * r * 0.15);
        ctx.lineTo(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 14; i++) {
      const x = rng() < 0.6 ? randRange(rng, 3.0, 11.4) : randRange(rng, 6.5, 8.5);
      const z = rng() < 0.6 ? randRange(rng, 8.9, 11.5) : randRange(rng, 6.5, 10.5);
      if (!inWater(x, z, 0.25)) continue;
      const r = randRange(rng, 0.09, 0.16) * sxU * 0.45;
      ctx.save();
      ctx.translate(px(x), py(z));
      ctx.rotate(randRange(rng, 0, TAU));
      ctx.strokeStyle = pick(rng, ['#fff1dc', '#ffd9c2', '#f4e8c6']);
      ctx.globalAlpha = 0.9;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      for (let a = 0; a < TAU * 1.85; a += 0.18) {
        const rr = r * (0.18 + 0.82 * a / (TAU * 1.85));
        const X = Math.cos(a) * rr, Y = Math.sin(a) * rr;
        if (a === 0) ctx.moveTo(X, Y);
        else ctx.lineTo(X, Y);
      }
      ctx.stroke();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }, { anisotropy: 8, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping });
}

const SEABED_VERT = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const SEABED_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uTime;
  uniform vec3 uColTint;
  uniform vec3 uColCaustic;
  varying vec3 vWorld;

  void main() {
    vec2 p = vWorld.xz;
    vec2 wuv = vec2((p.x + 1.2) / 13.2, (p.y + 12.0) / 24.0);
    vec3 base = texture2D(uMap, wuv).rgb;

    // gentle dune light modulation
    float dune = sin(p.x * 0.55 + p.y * 0.42 + 1.2 * sin(p.y * 0.35 + p.x * 0.2));
    base *= 0.94 + 0.065 * (dune * 0.5 + 0.5);

    // drifting caustic light web in bright patches
    vec2 q = p * 0.72;
    vec2 w = q + 0.42 * vec2(sin(q.y * 1.25 + uTime * 0.42), cos(q.x * 1.05 - uTime * 0.36));
    float a = abs(sin(w.x * 1.22 + w.y * 0.60 + 0.42 * sin(w.y * 1.7 + uTime * 0.30)));
    float b = abs(sin(w.y * 1.32 - w.x * 0.50 + 1.4 + 0.42 * sin(w.x * 1.6 - uTime * 0.25)));
    float web = 1.0 - smoothstep(0.0, 0.20, min(a, b));
    float patchV = 0.5 + 0.5 * sin(p.x * 0.42 + p.y * 0.31 + uTime * 0.13 + 1.4 * sin(p.y * 0.55 - p.x * 0.2));
    float caust = web * (0.18 + 0.62 * patchV);
    base += uColCaustic * caust * 0.34;

    // underwater depth haze + far-corner dimming
    vec3 col = base;
    float farT = (1.0 - smoothstep(-10.5, -1.5, p.y)) * (1.0 - smoothstep(5.5, 11.0, p.x));
    float interior = smoothstep(1.5, 11.5, p.y) * (1.0 - smoothstep(3.5, 9.5, p.x));
    col = mix(col, uColTint, clamp(farT * 0.32 + interior * 0.10, 0.0, 0.6));
    float dist = length(vWorld - cameraPosition);
    col = mix(col, uColTint, smoothstep(13.0, 34.0, dist) * 0.30);

    // contact shadow against the quay walls
    float wshL = (1.0 - smoothstep(0.0, 0.95, p.x + 1.2)) * smoothstep(-5.95, -5.5, p.y);
    float wshB = (1.0 - smoothstep(0.0, 0.95, p.y + 5.8)) * (1.0 - smoothstep(4.6, 5.05, p.x));
    col = mix(col, uColTint * 0.78, clamp(max(wshL, wshB), 0.0, 1.0) * 0.55);

    // drifting pale sand sparkles
    vec2 sp = floor(p * 2.6);
    float sh = fract(sin(dot(sp, vec2(12.9898, 78.233))) * 43758.5453);
    float tw = pow(max(0.0, sin(uTime * (1.2 + sh * 2.0) + sh * 40.0)), 12.0);
    col += uColCaustic * step(0.86, sh) * tw * 0.22;

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

function buildSeabed() {
  const group = new THREE.Group();
  group.name = 'seabed';

  const geo = new THREE.ShapeGeometry(shapeFromXZ(WATER_POLY));
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    name: 'SeabedShader',
    uniforms: {
      uMap: { value: makeSeabedTexture() },
      uTime: { value: 0 },
      uColTint: { value: new THREE.Color(0x1f7489) },
      uColCaustic: { value: new THREE.Color(0xe6fff2) },
    },
    vertexShader: SEABED_VERT,
    fragmentShader: SEABED_FRAG,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = SY;
  mesh.name = 'seabed-surface';
  mesh.receiveShadow = false;
  mesh.castShadow = false;
  group.add(mesh);
  group.userData.mat = mat;

  // ---- instanced rounded pebbles ----
  const rng = mulberry32(0x9e66);
  const pebGeo = new THREE.SphereGeometry(1, 8, 6);
  {
    const pos = pebGeo.attributes.position;
    const pr = mulberry32(77);
    for (let i = 0; i < pos.count; i++) {
      const k = 0.86 + pr() * 0.26;
      pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k, pos.getZ(i) * k);
    }
    pebGeo.computeVertexNormals();
  }
  const pebMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toonRamp() });
  const COUNT = 320;
  const pebbles = new THREE.InstancedMesh(pebGeo, pebMat, COUNT);
  pebbles.name = 'pebbles';
  const cols = [0x9fb9b4, 0x7fa4a4, 0xe9e1c9, 0xcbc5b0, 0x64969b, 0xd6d1bd, 0xaec4bc, 0xf0e9d4, 0x89aaa8, 0x5f8f96];
  const dummy = new THREE.Object3D();
  const cc = new THREE.Color();
  for (let i = 0; i < COUNT; i++) {
    let x, z, front = false;
    const roll = rng();
    if (roll < 0.36) { // front window strip
      x = randRange(rng, -0.7, 11.75); z = randRange(rng, 8.5, 11.75); front = true;
    } else if (roll < 0.72) { // right window strip
      x = randRange(rng, 9.3, 11.75); z = randRange(rng, -11.75, 11.75); front = true;
    } else {
      x = randRange(rng, -0.9, 11.75); z = randRange(rng, -6.2, 11.75); front = rng() < 0.45;
    }
    if (!inWater(x, z, 0.22)) { x = randRange(rng, 9.6, 11.5); z = randRange(rng, 6.2, 11.2); }
    const r = front ? randRange(rng, 0.05, 0.145) : randRange(rng, 0.045, 0.11);
    const sx = r * randRange(rng, 0.85, 1.35);
    const sy = r * randRange(rng, 0.48, 0.78);
    const sz = r * randRange(rng, 0.85, 1.3);
    dummy.position.set(x, SY + sy * 0.34, z);
    dummy.rotation.set(randRange(rng, -0.3, 0.3), randRange(rng, 0, TAU), randRange(rng, -0.3, 0.3));
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    pebbles.setMatrixAt(i, dummy.matrix);
    cc.setHex(pick(rng, cols));
    pebbles.setColorAt(i, cc);
  }
  pebbles.instanceMatrix.needsUpdate = true;
  if (pebbles.instanceColor) pebbles.instanceColor.needsUpdate = true;
  pebbles.castShadow = false;
  pebbles.receiveShadow = false;
  if (pebbles.computeBoundingSphere) pebbles.computeBoundingSphere();
  group.add(pebbles);

  return group;
}

// ---------------------------------------------------------------------------
// 2. Rocks, shells, sand mounds
// ---------------------------------------------------------------------------
function makeRock(r, seed, color, flatten = 0.72) {
  const rng = mulberry32(seed * 7919 + 13);
  const geo = new THREE.IcosahedronGeometry(r, 1);
  const pos = geo.attributes.position;
  // weld-consistent jitter: hash by rounded position so shared verts move together
  const cache = new Map();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const key = `${Math.round(x * 97)},${Math.round(y * 97)},${Math.round(z * 97)}`;
    let k = cache.get(key);
    if (k === undefined) {
      k = 0.8 + rng() * 0.42;
      cache.set(key, k);
    }
    pos.setXYZ(i, x * k, y * k * flatten, z * k);
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshToonMaterial({ color, gradientMap: toonRamp() });
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = false;
  m.receiveShadow = false;
  return m;
}

function makeScallopGeometry() {
  const rings = 5, spokes = 15;
  const pos = [];
  const idx = [];
  for (let i = 0; i <= rings; i++) {
    const r = i / rings;
    for (let j = 0; j <= spokes; j++) {
      const th = (-0.95 + (1.9 * j) / spokes);
      const ridge = 0.5 + 0.5 * Math.cos(th * 15.0);
      const x = Math.sin(th) * r;
      const z = Math.cos(th) * r;
      const y = 0.22 * (1 - r * r) + 0.055 * ridge * Math.pow(r, 1.4);
      pos.push(x, y, z);
    }
  }
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < spokes; j++) {
      const a = i * (spokes + 1) + j;
      const b = a + 1;
      const c = a + spokes + 1;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function buildRocksAndShells() {
  const g = new THREE.Group();
  g.name = 'rocks-shells';

  // rock list: [x, z, r, flatten, color, seed, barnacles?]
  const ROCKS = [
    [8.72, 10.52, 0.42, 1.28, 0x9db7b2, 1, true],   // hero rock tire A leans on
    [7.72, 10.86, 0.33, 1.05, 0x86a7a6, 2, false],
    [8.04, 9.56, 0.29, 0.92, 0xb7c2b6, 3, true],
    [8.92, 9.80, 0.24, 0.86, 0x73989b, 4, false],
    [11.14, 6.95, 0.40, 1.18, 0x9fb8b4, 5, true],
    [11.22, 1.12, 0.33, 1.02, 0x86a6a4, 6, false],
    [11.3, 8.35, 0.24, 0.86, 0x7b9fa1, 7, false],
    [6.08, 10.9, 0.26, 0.86, 0xcfc8b2, 8, false],
    [9.55, 2.05, 0.28, 0.9, 0x8eaaa8, 9, false],
    [5.2, 6.2, 0.36, 1.0, 0x7fa0a1, 10, true],
    [7.62, 3.62, 0.3, 0.9, 0xa9bbb4, 11, false],
    [11.16, -4.6, 0.38, 1.05, 0x90adab, 12, false],
    [9.0, -7.7, 0.34, 1.0, 0x86a7a6, 13, false],
    [10.98, 4.95, 0.22, 0.82, 0x7c9fa2, 14, false],
    [9.88, 4.42, 0.19, 0.8, 0xb3c0b5, 15, false],
    [11.3, 9.35, 0.2, 0.8, 0x8aa9a8, 16, false], // hidden under corner tetrapods, grounding
    [3.6, 11.5, 0.2, 0.8, 0xb9c3b6, 17, false],
    [10.4, -1.6, 0.24, 0.85, 0x86a7a6, 18, false],
  ];
  const barnMat = toon(0xdcd9c6);
  for (const [x, z, r, flat, color, seed, barn] of ROCKS) {
    const rock = makeRock(r, seed, color, flat);
    rock.position.set(x, SY + r * flat * 0.88, z);
    rock.rotation.set(randRange(mulberry32(seed * 31), -0.25, 0.25), seed * 1.37, randRange(mulberry32(seed * 53), -0.2, 0.2));
    g.add(rock);
    if (barn) {
      const br = mulberry32(seed * 101 + 5);
      for (let i = 0; i < 6; i++) {
        const a = br() * TAU;
        const h = 0.35 + br() * 0.55;
        const rad = r * (0.72 + br() * 0.14);
        const b = sphere(0.035 + br() * 0.03, barnMat, {
          ws: 7, hs: 5,
          pos: [rock.position.x + Math.cos(a) * rad, rock.position.y + rad * flat * h * 0.8, rock.position.z + Math.sin(a) * rad],
          receive: false,
        });
        b.castShadow = false;
        g.add(b);
      }
    }
  }

  // 3D shells: scallops + starfish
  const scallopGeo = makeScallopGeometry();
  const shellMats = ['#fff4e0', '#ffe0cc', '#ffecb8', '#f2ece0', '#ffd2c2'].map((h) => new THREE.MeshToonMaterial({
    color: new THREE.Color(h), gradientMap: toonRamp(), side: THREE.DoubleSide,
  }));
  const srng = mulberry32(0x5be11);
  const scallops = [
    [10.88, 8.42, 0.2, 0.4], [11.18, 8.66, 0.16, 2.2], [6.86, 11.36, 0.19, 1.1], [10.94, 4.02, 0.17, -0.8],
    [8.46, 9.24, 0.16, 2.6], [10.66, 1.86, 0.17, 0.9], [4.86, 11.28, 0.15, 1.9], [6.16, 8.96, 0.16, -0.4],
    [9.32, 7.86, 0.16, 0.2], [11.35, 5.82, 0.15, 2.9],
  ];
  for (let i = 0; i < scallops.length; i++) {
    const [x, z, s, yaw] = scallops[i];
    const m = new THREE.Mesh(scallopGeo, shellMats[i % shellMats.length]);
    m.position.set(x, SY + 0.025, z);
    m.rotation.set(randRange(srng, -0.3, 0.3), yaw, randRange(srng, -0.22, 0.22));
    m.scale.setScalar(s * 1.5);
    m.castShadow = false;
    m.receiveShadow = false;
    g.add(m);
  }

  // starfish
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    const rr = i % 2 === 0 ? 1.0 : 0.42;
    const px = Math.cos(a) * rr, pz = Math.sin(a) * rr;
    if (i === 0) starShape.moveTo(px, -pz);
    else starShape.lineTo(px, -pz);
  }
  starShape.closePath();
  const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.07, bevelSegments: 2, curveSegments: 2 });
  starGeo.rotateX(-Math.PI / 2);
  starGeo.scale(0.13, 0.13, 0.13);
  const starMat = new THREE.MeshToonMaterial({ color: COLORS.orangeDeep, gradientMap: toonRamp() });
  const starMat2 = new THREE.MeshToonMaterial({ color: COLORS.coral, gradientMap: toonRamp() });
  const STARS = [[10.14, 5.52, 0.3, 0], [3.34, 11.1, 1.4, 1], [10.74, 9.42, 0.2, 0], [11.02, 3.24, 2.2, 1], [7.5, 11.32, 0.9, 1]];
  for (const [x, z, yaw, mi] of STARS) {
    const m = new THREE.Mesh(starGeo, mi ? starMat2 : starMat);
    m.position.set(x, SY + 0.02, z);
    m.rotation.set(0, yaw, 0);
    m.castShadow = false;
    m.receiveShadow = false;
    g.add(m);
  }

  return g;
}

function makeSandMound(x, z, rx, rz, seed, hex = 0xdcd9bf) {
  const rng = mulberry32(seed);
  const geo = new THREE.CircleGeometry(1, 22);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i), pz = pos.getZ(i);
    const r = Math.sqrt(px * px + pz * pz);
    if (r > 0.01) {
      const k = 0.88 + rng() * 0.24;
      pos.setX(i, px * k);
      pos.setZ(i, pz * k);
    }
    pos.setY(i, (1 - r * r) * 0.06 + (rng() - 0.5) * 0.008);
  }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshToonMaterial({ color: hex, gradientMap: toonRamp() }));
  m.position.set(x, SY + 0.012, z);
  m.scale.set(rx, 1, rz);
  m.receiveShadow = false;
  m.castShadow = false;
  return m;
}

// ---------------------------------------------------------------------------
// 3. Sunk tires
// ---------------------------------------------------------------------------
function makeTireGeometry() {
  const R = 0.44, r = 0.185;
  const parts = [];

  const main = new THREE.TorusGeometry(R, r, 12, 30);
  main.rotateX(Math.PI / 2); // ring in XZ plane, axis +Y
  parts.push(paintGeo(main, 0x334e58));

  // tread blocks around the outer circumference (alternating left/right chevrons)
  const N = 22;
  const radius = R + r * 0.94;
  for (let k = 0; k < N; k++) {
    const a = (k / N) * TAU;
    const alt = (k % 2 === 0 ? 1 : -1) * 0.045;
    const b = new THREE.BoxGeometry(0.052, 0.27, 0.105);
    b.rotateY(-a);
    b.translate(Math.cos(a) * radius, alt, Math.sin(a) * radius);
    parts.push(paintGeo(b, k % 2 === 0 ? 0x24383f : 0x2b4149));
  }

  // sidewall rings
  for (const sy of [-1, 1]) {
    const rib = new THREE.TorusGeometry(R * 0.86, 0.017, 6, 26);
    rib.rotateX(Math.PI / 2);
    rib.translate(0, sy * r * 0.92, 0);
    parts.push(paintGeo(rib, 0x46646c));
  }

  const merged = mergeGeometries(parts, false);
  merged.computeBoundingSphere();
  return merged;
}

function buildTires() {
  const g = new THREE.Group();
  g.name = 'sunk-tires';
  const geo = makeTireGeometry();
  const mat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toonRamp(), vertexColors: true });

  // A: leaning against the hero rocks near (8.3, 10.2)
  const a = new THREE.Mesh(geo, mat);
  a.position.set(7.98, SY + 0.66, 10.02);
  a.rotation.set(1.12, 0.52, 0.18);
  a.castShadow = false;
  a.receiveShadow = false;
  a.name = 'tire-leaning';
  g.add(a);

  // B: half-buried flat near the +X window
  g.add(makeSandMound(10.36, 3.9, 0.98, 0.86, 311, 0xdedbc1));
  const b = new THREE.Mesh(geo, mat);
  b.position.set(10.36, SY + 0.115, 3.86);
  b.rotation.set(0.09, 0.6, -0.07);
  b.castShadow = false;
  b.receiveShadow = false;
  b.name = 'tire-buried';
  g.add(b);

  // C: stacked / tilted on top of B
  const c = new THREE.Mesh(geo, mat);
  c.position.set(10.64, SY + 0.52, 4.3);
  c.rotation.set(0.62, 0.35, -0.55);
  c.castShadow = false;
  c.receiveShadow = false;
  c.name = 'tire-stacked';
  g.add(c);

  // small sand splashes + barnacle specks around the buried pair
  const rng = mulberry32(0x71e);
  const barnMat = toon(0xd9d5c0);
  for (let i = 0; i < 7; i++) {
    const a2 = rng() * TAU;
    const rr = 0.7 + rng() * 0.32;
    const x = 10.36 + Math.cos(a2) * rr * 0.9;
    const z = 3.9 + Math.sin(a2) * rr * 0.74;
    if (!inWater(x, z, 0.2)) continue;
    const s = sphere(0.03 + rng() * 0.035, barnMat, { ws: 7, hs: 5, pos: [x, SY + 0.03, z], receive: false });
    s.castShadow = false;
    g.add(s);
  }
  // little pebbles on the tire shelf
  const stoneCols = [0xa9bbb4, 0x86a7a6, 0xe2dcc4];
  for (let i = 0; i < 5; i++) {
    const r = 0.055 + rng() * 0.05;
    const rock = makeRock(r, 500 + i, stoneCols[i % 3], 0.7);
    rock.position.set(9.72 + rng() * 0.42, SY + r * 0.3, 4.18 + rng() * 0.9);
    g.add(rock);
  }
  return g;
}

// ---------------------------------------------------------------------------
// 4. Anchor chain + old stock anchor
// ---------------------------------------------------------------------------
function buildAnchorChain() {
  const g = new THREE.Group();
  g.name = 'anchor-chain';

  const cpts = [
    [4.58, SY + 0.075, 10.92],
    [5.15, SY + 0.055, 10.78],
    [5.72, SY + 0.07, 11.02],
    [6.30, SY + 0.17, 11.22],
    [6.90, SY + 0.075, 10.98],
    [7.42, SY + 0.055, 10.58],
    [7.95, SY + 0.065, 10.62],
    [8.38, SY + 0.085, 10.92],
  ].map((p) => new THREE.Vector3(...p));
  const curve = new THREE.CatmullRomCurve3(cpts, false, 'catmullrom', 0.5);
  const N = 23;

  const baseLink = new THREE.TorusGeometry(0.105, 0.036, 7, 16);
  baseLink.scale(1.4, 1.0, 1.0); // elongate along local X (tangent)
  const parts = [];
  const rng = mulberry32(0xc4a1);
  const U = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < N; i++) {
    const u = (i + 0.5) / N;
    const p = curve.getPointAt(u);
    const T = curve.getTangentAt(u).normalize();
    const B = new THREE.Vector3().crossVectors(T, U).normalize();
    const Nn = new THREE.Vector3().crossVectors(B, T).normalize();
    let X, Y, Z;
    if (i % 2 === 0) {
      X = T; Y = Nn; Z = B;
    } else {
      X = T; Y = B; Z = Nn.clone().negate();
    }
    // slight roll jitter around tangent
    const roll = randRange(rng, -0.14, 0.14);
    const cr = Math.cos(roll), sr = Math.sin(roll);
    const Y2 = Y.clone().multiplyScalar(cr).addScaledVector(Z, sr);
    const Z2 = Z.clone().multiplyScalar(cr).addScaledVector(Y, -sr);
    const m = mat4FromBasis(X, Y2, Z2, p);
    const geo = baseLink.clone();
    geo.applyMatrix4(m);
    const rustCols = [0xa25f46, 0x8f5540, 0x7c4a40, 0xa8674b, 0x5a4e4a, 0x964f3d];
    paintGeo(geo, rustCols[Math.floor(rng() * rustCols.length)]);
    parts.push(geo);
  }
  const merged = mergeGeometries(parts, false);
  merged.computeBoundingSphere();
  const mat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toonRamp(), vertexColors: true });
  const chain = new THREE.Mesh(merged, mat);
  chain.name = 'chain-links';
  chain.castShadow = false;
  chain.receiveShadow = false;
  g.add(chain);

  // little ridge rock the chain drapes over
  const ridge = makeRock(0.2, 44, 0x8ba9a7, 0.85);
  ridge.position.set(6.32, SY + 0.07, 11.26);
  g.add(ridge);
  // anchor chain shadow decal
  g.add(makeSandMound(5.6, 10.95, 0.5, 0.3, 811, 0xd5d8c0));

  return g;
}

function makeAnchor() {
  const g = new THREE.Group();
  g.name = 'old-anchor';
  const iron = new THREE.MeshToonMaterial({ color: 0x45585e, gradientMap: toonRamp() });
  const rust = new THREE.MeshToonMaterial({ color: 0x9d5a44, gradientMap: toonRamp() });
  const rustD = new THREE.MeshToonMaterial({ color: 0x7d4a3e, gradientMap: toonRamp() });

  // shank (local +Y up to the ring)
  const shank = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 1.62, 8), iron);
  shank.position.y = 0.08;
  g.add(shank);
  // shank collar
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.12, 8), rust);
  collar.position.y = 0.62;
  g.add(collar);
  // ring at the top
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.032, 7, 18), rustD);
  ring.position.y = 0.98;
  g.add(ring);
  // stock (crossbar) with ball ends
  const stock = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.96, 8), iron);
  stock.rotation.z = Math.PI / 2;
  stock.position.y = 0.78;
  g.add(stock);
  for (const sx of [-1, 1]) {
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.055, 9, 7), rust);
    ball.position.set(sx * 0.5, 0.78, 0);
    g.add(ball);
  }
  // crown arms (U shape) — torus arc rotated so it opens upward
  const armGeo = new THREE.TorusGeometry(0.4, 0.055, 8, 18, Math.PI * 1.18);
  const arms = new THREE.Mesh(armGeo, rust);
  arms.position.set(0, -0.6, 0);
  arms.rotation.z = Math.PI - Math.PI * 0.09;
  g.add(arms);
  // flukes at the arm tips
  const flukeGeo = new THREE.ConeGeometry(0.17, 0.34, 4);
  flukeGeo.scale(1, 1, 0.26);
  for (const sx of [-1, 1]) {
    const fl = new THREE.Mesh(flukeGeo, rustD);
    fl.position.set(sx * 0.43, -0.33, 0);
    fl.rotation.z = -sx * 0.5;
    g.add(fl);
  }
  // palm / crown boss
  const boss = new THREE.Mesh(new THREE.SphereGeometry(0.085, 9, 7), rust);
  boss.position.set(0, -0.98, 0);
  g.add(boss);

  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  return g;
}

function buildAnchor() {
  const g = new THREE.Group();
  g.name = 'anchor-group';
  const anchor = makeAnchor();

  // Orienting: local +Y (toward ring) points from crown to the chain start.
  // Local X (stock / arm spread) is kept horizontal and local Z points up so
  // the whole anchor rests in the sand without dipping under the seabed.
  const up = new THREE.Vector3(0, 1, 0);
  const Y = new THREE.Vector3(0.97, 0.13, 0.16).normalize();
  const X = new THREE.Vector3().crossVectors(Y, up).normalize();
  const Z = new THREE.Vector3().crossVectors(X, Y).normalize();
  const ringTarget = new THREE.Vector3(4.56, SY + 0.15, 10.9);
  const pos = ringTarget.clone().addScaledVector(Y, -0.98);

  anchor.applyMatrix4(mat4FromBasis(X, Y, Z, pos));
  anchor.updateMatrixWorld(true);
  // bake transform into a wrapper group (applyMatrix4 decomposes into TRS)
  g.add(anchor);

  g.add(makeSandMound(4.02, 10.82, 0.78, 0.56, 909, 0xd9d7bd));
  return g;
}

// ---------------------------------------------------------------------------
// 5. Sunken crate + rope coil
// ---------------------------------------------------------------------------
function buildCrate() {
  const g = new THREE.Group();
  g.name = 'sunken-crate';
  const wood = toon(0xb98a5e);
  const woodL = toon(0xd2a878);
  const woodD = toon(0x8c674d);
  const core = rbox(0.62, 0.5, 0.5, woodD, { radius: 0.03, radiusSegments: 2, cast: false });
  g.add(core);
  // slats on four sides
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const slatH = 0.13;
      const y = -0.17 + i * 0.17;
      const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.7, slatH, 0.045), i === 1 ? woodL : wood);
      s1.position.set(0, y, side * 0.262);
      g.add(s1);
      const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.045, slatH, 0.58), i === 1 ? woodL : wood);
      s2.position.set(side * 0.322, y, 0);
      g.add(s2);
    }
    // corner battens
    for (const sx of [-1, 1]) {
      const bat = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.53, 0.075), woodD);
      bat.position.set(sx * 0.315, 0, side * 0.262);
      g.add(bat);
    }
  }
  // top lid slats
  for (let i = 0; i < 3; i++) {
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.6), i === 1 ? woodL : wood);
    lid.position.set(-0.21 + i * 0.21, 0.262, 0);
    g.add(lid);
  }
  // gaping dark gap on top (slightly open crate)
  const gap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.052, 0.58), toon(0x3d5763));
  gap.position.set(0.24, 0.262, 0);
  g.add(gap);

  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  g.position.set(7.12, SY + 0.2, 9.42);
  g.rotation.set(0.14, 0.5, -0.2);
  return g;
}

function buildRopeCoil() {
  const g = new THREE.Group();
  g.name = 'rope-coil';
  const mats = [toon(COLORS.rope), toon(COLORS.ropeLight), toon(COLORS.ropeWet)];
  const coil = [
    [0, 0.055, 0, 0.24, 0.052, mats[0]],
    [0.03, 0.14, 0.02, 0.21, 0.05, mats[1]],
    [-0.02, 0.22, -0.01, 0.18, 0.048, mats[2]],
  ];
  const tilts = [0.02, -0.015, 0.01];
  coil.forEach(([x, y, z, R, r, m], i) => {
    const t = new THREE.Mesh(new THREE.TorusGeometry(R, r, 7, 22), m);
    t.rotation.x = Math.PI / 2 + tilts[i];
    t.rotation.z = tilts[(i + 1) % 3] * 1.4;
    t.position.set(x, y, z);
    g.add(t);
  });
  // loose rope end curling away
  const pts = [
    new THREE.Vector3(0.22, 0.06, 0.05),
    new THREE.Vector3(0.4, 0.05, 0.14),
    new THREE.Vector3(0.54, 0.05, 0.32),
    new THREE.Vector3(0.5, 0.05, 0.52),
    new THREE.Vector3(0.34, 0.05, 0.6),
  ];
  const tubeGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.048, 6, false);
  const tubeMesh = new THREE.Mesh(tubeGeo, mats[1]);
  g.add(tubeMesh);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
  g.position.set(11.02, SY + 0.02, 8.25);
  g.rotation.y = 0.4;
  return g;
}

// ---------------------------------------------------------------------------
// Public builder
// ---------------------------------------------------------------------------
export function createUnderwaterStatic() {
  const group = new THREE.Group();
  group.name = 'underwater-static';

  const seabed = buildSeabed();
  group.add(seabed);

  group.add(buildRocksAndShells());
  group.add(buildTires());
  group.add(buildAnchorChain());
  group.add(buildAnchor());
  group.add(buildCrate());
  group.add(buildRopeCoil());

  // sand mounds under crate + a couple of pebble clusters
  group.add(makeSandMound(7.14, 9.46, 0.72, 0.56, 1201, 0xd9d9bf));
  group.add(makeSandMound(11.0, 8.28, 0.5, 0.42, 1202, 0xd9d9bf));

  return { group, seabedMat: seabed.userData.mat };
}
