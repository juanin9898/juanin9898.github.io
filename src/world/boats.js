// 「潮見港 · 太阳雨」 — harbor boats: four moored fishing boats / sportfisher with
// lofted hulls, glazed wheelhouses with full interiors, fittings, fenders and
// live mooring ropes. Built by createBoats() and animated through onUpdate().
import * as THREE from 'three';
import { COLORS, BASE, BOATS, BOLLARDS, BOLLARD } from '../core/constants.js';
import {
  toon, toonRamp, metal, glass, emissive, box, rbox, cyl, sphere, torus, tube, quad, canvasTexture, addEdges, outlineHull, onUpdate,
  mulberry32, randRange, lerp, clamp, smoothstep, TAU, FONT_JP, FONT_LATIN, FONT_HAND, FONT_SERIF, wobble,
} from '../core/utils.js';
import {
  createHullGeometry, createDeckGeometry, createTransomGeometry, rubRailPath, makeHullPalette,
  deckYAt, deckYAtZ, sheerAt, halfBeamAt, zAtT, tAtZ, keelAt, hullPoint,
} from './boats_hull.js';
import {
  M, EDGE, EDGE_SOFT, makeGlassPane, makeWindowUnit, makeCleat, makeCrate, makeFishCrateStack, makeCooler, makeBucket,
  makeNetHeap, makeRopeCoil, makeFloatBuoy, makeLifebuoy, makeFender, makeRail, makeGrabRail, makeAnchor, makeRadarDome,
  makeAntenna, makeRadarReflector, makeOutboard, makePennant, makeRodHolder, makeCanvasStrips, shade,
} from './boats_parts.js';
import { buildInterior, getInteriorTextures, buildWheel } from './boats_interior.js';
import { DynamicRope, LooseRope, makeBollardWrap } from './boats_rope.js';

const PI = Math.PI;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------------------
// Hull configs (x, z, yaw, length & beam come straight from BOATS).
// zStern/zBow are the effective hull ends; umikaze & minato are trimmed/shifted
// slightly along their own centreline so their sterns clear each other at the
// back quay (the raw berth constants overlap by ~0.47 m).
// ---------------------------------------------------------------------------
const HULL_SPECS = {
  shio: {
    zStern: -2.5, zBow: 2.84, draft: 0.46, freeboard: 0.64, sternRise: 0.06, bowRise: 0.36, bowPow: 0.82,
    transomW: 0.80, midshipT: 0.42, bilgeW: 0.80, bilgeY: 0.035, bottomPow: 0.85, flarePow: 0.86, keelRocker: 0.5,
    gunwaleInset: 0.036, deckCamber: 0.036, algaeTop: 0.055, bootTop: 0.10,
    stripeTopOff: 0.21, stripeH: 0.13, stripeGap: 0.045, accentH: 0.05,
    bottom: 0xcfe2dc, algae: 0x8cc2b2, deck: 0xc7dbd6, deckLight: 0xe4efeb, deckDark: 0xa2c0bd, rust: 0xb76847,
    scuppers: [{ t: 0.2, drop: 0.36, strength: 0.5 }, { t: 0.46, drop: 0.36, strength: 0.58 }, { t: 0.7, drop: 0.35, strength: 0.45 }],
    camSide: -1, hero: true,
  },
  sakae: {
    zStern: -2.04, zBow: 2.44, draft: 0.42, freeboard: 0.60, sternRise: 0.05, bowRise: 0.33, bowPow: 0.78,
    transomW: 0.84, midshipT: 0.40, bilgeW: 0.82, bilgeY: 0.03, bottomPow: 0.8, flarePow: 0.88, keelRocker: 0.46,
    gunwaleInset: 0.035, deckCamber: 0.034, algaeTop: 0.055, bootTop: 0.098,
    stripeTopOff: 0.2, stripeH: 0.125, stripeGap: 0.042, accentH: 0.048,
    bottom: 0xd3e3dc, algae: 0x93c5b2, deck: 0xcbdcd6, deckLight: 0xe8f0ea, deckDark: 0xa8c1ba, rust: 0xb76847,
    scuppers: [{ t: 0.24, drop: 0.35, strength: 0.45 }, { t: 0.52, drop: 0.35, strength: 0.6 }],
    camSide: 1, hero: false,
  },
  minato: {
    zStern: -1.88, zBow: 2.05, draft: 0.40, freeboard: 0.57, sternRise: 0.045, bowRise: 0.30, bowPow: 0.86,
    transomW: 0.78, midshipT: 0.44, bilgeW: 0.80, bilgeY: 0.03, bottomPow: 0.86, flarePow: 0.88, keelRocker: 0.45,
    gunwaleInset: 0.035, deckCamber: 0.032, algaeTop: 0.052, bootTop: 0.094,
    stripeTopOff: 0.19, stripeH: 0.12, stripeGap: 0.04, accentH: 0.046,
    bottom: 0xd4e2dc, algae: 0x95c6b4, deck: 0xccdad6, deckLight: 0xeaf1ec, deckDark: 0xa9bfbb, rust: 0xb76847,
    scuppers: [{ t: 0.26, drop: 0.34, strength: 0.5 }, { t: 0.56, drop: 0.34, strength: 0.45 }],
    camSide: -1, hero: false,
  },
  umikaze: {
    zStern: -1.95, zBow: 2.85, draft: 0.50, freeboard: 0.66, sternRise: 0.04, bowRise: 0.54, bowPow: 1.02,
    transomW: 0.84, midshipT: 0.45, bilgeW: 0.70, bilgeY: -0.028, bottomPow: 1.3, bowBottomPow: 0.28, flarePow: 0.76, keelRocker: 0.36,
    gunwaleInset: 0.038, deckCamber: 0.04, algaeTop: 0.055, bootTop: 0.10,
    stripeTopOff: 0.2, stripeH: 0.14, stripeGap: 0.05, accentH: 0.05,
    bottom: 0xc6dcdf, algae: 0x86bfb4, deck: 0xc9dad9, deckLight: 0xe6efee, deckDark: 0xa3bfc2, rust: 0xb76847,
    scuppers: [{ t: 0.18, drop: 0.36, strength: 0.45 }, { t: 0.42, drop: 0.36, strength: 0.5 }, { t: 0.68, drop: 0.36, strength: 0.4 }],
    camSide: 1, hero: true,
  },
};

// Wheelhouse / deck layouts.
const LAYOUTS = {
  shio: {
    flip: false,
    cabin: { zBack: -0.25, zFront: 1.05, W: 1.30, H: 1.12, t: 0.055 },
    sideWindows: [{ z0: -0.10, z1: 0.50, y0: 0.43, y1: 1.055, droplets: 5, seed: 11 }, { z0: 0.57, z1: 0.94, y0: 0.43, y1: 1.055, droplets: 0, seed: 3 }],
    frontOpenings: [{ x0: -0.50, x1: -0.05, y0: 0.44, y1: 1.06, droplets: 6, seed: 5, mullion: 0.15 }, { x0: 0.05, x1: 0.50, y0: 0.44, y1: 1.06, droplets: 0 }],
    backOpenings: [{ x0: -0.06, x1: 0.36, y0: 0.03, y1: 1.02, door: true }, { x0: -0.52, x1: -0.16, y0: 0.44, y1: 1.0, droplets: 3, seed: 23 }],
    reg: 'SM-217', regY: 0.3, regZ: 0.70, consoleW: 0.96, wiper: true, frameColor: 0x27495a, curtain: 0xff8d6e,
    tune: { radarXf: 0.29, fishXf: 0.0, fishOff: 0.03, thermosOff: 0.095, mugOff: -0.085, omamori: 'bow', omamoriDrop: 0.3 },
  },
  sakae: {
    flip: true,
    cabin: { zBack: -0.10, zFront: 0.98, W: 1.20, H: 1.04, t: 0.055 },
    sideWindows: [{ z0: 0.0, z1: 0.42, y0: 0.40, y1: 0.98, droplets: 4, seed: 31 }, { z0: 0.49, z1: 0.86, y0: 0.40, y1: 0.98, droplets: 0 }],
    frontOpenings: [{ x0: -0.40, x1: -0.04, y0: 0.03, y1: 0.96, door: true }, { x0: 0.04, x1: 0.42, y0: 0.41, y1: 0.97, droplets: 5, seed: 17 }],
    backOpenings: [{ x0: -0.43, x1: -0.05, y0: 0.41, y1: 0.95, droplets: 3, seed: 9 }, { x0: 0.05, x1: 0.43, y0: 0.41, y1: 0.95 }],
    reg: 'SM-308', regY: 0.28, regZ: 0.62, consoleW: 0.82, wiper: false, frameColor: 0x27495a, curtain: 0x3d8fd2,
    tune: { radarXf: 0.12, fishXf: 0.02, fishOff: 0.085, thermosOff: 0.055, thermosXf: 0.45, mugOff: -0.075, omamori: 'aft', tideZf: 0.30 },
  },
  minato: {
    flip: true,
    cabin: { zBack: -0.02, zFront: 0.86, W: 1.12, H: 1.06, t: 0.052 },
    sideWindows: [{ z0: 0.06, z1: 0.375, y0: 0.38, y1: 1.0, droplets: 4, seed: 41 }, { z0: 0.44, z1: 0.76, y0: 0.38, y1: 1.0, droplets: 0 }],
    frontOpenings: [{ x0: -0.36, x1: -0.02, y0: 0.03, y1: 0.98, door: true }, { x0: 0.04, x1: 0.38, y0: 0.39, y1: 0.99, droplets: 5, seed: 29 }],
    backOpenings: [{ x0: -0.38, x1: -0.04, y0: 0.39, y1: 0.97, droplets: 3, seed: 13 }, { x0: 0.04, x1: 0.38, y0: 0.39, y1: 0.97 }],
    reg: 'SM-142', regY: 0.26, regZ: 0.52, consoleW: 0.74, wiper: true, frameColor: 0x27495a, curtain: 0xffd348,
    tune: { radarXf: 0.22, fishXf: 0.46, fishOff: -0.05, thermosOff: 0.19, thermosXf: 0.46, mugOff: 0.19, mugXf: 0.30, omamori: 'aft', cd: 0.31, cdF: 0.41, radarSize: [0.145, 0.122], fishSize: [0.105, 0.088] },
  },
  umikaze: {
    flip: false,
    cabin: { zBack: 0.12, zFront: 1.74, W: 1.62, H: 1.08, t: 0.058 },
    sideWindows: [{ z0: 0.30, z1: 0.925, y0: 0.43, y1: 1.02, droplets: 6, seed: 51 }, { z0: 0.99, z1: 1.56, y0: 0.43, y1: 1.02, droplets: 4, seed: 61 }],
    frontOpenings: [{ x0: -0.64, x1: -0.24, y0: 0.44, y1: 1.02, droplets: 0 }, { x0: -0.16, x1: 0.16, y0: 0.44, y1: 1.02, droplets: 6, seed: 7, mullion: 0.1 }, { x0: 0.24, x1: 0.64, y0: 0.44, y1: 1.02, droplets: 3, seed: 77 }],
    backOpenings: [{ x0: -0.44, x1: 0.42, y0: 0.04, y1: 1.02, door: true }, { x0: 0.50, x1: 0.70, y0: 0.44, y1: 0.96 }, { x0: -0.70, x1: -0.50, y0: 0.44, y1: 0.96 }],
    reg: 'SM-509', regY: 0.32, regZ: 0.96, consoleW: 1.04, wiper: true, frameColor: 0x1d3a4c, curtain: 0x2d7f86, bench: true,
    tune: { radarXf: 0.27, fishXf: -0.06, fishOff: 0.03, thermosOff: 0.07, thermosXf: 0.46, mugOff: -0.05, omamori: 'bow', tideZf: 0.40 },
  },
};

// ---------------------------------------------------------------------------
// Shared materials
// ---------------------------------------------------------------------------
function makeHullMaterial() {
  const mat = new THREE.MeshToonMaterial({ color: 0xffffff, vertexColors: true, gradientMap: toonRamp() });
  // Slight painted-gloss sheen: soft directional highlight + faint fresnel lift.
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vHullWPos;\nvarying vec3 vHullWNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHullWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvHullWNormal = normalize(mat3(modelMatrix) * objectNormal);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vHullWPos;\nvarying vec3 vHullWNormal;')
      .replace(
        '#include <opaque_fragment>',
        [
          'vec3 hullN = normalize(vHullWNormal);',
          'vec3 hullV = normalize(cameraPosition - vHullWPos);',
          'float hullSheen = pow(max(dot(hullN, normalize(vec3(0.42, 0.62, 0.66))), 0.0), 16.0);',
          'float hullRim = pow(1.0 - clamp(dot(hullN, hullV), 0.0, 1.0), 3.4) * 0.16;',
          'gl_FragColor.rgb += vec3(1.0, 0.985, 0.94) * (hullSheen * 0.34 + hullRim);',
          '#include <opaque_fragment>',
        ].join('\n')
      );
  };
  mat.customProgramCacheKey = () => 'harbor-hull-gloss-v1';
  return mat;
}
const HULL_MAT = makeHullMaterial();
const DECK_MAT = new THREE.MeshToonMaterial({ color: 0xffffff, vertexColors: true, gradientMap: toonRamp() });
const INK_SHELL_OPTS = { scale: 1.011, color: COLORS.ink, opacity: 0.92 };

const _Y = new THREE.Vector3(0, 1, 0);

// Cylinder strut between two points.
function strut(parent, a, b, radius, mat, opts = {}) {
  const av = Array.isArray(a) ? new THREE.Vector3(a[0], a[1], a[2]) : a;
  const bv = Array.isArray(b) ? new THREE.Vector3(b[0], b[1], b[2]) : b;
  const d = new THREE.Vector3().subVectors(bv, av);
  const len = d.length();
  const geo = new THREE.CylinderGeometry(opts.rTop ?? radius, opts.rBot ?? radius, len, opts.segments ?? 8, 1, false);
  const m = new THREE.Mesh(geo, mat);
  m.position.copy(av).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(_Y, d.normalize());
  m.castShadow = opts.cast ?? true;
  m.receiveShadow = true;
  m.userData.noEdge = true;
  parent.add(m);
  return m;
}

