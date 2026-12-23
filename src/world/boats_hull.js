// Lofted hull, deck and transom geometry for the harbor boats.
// Local frame: +Z bow, +X starboard, +Y up, y=0 at the waterline.
import * as THREE from 'three';
import { clamp, lerp, smoothstep } from '../core/utils.js';

// Station density: wide bands along the parallel midbody, tighter at bow & stern.
export const HULL_STATIONS = [0, 0.035, 0.085, 0.15, 0.225, 0.305, 0.39, 0.475, 0.56, 0.645, 0.725, 0.80, 0.865, 0.915, 0.952, 0.978, 0.993, 1.0];

export function tAtZ(cfg, z) {
  return clamp((z - cfg.zStern) / (cfg.zBow - cfg.zStern), 0, 1);
}
export function zAtT(cfg, t) {
  return lerp(cfg.zStern, cfg.zBow, t);
}

// Height of the sheer line (gunwale / deck edge) above the waterline.
export function sheerAt(cfg, t) {
  return cfg.freeboard + cfg.sternRise * Math.pow(1 - t, 2.2) + cfg.bowRise * Math.pow(smoothstep(0.45, 1, t), 1.5);
}

// Half breadth in plan view.
export function halfBeamAt(cfg, t) {
  const hb = cfg.beam * 0.5;
  const tb = cfg.midshipT;
  let f;
  if (t < tb) {
    const u = t / tb;
    f = lerp(cfg.transomW, 1, 1 - Math.pow(1 - u, 1.7));
  } else {
    const q = (t - tb) / (1 - tb);
    f = Math.pow(Math.max(0, Math.cos(q * Math.PI * 0.5)), cfg.bowPow);
  }
  return hb * f;
}

// Keel line (negative = below waterline). Rockers up toward the bow.
export function keelAt(cfg, t) {
  const r = smoothstep(0.5, 1, t);
  return -cfg.draft * (1 - cfg.keelRocker * Math.pow(r, 1.7)) + 0.012 * Math.pow(1 - t, 3);
}

export function bilgeAt(cfg, t) {
  return cfg.bilgeY + 0.018 * smoothstep(0.55, 1, t);
}

export function deckYAt(cfg, t) {
  return sheerAt(cfg, t) - (cfg.deckDrop ?? 0.03);
}
export function deckYAtZ(cfg, z) {
  return deckYAt(cfg, tAtZ(cfg, z));
}

// Half breadth of the hull at height y for a given station t.
export function sectionHalfWidth(cfg, t, y) {
  const yS = sheerAt(cfg, t);
  const yK = keelAt(cfg, t);
  if (y <= yK) return 0;
  const yB = Math.max(bilgeAt(cfg, t), yK + 0.03);
  const hb = halfBeamAt(cfg, t);
  if (y < yB) {
    const u = (y - yK) / (yB - yK);
    const p = cfg.bottomPow + (cfg.bowBottomPow ?? 0) * smoothstep(0.5, 0.95, t);
    return hb * cfg.bilgeW * Math.pow(Math.sin(u * Math.PI * 0.5), p);
  }
  const v = clamp((y - yB) / (yS - yB), 0, 1);
  return hb * (cfg.bilgeW + (1 - cfg.bilgeW) * Math.pow(v, cfg.flarePow));
}

// A point on the hull skin at station t / height y (side = -1 port, +1 starboard).
export function hullPoint(cfg, t, y, side, out = 0) {
  const x = sectionHalfWidth(cfg, t, y) + out;
  return new THREE.Vector3(side * x, y, zAtT(cfg, t));
}
// Convenience: hull point for a given z.
export function hullPointAtZ(cfg, z, y, side, out = 0) {
  return hullPoint(cfg, tAtZ(cfg, z), y, side, out);
}

const _c = new THREE.Color();
const _c2 = new THREE.Color();

// Resolve a palette object of THREE.Color values from the boat spec.
export function makeHullPalette(colors) {
  const pal = {};
  for (const k of Object.keys(colors)) pal[k] = new THREE.Color(colors[k]);
  return pal;
}

