// Shared boat fittings: cleats, crates, nets, lifebuoys, fenders, rails, glass panes.
import * as THREE from 'three';
import { COLORS } from '../core/constants.js';
import { TAU, toon, metal, emissive, box, rbox, cyl, sphere, torus, tube, quad, mulberry32, randRange, lerp, clamp } from '../core/utils.js';

const TAU_ = Math.PI * 2;

function shade(hex, f) {
  const c = new THREE.Color(hex);
  c.multiplyScalar(f);
  return c.getHex();
}

// ---------------------------------------------------------------------------
// Shared materials
// ---------------------------------------------------------------------------
export const M = {
  white: toon(COLORS.white),
  cabin: toon(COLORS.cabinWhite),
  cream: toon(COLORS.cream),
  offWhite: toon(COLORS.offWhite),
  ink: toon(COLORS.ink),
  iron: toon(COLORS.iron),
  ironSoft: toon(COLORS.ironSoft),
  steel: metal(COLORS.steel, { roughness: 0.28, metalness: 0.72 }),
  steelSoft: metal(0xcfdadc, { roughness: 0.42, metalness: 0.5 }),
  brass: metal(COLORS.brass, { roughness: 0.3, metalness: 0.66 }),
  brassSoft: toon(COLORS.brass),
  wood: toon(COLORS.wood),
  woodLight: toon(COLORS.woodLight),
  woodDark: toon(COLORS.woodDark),
  teak: toon(0xdcb686),
  teakDark: toon(0xb98c5e),
  rubber: toon(COLORS.rubber),
  rubberDark: toon(0x283a41),
  orange: toon(COLORS.orange),
  orangeDeep: toon(COLORS.orangeDeep),
  coral: toon(COLORS.coral),
  yellow: toon(COLORS.yellow),
  yellowSoft: toon(COLORS.yellowSoft),
  red: toon(COLORS.red),
  redDeep: toon(COLORS.redDeep),
  blue: toon(COLORS.blueCrate),
  blueDeep: toon(COLORS.blueCrateDeep),
  teal: toon(COLORS.tealPaint),
  tealDeep: toon(COLORS.tealDeep),
  navy: toon(COLORS.navyPaint),
  foam: toon(COLORS.foamBox),
  foamShade: toon(COLORS.foamBoxShade),
  glassDeep: toon(COLORS.glassDeep),
  black: toon(COLORS.black),
  interior: toon(COLORS.interiorCream, { emissive: 0xffe0a8, emissiveIntensity: 0.2 }),
  interiorWall: toon(0xf8f0dc, { emissive: 0xffe4b8, emissiveIntensity: 0.16 }),
  ceiling: toon(0xfff4dc, { emissive: 0xffe0ad, emissiveIntensity: 0.42 }),
  floor: toon(0xd9c4a0, { emissive: 0xffe2b0, emissiveIntensity: 0.1 }),
  floorTeal: toon(0x9ccfc9),
  screenDark: toon(0x1d2c35),
  rubberGrey: toon(0x5a6d72),
  drop: new THREE.MeshBasicMaterial({ color: 0xdff8fc, toneMapped: false }),
  streak: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.3, depthWrite: false, toneMapped: false }),
  streakSoft: new THREE.MeshBasicMaterial({ color: 0xe6fbff, transparent: true, opacity: 0.16, depthWrite: false, toneMapped: false }),
};

// Dedicated wireframe-ish ink edge options for crisp anime linework.
export const EDGE = { edge: true, edgeThreshold: 34, edgeOpacity: 0.5 };
export const EDGE_SOFT = { edge: true, edgeThreshold: 42, edgeOpacity: 0.32 };

