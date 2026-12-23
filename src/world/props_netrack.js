// 潮見港 · rusty drying-net rack with wind-blown nets and a float garland
import * as THREE from 'three';
import { COLORS, NET_RACK, ATMOS } from '../core/constants.js';
import {
  toon,
  toonRamp,
  flat,
  metal,
  rbox,
  cyl,
  box,
  sphere,
  torus,
  group,
  addEdges,
  outlineHull,
  mulberry32,
  TAU,
} from '../core/utils.js';
import { netTexture } from './props_textures.js';

const EDGE = { threshold: 40, color: COLORS.ink, opacity: 0.5 };
const BAR_R = 0.032;

// ---------------------------------------------------------------------------
// rusty iron pipe helpers
// ---------------------------------------------------------------------------
function pipe(g, r, len, mat, pos, rot = [0, 0, 0], opts = {}) {
  const m = cyl(r, opts.rBot ?? r, len, mat, { pos, rot, segments: opts.segments ?? 10, edge: false });
  m.castShadow = true;
  m.receiveShadow = true;
  addEdges(m, { threshold: 55, color: COLORS.ink, opacity: 0.45 });
  if (opts.hull !== false) outlineHull(m, { scale: 1.05, color: COLORS.ink });
  g.add(m);
  return m;
}

function rustBlob(g, rng, pos, size = 0.045) {
  const b = sphere(size, toon(rng() < 0.5 ? COLORS.rust : COLORS.rustDeep), {
    pos,
    scale: [1, 0.75 + rng() * 0.4, 0.9 + rng() * 0.3],
    ws: 7,
    hs: 5,
  });
  b.castShadow = false;
  g.add(b);
}

