// 潮見港 · rusty hand winch + small davit on the back-arm quay
import * as THREE from 'three';
import { COLORS, DAVIT, ATMOS } from '../core/constants.js';
import {
  toon,
  toonRamp,
  flat,
  metal,
  rbox,
  box,
  cyl,
  sphere,
  torus,
  group,
  addEdges,
  outlineHull,
  texPlane,
  tube,
  mulberry32,
  TAU,
} from '../core/utils.js';
import { foamLabelTexture } from './props_textures.js';

const EDGE = { threshold: 38, color: COLORS.ink, opacity: 0.5 };

/** Straight rod between two world points (parent must be at origin or pass local points). */
function beam(a, b, r, mat, parent, opts = {}) {
  const va = a.isVector3 ? a : new THREE.Vector3(a[0], a[1], a[2]);
  const vb = b.isVector3 ? b : new THREE.Vector3(b[0], b[1], b[2]);
  const dir = vb.clone().sub(va);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(opts.rTop ?? r, r, len, opts.seg ?? 8);
  const m = new THREE.Mesh(geo, mat);
  m.position.copy(va).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  m.castShadow = opts.cast ?? true;
  m.receiveShadow = true;
  if (opts.edge) addEdges(m, { threshold: 55, color: COLORS.ink, opacity: 0.45 });
  parent.add(m);
  return m;
}

function rustPatch(parent, x, y, z, s, mat) {
  const p = sphere(s, mat, { pos: [x, y, z], scale: [1, 0.8, 1.1], ws: 7, hs: 5 });
  p.castShadow = false;
  parent.add(p);
  return p;
}