// ---------------------------------------------------------------------------
// Glass panes: transparent pane + diagonal anime highlight streaks + droplets.
// Built in local XY plane, facing +Z, centred on origin.
// ---------------------------------------------------------------------------
export function makeGlassPane(w, h, glassMat, opts = {}) {
  const g = new THREE.Group();
  g.name = 'glass-pane';
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glassMat);
  pane.renderOrder = 30;
  pane.userData.noShadow = true;
  pane.userData.noEdge = true;
  pane.userData.noCast = true;
  pane.userData.isGlass = true;
  g.add(pane);

  // Diagonal highlight streaks clipped inside the pane.
  const s = opts.streak ?? 1;
  const band = (x0, x1, t0, t1, mat, order) => {
    const pts = [
      [x0, h * 0.5 * (1 - t0 * 0.92)],
      [x1, h * 0.5 * (1 - t0 * 0.92)],
      [x1 - w * 0.36, -h * 0.5 * (1 - t1 * 0.92)],
      [x0 - w * 0.36, -h * 0.5 * (1 - t1 * 0.92)],
    ];
    // shift so the slanted bar stays within the pane width
    const dx = w * 0.16;
    const q = quad(pts.map((p) => [clamp(p[0] + dx, -w * 0.5, w * 0.5), clamp(p[1], -h * 0.5, h * 0.5), 0.004]), mat, { parent: g });
    q.renderOrder = order;
    q.userData.noShadow = true;
    q.userData.noEdge = true;
    q.userData.noCast = true;
  };
  if (s > 0) {
    const a = w * 0.56;
    band(-a * 0.95, -a * 0.62, 0.02, 0.14, M.streak, 32);
    band(-a * 0.5, -a * 0.4, 0.0, 0.1, M.streakSoft, 32);
    band(a * 0.62, a * 0.72, 0.1, 0.0, M.streakSoft, 32);
  }

  // Rain droplets beaded on the glass.
  const nDrops = opts.droplets ?? 0;
  if (nDrops > 0) {
    const rng = mulberry32(opts.seed ?? 7);
    for (let i = 0; i < nDrops; i++) {
      const r = randRange(rng, 0.009, 0.017);
      const d = sphere(r, M.drop, { ws: 5, hs: 4, pos: [randRange(rng, -w * 0.42, w * 0.42), randRange(rng, -h * 0.44, h * 0.3), 0.008] });
      d.scale.z = 0.35;
      d.userData.noShadow = true;
      d.userData.noEdge = true;
      d.userData.noCast = true;
      g.add(d);
      if (rng() < 0.4 && i % 3 === 0) {
        // little trickle tail
        const tail = box(r * 1.15, r * 2.6, 0.006, M.drop, { pos: [d.position.x, d.position.y - r * 1.9, 0.006] });
        tail.userData.noShadow = true;
        tail.userData.noCast = true;
        g.add(tail);
      }
    }
  }
  g.userData.pane = pane;
  return g;
}

// A framed window assembly built in the XY plane: frame bars + glass + optional mullion.
export function makeWindowUnit(w, h, opts = {}) {
  const g = new THREE.Group();
  const frameMat = opts.frameMat ?? M.white;
  const ft = opts.frameThick ?? 0.03;
  const fd = opts.frameDepth ?? 0.06;
  const bars = [
    [w + ft * 2, ft, 0, h * 0.5 + ft * 0.5],
    [w + ft * 2, ft, 0, -h * 0.5 - ft * 0.5],
    [ft, h, -w * 0.5 - ft * 0.5, 0],
    [ft, h, w * 0.5 + ft * 0.5, 0],
  ];
  for (const [bw, bh, bx, by] of bars) {
    const b = box(bw, bh, fd, frameMat, { pos: [bx, by, 0], cast: true });
    b.userData.noShadow = opts.noShadows === true;
    g.add(b);
  }
  const glass = makeGlassPane(w, h, opts.glassMat, opts);
  g.add(glass);
  if (opts.mullion) {
    const m = box(ft * 0.8, h, fd * 0.9, frameMat, { pos: [opts.mullion, 0, 0] });
    g.add(m);
  }
  return g;
}

