// 潮見港 · landing nets & buckets by the waiting room, coiled rope, crab pots, red stool
import * as THREE from 'three';
import { COLORS } from '../core/constants.js';
import {
  toon,
  toonRamp,
  metal,
  flat,
  rbox,
  box,
  cyl,
  sphere,
  torus,
  lathe,
  group,
  addEdges,
  outlineHull,
  texPlane,
  tube,
  lerp,
  TAU,
} from '../core/utils.js';
import { netTexture, foamLabelTexture } from './props_textures.js';

const EDGE = { threshold: 36, color: COLORS.ink, opacity: 0.5 };

function netBagMaterial(main, dark, light, seed, repeatX, repeatY) {
  const t = netTexture(main, dark, light, seed).clone();
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.needsUpdate = true;
  return new THREE.MeshToonMaterial({
    map: t,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    gradientMap: toonRamp(),
    color: 0xffffff,
  });
}

// ---------------------------------------------------------------------------
// Round landing net, pole along local +Y, hoop in XY plane, bag toward -Z
// ---------------------------------------------------------------------------
function makeLandingNet(opts = {}) {
  const { poleLen = 1.55, hoopR = 0.2, frameColor = COLORS.tealPaint, seed = 31, bagDepth = 0.24 } = opts;
  const g = group('landing-net');
  const wood = toon(0xe2cfa3);
  const woodDark = toon(0xb99a6b);
  const teal = toon(frameColor);
  const inkMat = flat(COLORS.ink);

  // bamboo pole with nodes
  const pole = cyl(0.019, 0.025, poleLen, wood, { pos: [0, poleLen / 2, 0], segments: 10 });
  pole.castShadow = true;
  addEdges(pole, { threshold: 55, color: COLORS.ink, opacity: 0.5 });
  g.add(pole);
  const nodes = 5;
  for (let i = 1; i <= nodes; i++) {
    const y = (i / (nodes + 0.5)) * poleLen;
    const r = lerp(0.025, 0.019, y / poleLen) + 0.004;
    const ring = torus(r, 0.0055, woodDark, { pos: [0, y, 0], rot: [Math.PI / 2, 0, 0], rs: 5, ts: 10 });
    ring.castShadow = false;
    g.add(ring);
  }
  // grip wrap at the bottom
  const grip = cyl(0.027, 0.028, 0.2, toon(COLORS.tealDeep), { pos: [0, 0.11, 0], segments: 10 });
  grip.castShadow = true;
  g.add(grip);
  for (let i = 0; i < 4; i++) {
    const wr = torus(0.0285, 0.005, toon(i % 2 ? COLORS.ropeLight : COLORS.cream), { pos: [0, 0.03 + i * 0.05, 0], rot: [Math.PI / 2, 0, 0], rs: 5, ts: 10 });
    wr.castShadow = false;
    g.add(wr);
  }
  // butt cap
  const cap = sphere(0.028, woodDark, { pos: [0, 0.002, 0], ws: 8, hs: 6, scale: [1, 0.6, 1] });
  g.add(cap);

  // hoop centre
  const cy = poleLen + hoopR - 0.015;
  // ink outline torus + teal frame torus
  const inkRing = torus(hoopR, 0.026, inkMat, { pos: [0, cy, 0], rs: 8, ts: 30 });
  inkRing.castShadow = false;
  g.add(inkRing);
  const ring = torus(hoopR, 0.0195, teal, { pos: [0, cy, 0], rs: 8, ts: 30 });
  ring.castShadow = true;
  g.add(ring);
  // neck connector + lashing
  const neck = cyl(0.027, 0.022, 0.12, teal, { pos: [0, poleLen + 0.025, 0], segments: 10 });
  neck.castShadow = true;
  outlineHull(neck, { scale: 1.08, color: COLORS.ink });
  g.add(neck);
  for (let i = 0; i < 3; i++) {
    const lash = torus(0.03, 0.006, toon(COLORS.ropeLight), { pos: [0, poleLen - 0.03 + i * 0.02, 0], rot: [Math.PI / 2, 0.2 * i, 0], rs: 5, ts: 12 });
    lash.castShadow = false;
    g.add(lash);
  }
  // secondary small brace hoop (Y yoke)
  for (const s of [-1, 1]) {
    const brace = tube(
      [
        [0, poleLen + 0.04, 0],
        [s * 0.06, poleLen + 0.09, 0],
        [s * 0.11, cy - hoopR * Math.cos(0.62) + 0.02, 0],
      ],
      0.008,
      teal,
      { segments: 8, radialSegments: 5, cast: true }
    );
    g.add(brace);
  }

  // net bag (lathe cone with alpha-tested net texture), axis toward -Z
  const prof = [
    [hoopR + 0.004, 0],
    [hoopR - 0.004, bagDepth * 0.24],
    [hoopR * 0.8, bagDepth * 0.52],
    [hoopR * 0.52, bagDepth * 0.8],
    [hoopR * 0.2, bagDepth * 0.97],
    [0.012, bagDepth],
  ];
  const bagMat = netBagMaterial('#2f8f8a', '#1c5f66', '#9fe0d6', seed, 3, 1.0);
  const bag = lathe(prof, bagMat, { pos: [0, cy, 0], rot: [-Math.PI / 2, 0, 0], segments: 20 });
  bag.castShadow = false;
  bag.receiveShadow = false;
  bag.renderOrder = 1;
  g.add(bag);
  // bottom knot
  const knot = sphere(0.03, toon(COLORS.tealDeep), { pos: [0, cy - hoopR * 0.08, -bagDepth - 0.005], ws: 8, hs: 6 });
  knot.castShadow = false;
  g.add(knot);
  return g;
}

