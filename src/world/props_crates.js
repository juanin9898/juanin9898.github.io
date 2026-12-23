// 潮見港 · wet fish crates (styrofoam boxes + blue turnover baskets), pallets, stacks
// Small parts are batched per material with PartBatch to keep draw calls low.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { COLORS } from '../core/constants.js';
import {
  toon,
  flat,
  group,
  outlineHull,
  texPlane,
  TAU,
} from '../core/utils.js';
import { PartBatch } from './props_merge.js';
import { foamLabelTexture } from './props_textures.js';

export const FOAM_H = 0.368;
export const BASKET_H = 0.318;
export const PALLET_H = 0.1;

const RB = (w, h, d, r, seg = 2) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.001, h / 2.001, d / 2.001));
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// ---------------------------------------------------------------------------
// shared materials (physical wet-plastic / foam ones only)
// ---------------------------------------------------------------------------
let _M = null;
export function crateMats() {
  if (_M) return _M;
  _M = {
    foam: new THREE.MeshStandardMaterial({ color: 0xf6f9f3, roughness: 0.5, metalness: 0.0 }),
    foamLid: new THREE.MeshStandardMaterial({ color: 0xfcfdf8, roughness: 0.4, metalness: 0.0 }),
    foamShade: toon(COLORS.foamBoxShade),
    seam: toon(0x86a2a8),
    tape: toon(COLORS.brassLight),
    ink: flat(COLORS.ink),
    ice: new THREE.MeshPhysicalMaterial({
      color: 0xd6f1f4,
      roughness: 0.14,
      metalness: 0.0,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
      emissive: 0x8fd3dd,
      emissiveIntensity: 0.12,
    }),
    fish: new THREE.MeshStandardMaterial({ color: 0x9cc3d4, roughness: 0.3, metalness: 0.38 }),
    fishLight: toon(0xe9f4f5),
    fishDeep: toon(0x4f86a0),
    blue: toon(COLORS.blueCrate),
    blueDeep: toon(COLORS.blueCrateDeep),
    blueLight: toon(0x4f9bdd),
    blueDark: toon(0x22578f),
    wood: toon(COLORS.wood),
    woodLight: toon(COLORS.woodLight),
    woodDark: toon(COLORS.woodDark),
    drop: new THREE.MeshPhysicalMaterial({
      color: 0xf4fdff,
      roughness: 0.03,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      transparent: true,
      opacity: 0.9,
      emissive: 0x9fd6dd,
      emissiveIntensity: 0.3,
    }),
    dropGeo: new THREE.SphereGeometry(1, 7, 5),
  };
  return _M;
}

const EDGE = { threshold: 36, color: COLORS.ink, opacity: 0.48 };
const EDGE_SOFT = { threshold: 44, color: COLORS.inkSoft, opacity: 0.4 };

function addWetDrops(g, list) {
  const M = crateMats();
  for (const [x, y, z, s] of list) {
    const d = new THREE.Mesh(M.dropGeo, M.drop);
    d.position.set(x, y, z);
    d.scale.set(s, s * 0.72, s * 1.15);
    d.castShadow = false;
    d.receiveShadow = false;
    d.userData.noEdge = true;
    g.add(d);
  }
}