// Painted hull colour at height y (shared by hull loft, transom cap and stem).
export function paintAt(cfg, y, ySheer, t = 0.4, fine = 0) {
  const pal = cfg.palette;
  const yT = cfg.algaeTop;
  const yB = cfg.bootTop;
  const stripeTop = ySheer - cfg.stripeTopOff;
  const stripeBot = stripeTop - cfg.stripeH;
  const accTop = stripeBot - cfg.stripeGap;
  const accBot = accTop - cfg.accentH;
  const out = _c.copy(pal.hull);
  if (y <= yT) {
    // Bottom paint blending into green/teal algae slime at the waterline.
    const n = 0.5 + 0.5 * Math.sin(t * 43.0 + fine * 17.0 + y * 31.0);
    const a = smoothstep(yT - 0.135, yT - 0.02, y) * (0.72 + 0.28 * n);
    out.copy(pal.bottom).lerp(pal.algae, clamp(a, 0, 1));
  } else if (y < yB) {
    out.copy(pal.boot);
  } else if (y >= accBot && y <= accTop) {
    out.copy(pal.accent);
  } else if (y >= stripeBot && y <= stripeTop) {
    out.copy(pal.stripe);
  }
  return out;
}

// Fine rust streaks running down from the scuppers.
function applyRust(cfg, color, y, ySheer, t, z) {
  const pal = cfg.palette;
  if (y > ySheer - 0.2 || y < cfg.bootTop - 0.01) return;
  for (let i = 0; i < cfg.scuppers.length; i++) {
    const s = cfg.scuppers[i];
    const zs = zAtT(cfg, s.t);
    const d = Math.abs(z - zs);
    if (d > 0.11) continue;
    const topY = sheerAt(cfg, s.t) - s.drop;
    if (y > topY) continue;
    const span = Math.max(0.05, topY - cfg.bootTop);
    const u = clamp((y - cfg.bootTop) / span, 0, 1);
    const lateral = 1 - smoothstep(0.04, 0.11, d);
    const amt = s.strength * lateral * Math.pow(u, 0.65) * 0.85;
    _c2.copy(pal.rust);
    color.lerp(_c2, clamp(amt, 0, 0.85));
  }
}

function pushTri(indices, a, b, c) {
  indices.push(a, b, c);
}