function addBall(parent, x, y, z, r, mat, opts = {}) {
  const s = sphere(r, mat, { pos: [x, y, z], ws: opts.ws ?? 8, hs: opts.hs ?? 6, cast: opts.cast ?? false });
  parent.add(s);
  return s;
}

// ---------------------------------------------------------------------------
// Text decals on hulls and walls
// ---------------------------------------------------------------------------
function makeNamePlate(text, opts = {}) {
  const W = opts.texW ?? 640, H = opts.texH ?? 160;
  const tex = canvasTexture(W, H, (ctx) => {
    ctx.clearRect(0, 0, W, H);
    const weight = opts.weight ?? 800;
    const font = opts.font ?? FONT_JP;
    let size = opts.fontSize ?? 108;
    const fit = () => {
      ctx.font = `${weight} ${size}px ${font}`;
      const m = ctx.measureText(text);
      if (m.width > W * 0.9) {
        size = Math.floor(size * (W * 0.9) / m.width);
        ctx.font = `${weight} ${size}px ${font}`;
      }
    };
    fit();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    if (opts.stroke) {
      ctx.lineWidth = opts.strokeW ?? 9;
      ctx.strokeStyle = opts.stroke;
      ctx.strokeText(text, W / 2, H / 2 + 4);
    }
    if (opts.shadow) {
      ctx.fillStyle = opts.shadow;
      ctx.fillText(text, W / 2 + 4, H / 2 + 8);
    }
    ctx.fillStyle = opts.color ?? '#ffffff';
    ctx.fillText(text, W / 2, H / 2 + 4);
    if (opts.underline) {
      ctx.fillStyle = opts.underline;
      ctx.fillRect(W * 0.22, H * 0.86, W * 0.56, 7);
    }
  });
  const w = opts.w ?? 0.66;
  const h = opts.h ?? w * (H / W);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.03, toneMapped: false, depthWrite: false, side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.renderOrder = 4;
  mesh.userData.noCast = true;
  mesh.userData.noEdge = true;
  return mesh;
}

// Tangent frame on the hull skin for name plates (text reads bow -> stern on stbd, stern -> bow on port? no: left-to-right for a viewer).
function placeOnHull(mesh, cfg, t, y, side, out = 0.02) {
  const P = hullPoint(cfg, t, y, side, out);
  const dt = 0.02, dy = 0.02;
  const Pz1 = hullPoint(cfg, Math.min(1, t + dt), y, side, 0);
  const Pz0 = hullPoint(cfg, Math.max(0, t - dt), y, side, 0);
  const Py1 = hullPoint(cfg, t, y + dy, side, 0);
  const Py0 = hullPoint(cfg, t, y - dy, side, 0);
  const Ty = Py1.sub(Py0).normalize();
  const Tz = Pz1.sub(Pz0).normalize();
  const right = Tz.clone().multiplyScalar(-side).normalize();
  let normal = new THREE.Vector3().crossVectors(right, Ty).normalize();
  if (normal.x * side < 0) normal.negate();
  const upO = new THREE.Vector3().crossVectors(normal, right).normalize();
  // re-orthogonalise right
  right.crossVectors(upO, normal).normalize();
  if (right.z * -side < 0) right.negate();
  const m = new THREE.Matrix4().makeBasis(right, upO, normal);
  mesh.quaternion.setFromRotationMatrix(m);
  mesh.position.copy(P);
  return mesh;
}

// Decorative stickers / plates on the cabin sides.
function addSideDecal(parent, mesh, x, y, z, side) {
  mesh.position.set(x + side * 0.008, y, z);
  mesh.rotation.y = side * PI / 2;
  parent.add(mesh);
  return mesh;
}

// ---------------------------------------------------------------------------
// Wall pieces with rectangular openings, built directly in boat coordinates.
// axis 'z': wall plane x = at, spans z in [a0,a1]; axis 'x': plane z = at, spans x.
// ---------------------------------------------------------------------------
function buildWallPieces(parent, { axis, span, at, thick, yBottom, yTop, openings, mat }) {
  const edges = new Set([span[0], span[1]]);
  for (const o of openings) {
    edges.add(clamp(o.a0, span[0], span[1]));
    edges.add(clamp(o.a1, span[0], span[1]));
  }
  const coords = [...edges].sort((a, b) => a - b);
  const pieces = [];
  for (let i = 0; i < coords.length - 1; i++) {
    const a0 = coords[i], a1 = coords[i + 1];
    if (a1 - a0 < 1e-4) continue;
    const mid = (a0 + a1) / 2;
    const cover = openings.filter((o) => mid > o.a0 && mid < o.a1).sort((p, q) => p.y0 - q.y0);
    let y = yBottom;
    for (const o of cover) {
      if (o.y0 > y + 1e-4) pieces.push([a0, a1, y, Math.min(o.y0, yTop)]);
      y = Math.max(y, o.y1);
    }
    if (yTop > y + 1e-4) pieces.push([a0, a1, y, yTop]);
  }
  for (const [a0, a1, b0, b1] of pieces) {
    if (b1 - b0 < 0.004) continue;
    const len = a1 - a0, h = b1 - b0, ac = (a0 + a1) / 2, bc = (b0 + b1) / 2;
    const mesh = axis === 'z'
      ? box(thick, h, len, mat, { pos: [at, bc, ac], cast: true, ...EDGE_SOFT })
      : box(len, h, thick, mat, { pos: [ac, bc, at], cast: true, ...EDGE_SOFT });
    parent.add(mesh);
  }
}

// Door frame / slid-open panel in an opening (no glass).
function addDoorTrim(parent, { side, at, thick, a0, a1, y0, y1, frameMat, leafMat, leafSide = 1, thresholdMat }) {
  const ft = 0.034;
  const fw = a1 - a0, fh = y1 - y0;
  const bars = [];
  const along = (a, b, yc, len, horiz) => {
    if (side === 'x') {
      return horiz
        ? box(len, ft, thick + 0.035, frameMat, { pos: [a, yc, at], cast: true, ...EDGE_SOFT })
        : box(ft, len, thick + 0.035, frameMat, { pos: [a, yc, at], cast: true, ...EDGE_SOFT });
    }
    return horiz
      ? box(thick + 0.035, ft, len, frameMat, { pos: [at, yc, a], cast: true, ...EDGE_SOFT })
      : box(thick + 0.035, len, ft, frameMat, { pos: [at, yc, a], cast: true, ...EDGE_SOFT });
  };
  const c0 = (a0 + a1) / 2, yc = (y0 + y1) / 2;
  bars.push(along(c0, 0, y1 + ft / 2, fw + ft * 2, true));
  bars.push(along(c0, 0, y0 + ft / 2, fw, true));
  bars.push(along(a0 + ft / 2, 0, yc, fh, false));
  bars.push(along(a1 - ft / 2, 0, yc, fh, false));
  for (const b of bars) parent.add(b);
  // half-open door leaf slid to one side, slightly outside the wall plane
  if (leafMat) {
    const lw = fw * 0.62;
    const lc = a1 + lw * 0.16;
    const off = thick / 2 + 0.022;
    const leaf = new THREE.Group();
    const panel = rbox(side === 'x' ? lw : 0.035, fh - 0.05, side === 'x' ? 0.035 : lw, leafMat, { radius: 0.02, radiusSegments: 1, cast: true, ...EDGE_SOFT });
    leaf.add(panel);
    const win = side === 'x'
      ? box(lw * 0.62, fh * 0.36, 0.045, M.glassDeep, { pos: [0, fh * 0.18, 0] })
      : box(0.045, fh * 0.36, lw * 0.62, M.glassDeep, { pos: [0, fh * 0.18, 0] });
    leaf.add(win);
    leaf.add(sphere(0.022, M.brass, { pos: [side === 'x' ? lw * 0.36 : 0.03, 0, side === 'x' ? 0.03 : lw * 0.36], ws: 6, hs: 5 }));
    if (side === 'x') leaf.position.set(lc, yc, at - leafSide * off);
    else leaf.position.set(at - leafSide * off, yc, lc);
    parent.add(leaf);
  }
}

// ---------------------------------------------------------------------------
// Cabin (wheelhouse shell, glazing, roof, trim). Returns metrics.
// ---------------------------------------------------------------------------
function buildCabin(boat) {
  const { hullCfg: cfg, layout: L, root, glassMat, accentMat, accent2Mat, stripeMat } = boat;
  const c = L.cabin;
  const t = c.t;
  const hw = c.W / 2;
  const zc = (c.zBack + c.zFront) / 2;
  const floorY = deckYAtZ(cfg, zc) - 0.012;
  const yB = floorY - 0.05;
  const yT = floorY + c.H;
  const group = new THREE.Group();
  group.name = 'cabin';
  root.add(group);
  const wallMat = M.cabin;
  const frameMat = toon(L.frameColor ?? 0x27495a);

  const sideOpen = L.sideWindows.map((o) => ({ a0: o.z0, a1: o.z1, y0: floorY + o.y0, y1: floorY + o.y1 }));
  for (const s of [-1, 1]) {
    buildWallPieces(group, { axis: 'z', span: [c.zBack, c.zFront], at: s * (hw - t / 2), thick: t, yBottom: yB, yTop: yT, openings: sideOpen, mat: wallMat });
  }
  const doorTrimOpts = { side: 'x', thick: t, frameMat };
  // front wall (+Z)
  buildWallPieces(group, {
    axis: 'x', span: [-hw, hw], at: c.zFront - t / 2, thick: t, yBottom: yB, yTop: yT, mat: wallMat,
    openings: L.frontOpenings.map((o) => ({ a0: o.x0, a1: o.x1, y0: floorY + o.y0, y1: floorY + o.y1 })),
  });
  // back wall (-Z)
  buildWallPieces(group, {
    axis: 'x', span: [-hw, hw], at: c.zBack + t / 2, thick: t, yBottom: yB, yTop: yT, mat: wallMat,
    openings: L.backOpenings.map((o) => ({ a0: o.x0, a1: o.x1, y0: floorY + o.y0, y1: floorY + o.y1 })),
  });

  const fd = t + 0.036;
  const ft = 0.032;
  // side windows on both walls
  for (const s of [-1, 1]) {
    L.sideWindows.forEach((o, i) => {
      const u = makeWindowUnit(o.z1 - o.z0, o.y1 - o.y0, {
        frameMat, glassMat, frameDepth: fd, frameThick: ft, streak: 1, droplets: s === cfg.camSide ? (o.droplets ?? 0) : (o.droplets ? 3 : 0), seed: (o.seed ?? 1) + (s > 0 ? 100 : 0),
      });
      u.position.set(s * (hw - t / 2), floorY + (o.y0 + o.y1) / 2, (o.z0 + o.z1) / 2);
      u.rotation.y = s * PI / 2;
      group.add(u);
    });
  }
  // front & back walls: windows and doors
  const addEndOpenings = (list, atZ, yaw, isFront) => {
    list.forEach((o) => {
      const y0 = floorY + o.y0, y1 = floorY + o.y1;
      if (o.door) {
        addDoorTrim(group, { ...doorTrimOpts, at: atZ, a0: o.x0, a1: o.x1, y0, y1 });
      } else {
        const u = makeWindowUnit(o.x1 - o.x0, o.y1 - o.y0, {
          frameMat, glassMat, frameDepth: isFront ? fd + 0.008 : fd, frameThick: ft, streak: 1, droplets: o.droplets ?? 0, seed: o.seed ?? 5, mullion: o.mullion,
        });
        u.position.set((o.x0 + o.x1) / 2, (y0 + y1) / 2, atZ);
        u.rotation.y = yaw;
        group.add(u);
      }
    });
  };
  addEndOpenings(L.frontOpenings, c.zFront - t / 2, 0, true);
  addEndOpenings(L.backOpenings, c.zBack + t / 2, PI, false);

  // accent bands around the cabin exterior
  const bandY = floorY + 0.07;
  for (const s of [-1, 1]) {
    group.add(box(0.022, 0.055, c.zFront - c.zBack, accentMat, { pos: [s * (hw + 0.006), bandY, zc], cast: false }));
    group.add(box(0.02, 0.018, c.zFront - c.zBack, accent2Mat, { pos: [s * (hw + 0.007), bandY + 0.05, zc], cast: false }));
  }
  group.add(box(c.W + 0.028, 0.055, 0.022, accentMat, { pos: [0, bandY, c.zFront + 0.006], cast: false }));
  group.add(box(c.W + 0.028, 0.018, 0.02, accent2Mat, { pos: [0, bandY + 0.05, c.zFront + 0.007], cast: false }));
  group.add(box(c.W + 0.028, 0.055, 0.022, accentMat, { pos: [0, bandY, c.zBack - 0.006], cast: false }));

  // roof slab + visor + trim + rails
  const roofW = c.W + 0.11;
  const roofL = c.zFront - c.zBack + 0.17;
  const roofC = zc + 0.012;
  const roofY = yT + 0.038;
  const roof = rbox(roofW, 0.075, roofL, M.cabin, { radius: 0.045, radiusSegments: 2, pos: [0, roofY, roofC], cast: true, ...EDGE });
  group.add(roof);
  const roofTop = roofY + 0.0375;
  const visorMat = accentMat;
  const visor = rbox(roofW * 0.84, 0.04, 0.2, visorMat, { radius: 0.02, radiusSegments: 1, pos: [0, roofY - 0.01, c.zFront + 0.135], rot: [0.24, 0, 0], cast: true, ...EDGE_SOFT });
  group.add(visor);
  // roof edge trim
  for (const s of [-1, 1]) group.add(box(0.024, 0.032, roofL - 0.08, accentMat, { pos: [s * (roofW / 2 - 0.004), roofY, roofC], cast: false }));
  group.add(box(roofW - 0.08, 0.032, 0.024, accent2Mat, { pos: [0, roofY, c.zBack - 0.012], cast: false }));
  // roof grab rails
  for (const s of [-1, 1]) {
    const gr = makeGrabRail(Math.min(roofL * 0.5, 0.9), { mat: s > 0 ? M.steel : M.steel, h: 0.07, r: 0.017 });
    gr.position.set(s * (roofW / 2 - 0.06), roofTop, roofC - 0.06);
    group.add(gr);
  }

  // cabin sides: registration number + accent underline
  const regTex = L.reg;
  for (const s of [-1, 1]) {
    const plate = makeNamePlate(regTex, { w: 0.42, texW: 384, texH: 104, color: '#21495a', font: FONT_LATIN, weight: 800, fontSize: 82, underline: s > 0 ? '#e8623f' : '#2d7f86', doubleSide: false });
    addSideDecal(group, plate, s * hw, floorY + L.regY, L.regZ, s);
    // small brass maker's badge on the front pillar
    const badge = box(0.014, 0.055, 0.075, M.brass, { pos: [s * (hw + 0.006), floorY + c.H - 0.085, c.zFront - 0.075], cast: false });
    group.add(badge);
  }

  // nav lights on cabin front corners (port red, starboard green)
  const lightBaseR = rbox(0.05, 0.09, 0.05, toon(0x243a44), { radius: 0.015, radiusSegments: 1, pos: [-(hw + 0.015), floorY + c.H - 0.06, c.zFront - 0.02], cast: false });
  const lightBaseG = rbox(0.05, 0.09, 0.05, toon(0x243a44), { radius: 0.015, radiusSegments: 1, pos: [hw + 0.015, floorY + c.H - 0.06, c.zFront - 0.02], cast: false });
  group.add(lightBaseR, lightBaseG);
  const lampR = sphere(0.028, emissive(0xff5a4a, 1.05), { pos: [-(hw + 0.045), floorY + c.H - 0.05, c.zFront - 0.02], ws: 8, hs: 6 });
  const lampG = sphere(0.028, emissive(0x4fe898, 1.0), { pos: [hw + 0.045, floorY + c.H - 0.05, c.zFront - 0.02], ws: 8, hs: 6 });
  group.add(lampR, lampG);

  // door header position for the interior omamori (front-wall door on flipped boats)
  const frontDoor = L.frontOpenings.find((o) => o.door);
  const backDoor = L.backOpenings.find((o) => o.door);
  let doorHeader = null;
  if (frontDoor) doorHeader = { x: (frontDoor.x0 + frontDoor.x1) / 2, y: floorY + frontDoor.y1 - 0.03, z: c.zFront - t - 0.02 };
  else if (backDoor) doorHeader = { x: (backDoor.x0 + backDoor.x1) / 2, y: floorY + backDoor.y1 - 0.03, z: c.zBack + t + 0.02 };

  // interior
  const interior = buildInterior({
    W: c.W, H: c.H, L: roofL, zBack: c.zBack, zFront: c.zFront, floorY, wallT: t, camSide: cfg.camSide, hero: !!cfg.hero,
    accentMat, soleMat: L.soleMat ?? (boat.spec.type === 'sport' ? M.teak : M.floor), consoleW: L.consoleW,
    windowPanes: L.sideWindows.map((o) => ({ z0: o.z0, z1: o.z1 })), sill: floorY + Math.max(...L.sideWindows.map((o) => o.y0)), winTop: floorY + Math.max(...L.sideWindows.map((o) => o.y1)),
    doorHeader, flip: !!L.flip, tune: L.tune, omamoriDrop: L.tune?.omamoriDrop, bench: !!L.bench, benchTop: L.bench ? 0.23 : 0, curtainMat: toon(L.curtain ?? COLORS.orange, { emissive: new THREE.Color(L.curtain ?? COLORS.orange).multiplyScalar(0.25), emissiveIntensity: 0.5 }),
    seed: boat.seed ?? 0,
  });
  group.add(interior.group);

  return { group, floorY, yT, roofY, roofTop, roofW, roofL, roofC, hw, t, zc, doorHeader, interior };
}