// ---------------------------------------------------------------------------
// Styrofoam fish box (front = +Z). Origin at bottom centre.
// opts: { open, lid, label, wet, rng }
// ---------------------------------------------------------------------------
export function makeFoamBox(opts = {}) {
  const M = crateMats();
  const rng = opts.rng || Math.random;
  const open = !!opts.open;
  const hasLid = opts.lid ?? !open;
  const label = opts.label ?? 0;
  const g = group(open ? 'foam-box-open' : 'foam-box');
  const L = 0.6;
  const D = 0.42;
  const bodyH = 0.27;
  const bodyY = 0.045 + bodyH / 2;
  const P = new PartBatch();

  // --- body + base skirt ---
  P.add('foam', RB(L, bodyH, D, 0.03, 3), [0, bodyY, 0]);
  P.add('foam', RB(L + 0.018, 0.058, D + 0.018, 0.02), [0, 0.03, 0]);

  // --- moulded side grip recesses (long sides ±Z, ends ±X) ---
  for (const s of [-1, 1]) {
    const z = s * (D / 2);
    P.add('foamShade', RB(0.225, 0.105, 0.022, 0.02), [0, 0.165, z + s * 0.004]);
    P.add('seam', RB(0.152, 0.056, 0.026, 0.016), [0, 0.165, z + s * 0.009]);
    P.add('foamLid', RB(0.16, 0.011, 0.028, 0.004, 1), [0, 0.197, z + s * 0.011]);
  }
  for (const s of [-1, 1]) {
    const x = s * (L / 2);
    P.add('foamShade', RB(0.022, 0.095, 0.165, 0.018), [x + s * 0.004, 0.17, 0]);
    P.add('seam', RB(0.026, 0.05, 0.105, 0.014), [x + s * 0.009, 0.17, 0]);
  }

  if (hasLid && !open) {
    // lid + inset top panel + seam shadow line + tape strips
    P.add('foamLid', RB(L + 0.03, 0.08, D + 0.03, 0.028, 3), [0, 0.323, 0]);
    P.add('foamLid', RB(L - 0.15, 0.024, D - 0.15, 0.012), [0, 0.36, 0]);
    P.add('seam', B(L + 0.004, 0.012, D + 0.004), [0, 0.298, 0]);
    for (const s of [-1, 1]) P.add('tape', B(0.012, 0.1, 0.1), [s * (L / 2 + 0.0165), 0.305, 0]);
  }

  if (open) {
    // rim walls above the body
    for (const s of [-1, 1]) {
      P.add('foam', RB(L + 0.02, 0.1, 0.04, 0.018), [0, 0.315, s * (D / 2 - 0.02)]);
      P.add('foam', RB(0.04, 0.1, D + 0.02, 0.018), [s * (L / 2 - 0.02), 0.315, 0]);
    }
    // crushed ice bed + chunks
    P.add('ice', RB(L - 0.09, 0.05, D - 0.09, 0.02), [0, 0.296, 0]);
    for (let i = 0; i < 10; i++) {
      const r = 0.03 + rng() * 0.022;
      P.add('ice', new THREE.SphereGeometry(1, 8, 6), [-0.22 + rng() * 0.44, 0.322 + rng() * 0.022, -0.13 + rng() * 0.26], [rng() * 2, rng() * 3, rng() * 2], [r, r * 0.65, r]);
    }
  }

  const mats = { foam: M.foam, foamLid: M.foamLid, foamShade: M.foamShade, seam: M.seam, tape: M.tape, ice: M.ice };
  const meshes = P.build(mats, {
    name: 'foam',
    edges: { foam: EDGE, foamLid: EDGE, foamShade: EDGE_SOFT, seam: EDGE_SOFT, tape: false, ice: false },
  });
  for (const m of meshes) {
    if (m.name === 'foam-ice') m.castShadow = false;
    g.add(m);
  }

  if (hasLid && !open) {
    // top sticker label
    const topLbl = texPlane(foamLabelTexture((label + 3) % 5), 0.22, 0.15, {
      pos: [0.09, 0.373, 0.05],
      rot: [-Math.PI / 2, 0, 0.1],
    });
    topLbl.renderOrder = 1;
    g.add(topLbl);
    // wet beads on the lid
    if (opts.wet !== false) {
      addWetDrops(g, [
        [-0.18, 0.374, 0.12, 0.013],
        [-0.12, 0.374, -0.13, 0.01],
        [0.2, 0.374, -0.11, 0.012],
        [0.24, 0.343, 0.205, 0.011],
        [-0.23, 0.343, 0.205, 0.009],
        [0.02, 0.374, -0.17, 0.008],
      ]);
    }
  }

  if (open) {
    // fish poking out of the ice (tails up)
    const fishSpecs = [
      [-0.12, -0.02, 1.05, 0.5, 1.0],
      [0.06, 0.05, 0.88, -0.4, 0.9],
      [0.17, -0.08, 1.22, 0.9, 0.82],
    ];
    for (const [fx, fz, rx, ryaw, sc] of fishSpecs) {
      const f = group('fish');
      const fb = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), M.fish);
      fb.scale.set(0.032 * sc, 0.026 * sc, 0.12 * sc);
      fb.position.set(0, 0, 0.03);
      fb.castShadow = true;
      f.add(fb);
      outlineHull(fb, { scale: 1.08, color: COLORS.ink });
      const belly = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 6), M.fishLight);
      belly.scale.set(0.026 * sc, 0.02 * sc, 0.095 * sc);
      belly.position.set(0, -0.012 * sc, 0.035);
      f.add(belly);
      // tail fin (flattened fan)
      const fin = new THREE.Mesh(new THREE.ConeGeometry(0.055 * sc, 0.09 * sc, 6), M.fishDeep);
      fin.position.set(0, 0, -0.115 * sc);
      fin.rotation.x = Math.PI / 2;
      fin.scale.set(1, 1, 0.28);
      fin.castShadow = true;
      f.add(fin);
      outlineHull(fin, { scale: 1.07, color: COLORS.ink });
      // dorsal fin
      const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.026 * sc, 0.055 * sc, 5), M.fishDeep);
      dorsal.position.set(0, 0.03 * sc, -0.03 * sc);
      dorsal.rotation.x = 0.5;
      dorsal.scale.set(0.3, 1, 1);
      f.add(dorsal);
      // eye
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.009 * sc, 6, 5), toon(0x1d3138));
      eye.position.set(0.024 * sc, 0.008 * sc, 0.115 * sc);
      f.add(eye);
      f.position.set(fx, 0.3, fz);
      f.rotation.set(rx, ryaw, 0, 'YXZ');
      g.add(f);
    }
    // small species label on the rim
    const tag = texPlane(foamLabelTexture(2), 0.15, 0.1, {
      pos: [0.16, 0.34, D / 2 + 0.024],
      rot: [-0.1, 0, -0.05],
    });
    g.add(tag);
  } else {
    // front label + small side tag
    const lbl = texPlane(foamLabelTexture(label % 5), 0.155, 0.107, { pos: [-0.178, 0.18, D / 2 + 0.018] });
    g.add(lbl);
    const tag = texPlane(foamLabelTexture((label + 1) % 5), 0.105, 0.072, { pos: [0.19, 0.178, D / 2 + 0.018], rot: [0, 0, 0.06] });
    g.add(tag);
  }
  return g;
}