// ---------------------------------------------------------------------------
// Cleat: horn cleat, origin at deck/base level.
// ---------------------------------------------------------------------------
export function makeCleat(parent, x, y, z, opts = {}) {
  const mat = opts.mat ?? M.steel;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = opts.yaw ?? 0;
  const s = opts.scale ?? 1;
  const base = rbox(0.085 * s, 0.028 * s, 0.26 * s, mat, { radius: 0.012, radiusSegments: 1, pos: [0, 0.014 * s, 0], cast: true });
  const postA = cyl(0.026 * s, 0.032 * s, 0.075 * s, mat, { pos: [0, 0.06 * s, 0.055 * s], segments: 6, cast: true });
  const postB = cyl(0.026 * s, 0.032 * s, 0.075 * s, mat, { pos: [0, 0.06 * s, -0.055 * s], segments: 6, cast: true });
  const horn = cyl(0.03 * s, 0.03 * s, 0.26 * s, mat, { pos: [0, 0.102 * s, 0], rot: [Math.PI / 2, 0, 0], segments: 7, cast: true });
  const capA = sphere(0.042 * s, mat, { pos: [0, 0.102 * s, 0.135 * s], ws: 7, hs: 5 });
  const capB = sphere(0.042 * s, mat, { pos: [0, 0.102 * s, -0.135 * s], ws: 7, hs: 5 });
  g.add(base, postA, postB, horn, capA, capB);
  g.userData.top = new THREE.Vector3(0, 0.105 * s, 0);
  if (parent) parent.add(g);
  return g;
}

// ---------------------------------------------------------------------------
// Fish crates / foam boxes / buckets / coolers
// ---------------------------------------------------------------------------
export function makeCrate(w, h, d, bodyMat, insetMat, opts = {}) {
  const g = new THREE.Group();
  const t = opts.thick ?? 0.045;
  const r = Math.min(0.03, h * 0.2);
  const body = rbox(w, h, d, bodyMat, { radius: r, radiusSegments: 1, pos: [0, h / 2, 0], cast: true, ...EDGE });
  g.add(body);
  // recessed top
  const top = box(w - t * 2, 0.02, d - t * 2, insetMat, { pos: [0, h - 0.004, 0] });
  g.add(top);
  // rim strips
  const rimY = h + 0.002;
  g.add(box(w, 0.03, t, bodyMat, { pos: [0, rimY - 0.03, d / 2 - t / 2], cast: true, ...EDGE_SOFT }));
  g.add(box(w, 0.03, t, bodyMat, { pos: [0, rimY - 0.03, -d / 2 + t / 2], cast: true, ...EDGE_SOFT }));
  g.add(box(t, 0.03, d - t * 2, bodyMat, { pos: [w / 2 - t / 2, rimY - 0.03, 0], cast: true, ...EDGE_SOFT }));
  g.add(box(t, 0.03, d - t * 2, bodyMat, { pos: [-w / 2 + t / 2, rimY - 0.03, 0], cast: true, ...EDGE_SOFT }));
  // hand-hold slots on the short ends
  const slot = toon(0x1c3138);
  g.add(box(0.012, h * 0.2, d * 0.36, slot, { pos: [w / 2 - 0.004, h * 0.68, 0] }));
  g.add(box(0.012, h * 0.2, d * 0.36, slot, { pos: [-w / 2 + 0.004, h * 0.68, 0] }));
  // reinforcing rib
  g.add(box(w + 0.012, 0.022, d * 0.08 + 0.012, bodyMat, { pos: [0, h * 0.42, 0] }));
  return g;
}

export function makeFishCrateStack(kind, opts = {}) {
  const g = new THREE.Group();
  const map = {
    blue: [M.blue, M.blueDeep],
    blueDeep: [M.blueDeep, toon(0x1f558c)],
    yellow: [M.yellow, toon(0xe8a92e)],
    orange: [M.orange, M.orangeDeep],
    white: [M.foam, M.foamShade],
    coral: [M.coral, toon(0xe87458)],
  };
  const [body, inset] = map[kind] ?? map.blue;
  const w = opts.w ?? 0.44;
  const h = opts.h ?? 0.24;
  const d = opts.d ?? 0.32;
  const n = opts.count ?? 1;
  for (let i = 0; i < n; i++) {
    const c = makeCrate(w, h, d, body, inset);
    c.position.set((i % 2) * 0.02 * (i ? 1 : 0), i * (h + 0.004), (i % 2) * 0.015);
    c.rotation.y = (i === 1 ? 0.09 : 0) + (opts.jitter ?? 0);
    g.add(c);
  }
  // a couple of silvery fish tails peeking out of the top crate
  if (opts.fish && n > 0) {
    const fy = n * (h + 0.004) - 0.02;
    for (let i = 0; i < 3; i++) {
      const f = sphere(0.042, M.steelSoft, { pos: [-0.1 + i * 0.1, fy + 0.03, 0.02], ws: 7, hs: 5, rot: [0.4, i * 0.7, 0.9] });
      f.scale.set(0.5, 1.5, 0.35);
      g.add(f);
    }
  }
  return g;
}