// Windshield wiper: thin dark arm + blade on a front pane.
function addWiper(parent, x, y, z, len = 0.26, angle = -0.5) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.z = angle;
  const arm = box(0.016, len, 0.016, M.ink, { pos: [0, len / 2, 0], cast: false });
  const blade = box(0.03, len * 0.72, 0.02, M.screenDark, { pos: [0.006, len * 0.6, 0.014], rot: [0, 0, 0.14], cast: false });
  const hub = cyl(0.028, 0.032, 0.03, M.steelSoft, { pos: [0, -0.01, 0], rot: [PI / 2, 0, 0], segments: 8 });
  g.add(arm, blade, hub);
  parent.add(g);
  return g;
}

export { HULL_SPECS, LAYOUTS, strut, addBall, makeNamePlate, placeOnHull, addSideDecal, buildWallPieces, addDoorTrim, buildCabin, addWiper };

// ---------------------------------------------------------------------------
// Deck / hull fitting helpers
// ---------------------------------------------------------------------------
function deckTop(cfg, x, z) {
  const t = tAtZ(cfg, z);
  const hb = Math.max(0.02, halfBeamAt(cfg, t) - cfg.gunwaleInset);
  const u = clamp(x / hb, -1, 1);
  return deckYAt(cfg, t) + (cfg.deckCamber ?? 0.035) * (1 - u * u);
}

function cleatDeckPos(cfg, t, side, inset = 0.2) {
  const z = zAtT(cfg, t);
  const hb = halfBeamAt(cfg, t);
  const x = side * Math.max(0.08, hb - inset);
  return V3(x, deckTop(cfg, x, z) - 0.002, z);
}

function addHullShell(boat) {
  const { hullCfg: cfg, root } = boat;
  const hull = new THREE.Mesh(createHullGeometry(cfg), HULL_MAT);
  hull.name = 'hull';
  outlineHull(hull, INK_SHELL_OPTS);
  root.add(hull);
  const deck = new THREE.Mesh(createDeckGeometry(cfg), DECK_MAT);
  deck.name = 'deck';
  root.add(deck);
  const transom = new THREE.Mesh(createTransomGeometry(cfg), HULL_MAT);
  transom.name = 'transom';
  root.add(transom);
  // scupper slots + rust streak roots
  for (const s of cfg.scuppers) {
    const y = sheerAt(cfg, s.t) - s.drop + 0.03;
    const hb = halfBeamAt(cfg, s.t);
    for (const side of [-1, 1]) {
      // follow the hull's local flare at the scupper height
      const z = zAtT(cfg, s.t);
      const sc = box(0.03, 0.045, 0.09, toon(0x1f3a48), { pos: [side * (hb * 0.985 - 0.01), y, z], cast: false });
      root.add(sc);
      const lip = box(0.045, 0.016, 0.11, M.white, { pos: [side * (hb * 0.985 - 0.008), y - 0.03, z], cast: false });
      root.add(lip);
    }
  }
  return { hull, deck, transom };
}

function addRubRail(boat, railMat) {
  const { hullCfg: cfg, root } = boat;
  const railPts = rubRailPath(cfg);
  root.add(tube(railPts, 0.045, railMat, { segments: 46, radialSegments: 6, cast: true, name: 'rub-rail' }));
  const hb0 = halfBeamAt(cfg, 0), yS0 = sheerAt(cfg, 0), zS0 = cfg.zStern;
  root.add(tube([V3(-hb0 + 0.05, yS0 + 0.008, zS0 - 0.012), V3(0, yS0 + 0.02, zS0 - 0.03), V3(hb0 - 0.05, yS0 + 0.008, zS0 - 0.012)], 0.047, railMat, { segments: 9, radialSegments: 5, cast: true }));
  // thin navy strake below the rail on each side
  const ts = [0.02, 0.1, 0.2, 0.32, 0.44, 0.56, 0.68, 0.79, 0.88, 0.94];
  for (const side of [-1, 1]) {
    const pts = ts.map((t) => V3(side * (halfBeamAt(cfg, t) + 0.006), sheerAt(cfg, t) - 0.095, zAtT(cfg, t)));
    root.add(tube(pts, 0.017, M.navy, { segments: 15, radialSegments: 4, cast: false }));
  }
  // bow stem band + collar + bow eye
  const yS = sheerAt(cfg, 1), zB = cfg.zBow;
  const stem = rbox(0.085, 0.54, 0.075, railMat, { radius: 0.03, radiusSegments: 1, pos: [0, yS - 0.24, zB - 0.025], rot: [-0.08, 0, 0], cast: true, ...EDGE_SOFT });
  root.add(stem);
  root.add(rbox(0.14, 0.06, 0.11, M.brass, { radius: 0.024, radiusSegments: 1, pos: [0, yS + 0.032, zB - 0.035], cast: true }));
  root.add(torus(0.045, 0.016, M.steel, { pos: [0, yS - 0.27, zB + 0.012], rot: [0, PI / 2, 0], rs: 6, ts: 10 }));
}

function addHatch(parent, x, y, z, w, d, opts = {}) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = opts.yaw ?? 0;
  g.add(rbox(w, 0.05, d, opts.frameMat ?? M.foamShade, { radius: 0.02, radiusSegments: 1, pos: [0, 0.02, 0], cast: true, ...EDGE_SOFT }));
  g.add(rbox(w - 0.08, 0.036, d - 0.08, opts.mat ?? M.cabin, { radius: 0.016, radiusSegments: 1, pos: [0, 0.055, 0], cast: true, ...EDGE_SOFT }));
  g.add(torus(0.05, 0.013, M.steel, { pos: [0, 0.082, 0], rot: [PI / 2, 0, 0], rs: 4, ts: 7, arc: PI }));
  if (opts.stripe) g.add(box(w - 0.12, 0.012, 0.06, opts.stripe, { pos: [0, 0.076, d * 0.2], cast: false }));
  parent.add(g);
  return g;
}

function addPlanks(parent, x, y, z, width, length, count, mat, opts = {}) {
  const pitch = width / count;
  const sw = pitch * (opts.fill ?? 0.84);
  for (let i = 0; i < count; i++) {
    const px = x - width / 2 + pitch * (i + 0.5);
    const p = box(sw, opts.h ?? 0.022, length, mat, { pos: [px, y, z], cast: false });
    p.userData.noEdge = true;
    parent.add(p);
  }
}

function addPipeFrame(parent, corners, topY, opts = {}) {
  // corners: [[x,z] x4]; posts start at baseY(x,z) (defaults to y=0.6)
  const pipeR = opts.pipeR ?? 0.03;
  const mat = opts.mat ?? M.steelSoft;
  const baseAt = opts.baseAt ?? (() => 0.62);
  const [a, b, c, d] = corners;
  for (const [cx, cz] of corners) {
    const by = baseAt(cx, cz);
    strut(parent, [cx, by, cz], [cx, topY, cz], pipeR, mat, { segments: 8 });
    parent.add(cyl(pipeR * 2.1, pipeR * 2.4, 0.035, mat, { pos: [cx, by + 0.02, cz], segments: 8 }));
    addBall(parent, cx, topY, cz, pipeR * 1.5, mat, { ws: 8, hs: 6 });
  }
  // top rectangle + mid rail
  strut(parent, [a[0], topY, a[1]], [b[0], topY, b[1]], pipeR, mat, { segments: 8 });
  strut(parent, [b[0], topY, b[1]], [c[0], topY, c[1]], pipeR, mat, { segments: 8 });
  strut(parent, [c[0], topY, c[1]], [d[0], topY, d[1]], pipeR, mat, { segments: 8 });
  strut(parent, [d[0], topY, d[1]], [a[0], topY, a[1]], pipeR, mat, { segments: 8 });
  if (opts.midCross) {
    const mz = (a[1] + d[1]) / 2;
    strut(parent, [a[0], topY, mz], [b[0], topY, mz], pipeR * 0.85, mat, { segments: 8 });
  }
  if (opts.midLong) {
    const mx = (a[0] + b[0]) / 2;
    strut(parent, [mx, topY, a[1]], [mx, topY, d[1]], pipeR * 0.85, mat, { segments: 8 });
  }
  if (opts.lowLong) {
    const yl = topY - 0.36;
    strut(parent, [a[0], yl, a[1]], [d[0], yl, d[1]], pipeR * 0.75, mat, { segments: 8 });
    strut(parent, [b[0], yl, b[1]], [c[0], yl, c[1]], pipeR * 0.75, mat, { segments: 8 });
  }
}

function addFender(boat, z, side, opts = {}) {
  const cfg = boat.hullCfg;
  const t = tAtZ(cfg, z);
  const hb = halfBeamAt(cfg, t);
  const f = makeFender({ side, ropeLen: opts.ropeLen ?? 0.12, R: opts.R ?? 0.15, r: opts.r ?? 0.07 });
  f.name = 'dyn-fender';
  f.position.set(side * (hb + 0.02), sheerAt(cfg, t) + 0.005, z);
  f.rotation.z = side * (opts.tilt ?? 0.028);
  boat.root.add(f);
  const k = boat.fenders.length;
  boat.fenders.push({
    obj: f, side, z, phase: opts.phase ?? (k * 1.63 + boat.seed * 0.7), speed: opts.speed ?? (0.85 + 0.11 * k),
    amp: opts.amp ?? 0.05, wall: opts.wall === true, tiltAbs: opts.tilt ?? 0.028,
  });
  return f;
}

function addLifebuoy(boat, x, y, z, yaw, opts = {}) {
  const R = opts.R ?? 0.17;
  const lb = makeLifebuoy({ R, r: opts.r ?? 0.056 });
  lb.position.set(x, y, z);
  lb.rotation.y = yaw;
  const hl = opts.hook ?? 0.09;
  lb.add(cyl(0.012, 0.012, hl, toon(COLORS.ropeLight), { pos: [0, R + 0.055 + hl / 2, 0], segments: 5 }));
  lb.add(sphere(0.022, M.brass, { pos: [0, R + 0.06 + hl, 0], ws: 6, hs: 4 }));
  boat.root.add(lb);
  return lb;
}

