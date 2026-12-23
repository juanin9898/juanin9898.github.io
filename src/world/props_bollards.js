// 潮見港 · cast-iron mooring bollards + numbered quay buoys
import * as THREE from 'three';
import { COLORS, BOLLARDS, BOLLARD } from '../core/constants.js';
import {
  toon,
  metal,
  box,
  cyl,
  sphere,
  torus,
  group,
  addEdges,
  outlineHull,
  setShadows,
  texPlane,
  TAU,
} from '../core/utils.js';
import { buoyDecalTexture } from './props_textures.js';

// ---------------------------------------------------------------------------
// shared bollard geometry (dimensions match BOLLARD: height .68, cap .21, waist ~.15)
// ---------------------------------------------------------------------------
let _bol = null;
function bollardParts() {
  if (_bol) return _bol;
  // base flange + main cast body in one lathe profile (radius, height)
  const flangeProfile = [
    [0.0, 0.0],
    [0.238, 0.0],
    [0.238, 0.03],
    [0.222, 0.046],
    [0.2, 0.046],
    [0.0, 0.046],
  ];
  const bodyProfile = [
    [0.0, 0.04],
    [0.214, 0.04],
    [0.212, 0.062],
    [0.182, 0.076],
    [0.166, 0.096],
    [0.164, 0.135],
    [0.157, 0.19],
    [0.151, 0.24],
    [0.146, 0.285],
    [BOLLARD.wrapRadius - 0.022, BOLLARD.wrapY], // 0.143 @ 0.33 — leaves room for the thick boat ropes
    [0.145, 0.385],
    [0.149, 0.43],
    [0.158, 0.462],
    [0.184, 0.492],
    [0.203, 0.512],
    [BOLLARD.capRadius, 0.534],
    [BOLLARD.capRadius, 0.586],
    [0.196, 0.62],
    [0.166, 0.652],
    [0.112, 0.672],
    [0.052, 0.68],
    [0.0, 0.682],
  ];
  const flangeGeo = new THREE.LatheGeometry(flangeProfile.map((p) => new THREE.Vector2(p[0], p[1])), 22);
  const bodyGeo = new THREE.LatheGeometry(bodyProfile.map((p) => new THREE.Vector2(p[0], p[1])), 22);
  const boltGeo = new THREE.CylinderGeometry(0.026, 0.03, 0.026, 6);
  const ringGeo = new THREE.TorusGeometry(0.2, 0.012, 8, 26);
  _bol = { flangeGeo, bodyGeo, boltGeo, ringGeo, bodyProfile };
  return _bol;
}