export function makeCooler(w, h, d, lidMat, bodyMat = M.white, opts = {}) {
  const g = new THREE.Group();
  const body = rbox(w, h * 0.74, d, bodyMat, { radius: 0.045, radiusSegments: 1, pos: [0, h * 0.37, 0], cast: true, ...EDGE });
  const lid = rbox(w + 0.035, h * 0.3, d + 0.035, lidMat, { radius: 0.045, radiusSegments: 1, pos: [0, h * 0.82, 0], cast: true, ...EDGE });
  const latch = box(0.08, 0.09, 0.03, opts.latchMat ?? M.yellow, { pos: [w * 0.28, h * 0.66, d / 2 + 0.018], cast: true });
  const latch2 = latch.clone();
  latch2.position.z = -d / 2 - 0.018;
  g.add(body, lid, latch, latch2);
  return g;
}

export function makeBucket(colorMat, opts = {}) {
  const g = new THREE.Group();
  const rT = opts.rTop ?? 0.12;
  const rB = opts.rBot ?? 0.09;
  const h = opts.h ?? 0.22;
  g.add(cyl(rT, rB, h, colorMat, { pos: [0, h / 2, 0], segments: 10, cast: true, ...EDGE_SOFT }));
  g.add(cyl(rT * 0.88, rT * 0.88, 0.012, M.rubberDark, { pos: [0, h - 0.012, 0], segments: 10 }));
  const handle = torus(rT * 1.02, 0.011, M.steel, { rs: 4, ts: 8, arc: Math.PI, pos: [0, h * 0.92, 0], rot: [0, 0, 0], cast: false });
  g.add(handle);
  return g;
}

// ---------------------------------------------------------------------------
// Net heap, rope coil, float buoys
// ---------------------------------------------------------------------------
export function makeNetHeap(radius, opts = {}) {
  const g = new THREE.Group();
  const rng = mulberry32(opts.seed ?? 31);
  const mats = [toon(COLORS.netTeal), toon(COLORS.netGreen), toon(0xf0e2bc), toon(COLORS.netTeal)];
  const blobs = [
    [0, 0.05, 0, 1.0, 0.5, 0.9, 0],
    [0.28, 0.03, 0.12, 0.72, 0.42, 0.74, 1],
    [-0.25, 0.03, -0.1, 0.68, 0.4, 0.7, 2],
    [0.02, 0.12, -0.16, 0.6, 0.42, 0.58, 1],
    [-0.08, 0.16, 0.2, 0.52, 0.37, 0.5, 0],
  ];
  for (const [bx, by, bz, sx, sy, sz, mi] of blobs) {
    const geo = new THREE.IcosahedronGeometry(radius, 1);
    const m = new THREE.Mesh(geo, mats[mi]);
    m.position.set(bx * radius, by * radius, bz * radius);
    m.scale.set(sx, sy, sz);
    m.rotation.set(rng() * 0.6, rng() * TAU_, rng() * 0.6);
    m.castShadow = true;
    g.add(m);
  }
  // float buoys caught in the net
  const floatMats = [M.orange, M.cream, M.coral, M.yellow];
  for (let i = 0; i < (opts.floats ?? 5); i++) {
    const a = randRange(rng, 0, TAU_);
    const rr = radius * randRange(rng, 0.18, 0.72);
    const fm = floatMats[i % floatMats.length];
    const f = sphere(randRange(rng, 0.05, 0.072), fm, { ws: 7, hs: 5, pos: [Math.cos(a) * rr, radius * randRange(rng, 0.2, 0.36), Math.sin(a) * rr * 0.85], cast: true });
    g.add(f);
  }
  return g;
}

