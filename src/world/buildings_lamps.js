// 潮見港 · retro cast-iron harbor lamp posts with distinctive ring shades,
// plus sagging overhead electric wires (multi-cable catenaries, ceramic
// insulators, transformer on L1, service drops to the waiting room & warehouse).
import { LAMP_POSTS, WIRES, COLORS } from '../core/constants.js';
import {
  THREE, toon, emissive, ebox, erbox, ecyl, esphere, etorus, plate, glowSprite,
  bgBox, ring, canvasTexture, lerp, mulberry32, TAU, FONT_JP, FONT_LATIN,
} from './buildings_common.js';

const PI = Math.PI;

function makeGlowDiscMat() {
  const tex = canvasTexture(128, 128, (c, Wd, Hd) => {
    const g2 = c.createRadialGradient(64, 64, 4, 64, 64, 64);
    g2.addColorStop(0, '#fffaf0');
    g2.addColorStop(0.45, '#fff0cc');
    g2.addColorStop(0.82, '#ffe0a2');
    g2.addColorStop(1, '#ffd085');
    c.fillStyle = g2;
    c.fillRect(0, 0, Wd, Hd);
    // concentric diffuser rings
    c.strokeStyle = 'rgba(255,255,255,0.55)';
    c.lineWidth = 2;
    for (const r of [18, 34, 48]) { c.beginPath(); c.arc(64, 64, r, 0, TAU); c.stroke(); }
  });
  return new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: 0xffffff });
}

function buildRingHead(pg, cx, hy, R, armPts, mats, glowDiscMat) {
  const { iron, ironDk, ironLt, brass, creamGlow } = mats;
  // curved gooseneck arm
  const curve = new THREE.CatmullRomCurve3(armPts.map((p) => new THREE.Vector3(p[0], p[1], p[2] || 0)));
  const arm = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.026, 7, false), iron);
  pg.add(arm);
  // collar where the arm grips the pole
  const c0 = armPts[0];
  etorus(pg, 0.072, 0.022, ironDk, c0[0], c0[1], 0, { rs: 7, ts: 16 });
  // decorative scroll near the pole
  etorus(pg, 0.06, 0.016, ironLt, c0[0] + 0.12, c0[1] - 0.11, 0.0, { rs: 6, ts: 16, arc: 4.4, rot: [0, 0, 0.5] });
  // ring shade: dark outer rim, warm glass/cream torus housing, diffuser disc
  etorus(pg, R + 0.045, 0.03, ironDk, cx, hy + 0.03, 0, { rs: 8, ts: 32, rot: [PI / 2, 0, 0] });
  etorus(pg, R, 0.078, creamGlow, cx, hy + 0.02, 0, { rs: 10, ts: 32, rot: [PI / 2, 0, 0] });
  // brass band sitting on the ring shoulder
  etorus(pg, R + 0.012, 0.012, brass, cx, hy + 0.098, 0, { rs: 6, ts: 28, rot: [PI / 2, 0, 0] });
  // top diffuser disc (seen from the elevated camera) + lower diffuser (seen from below)
  ecyl(pg, R - 0.055, R - 0.055, 0.022, glowDiscMat, cx, hy + 0.034, 0, { segments: 28, edge: false });
  ecyl(pg, R - 0.07, R - 0.07, 0.016, glowDiscMat, cx, hy - 0.052, 0, { segments: 28, edge: false });
  // glowing bulb core peeking under the ring
  esphere(pg, 0.075, emissive(0xffe4a8, 1.06), cx, hy - 0.05, 0, { ws: 14, hs: 10 });
  etorus(pg, R * 0.42, 0.028, creamGlow, cx, hy - 0.045, 0, { rs: 7, ts: 20, rot: [PI / 2, 0, 0] });
  // top cap + finial
  ecyl(pg, 0.085, 0.15, 0.06, ironDk, cx, hy + 0.14, 0, { segments: 16 });
  ecyl(pg, 0.022, 0.05, 0.08, brass, cx, hy + 0.205, 0, { segments: 12 });
  esphere(pg, 0.042, brass, cx, hy + 0.275, 0, { ws: 12, hs: 8 });
  // warm glow sprites
  glowSprite(pg, cx, hy + 0.02, 0, 1.25, 0.46);
  glowSprite(pg, cx, hy - 0.02, 0, 0.62, 0.5);
}

