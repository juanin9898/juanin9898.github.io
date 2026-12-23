// 潮見港 · weathered harbor signboard, wall plates, windsock, nobori flags & pennant bunting
import * as THREE from 'three';
import { COLORS, WINDSOCK, ATMOS } from '../core/constants.js';
import {
  toon,
  toonRamp,
  flat,
  metal,
  rbox,
  box,
  cyl,
  sphere,
  cone,
  torus,
  group,
  addEdges,
  outlineHull,
  texPlane,
  tube,
  mulberry32,
  lerp,
  clamp,
  TAU,
} from '../core/utils.js';
import { signMainTexture, noboriTexture } from './props_textures.js';

const EDGE = { threshold: 38, color: COLORS.ink, opacity: 0.52 };

// ---------------------------------------------------------------------------
// Main weathered harbor sign 「潮見港」 + 注意 落水, at the quay edge between steps & slipway
// ---------------------------------------------------------------------------
export function buildSignboards(parent) {
  const root = group('signboards', parent);

  // ---------------- main sign ----------------
  const g = group('main-sign', root);
  g.position.set(-1.64, 0, 9.72);
  g.rotation.y = Math.PI / 2 - 0.22; // faces +X (slightly toward the default camera)
  const rng = mulberry32(8102);
  const postMat = toon(0xc9b998);
  const postDark = toon(0x9c8665);
  const frameMat = toon(0xd7cbb0);
  const backing = toon(0xe6dcc4);

  // concrete footings + bolts
  for (const s of [-1, 1]) {
    const foot = rbox(0.2, 0.1, 0.2, toon(0xd2d9d2), { radius: 0.025, radiusSegments: 2, pos: [s * 0.48, 0.05, 0], cast: true });
    addEdges(foot, EDGE);
    g.add(foot);
    for (const bx of [-0.06, 0.06]) {
      const bolt = cyl(0.016, 0.018, 0.03, metal(0x5b6c72, { roughness: 0.55, metalness: 0.5 }), { pos: [s * 0.48 + bx, 0.108, 0.065], segments: 6 });
      bolt.castShadow = false;
      g.add(bolt);
    }
    // ring of barnacles + rust at the post foot
    for (let i = 0; i < 5; i++) {
      const a = -0.5 + i * 0.45;
      const b = sphere(0.022 + rng() * 0.014, toon(i % 2 ? COLORS.barnacle : COLORS.rustDeep), {
        pos: [s * 0.48 + Math.sin(a) * 0.068, 0.115 + rng() * 0.07, Math.cos(a) * 0.062],
        scale: [1, 0.75, 1],
        ws: 6,
        hs: 4,
      });
      b.castShadow = false;
      g.add(b);
    }
    // posts
    const post = rbox(0.085, 2.04, 0.085, postMat, { radius: 0.016, radiusSegments: 2, pos: [s * 0.48, 1.1, 0], cast: true });
    addEdges(post, EDGE);
    g.add(post);
    outlineHull(post, { scale: 1.02, color: COLORS.ink });
    // weathered foot band + metal strap
    const band = rbox(0.098, 0.3, 0.098, postDark, { radius: 0.014, radiusSegments: 2, pos: [s * 0.48, 0.24, 0], cast: false });
    g.add(band);
    const strap = rbox(0.104, 0.045, 0.104, metal(COLORS.rust, { roughness: 0.7, metalness: 0.4 }), { radius: 0.012, radiusSegments: 1, pos: [s * 0.48, 0.52, 0], cast: false });
    addEdges(strap, { threshold: 45, color: COLORS.ink, opacity: 0.45 });
    g.add(strap);
    // cap
    const cap = rbox(0.12, 0.045, 0.12, postDark, { radius: 0.018, radiusSegments: 2, pos: [s * 0.48, 2.125, 0], cast: true });
    addEdges(cap, EDGE);
    g.add(cap);
    const knob = sphere(0.045, toon(COLORS.rustDeep), { pos: [s * 0.48, 2.175, 0], ws: 10, hs: 7, scale: [1, 0.75, 1] });
    knob.castShadow = true;
    outlineHull(knob, { scale: 1.1, color: COLORS.ink });
    g.add(knob);
    // rust streak blobs on the post
    for (const ry of [0.72, 1.0]) {
      const rb = sphere(0.03, toon(rng() < 0.5 ? COLORS.rust : COLORS.rustDeep), {
        pos: [s * 0.48 + (rng() - 0.5) * 0.05, ry, 0.044],
        scale: [0.8, 1.6 + rng() * 1.4, 0.4],
        ws: 6,
        hs: 5,
      });
      rb.castShadow = false;
      g.add(rb);
    }
    // small diagonal corner bracket under the board
    const brk = box(0.035, 0.2, 0.035, postDark, { pos: [s * 0.48, 0.86, 0.025], cast: false });
    g.add(brk);
  }

  // backing battens & board slab
  for (const y of [1.08, 1.8]) {
    const bat = box(1.28, 0.06, 0.035, postDark, { pos: [0, y, 0.032], cast: true });
    addEdges(bat, { threshold: 45, color: COLORS.ink, opacity: 0.45 });
    g.add(bat);
  }
  const slab = rbox(1.42, 0.95, 0.038, backing, { radius: 0.012, radiusSegments: 2, pos: [0, 1.425, 0.066], cast: true });
  addEdges(slab, EDGE);
  g.add(slab);
  // painted face
  const face = texPlane(signMainTexture(), 1.42, 0.95, { pos: [0, 1.425, 0.0885] });
  face.name = 'sign-face-shiomi';
  g.add(face);

  // weathered frame rails around the board
  const rail = (w, h, x, y) => {
    const r = rbox(w, h, 0.06, frameMat, { radius: 0.014, radiusSegments: 2, pos: [x, y, 0.074], cast: true });
    addEdges(r, EDGE);
    g.add(r);
    return r;
  };
  rail(1.5, 0.052, 0, 1.92);
  rail(1.5, 0.052, 0, 0.93);
  rail(0.052, 0.98, -0.724, 1.425);
  rail(0.052, 0.98, 0.724, 1.425);
  // rust / peeling bits on the frame
  for (const [rx, ry, rs] of [
    [-0.56, 1.918, 0.026],
    [0.72, 1.18, 0.03],
    [-0.724, 1.62, 0.024],
    [0.36, 0.93, 0.028],
    [0.72, 1.9, 0.022],
  ]) {
    const rp = sphere(rs, toon(rng() < 0.5 ? COLORS.rust : COLORS.rustDeep), {
      pos: [rx, ry, 0.098],
      scale: [1.5 + rng(), 0.7 + rng() * 0.6, 0.4],
      ws: 6,
      hs: 5,
    });
    rp.castShadow = false;
    g.add(rp);
  }
  // corner nail heads
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const nail = cyl(0.015, 0.015, 0.016, metal(0x5c6d73, { roughness: 0.5, metalness: 0.5 }), {
        pos: [sx * 0.69, 1.425 + sy * 0.455, 0.106],
        rot: [Math.PI / 2, 0, 0],
        segments: 8,
      });
      nail.castShadow = false;
      g.add(nail);
    }
  }

  return root;
}

