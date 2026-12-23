// 潮見港 · 太阳雨 — Seagulls
// A gentle flock of stylized cel-shaded seagulls above the harbor:
//   • 6 gulls circling / gliding in wide varied ellipses (y ≈ 4..11)
//   • 1 gull that periodically swoops low over the front-right water and
//     skims the surface (leaves two small foam rings + a foam patch)
//   • 3 perched gulls (two bollards + UMIKAZE cabin roof) with head turns,
//     wing shuffles and tiny hops
// Everything is self-contained and animated through onUpdate().
//
// Local convention for a gull: forward = +Z, up = +Y, left (+X) wing / right (-X) wing.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { COLORS, BASE, BOLLARDS, BOLLARD } from '../core/constants.js';
import {
  toon,
  flat,
  edgeMaterial,
  outlineHull,
  mulberry32,
  randRange,
  onUpdate,
  clamp,
  smoothstep,
  TAU,
} from '../core/utils.js';

// ---------------------------------------------------------------------------
// Palette & shared materials
// ---------------------------------------------------------------------------
const PAL = {
  white: 0xfdfefb,
  whiteShade: 0xe7f0f2,
  grey: 0xc6d9e2,
  greySoft: 0xafc7d3,
  tip: 0x1b3747,
  beak: 0xffa62b,
  spot: 0xef4f3c,
  eye: 0x12242d,
  foot: 0xff8b3f,
  leg: 0xf39a4f,
};

let _mats = null;
function mats() {
  if (_mats) return _mats;
  _mats = {
    white: toon(PAL.white),
    paint: toon(0xffffff, { vertexColors: true }),
    beak: toon(PAL.beak),
    spot: flat(PAL.spot),
    eye: flat(PAL.eye),
    feet: toon(PAL.foot),
    leg: toon(PAL.leg),
  };
  return _mats;
}

// ---------------------------------------------------------------------------
// Small geometry helpers (prepare → paint → merge into one vertex-colored mesh)
// ---------------------------------------------------------------------------
const _eul = new THREE.Euler();
const _quat = new THREE.Quaternion();
const _m4 = new THREE.Matrix4();
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _col = new THREE.Color();

function paint(geo, hex) {
  _col.set(hex);
  const n = geo.attributes.position.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = _col.r;
    arr[i * 3 + 1] = _col.g;
    arr[i * 3 + 2] = _col.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return geo;
}

/** Clone → non-indexed → normalize attributes → transform → vertex color. */
function prep(geo, color, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  for (const k of Object.keys(g.attributes)) {
    if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
  }
  _eul.set(rot[0], rot[1], rot[2]);
  _quat.setFromEuler(_eul);
  _m4.compose(_vA.set(pos[0], pos[1], pos[2]), _quat, _vB.set(scale[0], scale[1], scale[2]));
  g.applyMatrix4(_m4);
  paint(g, color == null ? 0xffffff : color);
  geo.dispose();
  return g;
}

/** Merge prepared (non-indexed, color-painted) geometries into one. */
function merge(list) {
  const out = mergeGeometries(list, false);
  for (const g of list) g.dispose();
  if (!out) throw new Error('gulls: mergeGeometries failed');
  out.computeBoundingSphere();
  out.computeBoundingBox();
  return out;
}

/**
 * Wing slab: outline given as [span u, chord z] points, extruded to a thin solid.
 * Shape (u, z) → mesh (u*side, y≈0, z). Centered on y = 0.
 */
function slabGeo(pts, side, thickness = 0.034, bevel = 0.011) {
  const shape = new THREE.Shape();
  pts.forEach(([u, z], i) => {
    const x = u * side;
    if (i === 0) shape.moveTo(x, z);
    else shape.lineTo(x, z);
  });
  shape.closePath();
  const depth = Math.max(0.003, thickness - bevel * 2);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    curveSegments: 4,
    steps: 1,
  });
  g.rotateX(Math.PI / 2); // shape y → +Z, extrusion depth → -Y
  g.translate(0, depth / 2, 0);
  return g;
}

/**
 * Feather blade: leaf-shaped slab rooted at (u0, z0), pointing along `ang`
 * (measured from +span toward -chord / backward), rounded tip, slight `bend`.
 */
function bladeGeo({
  L,
  w0,
  w1,
  wt,
  ang = 0,
  u0 = 0,
  z0 = 0,
  side = 1,
  thickness = 0.02,
  bevel = 0.004,
  bend = 0,
  yOff = 0,
}) {
  const ca = Math.cos(ang);
  const sa = Math.sin(ang);
  const P = (x, y) => [(u0 + x * ca + y * sa) * side, z0 - x * sa + y * ca];
  const s = new THREE.Shape();
  s.moveTo(...P(0, -w0 / 2));
  s.lineTo(...P(0, w0 / 2));
  s.quadraticCurveTo(...P(L * 0.34, w0 / 2 + bend * 0.12), ...P(L * 0.7, wt / 2 + bend * 0.49));
  s.quadraticCurveTo(...P(L * 0.96, wt * 0.46 + bend * 0.92), ...P(L, bend));
  s.quadraticCurveTo(...P(L * 0.95, -wt * 0.5 + bend * 0.9), ...P(L * 0.68, -wt / 2 + bend * 0.46));
  s.quadraticCurveTo(...P(L * 0.3, -w1 / 2 + bend * 0.09), ...P(0, -w0 / 2));
  const depth = Math.max(0.0025, thickness - bevel * 2);
  const g = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    curveSegments: 5,
    steps: 1,
  });
  g.rotateX(Math.PI / 2);
  g.translate(0, depth / 2 + yOff, 0);
  return g;
}

// ---------------------------------------------------------------------------
// Wing / body proportions (shared by all gulls)
// ---------------------------------------------------------------------------
const SHOULDER = { x: 0.078, y: 0.062, z: 0.05 };
const INNER_LEN = 0.42; // wrist distance from shoulder
const FOLD = {
  bodyY: 0.27,
  bodyZ: -0.02,
  pitch: 0.72,
  tailLift: 0.5,
  tailNarrow: 0.62,
  wingLift: 0.6,
  headPitch: 0.4,
};