function buildBollard(rng, index, b) {
  const g = group(`bollard-${index}`);
  const parts = bollardParts();
  const y = b.y || 0;
  const iron = toon(0x2a3b44);
  const ironDark = toon(0x22323a);

  const body = new THREE.Mesh(parts.bodyGeo, iron);
  body.name = 'bollard-body';
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  addEdges(body, { threshold: 38, color: COLORS.ink, opacity: 0.5 });
  outlineHull(body, { scale: 1.016, color: COLORS.ink });

  const flange = new THREE.Mesh(parts.flangeGeo, ironDark);
  flange.name = 'bollard-flange';
  flange.castShadow = true;
  flange.receiveShadow = true;
  g.add(flange);
  addEdges(flange, { threshold: 40, color: COLORS.ink, opacity: 0.55 });
  outlineHull(flange, { scale: 1.022, color: COLORS.ink });

  // subtle warm brass collar ring at the shoulder of the cap
  const ring = new THREE.Mesh(parts.ringGeo, metal(COLORS.brass, { roughness: 0.3, metalness: 0.82 }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.5;
  ring.name = 'bollard-brass-ring';
  g.add(ring);

  // thin brass wear band at the cap lip (warm highlight)
  const lip = torus(BOLLARD.capRadius - 0.004, 0.008, metal(COLORS.brassLight, { roughness: 0.36, metalness: 0.7 }), {
    pos: [0, 0.604, 0],
    rot: [Math.PI / 2, 0, 0],
    segments: 22,
    rs: 6,
  });
  lip.castShadow = false;
  g.add(lip);

  // rust / peeling accents (kept off the rope waist band 0.26..0.44)
  const rustMat = toon(COLORS.rust);
  const rustDeepMat = toon(COLORS.rustDeep);
  const peelMat = toon(0x627780);
  // approximate cast-body radius at height y (for hugging decals/patches)
  const rAt = (y) => {
    const pr = parts.bodyProfile;
    for (let i = 1; i < pr.length; i++) {
      if (y <= pr[i][1]) {
        const t = (y - pr[i - 1][1]) / Math.max(1e-5, pr[i][1] - pr[i - 1][1]);
        return pr[i - 1][0] + (pr[i][0] - pr[i - 1][0]) * t;
      }
    }
    return 0.05;
  };
  const spots = [];
  const nRust = 2 + Math.floor(rng() * 2);
  for (let i = 0; i < nRust; i++) {
    // only low (0.075..0.2) or high shoulder (0.44..0.58) — keeps the rope-wrapped waist clean
    const high = rng() < 0.45;
    const yy = high ? 0.44 + rng() * 0.135 : 0.075 + rng() * 0.12;
    const r = rAt(yy) - 0.004;
    spots.push({ yy, r, a: rng() * TAU, s: 0.02 + rng() * 0.018, mat: rng() < 0.6 ? rustMat : rustDeepMat });
  }
  // peeling paint fleck on the cap shoulder
  {
    const yy = 0.545 + rng() * 0.03;
    spots.push({ yy, r: rAt(yy) - 0.004, a: rng() * TAU, s: 0.022, mat: peelMat });
  }
  for (const sp of spots) {
    const patch = sphere(1, sp.mat, {
      pos: [Math.cos(sp.a) * sp.r, sp.yy, Math.sin(sp.a) * sp.r],
      scale: [sp.s * 0.7, sp.s * 1.15, sp.s * 1.5],
      ws: 8,
      hs: 6,
    });
    patch.rotation.y = -sp.a;
    patch.castShadow = false;
    patch.receiveShadow = true;
    g.add(patch);
  }
  // tiny barnacle / rust crumb at base
  for (let i = 0; i < 2; i++) {
    const a = rng() * TAU;
    const crumb = sphere(0.018 + rng() * 0.014, toon(rng() < 0.5 ? COLORS.barnacle : COLORS.rustDeep), {
      pos: [Math.cos(a) * 0.205, 0.052, Math.sin(a) * 0.205],
      scale: [1, 0.6, 1],
      ws: 7,
      hs: 5,
    });
    crumb.castShadow = false;
    g.add(crumb);
  }

  g.position.set(b.x, y, b.z);
  g.rotation.y = rng() * TAU;
  return g;
}

export function buildBollards(parent, rng) {
  const root = group('bollards', parent);
  const list = [];
  for (let i = 0; i < BOLLARDS.length; i++) {
    const g = buildBollard(rng, i, BOLLARDS[i]);
    root.add(g);
    list.push(g);
  }
  // 6 hex bolts per flange, batched into one InstancedMesh (72 bolts -> 1 draw call)
  const parts = bollardParts();
  const NB = 6;
  const bolts = new THREE.InstancedMesh(parts.boltGeo, metal(0x4b5c63, { roughness: 0.5, metalness: 0.5 }), BOLLARDS.length * NB);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  let k = 0;
  for (const g of list) {
    const yaw = g.rotation.y;
    for (let i = 0; i < NB; i++) {
      const a = (i / NB) * TAU + 0.3;
      const lx = Math.cos(a) * 0.185;
      const lz = Math.sin(a) * 0.185;
      // rotate the local bolt position by the bollard yaw
      const wx = lx * Math.cos(yaw) + lz * Math.sin(yaw);
      const wz = -lx * Math.sin(yaw) + lz * Math.cos(yaw);
      v.set(g.position.x + wx, g.position.y + 0.058, g.position.z + wz);
      e.set(0, yaw + a, 0);
      q.setFromEuler(e);
      m.compose(v, q, one);
      bolts.setMatrixAt(k++, m);
    }
  }
  bolts.instanceMatrix.needsUpdate = true;
  bolts.castShadow = false;
  bolts.receiveShadow = true;
  bolts.name = 'bollard-bolts';
  root.add(bolts);
  return root;
}

// ---------------------------------------------------------------------------
// Old fishing buoys with faded number stencils (quay clutter)
// ---------------------------------------------------------------------------
function makeBuoy(opts) {
  const {
    color = 0xf28a5f,
    band = 0xfff0d4,
    num = '17',
    inkCss = '#1f4c5c',
    scale = 1,
    ropeColor = COLORS.rope,
  } = opts;
  const rx = 0.205;
  const ry = 0.26;
  const rz = 0.205;
  const g = group(`buoy-${num}`);

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.34,
    metalness: 0.04,
    clearcoat: 0.55,
    clearcoatRoughness: 0.25,
  });
  const body = sphere(1, bodyMat, { ws: 26, hs: 18, scale: [rx, ry, rz] });
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  outlineHull(body, { color: COLORS.ink });

  // painted equator bands (local frame is centred on the ellipsoid)
  const bandMat = toon(band);
  for (const yy of [-0.088, 0.088]) {
    const rr = rx * Math.sqrt(Math.max(0.05, 1 - (yy / ry) ** 2));
    const b = torus(rr + 0.002, 0.0135, bandMat, { pos: [0, yy, 0], rot: [Math.PI / 2, 0, 0], rs: 6, ts: 26 });
    b.castShadow = false;
    g.add(b);
  }
  // top lug + rusty eye bolt
  const lugMat = toon(new THREE.Color(color).multiplyScalar(0.84).getHex());
  const lug = cyl(0.06, 0.07, 0.08, lugMat, { pos: [0, ry + 0.034, 0], segments: 14 });
  lug.castShadow = true;
  outlineHull(lug, { scale: 1.06, color: COLORS.ink });
  g.add(lug);
  const eye = torus(0.048, 0.015, metal(COLORS.rustDeep, { roughness: 0.7, metalness: 0.45 }), {
    pos: [0, ry + 0.125, 0],
    rot: [0, 0.5, 0],
    rs: 7,
    ts: 16,
  });
  eye.castShadow = true;
  g.add(eye);

  // rope harness loop hugging the shoulder + loose tail
  const loop = torus(rx * 0.9, 0.019, toon(ropeColor), {
    pos: [0, 0.155, 0],
    rot: [Math.PI / 2 + 0.3, 0.2, 0],
    rs: 7,
    ts: 22,
  });
  loop.castShadow = false;
  g.add(loop);
  const loop2 = torus(rx * 0.62, 0.017, toon(ropeColor), {
    pos: [0.115, 0.1, 0.09],
    rot: [0.35, 1.1, 0.25],
    rs: 6,
    ts: 18,
    arc: Math.PI * 1.3,
  });
  loop2.castShadow = false;
  g.add(loop2);

  // distressed number decal facing local +Z
  const decal = texPlane(buoyDecalTexture(num, inkCss), 0.215, 0.215, {
    pos: [0, 0.022, rz + 0.007],
    transparent: true,
    alphaTest: 0.1,
    depthWrite: false,
  });
  decal.renderOrder = 2;
  g.add(decal);

  // a few wet droplets
  const dropMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4fdff,
    roughness: 0.04,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.85,
    emissive: 0x9fd6dd,
    emissiveIntensity: 0.25,
  });
  const dropGeo = new THREE.SphereGeometry(1, 7, 5);
  const drops = [
    [-0.085, 0.19, 0.125, 0.014],
    [0.105, 0.17, 0.105, 0.011],
    [-0.135, 0.03, 0.14, 0.01],
    [0.07, 0.215, 0.1, 0.009],
  ];
  for (const [dx, dy, dz, s] of drops) {
    const d = new THREE.Mesh(dropGeo, dropMat);
    d.position.set(dx, dy, dz);
    d.scale.set(s, s * 0.8, s * 1.25);
    d.castShadow = false;
    g.add(d);
  }
  g.scale.setScalar(scale);
  return g;
}

