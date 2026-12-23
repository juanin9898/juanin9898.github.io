// 潮見港 · TWO silver-grey instrument hard cases lying on the quay (key story beat: "人刚离开的痕迹")
import * as THREE from 'three';
import { COLORS, CASES } from '../core/constants.js';
import {
  toon,
  metal,
  rbox,
  box,
  cyl,
  sphere,
  group,
  addEdges,
  mulberry32,
  clamp,
  TAU,
} from '../core/utils.js';
import { caseTopTexture } from './props_textures.js';

// ---------------------------------------------------------------------------
// silhouette profiles: [u along case (0 tail -> 1 headstock), half-width fraction 0..1, centre shift fraction]
// ---------------------------------------------------------------------------
const GUITAR_PROFILE = [
  [0.0, 0.0, 0],
  [0.006, 0.22, 0],
  [0.022, 0.44, 0],
  [0.052, 0.65, 0],
  [0.098, 0.845, 0],
  [0.16, 0.965, 0],
  [0.24, 1.0, 0],
  [0.32, 0.945, 0],
  [0.39, 0.82, 0],
  [0.45, 0.675, 0],
  [0.505, 0.6, 0],
  [0.56, 0.635, 0],
  [0.625, 0.74, 0],
  [0.69, 0.795, 0],
  [0.75, 0.78, 0],
  [0.805, 0.69, 0],
  [0.85, 0.53, 0],
  [0.885, 0.39, 0],
  [0.915, 0.345, 0],
  [0.95, 0.345, 0],
  [0.98, 0.32, 0],
  [0.993, 0.235, 0],
  [1.0, 0.0, 0],
];

// bass: fuller, more rectangular lower bout, offset waist, longer squared headstock
const BASS_PROFILE = [
  [0.0, 0.0, 0],
  [0.007, 0.25, 0],
  [0.025, 0.5, 0],
  [0.055, 0.74, 0],
  [0.105, 0.9, 0],
  [0.17, 0.985, -0.02],
  [0.25, 1.0, -0.035],
  [0.34, 0.985, -0.035],
  [0.42, 0.93, -0.02],
  [0.475, 0.82, 0.03],
  [0.518, 0.665, 0.085],
  [0.558, 0.62, 0.095],
  [0.6, 0.69, 0.075],
  [0.66, 0.78, 0.03],
  [0.72, 0.805, 0],
  [0.78, 0.745, 0],
  [0.835, 0.59, 0],
  [0.875, 0.44, 0],
  [0.905, 0.365, 0],
  [0.945, 0.365, 0],
  [0.975, 0.34, 0],
  [0.992, 0.25, 0],
  [1.0, 0.0, 0],
];

/** Monotone cubic (PCHIP) interpolant through (xs, ys). */
function pchip(xs, ys) {
  const n = xs.length;
  const h = new Array(n - 1);
  const d = new Array(n - 1);
  for (let i = 0; i < n - 1; i++) {
    h[i] = xs[i + 1] - xs[i];
    d[i] = (ys[i + 1] - ys[i]) / h[i];
  }
  const m = new Array(n).fill(0);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) m[i] = 0;
    else {
      const w1 = 2 * h[i] + h[i - 1];
      const w2 = h[i] + 2 * h[i - 1];
      m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let lo = 0;
    let hi = n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (xs[mid] <= x) lo = mid;
      else hi = mid;
    }
    const t = (x - xs[lo]) / h[lo];
    const t2 = t * t;
    const t3 = t2 * t;
    const h00 = 2 * t3 - 3 * t2 + 1;
    const h10 = t3 - 2 * t2 + t;
    const h01 = -2 * t3 + 3 * t2;
    const h11 = t3 - t2;
    return h00 * ys[lo] + h10 * h[lo] * m[lo] + h01 * ys[lo + 1] + h11 * h[lo] * m[lo + 1];
  };
}