/** Inner wing (grey panel, darker covert band, 4 white trailing feathers). side = +1 / -1. */
function buildInnerWing(side) {
  const parts = [];
  // pale grey main panel
  parts.push(
    prep(
      slabGeo(
        [
          [0.0, 0.165],
          [0.055, 0.198],
          [0.14, 0.205],
          [0.25, 0.196],
          [0.35, 0.183],
          [0.43, 0.158],
          [0.43, -0.075],
          [0.36, -0.108],
          [0.285, -0.125],
          [0.2, -0.14],
          [0.11, -0.15],
          [0.0, -0.16],
        ],
        side,
        0.034,
        0.011
      ),
      PAL.grey
    )
  );
  // slightly deeper coverts panel near the leading edge (raised 8 mm → crisp layered look)
  parts.push(
    prep(
      slabGeo(
        [
          [0.03, 0.165],
          [0.07, 0.181],
          [0.15, 0.187],
          [0.26, 0.179],
          [0.36, 0.167],
          [0.412, 0.148],
          [0.41, 0.112],
          [0.35, 0.132],
          [0.25, 0.146],
          [0.15, 0.153],
          [0.06, 0.15],
          [0.02, 0.13],
        ],
        side,
        0.03,
        0.006
      ),
      PAL.greySoft,
      [0, 0.008, 0]
    )
  );
  // white trailing-edge feathers
  const feathers = [
    { u0: 0.055, z0: -0.085, L: 0.15, ang: 1.16, w0: 0.125, w1: 0.12, wt: 0.072, color: PAL.white },
    { u0: 0.165, z0: -0.072, L: 0.162, ang: 1.21, w0: 0.128, w1: 0.122, wt: 0.072, color: PAL.whiteShade },
    { u0: 0.275, z0: -0.06, L: 0.156, ang: 1.27, w0: 0.118, w1: 0.112, wt: 0.064, color: PAL.white },
    { u0: 0.37, z0: -0.045, L: 0.13, ang: 1.36, w0: 0.09, w1: 0.084, wt: 0.05, color: PAL.whiteShade },
  ];
  for (const f of feathers) {
    parts.push(
      prep(
        bladeGeo({
          ...f,
          side,
          thickness: 0.022,
          bevel: 0.004,
          bend: -0.02,
        }),
        f.color
      )
    );
  }
  return merge(parts);
}

/** Outer wing (grey panel, 2 white feathers, dark-tip base, 3 dark primaries, white mirror). */
function buildOuterWing(side) {
  const parts = [];
  // grey hand panel
  parts.push(
    prep(
      slabGeo(
        [
          [0.0, 0.155],
          [0.06, 0.172],
          [0.14, 0.158],
          [0.21, 0.122],
          [0.275, 0.072],
          [0.305, 0.012],
          [0.28, -0.038],
          [0.22, -0.07],
          [0.14, -0.1],
          [0.07, -0.122],
          [0.0, -0.135],
        ],
        side,
        0.033,
        0.01
      ),
      PAL.grey
    )
  );
  // darker coverts near leading edge
  parts.push(
    prep(
      slabGeo(
        [
          [0.02, 0.145],
          [0.07, 0.158],
          [0.14, 0.146],
          [0.205, 0.112],
          [0.25, 0.078],
          [0.235, 0.045],
          [0.18, 0.076],
          [0.13, 0.1],
          [0.07, 0.106],
          [0.02, 0.096],
        ],
        side,
        0.028,
        0.006
      ),
      PAL.greySoft,
      [0, 0.008, 0]
    )
  );
  // white trailing feathers
  parts.push(
    prep(
      bladeGeo({
        u0: 0.045,
        z0: -0.055,
        L: 0.145,
        ang: 1.26,
        w0: 0.105,
        w1: 0.1,
        wt: 0.058,
        side,
        thickness: 0.022,
        bevel: 0.004,
        bend: -0.018,
      }),
      PAL.white
    )
  );
  parts.push(
    prep(
      bladeGeo({
        u0: 0.14,
        z0: -0.04,
        L: 0.135,
        ang: 1.34,
        w0: 0.098,
        w1: 0.092,
        wt: 0.052,
        side,
        thickness: 0.022,
        bevel: 0.004,
        bend: -0.016,
      }),
      PAL.whiteShade
    )
  );
  // dark tip base
  parts.push(
    prep(
      slabGeo(
        [
          [0.225, 0.102],
          [0.285, 0.062],
          [0.335, 0.022],
          [0.35, -0.018],
          [0.3, -0.05],
          [0.25, -0.07],
          [0.21, -0.062],
        ],
        side,
        0.031,
        0.009
      ),
      PAL.tip
    )
  );
  // dark finger primaries (swept back)
  const fingers = [
    { u0: 0.29, z0: 0.045, L: 0.165, ang: 0.56, w0: 0.078, w1: 0.07, wt: 0.036, bend: -0.008 },
    { u0: 0.275, z0: 0.002, L: 0.158, ang: 0.64, w0: 0.072, w1: 0.064, wt: 0.034, bend: -0.008 },
    { u0: 0.255, z0: -0.038, L: 0.135, ang: 0.73, w0: 0.066, w1: 0.058, wt: 0.03, bend: -0.006 },
  ];
  for (const f of fingers) {
    parts.push(prep(bladeGeo({ ...f, side, thickness: 0.025, bevel: 0.004 }), PAL.tip));
  }
  // white "mirror" spot near the leading primary tip
  parts.push(
    prep(
      bladeGeo({
        u0: 0.352,
        z0: 0.006,
        L: 0.042,
        ang: 0.56,
        w0: 0.034,
        w1: 0.03,
        wt: 0.018,
        side,
        thickness: 0.031,
        bevel: 0.004,
      }),
      PAL.white
    )
  );
  return merge(parts);
}

/** Fanned tail (5 layered white feathers pointing back along -Z, pivot at root). */
function buildTailGeo() {
  const parts = [];
  const defs = [
    { phi: -0.4, L: 0.215, y: -0.011, color: PAL.whiteShade },
    { phi: -0.2, L: 0.235, y: -0.0055, color: PAL.white },
    { phi: 0.0, L: 0.245, y: 0.0, color: PAL.white },
    { phi: 0.2, L: 0.235, y: -0.0055, color: PAL.white },
    { phi: 0.4, L: 0.215, y: -0.011, color: PAL.whiteShade },
  ];
  for (const d of defs) {
    parts.push(
      prep(
        bladeGeo({
          L: d.L,
          w0: 0.06,
          w1: 0.075,
          wt: 0.052,
          ang: Math.PI / 2 - d.phi,
          u0: d.phi * 0.075,
          z0: 0.065,
          side: 1,
          thickness: 0.017,
          bevel: 0.004,
          yOff: d.y,
        }),
        d.color
      )
    );
  }
  return merge(parts);
}