/** Loose styrofoam lid (flat). Origin at bottom centre. */
export function makeLooseLid() {
  const M = crateMats();
  const g = group('foam-lid');
  const P = new PartBatch();
  P.add('foamLid', RB(0.63, 0.075, 0.45, 0.026, 3), [0, 0.038, 0]);
  P.add('foamLid', RB(0.48, 0.022, 0.3, 0.012), [0.03, 0.07, 0.02]);
  const meshes = P.build({ foamLid: M.foamLid }, { name: 'lid', edges: { default: EDGE } });
  for (const m of meshes) g.add(m);
  const lbl = texPlane(foamLabelTexture(1), 0.17, 0.117, { pos: [-0.17, 0.083, 0.1], rot: [-Math.PI / 2, 0, 0.25] });
  g.add(lbl);
  addWetDrops(g, [
    [0.2, 0.078, -0.12, 0.012],
    [-0.05, 0.084, -0.1, 0.01],
    [0.12, 0.084, 0.12, 0.008],
  ]);
  return g;
}

// ---------------------------------------------------------------------------
// Blue plastic turnover basket (ribbed slats, hollow liner, stacking rim, handles). Origin at bottom centre.
// ---------------------------------------------------------------------------
let _basketGeo = null;
function basketGeos() {
  if (_basketGeo) return _basketGeo;
  const L = 0.53;
  const D = 0.385;
  const rimY = 0.292;
  _basketGeo = {
    L,
    D,
    rimY,
    slab: RB(L - 0.04, 0.03, D - 0.04, 0.012),
    floorRail: B(L - 0.06, 0.018, 0.028),
    post: RB(0.038, 0.27, 0.038, 0.01),
    inLong: B(L - 0.07, 0.22, 0.012),
    inEnd: B(0.012, 0.22, D - 0.075),
    inFloor: B(L - 0.08, 0.012, D - 0.08),
    ribLong: B(0.024, 0.255, 0.02),
    ribEnd: B(0.02, 0.255, 0.024),
    rimLong: RB(L + 0.018, 0.044, 0.034, 0.012),
    rimEnd: RB(0.034, 0.044, D + 0.018, 0.012),
    midLong: B(L + 0.004, 0.022, 0.022),
    midEnd: B(0.022, 0.022, D + 0.004),
    lowLong: B(L + 0.006, 0.036, 0.026),
    lowEnd: B(0.026, 0.036, D + 0.006),
    lug: RB(0.05, 0.03, 0.05, 0.01),
    handle: RB(0.03, 0.036, 0.16, 0.012),
  };
  return _basketGeo;
}