let _dropGeo = null;
let _dropMat = null;
function dropAssets() {
  if (!_dropGeo) _dropGeo = new THREE.SphereGeometry(1, 8, 6);
  if (!_dropMat) {
    _dropMat = new THREE.MeshPhysicalMaterial({
      color: 0xf6feff,
      roughness: 0.03,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      transparent: true,
      opacity: 0.92,
      emissive: 0xa8dfe8,
      emissiveIntensity: 0.32,
    });
  }
  return { geo: _dropGeo, mat: _dropMat };
}

function buildCase(spec, seed) {
  const { kind, w: targetW, h: targetH, d: targetD } = spec;
  const rng = mulberry32(seed);
  const bass = kind === 'bass';
  const bs = 0.03; // bevel size (expands plan outline)
  const bt = 0.032; // bevel thickness (top & bottom)
  const L = targetW - 2 * bs;
  const W2 = targetD / 2 - bs;
  const depth = targetH - 2 * bt;
  const ctrl = bass ? BASS_PROFILE : GUITAR_PROFILE;
  const us = ctrl.map((c) => c[0]);
  const hwFn = pchip(us, ctrl.map((c) => c[1]));
  const shFn = pchip(us, ctrl.map((c) => c[2]));
  const N = 84;

  const prof = (u) => {
    const uu = clamp(u, 0, 1);
    return { hw: Math.max(0, hwFn(uu)) * W2, sh: shFn(uu) * W2 };
  };
  const top = [];
  const bot = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const x = -L / 2 + u * L;
    const p = prof(u);
    top.push([x, p.sh + p.hw]);
    bot.push([x, p.sh - p.hw]);
  }
  top[0][1] = 0;
  bot[0][1] = 0;
  top[N][1] = 0;
  bot[N][1] = 0;

  const root = group(`instrument-case-${kind}`);

  // ---- shell: extruded rounded silhouette, laid flat on its back ----
  const shape = new THREE.Shape();
  shape.moveTo(top[0][0], top[0][1]);
  for (let i = 1; i <= N; i++) shape.lineTo(top[i][0], top[i][1]);
  for (let i = N; i >= 0; i--) shape.lineTo(bot[i][0], bot[i][1]);
  shape.closePath();

  const shellGeo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bt,
    bevelSize: bs,
    bevelSegments: 4,
    curveSegments: 1,
    steps: 1,
  });
  shellGeo.computeVertexNormals();
  const shellMat = new THREE.MeshPhysicalMaterial({
    color: 0xd7dee1,
    metalness: 0.26,
    roughness: 0.32,
    clearcoat: 0.65,
    clearcoatRoughness: 0.2,
    envMapIntensity: 1.2,
  });
  const shell = new THREE.Mesh(shellGeo, shellMat);
  shell.name = 'case-shell';
  shell.rotation.x = -Math.PI / 2;
  shell.position.y = bt;
  shell.castShadow = true;
  shell.receiveShadow = true;
  root.add(shell);
  addEdges(shell, { threshold: 42, color: COLORS.ink, opacity: 0.62 });

  // ---- brushed-silver top graphic following the lid silhouette ----
  const inset = 0.935;
  const overShape = new THREE.Shape();
  const ot = top.map((p) => [p[0] * inset, p[1] * inset]);
  const ob = bot.map((p) => [p[0] * inset, p[1] * inset]);
  overShape.moveTo(ot[0][0], ot[0][1]);
  for (let i = 1; i <= N; i++) overShape.lineTo(ot[i][0], ot[i][1]);
  for (let i = N; i >= 0; i--) overShape.lineTo(ob[i][0], ob[i][1]);
  overShape.closePath();
  const overGeo = new THREE.ShapeGeometry(overShape, 1);
  {
    overGeo.computeBoundingBox();
    const bb = overGeo.boundingBox;
    const pa = overGeo.attributes.position;
    const uv = new Float32Array(pa.count * 2);
    for (let i = 0; i < pa.count; i++) {
      uv[i * 2] = (pa.getX(i) - bb.min.x) / (bb.max.x - bb.min.x);
      uv[i * 2 + 1] = (pa.getY(i) - bb.min.y) / (bb.max.y - bb.min.y);
    }
    overGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
  const topMat = new THREE.MeshPhysicalMaterial({
    map: caseTopTexture(bass ? 'bass' : 'guitar'),
    metalness: 0.28,
    roughness: 0.3,
    clearcoat: 0.55,
    clearcoatRoughness: 0.2,
    envMapIntensity: 1.1,
  });
  const overlay = new THREE.Mesh(overGeo, topMat);
  overlay.name = 'case-lid-graphic';
  overlay.rotation.x = -Math.PI / 2;
  overlay.position.y = targetH + 0.0035;
  overlay.castShadow = false;
  overlay.receiveShadow = false;
  root.add(overlay);

  // ---- crisp ink outline loops hugging the outer top & bottom rims ----
  {
    const contour = [];
    for (let i = 0; i < N; i++) contour.push(top[i]);
    for (let i = N - 1; i >= 1; i--) contour.push(bot[i]);
    const nc = contour.length;
    const off = [];
    for (let i = 0; i < nc; i++) {
      const a = contour[(i - 1 + nc) % nc];
      const b = contour[(i + 1) % nc];
      const tx = b[0] - a[0];
      const ty = b[1] - a[1];
      const tl = Math.hypot(tx, ty) || 1;
      const nx = -ty / tl;
      const ny = tx / tl;
      const d0 = bs * 0.96;
      off.push([contour[i][0] + nx * d0, contour[i][1] + ny * d0]);
    }
    const inkLine = new THREE.LineBasicMaterial({ color: COLORS.ink, transparent: true, opacity: 0.72, toneMapped: false });
    const inkLineSoft = new THREE.LineBasicMaterial({ color: COLORS.ink, transparent: true, opacity: 0.45, toneMapped: false });
    const topLoop = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(off.map(([x, y]) => new THREE.Vector3(x, targetH + 0.0015, -y))),
      inkLine
    );
    topLoop.renderOrder = 2;
    root.add(topLoop);
    const botLoop = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(off.map(([x, y]) => new THREE.Vector3(x, 0.0035, -y))),
      inkLineSoft
    );
    botLoop.renderOrder = 2;
    root.add(botLoop);
  }

  // ---- dark ink lid seam looping the side wall ----
  {
    const pts = [];
    const scl = 1.012;
    const yy = targetH * 0.56;
    for (let i = 0; i <= N; i++) pts.push(new THREE.Vector3(top[i][0] * scl, yy, -top[i][1] * scl));
    for (let i = N; i >= 0; i--) pts.push(new THREE.Vector3(bot[i][0] * scl, yy, -bot[i][1] * scl));
    const seamGeo = new THREE.BufferGeometry().setFromPoints(pts);
    const seam = new THREE.LineLoop(seamGeo, new THREE.LineBasicMaterial({ color: COLORS.ink, toneMapped: false }));
    seam.name = 'case-seam';
    seam.renderOrder = 2;
    root.add(seam);
    // lighter second seam (valance ridge) just above
    const pts2 = pts.map((p) => new THREE.Vector3(p.x * 1.002, yy + 0.032, p.z * 1.002));
    const seam2 = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(pts2),
      new THREE.LineBasicMaterial({ color: 0x5d7f8c, transparent: true, opacity: 0.55, toneMapped: false })
    );
    seam2.renderOrder = 2;
    root.add(seam2);
  }

  // side-wall helpers
  const profAtX = (x) => prof((x + L / 2) / L);
  const frontWallZ = (x) => {
    const p = profAtX(x);
    return p.hw - p.sh; // +Z near side
  };
  const backWallZ = (x) => {
    const p = profAtX(x);
    return -(p.hw + p.sh); // -Z far side
  };

  // ---- latches along the front (+Z) edge ----
  const brass = metal(COLORS.brass, { roughness: 0.3, metalness: 0.82 });
  const steel = metal(0xc3ced2, { roughness: 0.28, metalness: 0.8 });
  const latchXs = bass ? [-0.37, 0.27, 0.47] : [-0.33, 0.22, 0.43];
  latchXs.forEach((lx, i) => {
    const zW = frontWallZ(lx);
    const mat = i === 1 ? steel : brass;
    const lg = group('latch', root);
    lg.position.set(lx, 0, zW);
    // base plate on the side wall
    const base = rbox(0.095, 0.12, 0.03, mat, { radius: 0.012, radiusSegments: 2, pos: [0, targetH * 0.6, 0.012], cast: true });
    addEdges(base, { threshold: 42, color: COLORS.ink, opacity: 0.55 });
    lg.add(base);
    // draw-bolt lever
    const lever = rbox(0.07, 0.095, 0.028, i === 1 ? brass : steel, { radius: 0.012, radiusSegments: 2, pos: [0, targetH * 0.58, 0.032], cast: true });
    addEdges(lever, { threshold: 42, color: COLORS.ink, opacity: 0.55 });
    lg.add(lever);
    // hook tab reaching over the lid edge
    const tab = rbox(0.078, 0.026, 0.085, mat, {
      radius: 0.011,
      radiusSegments: 2,
      pos: [0, targetH + 0.01, 0.032 + bs - 0.045],
      cast: true,
    });
    addEdges(tab, { threshold: 42, color: COLORS.ink, opacity: 0.55 });
    lg.add(tab);
    // keyhole / rivet
    const rivet = cyl(0.016, 0.016, 0.016, toon(0x31454d), { pos: [0, targetH * 0.6 - 0.035, 0.05], rot: [Math.PI / 2, 0, 0], segments: 10 });
    rivet.castShadow = false;
    lg.add(rivet);
    for (const sy of [-0.042, 0.042]) {
      const rv = sphere(0.011, toon(0x50646c), { pos: [-0.032, targetH * 0.6 + sy, 0.03], ws: 6, hs: 5 });
      rv.castShadow = false;
      lg.add(rv);
    }
  });

  // ---- hinges on the back (-Z) edge ----
  const hingeXs = bass ? [-0.37, 0.27, 0.47] : [-0.33, 0.22, 0.43];
  for (const hx of hingeXs) {
    const zW = backWallZ(hx);
    const h = rbox(0.1, 0.065, 0.03, steel, { radius: 0.012, radiusSegments: 2, pos: [hx, targetH * 0.6, zW - 0.01], cast: true });
    addEdges(h, { threshold: 42, color: COLORS.ink, opacity: 0.55 });
    root.add(h);
    const pin = cyl(0.014, 0.014, 0.11, toon(0x5d7178), { pos: [hx, targetH * 0.6, zW - 0.026], rot: [0, 0, Math.PI / 2], segments: 8 });
    pin.castShadow = false;
    root.add(pin);
  }

  // ---- side carry handle at the waist (front) ----
  {
    const hx = bass ? 0.02 : -0.01;
    const zW = frontWallZ(hx);
    const yH = targetH * 0.44;
    for (const s of [-1, 1]) {
      const br = rbox(0.05, 0.085, 0.075, steel, {
        radius: 0.014,
        radiusSegments: 2,
        pos: [hx + s * 0.105, yH, zW + 0.03],
        cast: true,
      });
      addEdges(br, { threshold: 42, color: COLORS.ink, opacity: 0.55 });
      root.add(br);
    }
    const grip = rbox(0.26, 0.062, 0.05, toon(0x2f444d), {
      radius: 0.024,
      radiusSegments: 3,
      pos: [hx, yH + 0.018, zW + 0.098],
      cast: true,
    });
    addEdges(grip, { threshold: 42, color: COLORS.ink, opacity: 0.55 });
    root.add(grip);
    // inner highlight strip on the grip
    const gl = rbox(0.17, 0.014, 0.052, toon(0x4d6872), { radius: 0.006, radiusSegments: 1, pos: [hx, yH + 0.036, zW + 0.098] });
    gl.castShadow = false;
    gl.userData.noEdge = true;
    root.add(gl);
  }

  // ---- rubber corner bumpers ----
  const rubber = toon(0x34474f);
  const bumperU = [0.2, 0.795];
  for (const u of bumperU) {
    const x = -L / 2 + u * L;
    const p = profAtX(x);
    for (const side of [1, -1]) {
      const zW = side > 0 ? p.hw - p.sh : -(p.hw + p.sh);
      const b = rbox(0.125, 0.075, 0.06, rubber, {
        radius: 0.024,
        radiusSegments: 2,
        pos: [x, targetH * 0.5, zW + side * 0.016],
        cast: true,
      });
      addEdges(b, { threshold: 42, color: COLORS.ink, opacity: 0.55 });
      root.add(b);
    }
  }
  // tail + headstock end caps
  const tailCap = rbox(0.085, 0.08, 0.2, rubber, { radius: 0.03, radiusSegments: 2, pos: [-L / 2 - 0.004, targetH * 0.5, 0], cast: true });
  addEdges(tailCap, { threshold: 42, color: COLORS.ink, opacity: 0.55 });
  root.add(tailCap);
  const headCap = rbox(0.075, 0.075, 0.13, rubber, { radius: 0.028, radiusSegments: 2, pos: [L / 2 - 0.004, targetH * 0.5, 0], cast: true });
  addEdges(headCap, { threshold: 42, color: COLORS.ink, opacity: 0.55 });
  root.add(headCap);

  // ---- rain beads beading on the brushed lid (instanced) + 3 fat drops on the front wall ----
  const { geo: dg, mat: dm } = dropAssets();
  const nDrops = bass ? 34 : 30;
  const dropIM = new THREE.InstancedMesh(dg, dm, nDrops + 3);
  const _v = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _s = new THREE.Vector3();
  const _m = new THREE.Matrix4();
  for (let i = 0; i < nDrops; i++) {
    const u = 0.07 + rng() * 0.86;
    const p = prof(u);
    const lat = (rng() * 2 - 1) * 0.8 * p.hw;
    const x = -L / 2 + u * L;
    const z = -(p.sh + lat);
    const s = 0.006 + rng() * 0.0095;
    const streak = rng() < 0.25;
    _m.compose(_v.set(x, targetH + 0.006 + s * 0.55, z), _q.identity(), _s.set(s * (streak ? 0.8 : 1.15), s * 0.72, s * (streak ? 2.3 : 1.45)));
    dropIM.setMatrixAt(i, _m);
  }
  for (let i = 0; i < 3; i++) {
    const x = (bass ? -0.25 : -0.2) + i * 0.17;
    const zW = frontWallZ(x);
    const s = 0.009 + rng() * 0.005;
    _m.compose(_v.set(x, targetH * (0.42 + rng() * 0.22), zW + 0.008), _q.identity(), _s.set(s, s * 1.5, s * 0.7));
    dropIM.setMatrixAt(nDrops + i, _m);
  }
  dropIM.instanceMatrix.needsUpdate = true;
  dropIM.castShadow = false;
  dropIM.receiveShadow = false;
  dropIM.frustumCulled = false;
  dropIM.name = 'case-rain-beads';
  root.add(dropIM);

  return root;
}

export function buildCases(parent) {
  const root = group('instrument-cases', parent);
  const caseList = [];
  CASES.forEach((c, i) => {
    const g = buildCase(c, 9000 + i * 77);
    g.position.set(c.x, 0, c.z);
    g.rotation.y = c.yaw;
    g.userData.caseIndex = i;
    root.add(g);
    caseList.push(g);
  });
  return root;
}