// ---------------------------------------------------------------------------
// Rectangular scoop net (smaller, folded frame)
// ---------------------------------------------------------------------------
function makeRectNet(opts = {}) {
  const { poleLen = 1.32, fw = 0.36, fh = 0.27, seed = 47 } = opts;
  const g = group('rect-net');
  const wood = toon(0xe6d3a8);
  const frameMat = toon(0x3c8d93);
  const inkMat = flat(COLORS.ink);

  const pole = cyl(0.018, 0.023, poleLen, wood, { pos: [0, poleLen / 2, 0], segments: 10 });
  pole.castShadow = true;
  addEdges(pole, { threshold: 55, color: COLORS.ink, opacity: 0.5 });
  g.add(pole);
  for (let i = 1; i <= 4; i++) {
    const ring = torus(lerp(0.024, 0.02, i / 4) + 0.003, 0.005, toon(0xc3a575), { pos: [0, (i / 4.6) * poleLen, 0], rot: [Math.PI / 2, 0, 0], rs: 5, ts: 10 });
    ring.castShadow = false;
    g.add(ring);
  }
  const cy = poleLen + fh / 2;
  // frame tubes (ink under, colour over)
  const bar = (x0, y0, x1, y1) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const a = Math.atan2(y1 - y0, x1 - x0);
    for (const [r, mat, cast] of [
      [0.023, inkMat, false],
      [0.017, frameMat, true],
    ]) {
      const b = rbox(len, r * 2, r * 2, mat, {
        radius: r * 0.55,
        radiusSegments: 2,
        pos: [(x0 + x1) / 2, cy + (y0 + y1) / 2, 0],
      });
      b.rotation.z = a;
      b.castShadow = cast;
      g.add(b);
    }
  };
  bar(-fw / 2, -fh / 2, fw / 2, -fh / 2);
  bar(-fw / 2, fh / 2, fw / 2, fh / 2);
  bar(-fw / 2, -fh / 2, -fw / 2, fh / 2);
  bar(fw / 2, -fh / 2, fw / 2, fh / 2);
  // corner knobs
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const kn = sphere(0.026, frameMat, { pos: [(sx * fw) / 2, cy + (sy * fh) / 2, 0], ws: 8, hs: 6 });
      kn.castShadow = false;
      g.add(kn);
    }
  }
  // tapered sagging bag (custom grid frustum, alpha net)
  const rings = 5;
  const around = 16;
  const depth = 0.2;
  const pos = [];
  const uv = [];
  const idx = [];
  const perim = (u) => {
    // u in [0,1) around rectangle: returns [x, y] on the frame
    const t = u * 4;
    const side = Math.floor(t) % 4;
    const f = t - Math.floor(t);
    if (side === 0) return [-fw / 2 + fw * f, -fh / 2];
    if (side === 1) return [fw / 2, -fh / 2 + fh * f];
    if (side === 2) return [fw / 2 - fw * f, fh / 2];
    return [-fw / 2, fh / 2 - fh * f];
  };
  for (let r = 0; r <= rings; r++) {
    const s = r / rings;
    const sc = 1 - 0.68 * Math.pow(s, 0.85);
    const z = -depth * s;
    const sag = Math.sin(Math.min(1, s) * Math.PI * 0.5) * 0.035;
    for (let a = 0; a < around; a++) {
      const [px, py] = perim(a / around);
      pos.push(px * sc, cy + py * sc - sag, z);
      uv.push((a / around) * 2.6, s * 0.62);
    }
  }
  for (let r = 0; r < rings; r++) {
    for (let a = 0; a < around; a++) {
      const a2 = (a + 1) % around;
      const i0 = r * around + a;
      const i1 = r * around + a2;
      const i2 = (r + 1) * around + a;
      const i3 = (r + 1) * around + a2;
      idx.push(i0, i2, i1, i1, i2, i3);
    }
  }
  const bagGeo = new THREE.BufferGeometry();
  bagGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  bagGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  bagGeo.setIndex(idx);
  bagGeo.computeVertexNormals();
  const bagMat = netBagMaterial('#3a9a96', '#1e5f68', '#a8e5dc', seed, 1, 1);
  const bag = new THREE.Mesh(bagGeo, bagMat);
  bag.castShadow = false;
  bag.renderOrder = 1;
  g.add(bag);
  // close the bag end with a tiny tie
  const tie = torus(0.035, 0.01, toon(COLORS.ropeLight), { pos: [0, cy - 0.035, -depth + 0.01], rs: 5, ts: 10 });
  g.add(tie);
  return g;
}