export function makeBasket(opts = {}) {
  const M = crateMats();
  const rng = opts.rng || Math.random;
  const G = basketGeos();
  const { L, D, rimY } = G;
  const g = group('blue-basket');
  const P = new PartBatch();
  const frameMat = opts.light ? M.blue : M.blueDeep;
  const bodyMat = opts.light ? M.blueLight : M.blue;
  const altMat = opts.light ? M.blueDeep : M.blue;

  // bottom slab, floor rails, inner liner
  P.add('slab', G.slab, [0, 0.018, 0]);
  for (const z of [-0.1, 0, 0.1]) P.add('slab', G.floorRail, [0, 0.006, z]);
  // corner posts
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) P.add('frame', G.post, [sx * (L / 2 - 0.026), 0.155, sz * (D / 2 - 0.024)]);
  }
  // dark inner liner (hollow look)
  for (const s of [-1, 1]) {
    P.add('dark', G.inLong, [0, 0.15, s * (D / 2 - 0.036)]);
    P.add('dark', G.inEnd, [s * (L / 2 - 0.036), 0.15, 0]);
  }
  P.add('dark', G.inFloor, [0, 0.036, 0]);

  // outer vertical ribs, long sides (±Z)
  const nX = 8;
  for (const s of [-1, 1]) {
    for (let i = 0; i < nX; i++) {
      const x = -0.2 + (i / (nX - 1)) * 0.4;
      P.add(i % 3 === 0 ? 'alt' : 'body', G.ribLong, [x, 0.152, s * (D / 2 - 0.006)]);
    }
  }
  // outer vertical ribs, ends (±X)
  const nZ = 5;
  for (const s of [-1, 1]) {
    for (let i = 0; i < nZ; i++) {
      const z = -0.125 + (i / (nZ - 1)) * 0.25;
      P.add(i === 2 ? 'alt' : 'body', G.ribEnd, [s * (L / 2 - 0.006), 0.152, z]);
    }
  }
  // horizontal bands: top stacking rim, mid band, bottom band
  for (const s of [-1, 1]) {
    P.add('frame', G.rimLong, [0, rimY, s * (D / 2 - 0.002)]);
    P.add('frame', G.rimEnd, [s * (L / 2 - 0.002), rimY, 0]);
    P.add('body', G.midLong, [0, 0.165, s * (D / 2 - 0.002)]);
    P.add('body', G.midEnd, [s * (L / 2 - 0.002), 0.165, 0]);
    P.add('frame', G.lowLong, [0, 0.05, s * (D / 2 - 0.002)]);
    P.add('frame', G.lowEnd, [s * (L / 2 - 0.002), 0.05, 0]);
    // stacking lugs on the rim corners
    for (const sx of [-1, 1]) {
      P.add('frame', G.lug, [sx * (L / 2 - 0.022), rimY + 0.03, s * (D / 2 - 0.02)]);
    }
    // fold-flat side handles at both ends
    P.add('frame', G.handle, [s * (L / 2 + 0.018), rimY + 0.012, 0]);
  }
  // optional raised carry handle (for tipped / open basket)
  if (opts.handleUp) {
    const pts = [];
    for (let i = 0; i <= 8; i++) {
      const a = (i / 8) * Math.PI;
      pts.push(new THREE.Vector3(-0.19 * Math.cos(a), rimY + 0.02 + Math.sin(a) * 0.17, 0.02));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    P.add('frame', new THREE.TubeGeometry(curve, 16, 0.013, 6, false));
    P.add('ink', new THREE.TubeGeometry(curve, 16, 0.0185, 6, false));
  }

  const mats = { slab: M.blueDeep, dark: M.blueDark, frame: frameMat, body: bodyMat, alt: altMat, ink: M.ink };
  const meshes = P.build(mats, {
    name: 'basket',
    edges: { frame: EDGE, ink: false },
  });
  for (const m of meshes) g.add(m);

  // little wet glint on rim
  if (rng() < 0.7) {
    const d = new THREE.Mesh(M.dropGeo, M.drop);
    d.position.set(-0.12 + rng() * 0.24, rimY + 0.024, D / 2);
    d.scale.set(0.012, 0.008, 0.013);
    d.castShadow = false;
    g.add(d);
  }
  return g;
}