// ---------------------------------------------------------------------------
// Windsock on a pole standing on a small rock footing off the breakwater root
// ---------------------------------------------------------------------------
export function buildWindsock(parent, updaters) {
  const root = group('windsock', parent);
  const px = WINDSOCK.x;
  const pz = WINDSOCK.z;
  const H = WINDSOCK.h;
  const rng = mulberry32(6061);

  const stone = toon(COLORS.stone);
  const stoneDark = toon(COLORS.stoneDark);

  // rock / concrete islet footing (WINDSOCK sits just off the quay in the water)
  const footProfile = [
    [0.5, -1.56],
    [0.49, -1.34],
    [0.43, -1.08],
    [0.38, -0.8],
    [0.33, -0.52],
    [0.28, -0.24],
    [0.24, 0.0],
    [0.0, 0.02],
  ];
  const footGeo = new THREE.LatheGeometry(footProfile.map((p) => new THREE.Vector2(p[0], p[1])), 20);
  const foot = new THREE.Mesh(footGeo, stone);
  foot.position.set(px, 0, pz);
  foot.castShadow = true;
  foot.receiveShadow = true;
  root.add(foot);
  addEdges(foot, { threshold: 34, color: COLORS.ink, opacity: 0.45 });
  outlineHull(foot, { scale: 1.018, color: COLORS.ink });
  // boulders hugging the islet
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + 0.4;
    const rr = 0.34 + rng() * 0.08;
    const b = sphere(0.15 + rng() * 0.07, i % 2 ? stoneDark : stone, {
      pos: [px + Math.cos(a) * rr, -0.34 - rng() * 0.2, pz + Math.sin(a) * rr],
      scale: [1.05, 0.72, 0.95],
      ws: 10,
      hs: 7,
    });
    b.castShadow = true;
    outlineHull(b, { scale: 1.07, color: COLORS.ink });
    root.add(b);
  }
  // concrete pedestal collar
  const collar = cyl(0.13, 0.17, 0.26, toon(0xd3dad3), { pos: [px, 0.13, pz], segments: 14, cast: true });
  root.add(collar);
  addEdges(collar, EDGE);
  outlineHull(collar, { scale: 1.04, color: COLORS.ink });

  // tall slim pole (white with faded orange banding)
  const poleMat = toon(0xeef0e7);
  const pole = cyl(0.028, 0.046, H - 0.1, poleMat, { pos: [px, 0.1 + (H - 0.1) / 2, pz], segments: 12, cast: true });
  root.add(pole);
  addEdges(pole, { threshold: 50, color: COLORS.ink, opacity: 0.42 });
  outlineHull(pole, { scale: 1.045, color: COLORS.ink });
  for (const [y, h, c] of [
    [0.55, 0.22, COLORS.orange],
    [1.55, 0.3, COLORS.orange],
    [2.7, 0.24, COLORS.orange],
    [3.6, 0.34, COLORS.tealPaint],
  ]) {
    const pr = 0.046 - ((y - 0.1) / (H - 0.1)) * 0.018 + 0.0045;
    const band = cyl(pr + 0.0015, pr + 0.0015, h, toon(c), { pos: [px, y, pz], segments: 12, cast: false });
    band.userData.noEdge = true;
    root.add(band);
  }
  // little climbing pegs near the base
  for (let i = 0; i < 4; i++) {
    const s = i % 2 ? 1 : -1;
    const peg = cyl(0.011, 0.011, 0.13, metal(0x9aa9ac, { roughness: 0.4, metalness: 0.6 }), {
      pos: [px + s * 0.075, 0.5 + i * 0.24, pz],
      rot: [0, 0, Math.PI / 2],
      segments: 6,
    });
    peg.castShadow = false;
    root.add(peg);
  }
  // finial
  const finBall = sphere(0.07, metal(COLORS.brass, { roughness: 0.3, metalness: 0.8 }), { pos: [px, H + 0.04, pz], ws: 12, hs: 8 });
  finBall.castShadow = true;
  outlineHull(finBall, { scale: 1.1, color: COLORS.ink });
  root.add(finBall);
  const finTip = cone(0.018, 0.1, metal(COLORS.brass, { roughness: 0.3, metalness: 0.8 }), { pos: [px, H + 0.15, pz], segments: 8 });
  root.add(finTip);

  // swivel collar
  const swivel = cyl(0.05, 0.05, 0.09, metal(0x8fa1a6, { roughness: 0.35, metalness: 0.65 }), { pos: [px, H - 0.24, pz], segments: 12 });
  root.add(swivel);

  // sock root: local +X points downwind (wind toward +X/+Z)
  const sockRoot = group('windsock-head', root);
  sockRoot.position.set(px, H - 0.2, pz);
  sockRoot.rotation.y = -Math.atan2(0.42, 0.9); // local +X -> (0.9, 0, 0.42)
  sockRoot.rotation.z = 0.06; // slightly skewed swivel

  const hoopInk = torus(0.225, 0.025, flat(COLORS.ink), { pos: [0.02, 0, 0], rot: [0, Math.PI / 2, 0], rs: 6, ts: 26 });
  sockRoot.add(hoopInk);
  const hoop = torus(0.225, 0.017, metal(0xdfe8e9, { roughness: 0.3, metalness: 0.65 }), { pos: [0.02, 0, 0], rot: [0, Math.PI / 2, 0], rs: 6, ts: 26 });
  hoop.castShadow = true;
  sockRoot.add(hoop);
  // hoop struts back to the swivel
  const armBack = cyl(0.022, 0.026, 0.22, toon(0x9fb0b3), { pos: [-0.1, 0.01, 0], rot: [0, 0, Math.PI / 2], segments: 8 });
  sockRoot.add(armBack);
  for (const a of [0.4, Math.PI / 2 + 0.3, Math.PI - 0.3, Math.PI * 1.5 - 0.2]) {
    const p = new THREE.Vector3(0.0, Math.cos(a) * 0.22, Math.sin(a) * 0.22);
    const dir = p.clone().sub(new THREE.Vector3(-0.14, 0, 0));
    const len = dir.length();
    const strut = cyl(0.009, 0.009, len, metal(0x9fb0b3, { roughness: 0.4, metalness: 0.6 }), { segments: 6 });
    strut.position.copy(p).addScaledVector(dir, -0.5);
    strut.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    sockRoot.add(strut);
  }

  // ---------------- tapered striped sock (animated mesh) ----------------
  const NSEG = 18;
  const NRAD = 12;
  const L = 1.55;
  const cols = NRAD + 1;
  const nV = (NSEG + 1) * cols;
  const pos = new Float32Array(nV * 3);
  const col = new Float32Array(nV * 3);
  const idx = [];
  const bands = [0xff7b4d, 0xfbf5e8, 0xff7b4d, 0xfbf5e8, 0xff7b4d].map((c) => new THREE.Color(c));
  const darkC = new THREE.Color(0x6c93a0);
  for (let i = 0; i <= NSEG; i++) {
    const t = i / NSEG;
    const band = Math.min(bands.length - 1, Math.floor(t * bands.length));
    for (let j = 0; j <= NRAD; j++) {
      const a = (j / NRAD) * TAU;
      const k = i * cols + j;
      // pre-fill so the bounding sphere is sane
      pos[k * 3] = t * L;
      pos[k * 3 + 1] = Math.cos(a) * 0.2;
      pos[k * 3 + 2] = Math.sin(a) * 0.2;
      // vertex colour: stripes + soft shading on the underside
      const cc = bands[band].clone().lerp(darkC, Math.cos(a) > 0 ? 0.0 : 0.16 * -Math.cos(a));
      col[k * 3] = cc.r;
      col[k * 3 + 1] = cc.g;
      col[k * 3 + 2] = cc.b;
    }
  }
  for (let i = 0; i < NSEG; i++) {
    for (let j = 0; j < NRAD; j++) {
      const a = i * cols + j;
      const b = a + 1;
      const c = a + cols;
      const d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const sockGeo = new THREE.BufferGeometry();
  sockGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  sockGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  sockGeo.setIndex(idx);
  sockGeo.computeVertexNormals();
  sockGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(L * 0.5, -0.15, 0), 1.4);
  const sockMat = new THREE.MeshToonMaterial({
    vertexColors: true,
    gradientMap: toonRamp(),
    side: THREE.DoubleSide,
    color: 0xffffff,
  });
  const sock = new THREE.Mesh(sockGeo, sockMat);
  sock.name = 'windsock-fabric';
  sock.castShadow = true;
  sock.receiveShadow = false;
  sockRoot.add(sock);
  // trailing thong at the tail (follows the animated tail ring)
  const tailCord = cyl(0.006, 0.006, 0.14, toon(0xf6e7c8), { pos: [L + 0.06, 0, 0], segments: 5, cast: false });
  tailCord.name = 'dyn-tailcord';
  sockRoot.add(tailCord);

  const posAttr = sockGeo.attributes.position;
  const centers = new Float32Array((NSEG + 1) * 3);
  const radii = new Float32Array(NSEG + 1);
  updaters.push((t) => {
    const w = ATMOS.wind || 1;
    // wind angle from horizontal: stronger wind -> straighter
    const windAng = lerp(0.56, 0.04, clamp((w - 0.72) / 0.56, 0, 1));
    const step = L / NSEG;
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (let i = 0; i <= NSEG; i++) {
      const tt = i / NSEG;
      centers[i * 3] = cx;
      centers[i * 3 + 1] = cy;
      centers[i * 3 + 2] = cz;
      radii[i] = 0.215 * (1 - 0.47 * tt) + 0.012 * Math.sin(tt * Math.PI);
      const tt2 = Math.min(1, tt + 0.5 / NSEG);
      const droop = windAng + 0.24 * Math.pow(tt2, 1.7) + (0.07 * Math.sin(tt2 * 5.2 - t * 3.1 * w) + 0.03 * Math.sin(tt2 * 9.5 - t * 4.9 * w + 0.8)) * tt2;
      const lat = (0.075 * Math.sin(tt2 * 4.1 - t * 2.5 * w) + 0.035 * Math.sin(tt2 * 7.3 - t * 4.2 * w + 1.6)) * tt2;
      cx += step * Math.cos(droop) * 0.985;
      cy -= step * Math.sin(droop);
      cz += (lat - cz) * (0.35 * tt2 + 0.12);
    }
    for (let i = 0; i <= NSEG; i++) {
      const c0x = centers[i * 3];
      const c0y = centers[i * 3 + 1];
      const c0z = centers[i * 3 + 2];
      const rr = radii[i];
      // local droop angle for foreshortening the vertical axis
      const i2 = Math.min(NSEG, i + 1);
      const i1 = Math.max(0, i - 1);
      const dx = centers[i2 * 3] - centers[i1 * 3];
      const dy = centers[i2 * 3 + 1] - centers[i1 * 3 + 1];
      const cosA = clamp(dx / (Math.hypot(dx, dy) || 1), 0.25, 1);
      for (let j = 0; j <= NRAD; j++) {
        const a = (j / NRAD) * TAU;
        const k = i * cols + j;
        posAttr.setXYZ(k, c0x, c0y + Math.cos(a) * rr * cosA, c0z + Math.sin(a) * rr);
      }
    }
    posAttr.needsUpdate = true;
    sockGeo.computeVertexNormals();
    // trailing cord dangles from the tail ring centre
    const tx = centers[NSEG * 3];
    const ty = centers[NSEG * 3 + 1];
    const tz = centers[NSEG * 3 + 2];
    const ta = Math.atan2(centers[NSEG * 3 + 1] - centers[(NSEG - 1) * 3 + 1], centers[NSEG * 3] - centers[(NSEG - 1) * 3]);
    tailCord.position.set(tx + Math.cos(ta) * 0.07, ty + Math.sin(ta) * 0.07 - 0.012, tz + 0.012 * Math.sin(t * 2.4 * w));
    tailCord.rotation.set(0, 0, ta + 0.25 * Math.sin(t * 3.1 * w));
  });

  return root;
}