// ---------------------------------------------------------------------------
// Galvanised bucket / blue plastic bucket
// ---------------------------------------------------------------------------
function makeMetalBucket() {
  const g = group('steel-bucket');
  const prof = [
    [0.0, 0.0],
    [0.125, 0.0],
    [0.132, 0.02],
    [0.168, 0.3],
    [0.18, 0.322],
    [0.186, 0.338],
    [0.172, 0.34],
    [0.162, 0.31],
    [0.124, 0.035],
    [0.0, 0.028],
  ];
  const mat = metal(0xc5d2d5, { roughness: 0.28, metalness: 0.78 });
  const body = lathe(prof, mat, { segments: 22 });
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  addEdges(body, { threshold: 36, color: COLORS.ink, opacity: 0.52 });
  outlineHull(body, { scale: 1.028, color: COLORS.ink });
  // rolled rings
  for (const [y, r] of [
    [0.31, 0.171],
    [0.16, 0.151],
    [0.045, 0.135],
  ]) {
    const ring = torus(r, 0.009, toon(0x9fb2b7), { pos: [0, y, 0], rot: [Math.PI / 2, 0, 0], rs: 5, ts: 22 });
    ring.castShadow = false;
    g.add(ring);
  }
  // water surface inside
  const water = cyl(0.156, 0.156, 0.01, new THREE.MeshPhysicalMaterial({ color: 0xa9e0e2, roughness: 0.06, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.72 }), {
    pos: [0, 0.235, 0],
    segments: 20,
  });
  water.castShadow = false;
  g.add(water);
  // wire bail handle (raised, leaning back a little)
  const hpts = [];
  for (let i = 0; i <= 10; i++) {
    const a = (i / 10) * Math.PI;
    hpts.push(new THREE.Vector3(Math.cos(a) * 0.185, 0.325 + Math.sin(a) * 0.2, -Math.sin(a) * 0.05));
  }
  const bailInk = tube(hpts, 0.014, flat(COLORS.ink), { segments: 18, radialSegments: 5 });
  const bail = tube(
    hpts.map((p) => new THREE.Vector3(p.x, p.y, p.z + 0.004)),
    0.0085,
    metal(0x5f7278, { roughness: 0.4, metalness: 0.7 }),
    { segments: 18, radialSegments: 6, cast: true }
  );
  g.add(bailInk, bail);
  // rubber grip in the middle of the handle
  const grip = cyl(0.017, 0.017, 0.11, toon(COLORS.tealDeep), { pos: [0, 0.525, -0.05], rot: [Math.PI / 2, 0, 0], segments: 10 });
  grip.castShadow = false;
  g.add(grip);
  // handle lugs
  for (const s of [-1, 1]) {
    const lug = sphere(0.024, toon(0x7e949a), { pos: [s * 0.182, 0.322, 0], ws: 8, hs: 6 });
    lug.castShadow = false;
    g.add(lug);
  }
  // side label sticker
  const lbl = texPlane(foamLabelTexture(4), 0.12, 0.082, { pos: [0.118, 0.19, 0.118], rot: [0, 0.78, 0.05] });
  g.add(lbl);
  return g;
}