// ---------------------------------------------------------------------------
// Wooden pallet. Origin at bottom centre.
// ---------------------------------------------------------------------------
let _palletGeo = null;
export function makePallet() {
  const M = crateMats();
  const g = group('pallet');
  if (!_palletGeo) {
    _palletGeo = {
      bottom: B(0.9, 0.022, 0.085),
      block: B(0.09, 0.056, 0.11),
      plank: RB(0.92, 0.024, 0.108, 0.008, 1),
    };
  }
  const G = _palletGeo;
  const P = new PartBatch();
  for (const z of [-0.26, 0, 0.26]) P.add('woodDark', G.bottom, [0, 0.011, z]);
  for (const x of [-0.39, 0, 0.39]) {
    for (const z of [-0.26, 0, 0.26]) P.add('woodDark', G.block, [x, 0.05, z]);
  }
  [-0.27, -0.135, 0, 0.135, 0.27].forEach((z, i) => P.add(i % 2 ? 'woodLight' : 'wood', G.plank, [0, 0.088, z]));
  const meshes = P.build({ wood: M.wood, woodLight: M.woodLight, woodDark: M.woodDark }, { name: 'pallet', edges: { default: { threshold: 40, color: COLORS.ink, opacity: 0.44 } } });
  for (const m of meshes) g.add(m);
  return g;
}

// ---------------------------------------------------------------------------
// stack helpers
// ---------------------------------------------------------------------------
function stackTower(root, x, z, yaw, layers, rng, baseY = 0) {
  let y = baseY;
  layers.forEach((it, idx) => {
    const isB = it.t === 'basket';
    const o = isB
      ? makeBasket({ handleUp: it.handleUp, light: it.light, rng })
      : makeFoamBox({ open: it.open, label: (it.label ?? (idx * 2 + Math.floor(rng() * 3))) % 5, wet: it.wet, rng });
    const jx = (rng() - 0.5) * 0.026 + (it.dx || 0);
    const jz = (rng() - 0.5) * 0.026 + (it.dz || 0);
    const dyaw = (rng() - 0.5) * 0.12 + (it.yaw || 0);
    o.position.set(x + jx, y - 0.004, z + jz);
    o.rotation.set(it.rx || 0, yaw + dyaw, it.rz || 0, 'YXZ');
    root.add(o);
    y += (isB ? BASKET_H : FOAM_H) - 0.006;
  });
  return y;
}