/** Tucked orange legs + webbed feet trailing under the tail (flight, body-rig coords). */
function buildFlightFeetGeo() {
  const parts = [];
  const leg = new THREE.CylinderGeometry(0.0095, 0.008, 0.11, 6);
  const foot = new THREE.ConeGeometry(0.034, 0.085, 6);
  for (const s of [1, -1]) {
    parts.push(prep(leg, PAL.foot, [s * 0.03, -0.07, -0.185], [-(Math.PI / 2 + 0.3), 0, 0]));
    parts.push(
      prep(foot, PAL.foot, [s * 0.03, -0.09, -0.3], [Math.PI / 2 + 0.12, 0, 0], [1.15, 1, 0.3])
    );
  }
  return merge(parts);
}

/** Thin standing legs with little webbed toes (perched, root coords; feet rest at y ≈ 0). */
function buildPerchLegsGeo() {
  const parts = [];
  const leg = new THREE.CylinderGeometry(0.0095, 0.011, 0.31, 6);
  const toe = new THREE.ConeGeometry(0.017, 0.085, 5);
  for (const s of [1, -1]) {
    // leg from hip (inside belly) down to the perch
    parts.push(prep(leg, PAL.leg, [s * 0.045, 0.15, 0.048], [-0.22, 0, 0]));
    // three forward toes fanned from the foot
    const fx = s * 0.045;
    parts.push(prep(toe, PAL.foot, [fx, 0.012, 0.118], [Math.PI / 2, 0, 0], [0.95, 1, 0.6]));
    parts.push(prep(toe, PAL.foot, [fx + 0.026, 0.012, 0.105], [Math.PI / 2, 0.52, 0], [0.9, 1, 0.6]));
    parts.push(prep(toe, PAL.foot, [fx - 0.026, 0.012, 0.105], [Math.PI / 2, -0.52, 0], [0.9, 1, 0.6]));
  }
  return merge(parts);
}

/** Teardrop body (lathe), slightly flattened in Y. Axis along Z, plump chest forward. */
function buildBodyGeo() {
  const prof = [
    [0.004, -0.3],
    [0.026, -0.272],
    [0.052, -0.22],
    [0.08, -0.145],
    [0.101, -0.055],
    [0.113, 0.035],
    [0.111, 0.115],
    [0.096, 0.185],
    [0.073, 0.245],
    [0.054, 0.295],
    [0.04, 0.335],
    [0.0, 0.36],
  ];
  const lathe = new THREE.LatheGeometry(
    prof.map(([r, y]) => new THREE.Vector2(r, y)),
    18
  );
  lathe.rotateX(Math.PI / 2); // lathe axis Y → +Z
  return merge([prep(lathe, null, [0, 0, 0], [0, 0, 0], [1, 0.94, 1])]);
}

function buildHeadGeo() {
  const sph = new THREE.SphereGeometry(0.076, 16, 12);
  return merge([prep(sph, null, [0, 0, 0], [0, 0, 0], [0.92, 0.96, 1.07])]);
}

function buildEyesGeo() {
  const e = new THREE.SphereGeometry(0.0165, 8, 6);
  return merge([
    prep(e.clone(), null, [0.056, 0.038, 0.086]),
    prep(e, null, [-0.056, 0.038, 0.086]),
  ]);
}

function buildBeakGeo() {
  const cone = new THREE.ConeGeometry(0.03, 0.115, 8);
  cone.rotateX(Math.PI / 2); // apex → +Z
  return merge([prep(cone, null, [0, 0, 0], [0, 0, 0], [0.86, 0.8, 1])]);
}

function buildSpotGeo() {
  const s = new THREE.SphereGeometry(0.012, 8, 6);
  return merge([prep(s, null, [0, -0.008, 0.172], [0, 0, 0], [0.7, 1, 1.25])]);
}

// ---------------------------------------------------------------------------
// Shared ink edges (EdgesGeometry cached per geometry + threshold)
// ---------------------------------------------------------------------------
const _edgeGeoCache = new Map();
function attachEdges(mesh, threshold = 36, opacity = 0.52) {
  const geo = mesh.geometry;
  const key = `${geo.uuid}|${threshold}`;
  let eg = _edgeGeoCache.get(key);
  if (eg === undefined) {
    eg = new THREE.EdgesGeometry(geo, threshold);
    _edgeGeoCache.set(key, eg);
  }
  if (!eg.attributes.position || eg.attributes.position.count === 0) return;
  const lines = new THREE.LineSegments(eg, edgeMaterial(COLORS.ink, opacity));
  lines.userData.isEdgeLine = true;
  lines.raycast = () => {};
  lines.castShadow = false;
  lines.receiveShadow = false;
  lines.renderOrder = 1;
  mesh.add(lines);
}

// ---------------------------------------------------------------------------
// Shared geometry assets (built once, reused by every gull)
// ---------------------------------------------------------------------------
let _assets = null;
function assets() {
  if (_assets) return _assets;
  const m = mats();
  _assets = {
    ...m,
    bodyGeo: buildBodyGeo(),
    headGeo: buildHeadGeo(),
    eyesGeo: buildEyesGeo(),
    beakGeo: buildBeakGeo(),
    spotGeo: buildSpotGeo(),
    tailGeo: buildTailGeo(),
    feetFlightGeo: buildFlightFeetGeo(),
    legsGeo: buildPerchLegsGeo(),
    innerL: buildInnerWing(1),
    innerR: buildInnerWing(-1),
    outerL: buildOuterWing(1),
    outerR: buildOuterWing(-1),
  };
  return _assets;
}