export function createLampPosts() {
  const group = new THREE.Group();
  group.name = 'lampPosts';
  const anchors = {};
  const rng = mulberry32(4242);

  const iron = toon(0x28474e);
  const ironDk = toon(0x1d353c);
  const ironLt = toon(0x3d646c);
  const brass = toon(0xe7b95c);
  const creamGlow = toon(0xfff3d6, { emissive: 0xffd38f, emissiveIntensity: 0.85 });
  const ceramic = toon(0xf1ebd9);
  const mats = { iron, ironDk, ironLt, brass, creamGlow };
  const glowDiscMat = makeGlowDiscMat();

  // base lathe profile (r, y)
  const basePts = [[0.2, 0.05], [0.175, 0.1], [0.14, 0.15], [0.155, 0.2], [0.13, 0.27], [0.118, 0.36], [0.094, 0.44], [0.108, 0.48], [0.076, 0.545], [0.09, 0.585], [0.064, 0.63]];

  function buildPole(p, idx) {
    const h = p.h;
    const pg = new THREE.Group();
    pg.position.set(p.x, 0, p.z);
    group.add(pg);

    // flange + bolts
    ecyl(pg, 0.23, 0.24, 0.055, ironDk, 0, 0.0275, 0, { segments: 20 });
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU + 0.3;
      ecyl(pg, 0.022, 0.026, 0.035, ironLt, Math.cos(a) * 0.185, 0.07, Math.sin(a) * 0.185, { segments: 6 });
    }
    // lathe base
    const lat = new THREE.LatheGeometry(basePts.map((q) => new THREE.Vector2(q[0], q[1])), 18);
    const latM = new THREE.Mesh(lat, iron);
    latM.castShadow = false;
    latM.receiveShadow = true;
    pg.add(latM);
    // subtle ink edge rings on base
    for (const yy of [0.05, 0.15, 0.27, 0.44, 0.545]) {
      const rr = yy === 0.05 ? 0.2 : yy === 0.15 ? 0.14 : yy === 0.27 ? 0.13 : yy === 0.44 ? 0.094 : 0.076;
      etorus(pg, rr, 0.008, ironDk, 0, yy, 0, { rs: 5, ts: 18, rot: [PI / 2, 0, 0] });
    }
    // fluted ribs on the lower base
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU;
      ecyl(pg, 0.015, 0.018, 0.22, ironLt, Math.cos(a) * 0.128, 0.22, Math.sin(a) * 0.128, { segments: 6 });
    }
    etorus(pg, 0.086, 0.02, ironLt, 0, 0.6, 0, { rs: 6, ts: 18, rot: [PI / 2, 0, 0] });
    // slim tapered shaft
    const shaftBot = 0.62, shaftTop = h - 0.38;
    ecyl(pg, 0.042, 0.068, shaftTop - shaftBot, iron, 0, (shaftTop + shaftBot) / 2, 0, { segments: 14 });
    // decorative collars
    etorus(pg, 0.06, 0.016, ironLt, 0, 1.35, 0, { rs: 6, ts: 16, rot: [PI / 2, 0, 0] });
    etorus(pg, 0.054, 0.015, ironLt, 0, h - 0.95, 0, { rs: 6, ts: 16, rot: [PI / 2, 0, 0] });
    // wire crown disc (insulators sit on this, added by createWires)
    const crownY = h - 0.235;
    ecyl(pg, 0.108, 0.108, 0.03, ironDk, 0, crownY, 0, { segments: 16 });
    // head / finial lathe
    const headPts = [[0.05, h - 0.38], [0.066, h - 0.33], [0.052, h - 0.26], [0.056, h - 0.2], [0.046, h - 0.12], [0.06, h - 0.06], [0.05, h - 0.02], [0.028, h]];
    const hg = new THREE.LatheGeometry(headPts.map((q) => new THREE.Vector2(q[0], q[1])), 14);
    const hm = new THREE.Mesh(hg, iron);
    pg.add(hm);
    etorus(pg, 0.058, 0.014, ironLt, 0, h - 0.2, 0, { rs: 6, ts: 16, rot: [PI / 2, 0, 0] });
    // brass finial ball + spike
    ecyl(pg, 0.032, 0.042, 0.035, brass, 0, h + 0.015, 0, { segments: 12 });
    esphere(pg, 0.042, brass, 0, h + 0.07, 0, { ws: 12, hs: 8 });
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.11, 10), brass);
    spike.position.set(0, h + 0.155, 0);
    pg.add(spike);

    // ---- ring lamp head(s) ----
    const hg2 = new THREE.Group();
    pg.add(hg2);
    const yaws = { L0: 0.12, L1: 0.32, L2: 0.1, L3: -0.35, L4: 0.0 };
    hg2.rotation.y = yaws[p.id] ?? 0;
    if (p.id === 'L4') {
      // double / shorter variant: a big ring on a long gooseneck + a smaller ring opposite
      const hyA = h - 1.02, cxA = 0.44;
      buildRingHead(hg2, cxA, hyA, 0.27, [[0.04, h - 0.86], [0.15, h - 0.66], [0.28, h - 0.62], [0.38, h - 0.72], [cxA, hyA + 0.17]], mats, glowDiscMat);
      const hyB = h - 1.1, cxB = -0.42;
      buildRingHead(hg2, cxB, hyB, 0.225, [[-0.04, h - 0.98], [-0.15, h - 0.8], [-0.27, h - 0.77], [-0.36, h - 0.86], [cxB, hyB + 0.145]], mats, glowDiscMat);
    } else {
      const hy = h - 1.0, cx = 0.46;
      buildRingHead(hg2, cx, hy, 0.29, [[0.04, h - 0.82], [0.15, h - 0.62], [0.3, h - 0.57], [0.41, h - 0.66], [cx, hy + 0.175]], mats, glowDiscMat);
    }

    // street name plate on L1
    if (p.id === 'L1') {
      const plateTex = canvasTexture(128, 384, (c, Wd, Hd) => {
        bgBox(c, 4, 4, Wd - 8, Hd - 8, 14, '#2f7780', '#e9f3ee', 7);
        c.fillStyle = '#fbf6e4';
        c.font = `800 62px ${FONT_JP}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        ['漁', '港', '通', 'り'].forEach((ch, i) => c.fillText(ch, Wd / 2, 54 + i * 88));
      });
      plate(pg, plateTex, 0.16, 0.5, 0, 2.42, 0.085, 0);
      ebox(pg, 0.05, 0.03, 0.09, ironDk, 0, 2.64, 0.045, { edgeOpacity: 0.35 });
      ebox(pg, 0.05, 0.03, 0.09, ironDk, 0, 2.2, 0.045, { edgeOpacity: 0.35 });
    }
    // transformer + junction box on L1 (facing +Z)
    if (p.id === 'L1') {
      const ty = 3.95, tz = 0.22;
      ecyl(pg, 0.125, 0.125, 0.38, toon(0x5e8087), 0, ty, tz, { segments: 16, edge: true, edgeOpacity: 0.4, edgeThreshold: 38 });
      ecyl(pg, 0.085, 0.135, 0.04, ironDk, 0, ty + 0.21, tz, { segments: 16 });
      ecyl(pg, 0.135, 0.135, 0.035, ironDk, 0, ty - 0.2, tz, { segments: 16 });
      // cooling fins
      for (let k = 0; k < 4; k++) {
        const a = (k / 4) * TAU + PI / 4;
        ebox(pg, 0.02, 0.28, 0.075, toon(0x4c6b72), Math.cos(a) * 0.13, ty, tz + Math.sin(a) * 0.13, { rot: [0, -a, 0], edgeOpacity: 0.35 });
      }
      // bushings
      for (const bx of [-0.055, 0.055]) {
        ecyl(pg, 0.024, 0.032, 0.085, ceramic, bx, ty + 0.27, tz, { segments: 10 });
        etorus(pg, 0.036, 0.01, ceramic, bx, ty + 0.275, tz, { rs: 5, ts: 12, rot: [PI / 2, 0, 0] });
      }
      // mounting straps
      for (const sy of [ty + 0.12, ty - 0.12]) ebox(pg, 0.09, 0.04, 0.16, ironDk, 0, sy, 0.1, { edgeOpacity: 0.4 });
      // conduit up to the pole + low junction box
      ecyl(pg, 0.018, 0.018, 0.46, ironDk, 0.02, ty + 0.48, 0.11, { segments: 8 });
      ebox(pg, 0.2, 0.26, 0.12, toon(0xd3dad5), 0.02, 3.38, 0.13, { edgeOpacity: 0.44 });
      ebox(pg, 0.13, 0.16, 0.02, ironLt, 0.02, 3.38, 0.195, { edgeOpacity: 0.36 });
      ecyl(pg, 0.016, 0.016, 0.24, ironDk, 0.02, 3.2, 0.1, { segments: 8 });
    }
    // small rust rings near the base for weathering (all poles)
    const rr = (idx % 2) * 0.035;
    ecyl(pg, 0.134, 0.138, 0.05, toon(0x9a6a52), 0, 0.115 + rr, 0, { segments: 18 });

    return { pg, headY: h - 1.0, hg: hg2 };
  }

  LAMP_POSTS.forEach((p, i) => {
    buildPole(p, i);
    anchors[p.id] = { id: p.id, x: p.x, y: p.h - 0.135, z: p.z, h: p.h, crownY: p.h - 0.235 };
  });
  return { group, anchors };
}

const _ceramic = () => toon(0xf1ebd9);
const _wireMat = new THREE.MeshBasicMaterial({ color: 0x163745 });
const _wireMat2 = new THREE.MeshBasicMaterial({ color: 0x1f4657 });

function insulator(g, x, yTop, z, scale = 1) {
  const pts = [[0.03, 0], [0.042, 0.02], [0.024, 0.04], [0.042, 0.058], [0.02, 0.078], [0.028, 0.09]];
  const geo = new THREE.LatheGeometry(pts.map((q) => new THREE.Vector2(q[0] * scale, q[1] * scale)), 10);
  const m = new THREE.Mesh(geo, _ceramic());
  m.position.set(x, yTop - 0.09 * scale, z);
  g.add(m);
  return m;
}

function cableSpan(g, A, B, opts = {}) {
  const dx = B.x - A.x, dz = B.z - A.z;
  const lenH = Math.hypot(dx, dz);
  const px = -dz / lenH, pz = dx / lenH;
  const n = opts.n ?? 3;
  const gap = opts.gap ?? 0.085;
  const sag = opts.sag ?? Math.max(0.35, lenH * 0.075);
  const radius = opts.radius ?? 0.015;
  const N = 18;
  for (let k = 0; k < n; k++) {
    const off = (k - (n - 1) / 2) * gap;
    const sK = sag + (k === 0 || k === n - 1 ? 0.055 : 0);
    const pts = [];
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      const y = lerp(A.y, B.y, s) - sK * 4 * s * (1 - s);
      pts.push(new THREE.Vector3(A.x + dx * s + px * off, y, A.z + dz * s + pz * off));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.TubeGeometry(curve, 36, k === (n - 1) / 2 ? radius : radius * 0.84, 5, false);
    const m = new THREE.Mesh(geo, k % 2 ? _wireMat2 : _wireMat);
    m.frustumCulled = false;
    m.castShadow = false;
    g.add(m);
    if (opts.insulators !== false) {
      insulator(g, A.x + px * off, A.y, A.z + pz * off);
      insulator(g, B.x + px * off, B.y, B.z + pz * off);
    }
  }
}

export function createWires(anchors) {
  const g = new THREE.Group();
  g.name = 'wires';

  // main pole-to-pole spans (3 fine parallel cables each)
  for (const [a, b] of WIRES) {
    const A = anchors[a], B = anchors[b];
    if (!A || !B) continue;
    cableSpan(g, A, B, { n: 3, gap: 0.085, sag: 0.16 + 0.068 * Math.hypot(B.x - A.x, B.z - A.z), radius: 0.0155 });
  }

  // service drop 1: L1 → waiting room roof (crosses the open sky diagonally)
  {
    const L1 = anchors.L1;
    const A = { x: L1.x, y: L1.h - 0.56, z: L1.z };
    const B = { x: -9.52, y: 3.2, z: 8.0 };
    // pole bracket + insulator, roof mast + insulator
    ebox(g, 0.16, 0.045, 0.06, toon(0x28474e), A.x + 0.06, A.y - 0.11, A.z, { edgeOpacity: 0.4 });
    insulator(g, A.x + 0.1, A.y, A.z, 0.9);
    ecyl(g, 0.022, 0.028, 0.2, toon(0x28474e), B.x, B.y - 0.1, B.z, { segments: 8 });
    ebox(g, 0.16, 0.03, 0.16, toon(0x28474e), B.x, B.y - 0.2, B.z, { edgeOpacity: 0.4 });
    cableSpan(g, { x: A.x + 0.1, y: A.y, z: A.z }, B, { n: 2, gap: 0.07, sag: 0.62, radius: 0.0135, insulators: false });
    // tiny coiled service loop at the roof mast
    etorus(g, 0.07, 0.012, _wireMat, B.x + 0.06, B.y - 0.06, B.z + 0.05, { rs: 5, ts: 14, rot: [0, 0.7, 0] });
  }

  // service drop 2: L2 → warehouse front eave
  {
    const L2 = anchors.L2;
    const A = { x: L2.x, y: L2.h - 0.5, z: L2.z };
    const B = { x: -6.6, y: 3.13, z: -1.12 };
    ebox(g, 0.16, 0.045, 0.06, toon(0x28474e), A.x + 0.06, A.y - 0.11, A.z, { edgeOpacity: 0.4 });
    insulator(g, A.x + 0.1, A.y, A.z, 0.9);
    // eave bracket + knob
    ebox(g, 0.06, 0.16, 0.05, toon(0x28474e), B.x - 0.02, B.y - 0.05, B.z, { edgeOpacity: 0.4 });
    insulator(g, B.x, B.y + 0.03, B.z, 0.8);
    cableSpan(g, { x: A.x + 0.1, y: A.y, z: A.z }, B, { n: 2, gap: 0.065, sag: 0.5, radius: 0.0135, insulators: false });
    // little sagging loop on the eave
    ebox(g, 0.12, 0.12, 0.03, toon(0xd7dcd5), B.x - 0.1, B.y - 0.22, B.z + 0.12, { edgeOpacity: 0.4 });
    etorus(g, 0.075, 0.012, _wireMat, B.x - 0.08, B.y - 0.14, B.z + 0.12, { rs: 5, ts: 14 });
  }

  return g;
}