export function makeRopeCoil(R, colorMat, opts = {}) {
  const g = new THREE.Group();
  const r = opts.thick ?? 0.026;
  const turns = opts.turns ?? 4;
  for (let i = 0; i < turns; i++) {
    const rr = R - i * r * 0.6;
    const t = torus(rr, r, colorMat, {
      rs: 4,
      ts: 11,
      rot: [Math.PI / 2, 0, 0],
      pos: [(i % 2 ? 1 : -1) * r * 0.45, r + (i > 1 ? r * 1.25 : 0), (i % 2 ? -1 : 1) * r * 0.3],
      cast: true,
    });
    g.add(t);
  }
  // loose tail
  const tail = tube(
    [[R, r, 0.02], [R + 0.09, r, 0.12], [R + 0.2, r, 0.06], [R + 0.26, r, 0.2]].map((p) => new THREE.Vector3(p[0], p[1], p[2])),
    r, colorMat, { segments: 6, radialSegments: 4, cast: true }
  );
  g.add(tail);
  return g;
}

export function makeFloatBuoy(colorMat = M.orange, opts = {}) {
  const g = new THREE.Group();
  const r = opts.r ?? 0.085;
  const b = sphere(r, colorMat, { ws: 12, hs: 8, pos: [0, r, 0], cast: true, ...EDGE_SOFT });
  b.scale.y = 1.1;
  g.add(b);
  const band = torus(r * 0.92, r * 0.16, M.cream, { rs: 4, ts: 9, pos: [0, r, 0], rot: [Math.PI / 2, 0, 0] });
  g.add(band);
  return g;
}

// ---------------------------------------------------------------------------
// Lifebuoy (orange ring, four white bands, grab rope). Lives in XY plane.
// ---------------------------------------------------------------------------
export function makeLifebuoy(opts = {}) {
  const g = new THREE.Group();
  const R = opts.R ?? 0.185;
  const r = opts.r ?? 0.06;
  g.add(torus(R, r, M.orange, { rs: 7, ts: 16, cast: true, ...EDGE_SOFT }));
  for (let i = 0; i < 4; i++) {
    const band = torus(R, r + 0.007, M.white, { rs: 5, ts: 3, arc: 0.44, cast: false });
    band.rotation.z = i * (Math.PI / 2) + Math.PI / 4 - 0.22;
    g.add(band);
  }
  // outer grab rope with four beckets
  const rope = torus(R + r + 0.038, 0.013, toon(COLORS.ropeLight), { rs: 4, ts: 12, cast: false });
  g.add(rope);
  for (let i = 0; i < 4; i++) {
    const a = i * (Math.PI / 2) + Math.PI / 4;
    const c = cyl(0.014, 0.014, 0.055, toon(COLORS.ropeLight), { pos: [Math.cos(a) * (R + r + 0.018), Math.sin(a) * (R + r + 0.018), 0], rot: [0, 0, a], segments: 4 });
    g.add(c);
  }
  return g;
}

// ---------------------------------------------------------------------------
// Old tire fender. Group origin at the rope attachment (rail / cleat).
// Local -Y hangs down; `side` = outward sign along X (+1 starboard, -1 port).
// ---------------------------------------------------------------------------
export function makeFender(opts = {}) {
  const side = opts.side ?? 1;
  const ropeLen = opts.ropeLen ?? 0.2;
  const R = opts.R ?? 0.155;
  const r = opts.r ?? 0.072;
  const g = new THREE.Group();
  g.name = 'fender';
  // hanging rope
  const ropeMat = toon(COLORS.ropeWet);
  const top = box(0.024, 0.03, 0.06, ropeMat, { pos: [side * 0.02, 0.0, 0], cast: false });
  g.add(top);
  const rope = cyl(0.017, 0.017, ropeLen + 0.06, ropeMat, { pos: [side * 0.055, -(ropeLen + 0.06) / 2 + 0.03, 0], rot: [0, 0, side * 0.22], segments: 5, cast: true });
  g.add(rope);
  const knot = sphere(0.036, ropeMat, { pos: [side * (0.055 + Math.sin(0.22) * (ropeLen - 0.04)), -(ropeLen - 0.04) * Math.cos(0.22), 0], ws: 6, hs: 4 });
  g.add(knot);
  // tire
  const tire = new THREE.Group();
  const ring = torus(R, r, M.rubber, { rs: 6, ts: 14, cast: true, ...EDGE_SOFT });
  tire.add(ring);
  // lighter weathered sidewall ring on both faces
  for (const zz of [r * 0.72, -r * 0.72]) {
    const sw = torus(R * 0.99, 0.012, M.rubberGrey, { rs: 4, ts: 10, pos: [0, 0, zz], cast: false });
    tire.add(sw);
  }
  const N = 12;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU_;
    const rr = R + r * 0.86;
    const tread = box(0.064, 0.036, 0.105, M.rubberDark, {
      pos: [Math.cos(a) * rr, Math.sin(a) * rr, 0],
      rot: [0, 0, a + Math.PI / 2],
      cast: true,
    });
    tread.userData.noEdge = true;
    tire.add(tread);
  }
  tire.rotation.y = Math.PI / 2; // hole axis along X -> flat against hull side
  const tx = side * (r + 0.035);
  const ty = -(ropeLen + R + r - 0.02);
  tire.position.set(tx, ty, 0);
  g.add(tire);
  g.userData.tire = tire;
  g.userData.restY = ty;
  g.userData.side = side;
  g.userData.outer = R + r + 0.03;
  return g;
}