// ---------------------------------------------------------------------------
// Gull rig builder
// ---------------------------------------------------------------------------
function buildGull(A) {
  const root = new THREE.Group();
  root.name = 'gull';
  root.rotation.order = 'YXZ';

  const bodyRig = new THREE.Group();
  bodyRig.name = 'bodyRig';
  root.add(bodyRig);

  // body
  const body = new THREE.Mesh(A.bodyGeo, A.white);
  body.castShadow = true;
  body.receiveShadow = false;
  outlineHull(body, { scale: 1.09, color: COLORS.ink });
  bodyRig.add(body);

  // head (pivot at neck base)
  const head = new THREE.Group();
  head.name = 'head';
  head.position.set(0, 0.028, 0.335);
  head.rotation.order = 'YXZ';
  bodyRig.add(head);

  const headMesh = new THREE.Mesh(A.headGeo, A.white);
  headMesh.position.set(0, 0.012, 0.05);
  headMesh.castShadow = true;
  headMesh.receiveShadow = false;
  outlineHull(headMesh, { scale: 1.11, color: COLORS.ink });
  head.add(headMesh);

  const eyes = new THREE.Mesh(A.eyesGeo, A.eye);
  head.add(eyes);

  const beak = new THREE.Mesh(A.beakGeo, A.beak);
  beak.position.set(0, 0.002, 0.148);
  outlineHull(beak, { scale: 1.14, color: COLORS.ink });
  head.add(beak);

  const spot = new THREE.Mesh(A.spotGeo, A.spot);
  head.add(spot);

  // tail (pivot at tail root)
  const tail = new THREE.Group();
  tail.name = 'tail';
  tail.position.set(0, 0, -0.265);
  bodyRig.add(tail);
  const tailMesh = new THREE.Mesh(A.tailGeo, A.paint);
  tailMesh.castShadow = true;
  tailMesh.receiveShadow = false;
  outlineHull(tailMesh, { scale: 1.05, color: COLORS.ink });
  attachEdges(tailMesh, 38, 0.5);
  tail.add(tailMesh);

  // wings: wingRoot (fold lift) → inner (shoulder hinge) → outer (wrist hinge)
  const wings = [];
  for (const s of [1, -1]) {
    const wRoot = new THREE.Group();
    bodyRig.add(wRoot);
    const inner = new THREE.Group();
    inner.position.set(s * SHOULDER.x, SHOULDER.y, SHOULDER.z);
    inner.rotation.order = 'YXZ';
    wRoot.add(inner);
    const innerMesh = new THREE.Mesh(s > 0 ? A.innerL : A.innerR, A.paint);
    innerMesh.castShadow = true;
    innerMesh.receiveShadow = false;
    outlineHull(innerMesh, { scale: 1.045, color: COLORS.ink });
    attachEdges(innerMesh, 38, 0.5);
    inner.add(innerMesh);
    const outer = new THREE.Group();
    outer.position.set(s * INNER_LEN, 0, -0.004);
    inner.add(outer);
    const outerMesh = new THREE.Mesh(s > 0 ? A.outerL : A.outerR, A.paint);
    outerMesh.castShadow = true;
    outerMesh.receiveShadow = false;
    outlineHull(outerMesh, { scale: 1.05, color: COLORS.ink });
    attachEdges(outerMesh, 38, 0.5);
    outer.add(outerMesh);
    wings.push({ side: s, wRoot, inner, outer });
  }

  // tucked feet (flight) & standing legs (perched)
  const feetFlight = new THREE.Mesh(A.feetFlightGeo, A.feet);
  bodyRig.add(feetFlight);
  const legsPerch = new THREE.Mesh(A.legsGeo, A.feet);
  root.add(legsPerch);

  return {
    root,
    bodyRig,
    head,
    tail,
    wings,
    wingL: wings[0],
    wingR: wings[1],
    feetFlight,
    legsPerch,
  };
}

// ---------------------------------------------------------------------------
// Rig poses
// ---------------------------------------------------------------------------
function poseFlight(rig) {
  rig.legsPerch.visible = false;
  rig.feetFlight.visible = true;
  rig.bodyRig.position.set(0, 0, 0);
  rig.bodyRig.rotation.set(0, 0, 0);
  rig.tail.rotation.set(0.05, 0, 0);
  rig.tail.scale.set(1, 1, 1);
  rig.head.rotation.set(0, 0, 0);
  for (const w of rig.wings) {
    const s = w.side;
    w.wRoot.rotation.set(0, 0, 0);
    w.inner.position.set(s * SHOULDER.x, SHOULDER.y, SHOULDER.z);
    w.inner.scale.set(1, 1, 1);
    w.inner.rotation.set(0, 0, 0);
    w.outer.scale.set(1, 1, 1);
    w.outer.rotation.set(0, 0, 0);
  }
}

/** Folded-wing perched pose. `shuffle` in [0,1] flares the wings for a brief ruffle. */
function posePerch(rig, shuffle = 0) {
  rig.legsPerch.visible = true;
  rig.feetFlight.visible = false;
  rig.bodyRig.position.set(0, FOLD.bodyY, FOLD.bodyZ);
  rig.bodyRig.rotation.set(-FOLD.pitch, 0, 0);
  rig.tail.rotation.set(FOLD.tailLift, 0, 0);
  rig.tail.scale.set(FOLD.tailNarrow, 1, 1);
  rig.head.rotation.set(0, 0, 0);
  for (const w of rig.wings) {
    const s = w.side;
    w.wRoot.rotation.set(FOLD.wingLift + s * 0.02 + 0.14 * shuffle, 0, 0);
    w.inner.position.set(s * (SHOULDER.x + 0.016 + 0.035 * shuffle), 0.034, SHOULDER.z - 0.035);
    w.inner.scale.set(0.72, 1, 0.62);
    w.inner.rotation.set(Math.PI / 2 - 0.45 * shuffle, s * (Math.PI / 2 + 0.1 - 0.14 * shuffle), 0);
    w.outer.scale.set(0.64, 1, 0.72);
    w.outer.rotation.set(0, 0, s * (-0.34 - 0.62 * shuffle));
  }
}

// ---------------------------------------------------------------------------
// Flight path definitions
// ---------------------------------------------------------------------------
const _c = new THREE.Vector3(1, 0, 0);

/** Rotated ellipse in XZ with soft vertical wave + gentle bob. */
function circlePos(p, t, out) {
  const th = p.phase + p.dir * p.omega * t;
  const ex = p.rx * Math.cos(th);
  const ez = p.rz * Math.sin(th);
  const c = p._cos;
  const s = p._sin;
  out.set(
    p.cx + ex * c - ez * s,
    p.y + p.ay * Math.sin(th * p.yMul + p.yPh) + p.bob * Math.sin(t * p.bobF + p.bobPh),
    p.cz + ex * s + ez * c
  );
  return out;
}