function addCleat(boat, t, side, opts = {}) {
  const p = cleatDeckPos(boat.hullCfg, t, side, opts.inset ?? 0.2);
  const scale = opts.scale ?? 1;
  const c = makeCleat(boat.root, p.x, p.y, p.z, { scale });
  return { group: c, local: V3(p.x, p.y + 0.108 * scale, p.z) };
}

function addFlag(boat, parent, x, y, z, color, opts = {}) {
  const staffLen = opts.staff ?? 0.26;
  const st = cyl(0.011, 0.014, staffLen, M.steelSoft, { pos: [x, y + staffLen / 2, z], segments: 6, cast: true });
  parent.add(st);
  const fl = makePennant(color, { w: opts.w ?? 0.34, h: opts.h ?? 0.16 });
  fl.name = 'dyn-flag';
  fl.position.set(x, y + staffLen - (opts.h ?? 0.16) * 0.52, z);
  fl.rotation.y = opts.yaw ?? -PI / 2;
  parent.add(fl);
  boat.flags.push({ obj: fl, phase: opts.phase ?? (boat.flags.length * 1.9 + 0.5), baseY: fl.rotation.y });
  return fl;
}

function addLantern(parent, x, y, z, opts = {}) {
  // hanging warm ship's lantern: brass cap, glowing globe, cage
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const s = opts.scale ?? 1;
  g.add(cyl(0.006, 0.006, opts.drop ?? 0.22, M.steelSoft, { pos: [0, (opts.drop ?? 0.22) / 2, 0], segments: 5 }));
  g.add(cyl(0.075 * s, 0.05 * s, 0.055 * s, M.brass, { pos: [0, -0.02 * s, 0], segments: 10, cast: true }));
  const globe = sphere(0.068 * s, emissive(0xffd98c, 1.12), { pos: [0, -0.095 * s, 0], ws: 12, hs: 8 });
  globe.scale.y = 1.12;
  globe.userData.noEdge = true;
  g.add(globe);
  g.add(cyl(0.05 * s, 0.06 * s, 0.03 * s, M.brass, { pos: [0, -0.18 * s, 0], segments: 10 }));
  for (let i = 0; i < 4; i++) {
    const a = i * PI / 2 + 0.3;
    g.add(cyl(0.006, 0.006, 0.15 * s, toon(0x3b4c52), { pos: [Math.cos(a) * 0.066 * s, -0.095 * s, Math.sin(a) * 0.066 * s], segments: 4 }));
  }
  parent.add(g);
  return g;
}

// ---------------------------------------------------------------------------
// SHIO — 第七 潮風丸, 5.5 m working fishing boat (teal stripe, coral accents)
// ---------------------------------------------------------------------------
function decorateShio(boat) {
  const { hullCfg: cfg, root, cabin: cb, layout: L } = boat;
  const fY = cb.floorY;
  const rt = cb.roofTop;
  // foredeck: hatch, anchor, coil
  addHatch(root, 0.02, deckTop(cfg, 0.02, 1.72), 1.72, 0.5, 0.5, { mat: M.cabin, frameMat: M.tealDeep, stripe: M.coral });
  const anc = makeAnchor({ scale: 0.85 });
  anc.position.set(0.24, deckTop(cfg, 0.24, 2.26) + 0.01, 2.24);
  anc.rotation.set(0.08, 0.5, 1.25);
  root.add(anc);
  const coilF = makeRopeCoil(0.13, toon(COLORS.ropeLight), { turns: 4, thick: 0.024 });
  coilF.position.set(-0.2, deckTop(cfg, -0.2, 2.08), 2.06);
  root.add(coilF);
  // bow rail
  const railPts = [];
  const ts = [0.7, 0.78, 0.86, 0.93, 0.975, 1.0];
  for (const t of ts) railPts.push(V3(-(halfBeamAt(cfg, t) - 0.06), sheerAt(cfg, t) + 0.30, zAtT(cfg, t) + (t === 1 ? 0.05 : 0)));
  for (let i = ts.length - 2; i >= 0; i--) { const t = ts[i]; railPts.push(V3(halfBeamAt(cfg, t) - 0.06, sheerAt(cfg, t) + 0.30, zAtT(cfg, t))); }
  root.add(makeRail(railPts, { mat: M.steel, stanchionH: 0.3, mid: true, stanchions: 6, basePlates: false }));
  // cleats: mooring on +X (quay side), decorative on -X and midship
  const bow = addCleat(boat, 0.87, 1, { scale: 1.05 });
  const stern = addCleat(boat, 0.07, 1, { scale: 1.05 });
  addCleat(boat, 0.87, -1, { scale: 1.05 });
  addCleat(boat, 0.07, -1, { scale: 1.05 });
  addCleat(boat, 0.42, -1, { scale: 0.9, inset: 0.16 });
  addCleat(boat, 0.42, 1, { scale: 0.9, inset: 0.16 });
  boat.mooring = [
    { cleat: bow.local, bollard: 0, sag: 0.17, belly: 0.08, phase: 0.3 },
    { cleat: stern.local, bollard: 1, sag: 0.14, belly: -0.05, phase: 2.1 },
  ];
  // wipers
  addWiper(cb.group, 0.24, fY + 0.73, L.cabin.zFront + 0.028, 0.3, -0.5);
  addWiper(cb.group, -0.26, fY + 0.73, L.cabin.zFront + 0.028, 0.27, -0.62);

  // roof gear: radar dome, antennas, A-frame mast + derrick boom, reflector, lantern, flag
  const dome = makeRadarDome(0.145, { trimMat: M.teal });
  dome.position.set(0.02, rt, cb.zc + 0.28);
  root.add(dome);
  const antA = makeAntenna(1.05, { tilt: 0.16 });
  antA.position.set(-cb.hw + 0.16, rt, L.cabin.zBack + 0.26);
  root.add(antA);
  const antB = makeAntenna(0.78, { tilt: 0.1 });
  antB.position.set(cb.hw - 0.14, rt, L.cabin.zBack + 0.2);
  root.add(antB);
  const zM = L.cabin.zBack + 0.16;
  for (const s of [-1, 1]) {
    strut(root, [s * 0.42, rt, zM], [s * 0.34, rt + 0.96, zM - 0.06], 0.026, M.cabin, { segments: 8 });
    addBall(root, s * 0.34, rt + 0.96, zM - 0.06, 0.036, M.cabin);
    strut(root, [s * 0.36, rt + 0.84, zM - 0.05], [s * 0.2, rt + 0.55, zM + 0.02], 0.02, M.steelSoft, { segments: 6 });
  }
  strut(root, [-0.39, rt + 0.55, zM - 0.018], [0.39, rt + 0.55, zM - 0.018], 0.028, M.cabin, { segments: 8 });
  // derrick boom angled aft over the working deck
  const boomA = V3(0, rt + 0.64, zM - 0.02);
  const boomB = V3(0, rt + 1.16, zM - 1.42);
  strut(root, boomA, boomB, 0.034, M.cabin, { segments: 10 });
  const tipBand = strut(root, [0, rt + 1.08, zM - 1.2], [0, rt + 1.12, zM - 1.31], 0.039, M.teal, { segments: 8 });
  // pulley block at the tip + halyard + hanging hook line
  root.add(cyl(0.056, 0.056, 0.044, M.brass, { pos: [0, rt + 1.15, zM - 1.4], rot: [0, 0, PI / 2], segments: 12 }));
  root.add(cyl(0.008, 0.008, 0.42, toon(COLORS.ropeLight), { pos: [0, rt + 0.94, zM - 1.42], segments: 5 }));
  root.add(torus(0.042, 0.014, M.steel, { pos: [0, rt + 0.71, zM - 1.42], rot: [0, PI / 2, 0], rs: 6, ts: 10 }));
  strut(root, [0, rt + 1.2, zM - 1.4], [0, rt + 0.86, zM - 0.06], 0.007, toon(0x6a5a4a), { segments: 5, cast: false });
  addLantern(root, 0.36, rt + 0.96 - 0.03, zM - 0.06, { drop: 0.2, scale: 0.95 });
  const refl = makeRadarReflector(1.0);
  refl.position.set(0, rt + 0.96, zM - 0.06);
  refl.scale.setScalar(0.85);
  root.add(refl);
  addBall(root, 0, rt + 1.32, zM - 0.06, 0.042, emissive(0xfff2cf, 1.1), { ws: 9, hs: 6 });
  addFlag(boat, root, 0.02, rt + 1.34, zM - 0.06, COLORS.orange, { staff: 0.3, w: 0.36, h: 0.17, yaw: -PI / 2 });

  // striped sunshade over the working deck
  const frame = { x0: -0.64, x1: 0.64, z0: -2.24, z1: -0.36, topY: 1.75 };
  addPipeFrame(root, [[frame.x0, frame.z0], [frame.x1, frame.z0], [frame.x1, frame.z1], [frame.x0, frame.z1]], frame.topY, {
    mat: M.steelSoft, pipeR: 0.032, baseAt: (x, z) => deckTop(cfg, x, z) - 0.015, midCross: true, lowLong: false,
  });
  const strips = makeCanvasStrips({
    x0: frame.x0 + 0.03, x1: frame.x1 - 0.03, z0: frame.z0 + 0.02, z1: frame.z1 - 0.02, y: frame.topY + 0.035, strips: 5, sag: 0.075, widthRatio: 0.8,
    mat: toon(0xfff2dc, { side: THREE.DoubleSide }), matAlt: toon(0xffb790, { side: THREE.DoubleSide }),
  });
  root.add(strips);
  // rolled-up side curtain tied to the port tube
  const roll = cyl(0.05, 0.05, 1.7, toon(0xfff2dc), { pos: [frame.x1 + 0.025, frame.topY - 0.02, (frame.z0 + frame.z1) / 2], rot: [PI / 2, 0, 0], segments: 10, cast: true });
  root.add(roll);
  for (const zz of [-1.9, -1.3, -0.7]) root.add(torus(0.055, 0.013, M.coral, { pos: [frame.x1 + 0.025, frame.topY - 0.03, zz], rot: [PI / 2, 0, 0], rs: 4, ts: 8 }));

  // aft working deck cargo
  const addOnDeck = (obj, x, z, yaw = 0, dy = 0) => { obj.position.set(x, deckTop(cfg, x, z) + dy, z); obj.rotation.y = yaw; root.add(obj); return obj; };
  addOnDeck(makeFishCrateStack('blue', { count: 2, fish: true }), -0.36, -0.6, 0.08);
  addOnDeck(makeFishCrateStack('blue', { count: 2, fish: false }), 0.36, -0.66, -0.06);
  addOnDeck(makeFishCrateStack('yellow', { count: 1, w: 0.4, h: 0.22, d: 0.3 }), 0.38, -0.66, 0.05, 0.49);
  const net = makeNetHeap(0.32, { floats: 6, seed: 12 });
  addOnDeck(net, 0.2, -1.62, 0.4);
  const coil = makeRopeCoil(0.15, toon(COLORS.ropeLight), { turns: 4, thick: 0.026 });
  addOnDeck(coil, -0.12, -1.12, 0.3);
  const bk = makeBucket(M.coral);
  addOnDeck(bk, -0.56, -2.2, 0.4);
  const buoys = [[-0.46, -1.85, M.orange], [-0.56, -1.68, M.cream], [0.56, -1.98, M.orange]];
  buoys.forEach(([bx, bz, bm], i) => { const fb = makeFloatBuoy(bm, { r: 0.08 + i * 0.006 }); fb.rotation.z = i === 1 ? 1.35 : 0; addOnDeck(fb, bx, bz, i * 0.8); });
  // inboard engine hatch + gaff pole
  const eh = new THREE.Group();
  eh.add(rbox(0.66, 0.15, 0.44, M.cabin, { radius: 0.05, radiusSegments: 1, pos: [0, 0.075, 0], cast: true, ...EDGE }));
  eh.add(box(0.4, 0.02, 0.03, M.tealDeep, { pos: [0, 0.155, -0.08], cast: false }));
  eh.add(box(0.4, 0.02, 0.03, M.tealDeep, { pos: [0, 0.155, 0.02], cast: false }));
  eh.add(sphere(0.03, M.brass, { pos: [0.24, 0.155, 0.12], ws: 6, hs: 5 }));
  addOnDeck(eh, 0, -2.22, 0);
  const gaff = cyl(0.018, 0.015, 1.55, M.woodLight, { pos: [-0.58, deckTop(cfg, -0.58, -0.42) + 0.74, -0.44], rot: [0.1, 0, -0.07], segments: 6, cast: true });
  root.add(gaff);
  root.add(sphere(0.03, M.brass, { pos: [-0.635, deckTop(cfg, -0.58, -0.42) + 1.5, -0.52], ws: 6, hs: 4 }));

  // deck planks: short boarding strips either side of the engine hatch
  addPlanks(root, -0.38, deckTop(cfg, -0.38, -1.1) + 0.012, -1.15, 0.36, 1.7, 4, M.wood, { fill: 0.82 });
  addPlanks(root, 0.38, deckTop(cfg, 0.38, -1.45) + 0.012, -1.5, 0.36, 0.95, 4, M.wood, { fill: 0.82 });

  // lifebuoys on the sunshade frame
  addLifebuoy(boat, frame.x0 - 0.075, 1.16, -1.36, -PI / 2, { R: 0.16, hook: 0.06 });
  addLifebuoy(boat, frame.x1 + 0.075, 1.18, -1.62, PI / 2, { R: 0.155, hook: 0.07 });

  // old tire fenders on the camera-facing (-X) side
  addFender(boat, 1.52, -1, { ropeLen: 0.12 });
  addFender(boat, 0.18, -1, { ropeLen: 0.14 });
  addFender(boat, -1.22, -1, { ropeLen: 0.13 });
  addFender(boat, -2.1, 1, { ropeLen: 0.14, amp: 0.04 });

  // names: bow sides + stern
  for (const side of [-1, 1]) {
    const np = makeNamePlate('第七 潮風丸', { w: 0.7, texW: 720, texH: 150, fontSize: 92, color: '#21495a', font: FONT_JP, weight: 800 });
    const t = 0.655;
    placeOnHull(np, cfg, t, sheerAt(cfg, t) - 0.105, side, 0.022);
    root.add(np);
  }
  const sternName = makeNamePlate('第七 潮風丸', { w: 0.66, texW: 720, texH: 150, fontSize: 92, color: '#21495a', weight: 800, doubleSide: false });
  sternName.position.set(0, sheerAt(cfg, 0) - 0.108, cfg.zStern - 0.022);
  sternName.rotation.y = PI;
  root.add(sternName);
  const portName = makeNamePlate('潮見港', { w: 0.3, texW: 360, texH: 120, fontSize: 74, color: '#21495a', weight: 800 });
  portName.position.set(0, sheerAt(cfg, 0) - 0.34, cfg.zStern - 0.024);
  portName.rotation.y = PI;
  root.add(portName);
}