function buildRackFrame(root, rng) {
  const f = group('rack-frame', root);
  const x0 = NET_RACK.xMin + 0.12; // -6.03
  const x1 = NET_RACK.xMax - 0.12; // -2.97
  const zC = NET_RACK.z;
  const H = NET_RACK.height;
  const foot = 0.42; // A-frame half spread
  const iron = toon(COLORS.ironSoft);
  const ironDark = toon(COLORS.iron);
  const rust = toon(COLORS.rust);
  const rustDeep = toon(COLORS.rustDeep);

  const legLenFull = Math.hypot(foot, H);
  const legLen = legLenFull - 0.095; // keep inked ends above the foot plates
  const legAng = Math.atan2(foot, H);

  for (const x of [x0, x1]) {
    for (const s of [-1, 1]) {
      // splayed legs
      const leg = pipe(f, 0.03, legLen, s < 0 ? rust : iron, [x, H / 2 + 0.02, zC + s * foot * 0.5], [-s * legAng, 0, 0], { rBot: 0.036 });
      // rust sleeve near the foot
      const sy = 0.32 + rng() * 0.25;
      const t = sy / H;
      const sleeve = cyl(0.039, 0.041, 0.15 + rng() * 0.12, toon(rng() < 0.5 ? COLORS.rustDeep : COLORS.rust), {
        pos: [x, sy, zC + s * (foot * (1 - t))],
        rot: [s * legAng, 0, 0],
        segments: 10,
      });
      sleeve.castShadow = false;
      f.add(sleeve);
      // bolted foot plate
      const plate = rbox(0.15, 0.03, 0.17, ironDark, { radius: 0.012, radiusSegments: 1, pos: [x, 0.015, zC + s * (foot + 0.012)], cast: true });
      addEdges(plate, EDGE);
      f.add(plate);
      for (const bz of [-0.05, 0.05]) {
        const bolt = cyl(0.018, 0.02, 0.024, metal(0x56676d, { roughness: 0.55, metalness: 0.5 }), {
          pos: [x, 0.04, zC + s * (foot + 0.012) + bz],
          segments: 6,
        });
        bolt.castShadow = false;
        f.add(bolt);
      }
      // knee joint bolt
      const knee = sphere(0.045, rustDeep, { pos: [x, H, zC + s * 0.025], ws: 8, hs: 6 });
      knee.castShadow = false;
      f.add(knee);
      // diagonal brace: from this leg low point up to the other leg
      const pA = [x, 0.28, zC + s * (foot * (1 - 0.28 / H))];
      const pB = [x, 1.48, zC - s * (foot * (1 - 1.48 / H))];
      const mid = [(pA[0] + pB[0]) / 2, (pA[1] + pB[1]) / 2, (pA[2] + pB[2]) / 2];
      const dl = Math.hypot(pB[1] - pA[1], pB[2] - pA[2]);
      const ang = Math.atan2(pB[2] - pA[2], pB[1] - pA[1]);
      const brace = pipe(f, 0.018, dl, s < 0 ? ironDark : rust, mid, [-ang, 0, 0], { hull: false });
      brace.castShadow = false;
    }
    // cross tie between the two legs of the A-frame (front side visible)
    const zAt = (y) => zC + foot * (1 - y / H);
    const tie = pipe(f, 0.02, foot * 2 * (1 - 1.02 / H), ironDark, [x, 1.02, zC], [Math.PI / 2, 0, 0], { hull: false });
    tie.castShadow = false;
    // apex clamp
    const clamp = cyl(0.055, 0.055, 0.09, rustDeep, { pos: [x, H + 0.005, zC], rot: [0, 0, Math.PI / 2], segments: 10 });
    clamp.castShadow = true;
    outlineHull(clamp, { scale: 1.06, color: COLORS.ink });
    f.add(clamp);
  }

  // top horizontal bar
  const topLen = NET_RACK.xMax - NET_RACK.xMin;
  pipe(f, BAR_R, topLen, iron, [(x0 + x1) / 2, H + 0.005, zC], [0, 0, Math.PI / 2], { segments: 12 });

  // front side bars at two heights (the rustiest pipes) + one back brace bar
  const sideHeights = [1.55, 1.06];
  for (const y of sideHeights) {
    const z = zC + foot * (1 - y / H);
    pipe(f, 0.021, topLen - 0.1, rust, [(x0 + x1) / 2, y, z], [0, 0, Math.PI / 2], { hull: false, segments: 9 });
  }
  // back rails
  for (const y of [1.6, 0.95]) {
    const z = zC - foot * (1 - y / H);
    pipe(f, 0.019, topLen - 0.14, ironDark, [(x0 + x1) / 2, y, z], [0, 0, Math.PI / 2], { hull: false, segments: 8 });
  }
  // long diagonal brace across the back
  {
    const a = [x0 + 0.15, 0.35, zC - foot * (1 - 0.35 / H)];
    const b = [x1 - 0.15, 1.86, zC - foot * (1 - 1.86 / H)];
    const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = dir.length();
    const m = pipe(f, 0.017, len, rustDeep, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [0, 0, 0], { hull: false });
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    m.castShadow = false;
  }

  // rust patches / flakes stuck to the joints
  const rustSpots = [
    [x0, 1.55, zC + foot * (1 - 1.55 / H) + 0.02, 0.04],
    [x1, 1.06, zC + foot * (1 - 1.06 / H) + 0.02, 0.045],
    [x0 + 0.5, 1.55, zC + foot * (1 - 1.55 / H) + 0.018, 0.03],
    [x1 - 0.8, 1.06, zC + foot * (1 - 1.06 / H) + 0.016, 0.032],
    [x0 + 0.02, 1.1, zC + foot * (1 - 1.1 / H) + 0.02, 0.038],
    [x1, 0.62, zC + foot * (1 - 0.62 / H), 0.036],
    [x0 + 1.4, H + 0.03, zC + 0.01, 0.034],
  ];
  for (const [px, py, pz, s] of rustSpots) rustBlob(f, rng, [px, py, pz], s);

  // little hanging hooks on the front bar
  for (const hx of [-5.5, -4.2, -3.3]) {
    const y = 1.55;
    const z = zC + foot * (1 - y / H) + 0.035;
    const hook = torus(0.035, 0.009, iron, { pos: [hx, y - 0.035, z], rot: [0, 0.2, 0], rs: 5, ts: 12, arc: Math.PI * 1.35 });
    hook.castShadow = false;
    f.add(hook);
  }
  // foot plate on top bar ends
  return f;
}