// 6 circling gulls. Ranges/clearances were authored to stay over the harbour water,
// clear of lamp posts (L0..L4), wires, the lighthouse and the boats.
const CIRCLE_CFG = [
  // C1 — front open-water glider (the "hero" foreground pass)
  {
    cx: 5.6, cz: 4.6, rx: 3.6, rz: 2.8, rot: 0.18, dir: 1, omega: 0.285, phase: 0.2,
    y: 6.4, ay: 0.72, yMul: 1, yPh: 0.2, bob: 0.14, bobF: 0.52,
    dihedral: 0.13, dihedralOuter: 0.06, flapAmp: 0.6, flapFreq: 1.55,
    burstCycle: 8.6, burstDur: 2.6, bankGain: 0.85, bankMax: 0.5, seed: 11,
  },
  // C2 — companion glider, higher and slightly in front-left of C1
  {
    cx: 5.0, cz: 3.6, rx: 2.6, rz: 2.0, rot: 0.12, dir: 1, omega: 0.3, phase: 2.45,
    y: 7.7, ay: 0.5, yMul: 1, yPh: 1.1, bob: 0.12, bobF: 0.47,
    dihedral: 0.15, dihedralOuter: 0.07, flapAmp: 0.55, flapFreq: 1.45,
    burstCycle: 10.5, burstDur: 2.3, bankGain: 0.95, bankMax: 0.5, seed: 23,
  },
  // C3 — big high loop over the berths
  {
    cx: 5.3, cz: 0.2, rx: 4.9, rz: 3.3, rot: -0.18, dir: -1, omega: 0.24, phase: 2.95,
    y: 9.3, ay: 0.7, yMul: 1, yPh: 0.5, bob: 0.15, bobF: 0.4,
    dihedral: 0.11, dihedralOuter: 0.05, flapAmp: 0.62, flapFreq: 1.5,
    burstCycle: 11.5, burstDur: 3.0, bankGain: 1.0, bankMax: 0.55, seed: 37,
  },
  // C4 — breakwater / lighthouse circuit, high above the lamps
  {
    cx: 6.6, cz: -5.4, rx: 3.1, rz: 1.6, rot: 0.1, dir: 1, omega: 0.36, phase: 0.8,
    y: 8.8, ay: 0.6, yMul: 2, yPh: 0.3, bob: 0.12, bobF: 0.5,
    dihedral: 0.14, dihedralOuter: 0.07, flapAmp: 0.58, flapFreq: 1.6,
    burstCycle: 7.8, burstDur: 2.4, bankGain: 0.85, bankMax: 0.55, seed: 41,
  },
  // C5 — low, tighter loop over the open front-right water (below the dive lane)
  {
    cx: 6.25, cz: 4.6, rx: 2.2, rz: 3.1, rot: -0.5, dir: -1, omega: 0.4, phase: 4.0,
    y: 4.5, ay: 0.5, yMul: 1, yPh: 1.7, bob: 0.1, bobF: 0.6,
    dihedral: 0.12, dihedralOuter: 0.06, flapAmp: 0.6, flapFreq: 1.65,
    burstCycle: 9.2, burstDur: 2.8, bankGain: 0.8, bankMax: 0.55, seed: 53,
  },
  // C6 — top-most wide glide, fills the upper sky
  {
    cx: 2.4, cz: -1.2, rx: 3.7, rz: 3.2, rot: 0.32, dir: 1, omega: 0.23, phase: 3.3,
    y: 10.3, ay: 0.75, yMul: 1, yPh: 2.4, bob: 0.15, bobF: 0.37,
    dihedral: 0.16, dihedralOuter: 0.08, flapAmp: 0.66, flapFreq: 1.4,
    burstCycle: 12.0, burstDur: 2.8, bankGain: 1.0, bankMax: 0.55, seed: 67,
  },
];

// Swooper loop (analytic, C1-smooth): a small high circle at the back, then the
// gull peels off to the right, dives down over the front-right water, skims
// (lowest point ≈ 0.59 above water at (9.97, 7.57)), and sweeps back up across the
// front-left to rejoin the high circle. Period 17.5 s.
const SWOOP = {
  period: 17.5,
  off: 0.3, // phase offset (s)
  cx: 8.2, cz: 4.9, rx: 1.9, rz: 1.7, // high-circle footprint
  thC: 0.12 * Math.PI, // ellipse angle at the skim point
  yHigh: 9.35,
  depth: 9.91, // → skim height -0.56
  uC: 0.58, // loop phase of the skim point
  halfW: 0.36, // half-width of the dive/climb window in phase
  bx: 0.0, bz: 2.05, // XZ push outward toward the front-right water
};

// Perched gulls.
// Bollard tops: props_bollards.js builds the cast body up to y = BOLLARD.height (0.682)
// above each bollard's base local y (0 on the quay, 0.14 on the breakwater), with a
// gently domed cap — the gulls sit 8 mm down so their toes hug the dome.
// UMIKAZE: the sportfisher carries a flybridge on its cabin roof (boats.js). The third
// gull rides the teal cap rail on the camera-facing (starboard) side of the flybridge;
// its root transform is composed with the same gentle bob / roll / pitch / sway the
// boats module applies, so it stays glued to the rail.
const BOLLARD_TOP_Y = BOLLARD.height - 0.008;
const UMIKAZE = {
  baseX: 2.62,
  baseZ: -4.35,
  baseYaw: -Math.PI / 2,
  // local flybridge rail (boat frame: +Z bow, +X starboard, y=0 at waterline)
  lx: 0.59, // starboard cap rail centreline (fbHW - 0.03)
  ly: 1.781 + 0.34 + 0.02 + 0.0225 - 0.006, // rail top 2.1635, minus a tiny embed
  lz: 0.68, // between the navy panel and the lifebuoy
  localYaw: 1.224, // facing starboard (+X local → +Z world) and slightly forward
};
// Mirror of boats.js ANIM.umikaze (bob/roll/pitch/yaw sway + soft bump against the quay).
const BOAT_ANIM = {
  bobA: 0.036, bobW: 0.86, rollA: 0.021, rollW: 0.68, pitchA: 0.013, pitchW: 0.96,
  yawA: 0.006, yawW: 0.31, phase: 3.3, swayX: -0.052, swayW: 0.58, swayPhase: 0.9,
};