// ---------------------------------------------------------------------------
// SAKAE — 栄丸, 4.65 m white fishing boat (soft orange stripe, blue accents)
// ---------------------------------------------------------------------------
function decorateSakae(boat) {
  const { hullCfg: cfg, root, cabin: cb, layout: L } = boat;
  const fY = cb.floorY;
  const rt = cb.roofTop;
  addHatch(root, 0, deckTop(cfg, 0, 1.6), 1.6, 0.44, 0.44, { mat: M.cabin, frameMat: M.blueDeep, stripe: M.blue });
  const anc = makeAnchor({ scale: 0.78 });
  anc.position.set(-0.24, deckTop(cfg, -0.24, 1.98) + 0.01, 1.96);
  anc.rotation.set(0.06, -0.4, -1.2);
  root.add(anc);
  const coilF = makeRopeCoil(0.12, toon(COLORS.ropeLight), { turns: 4, thick: 0.022 });
  coilF.position.set(0.19, deckTop(cfg, 0.19, 1.88), 1.86);
  root.add(coilF);
  // bow rail
  const railPts = [];
  const ts = [0.72, 0.8, 0.88, 0.94, 0.98, 1.0];
  for (const t of ts) railPts.push(V3(-(halfBeamAt(cfg, t) - 0.055), sheerAt(cfg, t) + 0.28, zAtT(cfg, t) + (t === 1 ? 0.05 : 0)));
  for (let i = ts.length - 2; i >= 0; i--) { const t = ts[i]; railPts.push(V3(halfBeamAt(cfg, t) - 0.055, sheerAt(cfg, t) + 0.28, zAtT(cfg, t))); }
  root.add(makeRail(railPts, { mat: M.steel, stanchionH: 0.28, mid: false, stanchions: 5, basePlates: false }));
  // cleats (mooring on -X, quay side)
  const bow = addCleat(boat, 0.88, -1, { scale: 0.98 });
  const stern = addCleat(boat, 0.06, -1, { scale: 0.98 });
  addCleat(boat, 0.88, 1, { scale: 0.98 });
  addCleat(boat, 0.06, 1, { scale: 0.98 });
  addCleat(boat, 0.42, 1, { scale: 0.85, inset: 0.17 });
  addCleat(boat, 0.42, -1, { scale: 0.85, inset: 0.17 });
  boat.mooring = [
    { cleat: bow.local, bollard: 1, sag: 0.16, belly: -0.06, phase: 1.2 },
    { cleat: stern.local, bollard: 0, sag: 0.13, belly: 0.05, phase: 3.0 },
  ];

  // roof: compact radar dome, short mast with lantern arm, reflector, antenna, blue pennant
  const dome = makeRadarDome(0.115, { trimMat: M.blue });
  dome.position.set(0.16, rt, cb.zc + 0.3);
  root.add(dome);
  const ant = makeAntenna(0.86, { tilt: 0.14 });
  ant.position.set(cb.hw - 0.14, rt, L.cabin.zBack + 0.2);
  root.add(ant);
  const zM = L.cabin.zBack + 0.3;
  strut(root, [0, rt, zM], [0, rt + 0.86, zM - 0.08], 0.03, M.cabin, { segments: 8 });
  strut(root, [-0.22, rt + 0.66, zM - 0.06], [0.2, rt + 0.66, zM - 0.06], 0.022, M.cabin, { segments: 8 });
  addBall(root, 0, rt + 0.87, zM - 0.08, 0.036, M.cabin);
  const refl = makeRadarReflector(0.95);
  refl.position.set(0, rt + 0.84, zM - 0.08);
  root.add(refl);
  addBall(root, 0, rt + 1.16, zM - 0.08, 0.038, emissive(0xfff2cf, 1.08), { ws: 8, hs: 6 });
  addLantern(root, 0.22, rt + 0.66 - 0.02, zM - 0.06, { drop: 0.16, scale: 0.85 });
  addFlag(boat, root, 0.0, rt + 0.88, zM - 0.08, COLORS.blueCrate, { staff: 0.24, w: 0.32, h: 0.15, yaw: -PI / 2, phase: 1.4 });

  // bare pipe sunshade frame (with rolled canvas lashed to the aft bar)
  const frame = { x0: -0.58, x1: 0.58, z0: -1.92, z1: -0.22, topY: 1.9 };
  addPipeFrame(root, [[frame.x0, frame.z0], [frame.x1, frame.z0], [frame.x1, frame.z1], [frame.x0, frame.z1]], frame.topY, {
    mat: M.steelSoft, pipeR: 0.028, baseAt: (x, z) => deckTop(cfg, x, z) - 0.015, midCross: true, midLong: true,
  });
  const roll = cyl(0.055, 0.055, 1.12, toon(0xfff1dc), { pos: [0, frame.topY + 0.085, frame.z0 + 0.02], rot: [0, 0, PI / 2], segments: 10, cast: true });
  root.add(roll);
  for (const xx of [-0.34, 0.34]) root.add(torus(0.06, 0.013, M.orange, { pos: [xx, frame.topY + 0.085, frame.z0 + 0.02], rot: [0, PI / 2, 0], rs: 4, ts: 8 }));

  // aft deck: net winch, crates, net heap, cooler, bucket, foam boxes
  const addOnDeck = (obj, x, z, yaw = 0, dy = 0) => { obj.position.set(x, deckTop(cfg, x, z) + dy, z); obj.rotation.y = yaw; root.add(obj); return obj; };
  // winch
  const winch = new THREE.Group();
  winch.add(rbox(0.34, 0.08, 0.26, M.steelSoft, { radius: 0.02, radiusSegments: 1, pos: [0, 0.04, 0], cast: true, ...EDGE_SOFT }));
  for (const s of [-1, 1]) winch.add(rbox(0.045, 0.26, 0.22, M.blueDeep, { radius: 0.02, radiusSegments: 1, pos: [s * 0.14, 0.19, 0], cast: true, ...EDGE }));
  winch.add(cyl(0.085, 0.085, 0.22, M.wood, { pos: [0, 0.2, 0], rot: [0, 0, PI / 2], segments: 12, cast: true }));
  for (const zz of [-0.05, 0.03]) winch.add(torus(0.092, 0.02, toon(COLORS.ropeWet), { pos: [0, 0.2, zz], rot: [0, PI / 2, 0], rs: 4, ts: 10 }));
  winch.add(cyl(0.016, 0.016, 0.2, M.steel, { pos: [0.24, 0.27, 0.08], rot: [0, 0, -0.5], segments: 6 }));
  winch.add(sphere(0.036, M.blue, { pos: [0.29, 0.37, 0.08], ws: 7, hs: 5 }));
  addOnDeck(winch, 0.34, -1.26, -0.15);
  addOnDeck(makeFishCrateStack('blue', { count: 2, fish: true, w: 0.42, h: 0.23, d: 0.31 }), -0.34, -0.52, 0.1);
  addOnDeck(makeFishCrateStack('orange', { count: 1, w: 0.4, h: 0.22, d: 0.3 }), -0.32, -1.12, -0.12);
  addOnDeck(makeFishCrateStack('white', { count: 2, w: 0.44, h: 0.2, d: 0.32 }), 0.3, -1.74, 0.08);
  addOnDeck(makeNetHeap(0.28, { floats: 5, seed: 22 }), -0.04, -1.62, 0.2);
  addOnDeck(makeRopeCoil(0.14, toon(COLORS.ropeLight), { turns: 4, thick: 0.024 }), 0.08, -0.82, 0.5);
  const bk = makeBucket(M.blue);
  addOnDeck(bk, 0.44, -0.42, 0.2);
  const cool = makeCooler(0.44, 0.28, 0.3, M.orange, M.white, { latchMat: M.blue });
  addOnDeck(cool, -0.46, -1.86, 0.5);
  [[-0.42, -1.42, M.cream], [0.0, -2.06, M.coral]].forEach(([bx, bz, bm], i) => {
    const fb = makeFloatBuoy(bm, { r: 0.085 }); fb.rotation.z = i ? 1.3 : 0; addOnDeck(fb, bx, bz, i * 1.2);
  });
  // outboard motor on the transom
  const ob = makeOutboard(M.cabin, M.blue);
  ob.position.set(0, sheerAt(cfg, 0) - 0.3, cfg.zStern - 0.14);
  root.add(ob);
  // lifebuoys on the frame sides
  addLifebuoy(boat, frame.x1 + 0.07, 1.52, -0.95, PI / 2, { R: 0.17, hook: 0.06 });
  addLifebuoy(boat, frame.x0 - 0.07, 1.5, -1.48, -PI / 2, { R: 0.155, hook: 0.06 });
  // fenders: 3 on the quay (-X) side, 2 extra on the camera (+X) side
  addFender(boat, 1.36, -1, { ropeLen: 0.12 });
  addFender(boat, 0.06, -1, { ropeLen: 0.13 });
  addFender(boat, -1.36, -1, { ropeLen: 0.12 });
  addFender(boat, 0.98, 1, { ropeLen: 0.13 });
  addFender(boat, -0.92, 1, { ropeLen: 0.12 });

  // names
  for (const side of [-1, 1]) {
    const np = makeNamePlate('栄丸', { w: 0.44, texW: 420, texH: 170, fontSize: 116, color: '#21495a', weight: 800 });
    const t = 0.64;
    placeOnHull(np, cfg, t, sheerAt(cfg, t) - 0.1, side, 0.022);
    root.add(np);
  }
  const sternName = makeNamePlate('栄丸', { w: 0.4, texW: 420, texH: 170, fontSize: 116, color: '#21495a', weight: 800 });
  sternName.position.set(0, sheerAt(cfg, 0) - 0.105, cfg.zStern - 0.022);
  sternName.rotation.y = PI;
  root.add(sternName);
  const portName = makeNamePlate('潮見港', { w: 0.28, texW: 360, texH: 120, fontSize: 74, color: '#21495a', weight: 800 });
  portName.position.set(0, sheerAt(cfg, 0) - 0.33, cfg.zStern - 0.024);
  portName.rotation.y = PI;
  root.add(portName);
}