// ---------------------------------------------------------------------------
// Bow rail / grab rails built from a list of 3D points.
// ---------------------------------------------------------------------------
export function makeRail(points, opts = {}) {
  const g = new THREE.Group();
  const mat = opts.mat ?? M.steel;
  const rad = opts.radius ?? 0.02;
  const stdH = opts.stanchionH ?? 0.28;
  const curvePts = points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  const rail = tube(curvePts, rad, mat, { segments: opts.segments ?? 18, radialSegments: 5, cast: true });
  g.add(rail);
  if (opts.mid) {
    const midPts = curvePts.map((p) => new THREE.Vector3(p.x, p.y - stdH * 0.52, p.z));
    g.add(tube(midPts, rad * 0.78, mat, { segments: opts.segments ?? 18, radialSegments: 4, cast: true }));
  }
  // stanchions
  const n = opts.stanchions ?? 5;
  const curve = new THREE.CatmullRomCurve3(curvePts);
  for (let i = 0; i < n; i++) {
    const u = n === 1 ? 0.5 : i / (n - 1);
    const p = curve.getPointAt(clamp(u, 0.02, 0.98));
    const baseY = opts.baseYAt ? opts.baseYAt(p) : p.y - stdH;
    const h = Math.max(0.02, p.y - baseY);
    g.add(cyl(rad * 0.95, rad * 1.05, h, mat, { pos: [p.x, baseY + h / 2, p.z], segments: 6, cast: true }));
    if (opts.basePlates !== false) g.add(cyl(rad * 2.2, rad * 2.4, 0.02, mat, { pos: [p.x, baseY + 0.01, p.z], segments: 8 }));
  }
  return g;
}

// Grab rail along roof edges: straight bar with 2-3 feet.
export function makeGrabRail(len, opts = {}) {
  const g = new THREE.Group();
  const mat = opts.mat ?? M.steel;
  const h = opts.h ?? 0.075;
  const r = opts.r ?? 0.018;
  const bar = cyl(r, r, len, mat, { pos: [0, h, 0], rot: [Math.PI / 2, 0, 0], segments: 7, cast: true });
  g.add(bar);
  const n = opts.feet ?? 3;
  for (let i = 0; i < n; i++) {
    const z = lerp(-len / 2 + 0.05, len / 2 - 0.05, n === 1 ? 0.5 : i / (n - 1));
    g.add(cyl(r, r, h, mat, { pos: [0, h / 2, z], segments: 6 }));
    g.add(sphere(r * 1.25, mat, { pos: [0, h, z], ws: 6, hs: 4 }));
  }
  return g;
}