const PERCH_CFG = [
  {
    name: 'bollard-7',
    x: BOLLARDS[7].x, y: BOLLARDS[7].y + BOLLARD_TOP_Y, z: BOLLARDS[7].z,
    yaw: 0.45, lookYaw: 0.12, hopDir: 1,
    rollAmp: 0.012, pitchAmp: 0.006, rockP: 0.4,
  },
  {
    name: 'bollard-10',
    x: BOLLARDS[10].x, y: BOLLARDS[10].y + BOLLARD_TOP_Y, z: BOLLARDS[10].z,
    yaw: 0.12, lookYaw: 0.2, hopDir: -1,
    rollAmp: 0.014, pitchAmp: 0.006, rockP: 1.9,
  },
  {
    name: 'umikaze-rail',
    attach: UMIKAZE,
    yaw: UMIKAZE.localYaw, lookYaw: -0.08, hopDir: 1,
    rollAmp: 0.014, pitchAmp: 0.007, rockP: 0.9,
  },
];

// ---------------------------------------------------------------------------
// Swoop path helpers
const _swoopLow = new THREE.Vector3();
let _swoopLowReady = false;

function swoopPhase(t) {
  return ((((t + SWOOP.off) / SWOOP.period) % 1) + 1) % 1;
}

/** Point on the swoop loop at loop phase u ∈ [0,1). */
function swoopPosU(u, out) {
  const d = u - SWOOP.uC;
  const q = Math.min(1, Math.abs(d) / SWOOP.halfW);
  const pulse = 0.5 * (1 + Math.cos(Math.PI * q)); // 1 at skim point → 0 at ±halfW
  const th = SWOOP.thC + TAU * d;
  return out.set(
    SWOOP.cx + SWOOP.rx * Math.cos(th) + SWOOP.bx * pulse,
    SWOOP.yHigh - SWOOP.depth * pulse,
    SWOOP.cz + SWOOP.rz * Math.sin(th) + SWOOP.bz * pulse
  );
}

function swoopPos(t, out) {
  return swoopPosU(swoopPhase(t), out);
}

function swoopLowPoint() {
  if (!_swoopLowReady) {
    swoopPosU(SWOOP.uC, _swoopLow);
    _swoopLowReady = true;
  }
  return _swoopLow;
}

// ---------------------------------------------------------------------------
// Flight evaluation (position, orientation, wing pose)
// ---------------------------------------------------------------------------
const _p0 = new THREE.Vector3();
const _p1 = new THREE.Vector3();
const _pm = new THREE.Vector3();

const _passthrough = { k: 0, env: 0 };

/** Burst envelope: 0 while gliding, smooth 3–5 flap burst once per cycle. */
function burstEnv(t, cycle, dur, off, out) {
  const c = (((t + off) % cycle) + cycle) % cycle;
  if (c < dur) {
    const k = c / dur;
    out.k = k;
    out.env = smoothstep(0, 0.16, k) * (1 - smoothstep(0.8, 1, k));
  } else {
    out.k = 0;
    out.env = 0;
  }
  return out;
}

const _H = 0.05;

function integrateFlyer(a, t, posFn) {
  posFn(t, _p0);
  posFn(t + _H, _p1);
  posFn(t - _H, _pm);
  const vx = (_p1.x - _pm.x) / (2 * _H);
  const vy = (_p1.y - _pm.y) / (2 * _H);
  const vz = (_p1.z - _pm.z) / (2 * _H);
  const ax = (_p1.x - 2 * _p0.x + _pm.x) / (_H * _H);
  const az = (_p1.z - 2 * _p0.z + _pm.z) / (_H * _H);
  const h2 = vx * vx + vz * vz;
  a.vx = vx;
  a.vy = vy;
  a.vz = vz;
  a.hSpeed = Math.sqrt(h2);
  a.yaw = Math.atan2(vx, vz);
  a.yawRate = h2 > 1e-6 ? (vz * ax - vx * az) / h2 : 0;
  return _p0;
}

function updateGlider(a, t) {
  const cfg = a.cfg;
  const rig = a.rig;
  const p0 = integrateFlyer(a, t, a.posFn);
  rig.root.position.copy(p0);

  // wings: glide with gentle breathing, occasional slow flap burst
  const b = burstEnv(t, a.burstCycle, a.burstDur, a.burstOff, _passthrough);
  const breath = Math.sin(t * 0.8 + a.breathPh);
  const glide = cfg.dihedral + 0.035 * breath + 0.018 * Math.sin(t * 1.7 + a.breathPh * 2.3);
  const flap = glide + a.flapAmp * b.env * Math.sin(b.k * a.burstDur * a.flapFreq * TAU);
  const outerBend =
    cfg.dihedralOuter +
    0.03 * Math.sin(t * 0.8 + a.breathPh - 0.5) +
    a.flapAmp * 0.55 * b.env * Math.sin(b.k * a.burstDur * a.flapFreq * TAU - 1.05);
  for (const w of rig.wings) {
    w.inner.rotation.z = w.side * flap;
    w.outer.rotation.z = w.side * outerBend;
  }
  // tail & head micro-motion
  rig.tail.rotation.x = 0.05 + 0.03 * Math.sin(t * 0.9 + a.breathPh);
  rig.head.rotation.y = 0.07 * Math.sin(t * 0.6 + a.breathPh * 1.7);

  // bank into turns, pitch from climb rate
  const roll = clamp(-a.yawRate * cfg.bankGain, -cfg.bankMax, cfg.bankMax) + 0.03 * Math.sin(t * 0.9 + a.breathPh);
  const pitchUp = Math.atan2(a.vy, Math.max(0.05, a.hSpeed));
  const pitch = -pitchUp - 0.045 - 0.025 * b.env * Math.sin(b.k * a.burstDur * a.flapFreq * TAU + 1.1);
  rig.root.rotation.set(pitch, a.yaw, roll);
}

