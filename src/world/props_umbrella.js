// 潮見港 · open transparent vinyl umbrella resting on the quay by the steps & lamp L0
import * as THREE from 'three';
import { COLORS, UMBRELLA, ATMOS } from '../core/constants.js';
import {
  toon,
  metal,
  flat,
  rbox,
  box,
  cyl,
  sphere,
  torus,
  group,
  addEdges,
  outlineHull,
  mulberry32,
  clamp,
  TAU,
} from '../core/utils.js';
import { umbrellaFilmTexture } from './props_textures.js';
import { mergeParts } from './props_merge.js';

const R = 0.57; // canopy radius
const Hc = 0.24; // dome height
const PW = 1.86; // dome profile exponent
const N_PANELS = 8;
const SUB = 6; // radial columns per panel
const N_A = N_PANELS * SUB; // 48 angular columns
const N_R = 9; // radial rings (rho = 0..1)

/** Surface point + outward normal on the canopy dome. theta measured in XZ plane (x=cos, z=sin). */
function surf(theta, rho) {
  const r = rho * R;
  const f = -Hc * Math.pow(rho, PW);
  const fp = (-Hc * PW * Math.pow(Math.max(rho, 1e-4), PW - 1)) / R;
  const nx = -fp * Math.cos(theta);
  const ny = 1;
  const nz = -fp * Math.sin(theta);
  const nl = Math.hypot(nx, ny, nz);
  return {
    x: r * Math.cos(theta),
    y: f,
    z: r * Math.sin(theta),
    nx: nx / nl,
    ny: ny / nl,
    nz: nz / nl,
    slope: Math.atan(-fp),
  };
}