// Build the main hull loft: BufferGeometry with position, color, normal, uv-free.
export function createHullGeometry(cfg) {
  const stations = HULL_STATIONS;
  const nS = stations.length;
  const pal = cfg.palette;
  const pos = [];
  const col = [];
  const rowsAt = (t) => {
    const yS = sheerAt(cfg, t);
    const yK = keelAt(cfg, t);
    const yT = cfg.algaeTop;
    const yB = cfg.bootTop;
    const stripeTop = yS - cfg.stripeTopOff;
    const stripeBot = stripeTop - cfg.stripeH;
    const accTop = stripeBot - cfg.stripeGap;
    const accBot = accTop - cfg.accentH;
    const midTop = (stripeTop + 0.006 + yS) * 0.5;
    return [
      yS,
      midTop,
      stripeTop + 0.007,
      stripeTop,
      stripeBot,
      stripeBot - 0.007,
      accTop + 0.006,
      accTop,
      accBot,
      accBot - 0.007,
      yB,
      yB - 0.007,
      yT,
      yT - 0.006,
      yK + 0.78 * (yT - yK),
      yK + 0.56 * (yT - yK),
      yK + 0.30 * (yT - yK),
      yK,
    ];
  };
  let R = 0;
  const ring = []; // [i][j] -> {x,y,z}
  for (let i = 0; i < nS; i++) {
    const t = stations[i];
    const z = zAtT(cfg, t);
    const yS = sheerAt(cfg, t);
    const ys = rowsAt(t);
    R = ys.length;
    const half = [];
    for (let r = 0; r < R; r++) {
      const y = ys[r];
      const x = sectionHalfWidth(cfg, t, y);
      half.push({ x, y });
    }
    // ring: port sheer (j=0) -> keel (j=R-1) -> starboard sheer (j=2R-2)
    const ringPts = [];
    for (let r = 0; r < R; r++) ringPts.push({ x: -half[r].x, y: half[r].y, r });
    for (let r = R - 2; r >= 0; r--) ringPts.push({ x: half[r].x, y: half[r].y, r });
    ring.push({ t, z, yS, ringPts });
  }
  const ringLen = 2 * R - 1;
  // Vertex colours
  for (let i = 0; i < nS; i++) {
    const { t, z, yS, ringPts } = ring[i];
    for (let j = 0; j < ringLen; j++) {
      const p = ringPts[j];
      _c.copy(paintAt(cfg, p.y, yS, t, z * 3.1 + (j > R - 1 ? 0.7 : 0)));
      // subtle vertical hull shading: slightly cooler/darker low on the topsides
      const shade = 1 - 0.045 * smoothstep(yS, cfg.bootTop, p.y);
      const c = _c.clone().multiplyScalar(shade);
      applyRust(cfg, c, p.y, yS, t, z);
      pos.push(p.x, p.y, z);
      col.push(c.r, c.g, c.b);
    }
  }
  const idx = [];
  for (let i = 0; i < nS - 1; i++) {
    for (let j = 0; j < ringLen - 1; j++) {
      const a = i * ringLen + j;
      const b = i * ringLen + j + 1;
      const c = (i + 1) * ringLen + j + 1;
      const d = (i + 1) * ringLen + j;
      pushTri(idx, a, b, c);
      pushTri(idx, a, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  return geo;
}

// Deck loft with slight camber, pale non-slip teal-grey with a lighter walkway.
export function createDeckGeometry(cfg) {
  const stations = HULL_STATIONS;
  const nS = stations.length;
  const ACROSS = 8;
  const pal = cfg.palette;
  const pos = [];
  const col = [];
  const deckNoise = (x, z) => 0.5 + 0.5 * Math.sin(x * 9.3 + z * 5.1) * Math.sin(z * 8.7 - x * 3.3);
  for (let i = 0; i < nS; i++) {
    const t = stations[i];
    const z = zAtT(cfg, t);
    const hbIn = Math.max(0.012, halfBeamAt(cfg, t) - cfg.gunwaleInset);
    const yS = deckYAt(cfg, t);
    for (let k = 0; k <= ACROSS; k++) {
      const u = (k / ACROSS) * 2 - 1; // -1 port .. +1 starboard
      const x = u * hbIn;
      const camber = cfg.deckCamber * (1 - u * u);
      const y = yS + camber;
      pos.push(x, y, z);
      const c = _c.copy(pal.deck);
      // Lighter centre walkway, subtly darker margins.
      const centre = Math.pow(Math.max(0, 1 - Math.abs(u) * 1.08), 1.6);
      c.lerp(pal.deckLight, 0.42 * centre);
      c.lerp(pal.deckDark, 0.35 * smoothstep(0.72, 1.0, Math.abs(u)));
      const n = deckNoise(x, z);
      c.multiplyScalar(0.965 + 0.06 * n);
      // Faint rust wash at drained corners near the stern.
      if (t < 0.08 && Math.abs(u) > 0.6) c.lerp(pal.rust, 0.12);
      col.push(c.r, c.g, c.b);
    }
  }
  const idx = [];
  const stride = ACROSS + 1;
  for (let i = 0; i < nS - 1; i++) {
    for (let k = 0; k < ACROSS; k++) {
      const a = i * stride + k;
      const b = (i + 1) * stride + k;
      const c = (i + 1) * stride + k + 1;
      const d = i * stride + k + 1;
      pushTri(idx, a, b, c);
      pushTri(idx, a, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  return geo;
}

// Flat transom panel closing the stern, sitting in the z = zStern plane.
export function createTransomGeometry(cfg) {
  const t = 0;
  const z = zAtT(cfg, t);
  const yS = sheerAt(cfg, t);
  const yK = keelAt(cfg, t);
  const hb = halfBeamAt(cfg, t);
  const N = 26;
  const shape = new THREE.Shape();
  // outline: starboard deck corner -> down hull -> keel -> up port -> port deck corner
  const pts = [];
  pts.push([hb, yS]);
  for (let r = 1; r < N; r++) {
    const y = lerp(yS, yK, r / N);
    pts.push([sectionHalfWidth(cfg, t, y), y]);
  }
  pts.push([0, yK]);
  for (let r = N - 1; r >= 1; r--) {
    const y = lerp(yS, yK, r / N);
    pts.push([-sectionHalfWidth(cfg, t, y), y]);
  }
  pts.push([-hb, yS]);
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape, 10);
  // Shape lives in XY -> rotate PI around Y so +Z normal becomes -Z (outward at stern).
  geo.rotateY(Math.PI);
  geo.translate(0, 0, z);
  // Bake vertex colours by height so the stripes continue across the transom.
  const p = geo.attributes.position;
  const colors = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const c = paintAt(cfg, y, yS, 0.0, p.getX(i) * 5.0).clone();
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

// Points along the sheer for the gunwale cap rail, port quarter -> bow -> starboard quarter.
export function rubRailPath(cfg, opts = {}) {
  const lift = opts.lift ?? 0.008;
  const inset = opts.inset ?? 0.008;
  const ts = [0, 0.04, 0.1, 0.18, 0.27, 0.37, 0.47, 0.57, 0.67, 0.76, 0.84, 0.905, 0.95, 0.98, 0.995, 1.0];
  const pts = [];
  const side = (s) => {
    const arr = [];
    for (let i = 0; i < ts.length; i++) {
      const t = ts[i];
      const hb = halfBeamAt(cfg, t);
      const x = Math.max(0, hb - inset) * s;
      arr.push(new THREE.Vector3(x, sheerAt(cfg, t) + lift, zAtT(cfg, t) + (t === 1 ? 0.035 : 0)));
    }
    return arr;
  };
  const port = side(-1);
  const stbd = side(1);
  for (let i = 0; i < port.length; i++) pts.push(port[i]);
  for (let i = stbd.length - 2; i >= 0; i--) pts.push(stbd[i]);
  return pts;
}

// Sampled sheer points on one side for a given z range (helper for rails & cleats).
export function sheerSample(cfg, z, side, lift = 0, inset = 0) {
  const t = tAtZ(cfg, z);
  return new THREE.Vector3(side * Math.max(0, halfBeamAt(cfg, t) - inset), sheerAt(cfg, t) + lift, z);
}

// Shared helper: rewrite a TubeGeometry's vertices in place (same topology) from a curve.
// Used by the live mooring ropes so nothing is allocated per frame.
export function createDynamicTube(curve, tubularSegments, radius, radialSegments) {
  const rings = tubularSegments + 1;
  const verts = rings * (radialSegments + 1);
  const geo = new THREE.BufferGeometry();
  const posArr = new Float32Array(verts * 3);
  const nrmArr = new Float32Array(verts * 3);
  const uvArr = new Float32Array(verts * 2);
  const posAttr = new THREE.BufferAttribute(posArr, 3);
  const nrmAttr = new THREE.BufferAttribute(nrmArr, 3);
  const uvAttr = new THREE.BufferAttribute(uvArr, 2);
  posAttr.setUsage(THREE.DynamicDrawUsage);
  nrmAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('normal', nrmAttr);
  geo.setAttribute('uv', uvAttr);
  const idx = [];
  const row = radialSegments + 1;
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j <= radialSegments; j++) uvArr[(i * row + j) * 2] = i / tubularSegments;
    if (i === tubularSegments) continue;
    for (let j = 0; j < radialSegments; j++) {
      const a = i * row + j;
      const b = (i + 1) * row + j;
      const c = (i + 1) * row + j + 1;
      const d = i * row + j + 1;
      idx.push(a, b, d, b, c, d);
    }
  }
  geo.setIndex(idx);
  const P = new THREE.Vector3();
  const T = new THREE.Vector3();
  const N = new THREE.Vector3();
  const B = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const altUp = new THREE.Vector3(1, 0, 0);
  function update(curveRef, r = radius) {
    for (let i = 0; i < rings; i++) {
      const u = i / tubularSegments;
      curveRef.getPointAt(u, P);
      curveRef.getTangentAt(u, T);
      const ref = Math.abs(T.y) > 0.92 ? altUp : up;
      B.crossVectors(T, ref);
      if (B.lengthSq() < 1e-6) B.set(1, 0, 0);
      B.normalize();
      N.crossVectors(B, T).normalize();
      for (let j = 0; j <= radialSegments; j++) {
        const ang = (j / radialSegments) * Math.PI * 2;
        const cs = Math.cos(ang);
        const sn = Math.sin(ang);
        const nx = N.x * cs + B.x * sn;
        const ny = N.y * cs + B.y * sn;
        const nz = N.z * cs + B.z * sn;
        const k = (i * row + j) * 3;
        posArr[k] = P.x + nx * r;
        posArr[k + 1] = P.y + ny * r;
        posArr[k + 2] = P.z + nz * r;
        nrmArr[k] = nx;
        nrmArr[k + 1] = ny;
        nrmArr[k + 2] = nz;
      }
    }
    posAttr.needsUpdate = true;
    nrmAttr.needsUpdate = true;
  }
  update(curve, radius);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 4.0);
  return { geometry: geo, update };
}