function makeBlueBucket() {
  const g = group('blue-bucket');
  const blue = toon(0x3f93d6);
  const blueDeep = toon(0x2b6fb4);
  const prof = [
    [0.0, 0.0],
    [0.115, 0.0],
    [0.12, 0.02],
    [0.152, 0.265],
    [0.166, 0.285],
    [0.15, 0.29],
    [0.142, 0.265],
    [0.112, 0.03],
    [0.0, 0.024],
  ];
  const body = lathe(prof, blue, { segments: 20 });
  body.castShadow = true;
  g.add(body);
  addEdges(body, { threshold: 36, color: COLORS.ink, opacity: 0.5 });
  outlineHull(body, { scale: 1.03, color: COLORS.ink });
  // reinforcing ribs
  for (const [y, r] of [
    [0.26, 0.158],
    [0.14, 0.138],
  ]) {
    const rib = torus(r, 0.008, blueDeep, { pos: [0, y, 0], rot: [Math.PI / 2, 0, 0], rs: 5, ts: 22 });
    rib.castShadow = false;
    g.add(rib);
  }
  const rim = torus(0.164, 0.013, blueDeep, { pos: [0, 0.288, 0], rot: [Math.PI / 2, 0, 0], rs: 6, ts: 24 });
  rim.castShadow = false;
  g.add(rim);
  const water = cyl(0.14, 0.14, 0.01, new THREE.MeshPhysicalMaterial({ color: 0xa9e0e2, roughness: 0.06, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.7 }), {
    pos: [0, 0.2, 0],
    segments: 18,
  });
  water.castShadow = false;
  g.add(water);
  // plastic handle folded to one side
  const hpts = [];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI;
    hpts.push(new THREE.Vector3(Math.cos(a) * 0.165, 0.285 + Math.sin(a) * 0.07, 0.03 + Math.sin(a) * 0.05));
  }
  const handle = tube(hpts, 0.014, blueDeep, { segments: 14, radialSegments: 6, cast: true });
  g.add(handle);
  return g;
}