export function buildUmbrella(parent, updaters) {
  const rng = mulberry32(20260411);
  const root = group('vinyl-umbrella', parent);
  root.position.set(UMBRELLA.x, 0, UMBRELLA.z);
  root.rotation.y = UMBRELLA.yaw;

  const inner = group('umbrella-inner', root);
  // Tilt: top leans toward local -X of `inner`; world down-slope direction = (-0.30, +0.954)
  // (rim rests on the quay, handle + low rim both touch ground, lamp pole stays outside canopy).
  const TILT = 0.88;
  const downSlopeYaw = Math.atan2(-0.954, -0.30); // maps local +X -> (-0.30, 0, +0.954)
  inner.rotation.set(0, downSlopeYaw - UMBRELLA.yaw, -TILT, 'YXZ');

  // nudge 5 cm up-slope (away from lamp L0) so the rim rests clear of the lamp base plinth
  inner.position.set(0.0377, 0, -0.0328);

  const inkMat = flat(COLORS.ink);
  const whitePlastic = toon(0xf1eee3);
  const cream = toon(0xf4ecd8);
  const teal = toon(COLORS.tealDeep);
  const shaftMat = metal(0xd8e4e6, { roughness: 0.22, metalness: 0.78 });

  // ------------------------------------------------------------------ canopy film
  const pos = [];
  const uv = [];
  const idx = [];
  for (let ri = 0; ri <= N_R - 1; ri++) {
    const rho = ri / (N_R - 1);
    for (let ai = 0; ai <= N_A; ai++) {
      const aCol = ai % N_A;
      const panel = Math.floor(aCol / SUB);
      const t = (aCol % SUB) / SUB; // 0 at rib, approaches 1 at next rib
      const edge = Math.abs(2 * t - 1); // 1 at ribs, 0 at panel centre
      const theta = (aCol / N_A) * TAU;
      const r = rho * R * (0.966 + 0.034 * edge * edge);
      const y = -Hc * Math.pow(rho, PW) - 0.017 * (1 - edge * edge) * Math.pow(rho, 2.2);
      pos.push(r * Math.cos(theta), y, r * Math.sin(theta));
      uv.push(ai / N_A, rho);
    }
  }
  const cols = N_A + 1;
  for (let ri = 0; ri < N_R - 1; ri++) {
    for (let ai = 0; ai < N_A; ai++) {
      const a = ri * cols + ai;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const canopyGeo = new THREE.BufferGeometry();
  canopyGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  canopyGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  canopyGeo.setIndex(idx);
  canopyGeo.computeVertexNormals();
  const filmMat = new THREE.MeshPhysicalMaterial({
    map: umbrellaFilmTexture(),
    color: 0xd8eef2,
    transparent: true,
    opacity: 0.46,
    roughness: 0.06,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    reflectivity: 0.95,
    envMapIntensity: 1.4,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const canopy = new THREE.Mesh(canopyGeo, filmMat);
  canopy.name = 'umbrella-film';
  canopy.castShadow = false;
  canopy.receiveShadow = false;
  canopy.renderOrder = 4;
  inner.add(canopy);

  // inner faint film layer (gives the vinyl some body/depth from above)
  const canopy2 = new THREE.Mesh(canopyGeo, new THREE.MeshPhysicalMaterial({
    color: 0xb2dde6,
    transparent: true,
    opacity: 0.2,
    roughness: 0.15,
    metalness: 0.0,
    clearcoat: 0.6,
    clearcoatRoughness: 0.1,
    side: THREE.BackSide,
    depthWrite: false,
  }));
  canopy2.scale.setScalar(0.985);
  canopy2.position.y = -0.004;
  canopy2.renderOrder = 3;
  inner.add(canopy2);

  // ------------------------------------------------------------------ ribs (8) with ink outline under-tubes
  const ribK = (k, rho, extraY = 0) => {
    const theta = (k / N_PANELS) * TAU;
    const r = rho * R;
    const y = rho <= 1 ? -Hc * Math.pow(rho, PW) - 0.0035 : -Hc - 0.052 * (rho - 1);
    return new THREE.Vector3(r * Math.cos(theta), y + extraY, r * Math.sin(theta));
  };
  const ribRhos = [0.02, 0.12, 0.26, 0.42, 0.58, 0.74, 0.88, 0.97, 1.0, 1.035, 1.065];
  const ribInkParts = [];
  const ribWhiteParts = [];
  const tipParts = [];
  const tipHullParts = [];
  const tipGeo = new THREE.SphereGeometry(0.016, 8, 6);
  for (let k = 0; k < N_PANELS; k++) {
    const pts = ribRhos.map((rc) => ribK(k, rc));
    const curve = new THREE.CatmullRomCurve3(pts);
    ribInkParts.push({ geo: new THREE.TubeGeometry(curve, 22, 0.0108, 5, false) });
    ribWhiteParts.push({ geo: new THREE.TubeGeometry(curve, 22, 0.0064, 5, false) });
    const tipPos = ribK(k, 1.068).toArray();
    tipParts.push({ geo: tipGeo, pos: tipPos });
    tipHullParts.push({ geo: tipGeo, pos: tipPos, scale: 1.24 });
  }
  const ribInk = new THREE.Mesh(mergeParts(ribInkParts), inkMat);
  const ribWhite = new THREE.Mesh(mergeParts(ribWhiteParts), whitePlastic);
  ribWhite.castShadow = true;
  const ribTips = new THREE.Mesh(mergeParts(tipParts), whitePlastic);
  const ribTipHulls = new THREE.Mesh(mergeParts(tipHullParts), inkMat);
  inner.add(ribInk, ribWhite, ribTips, ribTipHulls);

  // ------------------------------------------------------------------ scalloped rim: ink line + darker wet trim
  const rimPts = [];
  for (let ai = 0; ai < N_A; ai++) {
    const aCol = ai;
    const t = (aCol % SUB) / SUB;
    const edge = Math.abs(2 * t - 1);
    const theta = (aCol / N_A) * TAU;
    const r = R * (0.966 + 0.034 * edge * edge);
    const y = -Hc - 0.017 * (1 - edge * edge) - 0.0035;
    rimPts.push(new THREE.Vector3(r * Math.cos(theta), y, r * Math.sin(theta)));
  }
  const rimCurve = new THREE.CatmullRomCurve3(rimPts, true);
  const rimInk = new THREE.Mesh(new THREE.TubeGeometry(rimCurve, 64, 0.0115, 5, true), inkMat);
  rimInk.castShadow = false;
  rimInk.renderOrder = 5;
  inner.add(rimInk);
  const rimWet = new THREE.Mesh(
    new THREE.TubeGeometry(rimCurve, 64, 0.0085, 5, true),
    new THREE.MeshStandardMaterial({ color: 0x6f9eab, roughness: 0.18, metalness: 0.1, transparent: true, opacity: 0.92 })
  );
  rimWet.castShadow = false;
  rimWet.renderOrder = 6;
  inner.add(rimWet);

  // ------------------------------------------------------------------ highlight arcs (sheen strokes over 2 panels)
  const arcMat = flat(0xffffff, { transparent: true, opacity: 0.5, depthWrite: false });
  const arcParts = [];
  for (const [rho, panelStart, panelSpan] of [
    [0.58, 5.15, 1.7],
    [0.8, 5.35, 1.1],
    [0.34, 5.0, 0.9],
  ]) {
    const ap = [];
    for (let i = 0; i <= 10; i++) {
      const theta = ((panelStart + (i / 10) * panelSpan) / N_PANELS) * TAU;
      const s = surf(theta, rho);
      ap.push(new THREE.Vector3(s.x + s.nx * 0.014, s.y + s.ny * 0.014, s.z + s.nz * 0.014));
    }
    arcParts.push({ geo: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ap), 16, 0.0048, 4, false) });
  }
  const arcs = new THREE.Mesh(mergeParts(arcParts), arcMat);
  arcs.renderOrder = 7;
  arcs.castShadow = false;
  inner.add(arcs);

  // ------------------------------------------------------------------ stretchers + runner + top hub
  const runner = cyl(0.034, 0.034, 0.055, whitePlastic, { pos: [0, -0.175, 0], segments: 12 });
  runner.castShadow = false;
  outlineHull(runner, { scale: 1.12, color: COLORS.ink });
  inner.add(runner);
  const topHub = cyl(0.04, 0.035, 0.05, whitePlastic, { pos: [0, -0.005, 0], segments: 12 });
  topHub.castShadow = false;
  outlineHull(topHub, { scale: 1.1, color: COLORS.ink });
  inner.add(topHub);
  const stretchMat = metal(0xdfe9eb, { roughness: 0.3, metalness: 0.6 });
  const stretchParts = [];
  {
    const a = new THREE.Vector3(0, -0.172, 0);
    for (let k = 0; k < N_PANELS; k++) {
      const theta = (k / N_PANELS) * TAU;
      const p = surf(theta, 0.6);
      const dir = new THREE.Vector3(p.x, p.y - 0.008, p.z).sub(a);
      const len = dir.length();
      const geo = new THREE.CylinderGeometry(0.0062, 0.0062, len, 6);
      geo.applyMatrix4(
        new THREE.Matrix4().compose(
          a.clone().addScaledVector(dir, 0.5),
          new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()),
          new THREE.Vector3(1, 1, 1)
        )
      );
      stretchParts.push({ geo });
    }
  }
  const stretchMesh = new THREE.Mesh(mergeParts(stretchParts), stretchMat);
  stretchMesh.castShadow = false;
  inner.add(stretchMesh);

  // ------------------------------------------------------------------ shaft + ferrule + J handle
  const shaft = cyl(0.0105, 0.0105, 0.78, shaftMat, { pos: [0, -0.33, 0], segments: 10 });
  shaft.castShadow = false;
  inner.add(shaft);
  // ferrule tip above apex
  const fCollar = cyl(0.019, 0.016, 0.06, whitePlastic, { pos: [0, 0.035, 0], segments: 12 });
  fCollar.castShadow = true;
  outlineHull(fCollar, { scale: 1.12, color: COLORS.ink });
  inner.add(fCollar);
  const fTip = cyl(0.0015, 0.016, 0.048, whitePlastic, { pos: [0, 0.088, 0], segments: 12 });
  fTip.castShadow = false;
  outlineHull(fTip, { scale: 1.14, color: COLORS.ink });
  inner.add(fTip);
  const fBand = torus(0.0185, 0.006, teal, { pos: [0, 0.012, 0], rot: [Math.PI / 2, 0, 0], rs: 5, ts: 14 });
  fBand.castShadow = false;
  inner.add(fBand);
  // J-handle (cream) in the local XY plane, curling toward +X
  const hp = [
    [0, -0.64, 0],
    [0.0, -0.715, 0],
    [0.012, -0.778, 0],
    [0.045, -0.818, 0],
    [0.088, -0.826, 0],
    [0.125, -0.802, 0],
    [0.142, -0.762, 0],
    [0.132, -0.722, 0],
    [0.104, -0.7, 0],
  ].map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const hCurve = new THREE.CatmullRomCurve3(hp);
  const hInk = new THREE.Mesh(new THREE.TubeGeometry(hCurve, 26, 0.027, 8, false), inkMat);
  hInk.castShadow = false;
  inner.add(hInk);
  const handle = new THREE.Mesh(new THREE.TubeGeometry(hCurve, 26, 0.0215, 8, false), cream);
  handle.castShadow = true;
  inner.add(handle);
  const hEnd = sphere(0.0215, cream, { pos: hp[hp.length - 1].toArray(), ws: 10, hs: 7 });
  hEnd.castShadow = false;
  inner.add(hEnd);
  const hCollar = cyl(0.029, 0.027, 0.035, teal, { pos: [0, -0.648, 0], segments: 12 });
  hCollar.castShadow = false;
  inner.add(hCollar);
  const hRing = torus(0.03, 0.007, cream, { pos: [0, -0.672, 0], rot: [Math.PI / 2, 0, 0], rs: 5, ts: 14 });
  hRing.castShadow = false;
  inner.add(hRing);

  // ------------------------------------------------------------------ raindrop beads all over the canopy
  const dropMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4fdff,
    roughness: 0.03,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    transparent: true,
    opacity: 0.9,
    emissive: 0xa9dee8,
    emissiveIntensity: 0.36,
    envMapIntensity: 1.4,
  });
  const dropGeo = new THREE.SphereGeometry(1, 8, 6);
  const glintMat = flat(0xffffff);
  const glintGeo = new THREE.SphereGeometry(1, 6, 4);
  const _e = new THREE.Euler();
  const _q = new THREE.Quaternion();
  const _m = new THREE.Matrix4();
  const _v = new THREE.Vector3();
  const _s = new THREE.Vector3();

  // static beads (one InstancedMesh)
  const staticDrops = 84;
  const dropMats = [];
  const glintMats = [];
  for (let i = 0; i < staticDrops; i++) {
    const theta = rng() * TAU;
    const rho = 0.1 + Math.sqrt(rng()) * 0.87;
    const big = rng() < 0.14;
    const s = big ? 0.016 + rng() * 0.009 : 0.006 + rng() * 0.009;
    const p = surf(theta, rho);
    const off = 0.004 + s * 0.35;
    _e.set(-p.slope * 0.6, Math.PI / 2 - theta, 0, 'YXZ');
    _q.setFromEuler(_e);
    const streak = rng() < 0.3;
    _m.compose(_v.set(p.x + p.nx * off, p.y + p.ny * off, p.z + p.nz * off), _q, _s.set(s * (streak ? 0.8 : 1.08), s * 0.62, s * (streak ? 2.0 : 1.2)));
    dropMats.push(_m.clone());
    if (big) {
      // bright specular dot
      const g = new THREE.Matrix4().compose(
        new THREE.Vector3(p.x + p.nx * (0.01 + s) - s * 0.3, p.y + p.ny * (0.01 + s) + s * 0.2, p.z + p.nz * (0.01 + s) + s * 0.25),
        new THREE.Quaternion(),
        new THREE.Vector3(s * 0.26, s * 0.26, s * 0.26)
      );
      glintMats.push(g);
    }
  }
  const dropIM = new THREE.InstancedMesh(dropGeo, dropMat, dropMats.length);
  dropMats.forEach((m, i) => dropIM.setMatrixAt(i, m));
  dropIM.instanceMatrix.needsUpdate = true;
  dropIM.castShadow = false;
  dropIM.frustumCulled = false;
  dropIM.renderOrder = 8;
  inner.add(dropIM);
  const glintIM = new THREE.InstancedMesh(glintGeo, glintMat, glintMats.length);
  glintMats.forEach((m, i) => glintIM.setMatrixAt(i, m));
  glintIM.instanceMatrix.needsUpdate = true;
  glintIM.frustumCulled = false;
  glintIM.renderOrder = 9;
  inner.add(glintIM);

  // sliding drops near the rim (animated InstancedMesh)
  const sliders = [];
  for (let i = 0; i < 10; i++) {
    sliders.push({ theta: rng() * TAU, rho0: 0.5 + rng() * 0.2, span: 0.3 + rng() * 0.12, speed: 0.06 + rng() * 0.07, phase: rng(), s: 0.011 + rng() * 0.008 });
  }
  const sliderIM = new THREE.InstancedMesh(dropGeo, dropMat, sliders.length);
  sliderIM.castShadow = false;
  sliderIM.frustumCulled = false;
  sliderIM.renderOrder = 8;
  inner.add(sliderIM);
  updaters.push((t) => {
    const w = ATMOS.wind || 1;
    for (let i = 0; i < sliders.length; i++) {
      const sd = sliders[i];
      const u = (sd.phase + t * sd.speed * (0.7 + 0.3 * w)) % 1;
      const rho = sd.rho0 + sd.span * u;
      const p = surf(sd.theta, rho);
      const off = 0.004 + sd.s * 0.35;
      _e.set(-p.slope * 0.6, Math.PI / 2 - sd.theta, 0, 'YXZ');
      _q.setFromEuler(_e);
      // taper slightly as it nears the rim
      const k = 1 - 0.35 * u;
      _m.compose(_v.set(p.x + p.nx * off, p.y + p.ny * off, p.z + p.nz * off), _q, _s.set(sd.s * 0.82 * k, sd.s * 0.6 * k, sd.s * (1.4 + 1.1 * u)));
      sliderIM.setMatrixAt(i, _m);
    }
    sliderIM.instanceMatrix.needsUpdate = true;
  });

  // ------------------------------------------------------------------ settle onto ground (handle + low rim touch y=0)
  root.position.set(0, 0, 0);
  root.updateMatrixWorld(true);
  let minY = Infinity;
  const _bv = new THREE.Vector3();
  inner.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh) return;
    const pa = o.geometry && o.geometry.attributes && o.geometry.attributes.position;
    if (!pa) return;
    for (let i = 0; i < pa.count; i++) {
      _bv.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld);
      const yy = _bv.y + (o.userData.extraLow || 0);
      if (yy < minY) minY = yy;
    }
  });
  inner.position.y -= minY - 0.002;
  root.position.set(UMBRELLA.x, 0, UMBRELLA.z);

  return root;
}