// ---------------------------------------------------------------------------
// Pennant bunting + two nobori banners
// ---------------------------------------------------------------------------
function makePoleBase(g, x, z, footW = 0.2) {
  const foot = rbox(footW, 0.08, footW, toon(0xd3dad3), { radius: 0.02, radiusSegments: 2, pos: [x, 0.04, z], cast: true });
  addEdges(foot, EDGE);
  g.add(foot);
}

function buildBunting(root, updaters, rng) {
  const g = group('bunting', root);
  const A = new THREE.Vector3(-8.32, 2.62, 3.42); // pole head
  const B = new THREE.Vector3(-8.36, 2.47, 5.5); // waiting-room eave gutter clamp (bracket at z = 5.5)
  const wood = toon(0xdcc8a0);
  const woodDark = toon(0xb2956b);

  // short wooden pole near the waiting-room corner
  makePoleBase(g, A.x, A.z, 0.19);
  const pole = cyl(0.024, 0.034, 2.64, wood, { pos: [A.x, 1.4, A.z], segments: 10, cast: true });
  g.add(pole);
  addEdges(pole, { threshold: 50, color: COLORS.ink, opacity: 0.45 });
  outlineHull(pole, { scale: 1.05, color: COLORS.ink });
  for (const y of [0.6, 1.15, 1.7, 2.2]) {
    const knot = torus(0.031 - y * 0.004, 0.006, woodDark, { pos: [A.x, y, A.z], rot: [Math.PI / 2, 0, 0], rs: 5, ts: 10 });
    knot.castShadow = false;
    g.add(knot);
  }
  const fin = sphere(0.05, metal(COLORS.brass, { roughness: 0.32, metalness: 0.78 }), { pos: [A.x, 2.74, A.z], ws: 10, hs: 7 });
  g.add(fin);
  outlineHull(fin, { scale: 1.1, color: COLORS.ink });
  // rope wraps near the top
  for (let i = 0; i < 3; i++) {
    const wrap = torus(0.031, 0.009, toon(COLORS.ropeLight), { pos: [A.x, 2.56 + i * 0.022, A.z], rot: [Math.PI / 2, 0, 0], rs: 5, ts: 10 });
    wrap.castShadow = false;
    g.add(wrap);
  }
  // rope hitched around the waiting-room eave gutter (gutter runs along Z at x=-8.355, y=2.39)
  for (const dz of [-0.035, 0.035]) {
    const wrap = torus(0.058, 0.011, toon(0xeadfc6), { pos: [-8.356, 2.392, B.z + dz], rot: [0, Math.PI / 2, 0], rs: 6, ts: 14 });
    wrap.castShadow = false;
    g.add(wrap);
  }
  const knotB = sphere(0.024, toon(0xeadfc6), { pos: [-8.345, B.y + 0.01, B.z], ws: 8, hs: 6 });
  g.add(knotB);

  // sagging rope
  const sag = 0.17;
  const ropeFn = (t) => new THREE.Vector3(lerp(A.x, B.x, t), lerp(A.y, B.y, t) - sag * 4 * t * (1 - t), lerp(A.z, B.z, t));
  const pts = [];
  for (let i = 0; i <= 20; i++) pts.push(ropeFn(i / 20));
  const rope = tube(pts, 0.0085, toon(0xf0e4cc), { segments: 28, radialSegments: 5, cast: false, parent: g });
  rope.name = 'bunting-rope';

  // triangular pennants
  const cols = [0xff8d6e, 0xffd348, 0x4fa9a6, 0xf6f1e0, 0x3d8fd2, 0xffd348, 0xff6c4b, 0x86c992, 0xf6f1e0, 0x4fa9a6, 0xffd348, 0xff8d6e];
  const nP = 12;
  const triGeo = (() => {
    const geo = new THREE.BufferGeometry();
    const w = 0.12;
    const h = 0.19;
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-w / 2, 0, 0, w / 2, 0, 0, 0, -h, 0], 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0.5, 0], 2));
    geo.setIndex([0, 2, 1]);
    geo.computeVertexNormals();
    return geo;
  })();
  const inkTriGeo = (() => {
    const geo = new THREE.BufferGeometry();
    const w = 0.132;
    const h = 0.2;
    geo.setAttribute('position', new THREE.Float32BufferAttribute([-w / 2, 0.006, -0.004, w / 2, 0.006, -0.004, 0, -h, -0.004], 3));
    geo.setIndex([0, 1, 2]);
    return geo;
  })();
  const inkMat = flat(COLORS.ink);
  const pennants = [];
  for (let i = 0; i < nP; i++) {
    const t = (i + 0.75) / (nP + 0.5);
    const p = ropeFn(t);
    const p2 = ropeFn(Math.min(1, t + 0.02));
    const tan = p2.sub(p);
    const yaw = -Math.atan2(tan.z, tan.x);
    const pivot = group('pennant', g);
    pivot.position.copy(p);
    pivot.rotation.order = 'YXZ';
    pivot.rotation.y = yaw;
    const mat = toon(cols[i % cols.length], { side: THREE.DoubleSide });
    const ink = new THREE.Mesh(inkTriGeo, inkMat);
    ink.position.z = 0.0;
    ink.userData.noEdge = true;
    pivot.add(ink);
    const tri = new THREE.Mesh(triGeo, mat);
    tri.castShadow = true;
    tri.receiveShadow = false;
    tri.position.z = 0.004;
    pivot.add(tri);
    const triBack = new THREE.Mesh(triGeo, mat);
    triBack.position.z = -0.004;
    triBack.castShadow = false;
    triBack.userData.noEdge = true;
    pivot.add(triBack);
    g.add(pivot);
    pennants.push({ pivot, phase: rng() * TAU, speed: 1.6 + rng() * 0.6 });
  }
  updaters.push((t) => {
    const w = ATMOS.wind || 1;
    for (const pn of pennants) {
      pn.pivot.rotation.x = 0.24 + (0.18 + 0.34 * w) * Math.sin(t * pn.speed * (0.7 + 0.3 * w) + pn.phase) + 0.1 * Math.sin(t * 3.9 * w + pn.phase * 1.7);
      pn.pivot.rotation.z = 0.05 * Math.sin(t * 1.3 * w + pn.phase);
    }
  });
  return g;
}