// ---------------------------------------------------------------------------
// Draped net (animated subdivided sheet draped over the top bar)
// ---------------------------------------------------------------------------
let _drapeSeed = 1;
function buildDrape(root, updaters, opts) {
  const {
    x0,
    x1,
    dropFront = 1.35,
    dropBack = 0.42,
    barY = NET_RACK.height + 0.005,
    barZ = NET_RACK.z,
    rb = BAR_R + 0.012,
    zOff = 0,
    phase = 0,
    folds = 2.2,
    colors,
    seed = _drapeSeed++,
    repeat = 0.56,
  } = opts;
  const nS = 26;
  const frontRows = 14;
  const arcRows = 7;
  const backRows = 8;

  const rowDescr = [];
  for (let i = 0; i <= frontRows; i++) rowDescr.push({ seg: 'front', v: i / frontRows });
  for (let i = 1; i <= arcRows; i++) rowDescr.push({ seg: 'arc', a: (i / arcRows) * Math.PI });
  for (let i = 1; i <= backRows; i++) rowDescr.push({ seg: 'back', v: 1 - i / backRows });
  const nR = rowDescr.length;
  const nV = (nS + 1) * nR;

  const pos = new Float32Array(nV * 3);
  const uv = new Float32Array(nV * 2);
  const baseX = new Float32Array(nV);
  const baseY = new Float32Array(nV);
  const baseZ = new Float32Array(nV);
  const sArr = new Float32Array(nV);
  const sway = new Float32Array(nV);
  const idx = [];

  const sFoldK = 1 + seed * 0.37;
  const width = x1 - x0;
  for (let r = 0; r < nR; r++) {
    const rd = rowDescr[r];
    for (let i = 0; i <= nS; i++) {
      const s = i / nS;
      const k = r * (nS + 1) + i;
      const x = x0 + s * width;
      // scalloped bottom-edge drop length along the bar
      const dropF = dropFront * (0.84 + 0.16 * Math.sin(s * Math.PI * folds + phase * 0.8 + sFoldK)) * (0.95 + 0.05 * Math.sin(s * 17.3 + seed));
      const dropB = dropBack * (0.85 + 0.15 * Math.sin(s * Math.PI * 1.6 + seed));
      let y = 0;
      let z = 0;
      let path = 0;
      let sw = 0;
      if (rd.seg === 'front') {
        const v = rd.v; // 0 bottom -> 1 top
        const grow = Math.pow(1 - v, 0.72);
        const fold = 0.062 * Math.sin(s * Math.PI * 5.3 + phase + seed * 0.6 + (1 - v) * 0.9) + 0.03 * Math.sin(s * Math.PI * 11.9 + seed * 1.9 + (1 - v) * 1.7);
        y = barY - dropF * (1 - v);
        z = barZ + zOff + rb + 0.01 + grow * (0.035 + fold);
        path = (1 - v) * dropF;
        sw = Math.pow(1 - v, 0.85);
      } else if (rd.seg === 'arc') {
        const a = rd.a;
        y = barY + Math.sin(a) * rb;
        z = barZ + zOff + Math.cos(a) * rb;
        path = dropF + a * rb;
        sw = 0;
      } else {
        const v = rd.v; // 1 top -> 0 bottom
        const grow = Math.pow(1 - v, 0.72);
        const fold = 0.05 * Math.sin(s * Math.PI * 4.7 + seed + (1 - v) * 0.8) + 0.022 * Math.sin(s * Math.PI * 10.3 + phase);
        y = barY - dropB * (1 - v);
        z = barZ + zOff - rb - 0.012 - grow * (0.028 + Math.abs(fold) * 0.8 + fold * 0.4);
        path = dropF + Math.PI * rb + (1 - v) * dropB;
        sw = Math.pow(1 - v, 0.85) * 0.7;
      }
      pos[k * 3] = baseX[k] = x;
      pos[k * 3 + 1] = baseY[k] = y;
      pos[k * 3 + 2] = baseZ[k] = z;
      uv[k * 2] = (s * width) / repeat;
      uv[k * 2 + 1] = path / repeat;
      sArr[k] = s;
      sway[k] = sw;
    }
  }
  for (let r = 0; r < nR - 1; r++) {
    for (let i = 0; i < nS; i++) {
      const a = r * (nS + 1) + i;
      const b = a + 1;
      const c = a + (nS + 1);
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3((x0 + x1) / 2, 1.3, barZ + 0.1), 2.6);

  const tex = netTexture(colors[0], colors[1], colors[2], 100 + seed, { cell: 58, miss: 0.08 });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  const mat = new THREE.MeshToonMaterial({
    map: tex,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    gradientMap: toonRamp(),
    color: 0xffffff,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = `draped-net-${seed}`;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = 1;
  root.add(mesh);

  const posAttr = geo.attributes.position;
  updaters.push((t) => {
    const w = ATMOS.wind || 1;
    const amp = 0.042 + 0.064 * w;
    const k1 = 1.75 * w;
    const k2 = 2.9 * w;
    for (let k = 0; k < nV; k++) {
      const sw = sway[k];
      if (sw === 0) continue;
      const s = sArr[k];
      const dz =
        amp * sw * (0.72 * Math.sin(t * k1 + s * 5.4 + phase) + 0.36 * Math.sin(t * k2 - s * 9.3 + phase * 1.6 + k * 0.011));
      const dx = amp * 0.32 * sw * Math.sin(t * 1.35 * w + s * 3.3 + phase * 0.7);
      const dy = amp * 0.1 * sw * Math.cos(t * k1 + s * 4.1 + phase);
      posAttr.setXYZ(k, baseX[k] + dx, baseY[k] + dy, baseZ[k] + dz);
    }
    posAttr.needsUpdate = true;
    geo.computeVertexNormals();
  });
  return mesh;
}

// ---------------------------------------------------------------------------
// float garland strung across the front of the rack
// ---------------------------------------------------------------------------
function buildGarland(root, updaters, rng) {
  const pivot = group('float-garland', root);
  const ax = NET_RACK.xMin + 0.12; // left anchor
  const bx = NET_RACK.xMax - 0.12;
  const y0 = NET_RACK.height - 0.1;
  const z0 = NET_RACK.z + 0.19;
  const sag = 0.4;
  const L = bx - ax;
  pivot.position.set(ax, y0, z0);
  const pathAt = (u) => new THREE.Vector3(u * L, -sag * 4 * u * (1 - u), Math.sin(u * Math.PI) * 0.06);

  // rope
  const pts = [];
  for (let i = 0; i <= 18; i++) pts.push(pathAt(i / 18));
  const curve = new THREE.CatmullRomCurve3(pts);
  const ropeMat = toon(0xf0dfbf);
  const rope = new THREE.Mesh(new THREE.TubeGeometry(curve, 44, 0.011, 6, false), ropeMat);
  rope.castShadow = false;
  pivot.add(rope);

  // floats
  const floatCols = [0xffe8b4, 0xff7b4d, 0x3c9c9b, 0xffe8b4, 0xef6558, 0x3c9c9b, 0xffe8b4, 0xff7b4d, 0xffe8b4, 0x4da88f, 0xff7b4d, 0xffe8b4];
  const nF = 12;
  for (let i = 0; i < nF; i++) {
    const u = (i + 0.7) / (nF + 0.4);
    const p = pathAt(u);
    const r = 0.04 + rng() * 0.016;
    const col = floatCols[i % floatCols.length];
    const fl = sphere(r, toon(col), { pos: [p.x, p.y - 0.052, p.z], scale: [1, 1.28, 1], ws: 12, hs: 9 });
    fl.castShadow = true;
    outlineHull(fl, { scale: 1.1, color: COLORS.ink });
    pivot.add(fl);
    // highlight ring / stripe
    const stripe = torus(r * 0.86, r * 0.13, toon(i % 3 === 0 ? 0xffffff : 0xfff3da), {
      pos: [p.x, p.y - 0.062, p.z],
      rot: [Math.PI / 2, 0, 0],
      rs: 5,
      ts: 12,
    });
    stripe.castShadow = false;
    pivot.add(stripe);
    // thread knot above
    const knot = sphere(0.016, toon(COLORS.rope), { pos: [p.x, p.y - 0.004, p.z], ws: 6, hs: 4 });
    knot.castShadow = false;
    pivot.add(knot);
    // tassel below
    const tasselCol = i % 2 ? 0xff7b4d : 0xf0dfbf;
    const tassel = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.085, 7), toon(tasselCol));
    tassel.position.set(p.x, p.y - 0.052 - r * 1.28 - 0.035, p.z);
    tassel.castShadow = false;
    pivot.add(tassel);
    const cord = cyl(0.005, 0.005, 0.04, toon(COLORS.cream), { pos: [p.x, p.y - 0.052 - r * 1.28 - 0.0, p.z], segments: 5 });
    cord.castShadow = false;
    pivot.add(cord);
  }
  // small wooden/glass float buoy hanging near the centre
  {
    const p = pathAt(0.5);
    const buoy = sphere(0.085, new THREE.MeshPhysicalMaterial({ color: 0x4fa9a6, roughness: 0.25, metalness: 0.05, clearcoat: 0.7, clearcoatRoughness: 0.2 }), {
      pos: [p.x + 0.04, p.y - 0.17, p.z + 0.02],
      scale: [1, 1.15, 1],
      ws: 16,
      hs: 12,
    });
    buoy.castShadow = true;
    pivot.add(buoy);
    outlineHull(buoy, { scale: 1.07, color: COLORS.ink });
    const w = torus(0.06, 0.012, toon(0xfff0d4), { pos: [p.x + 0.04, p.y - 0.17, p.z + 0.02], rot: [Math.PI / 2, 0, 0], rs: 5, ts: 14 });
    w.castShadow = false;
    pivot.add(w);
    const hanger = cyl(0.006, 0.006, 0.12, toon(COLORS.rope), { pos: [p.x + 0.04, p.y - 0.07, p.z + 0.02], segments: 5 });
    pivot.add(hanger);
  }

  // gentle sway of the whole garland
  updaters.push((t) => {
    const w = ATMOS.wind || 1;
    pivot.rotation.x = (0.035 + 0.055 * w) * Math.sin(t * 1.45 * w + 0.6) + 0.02 * Math.sin(t * 2.6 * w + 1.3);
    pivot.rotation.z = 0.012 * Math.sin(t * 0.9 * w + 0.2);
  });
  return pivot;
}

export function buildNetRack(parent, updaters) {
  const root = group('net-rack', parent);
  const rng = mulberry32(4242);
  buildRackFrame(root, rng);

  // three fishing nets draped over the top bar, layered front-to-back
  buildDrape(root, updaters, {
    x0: -6.0,
    x1: -4.66,
    dropFront: 1.46,
    dropBack: 0.5,
    zOff: 0.0,
    phase: 0.2,
    folds: 2.4,
    colors: ['#2f8f8a', '#155560', '#97e2d6'],
    seed: 1,
  });
  buildDrape(root, updaters, {
    x0: -4.84,
    x1: -3.94,
    dropFront: 1.08,
    dropBack: 0.62,
    zOff: 0.03,
    phase: 1.9,
    folds: 2.0,
    colors: ['#4da88f', '#1f665f', '#b6eecb'],
    seed: 2,
  });
  buildDrape(root, updaters, {
    x0: -4.06,
    x1: -2.92,
    dropFront: 1.52,
    dropBack: 0.46,
    zOff: 0.055,
    phase: 3.4,
    folds: 2.6,
    colors: ['#ead9ac', '#a2865a', '#fff7dd'],
    seed: 3,
  });

  buildGarland(root, updaters, rng);
  return root;
}