// ---------------------------------------------------------------------------
// Davit / jib crane
// ---------------------------------------------------------------------------
export function buildDavit(parent, updaters) {
  const root = group('davit', parent);
  const px = DAVIT.x - 0.25; // pole x = 3.95 (clears lamp L3 at 4.55,-6.5)
  const pz = DAVIT.z; // -6.95
  const baseY = DAVIT.baseY;
  const rng = mulberry32(7331);

  const tealIron = toon(0x376772);
  const iron = toon(COLORS.iron);
  const ironSoft = toon(COLORS.ironSoft);
  const rust = toon(COLORS.rust);
  const rustDeep = toon(COLORS.rustDeep);
  const brass = metal(COLORS.brass, { roughness: 0.3, metalness: 0.82 });
  const steel = metal(0xb9c7ca, { roughness: 0.32, metalness: 0.7 });
  const inkMat = flat(COLORS.ink);

  // concrete footing + steel base plate
  const footing = cyl(0.42, 0.46, 0.17, toon(0xd7ddd6), { pos: [px, baseY + 0.085, pz], segments: 22, cast: true });
  root.add(footing);
  addEdges(footing, EDGE);
  outlineHull(footing, { scale: 1.02, color: COLORS.ink });
  const plate = rbox(0.38, 0.035, 0.38, iron, {
    radius: 0.02,
    radiusSegments: 2,
    pos: [px, baseY + 0.19, pz],
    cast: true,
  });
  root.add(plate);
  addEdges(plate, EDGE);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const bolt = cyl(0.024, 0.027, 0.035, metal(0x5b6c72, { roughness: 0.5, metalness: 0.55 }), {
        pos: [px + sx * 0.14, baseY + 0.222, pz + sz * 0.14],
        segments: 6,
      });
      bolt.castShadow = false;
      root.add(bolt);
    }
  }
  // bolted ribs at pole foot
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + Math.PI / 4;
    const rib = box(0.035, 0.16, 0.12, rust, {
      pos: [px + Math.cos(a) * 0.085, baseY + 0.27, pz + Math.sin(a) * 0.085],
      cast: true,
    });
    rib.rotation.y = -a + Math.PI / 2;
    addEdges(rib, { threshold: 45, color: COLORS.ink, opacity: 0.45 });
    root.add(rib);
  }

  // pole (tapered, dark teal painted iron)
  const poleH = 2.42;
  const pole = cyl(0.055, 0.075, poleH, tealIron, { pos: [px, baseY + 0.2 + poleH / 2, pz], segments: 14, cast: true });
  root.add(pole);
  addEdges(pole, { threshold: 45, color: COLORS.ink, opacity: 0.45 });
  outlineHull(pole, { scale: 1.035, color: COLORS.ink });
  // pole collars (brass + rust bands)
  for (const [y, r, mat, tubeR] of [
    [0.95, 0.076, rustDeep, 0.02],
    [1.62, 0.07, brass, 0.015],
    [2.28, 0.066, rust, 0.018],
    [2.58, 0.064, brass, 0.017],
  ]) {
    const band = torus(r, tubeR, mat, { pos: [px, baseY + y, pz], rot: [Math.PI / 2, 0, 0], rs: 6, ts: 18 });
    band.castShadow = false;
    root.add(band);
  }
  // pole top finial + cap
  const cap = sphere(0.072, rustDeep, { pos: [px, baseY + 0.2 + poleH + 0.02, pz], ws: 12, hs: 8, scale: [1, 0.8, 1] });
  cap.castShadow = true;
  outlineHull(cap, { scale: 1.08, color: COLORS.ink });
  root.add(cap);
  // rust patches along the pole
  for (const [y, a, s] of [
    [0.55, 0.4, 0.045],
    [1.3, 2.2, 0.036],
    [2.02, 4.4, 0.032],
  ]) {
    rustPatch(root, px + Math.cos(a) * 0.068, baseY + y, pz + Math.sin(a) * 0.068, s, rng() < 0.5 ? rust : rustDeep);
  }

  // curved arm reaching over the water toward +Z (slight +X drift to clear lamp L3)
  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(px, baseY + 2.02, pz - 0.02),
    new THREE.Vector3(px, baseY + 2.44, pz + 0.04),
    new THREE.Vector3(px + 0.03, baseY + 2.66, pz + 0.5),
    new THREE.Vector3(px + 0.08, baseY + 2.62, pz + 1.08),
    new THREE.Vector3(px + 0.12, baseY + 2.43, pz + 1.72),
    new THREE.Vector3(px + 0.14, baseY + 2.28, pz + DAVIT.armReach),
  ]);
  const armInk = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 36, 0.06, 9, false), inkMat);
  armInk.castShadow = false;
  root.add(armInk);
  const arm = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 36, 0.051, 9, false), tealIron);
  arm.castShadow = true;
  arm.receiveShadow = true;
  root.add(arm);
  // brass ferrules + rust patches along the arm
  const armPts = armCurve.getPoints(40);
  for (const f of [0.12, 0.38, 0.64, 0.9]) {
    const p = armCurve.getPointAt(f);
    const t = armCurve.getTangentAt(f);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.014, 6, 14), f === 0.38 || f === 0.9 ? brass : rustDeep);
    band.position.copy(p);
    band.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), t.normalize());
    band.castShadow = false;
    root.add(band);
  }
  rustPatch(root, armPts[13].x + 0.03, armPts[13].y - 0.03, armPts[13].z, 0.038, rust);
  rustPatch(root, armPts[29].x - 0.03, armPts[29].y + 0.02, armPts[29].z, 0.034, rustDeep);

  // gusset sleeve where the arm rises from the pole
  const sleeve = cyl(0.082, 0.078, 0.26, iron, { pos: [px, baseY + 2.12, pz - 0.005], segments: 12, cast: true });
  root.add(sleeve);
  outlineHull(sleeve, { scale: 1.05, color: COLORS.ink });

  // tension stay rod: pole (y 1.72) -> arm mid (z +1.1)
  const stayA = new THREE.Vector3(px, baseY + 1.72, pz);
  const stayB = new THREE.Vector3(px + 0.08, baseY + 2.585, pz + 1.1);
  beam(stayA, stayB, 0.016, ironSoft, root, { edge: true });
  const turnbuckle = cyl(0.03, 0.03, 0.16, rust, {
    pos: stayA.clone().lerp(stayB, 0.42).toArray(),
    segments: 8,
    cast: true,
  });
  turnbuckle.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), stayB.clone().sub(stayA).normalize());
  root.add(turnbuckle);
  // small guide pulley near the pole top
  const guidePos = new THREE.Vector3(px - 0.12, baseY + 1.92, pz + 0.03);
  const guideBracket = box(0.14, 0.03, 0.05, iron, { pos: [px - 0.07, baseY + 1.92, pz + 0.03], cast: true });
  root.add(guideBracket);
  const guideWheel = cyl(0.06, 0.06, 0.03, brass, { pos: guidePos.toArray(), rot: [Math.PI / 2, 0, 0], segments: 14, cast: true });
  root.add(guideWheel);
  const guideHub = cyl(0.018, 0.018, 0.07, iron, { pos: guidePos.toArray(), rot: [Math.PI / 2, 0, 0], segments: 8 });
  root.add(guideHub);

  // tip pulley block
  const tip = armCurve.getPointAt(1);
  const tipGroup = group('davit-tip', root);
  tipGroup.position.copy(tip);
  const tipCheekL = rbox(0.028, 0.26, 0.18, iron, {
    radius: 0.012,
    radiusSegments: 2,
    pos: [-0.066, -0.075, 0.0],
    cast: true,
  });
  const tipCheekR = rbox(0.028, 0.26, 0.18, rust, {
    radius: 0.012,
    radiusSegments: 2,
    pos: [0.066, -0.075, 0.0],
    cast: true,
  });
  addEdges(tipCheekL, EDGE);
  addEdges(tipCheekR, EDGE);
  tipGroup.add(tipCheekL, tipCheekR);
  const sheave = cyl(0.1, 0.1, 0.066, brass, { pos: [0, -0.09, 0], rot: [0, 0, Math.PI / 2], segments: 20, cast: true });
  tipGroup.add(sheave);
  outlineHull(sheave, { scale: 1.06, color: COLORS.ink });
  const sheaveHub = cyl(0.032, 0.032, 0.165, rustDeep, { pos: [0, -0.09, 0], rot: [0, 0, Math.PI / 2], segments: 10 });
  tipGroup.add(sheaveHub);
  // brass axle caps on the cheek plates
  for (const s of [-1, 1]) {
    const capB = cyl(0.026, 0.026, 0.02, metal(COLORS.brassLight, { roughness: 0.3, metalness: 0.8 }), {
      pos: [s * 0.088, -0.09, 0],
      rot: [0, 0, Math.PI / 2],
      segments: 10,
    });
    capB.castShadow = false;
    tipGroup.add(capB);
  }
  const tipBand = torus(0.06, 0.014, rustDeep, { pos: [0, -0.02, 0], rot: [Math.PI / 2, 0, 0], rs: 6, ts: 14 });
  tipGroup.add(tipBand);
  // little hook below the block (holds the cable fair)
  const hook = torus(0.045, 0.014, iron, { pos: [0, -0.225, 0.025], rot: [Math.PI / 2, 0, 0.3], rs: 6, ts: 14, arc: Math.PI * 1.5 });
  tipGroup.add(hook);

  // cable: winch drum -> guide wheel -> along arm -> over tip sheave -> hanging load
  const drumTop = new THREE.Vector3(DAVIT.x - 0.78 - 0.0157, 0.81, DAVIT.z + 0.08 + 0.0256);
  beam(drumTop, [guidePos.x, guidePos.y + 0.045, guidePos.z], 0.011, toon(0x6d7e84), root, { seg: 6, cast: false });
  beam([guidePos.x, guidePos.y + 0.05, guidePos.z + 0.03], [tip.x - 0.02, tip.y + 0.03, tip.z - 0.25], 0.01, toon(0x6d7e84), root, { seg: 6, cast: false });
  beam([tip.x - 0.02, tip.y + 0.03, tip.z - 0.25], [tip.x, tip.y - 0.02, tip.z + 0.03], 0.01, toon(0x6d7e84), root, { seg: 6, cast: false });

  // hanging load (pendulum group pivoting at the sheave underside)
  const pendulum = group('davit-load', tipGroup);
  pendulum.position.set(0, -0.13, 0.02);
  const cableLen = 0.82;
  const cable = cyl(0.011, 0.011, cableLen, toon(0x6d7e84), { pos: [0, -cableLen / 2, 0], segments: 6, cast: true });
  pendulum.add(cable);
  // hook at the end of the cable
  const endHook = torus(0.055, 0.017, steel, { pos: [0, -cableLen - 0.03, 0.01], rot: [0, 0.2, 0.35], rs: 6, ts: 16, arc: Math.PI * 1.55 });
  pendulum.add(endHook);
  // small weathered wooden fish crate in a rope sling
  const crate = group('hanging-crate', pendulum);
  crate.position.set(0, -cableLen - 0.34, 0);
  const wood = toon(0xbd966a);
  const woodDark = toon(COLORS.woodDark);
  const woodLight = toon(COLORS.woodLight);
  const cw = 0.44;
  const ch = 0.34;
  const cd = 0.36;
  const core = rbox(cw - 0.02, ch - 0.02, cd - 0.02, woodDark, { radius: 0.02, radiusSegments: 2, pos: [0, 0, 0], cast: true });
  crate.add(core);
  // slats on the 4 faces
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const yy = -ch / 2 + 0.062 + i * 0.108;
      const front = rbox(cw, 0.088, 0.024, i % 2 ? wood : woodLight, {
        radius: 0.008,
        radiusSegments: 1,
        pos: [0, yy, s * (cd / 2 - 0.004)],
        cast: true,
      });
      addEdges(front, { threshold: 42, color: COLORS.ink, opacity: 0.42 });
      crate.add(front);
      const side = rbox(0.024, 0.088, cd, i % 2 ? woodLight : wood, {
        radius: 0.008,
        radiusSegments: 1,
        pos: [s * (cw / 2 - 0.004), yy, 0],
        cast: true,
      });
      addEdges(side, { threshold: 42, color: COLORS.ink, opacity: 0.42 });
      crate.add(side);
    }
    // corner battens
    for (const sz of [-1, 1]) {
      const bat = box(0.04, ch + 0.02, 0.04, woodDark, { pos: [s * (cw / 2 - 0.01), 0, sz * (cd / 2 - 0.01)], cast: true });
      crate.add(bat);
    }
  }
  // rusty steel straps + a faded label
  for (const sx of [-0.12, 0.12]) {
    const strapF = box(0.026, ch + 0.012, 0.01, rust, { pos: [sx, 0, cd / 2 + 0.01], cast: false });
    const strapB = box(0.026, ch + 0.012, 0.01, rust, { pos: [sx, 0, -cd / 2 - 0.01], cast: false });
    crate.add(strapF, strapB);
  }
  const lbl = texPlane(foamLabelTexture(3), 0.2, 0.137, { pos: [0.07, 0.0, cd / 2 + 0.018] });
  crate.add(lbl);
  // rope sling from hook to crate corners
  const ropeMat = toon(COLORS.rope);
  const hookP = new THREE.Vector3(0, -cableLen + 0.0, 0.01);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      beam(
        [hookP.x, hookP.y - 0.01, hookP.z],
        [sx * cw * 0.42, -cableLen - 0.17, sz * cd * 0.42],
        0.011,
        ropeMat,
        pendulum,
        { seg: 6, cast: false }
      );
    }
  }

  // pendulum animation (gentle; reacts to wind)
  updaters.push((t) => {
    const w = ATMOS.wind || 1;
    pendulum.rotation.x = (0.03 + 0.05 * w) * Math.sin(t * 0.95 * w + 0.4) + 0.014 * Math.sin(t * 2.3 * w);
    pendulum.rotation.z = 0.022 * Math.sin(t * 0.72 * w + 1.7);
    pendulum.rotation.y = 0.12 * Math.sin(t * 0.33 + 0.8);
  });

  return root;
}