// ---------------------------------------------------------------------------
// Anchor, radar dome, antenna, radar reflector, outboard motor, flag, rod holder
// ---------------------------------------------------------------------------
export function makeAnchor(opts = {}) {
  const g = new THREE.Group();
  const mat = opts.mat ?? M.steel;
  const s = opts.scale ?? 1;
  // shank
  g.add(cyl(0.022 * s, 0.026 * s, 0.36 * s, mat, { pos: [0, 0.19 * s, 0], segments: 8, cast: true }));
  // ring
  g.add(torus(0.05 * s, 0.016 * s, mat, { pos: [0, 0.4 * s, 0], rs: 6, ts: 12, cast: true }));
  // stock crossbar
  g.add(cyl(0.016 * s, 0.016 * s, 0.3 * s, mat, { pos: [0, 0.34 * s, 0], rot: [0, 0, Math.PI / 2], segments: 7 }));
  // crown + flukes
  g.add(sphere(0.07 * s, mat, { pos: [0, 0.03 * s, 0], ws: 9, hs: 6 }));
  for (const dir of [-1, 1]) {
    const fl = rbox(0.075 * s, 0.19 * s, 0.04 * s, mat, { radius: 0.02, radiusSegments: 1, pos: [dir * 0.115 * s, 0.09 * s, 0], rot: [0, 0, -dir * 0.62], cast: true });
    g.add(fl);
    const tip = sphere(0.05 * s, mat, { pos: [dir * 0.185 * s, 0.165 * s, 0], ws: 8, hs: 5, cast: true });
    tip.scale.set(1.0, 0.75, 0.42);
    g.add(tip);
  }
  return g;
}

export function makeRadarDome(r = 0.15, opts = {}) {
  const g = new THREE.Group();
  const base = cyl(r * 0.72, r * 0.86, 0.07, opts.baseMat ?? M.steelSoft, { pos: [0, 0.035, 0], segments: 14, cast: true });
  const dome = sphere(r, opts.mat ?? M.white, { pos: [0, 0.07 + r * 0.42, 0], ws: 16, hs: 10, cast: true });
  dome.scale.set(1, 0.78, 1);
  const band = torus(r * 0.99, 0.014, opts.trimMat ?? M.steelSoft, { rs: 5, ts: 18, pos: [0, 0.085, 0], rot: [Math.PI / 2, 0, 0] });
  g.add(base, dome, band);
  return g;
}

export function makeAntenna(h = 0.9, opts = {}) {
  const g = new THREE.Group();
  const mat = opts.mat ?? M.white;
  const tilt = opts.tilt ?? 0.12;
  const a = new THREE.Group();
  a.rotation.x = tilt;
  a.add(cyl(0.007, 0.02, h, mat, { pos: [0, h / 2, 0], segments: 6, cast: true }));
  a.add(cyl(0.03, 0.035, 0.08, M.steelSoft, { pos: [0, 0.04, 0], segments: 8 }));
  a.add(sphere(0.02, M.orange, { pos: [0, h + 0.012, 0], ws: 6, hs: 5 }));
  g.add(a);
  return g;
}

export function makeRadarReflector(s = 1) {
  const g = new THREE.Group();
  g.add(cyl(0.014, 0.018, 0.22 * s, M.steel, { pos: [0, 0.11 * s, 0], segments: 6 }));
  const geo = new THREE.OctahedronGeometry(0.095 * s, 0);
  const o = new THREE.Mesh(geo, M.steelSoft);
  o.position.set(0, 0.3 * s, 0);
  o.castShadow = true;
  g.add(o);
  // inner crossed plates for a radar-reflector read
  g.add(box(0.02 * s, 0.17 * s, 0.17 * s, M.steel, { pos: [0, 0.3 * s, 0] }));
  g.add(box(0.17 * s, 0.17 * s, 0.02 * s, M.steel, { pos: [0, 0.3 * s, 0] }));
  return g;
}