// ---------------------------------------------------------------------------
// red plastic stool
// ---------------------------------------------------------------------------
function makeRedStool() {
  const g = group('red-stool');
  const red = toon(0xef6657);
  const redDeep = toon(0xc94f48);
  const seat = rbox(0.31, 0.036, 0.31, red, { radius: 0.035, radiusSegments: 2, pos: [0, 0.3, 0], cast: true });
  addEdges(seat, EDGE);
  g.add(seat);
  // hand hole
  const hole = rbox(0.11, 0.02, 0.032, redDeep, { radius: 0.014, radiusSegments: 1, pos: [0, 0.319, 0], cast: false });
  hole.userData.noEdge = true;
  g.add(hole);
  // splayed legs
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = rbox(0.04, 0.3, 0.04, redDeep, {
        radius: 0.014,
        radiusSegments: 2,
        pos: [sx * 0.125, 0.148, sz * 0.125],
        cast: true,
      });
      leg.rotation.set(sz * -0.11, 0, sx * 0.11);
      addEdges(leg, { threshold: 40, color: COLORS.ink, opacity: 0.45 });
      g.add(leg);
      const foot = cyl(0.03, 0.034, 0.03, toon(COLORS.rubber), { pos: [sx * 0.142, 0.015, sz * 0.142], segments: 8 });
      foot.castShadow = false;
      g.add(foot);
    }
  }
  // side stretchers
  for (const s of [-1, 1]) {
    const a = box(0.24, 0.026, 0.026, red, { pos: [0, 0.115, s * 0.135], cast: false });
    g.add(a);
    const b = box(0.026, 0.026, 0.24, red, { pos: [s * 0.135, 0.115, 0], cast: false });
    g.add(b);
  }
  return g;
}

// ---------------------------------------------------------------------------
// coiled mooring rope
// ---------------------------------------------------------------------------
function makeRopeCoil(radius = 0.3, turns = 3.1, color = COLORS.ropeLight) {
  const g = group('rope-coil');
  const pts = [];
  const n = 110;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = t * TAU * turns;
    const r = 0.09 + radius * t + Math.sin(a * 3.0) * 0.012;
    const y = 0.028 + 0.055 * t + Math.sin(a * 2.0) * 0.006;
    pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
  }
  // trailing tail curving away
  const last = pts[pts.length - 1];
  pts.push(new THREE.Vector3(last.x + 0.1, 0.026, last.z + 0.08));
  pts.push(new THREE.Vector3(last.x + 0.24, 0.026, last.z + 0.1));
  pts.push(new THREE.Vector3(last.x + 0.36, 0.026, last.z + 0.02));
  const rope = tube(pts, 0.024, toon(color), { segments: 220, radialSegments: 7, cast: true });
  rope.receiveShadow = true;
  addEdges(rope, { threshold: 60, color: COLORS.inkWarm, opacity: 0.32 });
  g.add(rope);
  // a couple of darker wet strands around the outer edge
  const wet = tube(
    pts.slice(Math.floor(n * 0.62), Math.floor(n * 0.9)).map((p) => new THREE.Vector3(p.x, p.y + 0.02, p.z)),
    0.012,
    toon(COLORS.ropeWet),
    { segments: 60, radialSegments: 5, cast: false }
  );
  g.add(wet);
  return g;
}