function buildNobori(root, updaters, opts) {
  const { x, z, yaw, poleH = 2.25, kind = 'tairyo', seed = 1 } = opts;
  const rng = mulberry32(seed * 53 + 11);
  const g = group(`nobori-${kind}`, root);
  g.position.set(x, 0, z);
  g.rotation.y = yaw;
  const wood = toon(0xdcc8a0);
  const woodDark = toon(0xb2956b);

  makePoleBase(g, 0, 0, 0.22);
  const pole = cyl(0.026, 0.036, poleH, wood, { pos: [0, poleH / 2 + 0.075, 0], segments: 10, cast: true });
  addEdges(pole, { threshold: 50, color: COLORS.ink, opacity: 0.45 });
  outlineHull(pole, { scale: 1.05, color: COLORS.ink });
  g.add(pole);
  for (const y of [0.55, 1.0, 1.45, 1.9]) {
    const knot = torus(0.033 - y * 0.004, 0.006, woodDark, { pos: [0, y + 0.04, 0], rot: [Math.PI / 2, 0, 0], rs: 5, ts: 10 });
    knot.castShadow = false;
    g.add(knot);
  }
  const fin = sphere(0.05, kind === 'tairyo' ? toon(COLORS.coral) : toon(COLORS.cream), { pos: [0, poleH + 0.07, 0], ws: 10, hs: 7 });
  outlineHull(fin, { scale: 1.12, color: COLORS.ink });
  g.add(fin);
  // rope lashings holding the horizontal arm
  const armY = poleH - 0.08;
  for (let i = 0; i < 3; i++) {
    const wrap = torus(0.034, 0.009, toon(COLORS.rope), { pos: [0, armY - 0.035 + i * 0.026, 0], rot: [Math.PI / 2, 0, 0], rs: 5, ts: 10 });
    wrap.castShadow = false;
    g.add(wrap);
  }
  // horizontal arm
  const armLen = 0.44;
  const arm = cyl(0.013, 0.016, armLen, woodDark, { pos: [armLen / 2 - 0.03, armY, 0], rot: [0, 0, Math.PI / 2], segments: 8, cast: true });
  outlineHull(arm, { scale: 1.08, color: COLORS.ink });
  g.add(arm);
  const armTip = sphere(0.024, woodDark, { pos: [armLen - 0.03, armY, 0], ws: 8, hs: 6 });
  g.add(armTip);

  // cloth (subdivided, animated)
  const FW = 0.38;
  const FH = 1.18;
  const sx = 7;
  const sy = 16;
  const geo = new THREE.PlaneGeometry(FW, FH, sx, sy);
  geo.translate(0.045 + FW / 2, armY - 0.04 - FH / 2, 0);
  const basePos = geo.attributes.position.array.slice();
  const tex = noboriTexture(kind);
  const mat = new THREE.MeshToonMaterial({
    map: tex,
    gradientMap: toonRamp(),
    side: THREE.DoubleSide,
    color: 0xffffff,
  });
  const cloth = new THREE.Mesh(geo, mat);
  cloth.name = `nobori-cloth-${kind}`;
  cloth.castShadow = true;
  cloth.receiveShadow = false;
  g.add(cloth);
  // ink loops on sleeve top & bottom
  for (const [yy, w] of [
    [armY - 0.035, 0.035],
    [armY - 0.04 - FH - 0.004, 0.02],
  ]) {
    const bar = box(w, 0.018, 0.024, woodDark, { pos: [0.045 + w / 2, yy, 0], cast: false });
    g.add(bar);
  }
  // small tie cords from arm to cloth
  for (const cx of [0.06, 0.24, 0.4]) {
    const loop = torus(0.022, 0.006, toon(0xf4ecd8), { pos: [cx, armY - 0.018, 0], rot: [0, 0.0, 0], rs: 5, ts: 8 });
    loop.castShadow = false;
    g.add(loop);
  }

  const posAttr = geo.attributes.position;
  const phase = rng() * TAU;
  updaters.push((t) => {
    const w = ATMOS.wind || 1;
    const amp = 0.04 + 0.075 * w;
    const k1 = 2.3 * (0.75 + 0.25 * w);
    for (let i = 0; i < basePos.length / 3; i++) {
      const bx = basePos[i * 3];
      const by = basePos[i * 3 + 1];
      const u = clamp((bx - 0.045) / FW, 0, 1); // 0 at pole, 1 free edge
      const v = clamp((armY - 0.04 - by) / FH, 0, 1); // 0 top, 1 bottom
      const free = Math.pow(u, 1.15) * (0.35 + 0.65 * Math.pow(v, 0.6));
      const wave = Math.sin(u * 4.6 + v * 3.4 - t * 3.0 * k1 + phase) * 0.7 + Math.sin(u * 8.2 - v * 5.1 - t * 4.4 * k1 + phase * 1.7 + 0.8) * 0.3;
      const z = amp * free * wave + 0.02 * Math.sin(u * 2.0 - t * 1.2 * w + phase) * u;
      const x = bx - 0.035 * u * Math.abs(wave) * free - 0.012 * u * free * (0.6 + 0.4 * Math.sin(t * 1.7 * k1 + phase));
      const y = by + 0.02 * free * Math.sin(t * 2.2 * k1 + u * 3.0 + phase) - 0.018 * u * Math.abs(wave) * free * 0.4;
      posAttr.setXYZ(i, x, y, z);
    }
    posAttr.needsUpdate = true;
    geo.computeVertexNormals();
  });
  return g;
}

export function buildFlags(parent, updaters) {
  const root = group('flags', parent);
  const rng = mulberry32(5151);
  buildBunting(root, updaters, rng);
  // 「大漁」 banner by the waiting room's front corner
  buildNobori(root, updaters, { x: -8.3, z: 7.62, yaw: 0.32, poleH: 2.22, kind: 'tairyo', seed: 1 });
  // 「安全航海」 banner at the breakwater root / back arm
  buildNobori(root, updaters, { x: 4.58, z: -7.92, yaw: 0.24, poleH: 2.4, kind: 'anko', seed: 2 });
  return root;
}