function updateSwooper(a, t, step) {
  const rig = a.rig;
  const p0 = integrateFlyer(a, t, a.posFn);
  rig.root.position.copy(p0);

  const vy = a.vy;
  const diveK = smoothstep(0.35, 1.6, -vy);
  const climbK = smoothstep(0.22, 1.1, vy);
  const b = burstEnv(t, 3.6, 1.55, a.burstOff, _passthrough);
  const highK = smoothstep(4.2, 6.2, p0.y) * (1 - diveK);
  const climbPh = t * TAU * 2.05 + 0.4;
  const burstPh = b.k * 1.55 * TAU * 1.6;
  const flap =
    0.15 -
    0.24 * diveK +
    0.05 * climbK +
    0.58 * climbK * Math.sin(climbPh) +
    0.46 * b.env * highK * Math.sin(burstPh);
  const outerBend =
    0.1 -
    0.46 * diveK +
    0.04 * climbK +
    0.24 * climbK * Math.sin(climbPh - 1.0) +
    0.26 * b.env * highK * Math.sin(burstPh - 1.0);
  for (const w of rig.wings) {
    w.inner.rotation.z = w.side * flap;
    w.outer.rotation.z = w.side * outerBend;
  }
  rig.tail.rotation.x = 0.05 + 0.12 * diveK - 0.04 * climbK;
  rig.head.rotation.y = 0.06 * Math.sin(t * 0.6 + 1.3);

  const roll =
    clamp(-a.yawRate * 0.85, -1.08, 1.08) + 0.025 * Math.sin(t * 1.4 + 0.7);
  const pitchUp = Math.atan2(vy, Math.max(0.05, a.hSpeed));
  const pitch = clamp(-pitchUp, -1.05, 0.95) - 0.04;
  rig.root.rotation.set(pitch, a.yaw, roll);

  // foam rings when crossing the lowest (skim) point
  const p = a.phase(t);
  if (a.prevP !== null) {
    const uL = a.uLow;
    const crossed =
      a.prevP <= p ? a.prevP < uL && p >= uL : uL > a.prevP || uL <= p;
    if (crossed) a.triggerRings();
  }
  a.prevP = p;
  a.updateRings(step);
}

const _bPos = new THREE.Vector3();
const _bQuat = new THREE.Quaternion();
const _eulYXZ = new THREE.Euler(0, 0, 0, 'YXZ');
const _qLocal = new THREE.Quaternion();
const _vLocal = new THREE.Vector3();

/** Boat frame (position + quaternion) for a boat-attached perch, mirroring boats.js. */
function boatFrame(t, att) {
  const a = BOAT_ANIM;
  const bob =
    Math.sin(t * a.bobW + a.phase) * a.bobA +
    Math.sin(t * a.bobW * 1.73 + a.phase * 2.1 + 0.6) * a.bobA * 0.28;
  const roll =
    Math.sin(t * a.rollW + a.phase * 1.3) * a.rollA +
    Math.sin(t * a.rollW * 0.57 + 1.0 + a.phase) * a.rollA * 0.32;
  const pitch =
    Math.sin(t * a.pitchW + a.phase * 0.7) * a.pitchA +
    Math.sin(t * a.pitchW * 1.6 + 0.3) * a.pitchA * 0.25;
  const yawSway = Math.sin(t * a.yawW + a.phase * 1.7) * a.yawA;
  const th = t * a.swayW + a.swayPhase;
  const bump = 0.5 - 0.5 * Math.cos(th);
  const lx = a.swayX * bump;
  const lz = Math.sin(th * 0.5 + 1.0) * 0.012;
  const cy = Math.cos(att.baseYaw);
  const sy = Math.sin(att.baseYaw);
  _bPos.set(
    att.baseX + lx * cy + lz * sy,
    BASE.waterY + bob,
    att.baseZ - lx * sy + lz * cy
  );
  _bQuat.setFromEuler(_eulYXZ.set(pitch, att.baseYaw + yawSway, roll));
  return _bQuat;
}