export function buildBuoys(parent) {
  const root = group('quay-buoys', parent);

  // ground support height for a tilted ellipsoid (rotation.x = |tilt|, local +Z toward viewer)
  const tiltedH = (tilt, sc) => Math.sqrt((0.26 * Math.cos(tilt)) ** 2 + (0.205 * Math.sin(tilt)) ** 2) * sc;

  // 1) faded orange 「17」 lying on its back near the warehouse corner
  const t1 = 1.22;
  const b1 = makeBuoy({ color: 0xf0855c, band: 0xfff0d4, num: '17', inkCss: '#22505f', scale: 1.08, ropeColor: COLORS.ropeLight });
  b1.position.set(-6.36, tiltedH(t1, 1.08) + 0.004, -0.3);
  b1.rotation.set(-t1, 0.5, 0, 'YXZ');
  root.add(b1);

  // 2) faded teal 「08」 sitting by the net rack / waiting-room side
  const b2 = makeBuoy({ color: 0x4d9fa1, band: 0xf4ead0, num: '08', inkCss: '#204a58', scale: 1.14, ropeColor: COLORS.rope });
  b2.position.set(-7.98, 0.26 * 1.14, 1.5);
  b2.rotation.set(0.04, 0.62, -0.06, 'YXZ');
  root.add(b2);

  // 3) cream 「32」 resting tilted beside it
  const t3 = 1.12;
  const b3 = makeBuoy({ color: 0xf0e3c1, band: 0xef8a62, num: '32', inkCss: '#23566a', scale: 0.96, ropeColor: COLORS.netTeal });
  b3.position.set(-8.12, tiltedH(t3, 0.96) + 0.004, 0.98);
  b3.rotation.set(-t3, -0.42, 0, 'YXZ');
  root.add(b3);

  // 4) small coral 「52」 tucked next to the teal buoy
  const b4 = makeBuoy({ color: 0xee9a72, band: 0xfff3dc, num: '52', inkCss: '#22505f', scale: 0.8, ropeColor: COLORS.ropeLight });
  b4.position.set(-7.58, 0.26 * 0.8, 0.98);
  b4.rotation.set(-0.1, 0.25, 0.08, 'YXZ');
  root.add(b4);

  setShadows(root, true, true);
  return root;
}