// ---------------------------------------------------------------------------
// MINATO — 港丸, 4.15 m compact fishing boat (red stripe, yellow accents)
// ---------------------------------------------------------------------------
function decorateMinato(boat) {
  const { hullCfg: cfg, root, cabin: cb, layout: L } = boat;
  const fY = cb.floorY;
  const rt = cb.roofTop;
  // canvas-covered hatch + bow bits
  addHatch(root, 0, deckTop(cfg, 0, 1.46), 1.46, 0.42, 0.46, { mat: M.coral, frameMat: M.foamShade, stripe: M.yellow });
  const coilF = makeRopeCoil(0.115, toon(COLORS.ropeLight), { turns: 3, thick: 0.022 });
  coilF.position.set(0.23, deckTop(cfg, 0.23, 1.72), 1.7);
  root.add(coilF);
  const railPts = [];
  const ts = [0.74, 0.82, 0.89, 0.94, 0.98, 1.0];
  for (const t of ts) railPts.push(V3(-(halfBeamAt(cfg, t) - 0.055), sheerAt(cfg, t) + 0.26, zAtT(cfg, t) + (t === 1 ? 0.05 : 0)));
  for (let i = ts.length - 2; i >= 0; i--) { const t = ts[i]; railPts.push(V3(halfBeamAt(cfg, t) - 0.055, sheerAt(cfg, t) + 0.26, zAtT(cfg, t))); }
  root.add(makeRail(railPts, { mat: M.steel, stanchionH: 0.26, mid: false, stanchions: 5, basePlates: false }));
  // anchor peeking over the bow
  const anc = makeAnchor({ scale: 0.72 });
  anc.position.set(0, deckTop(cfg, 0, 1.9) + 0.0, 1.9);
  anc.rotation.set(0.2, 0.3, 0.1);
  root.add(anc);
  // cleats (mooring on +X, wall side; camera side is -X)
  const bow = addCleat(boat, 0.89, 1, { scale: 0.9 });
  const stern = addCleat(boat, 0.07, 1, { scale: 0.9 });
  addCleat(boat, 0.89, -1, { scale: 0.9 });
  addCleat(boat, 0.07, -1, { scale: 0.9 });
  addCleat(boat, 0.45, -1, { scale: 0.8, inset: 0.17 });
  addCleat(boat, 0.45, 1, { scale: 0.8, inset: 0.17 });
  boat.mooring = [
    { cleat: bow.local, bollard: 1, sag: 0.42, belly: 0.16, phase: 0.6 }, // long bow line to the breakwater bollard
    { cleat: stern.local, bollard: 0, sag: 0.13, belly: -0.05, phase: 2.4 },
  ];
  addWiper(cb.group, 0.2, fY + 0.66, L.cabin.zFront + 0.026, 0.24, -0.5);

  // roof: small searchlight, short mast with yellow pennant, reflector, antenna, lantern
  const zM = L.cabin.zBack + 0.26;
  strut(root, [-0.1, rt, zM], [-0.1, rt + 0.62, zM - 0.06], 0.024, M.cabin, { segments: 8 });
  addBall(root, -0.1, rt + 0.62, zM - 0.06, 0.03, M.cabin);
  const refl = makeRadarReflector(0.82);
  refl.position.set(-0.1, rt + 0.6, zM - 0.06);
  root.add(refl);
  addLantern(root, 0.24, rt + 0.5, zM - 0.04, { drop: 0.12, scale: 0.78 });
  strut(root, [-0.1, rt + 0.42, zM - 0.04], [0.22, rt + 0.42, zM - 0.04], 0.018, M.cabin, { segments: 6 });
  addBall(root, -0.1, rt + 0.9, zM - 0.06, 0.03, emissive(0xfff2cf, 1.08), { ws: 8, hs: 6 });
  addFlag(boat, root, -0.1, rt + 0.64, zM - 0.06, COLORS.yellow, { staff: 0.22, w: 0.3, h: 0.15, yaw: -PI / 2, phase: 2.6 });
  const ant = makeAntenna(0.7, { tilt: 0.14 });
  ant.position.set(cb.hw - 0.13, rt, L.cabin.zBack + 0.2);
  root.add(ant);
  // searchlight on the roof front
  const sl = new THREE.Group();
  sl.position.set(0.1, rt + 0.09, cb.zc + 0.34);
  sl.add(cyl(0.03, 0.04, 0.09, M.steelSoft, { pos: [0, -0.045, 0], segments: 8 }));
  sl.add(cyl(0.07, 0.055, 0.09, M.coral, { pos: [0, 0.03, 0.01], rot: [PI / 2 - 0.2, 0, 0], segments: 12 }));
  sl.add(cyl(0.06, 0.06, 0.012, emissive(0xfff0c4, 1.0), { pos: [0, 0.045, 0.062], rot: [PI / 2 - 0.2, 0, 0], segments: 12 }));
  root.add(sl);

  // compact striped awning over the aft deck
  const frame = { x0: -0.55, x1: 0.55, z0: -1.66, z1: -0.14, topY: 1.8 };
  addPipeFrame(root, [[frame.x0, frame.z0], [frame.x1, frame.z0], [frame.x1, frame.z1], [frame.x0, frame.z1]], frame.topY, {
    mat: M.steelSoft, pipeR: 0.026, baseAt: (x, z) => deckTop(cfg, x, z) - 0.015, midCross: true,
  });
  const strips = makeCanvasStrips({
    x0: frame.x0 + 0.02, x1: frame.x1 - 0.02, z0: frame.z0 + 0.02, z1: frame.z1 - 0.02, y: frame.topY + 0.032, strips: 4, sag: 0.06, widthRatio: 0.82,
    mat: toon(0xfff6dc, { side: THREE.DoubleSide }), matAlt: toon(0xffdd7a, { side: THREE.DoubleSide }),
  });
  root.add(strips);

  // aft deck cargo
  const addOnDeck = (obj, x, z, yaw = 0, dy = 0) => { obj.position.set(x, deckTop(cfg, x, z) + dy, z); obj.rotation.y = yaw; root.add(obj); return obj; };
  addOnDeck(makeFishCrateStack('yellow', { count: 2, fish: true, w: 0.38, h: 0.21, d: 0.28 }), 0.28, -0.42, -0.08);
  addOnDeck(makeFishCrateStack('coral', { count: 1, w: 0.36, h: 0.2, d: 0.27 }), -0.3, -0.5, 0.12);
  addOnDeck(makeFishCrateStack('white', { count: 1, w: 0.38, h: 0.19, d: 0.28 }), -0.32, -1.34, 0.05);
  addOnDeck(makeNetHeap(0.25, { floats: 4, seed: 42 }), 0.22, -1.22, 0.35);
  addOnDeck(makeRopeCoil(0.13, toon(COLORS.ropeLight), { turns: 4, thick: 0.022 }), -0.08, -0.96, 0.4);
  const bk = makeBucket(M.yellow, { rTop: 0.105, rBot: 0.08, h: 0.19 });
  addOnDeck(bk, 0.42, -1.6, 0.5);
  [[-0.42, -1.02, M.orange], [0.44, -0.86, M.cream]].forEach(([bx, bz, bm], i) => {
    const fb = makeFloatBuoy(bm, { r: 0.075 }); fb.rotation.z = i ? 1.3 : 0; addOnDeck(fb, bx, bz, i * 1.1);
  });
  // outboard
  const ob = makeOutboard(M.cabin, M.red);
  ob.position.set(0, sheerAt(cfg, 0) - 0.29, cfg.zStern - 0.13);
  root.add(ob);
  // lifebuoys on the frame sides
  addLifebuoy(boat, frame.x0 - 0.065, 1.43, -0.86, -PI / 2, { R: 0.155, hook: 0.06 });
  addLifebuoy(boat, frame.x1 + 0.065, 1.43, -1.22, PI / 2, { R: 0.14, hook: 0.06 });
  // fenders: 3 on the camera (-X) side, 2 on the wall (+X) side
  addFender(boat, 1.04, -1, { ropeLen: 0.11, R: 0.14, r: 0.066 });
  addFender(boat, 0.08, -1, { ropeLen: 0.12, R: 0.14, r: 0.066 });
  addFender(boat, -0.98, -1, { ropeLen: 0.11, R: 0.14, r: 0.066 });
  addFender(boat, 0.62, 1, { ropeLen: 0.12, R: 0.14, r: 0.066 });
  addFender(boat, -0.58, 1, { ropeLen: 0.11, R: 0.14, r: 0.066 });

  // names
  for (const side of [-1, 1]) {
    const np = makeNamePlate('港丸', { w: 0.4, texW: 420, texH: 170, fontSize: 116, color: '#21495a', weight: 800 });
    const t = 0.64;
    placeOnHull(np, cfg, t, sheerAt(cfg, t) - 0.096, side, 0.022);
    root.add(np);
  }
  const sternName = makeNamePlate('港丸', { w: 0.36, texW: 420, texH: 170, fontSize: 116, color: '#21495a', weight: 800 });
  sternName.position.set(0, sheerAt(cfg, 0) - 0.1, cfg.zStern - 0.022);
  sternName.rotation.y = PI;
  root.add(sternName);
}