export function makeOutboard(cowlMat = M.white, trimMat = M.teal) {
  const g = new THREE.Group();
  // transom clamp bracket
  g.add(rbox(0.2, 0.2, 0.09, M.steelSoft, { radius: 0.025, radiusSegments: 1, pos: [0, 0.02, 0.1], cast: true }));
  // cowling
  const cowl = rbox(0.3, 0.34, 0.42, cowlMat, { radius: 0.1, radiusSegments: 1, pos: [0, 0.26, -0.04], cast: true, ...EDGE });
  g.add(cowl);
  g.add(rbox(0.31, 0.07, 0.43, trimMat, { radius: 0.048, radiusSegments: 1, pos: [0, 0.16, -0.04], cast: true }));
  g.add(box(0.22, 0.02, 0.1, M.ink, { pos: [0, 0.435, -0.06] }));
  // leg / shaft
  g.add(rbox(0.11, 0.72, 0.17, trimMat, { radius: 0.03, radiusSegments: 1, pos: [0, -0.24, -0.06], cast: true, ...EDGE_SOFT }));
  // cavitation plate + lower unit + prop
  g.add(rbox(0.26, 0.03, 0.34, M.steelSoft, { radius: 0.012, radiusSegments: 1, pos: [0, -0.56, -0.1], cast: true }));
  const lu = sphere(0.1, M.steelSoft, { pos: [0, -0.66, -0.16], ws: 8, hs: 6, cast: true });
  lu.scale.set(0.8, 0.85, 1.9);
  g.add(lu);
  g.add(sphere(0.045, M.brass, { pos: [0, -0.66, -0.36], ws: 8, hs: 6 }));
  for (let i = 0; i < 3; i++) {
    const b = box(0.035, 0.13, 0.012, M.brass, { pos: [0, -0.66, -0.385], rot: [0, 0, (i / 3) * TAU_] });
    g.add(b);
  }
  // tiller handle
  g.add(cyl(0.02, 0.024, 0.36, M.steelSoft, { pos: [0.24, 0.2, 0.12], rot: [0.5, 0, -0.92], segments: 6, cast: true }));
  g.add(sphere(0.04, M.rubberDark, { pos: [0.4, 0.29, 0.26], ws: 8, hs: 6 }));
  return g;
}

export function makePennant(color = COLORS.orange, opts = {}) {
  const g = new THREE.Group();
  const w = opts.w ?? 0.36;
  const h = opts.h ?? 0.17;
  const shape = new THREE.Shape();
  shape.moveTo(0, h * 0.5);
  shape.lineTo(w, 0.015);
  shape.lineTo(0, -h * 0.5);
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape);
  const mat = new THREE.MeshToonMaterial({ color, side: THREE.DoubleSide, gradientMap: toon(0xffffff).gradientMap });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.x = 0.02;
  mesh.castShadow = true;
  mesh.userData.noEdge = true;
  g.add(mesh);
  g.userData.mesh = mesh;
  return g;
}

export function makeRodHolder(opts = {}) {
  const g = new THREE.Group();
  const ang = opts.angle ?? 0.55;
  const L = opts.len ?? 0.26;
  const mat = opts.mat ?? M.steelSoft;
  const tube_ = cyl(0.032, 0.036, L, mat, { pos: [0, L * 0.42, 0], rot: [0, 0, ang], segments: 8, cast: true });
  const cap = cyl(0.036, 0.036, 0.02, M.brass, { pos: [Math.sin(ang) * L * 0.86, Math.cos(ang) * L * 0.86, 0], rot: [0, 0, ang], segments: 8 });
  g.add(tube_, cap);
  return g;
}

// ---------------------------------------------------------------------------
// Ribbon canvas strips for sunshades. Builds strips spanning z0..z1 at height y,
// sagging gently in the middle; material double-sided.
// ---------------------------------------------------------------------------
export function makeCanvasStrips(opts) {
  const { x0, x1, z0, z1, y } = opts;
  const n = opts.strips ?? 5;
  const sag = opts.sag ?? 0.06;
  const widthRatio = opts.widthRatio ?? 0.78;
  const mat = opts.mat ?? toon(COLORS.netCream, { side: THREE.DoubleSide });
  const mat2 = opts.matAlt ?? null;
  const g = new THREE.Group();
  const segs = 6;
  const pitch = (x1 - x0) / n;
  const sw = pitch * widthRatio;
  for (let s = 0; s < n; s++) {
    const cx = x0 + pitch * (s + 0.5);
    const m = mat2 && s % 2 === 1 ? mat2 : mat;
    const pos = [];
    const idx = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const z = lerp(z0, z1, u);
      const dy = -sag * Math.sin(Math.PI * u) - 0.012 * Math.sin(u * Math.PI * 3 + s);
      // slight crosswise sag too
      const edgeDrop = 0.022;
      pos.push(cx - sw / 2, y + dy - edgeDrop, z, cx + sw / 2, y + dy - edgeDrop, z);
      if (i < segs) {
        const a = i * 2;
        idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, m);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.noEdge = true;
    g.add(mesh);
  }
  return g;
}

// Small bow/stern wave break & fender board helper for hanging a lifebuoy flat on a wall.
export function placeOnWall(obj, x, y, z, yaw) {
  obj.position.set(x, y, z);
  obj.rotation.y = yaw;
  return obj;
}

export { shade };