// ---------------------------------------------------------------------------
// wire & net crab pot (boxy cage with pitched top)
// ---------------------------------------------------------------------------
function makeCrabPot(seed = 1) {
  const g = group('crab-pot');
  const rust = toon(0xa1623f);
  const rustDeep = toon(COLORS.rustDeep);
  const W = 0.66;
  const D = 0.46;
  const H = 0.34;
  const inkMat = flat(COLORS.ink);
  const bar = (w, h, d, x, y, z, mat = rust) => {
    const b = rbox(w, h, d, mat, { radius: 0.012, radiusSegments: 1, pos: [x, y, z], cast: true });
    addEdges(b, { threshold: 50, color: COLORS.ink, opacity: 0.42 });
    g.add(b);
  };
  // bottom frame
  bar(W, 0.03, 0.03, 0, 0.016, -D / 2);
  bar(W, 0.03, 0.03, 0, 0.016, D / 2);
  bar(0.03, 0.03, D, -W / 2, 0.016, 0);
  bar(0.03, 0.03, D, W / 2, 0.016, 0);
  // vertical corner posts
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      bar(0.03, H, 0.03, (sx * W) / 2, H / 2 + 0.015, (sz * D) / 2, rustDeep);
    }
  }
  // middle horizontal rails
  for (const y of [H * 0.55, H]) {
    bar(W, 0.026, 0.026, 0, y, -D / 2);
    bar(W, 0.026, 0.026, 0, y, D / 2);
    bar(0.026, 0.026, D, -W / 2, y, 0);
    bar(0.026, 0.026, D, W / 2, y, 0);
  }
  // pitched ridge (top)
  const ridgeY = H + 0.13;
  bar(W + 0.02, 0.034, 0.04, 0, ridgeY, 0, rustDeep);
  for (const s of [-0.5, 0, 0.5]) {
    // sloped rafters
    const len = Math.hypot(D / 2, ridgeY - H);
    for (const sz of [-1, 1]) {
      const r = rbox(0.028, len, 0.028, rust, { radius: 0.01, radiusSegments: 1, pos: [s * (W - 0.04), (H + ridgeY) / 2, sz * (D / 4)], cast: true });
      r.rotation.x = sz * Math.atan2(D / 2, ridgeY - H);
      addEdges(r, { threshold: 50, color: COLORS.ink, opacity: 0.42 });
      g.add(r);
    }
  }
  // netting panels (alpha-tested twine) — sides, back and pitched top
  const netMat = netBagMaterial('#e9dcb8', '#b89f74', '#fff6dd', 70 + seed, 1.0, 1.0);
  const panel = (w, h, pos, rot) => {
    const pg = new THREE.PlaneGeometry(w, h, 1, 1);
    const uvA = pg.attributes.uv;
    for (let i = 0; i < uvA.count; i++) uvA.setXY(i, (uvA.getX(i) * w) / 0.55, (uvA.getY(i) * h) / 0.55);
    const m = new THREE.Mesh(pg, netMat);
    m.position.set(pos[0], pos[1], pos[2]);
    m.rotation.set(rot[0], rot[1], rot[2]);
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = 1;
    g.add(m);
  };
  panel(W, H - 0.02, [0, H / 2 + 0.02, D / 2 + 0.004], [0, 0, 0]); // front
  panel(W, H - 0.02, [0, H / 2 + 0.02, -D / 2 - 0.004], [0, Math.PI, 0]); // back
  panel(D, H - 0.02, [W / 2 + 0.004, H / 2 + 0.02, 0], [0, Math.PI / 2, 0]); // right
  panel(D, H - 0.02, [-W / 2 - 0.004, H / 2 + 0.02, 0], [0, -Math.PI / 2, 0]); // left
  const slope = Math.hypot(D / 2, ridgeY - H);
  const ang = Math.atan2(ridgeY - H, D / 2);
  panel(W, slope, [0, (H + ridgeY) / 2 + 0.005, D / 4 + 0.002], [-ang, 0, 0]); // top front
  panel(W, slope, [0, (H + ridgeY) / 2 + 0.005, -D / 4 - 0.002], [Math.PI + ang, 0, 0]); // top back
  panel(D, H - 0.02, [0, H / 2 + 0.02, 0], [0, 0, 0]); // floor-ish

  // entrance funnel ring on the front
  const funnel = torus(0.075, 0.018, toon(COLORS.rust), { pos: [0.1, 0.17, D / 2 + 0.01], rs: 6, ts: 16 });
  g.add(funnel);
  const funnelHole = cyl(0.07, 0.07, 0.015, toon(0x2f4a52), { pos: [0.1, 0.17, D / 2 + 0.002], rot: [Math.PI / 2, 0, 0], segments: 14 });
  funnelHole.castShadow = false;
  g.add(funnelHole);
  // rope harness + small faded float
  const rope = toon(COLORS.rope);
  const topRope = tube(
    [
      [-W / 2 + 0.04, H + 0.02, -0.1],
      [-W * 0.25, ridgeY + 0.03, 0.02],
      [0, ridgeY + 0.04, 0.0],
      [W * 0.26, ridgeY + 0.03, -0.02],
      [W / 2 - 0.04, H + 0.02, 0.1],
    ],
    0.015,
    rope,
    { segments: 18, radialSegments: 6, cast: true }
  );
  g.add(topRope);
  const float = sphere(0.065, new THREE.MeshPhysicalMaterial({ color: 0xf29168, roughness: 0.35, clearcoat: 0.5, clearcoatRoughness: 0.3 }), {
    pos: [W * 0.34, ridgeY + 0.075, 0.02],
    scale: [1, 1.1, 1],
    ws: 14,
    hs: 10,
  });
  float.castShadow = true;
  g.add(float);
  outlineHull(float, { scale: 1.08, color: COLORS.ink });
  const bandF = torus(0.064, 0.012, toon(0xfff0d4), { pos: [W * 0.34, ridgeY + 0.075, 0.02], rot: [Math.PI / 2, 0, 0], rs: 5, ts: 14 });
  bandF.castShadow = false;
  g.add(bandF);
  // a few barnacle/rust crumbs on bottom rails
  for (let i = 0; i < 4; i++) {
    const c = sphere(0.02, toon(i % 2 ? COLORS.barnacle : COLORS.rustDeep), {
      pos: [(-0.25 + i * 0.16) * (seed % 2 ? 1 : -1), 0.035, D / 2 + (i % 2 ? 0.01 : -0.01)],
      scale: [1, 0.6, 1],
      ws: 6,
      hs: 4,
    });
    c.castShadow = false;
    g.add(c);
  }
  return g;
}

