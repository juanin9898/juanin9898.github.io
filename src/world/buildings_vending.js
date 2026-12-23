// 潮見港 · retro Japanese drink vending machine + rusty corrugated rain canopy,
// dripping edge, pull-tab recycle bin, concrete step pad.
import { VENDING, COLORS } from '../core/constants.js';
import { onUpdate } from '../core/utils.js';
import {
  THREE, toon, emissive, glass, ebox, erbox, ecyl, esphere, etorus, plate, decal,
  glowSprite, corrugatedTex, mapMat, cloneTex, bgBox, streakTex, blobTex,
  drawWaves, roundedRect2D, ring, canvasTexture,
  lerp, mulberry32, TAU, FONT_JP, FONT_SERIF, FONT_HAND, FONT_LATIN,
} from './buildings_common.js';

export function createVending() {
  const g = new THREE.Group();
  g.name = 'vending';
  const PI = Math.PI;
  const V = VENDING;
  const rng = mulberry32(1968);

  const trimDeep = toon(0x2f7780);
  const trimTeal = toon(0x4fa9a6);
  const iron = toon(0x2f464d);
  const ironDk = toon(0x23383f);
  const rust = toon(0xb76847);
  const rustDk = toon(0x874b3c);
  const cream = toon(0xf3efe1);
  const steel = toon(0xbccacd);
  const steelLt = toon(0xe4ebea);
  const stoneKick = toon(0xd9ddd5);

  // -------------------------------------------------------------------------
  // Concrete step pad + wet spots on the quay
  // -------------------------------------------------------------------------
  ebox(g, 1.02, 0.09, 1.18, stoneKick, -10.70, 0.045, 8.98, { edgeOpacity: 0.42 });
  ebox(g, 1.06, 0.03, 1.22, toon(0xe8e5da), -10.70, 0.016, 8.98, { edgeOpacity: 0.35 });
  const wet = blobTex('rgba(236,253,253,0.86)', 'rgba(190,235,240,0.46)', 'rgba(160,220,230,0)');
  decal(g, wet, 1.25, 0.8, -10.28, 0.006, 9.42, 0, { rx: -PI / 2, rz: 0.3, opacity: 0.75 });
  decal(g, wet, 0.9, 0.6, -10.3, 0.006, 8.5, 0, { rx: -PI / 2, rz: -0.2, opacity: 0.65 });

  // -------------------------------------------------------------------------
  // Rain canopy: two thin iron posts + cantilever arms + corrugated roof
  // -------------------------------------------------------------------------
  const roofX = -10.64, roofZ = 8.97, roofY = 2.36;
  const postX = -10.14, postZA = 8.40, postZB = 9.55;
  for (const pz of [postZA, postZB]) {
    // flange + bolts
    ecyl(g, 0.075, 0.085, 0.035, ironDk, postX, 0.02, pz, { segments: 10 });
    for (let k = 0; k < 4; k++) {
      const a = k * PI / 2 + PI / 4;
      ecyl(g, 0.014, 0.014, 0.02, steel, postX + Math.cos(a) * 0.055, 0.042, pz + Math.sin(a) * 0.055, { segments: 6 });
    }
    ecyl(g, 0.03, 0.034, 2.22, iron, postX, 1.15, pz, { segments: 10 });
    etorus(g, 0.036, 0.012, ironDk, postX, 0.55, pz, { rs: 6, ts: 14 });
    etorus(g, 0.036, 0.012, ironDk, postX, 1.7, pz, { rs: 6, ts: 14 });
    // rust collar at base
    ecyl(g, 0.038, 0.042, 0.2, rust, postX, 0.14, pz, { segments: 10 });
    // cantilever arm back to the wall side
    ebox(g, 1.12, 0.045, 0.045, iron, postX - 0.55, 2.2, pz, { edgeOpacity: 0.45 });
    // diagonal brace
    ebox(g, 0.62, 0.035, 0.035, iron, postX - 0.25, 2.03, pz, { rot: [0, 0, 0.56], edgeOpacity: 0.42 });
    // roof purlin cleat
    ebox(g, 0.05, 0.06, 0.06, ironDk, postX - 1.04, 2.2, pz, { edgeOpacity: 0.4 });
  }
  // cross tie between the two arms (front)
  ebox(g, 0.04, 0.04, 1.2, iron, postX - 0.5, 2.2, 8.975, { edgeOpacity: 0.42 });
  // corrugated roof (sloping down toward the street +X)
  const canTex = corrugatedTex('#c6d2cc', '#eef1ea', '#90a5a3', 7, false);
  const canMat = (len) => mapMat(canTex, len / 0.6, 1);
  const roofGrp = new THREE.Group();
  roofGrp.position.set(roofX, roofY, roofZ);
  roofGrp.rotation.z = -0.1;
  g.add(roofGrp);
  ebox(roofGrp, 1.24, 0.035, 1.42, canMat(1.42), 0, 0, 0, { edgeOpacity: 0.46 });
  // rusty patches & battens along the roof slope
  for (const bz of [-0.5, 0, 0.5]) ebox(roofGrp, 1.26, 0.028, 0.045, ironDk, 0, 0.03, bz, { edgeOpacity: 0.38 });
  const rustSoft = toon(0xcf9a78);
  for (const [rx, rz, rw, rd] of [[0.44, -0.46, 0.2, 0.26], [-0.48, 0.42, 0.16, 0.3], [0.34, 0.5, 0.18, 0.14]]) {
    ebox(roofGrp, rw, 0.01, rd, rustSoft, rx, 0.021, rz, { edge: false });
  }
  // front fascia trim (rusty enamel edge) + side trims
  ebox(g, 0.035, 0.1, 1.46, toon(0x6f9d9f), postX + 0.115, 2.255, roofZ, { edgeOpacity: 0.46 });
  ebox(g, 0.06, 0.035, 1.46, rust, postX + 0.12, 2.31, roofZ, { edgeOpacity: 0.42 });
  for (const ez of [roofZ - 0.72, roofZ + 0.72]) ebox(g, 1.26, 0.075, 0.03, toon(0x6f9d9f), roofX, 2.34, ez, { rot: [0, 0, -0.1], edgeOpacity: 0.44 });
  // front edge rust drips decal
  decal(g, streakTex(61, '146,82,55', 8), 0.46, 0.2, postX + 0.137, 2.2, roofZ - 0.3, PI / 2, { opacity: 0.85 });

  // warm bulb under the canopy + the single vending point light
  ecyl(g, 0.006, 0.006, 0.24, ironDk, roofX + 0.22, 2.16, roofZ, { segments: 6 });
  ecyl(g, 0.07, 0.03, 0.07, trimDeep, roofX + 0.22, 2.06, roofZ, { segments: 12 });
  esphere(g, 0.045, emissive(0xffe9b6, 1.05), roofX + 0.22, 2.0, roofZ, { ws: 12, hs: 8 });
  glowSprite(g, roofX + 0.22, 2.0, roofZ, 0.8, 0.45);
  const light = new THREE.PointLight(0xffd9a0, 3.2, 4.5, 2);
  light.position.set(-10.25, 2.02, 8.98);
  g.add(light);

  // animated drips from the canopy edge
  const dropMat = new THREE.MeshBasicMaterial({ color: 0xe2f7fa, transparent: true, opacity: 0.78, depthWrite: false, toneMapped: false });
  const drips = [];
  for (let i = 0; i < 5; i++) {
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), dropMat);
    d.position.set(postX + 0.14, 2.2, 8.46 + i * 0.25);
    d.renderOrder = 4;
    g.add(d);
    drips.push({ m: d, z: 8.44 + i * 0.255 + (i % 2) * 0.04, ph: i * 0.37 + 0.15, sp: 0.95 + (i % 3) * 0.12 });
  }
  onUpdate((t) => {
    for (const d of drips) {
      const k = ((t * d.sp + d.ph) % 1 + 1) % 1;
      const y = 2.2 - k * k * 2.16;
      d.m.position.set(postX + 0.145, Math.max(0.02, y), d.z);
      d.m.scale.set(1, 1 + Math.min(1, k * 2.2) * 0.9, 1);
      d.m.material.opacity = 0.78;
    }
  });

  // -------------------------------------------------------------------------
  // Vending machine body (local +Z = world +X front; local -X = world +Z side)
  // -------------------------------------------------------------------------
  const mg = new THREE.Group();
  mg.position.set(V.x, 0.09, V.z);
  mg.rotation.y = V.yaw;
  g.add(mg);

  // base plinth + rust corners
  erbox(mg, 0.95, 0.11, 0.69, iron, 0, 0.055, 0, { radius: 0.03, edgeOpacity: 0.48 });
  erbox(mg, 0.18, 0.09, 0.03, rust, -0.37, 0.055, 0.348, { radius: 0.02, edgeOpacity: 0.35 });
  erbox(mg, 0.13, 0.075, 0.03, rust, 0.37, 0.05, 0.348, { radius: 0.02, edgeOpacity: 0.35 });
  erbox(mg, 0.03, 0.1, 0.24, rust, -0.478, 0.07, 0.14, { radius: 0.02, edgeOpacity: 0.35 });
  erbox(mg, 0.03, 0.1, 0.2, rust, 0.478, 0.07, 0.14, { radius: 0.02, edgeOpacity: 0.35 });
  // body
  erbox(mg, 0.98, 1.69, 0.72, cream, 0, 0.945, 0, { radius: 0.075, radiusSegments: 3, edgeOpacity: 0.5 });
  // teal top cap
  erbox(mg, 0.995, 0.06, 0.735, trimTeal, 0, 1.815, 0, { radius: 0.028, edgeOpacity: 0.48 });
  // rounded corner trim strips on the front face
  ebox(mg, 0.035, 1.6, 0.03, trimTeal, -0.455, 0.96, 0.352, { edgeOpacity: 0.42 });
  ebox(mg, 0.035, 1.6, 0.03, trimTeal, 0.455, 0.96, 0.352, { edgeOpacity: 0.42 });

  // ---- header lightbox 「DRINK / つめた〜い」 -------------------------------
  const headTex = canvasTexture(640, 184, (c, Wd, Hd) => {
    const bg = c.createLinearGradient(0, 0, 0, Hd);
    bg.addColorStop(0, '#fdf7e2');
    bg.addColorStop(1, '#f5e7c0');
    c.fillStyle = bg;
    c.fillRect(0, 0, Wd, Hd);
    // teal lower band with waves
    c.fillStyle = '#3f9fa3';
    c.fillRect(0, 120, Wd, 64);
    drawWaves(c, 8, 134, 170, '#bfe8e2', 4);
    drawWaves(c, Wd - 178, 134, 170, '#bfe8e2', 4);
    // sun + big DRINK
    c.fillStyle = '#ffb347';
    c.beginPath(); c.arc(92, 62, 40, 0, TAU); c.fill();
    c.strokeStyle = '#ffb347'; c.lineWidth = 6; c.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      c.beginPath(); c.moveTo(92 + Math.cos(a) * 48, 62 + Math.sin(a) * 48); c.lineTo(92 + Math.cos(a) * 60, 62 + Math.sin(a) * 60); c.stroke();
    }
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    c.font = `italic 900 92px ${FONT_LATIN}`;
    c.lineWidth = 12;
    c.strokeStyle = '#ffffff';
    c.strokeText('DRINK', 320, 70);
    c.fillStyle = '#ff6c4b';
    c.fillText('DRINK', 320, 70);
    c.font = `800 30px ${FONT_JP}`;
    c.fillStyle = '#2c767e';
    c.fillText('潮見サイダー', 556, 44);
    c.font = `700 18px ${FONT_LATIN}`;
    c.fillText('SHIOMI', 556, 78);
    c.font = `800 38px ${FONT_JP}`;
    c.fillStyle = '#fbf6e4';
    c.fillText('つめた〜い', Wd / 2, 152);
    // snowflakes
    for (const fx of [232, 408]) {
      c.save();
      c.translate(fx, 152);
      c.strokeStyle = '#d8f4f0'; c.lineWidth = 4;
      for (let i = 0; i < 3; i++) { c.rotate(PI / 3); c.beginPath(); c.moveTo(-13, 0); c.lineTo(13, 0); c.stroke(); }
      c.restore();
    }
  });
  erbox(mg, 0.9, 0.3, 0.055, trimDeep, 0, 1.635, 0.345, { radius: 0.02, edgeOpacity: 0.48 });
  plate(mg, headTex, 0.86, 0.25, 0, 1.635, 0.376, 0);

  // ---- display window: 3 rows x 6 drinks ----------------------------------
  const COLX = [-0.35, -0.21, -0.07, 0.07, 0.21, 0.35];
  const dispTex = canvasTexture(560, 580, (c, Wd, Hd) => {
    // layout: 6 columns x 3 rows
    c.fillStyle = '#f4f8f4';
    c.fillRect(0, 0, Wd, Hd);
    const cw = Wd / 6, rh = Hd / 3;
    const rowBg = [['#e3f5f8', '#f4fcfd'], ['#e6f7ec', '#f6fdf7'], ['#fdf2dc', '#fffaf0']];
    const drinks = [
      // row 0 (top): cans & bottles — orange, melon, cola, milk, tea, water
      [
        { kind: 'can', body: '#ff8a3c', band: '#fff3dc', text: 'ORANGE', cap: '#e46f2a' },
        { kind: 'bottle', body: '#7fd67a', band: '#f6ffe8', text: 'MELON', cap: '#3e9a5a' },
        { kind: 'can', body: '#d24a3c', band: '#f9e9c8', text: 'COLA', cap: '#9e2f2a' },
        { kind: 'bottle', body: '#fbfaf2', band: '#8ccbe6', text: 'MILK', cap: '#5aa6cf' },
        { kind: 'bottle', body: '#c98f3d', band: '#f8edc8', text: 'TEA', cap: '#7c5627' },
        { kind: 'bottle', body: '#a9e1ee', band: '#ffffff', text: 'WATER', cap: '#4fa9c6' },
      ],
      // row 1 (middle)
      [
        { kind: 'bottle', body: '#ff9d4f', band: '#fff6e2', text: 'みかん', cap: '#e2702c' },
        { kind: 'can', body: '#8ad98a', band: '#fbfff0', text: 'MELON', cap: '#4ba35c' },
        { kind: 'can', body: '#4b8ed6', band: '#f2f8ff', text: 'SODA', cap: '#2f6bb0' },
        { kind: 'bottle', body: '#f7f3e6', band: '#ffd166', text: 'LATTE', cap: '#c79a5a' },
        { kind: 'can', body: '#58b5a6', band: '#f0fbf6', text: 'RYOKUCHA', cap: '#2f8279' },
        { kind: 'bottle', body: '#bfe9f4', band: '#7fcbe2', text: 'SPORT', cap: '#3f9cc4' },
      ],
      // row 2 (bottom)
      [
        { kind: 'can', body: '#ffb347', band: '#fff4de', text: 'LEMON', cap: '#e0942c', sold: true },
        { kind: 'bottle', body: '#f0a07a', band: '#fff2e6', text: 'MOMO', cap: '#d67b58' },
        { kind: 'can', body: '#e85d4f', band: '#fff0e6', text: 'COLA', cap: '#b33d34' },
        { kind: 'bottle', body: '#f6f2e2', band: '#e9806e', text: 'ICHIGO', cap: '#d9604f' },
        { kind: 'bottle', body: '#b98a4a', band: '#f6e7c2', text: 'ほうじ茶', cap: '#7d5a2e' },
        { kind: 'can', body: '#8fd0e6', band: '#ffffff', text: 'CIDER', cap: '#4b9fc0' },
      ],
    ];
    for (let r = 0; r < 3; r++) {
      const y0 = r * rh;
      const g2 = c.createLinearGradient(0, y0, 0, y0 + rh);
      g2.addColorStop(0, rowBg[r][0]);
      g2.addColorStop(0.72, rowBg[r][1]);
      g2.addColorStop(1, rowBg[r][1]);
      c.fillStyle = g2;
      c.fillRect(0, y0, Wd, rh);
      // back glow strip
      c.fillStyle = 'rgba(255,255,255,0.5)';
      c.fillRect(0, y0 + 10, Wd, 16);
      for (let i = 0; i < 6; i++) {
        const d = drinks[r][i];
        const cx = i * cw + cw / 2, base = y0 + rh - 34;
        // soft drop shadow on shelf
        c.fillStyle = 'rgba(40,80,90,0.16)';
        c.beginPath(); c.ellipse(cx, base + 2, 30, 7, 0, 0, TAU); c.fill();
        if (d.kind === 'can') {
          const w = 52, h = 104;
          const cg = c.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
          cg.addColorStop(0, d.cap);
          cg.addColorStop(0.25, d.body);
          cg.addColorStop(0.62, d.body);
          cg.addColorStop(1, d.cap);
          c.fillStyle = cg;
          roundedRect2D(c, cx - w / 2, base - h, w, h, 9);
          c.fill();
          // highlight strip
          c.fillStyle = 'rgba(255,255,255,0.42)';
          c.fillRect(cx - w / 2 + 8, base - h + 8, 7, h - 16);
          // lid
          c.fillStyle = '#dfe7e8';
          c.beginPath(); c.ellipse(cx, base - h + 4, w / 2 - 2, 7, 0, 0, TAU); c.fill();
          c.fillStyle = '#9fb2b8';
          c.beginPath(); c.ellipse(cx, base - h + 4, w / 2 - 9, 4, 0, 0, TAU); c.fill();
          // label band
          c.fillStyle = d.band;
          c.fillRect(cx - w / 2 + 2, base - h * 0.66, w - 4, h * 0.34);
          c.fillStyle = d.cap;
          c.font = `800 ${d.text.length > 5 ? 11 : 14}px ${FONT_LATIN}`;
          c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText(d.text, cx, base - h * 0.49);
        } else {
          const bw = 50, bh = 92, nw = 16, nh = 26;
          const cg = c.createLinearGradient(cx - bw / 2, 0, cx + bw / 2, 0);
          cg.addColorStop(0, d.cap);
          cg.addColorStop(0.3, d.body);
          cg.addColorStop(0.65, d.body);
          cg.addColorStop(1, d.cap);
          // body
          c.fillStyle = cg;
          roundedRect2D(c, cx - bw / 2, base - bh, bw, bh, 12);
          c.fill();
          // neck
          c.fillStyle = d.body;
          roundedRect2D(c, cx - nw / 2, base - bh - nh + 4, nw, nh + 8, 5);
          c.fill();
          // cap
          c.fillStyle = d.cap;
          roundedRect2D(c, cx - nw / 2 - 2, base - bh - nh - 8, nw + 4, 14, 4);
          c.fill();
          // highlight
          c.fillStyle = 'rgba(255,255,255,0.5)';
          c.fillRect(cx - bw / 2 + 9, base - bh + 10, 6, bh - 22);
          // label
          c.fillStyle = d.band;
          c.fillRect(cx - bw / 2 + 1, base - bh * 0.68, bw - 2, bh * 0.4);
          c.fillStyle = d.cap;
          c.font = `800 ${d.text.length > 3 ? 12 : 16}px ${FONT_JP}`;
          c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText(d.text, cx, base - bh * 0.48);
        }
        if (d.sold) {
          // red SOLD OUT ribbon
          c.save();
          c.translate(cx, base - 52);
          c.rotate(-0.14);
          c.fillStyle = '#e0463c';
          c.fillRect(-36, -14, 72, 28);
          c.fillStyle = '#fff';
          c.font = `800 17px ${FONT_LATIN}`;
          c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText('SOLD OUT', 0, 1);
          c.restore();
          c.fillStyle = 'rgba(60,80,86,0.35)';
          roundedRect2D(c, cx - 26, base - 104, 52, 104, 9);
          c.fill();
        }
      }
      // shelf lip
      c.fillStyle = '#3b8a92';
      c.fillRect(0, y0 + rh - 26, Wd, 26);
      c.fillStyle = 'rgba(255,255,255,0.28)';
      c.fillRect(0, y0 + rh - 26, Wd, 4);
      // price tags on the lip
      for (let i = 0; i < 6; i++) {
        const cx = i * cw + cw / 2;
        c.fillStyle = r === 2 && i === 0 ? '#ffd7d0' : '#fbf6e4';
        roundedRect2D(c, cx - 24, y0 + rh - 23, 48, 18, 4);
        c.fill();
        c.fillStyle = '#2c5c66';
        c.font = `800 14px ${FONT_LATIN}`;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(['¥130', '¥140', '¥150', '¥140', '¥150', '¥130'][i], cx, y0 + rh - 13);
      }
      // column separator shadows
      c.fillStyle = 'rgba(50,100,110,0.16)';
      for (let i = 1; i < 6; i++) c.fillRect(i * cw - 2, y0, 4, rh - 26);
    }
  });
  erbox(mg, 0.9, 0.93, 0.05, trimDeep, 0, 0.975, 0.345, { radius: 0.02, edgeOpacity: 0.5 });
  plate(mg, dispTex, 0.84, 0.87, 0, 0.975, 0.376, 0);
  // glass pane over the display + subtle glint
  {
    const gm = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.87), glass(0xc8eef2, 0.12, { roughness: 0.04, clearcoat: 1, depthWrite: false }));
    gm.position.set(0, 0.975, 0.388);
    gm.renderOrder = 12;
    mg.add(gm);
    const glint = canvasTexture(256, 256, (c, Wd, Hd) => {
      c.clearRect(0, 0, Wd, Hd);
      c.fillStyle = 'rgba(255,255,255,0.34)';
      c.beginPath(); c.moveTo(20, 0); c.lineTo(84, 0); c.lineTo(10, Hd); c.lineTo(0, Hd); c.lineTo(0, 90); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.18)';
      c.beginPath(); c.moveTo(112, 0); c.lineTo(140, 0); c.lineTo(58, Hd); c.lineTo(36, Hd); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.3)';
      c.beginPath(); c.moveTo(196, 0); c.lineTo(210, 0); c.lineTo(140, Hd); c.lineTo(128, Hd); c.closePath(); c.fill();
    });
    plate(mg, glint, 0.84, 0.87, 0, 0.975, 0.392, 0, { transparent: true, depthWrite: false, renderOrder: 13, alphaTest: 0.001, opacity: 0.85 });
  }

  // ---- control strip: price buttons + LED + coin slot ----------------------
  erbox(mg, 0.9, 0.16, 0.05, trimTeal, 0, 0.465, 0.345, { radius: 0.02, edgeOpacity: 0.48 });
  const btnDefs = [
    [-0.35, 0xff8a3c], [-0.21, 0x7fd67a], [-0.07, 0xd24a3c], [0.07, 0xf6f2e2], [0.21, 0x58b5a6], [0.35, 0x4b8ed6],
  ];
  for (const [bx, col] of btnDefs) {
    ecyl(mg, 0.026, 0.028, 0.024, toon(col), bx, 0.47, 0.378, { rot: [PI / 2, 0, 0], segments: 12, edge: true, edgeOpacity: 0.4, edgeThreshold: 42 });
    ecyl(mg, 0.014, 0.014, 0.006, steelLt, bx, 0.47, 0.392, { rot: [PI / 2, 0, 0], segments: 10 });
  }
  // small price LED + coin slot plate (right side, below buttons row)
  const ctrlTex = canvasTexture(512, 84, (c, Wd, Hd) => {
    c.fillStyle = '#2f7780';
    c.fillRect(0, 0, Wd, Hd);
    c.fillStyle = '#3d8990';
    roundedRect2D(c, 6, 6, Wd - 12, Hd - 12, 12);
    c.fill();
    // LED display
    c.fillStyle = '#20383c';
    roundedRect2D(c, 26, 18, 150, 48, 8);
    c.fill();
    c.fillStyle = '#7bf2a8';
    c.font = `800 38px ${FONT_LATIN}`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('¥130', 101, 44);
    c.fillStyle = '#f6f1e0';
    c.font = `800 22px ${FONT_JP}`;
    c.fillText('おつり', 232, 30);
    c.font = `700 14px ${FONT_LATIN}`;
    c.fillStyle = '#cdeae6';
    c.fillText('CHANGE', 232, 58);
    c.fillStyle = '#f6f1e0';
    c.font = `800 20px ${FONT_LATIN}`;
    c.fillText('¥10 · ¥50 · ¥100 · ¥500', 378, 44);
    c.font = `700 13px ${FONT_JP}`;
    c.fillStyle = '#cdeae6';
    c.fillText('つり銭 ・ 硬貨', 378, 66);
  });
  plate(mg, ctrlTex, 0.86, 0.12, 0, 0.415, 0.372, 0);
  // real coin slit + return lever + coin return cup on the right
  ebox(mg, 0.03, 0.075, 0.02, toon(0x1d3138), 0.365, 0.49, 0.382, { edgeOpacity: 0.35 });
  ebox(mg, 0.016, 0.055, 0.03, steelLt, 0.31, 0.49, 0.385, { rot: [0, 0, 0.2], edgeOpacity: 0.4 });
  erbox(mg, 0.09, 0.07, 0.03, ironDk, 0.4, 0.36, 0.378, { radius: 0.02, edgeOpacity: 0.4 });

  // ---- dispensing flap at the bottom --------------------------------------
  erbox(mg, 0.62, 0.23, 0.055, trimDeep, -0.1, 0.245, 0.345, { radius: 0.025, edgeOpacity: 0.48 });
  const flapTex = canvasTexture(384, 144, (c, Wd, Hd) => {
    c.fillStyle = '#1e333a';
    c.fillRect(0, 0, Wd, Hd);
    c.fillStyle = 'rgba(255,255,255,0.08)';
    c.fillRect(0, 0, Wd, 22);
    c.fillStyle = '#cfe8e4';
    c.font = `800 26px ${FONT_JP}`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('と り だ し 口', Wd / 2, 20);
  });
  plate(mg, flapTex, 0.56, 0.19, -0.1, 0.248, 0.375, 0);
  erbox(mg, 0.52, 0.12, 0.03, toon(0xa5bdc1), -0.1, 0.235, 0.395, { radius: 0.025, rot: [0.28, 0, 0], edgeOpacity: 0.46 });
  ebox(mg, 0.2, 0.022, 0.022, steelLt, -0.1, 0.262, 0.414, { rot: [0.28, 0, 0], edgeOpacity: 0.35 });

  // bottom front rust streaks + corner grime
  decal(mg, streakTex(71, '138,78,52', 6), 0.2, 0.34, -0.43, 0.22, 0.363, 0, { opacity: 0.85 });
  decal(mg, streakTex(73, '138,78,52', 5), 0.14, 0.3, 0.43, 0.2, 0.363, 0, { opacity: 0.8 });
  decal(mg, streakTex(77, '92,124,124', 5, true), 0.3, 0.3, -0.1, 1.47, 0.38, 0, { opacity: 0.6 });

  // ---- side art + ventilation grille (local -X = world +Z, camera side) ----
  const sideTex = canvasTexture(320, 512, (c, Wd, Hd) => {
    const r = mulberry32(432);
    const bg = c.createLinearGradient(0, 0, 0, Hd);
    bg.addColorStop(0, '#f6f0df');
    bg.addColorStop(0.55, '#efe6d0');
    bg.addColorStop(1, '#e3d6ba');
    c.fillStyle = bg;
    c.fillRect(0, 0, Wd, Hd);
    // big teal wave field
    c.fillStyle = '#4fa9a6';
    c.beginPath();
    c.moveTo(0, 318);
    for (let x = 0; x <= Wd; x += 16) c.lineTo(x, 300 + Math.sin(x * 0.045) * 14);
    c.lineTo(Wd, Hd); c.lineTo(0, Hd); c.closePath();
    c.fill();
    c.fillStyle = '#7fc7c0';
    c.beginPath();
    c.moveTo(0, 356);
    for (let x = 0; x <= Wd; x += 16) c.lineTo(x, 344 + Math.sin(x * 0.05 + 1.3) * 12);
    c.lineTo(Wd, Hd); c.lineTo(0, Hd); c.closePath();
    c.fill();
    drawWaves(c, 22, 392, 276, '#e8f7f2', 5);
    drawWaves(c, 54, 446, 212, '#bfe8e2', 4);
    // orange sun
    c.fillStyle = '#ffb347';
    c.beginPath(); c.arc(228, 118, 62, 0, TAU); c.fill();
    c.strokeStyle = '#ffb347'; c.lineWidth = 7; c.lineCap = 'round';
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU;
      c.beginPath(); c.moveTo(228 + Math.cos(a) * 74, 118 + Math.sin(a) * 74); c.lineTo(228 + Math.cos(a) * 92, 118 + Math.sin(a) * 92); c.stroke();
    }
    c.fillStyle = '#2b666f';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `800 62px ${FONT_SERIF}`;
    c.fillText('潮見', 104, 104);
    c.fillText('サイダー', 160, 196);
    c.font = `700 22px ${FONT_LATIN}`;
    c.fillStyle = '#4f8b8c';
    c.fillText('SHIOMI DRINK  ·  1968', 160, 244);
    c.fillStyle = '#fbf6e4';
    c.font = `800 34px ${FONT_JP}`;
    c.fillText('つめた〜い 一本', 160, 476);
    // rust & grime along bottom
    for (let i = 0; i < 14; i++) {
      c.fillStyle = `rgba(140,80,52,${0.1 + r() * 0.2})`;
      c.fillRect(r() * Wd, Hd - 20 - r() * 52, 6 + r() * 22, 10 + r() * 45);
    }
  });
  plate(mg, sideTex, 0.6, 0.98, -0.494, 1.1, 0.0, -PI / 2);
  // ventilation grilles on both lower sides
  for (const sx of [-1, 1]) {
    const gx = sx * 0.494;
    ebox(mg, 0.016, 0.36, 0.44, toon(0xb9c9c6), gx, 0.34, -0.02, { edgeOpacity: 0.4 });
    for (let k = 0; k < 7; k++) {
      ebox(mg, 0.022, 0.026, 0.36, toon(0x3a555d), gx + sx * 0.004, 0.2 + k * 0.048, -0.02, { edge: false });
    }
  }
  // small sticker on the +Z-visible side upper corner
  const stickerTex = canvasTexture(128, 96, (c, Wd, Hd) => {
    bgBox(c, 3, 3, Wd - 6, Hd - 6, 12, '#ffd348', '#2f7780', 6);
    c.fillStyle = '#2b4d57';
    c.font = `800 30px ${FONT_JP}`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('安心', Wd / 2, 34);
    c.font = `700 18px ${FONT_JP}`;
    c.fillText('国産素材', Wd / 2, 66);
  });
  plate(mg, stickerTex, 0.16, 0.12, -0.499, 1.56, -0.23, -PI / 2);

  // -------------------------------------------------------------------------
  // Pull-tab recycle bin beside the machine + a dropped can
  // -------------------------------------------------------------------------
  {
    const bx = -10.56, bz = 9.76;
    ecyl(g, 0.15, 0.17, 0.56, trimTeal, bx, 0.29, bz, { segments: 16, edge: true, edgeOpacity: 0.42, edgeThreshold: 42 });
    ecyl(g, 0.185, 0.185, 0.075, toon(0xf3eedf), bx, 0.6, bz, { segments: 16, edge: true, edgeOpacity: 0.42, edgeThreshold: 42 });
    etorus(g, 0.185, 0.018, trimDeep, bx, 0.638, bz, { rs: 6, ts: 20 });
    ecyl(g, 0.05, 0.05, 0.02, toon(0x1f353c), bx - 0.075, 0.638, bz + 0.02, { segments: 12 });
    ecyl(g, 0.05, 0.05, 0.02, toon(0x1f353c), bx + 0.075, 0.638, bz - 0.02, { segments: 12 });
    ecyl(g, 0.168, 0.168, 0.03, rust, bx, 0.045, bz, { segments: 16 });
    const lab = canvasTexture(256, 96, (c, Wd, Hd) => {
      bgBox(c, 3, 3, Wd - 6, Hd - 6, 16, '#fbf6e4', '#2f7780', 7);
      c.fillStyle = '#2b666f';
      c.font = `800 46px ${FONT_JP}`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('あきかん', Wd / 2, Hd / 2 + 2);
    });
    const lg = new THREE.Group();
    lg.position.set(bx, 0.36, bz);
    lg.rotation.y = 0.55;
    g.add(lg);
    const lp = plate(lg, lab, 0.26, 0.1, 0, 0, 0.166, 0);
    lp.material.side = THREE.DoubleSide;
    // a couple of cans on / near the bin
    ecyl(g, 0.032, 0.032, 0.11, toon(0xff8a3c), bx + 0.02, 0.66, bz + 0.03, { segments: 10, edge: true, edgeOpacity: 0.35, edgeThreshold: 42 });
    ecyl(g, 0.03, 0.03, 0.11, toon(0xff8a3c), -10.28, 0.13, 9.42, { rot: [PI / 2, 0, 0.6], segments: 10, edge: true, edgeOpacity: 0.35, edgeThreshold: 42 });
    ecyl(g, 0.031, 0.031, 0.11, toon(0x58b5a6), -10.34, 0.13, 8.34, { rot: [PI / 2, 0, -0.9], segments: 10, edge: true, edgeOpacity: 0.35, edgeThreshold: 42 });
  }

  return g;
}