function tippedBasket(root, x, z, yaw, opts = {}) {
  const b = makeBasket({ handleUp: opts.handleUp, light: opts.light });
  b.position.set(x, 0.385 / 2 + 0.002, z);
  b.rotation.set(Math.PI / 2, yaw, 0, 'YXZ');
  root.add(b);
  return b;
}

export function buildCrates(parent, rng) {
  const root = group('crates-and-baskets', parent);

  // ---- Zone A1: warehouse front, left of the roller door (door z: -4.38..-1.82) ----
  // (towers stay below the co-op sign at y 1.38+ and clear of the folding caution sign at (-6.61,-4.62))
  const p1 = makePallet();
  p1.position.set(-6.42, 0, -6.02);
  p1.rotation.y = 0.05;
  root.add(p1);
  stackTower(
    root,
    -6.42,
    -6.02,
    0.05,
    [{ t: 'basket', light: true }, { t: 'foam', label: 0 }, { t: 'foam', label: 2, rz: 0.028 }],
    rng,
    PALLET_H
  );
  // 2-high stack topped with the open fish box (tails & ice visible), clear of the door opening
  stackTower(root, -6.3, -5.17, 0.03, [{ t: 'foam', label: 1 }, { t: 'foam', open: true, rz: -0.02 }], rng);
  // loose flat lid resting on the quay in front of the stacks
  const lidFlat = makeLooseLid();
  lidFlat.position.set(-5.46, 0, -5.92);
  lidFlat.rotation.y = 0.38;
  root.add(lidFlat);

  // ---- Zone A2: warehouse front, right of the roller door (z -1.82..-0.55) ----
  // stays low under the wall notice board and clear of the corner downpipe at (-6.48, -0.45)
  stackTower(
    root,
    -6.31,
    -1.19,
    0.08,
    [{ t: 'basket' }, { t: 'basket', light: true }, { t: 'foam', label: 4, rx: 0.025, yaw: 0.08 }],
    rng
  );

  // ---- Zone B: waiting-room back corner side ----
  stackTower(
    root,
    -8.28,
    2.86,
    -0.14,
    [{ t: 'foam', label: 3 }, { t: 'foam', label: 0, yaw: -0.1 }, { t: 'basket', rz: -0.025 }],
    rng
  );
  tippedBasket(root, -8.5, 1.72, 0.92, { handleUp: true, light: true });
  // loose lid propped on the pallet stack's far side (back arm)
  const lidB = makeLooseLid();
  lidB.position.set(2.9, 0.02, -7.86);
  lidB.rotation.set(0, -0.55, 0.03, 'YXZ');
  root.add(lidB);

  // ---- Zone C: quay edge near bollard 3 (-1.62, 3.2), tucked between puddle 1 and the edge ----
  stackTower(root, -2.27, 3.36, 0.16, [{ t: 'foam', label: 2 }, { t: 'foam', label: 1, rz: 0.03, yaw: -0.1 }], rng);
  stackTower(root, -2.95, 3.12, -0.2, [{ t: 'basket' }], rng);

  // ---- Zone D: back arm quay, on a pallet on the dry side of puddle 4 ----
  const p2 = makePallet();
  p2.position.set(2.04, 0, -7.56);
  p2.rotation.y = 0.08;
  root.add(p2);
  stackTower(
    root,
    2.04,
    -7.56,
    0.08,
    [{ t: 'foam', label: 1 }, { t: 'basket', light: true }, { t: 'foam', label: 0, rx: 0.035, yaw: -0.12 }],
    rng,
    PALLET_H
  );
  tippedBasket(root, 1.05, -7.64, -0.55, { handleUp: true });

  return root;
}