// ---------------------------------------------------------------------------
// assemble
// ---------------------------------------------------------------------------
export function buildMisc(parent) {
  const root = group('quay-misc', parent);

  // --- landing nets & buckets leaning on waiting-room front wall (x = -8.75) ---
  const nets = group('landing-nets', root);
  const net1 = makeLandingNet({ poleLen: 1.55, hoopR: 0.2, frameColor: COLORS.tealPaint, seed: 31, bagDepth: 0.24 });
  net1.position.set(-8.03, 0.012, 6.45);
  net1.rotation.set(0, 0.34, 0.275, 'YXZ');
  nets.add(net1);
  const net2 = makeRectNet({ poleLen: 1.3, fw: 0.35, fh: 0.26, seed: 47 });
  net2.position.set(-8.04, 0.012, 6.86);
  net2.rotation.set(0, 0.14, 0.3, 'YXZ');
  nets.add(net2);

  // buckets sit on the waiting room's low concrete entrance step (top y = 0.075)
  const STEP_Y = 0.075;
  const bucketA = makeMetalBucket();
  bucketA.position.set(-8.5, STEP_Y, 6.99);
  bucketA.rotation.y = 0.35;
  root.add(bucketA);
  const bucketB = makeBlueBucket();
  bucketB.position.set(-8.54, STEP_Y, 6.58);
  bucketB.rotation.y = -0.5;
  root.add(bucketB);

  // stool on the quay just in front of the step edge (x = -8.10)
  const stool = makeRedStool();
  stool.position.set(-7.92, 0, 7.03);
  stool.rotation.y = 0.35;
  root.add(stool);

  // --- coiled mooring rope near bollard 0 (-1.62, -5.0) ---
  const coil = makeRopeCoil(0.3, 3.0, COLORS.ropeLight);
  coil.position.set(-2.24, 0, -5.34);
  coil.rotation.y = 2.45; // trailing tail points away from bollard 0
  root.add(coil);

  // --- two crab pots near the quay back corner (-2.0, -7.6) ---
  const potA = makeCrabPot(1);
  potA.position.set(-1.95, 0, -7.52);
  potA.rotation.y = 0.3;
  root.add(potA);
  const potB = makeCrabPot(2);
  potB.position.set(-2.04, 0, -8.2);
  potB.rotation.y = 0.66;
  root.add(potB);
  // rope trailing from the pot float to a ground peg near the quay edge
  const tie = tube(
    [
      [-1.76, 0.5, -7.5],
      [-1.66, 0.3, -7.34],
      [-1.62, 0.08, -7.2],
      [-1.74, 0.025, -7.08],
      [-1.92, 0.025, -7.1],
    ],
    0.015,
    toon(COLORS.rope),
    { segments: 18, radialSegments: 6, cast: true }
  );
  root.add(tie);

  return root;
}