// ---------------------------------------------------------------------------
// Hand-cranked winch (placed just beside the davit)
// ---------------------------------------------------------------------------
export function buildWinch(parent) {
  const root = group('hand-winch', parent);
  const wx = DAVIT.x - 0.78; // 3.42
  const wz = DAVIT.z + 0.08; // -6.87
  const g = group('winch-body', root);
  g.position.set(wx, 0, wz);
  g.rotation.y = -0.55; // gear + crank face the default camera (+X/+Z)

  const iron = toon(0x34474f);
  const ironDark = toon(0x27373e);
  const ironSoft = toon(COLORS.ironSoft);
  const rust = toon(COLORS.rust);
  const rustDeep = toon(COLORS.rustDeep);
  const brass = metal(COLORS.brass, { roughness: 0.3, metalness: 0.82 });
  const brassLight = metal(COLORS.brassLight, { roughness: 0.35, metalness: 0.7 });

  // concrete pad + steel bed
  const pad = rbox(0.68, 0.13, 0.56, toon(0xd9dfd8), { radius: 0.03, radiusSegments: 2, pos: [0, 0.065, 0], cast: true });
  g.add(pad);
  addEdges(pad, EDGE);
  const bed = rbox(0.58, 0.045, 0.44, ironDark, { radius: 0.012, radiusSegments: 2, pos: [0, 0.152, 0], cast: true });
  g.add(bed);
  addEdges(bed, EDGE);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const b = cyl(0.022, 0.025, 0.035, metal(0x5b6c72, { roughness: 0.5, metalness: 0.5 }), {
        pos: [sx * 0.25, 0.192, sz * 0.18],
        segments: 6,
      });
      b.castShadow = false;
      g.add(b);
    }
  }
  // side frames (A-shaped plates)
  for (const s of [-1, 1]) {
    const plate = rbox(0.05, 0.5, 0.34, iron, { radius: 0.02, radiusSegments: 2, pos: [s * 0.2, 0.42, 0], cast: true });
    addEdges(plate, EDGE);
    g.add(plate);
    const footFl = rbox(0.12, 0.035, 0.42, ironDark, { radius: 0.012, radiusSegments: 1, pos: [s * 0.24, 0.19, 0], cast: true });
    addEdges(footFl, EDGE);
    g.add(footFl);
    // bearing cap
    const cap = cyl(0.062, 0.062, 0.05, rustDeep, { pos: [s * 0.225, 0.45, 0], rot: [0, 0, Math.PI / 2], segments: 14, cast: true });
    g.add(cap);
    // rust patches
    rustPatch(g, s * 0.228, 0.3, 0.11, 0.04, rust);
    rustPatch(g, s * 0.228, 0.6, -0.1, 0.032, rustDeep);
  }
  // cross tie rods
  for (const [y, z, r] of [
    [0.25, 0.14, 0.018],
    [0.66, -0.12, 0.016],
  ]) {
    const rod = cyl(r, r, 0.42, ironSoft, { pos: [0, y, z], rot: [0, 0, Math.PI / 2], segments: 8, cast: true });
    g.add(rod);
  }

  // rope drum with wound cable
  const drumY = 0.45;
  const drum = cyl(0.115, 0.115, 0.32, toon(0x9a5a40), { pos: [0, drumY, 0], rot: [0, 0, Math.PI / 2], segments: 18, cast: true });
  g.add(drum);
  outlineHull(drum, { scale: 1.045, color: COLORS.ink });
  // flanges
  for (const s of [-1, 1]) {
    const fl = cyl(0.158, 0.158, 0.028, rustDeep, { pos: [s * 0.165, drumY, 0], rot: [0, 0, Math.PI / 2], segments: 20, cast: true });
    g.add(fl);
    addEdges(fl, { threshold: 50, color: COLORS.ink, opacity: 0.45 });
  }
  // wound cable coils
  const cableMat = toon(0x84959a);
  for (let i = 0; i < 7; i++) {
    const cx = -0.105 + i * 0.035;
    const coil = torus(0.128, 0.018, cableMat, { pos: [cx, drumY, 0], rot: [0, Math.PI / 2, 0], rs: 6, ts: 20 });
    coil.castShadow = false;
    g.add(coil);
  }
  // cable leaving the drum upward
  const lead = tube(
    [
      [0.0, drumY + 0.135, 0.02],
      [0.02, drumY + 0.25, 0.05],
      [0.0, drumY + 0.36, 0.03],
    ],
    0.012,
    cableMat,
    { segments: 8, radialSegments: 6, cast: false, parent: g }
  );
  g.add(lead);

  // ---- big rusty ratchet gear on the +X side ----
  const gx = 0.285;
  const gearDisc = cyl(0.195, 0.195, 0.042, rustDeep, { pos: [gx, drumY, 0], rot: [0, 0, Math.PI / 2], segments: 26, cast: true });
  g.add(gearDisc);
  outlineHull(gearDisc, { scale: 1.03, color: COLORS.ink });
  addEdges(gearDisc, { threshold: 50, color: COLORS.ink, opacity: 0.4 });
  // inner recess ring (lighter rusty disc)
  const gearFace = cyl(0.13, 0.13, 0.05, toon(0xc07f55), { pos: [gx + 0.004, drumY, 0], rot: [0, 0, Math.PI / 2], segments: 22, cast: false });
  g.add(gearFace);
  // teeth
  const nTeeth = 16;
  for (let i = 0; i < nTeeth; i++) {
    const a = (i / nTeeth) * TAU;
    const tooth = box(0.05, 0.062, 0.05, rust, {
      pos: [gx, drumY + Math.cos(a) * 0.222, Math.sin(a) * 0.222],
      cast: false,
    });
    tooth.rotation.x = a;
    addEdges(tooth, { threshold: 45, color: COLORS.ink, opacity: 0.42 });
    g.add(tooth);
  }
  // spoke holes (dark discs for depth)
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.3;
    const hole = cyl(0.034, 0.034, 0.055, ironDark, {
      pos: [gx + 0.003, drumY + Math.cos(a) * 0.1, Math.sin(a) * 0.1],
      rot: [0, 0, Math.PI / 2],
      segments: 12,
    });
    hole.castShadow = false;
    g.add(hole);
  }
  // brass hub
  const hub = cyl(0.052, 0.06, 0.07, brass, { pos: [gx + 0.03, drumY, 0], rot: [0, 0, Math.PI / 2], segments: 14, cast: true });
  g.add(hub);
  const hubCap = sphere(0.04, brassLight, { pos: [gx + 0.07, drumY, 0], ws: 12, hs: 8, scale: [0.7, 1, 1] });
  g.add(hubCap);
  // ratchet pawl on top of the gear
  const pawl = rbox(0.04, 0.16, 0.055, ironSoft, {
    radius: 0.014,
    radiusSegments: 2,
    pos: [gx, drumY + 0.265, 0.02],
    rot: [0.35, 0, 0],
    cast: true,
  });
  addEdges(pawl, EDGE);
  g.add(pawl);
  const pawlSpring = cyl(0.022, 0.022, 0.055, brass, { pos: [gx, drumY + 0.26, 0.02], rot: [0, 0, Math.PI / 2], segments: 10 });
  g.add(pawlSpring);

  // ---- crank arm + wooden handle ----
  const crank = group('crank', g);
  crank.position.set(gx + 0.055, drumY, 0);
  crank.rotation.x = -0.72;
  const arm = rbox(0.036, 0.3, 0.06, iron, { radius: 0.014, radiusSegments: 2, pos: [0.0, 0.135, 0], cast: true });
  addEdges(arm, EDGE);
  crank.add(arm);
  const armBoss = cyl(0.05, 0.05, 0.036, rustDeep, { pos: [0, 0, 0], rot: [0, 0, Math.PI / 2], segments: 12, cast: true });
  crank.add(armBoss);
  const handlePin = cyl(0.026, 0.026, 0.16, brass, { pos: [0.085, 0.255, 0], rot: [0, 0, Math.PI / 2], segments: 12, cast: true });
  crank.add(handlePin);
  const handleGrip = cyl(0.036, 0.036, 0.11, toon(0xcfa26a), { pos: [0.11, 0.255, 0], rot: [0, 0, Math.PI / 2], segments: 12, cast: true });
  addEdges(handleGrip, { threshold: 50, color: COLORS.ink, opacity: 0.42 });
  crank.add(handleGrip);
  const knob = sphere(0.044, toon(COLORS.woodDark), { pos: [0.185, 0.255, 0], ws: 10, hs: 8 });
  crank.add(knob);

  // little oil can resting on the pad corner
  const oil = group('oil-can', g);
  oil.position.set(-0.25, 0.13, 0.22);
  const oilBody = cyl(0.045, 0.055, 0.11, metal(COLORS.brass, { roughness: 0.35, metalness: 0.75 }), { pos: [0, 0.055, 0], segments: 12, cast: true });
  oil.add(oilBody);
  const oilSpout = cyl(0.007, 0.016, 0.15, metal(COLORS.brass, { roughness: 0.35, metalness: 0.75 }), { pos: [0.045, 0.15, 0], rot: [0, 0, -0.75], segments: 8 });
  oil.add(oilSpout);

  return root;
}