// ---------------------------------------------------------------------------
// UMIKAZE — 5.35 m deep-V cabin sportfisher (deep teal stripe, yellow accents)
// ---------------------------------------------------------------------------
function decorateUmikaze(boat) {
  const { hullCfg: cfg, root, cabin: cb, layout: L } = boat;
  const fY = cb.floorY;
  const rt = cb.roofTop;

  // ---------------- foredeck: sunpad, windlass, anchor, bow rail ----------------
  const padY = deckTop(cfg, 0, 2.04);
  const pad = new THREE.Group();
  pad.add(rbox(0.9, 0.1, 0.6, M.cream, { radius: 0.045, radiusSegments: 1, pos: [0, 0.05, 0], cast: true, ...EDGE }));
  pad.add(rbox(0.11, 0.108, 0.61, M.teal, { radius: 0.045, radiusSegments: 1, pos: [-0.18, 0.05, 0] }));
  pad.add(rbox(0.11, 0.108, 0.61, M.teal, { radius: 0.045, radiusSegments: 1, pos: [0.18, 0.05, 0] }));
  pad.add(rbox(0.3, 0.07, 0.14, M.coral, { radius: 0.035, radiusSegments: 1, pos: [0, 0.13, 0.2], rot: [0.2, 0.1, 0], cast: true }));
  pad.position.set(0, padY, 2.06);
  root.add(pad);
  // windlass
  const wlY = deckTop(cfg, 0, 2.52);
  const wl = new THREE.Group();
  wl.position.set(0, wlY, 2.54);
  wl.add(rbox(0.24, 0.07, 0.22, M.steelSoft, { radius: 0.025, radiusSegments: 1, pos: [0, 0.035, 0], cast: true, ...EDGE_SOFT }));
  wl.add(cyl(0.062, 0.072, 0.12, M.steel, { pos: [0.03, 0.12, 0], segments: 12, cast: true }));
  wl.add(torus(0.066, 0.02, M.brass, { pos: [0.03, 0.12, 0], rot: [PI / 2, 0, 0], rs: 5, ts: 14 }));
  wl.add(cyl(0.02, 0.02, 0.16, M.steel, { pos: [-0.1, 0.1, 0], rot: [0, 0, PI / 2], segments: 6 }));
  wl.add(sphere(0.03, M.yellow, { pos: [-0.19, 0.1, 0], ws: 7, hs: 5 }));
  root.add(wl);
  const anc = makeAnchor({ scale: 0.95 });
  anc.position.set(0, deckTop(cfg, 0, 2.78) + 0.0, 2.82);
  anc.rotation.set(0.16, 0, 0);
  root.add(anc);
  root.add(tube([V3(0.03, wlY + 0.12, 2.68), V3(0.02, (wlY + deckTop(cfg, 0, 2.78)) / 2 + 0.04, 2.72), V3(0, deckTop(cfg, 0, 2.78) + 0.38, 2.8)], 0.018, M.steelSoft, { segments: 8, radialSegments: 5, cast: false }));
  const railPts = [];
  const ts = [0.68, 0.75, 0.82, 0.88, 0.93, 0.97, 1.0];
  for (const t of ts) railPts.push(V3(-(halfBeamAt(cfg, t) - 0.075), sheerAt(cfg, t) + 0.34, zAtT(cfg, t) + (t === 1 ? 0.06 : 0)));
  for (let i = ts.length - 2; i >= 0; i--) { const t = ts[i]; railPts.push(V3(halfBeamAt(cfg, t) - 0.075, sheerAt(cfg, t) + 0.34, zAtT(cfg, t))); }
  root.add(makeRail(railPts, { mat: M.steel, stanchionH: 0.34, mid: true, stanchions: 7, basePlates: false }));

  // cleats (mooring on -X, back-wall side; camera-facing side is +X)
  const bow = addCleat(boat, 0.85, -1, { scale: 1.05, inset: 0.23 });
  const stern = addCleat(boat, 0.08, -1, { scale: 1.05, inset: 0.23 });
  addCleat(boat, 0.85, 1, { scale: 1.05, inset: 0.23 });
  addCleat(boat, 0.08, 1, { scale: 1.05, inset: 0.23 });
  addCleat(boat, 0.45, 1, { scale: 0.92, inset: 0.18 });
  addCleat(boat, 0.45, -1, { scale: 0.92, inset: 0.18 });
  boat.mooring = [
    { cleat: bow.local, bollard: 0, sag: 0.14, belly: -0.07, phase: 0.9 },
    { cleat: stern.local, bollard: 1, sag: 0.12, belly: 0.05, phase: 2.7 },
  ];
  // wipers
  addWiper(cb.group, 0.3, fY + 0.73, L.cabin.zFront + 0.03, 0.3, -0.5);
  addWiper(cb.group, -0.3, fY + 0.73, L.cabin.zFront + 0.03, 0.3, -0.6);

  // ---------------- cockpit sole, swim platform, ladder ----------------
  const soleZ = -0.9;
  const planks = 7;
  for (let i = 0; i < planks; i++) {
    const px = -0.75 + (i + 0.5) * (1.5 / planks);
    const pl = box((1.5 / planks) * 0.84, 0.024, 1.92, M.teak, { pos: [px, deckTop(cfg, px, soleZ) + 0.016, soleZ], cast: false });
    pl.userData.noEdge = true;
    root.add(pl);
  }
  root.add(box(1.56, 0.03, 0.06, M.teakDark, { pos: [0, deckTop(cfg, 0, soleZ) + 0.02, 0.06], cast: false }));
  root.add(box(1.56, 0.03, 0.06, M.teakDark, { pos: [0, deckTop(cfg, 0, soleZ) + 0.02, -1.86], cast: false }));
  const swZ = cfg.zStern;
  for (let i = 0; i < 4; i++) {
    const z = swZ - 0.055 - i * 0.088;
    root.add(rbox(1.44, 0.045, 0.072, i % 2 ? M.teakDark : M.teak, { radius: 0.014, radiusSegments: 1, pos: [0, 0.155, z], cast: true, ...EDGE_SOFT }));
  }
  for (const s of [-1, 1]) {
    strut(root, [s * 0.5, 0.36, swZ - 0.02], [s * 0.5, 0.125, swZ - 0.31], 0.028, M.steel, { segments: 8 });
    strut(root, [s * 0.18, 0.34, swZ - 0.02], [s * 0.18, 0.125, swZ - 0.22], 0.022, M.steel, { segments: 8 });
  }
  // boarding ladder on the camera-facing (+X) quarter
  for (const xx of [0.52, 0.68]) strut(root, [xx, 0.62, swZ - 0.36], [xx, -0.32, swZ - 0.38], 0.018, M.steel, { segments: 7 });
  for (let i = 0; i < 4; i++) {
    const yy = 0.5 - i * 0.22;
    strut(root, [0.52, yy, swZ - 0.36 - i * 0.006], [0.68, yy, swZ - 0.36 - i * 0.006], 0.016, M.steel, { segments: 6 });
  }

  // ---------------- cockpit furniture ----------------
  const soleY = (x, z) => deckTop(cfg, x, z) + 0.03;
  // fighting chair
  const ch = new THREE.Group();
  ch.position.set(0, soleY(0, -1.02), -1.02);
  ch.add(cyl(0.19, 0.21, 0.035, M.steelSoft, { pos: [0, 0.018, 0], segments: 14, cast: true }));
  ch.add(cyl(0.075, 0.09, 0.28, M.steel, { pos: [0, 0.16, 0], segments: 12, cast: true }));
  ch.add(torus(0.15, 0.02, M.steel, { pos: [0, 0.055, 0], rot: [PI / 2, 0, 0], rs: 5, ts: 14 }));
  ch.add(rbox(0.5, 0.12, 0.48, M.cream, { radius: 0.05, radiusSegments: 1, pos: [0, 0.33, 0.02], cast: true, ...EDGE }));
  ch.add(rbox(0.3, 0.03, 0.3, M.teal, { radius: 0.02, radiusSegments: 1, pos: [0, 0.39, 0.02] }));
  const back = rbox(0.48, 0.46, 0.1, M.cream, { radius: 0.05, radiusSegments: 1, pos: [0, 0.6, -0.21], rot: [-0.14, 0, 0], cast: true, ...EDGE });
  ch.add(back);
  ch.add(rbox(0.4, 0.035, 0.11, M.teal, { radius: 0.02, radiusSegments: 1, pos: [0, 0.81, -0.245], rot: [-0.14, 0, 0] }));
  for (const s of [-1, 1]) {
    ch.add(rbox(0.075, 0.05, 0.4, M.teak, { radius: 0.02, radiusSegments: 1, pos: [s * 0.3, 0.48, -0.02], cast: true, ...EDGE_SOFT }));
    ch.add(cyl(0.022, 0.026, 0.14, M.steel, { pos: [s * 0.3, 0.42, 0.1], segments: 6 }));
  }
  // rocket launcher rod holders behind the backrest
  for (let i = 0; i < 4; i++) {
    const rx = -0.15 + i * 0.1;
    ch.add(cyl(0.03, 0.034, 0.3, M.cabin, { pos: [rx, 0.62, -0.31], rot: [-0.16, 0, 0], segments: 7, cast: true }));
    ch.add(torus(0.034, 0.01, M.brass, { pos: [rx, 0.765, -0.335], rot: [PI / 2 - 0.16, 0, 0], rs: 4, ts: 10 }));
  }
  root.add(ch);
  // cooler on the +X side by the cabin
  const cool = makeCooler(0.64, 0.36, 0.38, M.teal, M.white, { latchMat: M.yellow });
  cool.position.set(0.52, soleY(0.52, -0.24), -0.24);
  cool.rotation.y = 0.05;
  root.add(cool);
  const addOnDeck = (obj, x, z, yaw = 0, dy = 0) => { obj.position.set(x, soleY(x, z) + dy, z); obj.rotation.y = yaw; root.add(obj); return obj; };
  addOnDeck(makeFishCrateStack('yellow', { count: 2, fish: true, w: 0.44, h: 0.23, d: 0.32 }), -0.58, -1.48, 0.14);
  addOnDeck(makeFishCrateStack('blue', { count: 1, w: 0.42, h: 0.22, d: 0.3 }), -0.56, -1.86, -0.05);
  addOnDeck(makeRopeCoil(0.15, toon(COLORS.ropeLight), { turns: 4, thick: 0.026 }), 0.62, -1.62, 0.2);
  addOnDeck(makeBucket(M.teal, { rTop: 0.11, rBot: 0.085, h: 0.2 }), 0.68, -0.82, 0.3);
  // gaff resting along the gunwale
  strut(root, [0.9, soleY(0.5, -1.2) + 1.05, -1.3], [0.76, soleY(0.5, -1.2) + 0.17, -0.55], 0.016, M.teak, { segments: 6 });

  // rod holders on the gunwales
  for (const s of [-1, 1]) {
    for (const z of [-0.55, -1.02, -1.5]) {
      const t = tAtZ(cfg, z);
      const rh = makeRodHolder({ angle: -s * 0.78, len: 0.27, mat: M.steel });
      rh.position.set(s * (halfBeamAt(cfg, t) - 0.035), sheerAt(cfg, t) + 0.03, z);
      root.add(rh);
    }
  }
  // transom livewell / hatch box between swim platform and cockpit
  addHatch(root, 0, deckTop(cfg, 0, -1.79) + 0.0, -1.8, 0.52, 0.16, { mat: M.cabin, frameMat: M.teal, stripe: M.yellow });

  // ---------------- cockpit sunshade (pale canvas strips) ----------------
  const frame = { x0: -0.86, x1: 0.86, z0: -1.84, z1: 0.085, topY: 1.85 };
  addPipeFrame(root, [[frame.x0, frame.z0], [frame.x1, frame.z0], [frame.x1, frame.z1], [frame.x0, frame.z1]], frame.topY, {
    mat: M.steelSoft, pipeR: 0.033, baseAt: (x, z) => deckTop(cfg, x, z) - 0.015, midCross: true, midLong: true,
  });
  const strips = makeCanvasStrips({
    x0: frame.x0 + 0.02, x1: frame.x1 - 0.02, z0: frame.z0 + 0.02, z1: frame.z1 - 0.02, y: frame.topY + 0.04, strips: 5, sag: 0.065, widthRatio: 0.8,
    mat: toon(0xf8f2e2, { side: THREE.DoubleSide }), matAlt: toon(0xcfe9e4, { side: THREE.DoubleSide }),
  });
  root.add(strips);

  // ---------------- flybridge on the cabin roof ----------------
  const fbY = rt;
  const fb = new THREE.Group();
  fb.name = 'flybridge';
  root.add(fb);
  const fbW = 1.24, fbZ0 = 0.3, fbZ1 = 1.52, fbH = 0.34;
  const fbHW = fbW / 2;
  // coaming walls
  const coam = M.cabin;
  fb.add(box(fbW, fbH, 0.06, coam, { pos: [0, fbY + fbH / 2, fbZ0 + 0.03], cast: true, ...EDGE }));
  fb.add(box(fbW, fbH, 0.06, coam, { pos: [0, fbY + fbH / 2, fbZ1 - 0.03], cast: true, ...EDGE }));
  for (const s of [-1, 1]) {
    fb.add(box(0.06, fbH, fbZ1 - fbZ0, coam, { pos: [s * (fbHW - 0.03), fbY + fbH / 2, (fbZ0 + fbZ1) / 2], cast: true, ...EDGE }));
    // teal cap rail
    fb.add(rbox(0.085, 0.045, fbZ1 - fbZ0 + 0.06, M.tealDeep, { radius: 0.02, radiusSegments: 1, pos: [s * (fbHW - 0.03), fbY + fbH + 0.02, (fbZ0 + fbZ1) / 2], cast: true, ...EDGE_SOFT }));
    fb.add(rbox(0.09, 0.512, 0.06, M.navy, { radius: 0.03, radiusSegments: 1, pos: [s * (fbHW - 0.001), fbY + 0.256, 0.42], rot: [0.0, 0, 0], cast: true, ...EDGE_SOFT }));
  }
  fb.add(rbox(fbW + 0.02, 0.045, 0.085, M.tealDeep, { radius: 0.02, radiusSegments: 1, pos: [0, fbY + fbH + 0.02, fbZ0 + 0.03], cast: true }));
  // raked windscreen (3 glass panes)
  const ws = new THREE.Group();
  ws.position.set(0, fbY + fbH - 0.02, fbZ1 - 0.035);
  ws.rotation.x = -0.3;
  const paneDefs = [[-0.51, 0.36], [-0.17, 0.36], [0.17, 0.36]];
  for (const [cx, pw] of paneDefs) {
    const unit = makeWindowUnit(pw, 0.36, { frameMat: toon(0x1d3a4c), glassMat: boat.glassMat, frameDepth: 0.05, frameThick: 0.028, streak: 1, droplets: cx < 0 ? 5 : 0, seed: 80 + Math.round(cx * 10) });
    unit.position.set(cx, 0.2, 0);
    ws.add(unit);
  }
  ws.add(rbox(1.26, 0.042, 0.075, M.tealDeep, { radius: 0.02, radiusSegments: 1, pos: [0, 0.4, 0], cast: true }));
  fb.add(ws);
  // flybridge helm console + wheel + screen + throttle
  fb.add(rbox(0.56, 0.36, 0.26, M.cabin, { radius: 0.04, radiusSegments: 1, pos: [-0.2, fbY + 0.18, 1.22], cast: true, ...EDGE }));
  fb.add(rbox(0.6, 0.045, 0.3, M.teak, { radius: 0.02, radiusSegments: 1, pos: [-0.2, fbY + 0.38, 1.21], cast: true, ...EDGE_SOFT }));
  const fbWheel = buildWheel({ R: 0.115, tilt: 0.4, rimMat: M.teakDark });
  fbWheel.outer.position.set(-0.24, fbY + 0.46, 1.075);
  fb.add(fbWheel.outer);
  boat.wheels.push({ spin: fbWheel.spin, phase: 1.2 });
  const fbScr = box(0.23, 0.17, 0.035, M.screenDark, { pos: [-0.02, fbY + 0.475, 1.24], rot: [-0.5, 0, 0], cast: false, ...EDGE_SOFT });
  fb.add(fbScr);
  fb.add(box(0.19, 0.13, 0.012, emissive(0x2f9d8a, 0.85), { pos: [-0.02, fbY + 0.495, 1.262], rot: [-0.5, 0, 0], cast: false }));
  fb.add(rbox(0.1, 0.05, 0.09, M.screenDark, { radius: 0.016, radiusSegments: 1, pos: [0.2, fbY + 0.425, 1.2] }));
  for (const s of [-1, 1]) fb.add(cyl(0.01, 0.012, 0.14, M.steel, { pos: [0.2 + s * 0.026, fbY + 0.49, 1.21], rot: [-0.45, 0, 0], segments: 6 }));
  fb.add(sphere(0.024, M.red, { pos: [0.172, fbY + 0.555, 1.24], ws: 7, hs: 5 }));
  fb.add(sphere(0.024, M.rubberDark, { pos: [0.228, fbY + 0.555, 1.24], ws: 7, hs: 5 }));
  // two helm bucket seats
  for (const s of [-1, 1]) {
    const st = new THREE.Group();
    st.position.set(s * 0.27, fbY, 0.78);
    st.add(cyl(0.055, 0.075, 0.26, M.steel, { pos: [0, 0.13, 0], segments: 10, cast: true }));
    st.add(cyl(0.16, 0.17, 0.03, M.steelSoft, { pos: [0, 0.015, 0], segments: 12 }));
    st.add(rbox(0.42, 0.13, 0.42, M.cream, { radius: 0.055, radiusSegments: 1, pos: [0, 0.37, 0.03], cast: true, ...EDGE }));
    st.add(rbox(0.42, 0.44, 0.1, M.cream, { radius: 0.055, radiusSegments: 1, pos: [0, 0.62, -0.19], rot: [-0.15, 0, 0], cast: true, ...EDGE }));
    st.add(rbox(0.3, 0.035, 0.11, M.teal, { radius: 0.02, radiusSegments: 1, pos: [0, 0.83, -0.225], rot: [-0.15, 0, 0] }));
    for (const a of [-1, 1]) st.add(rbox(0.06, 0.045, 0.3, M.teak, { radius: 0.018, radiusSegments: 1, pos: [a * 0.245, 0.5, 0.0], cast: true, ...EDGE_SOFT }));
    fb.add(st);
  }

  // ---------------- radar arch, radar, antennas, outriggers ----------------
  const archTop = fbY + 1.24;
  for (const s of [-1, 1]) {
    strut(fb, [s * 0.6, fbY + 0.05, 0.36], [s * 0.54, archTop - 0.14, 0.18], 0.055, M.cabin, { rTop: 0.045, segments: 10 });
    strut(fb, [s * 0.54, archTop - 0.15, 0.18], [s * 0.42, archTop, 0.12], 0.045, M.cabin, { segments: 8 });
    // teal leg band
    strut(fb, [s * 0.588, fbY + 0.44, 0.318], [s * 0.573, fbY + 0.63, 0.292], 0.062, M.tealDeep, { segments: 10 });
    // diagonal brace
    strut(fb, [s * 0.6, fbY + 0.52, 0.12], [s * 0.582, fbY + 0.24, 0.335], 0.03, M.steelSoft, { segments: 6 });
    addBall(fb, s * 0.6, fbY + 0.05, 0.36, 0.075, M.cabin);
  }
  strut(fb, [-0.42, archTop, 0.12], [0.42, archTop, 0.12], 0.06, M.cabin, { segments: 10 });
  // wing plate + nav light
  fb.add(rbox(0.86, 0.05, 0.18, M.cabin, { radius: 0.025, radiusSegments: 1, pos: [0, archTop + 0.05, 0.11], cast: true, ...EDGE }));
  fb.add(box(0.7, 0.02, 0.04, M.teal, { pos: [0, archTop + 0.08, 0.11], cast: false }));
  const rdome = makeRadarDome(0.175, { trimMat: M.teal });
  rdome.position.set(0, archTop + 0.075, 0.1);
  fb.add(rdome);
  const a1 = makeAntenna(1.08, { tilt: 0.14 });
  a1.position.set(0.37, archTop + 0.06, 0.1);
  fb.add(a1);
  const a2 = makeAntenna(0.84, { tilt: 0.1 });
  a2.position.set(-0.37, archTop + 0.06, 0.1);
  fb.add(a2);
  addBall(fb, 0.0, archTop + 0.36, 0.08, 0.045, emissive(0xfff2cf, 1.12), { ws: 9, hs: 6 });
  strut(fb, [0.0, archTop + 0.1, 0.08], [0.0, archTop + 0.33, 0.08], 0.016, M.steelSoft, { segments: 6, cast: false });
  // outrigger poles angled up and out
  for (const s of [-1, 1]) {
    const base = V3(s * 0.6, archTop - 0.05, 0.14);
    const tip = V3(s * 1.98, archTop + 0.8, -1.28);
    const pole = strut(fb, base, tip, 0.032, M.cabin, { rTop: 0.014, segments: 8 });
    const dir = tip.clone().sub(base).normalize();
    // brass base collar + halyard line down to the cockpit frame
    const col = strut(fb, base.clone().addScaledVector(dir, -0.02), base.clone().addScaledVector(dir, 0.16), 0.044, M.brass, { segments: 8 });
    const mid = base.clone().lerp(tip, 0.55);
    fb.add(tube([tip.clone(), tip.clone().lerp(base, 0.25), base.clone().lerp(tip, 0.5).add(V3(s * 0.12, -0.6, 0)), V3(s * 0.9, 2.03, -1.72)], 0.009, toon(0x5d6a70), { segments: 18, radialSegments: 4, cast: false }));
    addBall(fb, tip.x, tip.y, tip.z, 0.03, M.brass, { ws: 6, hs: 5 });
  }

  // ---------------- lifebuoys ----------------
  addLifebuoy(boat, 0.63, fbY + 0.24, 0.95, PI / 2, { R: 0.145, hook: 0.03 });
  addLifebuoy(boat, frame.x1 + 0.08, 1.62, -1.36, PI / 2, { R: 0.165, hook: 0.07 });

  // ---------------- fenders ----------------
  // three against the back quay wall (local -X); they softly bump the wall with the sway
  addFender(boat, 0.78, -1, { ropeLen: 0.15, wall: true, tilt: 0.36, R: 0.155, r: 0.075, amp: 0.03 });
  addFender(boat, 0.25, -1, { ropeLen: 0.14, wall: true, tilt: 0.25, R: 0.155, r: 0.075, amp: 0.035, phase: 1.1 });
  addFender(boat, -0.28, -1, { ropeLen: 0.14, wall: true, tilt: 0.27, R: 0.155, r: 0.075, amp: 0.03, phase: 2.2 });
  // camera-facing (+X) side
  addFender(boat, 1.72, 1, { ropeLen: 0.12 });
  addFender(boat, -1.38, 1, { ropeLen: 0.1, phase: 0.7 });

  // ---------------- names ----------------
  for (const side of [-1, 1]) {
    const np = makeNamePlate('UMIKAZE', { w: 0.78, texW: 640, texH: 130, fontSize: 96, color: '#21495a', font: FONT_LATIN, weight: 800 });
    const t = 0.655;
    placeOnHull(np, cfg, t, sheerAt(cfg, t) - 0.102, side, 0.022);
    root.add(np);
  }
  const sternName = makeNamePlate('UMIKAZE', { w: 0.72, texW: 640, texH: 130, fontSize: 96, color: '#21495a', font: FONT_LATIN, weight: 800 });
  sternName.position.set(0, sheerAt(cfg, 0) - 0.105, cfg.zStern - 0.022);
  sternName.rotation.y = PI;
  root.add(sternName);
  const portName = makeNamePlate('潮見港', { w: 0.3, texW: 360, texH: 120, fontSize: 74, color: '#21495a', weight: 800 });
  portName.position.set(0, sheerAt(cfg, 0) - 0.335, cfg.zStern - 0.024);
  portName.rotation.y = PI;
  root.add(portName);
}