function updatePerched(a, t, step) {
  const rig = a.rig;
  const cfg = a.cfg;

  // periodic wing shuffle + tiny hop
  const c = (((t + a.shufOff) % a.shufCycle) + a.shufCycle) % a.shufCycle;
  let shuf = 0;
  let hop = 0;
  if (c < a.shufDur) {
    const k = c / a.shufDur;
    shuf = Math.pow(Math.sin(Math.PI * k), 2);
    if (k < 0.5) hop = Math.sin(Math.PI * (k / 0.5));
  }

  posePerch(rig, shuf);

  // root transform: perched point + hop (boat-attached gull inherits the boat frame)
  const wiggle = 0.05 * Math.sin(t * 0.37 + a.headP2) + 0.1 * hop * cfg.hopDir;
  if (cfg.attach) {
    const att = cfg.attach;
    boatFrame(t, att);
    _vLocal.set(att.lx, att.ly + hop * 0.035, att.lz).applyQuaternion(_bQuat).add(_bPos);
    rig.root.position.copy(_vLocal);
    rig.root.quaternion
      .copy(_bQuat)
      .multiply(
        _qLocal.setFromEuler(
          _eulYXZ.set(
            cfg.pitchAmp * Math.sin(t * 0.83 + cfg.rockP),
            cfg.yaw + wiggle,
            cfg.rollAmp * Math.sin(t * 1.05 + cfg.rockP + 0.7)
          )
        )
      );
  } else {
    rig.root.position.set(cfg.x, cfg.y + hop * 0.035, cfg.z);
    rig.root.rotation.set(
      cfg.pitchAmp * Math.sin(t * 0.83 + cfg.rockP),
      cfg.yaw + wiggle,
      cfg.rollAmp * Math.sin(t * 1.05 + cfg.rockP + 0.7)
    );
  }

  // head: linger on look-left / look-right targets with pauses, gentle tilt
  const hy =
    cfg.lookYaw +
    0.5 * Math.tanh(2.4 * Math.sin(t * a.headF1 + a.headP1)) +
    0.22 * Math.sin(t * a.headF2 + a.headP2);
  const hp = 0.1 * Math.sin(t * a.headF3 + a.headP3) + 0.06 * Math.tanh(2 * Math.sin(t * 0.31 + a.headP1));
  const hr = 0.1 * Math.sin(t * 0.45 + a.headP2);
  rig.head.rotation.set(FOLD.headPitch + hp, clamp(hy, -0.85, 0.85), hr);

  // tail & body breathing
  rig.tail.rotation.x = FOLD.tailLift + 0.07 * Math.sin(t * 0.9 + a.headP3) + 0.12 * shuf;
  rig.bodyRig.rotation.x = -FOLD.pitch + 0.03 * Math.sin(t * 0.7 + a.headP1) - 0.05 * shuf;
  rig.bodyRig.position.y = FOLD.bodyY + 0.012 * shuf;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------
export function createGulls() {
  const group = new THREE.Group();
  group.name = 'gulls';

  const A = assets();
  const rng = mulberry32(20260417);
  const flyers = [];
  const perchers = [];
  const swoopers = [];

  // --- 6 circling / gliding gulls -----------------------------------------
  for (const cfg of CIRCLE_CFG) {
    const rig = buildGull(A);
    group.add(rig.root);
    poseFlight(rig);
    const c = {
      ...cfg,
      _cos: Math.cos(cfg.rot),
      _sin: Math.sin(cfg.rot),
      burstOff: rng() * cfg.burstCycle,
      breathPh: rng() * TAU,
    };
    c.bobPh = rng() * TAU;
    const agent = {
      kind: 'glider',
      rig,
      cfg: c,
      posFn: (t, out) => circlePos(c, t, out),
      burstCycle: cfg.burstCycle,
      burstDur: cfg.burstDur,
      burstOff: c.burstOff,
      flapAmp: cfg.flapAmp,
      flapFreq: cfg.flapFreq,
      breathPh: c.breathPh,
      vx: 0, vy: 0, vz: 0, hSpeed: 1, yaw: 0, yawRate: 0,
    };
    flyers.push(agent);
  }

  // --- 1 swooping gull + foam ring / splash effect ------------------------
  swoopLowPoint();
  const swoopRig = buildGull(A);
  group.add(swoopRig.root);
  poseFlight(swoopRig);

  const foamMat = () =>
    new THREE.MeshBasicMaterial({
      color: 0xf4fffb,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    });

  const ringGeo = new THREE.RingGeometry(0.8, 1.0, 40);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMatA = foamMat();
  const ringMatB = foamMat();
  const ringA = new THREE.Mesh(ringGeo, ringMatA);
  const ringB = new THREE.Mesh(ringGeo, ringMatB);
  const splashGeo = new THREE.CircleGeometry(1, 22);
  splashGeo.rotateX(-Math.PI / 2);
  const splashMat = foamMat();
  const splash = new THREE.Mesh(splashGeo, splashMat);
  ringA.name = 'gull-foam-ring';
  ringB.name = 'gull-foam-ring';
  splash.name = 'gull-foam-splash';
  for (const m of [ringA, ringB, splash]) {
    m.visible = false;
    m.renderOrder = 4;
    m.frustumCulled = false;
    group.add(m);
  }
  const WATER_RING_Y = BASE.waterY + 0.06;
  const fx = {
    rings: [
      { mesh: ringA, mat: ringMatA, age: 99, life: 2.1, delay: 0, s0: 0.36, s1: 1.95, op: 0.85 },
      { mesh: ringB, mat: ringMatB, age: 99, life: 1.9, delay: 0.22, s0: 0.28, s1: 1.35, op: 0.7 },
    ],
    splash: { mesh: splash, mat: splashMat, age: 99, life: 1.0 },
    trigger() {
      const lp = _swoopLow;
      for (let i = 0; i < this.rings.length; i++) {
        const r = this.rings[i];
        r.age = 0;
        r.mesh.position.set(lp.x, WATER_RING_Y + i * 0.004, lp.z);
      }
      this.splash.age = 0;
      this.splash.mesh.position.set(lp.x, WATER_RING_Y + 0.006, lp.z);
    },
    update(step) {
      for (const r of this.rings) {
        if (r.age > 90) {
          r.mesh.visible = false;
          continue;
        }
        r.age += step;
        const k = (r.age - r.delay) / r.life;
        if (k < 0 || k > 1) {
          r.mesh.visible = false;
          continue;
        }
        const e = 1 - Math.pow(1 - k, 3);
        const s = r.s0 + (r.s1 - r.s0) * e;
        r.mesh.visible = true;
        r.mesh.scale.set(s, 1, s);
        r.mat.opacity = r.op * Math.pow(1 - k, 1.6) * smoothstep(0, 0.07, k);
      }
      const sp = this.splash;
      if (sp.age <= 90) {
        sp.age += step;
        const k = sp.age / sp.life;
        if (k <= 1) {
          const pop = 1 - Math.pow(1 - Math.min(1, k / 0.22), 2);
          const shrink = 1 - smoothstep(0.35, 1, k);
          const sx = 0.62 * (0.35 + 0.65 * pop) * (0.3 + 0.7 * shrink);
          const sz = 0.3 * (0.35 + 0.65 * pop) * (0.3 + 0.7 * shrink);
          sp.mesh.visible = true;
          sp.mesh.scale.set(sx, 1, sz);
          sp.mat.opacity = 0.9 * (1 - smoothstep(0.25, 1, k));
        } else {
          sp.mesh.visible = false;
        }
      }
    },
  };

  const swoopAgent = {
    kind: 'swooper',
    rig: swoopRig,
    burstOff: 0.4,
    posFn: swoopPos,
    phase: swoopPhase,
    prevP: null,
    uLow: SWOOP.uC,
    triggerRings: () => fx.trigger(),
    updateRings: (step) => fx.update(step),
    vx: 0, vy: 0, vz: 0, hSpeed: 1, yaw: 0, yawRate: 0,
  };
  swoopers.push(swoopAgent);

  // --- 3 perched gulls ------------------------------------------------------
  for (const cfg of PERCH_CFG) {
    const rig = buildGull(A);
    rig.root.name = `gull-${cfg.name}`;
    group.add(rig.root);
    posePerch(rig, 0);
    const shufCycle = randRange(rng, 6.5, 10.5);
    const agent = {
      kind: 'perched',
      rig,
      cfg,
      shufCycle,
      shufDur: randRange(rng, 0.95, 1.3),
      shufOff: rng() * shufCycle,
      headF1: randRange(rng, 0.42, 0.6),
      headP1: rng() * TAU,
      headF2: randRange(rng, 0.23, 0.37),
      headP2: rng() * TAU,
      headF3: randRange(rng, 0.55, 0.8),
      headP3: rng() * TAU,
    };
    perchers.push(agent);
  }

  // --- animation -----------------------------------------------------------
  let simT = 0;
  function update(step) {
    for (const a of flyers) updateGlider(a, simT);
    for (const a of swoopers) updateSwooper(a, simT, step);
    for (const a of perchers) updatePerched(a, simT, step);
    simT += step;
  }
  // initial pose (step 0 so ring timers stay idle)
  update(0);

  onUpdate((t, dt) => {
    const step = clamp(typeof dt === 'number' ? dt : 0.016, 0, 0.05);
    update(step);
  });

  return group;
}
