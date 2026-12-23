// 潮見港 · 候船室 interior props: lush potted pothos (heart-shaped leaves on
// trailing vines), old Bakelite radio on a round side table, and a subtle
// sun shaft with dust motes drifting through the front glass.
import { COLORS } from '../core/constants.js';
import { onUpdate } from '../core/utils.js';
import {
  THREE, toon, emissive, ebox, erbox, ecyl, esphere, etorus, plate, glowSprite,
  bgBox, drawAnchor, dotTex, canvasTexture, roundedRect2D,
  lerp, mulberry32, randRange, TAU, FONT_JP, FONT_HAND, FONT_LATIN,
} from './buildings_common.js';

export function buildWaitingRoomProps(g, ctx) {
  const { FY, IX0, IX1, IZ0, IZ1 } = ctx;
  const PI = Math.PI;
  const rng = mulberry32(9292);
  const trimTeal = toon(0x4f9c9b);
  const trimDeep = toon(0x2f7780);
  const woodMat = toon(0xca9a69);
  const woodLt = toon(0xdebb8b);
  const woodDk = toon(0x8f6950);
  const brass = toon(0xe7b95c);
  const steel = toon(0xb9c8cb);
  const steelDk = toon(0x6c858c);

  // =========================================================================
  // Lush potted pothos on a small wall shelf (far interior wall, faces +Z)
  // =========================================================================
  const SH_X = -9.46, SH_Z = IZ0 + 0.115;
  ebox(g, 0.42, 0.035, 0.17, woodLt, SH_X, 1.24, SH_Z, { edgeOpacity: 0.46, edgeColor: COLORS.inkWarm });
  for (const bx of [SH_X - 0.16, SH_X + 0.16]) {
    ebox(g, 0.028, 0.1, 0.12, trimDeep, bx, 1.175, SH_Z - 0.044, { edgeOpacity: 0.4 });
  }
  const POT_X = -9.48, POT_Z = SH_Z + 0.015, POT_B = 1.258;
  ecyl(g, 0.085, 0.075, 0.018, toon(0xe3d6bd), POT_X, POT_B + 0.009, POT_Z, { segments: 16 });
  ecyl(g, 0.105, 0.078, 0.145, toon(0xeadfc8), POT_X, POT_B + 0.018 + 0.0725, POT_Z, { segments: 16, edge: true, edgeOpacity: 0.36, edgeThreshold: 42 });
  etorus(g, 0.105, 0.018, toon(0xd6c7ab), POT_X, POT_B + 0.163, POT_Z, { rs: 7, ts: 20 });
  ecyl(g, 0.092, 0.092, 0.02, toon(0x5a4636), POT_X, POT_B + 0.162, POT_Z, { segments: 14, edge: false });
  // a painted wave band on the pot
  etorus(g, 0.099, 0.012, trimTeal, POT_X, POT_B + 0.085, POT_Z, { rs: 6, ts: 20 });

  const heart = new THREE.Shape();
  heart.moveTo(0, -0.5);
  heart.bezierCurveTo(-0.52, -0.08, -0.62, 0.4, -0.2, 0.5);
  heart.bezierCurveTo(-0.05, 0.53, 0, 0.36, 0, 0.3);
  heart.bezierCurveTo(0, 0.36, 0.05, 0.53, 0.2, 0.5);
  heart.bezierCurveTo(0.62, 0.4, 0.52, -0.08, 0, -0.5);
  const heartGeo = new THREE.ShapeGeometry(heart, 5);
  const leafMats = [
    toon(0x9adb9f, { side: THREE.DoubleSide }),
    toon(0x70c193, { side: THREE.DoubleSide }),
    toon(0x54ab8d, { side: THREE.DoubleSide }),
    toon(0x3d887e, { side: THREE.DoubleSide }),
  ];
  const veinMat = toon(0xb9e6b4, { side: THREE.DoubleSide });
  function addLeaf(x, y, z, s, rz, ry, rx, mi) {
    const m = new THREE.Mesh(heartGeo, leafMats[mi % leafMats.length]);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz, 'YXZ');
    m.scale.setScalar(s);
    m.castShadow = false;
    g.add(m);
    return m;
  }
  // bushy crown above the pot
  for (let i = 0; i < 18; i++) {
    const a = rng() * TAU;
    const rad = 0.03 + rng() * 0.13;
    const x = POT_X + Math.cos(a) * rad;
    const y = 1.47 + rng() * 0.14 - rad * 0.25;
    const z = POT_Z + Math.sin(a) * rad * 0.75 + 0.02;
    addLeaf(x, y, z, randRange(rng, 0.11, 0.17), a + PI / 2 + randRange(rng, -0.9, 0.9), randRange(rng, -0.7, 0.7), randRange(rng, -0.5, 0.35), Math.floor(rng() * 4));
  }
  // trailing vines
  const vineMat = toon(0x4a8c6e);
  const vines = [
    { pts: [[-9.5, 1.47, 3.5], [-9.6, 1.36, 3.49], [-9.68, 1.14, 3.48], [-9.66, 0.9, 3.47], [-9.56, 0.7, 3.47], [-9.42, 0.56, 3.48], [-9.32, 0.5, 3.5]], leafN: 8 },
    { pts: [[-9.46, 1.47, 3.5], [-9.36, 1.34, 3.49], [-9.27, 1.16, 3.48], [-9.22, 0.98, 3.48], [-9.27, 0.8, 3.5]], leafN: 6 },
    { pts: [[-9.5, 1.46, 3.52], [-9.55, 1.3, 3.59], [-9.52, 1.1, 3.61], [-9.44, 0.94, 3.58], [-9.36, 0.86, 3.54]], leafN: 6 },
    { pts: [[-9.42, 1.46, 3.5], [-9.28, 1.38, 3.5], [-9.15, 1.33, 3.5], [-9.04, 1.24, 3.48]], leafN: 4 },
  ];
  for (const v of vines) {
    const curve = new THREE.CatmullRomCurve3(v.pts.map((p) => new THREE.Vector3(...p)));
    const tubeM = new THREE.Mesh(new THREE.TubeGeometry(curve, 22, 0.0065, 5, false), vineMat);
    g.add(tubeM);
    for (let i = 0; i < v.leafN; i++) {
      const t = 0.14 + (i / (v.leafN - 1)) * 0.86;
      const p = curve.getPoint(t);
      const tan = curve.getTangent(t);
      const side = i % 2 ? 1 : -1;
      const s = randRange(rng, 0.1, 0.155);
      addLeaf(
        p.x + side * 0.035, p.y - 0.022, p.z + 0.03,
        s,
        Math.atan2(tan.y, tan.x) - PI / 2 + side * randRange(rng, 0.6, 1.3),
        side * randRange(rng, 0.1, 0.45),
        randRange(rng, -0.35, 0.25),
        Math.floor(rng() * 4)
      );
    }
  }

  // =========================================================================
  // Round side table + old-fashioned Bakelite radio (under the crooked clock)
  // =========================================================================
  const TX = -9.12, TZ = 3.76;
  ecyl(g, 0.15, 0.16, 0.035, woodDk, TX, FY + 0.018, TZ, { segments: 18, edge: true, edgeOpacity: 0.36, edgeThreshold: 42 });
  ecyl(g, 0.032, 0.04, 0.53, woodDk, TX, FY + 0.295, TZ, { segments: 12 });
  etorus(g, 0.045, 0.018, woodDk, TX, FY + 0.18, TZ, { rs: 6, ts: 14 });
  ecyl(g, 0.215, 0.215, 0.036, woodLt, TX, 0.655, TZ, { segments: 26, edge: true, edgeOpacity: 0.38, edgeThreshold: 42 });
  etorus(g, 0.214, 0.019, woodMat, TX, 0.672, TZ, { rs: 7, ts: 28 });

  const radioTex = canvasTexture(384, 240, (c, Wd, Hd) => {
    const r = mulberry32(808);
    // bakelite face
    const bg = c.createLinearGradient(0, 0, 0, Hd);
    bg.addColorStop(0, '#8a5d3f');
    bg.addColorStop(1, '#6f472f');
    c.fillStyle = bg;
    c.fillRect(0, 0, Wd, Hd);
    // grille panel (left)
    bgBox(c, 20, 30, 218, 180, 16, '#eadfc4', '#d9b878', 6);
    c.save();
    roundedRect2D(c, 20, 30, 218, 180, 16);
    c.clip();
    const gg = c.createLinearGradient(0, 30, 0, 210);
    gg.addColorStop(0, '#f4ecd8');
    gg.addColorStop(1, '#d9c69e');
    c.fillStyle = gg;
    c.fillRect(20, 30, 218, 180);
    // woven fabric + slats
    c.strokeStyle = 'rgba(150,120,80,0.35)';
    c.lineWidth = 2;
    for (let y = 0; y < 6; y++) {
      const yy = 30 + y * 32 + 14;
      c.beginPath(); c.moveTo(20, yy); c.quadraticCurveTo(129, yy - 14, 238, yy); c.stroke();
    }
    c.strokeStyle = 'rgba(70,45,30,0.55)';
    c.lineWidth = 5;
    for (let i = 0; i < 9; i++) { const xx = 36 + i * 23; c.beginPath(); c.moveTo(xx, 30); c.lineTo(xx, 210); c.stroke(); }
    c.restore();
    c.strokeStyle = '#e7b95c';
    c.lineWidth = 5;
    roundedRect2D(c, 20, 30, 218, 180, 16);
    c.stroke();
    // brand
    c.fillStyle = '#f3e4c2';
    c.font = `800 26px ${FONT_LATIN}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('SHIOMI', 304, 28);
    c.font = `600 12px ${FONT_LATIN}`;
    c.fillStyle = '#d9c29a';
    c.fillText('MODEL SR-52', 304, 48);
    // dial
    c.fillStyle = '#f8f0d8';
    c.beginPath(); c.arc(302, 100, 48, 0, TAU); c.fill();
    c.strokeStyle = '#e7b95c'; c.lineWidth = 6;
    c.beginPath(); c.arc(302, 100, 48, 0, TAU); c.stroke();
    c.strokeStyle = '#2f4a54'; c.lineCap = 'round';
    for (let i = 0; i <= 12; i++) {
      const a = PI * 0.8 + (i / 12) * PI * 1.4;
      c.lineWidth = i % 3 === 0 ? 3.5 : 1.8;
      c.beginPath();
      c.moveTo(302 + Math.cos(a) * 42, 100 + Math.sin(a) * 42);
      c.lineTo(302 + Math.cos(a) * (i % 3 === 0 ? 31 : 36), 100 + Math.sin(a) * (i % 3 === 0 ? 31 : 36));
      c.stroke();
    }
    c.fillStyle = '#3a5d68';
    c.font = `700 10px ${FONT_LATIN}`;
    c.fillText('53', 270, 122); c.fillText('80', 288, 138); c.fillText('120', 314, 138); c.fillText('160', 336, 120);
    // needle
    const na = PI * 0.8 + 0.62 * PI * 1.4;
    c.strokeStyle = '#e0523f'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(302, 100); c.lineTo(302 + Math.cos(na) * 38, 100 + Math.sin(na) * 38); c.stroke();
    c.fillStyle = '#3a2a22'; c.beginPath(); c.arc(302, 100, 6, 0, TAU); c.fill();
    c.fillStyle = '#d9c29a';
    c.font = `700 13px ${FONT_LATIN}`;
    c.fillText('AM', 302, 162);
    // knobs
    for (const kx of [278, 330]) {
      c.fillStyle = '#33241d';
      c.beginPath(); c.arc(kx, 194, 17, 0, TAU); c.fill();
      c.strokeStyle = '#e7b95c'; c.lineWidth = 3;
      c.beginPath(); c.arc(kx, 194, 17, 0, TAU); c.stroke();
      c.fillStyle = '#f3e4c2';
      c.fillRect(kx - 1.5, 180, 3, 7);
    }
  });
  {
    const rg = new THREE.Group();
    rg.position.set(TX, 0.673, TZ);
    rg.rotation.y = 0.55;
    g.add(rg);
    erbox(rg, 0.36, 0.22, 0.145, toon(0x7d5238), 0, 0.115, 0, { radius: 0.04, edgeOpacity: 0.48, edgeColor: COLORS.inkWarm });
    plate(rg, radioTex, 0.325, 0.2, 0, 0.116, 0.0745, 0);
    // 3D knobs
    for (const kx of [0.065, 0.109]) {
      ecyl(rg, 0.017, 0.019, 0.026, toon(0x33241d), kx, 0.116 - 0.045, 0.086, { rot: [PI / 2, 0, 0], segments: 10, edge: true, edgeOpacity: 0.35, edgeThreshold: 42 });
    }
    // carry handle
    etorus(rg, 0.11, 0.012, toon(0x56382a), 0, 0.232, 0, { rs: 6, ts: 16, arc: PI });
    // feet + tiny power jewel
    for (const fx of [-0.13, 0.13]) ebox(rg, 0.04, 0.012, 0.1, toon(0x3a2a22), fx, 0.003, 0, { edge: false });
    esphere(rg, 0.011, emissive(0x9ff0c0, 1.0), -0.145, 0.175, 0.075, { ws: 8, hs: 6 });
    // telescopic antenna
    ecyl(rg, 0.006, 0.009, 0.46, steel, -0.205, 0.44, -0.04, { rot: [0, 0, 0.38], segments: 6 });
    esphere(rg, 0.018, steel, -0.29, 0.652, -0.04, { ws: 8, hs: 6 });
    esphere(rg, 0.022, toon(0x3a2a22), -0.12, 0.228, -0.04, { ws: 8, hs: 6 });
  }

  // =========================================================================
  // Subtle sun shaft + dust motes through the front glass
  // =========================================================================
  const beamTex = canvasTexture(64, 256, (c, Wd, Hd) => {
    const g2 = c.createLinearGradient(0, 0, 0, Hd);
    g2.addColorStop(0, 'rgba(255,246,214,0)');
    g2.addColorStop(0.1, 'rgba(255,244,206,0.85)');
    g2.addColorStop(0.6, 'rgba(255,236,186,0.38)');
    g2.addColorStop(1, 'rgba(255,232,178,0)');
    c.fillStyle = g2;
    c.fillRect(0, 0, Wd, Hd);
    c.globalCompositeOperation = 'destination-in';
    const gh = c.createLinearGradient(0, 0, Wd, 0);
    gh.addColorStop(0, 'rgba(0,0,0,0)');
    gh.addColorStop(0.28, 'rgba(0,0,0,0.95)');
    gh.addColorStop(0.72, 'rgba(0,0,0,0.95)');
    gh.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = gh;
    c.fillRect(0, 0, Wd, Hd);
  });
  const beamMat = new THREE.MeshBasicMaterial({ map: beamTex, color: 0xffe8b8, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  {
    const tl = [IX1 - 0.02, 2.34, 4.98], tr = [IX1 - 0.02, 2.34, 6.12], br = [-9.95, FY + 0.03, 5.92], bl = [-9.95, FY + 0.03, 4.74];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...tl, ...tr, ...br, ...bl]), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]), 2));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    const bm = new THREE.Mesh(geo, beamMat);
    bm.renderOrder = 5;
    bm.frustumCulled = false;
    g.add(bm);
  }
  const N_D = 20;
  const dBase = new Float32Array(N_D * 3), dPh = new Float32Array(N_D), dPos = new Float32Array(N_D * 3);
  for (let i = 0; i < N_D; i++) {
    dBase[i * 3] = randRange(rng, -9.95, -9.0);
    dBase[i * 3 + 1] = randRange(rng, 0.35, 2.25);
    dBase[i * 3 + 2] = randRange(rng, 4.85, 6.05);
    dPh[i] = rng() * TAU;
    dPos[i * 3] = dBase[i * 3]; dPos[i * 3 + 1] = dBase[i * 3 + 1]; dPos[i * 3 + 2] = dBase[i * 3 + 2];
  }
  const dGeo = new THREE.BufferGeometry();
  dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  const dMat = new THREE.PointsMaterial({ map: dotTex(), color: 0xfff2cf, size: 0.04, transparent: true, opacity: 0.62, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false });
  const dPts = new THREE.Points(dGeo, dMat);
  dPts.frustumCulled = false;
  dPts.renderOrder = 6;
  g.add(dPts);

  onUpdate((t) => {
    beamMat.opacity = 0.12 + 0.05 * Math.sin(t * 0.5 + 0.6);
    const arr = dGeo.attributes.position.array;
    for (let i = 0; i < N_D; i++) {
      const ph = dPh[i];
      arr[i * 3] = dBase[i * 3] + Math.sin(t * 0.22 + ph * 1.6) * 0.11;
      arr[i * 3 + 1] = dBase[i * 3 + 1] + Math.sin(t * 0.3 + ph) * 0.17;
      arr[i * 3 + 2] = dBase[i * 3 + 2] + Math.cos(t * 0.19 + ph) * 0.12;
    }
    dGeo.attributes.position.needsUpdate = true;
    dMat.opacity = 0.58 + 0.16 * Math.sin(t * 0.7 + 1.2);
  });
}