const DECOR = { shio: decorateShio, sakae: decorateSakae, minato: decorateMinato, umikaze: decorateUmikaze };

// ---------------------------------------------------------------------------
// Assembly + animation
// ---------------------------------------------------------------------------
function finalizeBoatShadows(root) {
  root.traverse((o) => {
    if (o.isMesh) {
      const nc = o.userData.noCast === true || o.userData.isGlass === true || o.userData.isOutlineHull === true || o.userData.noShadow === true;
      o.castShadow = !nc;
      o.receiveShadow = !(o.userData.isGlass === true || o.userData.isOutlineHull === true);
    } else if (o.isLineSegments) {
      o.castShadow = false;
      o.receiveShadow = false;
    }
  });
}

const ANIM = {
  shio: { bobA: 0.044, bobW: 0.92, rollA: 0.024, rollW: 0.74, pitchA: 0.015, pitchW: 1.06, yawA: 0.007, yawW: 0.37, phase: 0.4 },
  sakae: { bobA: 0.048, bobW: 1.05, rollA: 0.027, rollW: 0.82, pitchA: 0.017, pitchW: 1.18, yawA: 0.009, yawW: 0.44, phase: 2.0, swayX: 0.018, swayW: 0.5, swayPhase: 0.8 },
  umikaze: { bobA: 0.036, bobW: 0.86, rollA: 0.021, rollW: 0.68, pitchA: 0.013, pitchW: 0.96, yawA: 0.006, yawW: 0.31, phase: 3.3, swayX: -0.052, swayW: 0.58, swayPhase: 0.9 },
  minato: { bobA: 0.05, bobW: 1.16, rollA: 0.028, rollW: 0.9, pitchA: 0.019, pitchW: 1.28, yawA: 0.01, yawW: 0.48, phase: 4.9, swayX: -0.014, swayW: 0.66, swayPhase: 2.2 },
};

export function createBoats() {
  const group = new THREE.Group();
  group.name = 'boats';
  const textures = getInteriorTextures();

  const boatStates = [];
  BOATS.forEach((spec, idx) => {
    const hs = HULL_SPECS[spec.id];
    const palette = makeHullPalette({
      hull: spec.hullColor, stripe: spec.stripeColor, accent: spec.accentColor, boot: 0x2b4f63,
      bottom: hs.bottom, algae: hs.algae, rust: hs.rust, deck: hs.deck, deckLight: hs.deckLight, deckDark: hs.deckDark,
    });
    const hullCfg = { ...hs, beam: spec.beam, draft: spec.draft, palette };
    const layout = LAYOUTS[spec.id];
    const root = new THREE.Group();
    root.name = `boat:${spec.id}`;
    root.rotation.order = 'YXZ';
    root.position.set(spec.x, BASE.waterY, spec.z);
    root.rotation.y = spec.yaw;
    group.add(root);

    const boat = {
      spec, hullCfg, layout, root, seed: idx * 1.37 + 0.5,
      accentMat: toon(spec.accentColor), accent2Mat: toon(spec.stripeColor), stripeMat: toon(spec.stripeColor),
      glassMat: glass(0xd9f4f6, spec.type === 'sport' ? 0.16 : 0.18, { clearcoat: 1.0, roughness: 0.04 }),
      fenders: [], flags: [], sweeps: [], wheels: [], spans: [],
    };
    addHullShell(boat);
    const railMat = spec.id === 'minato' ? M.tealDeep : spec.id === 'umikaze' ? M.teakDark : M.wood;
    addRubRail(boat, railMat);
    const cabin = buildCabin(boat);
    boat.cabin = cabin;
    boat.sweeps = cabin.interior.sweeps;
    boat.wheels = cabin.interior.wheels;
    DECOR[spec.id](boat);
    finalizeBoatShadows(root);
    boatStates.push(boat);
  });

  // -------------------------------------------------------------------------
  // Mooring ropes: static bollard wraps + live spans + loose spare line
  // -------------------------------------------------------------------------
  const ropeGroup = new THREE.Group();
  ropeGroup.name = 'mooring-ropes';
  group.add(ropeGroup);
  const wraps = new Map();
  const getWrap = (bIdx, opts) => {
    if (!wraps.has(bIdx)) {
      const w = makeBollardWrap(BOLLARDS[bIdx], opts);
      ropeGroup.add(w);
      wraps.set(bIdx, w);
    }
    return wraps.get(bIdx);
  };
  const spans = [];
  const _qa = new THREE.Quaternion();
  boatStates.forEach((boat) => {
    _qa.setFromAxisAngle(_Y, boat.spec.yaw);
    for (const m of boat.mooring) {
      const bIdx = boat.spec.bollards[m.bollard];
      const bollard = BOLLARDS[bIdx];
      getWrap(bIdx, { startAngle: 0.6 + (bIdx % 3) * 0.7 });
      const rope = new DynamicRope({ segments: 16, radial: 7, radius: 0.05, twist: 1.5, name: `rope:${boat.spec.id}:${bIdx}` });
      ropeGroup.add(rope.mesh);
      // rest length at the quiet berth pose
      const A0 = V3(m.cleat.x, m.cleat.y, m.cleat.z).applyQuaternion(_qa).add(V3(boat.spec.x, BASE.waterY, boat.spec.z));
      const dx = A0.x - bollard.x, dz = A0.z - bollard.z;
      const l = Math.hypot(dx, dz) || 1;
      const R = BOLLARD.wrapRadius + 0.085;
      const B0 = V3(bollard.x + (dx / l) * R, bollard.y + BOLLARD.wrapY, bollard.z + (dz / l) * R);
      const restLen = A0.distanceTo(B0);
      // rope eyes looped over the mooring cleat horns
      for (const dz2 of [-0.05, 0.05]) {
        const eye = torus(0.064, 0.021, toon(COLORS.ropeWet), { pos: [m.cleat.x, m.cleat.y - 0.012, m.cleat.z + dz2], rs: 4, ts: 9, cast: true, name: 'rope-eye' });
        boat.root.add(eye);
      }
      const span = { boat, m, bollard, rope, restLen, aWorld: V3(0, 0, 0), bPoint: V3(0, 0, 0), slack: 0 };
      spans.push(span);
      boat.spans.push(span);
    }
  });
  // loose spare rope from bollard #2 draped over the quay wall into the water
  const spareIdx = 2;
  getWrap(spareIdx, { startAngle: 2.3, turns: 3.0 });
  const loose = new LooseRope(BOLLARDS[spareIdx], -1.2);
  ropeGroup.add(loose.rope.mesh);

  // -------------------------------------------------------------------------
  // Per-frame animation
  // -------------------------------------------------------------------------
  const _v = new THREE.Vector3();
  onUpdate((t) => {
    for (const b of boatStates) {
      const a = ANIM[b.spec.id];
      const bob = Math.sin(t * a.bobW + a.phase) * a.bobA + Math.sin(t * a.bobW * 1.73 + a.phase * 2.1 + 0.6) * a.bobA * 0.28;
      const roll = Math.sin(t * a.rollW + a.phase * 1.3) * a.rollA + Math.sin(t * a.rollW * 0.57 + 1.0 + a.phase) * a.rollA * 0.32;
      const pitch = Math.sin(t * a.pitchW + a.phase * 0.7) * a.pitchA + Math.sin(t * a.pitchW * 1.6 + 0.3) * a.pitchA * 0.25;
      const yawSway = Math.sin(t * a.yawW + a.phase * 1.7) * a.yawA;
      let lx = 0, lz = 0;
      let bump = 0;
      if (a.swayW) {
        const th = t * a.swayW + a.swayPhase;
        if (a.swayX < 0) {
          bump = 0.5 - 0.5 * Math.cos(th); // 0..1 push toward the wall
          lx = a.swayX * bump;
          lz = Math.sin(th * 0.5 + 1.0) * 0.012;
        } else {
          lx = a.swayX * Math.sin(th);
          lz = Math.cos(th * 0.7) * 0.012;
        }
      }
      const cy = Math.cos(b.spec.yaw), sy = Math.sin(b.spec.yaw);
      b.root.position.set(b.spec.x + lx * cy + lz * sy, BASE.waterY + bob, b.spec.z - lx * sy + lz * cy);
      b.root.rotation.set(pitch, b.spec.yaw + yawSway, roll);
      b.root.updateMatrixWorld(true);
      b.bump = bump;

      // fenders: pendulum sway, wall-side fenders nudge when the hull presses the quay
      for (const f of b.fenders) {
        const sway = Math.sin(t * f.speed + f.phase) * f.amp + Math.sin(t * f.speed * 1.87 + f.phase * 2.1) * f.amp * 0.32;
        let bumpRot = 0;
        if (f.wall) bumpRot = -f.side * 0.075 * Math.pow(bump, 1.5) * (0.75 + 0.25 * Math.sin(f.z * 3.3 + 0.4));
        f.obj.rotation.z = f.side * f.tiltAbs + sway + bumpRot;
        f.obj.rotation.x = Math.sin(t * f.speed * 0.83 + f.phase * 1.4) * 0.03;
      }
      // flags flutter
      for (const f of b.flags) {
        f.obj.rotation.y = f.baseY + Math.sin(t * 2.2 + f.phase) * 0.26 + Math.sin(t * 3.7 + f.phase * 2.0) * 0.09;
        f.obj.rotation.z = Math.sin(t * 2.9 + f.phase * 1.3) * 0.07;
      }
      // radar sweep + gently turning helm wheels
      for (const s of b.sweeps) s.mesh.rotation.z = -t * s.speed;
      for (const w of b.wheels) w.spin.rotation.z = Math.sin(t * 0.42 + w.phase) * 0.24 + Math.sin(t * 0.71 + 1.0 + w.phase) * 0.08;
    }

    // live mooring ropes: world cleat -> bollard waist, sag follows slack & breath
    for (const sp of spans) {
      const b = sp.boat;
      const A = sp.aWorld.copy(sp.m.cleat).applyQuaternion(b.root.quaternion).add(b.root.position);
      const bl = sp.bollard;
      const dx = A.x - bl.x, dz = A.z - bl.z;
      const l = Math.hypot(dx, dz) || 1;
      const R = BOLLARD.wrapRadius + 0.085;
      const B = sp.bPoint.set(bl.x + (dx / l) * R, bl.y + BOLLARD.wrapY, bl.z + (dz / l) * R);
      const dist = A.distanceTo(B);
      const slack = sp.restLen - dist;
      sp.slack = slack;
      const breath = Math.sin(t * 0.82 + sp.m.phase) * 0.022 + Math.sin(t * 1.55 + sp.m.phase * 2.0) * 0.008;
      const sag = Math.max(0.035, sp.m.sag + clamp(slack * 1.15, -0.075, 0.16) + breath);
      const belly = sp.m.belly + Math.sin(t * 0.5 + sp.m.phase) * 0.035;
      sp.rope.setSpan(A, B, sag, belly);
    }
    loose.update(t);
  });

  // expose a few handles for debugging / other modules without polluting the scene graph
  group.userData.boats = boatStates.map((b) => ({ id: b.spec.id, root: b.root, name: b.spec.name }));
  group.userData.reset = () => {
    // (no-op placeholder; initial pose is set at build time)
  };
  return group;
}
