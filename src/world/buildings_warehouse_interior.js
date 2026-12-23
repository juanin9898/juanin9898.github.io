// 潮見港 · 渔协仓库 interior: real 3D room — linings, floor, chalkboard, racks,
// freezers, foam boxes / crates / barrels, inner door. Props & FX in sibling files.
import { WAREHOUSE, COLORS } from '../core/constants.js';
import {
  THREE, toon, emissive, ebox, erbox, ecyl, esphere, etorus, plate, decal,
  glowSprite, mapMat, beadboardTex, plankTex, streakTex,
  bgBox, drawAnchor, addPaperGrain, ring, canvasTexture,
  lerp, mulberry32, TAU, FONT_JP, FONT_SERIF, FONT_HAND, FONT_LATIN,
} from './buildings_common.js';
import {
  foamBox, blueCrate, openCrate, barrel, ropeCoil, cardboard, fish, chestFreezer,
} from './buildings_warehouse_bits.js';
import { buildWarehouseProps } from './buildings_warehouse_props.js';
import { buildWarehouseFx } from './buildings_warehouse_fx.js';

export function buildWarehouseInterior(g) {
  const W = WAREHOUSE;
  const FY = W.floorY; // 0.045
  const IX0 = W.xMin + 0.14; // -11.31
  const IX1 = W.xMax - 0.14; // -7.09
  const IZ0 = W.zMin + 0.14; // -6.61
  const IZ1 = W.zMax - 0.14; // -0.69
  const xC = (IX0 + IX1) / 2; // -9.2
  const zC = (IZ0 + IZ1) / 2; // -3.65
  const PI = Math.PI;

  const plasterIn = toon(0xf8f1e1);
  const trimTeal = toon(0x4f9c9b);
  const trimDeep = toon(0x2f7780);
  const woodMat = toon(0xca9a69);
  const woodLt = toon(0xdebb8b);
  const woodDk = toon(0x8f6950);
  const steel = toon(0xb9c8cb);
  const steelDk = toon(0x6c858c);
  const rust = toon(0xb76847);
  const orange = toon(0xff7b4d);
  const coral = toon(0xff8d6e);
  const yellow = toon(0xffd348);
  const red = toon(0xef6558);
  const tealSoft = toon(0x62aaa5);
  const crateYellow = toon(0xf4b53f);

  // -------------------------------------------------------------------------
  // Interior wall linings + teal wainscot
  // -------------------------------------------------------------------------
  const beadTex = beadboardTex('#7aa9a4', '#9dc6bf', '#597f80', 8);
  ebox(g, 0.02, 3.22, 5.9, plasterIn, IX0 + 0.01, 1.62, zC, { edge: false });
  ebox(g, 4.2, 3.22, 0.02, plasterIn, xC, 1.62, IZ0 + 0.01, { edge: false });
  ebox(g, 4.2, 3.22, 0.02, plasterIn, xC, 1.62, IZ1 - 0.01, { edge: false });
  // wainscot panels (0.86 m)
  const wY = FY + 0.43;
  ebox(g, 0.03, 0.86, 5.84, mapMat(beadTex, 6.4, 1), IX0 + 0.027, wY, zC, { edge: false });
  ebox(g, 0.05, 0.06, 5.86, woodDk, IX0 + 0.04, FY + 0.89, zC, { edgeOpacity: 0.4 });
  ebox(g, 4.18, 0.86, 0.03, mapMat(beadTex, 4.6, 1), xC, wY, IZ0 + 0.027, { edge: false });
  ebox(g, 4.18, 0.06, 0.05, woodDk, xC, FY + 0.89, IZ0 + 0.04, { edgeOpacity: 0.4 });
  ebox(g, 4.18, 0.86, 0.03, mapMat(beadTex, 4.6, 1), xC, wY, IZ1 - 0.027, { edge: false });
  ebox(g, 4.18, 0.06, 0.05, woodDk, xC, FY + 0.89, IZ1 - 0.04, { edgeOpacity: 0.4 });

  // -------------------------------------------------------------------------
  // Floor (wet grey concrete)
  // -------------------------------------------------------------------------
  const floorTex = canvasTexture(512, 512, (ctx, Wd, Hd) => {
    const r = mulberry32(404);
    ctx.fillStyle = '#d6dddb';
    ctx.fillRect(0, 0, Wd, Hd);
    for (let i = 0; i < 110; i++) {
      const x = r() * Wd, y = r() * Hd, rad = 18 + r() * 86;
      const g2 = ctx.createRadialGradient(x, y, 0, x, y, rad);
      const pickV = r();
      if (pickV > 0.62) g2.addColorStop(0, 'rgba(146,186,188,0.30)');
      else if (pickV > 0.32) g2.addColorStop(0, 'rgba(246,250,246,0.36)');
      else g2.addColorStop(0, 'rgba(118,150,152,0.17)');
      g2.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g2;
      ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.fill();
    }
    // expansion joints
    ctx.strokeStyle = 'rgba(108,140,142,0.45)';
    ctx.lineWidth = 3;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath(); ctx.moveTo(i * Wd / 4, 0); ctx.lineTo(i * Wd / 4, Hd); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * Hd / 4); ctx.lineTo(Wd, i * Hd / 4); ctx.stroke();
    }
    // wet sheen band toward the door side (canvas right edge = +? symmetric enough)
    for (let i = 0; i < 12; i++) {
      const x = 330 + r() * 150, y = 80 + r() * 340, rad = 26 + r() * 46;
      const g3 = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g3.addColorStop(0, 'rgba(236,252,252,0.42)');
      g3.addColorStop(0.6, 'rgba(170,216,222,0.20)');
      g3.addColorStop(1, 'rgba(170,216,222,0)');
      ctx.fillStyle = g3;
      ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.fill();
    }
    // a hairline crack
    ctx.strokeStyle = 'rgba(92,120,124,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(90, 400); ctx.lineTo(130, 372); ctx.lineTo(160, 384); ctx.lineTo(205, 345); ctx.lineTo(232, 350);
    ctx.stroke();
  });
  const floorM = new THREE.Mesh(new THREE.PlaneGeometry(4.22, 5.92), toon(0xffffff, { map: floorTex }));
  floorM.rotation.x = -PI / 2;
  floorM.position.set(xC, FY, zC);
  floorM.receiveShadow = true;
  g.add(floorM);

  // -------------------------------------------------------------------------
  // Back wall chalkboard 「本日のせり」 + low cabinet underneath
  // -------------------------------------------------------------------------
  const CB_Z = -4.85, CB_Y = 1.8, CB_W = 2.46, CB_H = 1.3;
  const chalkBigTex = canvasTexture(1024, 540, (ctx, Wd, Hd) => {
    const r = mulberry32(88);
    ctx.fillStyle = '#203638';
    ctx.fillRect(0, 0, Wd, Hd);
    for (let i = 0; i < 60; i++) {
      const x = r() * Wd, y = r() * Hd, rad = 20 + r() * 90;
      const g2 = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g2.addColorStop(0, `rgba(190,220,210,${0.03 + r() * 0.05})`);
      g2.addColorStop(1, 'rgba(190,220,210,0)');
      ctx.fillStyle = g2;
      ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.fill();
    }
    // faint erased writing
    ctx.save();
    ctx.globalAlpha = 0.085;
    ctx.fillStyle = '#e9f2e6';
    ctx.font = `700 46px ${FONT_HAND}`;
    ctx.fillText('シケ 中止', 650, 96);
    ctx.fillText('タイ 2,900', 610, 430);
    ctx.restore();
    // eraser swipes
    for (let i = 0; i < 5; i++) {
      ctx.strokeStyle = 'rgba(220,236,224,0.055)';
      ctx.lineWidth = 26;
      ctx.beginPath();
      const y = 150 + i * 78;
      ctx.moveTo(50, y);
      ctx.quadraticCurveTo(500, y - 18, 980, y + 8);
      ctx.stroke();
    }
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f1f3e2';
    ctx.font = `800 70px ${FONT_HAND}`;
    ctx.fillText('本日のせり', 56, 62);
    ctx.strokeStyle = '#ffe08a';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(52, 106); ctx.quadraticCurveTo(210, 94, 420, 110); ctx.stroke();
    ctx.font = `700 32px ${FONT_HAND}`;
    ctx.fillStyle = '#ffd98a';
    ctx.fillText('8月17日(土) 大潮', 520, 58);
    ctx.fillStyle = '#bfe8e2';
    ctx.font = `700 28px ${FONT_HAND}`;
    ctx.fillText('潮見港地方卸売市場', 706, 102);
    ctx.strokeStyle = 'rgba(225,238,226,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(40, 140); ctx.lineTo(984, 140); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(512, 152); ctx.lineTo(512, 500); ctx.stroke();
    const row = (x, y, name, price, col) => {
      ctx.fillStyle = '#f1f3e2';
      ctx.font = `800 44px ${FONT_HAND}`;
      ctx.fillText(name, x, y);
      ctx.fillStyle = col;
      ctx.font = `800 46px ${FONT_HAND}`;
      ctx.fillText(price, x + 172, y);
      ctx.strokeStyle = 'rgba(241,243,226,0.5)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x, y + 32); ctx.lineTo(x + 404, y + 28); ctx.stroke();
    };
    const left = [['ヒラメ', '¥1,800', '#9be3d6'], ['アジ', '¥900', '#ffd98a'], ['タイ', '¥2,400', '#ffb59a'], ['タコ', '¥1,200', '#bfe4ff']];
    const right = [['サバ', '¥650', '#ffd98a'], ['イカ', '¥1,500', '#9be3d6'], ['カンパチ', '¥2,100', '#ffd98a'], ['カキ', '¥1,000', '#bfe4ff']];
    left.forEach((a, i) => row(56, 194 + i * 84, a[0], a[1], a[2]));
    right.forEach((a, i) => row(544, 194 + i * 84, a[0], a[1], a[2]));
    // doodles (bottom strip, clear of the price rows)
    ctx.strokeStyle = '#ffe08a';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(898, 510, 34, 17, -0.2, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(928, 505); ctx.lineTo(960, 492); ctx.lineTo(956, 528); ctx.closePath(); ctx.stroke();
    ctx.fillStyle = '#ffe08a';
    ctx.font = `700 28px ${FONT_HAND}`;
    ctx.fillText('★高値 タイ', 560, 512);
  });
  ebox(g, 0.055, CB_H + 0.12, CB_W + 0.12, woodDk, IX0 + 0.03, CB_Y, CB_Z, { edgeOpacity: 0.48 });
  plate(g, chalkBigTex, CB_W, CB_H, IX0 + 0.061, CB_Y, CB_Z, PI / 2);
  // chalk ledge + sticks + eraser
  ebox(g, 0.1, 0.035, CB_W + 0.06, woodLt, IX0 + 0.075, CB_Y - CB_H / 2 - 0.075, CB_Z, { edgeOpacity: 0.42 });
  ebox(g, 0.03, 0.03, 0.14, toon(0xf6f4e6), IX0 + 0.1, CB_Y - CB_H / 2 - 0.045, CB_Z - 0.7, { edgeOpacity: 0.3 });
  ebox(g, 0.03, 0.03, 0.1, toon(0xffd98a), IX0 + 0.1, CB_Y - CB_H / 2 - 0.045, CB_Z - 0.42, { edgeOpacity: 0.3 });
  ebox(g, 0.03, 0.03, 0.12, toon(0xb8e6e0), IX0 + 0.1, CB_Y - CB_H / 2 - 0.045, CB_Z + 0.5, { edgeOpacity: 0.3 });
  ebox(g, 0.075, 0.055, 0.16, woodMat, IX0 + 0.09, CB_Y - CB_H / 2 - 0.035, CB_Z + 0.92, { edgeOpacity: 0.4 });
  ebox(g, 0.08, 0.03, 0.16, toon(0x4a5f66), IX0 + 0.09, CB_Y - CB_H / 2 - 0.065, CB_Z + 0.92, { edge: false });

  // low storage cabinet under the chalkboard
  const cabX = IX0 + 0.21, cabZ = CB_Z, cabL = 2.42;
  ebox(g, 0.42, 0.72, cabL, woodMat, cabX, FY + 0.38, cabZ, { edgeOpacity: 0.45 });
  ebox(g, 0.47, 0.055, cabL + 0.06, woodLt, cabX + 0.015, FY + 0.77, cabZ, { edgeOpacity: 0.45 });
  for (let i = 0; i < 3; i++) {
    const dz = cabZ + (i - 1) * 0.78;
    ebox(g, 0.03, 0.2, 0.7, woodLt, cabX + 0.225, FY + 0.55, dz, { edgeOpacity: 0.4 });
    ebox(g, 0.03, 0.2, 0.7, woodMat, cabX + 0.225, FY + 0.3, dz, { edgeOpacity: 0.4 });
    ebox(g, 0.035, 0.028, 0.16, trimDeep, cabX + 0.25, FY + 0.55, dz, { edgeOpacity: 0.35 });
    ebox(g, 0.035, 0.028, 0.16, trimDeep, cabX + 0.25, FY + 0.3, dz, { edgeOpacity: 0.35 });
  }
  const cabTop = FY + 0.8;
  foamBox(g, cabX + 0.02, cabTop, cabZ - 0.78, 0.4, 0.2, 0.42, 0.05, { label: false });
  foamBox(g, cabX + 0.02, cabTop, cabZ - 0.25, 0.38, 0.22, 0.4, -0.04, { label: false });
  ropeCoil(g, cabX + 0.02, cabTop, cabZ + 0.42, 0.15, toon(0xf08a50));
  cardboard(g, cabX, cabTop, cabZ + 0.92, 0.36, 0.19, 0.4, 0.04);
  // a little lantern on the cabinet
  ecyl(g, 0.06, 0.07, 0.12, yellow, cabX + 0.06, cabTop + 0.07 + 0.19, cabZ + 0.9, { segments: 10 });
  ecyl(g, 0.03, 0.06, 0.04, trimDeep, cabX + 0.06, cabTop + 0.32, cabZ + 0.9, { segments: 10 });

  // -------------------------------------------------------------------------
  // Rack A on the back wall (right of chalkboard) + contents
  // -------------------------------------------------------------------------
  const rkXb = IX0 + 0.03, rkXf = IX0 + 0.48, rkA = -3.44, rkB = -1.62, rkC = (rkA + rkB) / 2;
  const rkPost = toon(0x3c707c), rkShelf = toon(0xdcb887);
  for (const zz of [rkA + 0.03, rkB - 0.03]) for (const xx of [rkXb + 0.03, rkXf - 0.03]) {
    ebox(g, 0.04, 2.42, 0.04, rkPost, xx, FY + 1.21, zz, { edgeOpacity: 0.35 });
  }
  const levels = [0.22, 0.7, 1.16, 1.62, 2.06];
  for (const ly of levels) {
    ebox(g, rkXf - rkXb, 0.035, rkB - rkA, rkShelf, (rkXb + rkXf) / 2, FY + ly, rkC, { edgeOpacity: 0.42 });
    ebox(g, 0.03, 0.06, rkB - rkA, rkPost, rkXf - 0.015, FY + ly + 0.028, rkC, { edgeOpacity: 0.35 });
  }
  // diagonal brace at back
  ebox(g, 0.03, 0.035, 2.2, rkPost, rkXb + 0.02, FY + 1.16, rkC, { rot: [0.86, 0, 0], edge: false });
  const sx = rkXb + 0.24;
  const L = (i) => FY + levels[i] + 0.02;
  // level 0 (0.22)
  foamBox(g, sx, L(0), rkA + 0.25, 0.38, 0.22, 0.4, 0.05, { label: false });
  blueCrate(g, sx, L(0), rkA + 0.72, 0.38, 0.24, 0.4, 0);
  cardboard(g, sx, L(0), rkA + 1.18, 0.36, 0.24, 0.4, 0.03);
  foamBox(g, sx, L(0), rkA + 1.6, 0.4, 0.24, 0.4, -0.04);
  // level 1 (0.70)
  blueCrate(g, sx, L(1), rkA + 0.24, 0.38, 0.27, 0.4, 0);
  foamBox(g, sx, L(1), rkA + 0.72, 0.42, 0.24, 0.42, 0.03, { label: false });
  ecyl(g, 0.11, 0.09, 0.24, tealSoft, sx, L(1) + 0.12, rkA + 1.16, { segments: 12, edge: true, edgeOpacity: 0.32, edgeThreshold: 42 });
  ring(g, 0.112, 0.014, trimDeep, sx, L(1) + 0.24, rkA + 1.16, [PI / 2, 0, 0], { rs: 6, ts: 14 });
  erbox(g, 0.38, 0.14, 0.42, toon(0x4da88f), sx, L(1) + 0.07, rkA + 1.6, { radius: 0.06, edgeOpacity: 0.4 });
  ebox(g, 0.39, 0.035, 0.14, toon(0xf0e2bc), sx, L(1) + 0.085, rkA + 1.6, { edge: false });
  // level 2 (1.16)
  cardboard(g, sx, L(2), rkA + 0.3, 0.36, 0.28, 0.44, 0);
  foamBox(g, sx, L(2), rkA + 0.8, 0.4, 0.25, 0.4, -0.03);
  const canCols = [orange, yellow, tealSoft, red];
  canCols.forEach((c, i) => {
    ecyl(g, 0.058, 0.058, 0.16, c, sx, L(2) + 0.08, rkA + 1.16 + i * 0.125, { segments: 10, edge: false });
    ecyl(g, 0.05, 0.05, 0.014, toon(0xdfe7e2), sx, L(2) + 0.167, rkA + 1.16 + i * 0.125, { segments: 10 });
  });
  foamBox(g, sx, L(2), rkA + 1.72, 0.4, 0.22, 0.38, 0.02, { label: false });
  // level 3 (1.62)
  foamBox(g, sx, L(3), rkA + 0.25, 0.42, 0.26, 0.42, 0.03);
  esphere(g, 0.12, orange, sx, L(3) + 0.125, rkA + 0.77, { ws: 14, hs: 10 });
  ring(g, 0.118, 0.016, toon(0xf6f1e2), sx, L(3) + 0.125, rkA + 0.77, [PI / 2, 0, 0], { rs: 6, ts: 16 });
  blueCrate(g, sx, L(3), rkA + 1.2, 0.38, 0.26, 0.4, 0.02, tealSoft, trimDeep);
  ropeCoil(g, sx, L(3), rkA + 1.65, 0.13, toon(0xf08a50));
  // level 4 (2.06)
  cardboard(g, sx, L(4), rkA + 0.32, 0.36, 0.25, 0.48, 0.02);
  foamBox(g, sx, L(4), rkA + 0.86, 0.4, 0.22, 0.38, -0.03, { label: false });
  ecyl(g, 0.07, 0.075, 0.15, yellow, sx, L(4) + 0.076, rkA + 1.3, { segments: 10, edge: true, edgeOpacity: 0.32, edgeThreshold: 42 });
  ecyl(g, 0.03, 0.075, 0.06, trimDeep, sx, L(4) + 0.18, rkA + 1.3, { segments: 10 });
  erbox(g, 0.36, 0.13, 0.38, toon(0x4da88f), sx, L(4) + 0.066, rkA + 1.68, { radius: 0.055, edgeOpacity: 0.4 });
  ebox(g, 0.37, 0.03, 0.12, toon(0xf0e2bc), sx, L(4) + 0.08, rkA + 1.68, { edge: false });
  // rolled tarp on top of the rack
  ecyl(g, 0.085, 0.085, 1.5, toon(0x5fa9a4), sx - 0.02, FY + 2.53, rkC, { rot: [PI / 2, 0, 0], segments: 12 });
  ring(g, 0.088, 0.014, woodLt, sx - 0.02, FY + 2.53, rkC - 0.4, [PI / 2, 0, 0], { rs: 6, ts: 14 });
  ring(g, 0.088, 0.014, woodLt, sx - 0.02, FY + 2.53, rkC + 0.4, [PI / 2, 0, 0], { rs: 6, ts: 14 });

  // corner stack near the +Z end of the back wall
  blueCrate(g, IX0 + 0.24, FY + 0.01, -1.05, 0.42, 0.27, 0.42, 0);
  blueCrate(g, IX0 + 0.24, FY + 0.285, -1.05, 0.42, 0.27, 0.42, 0.06, tealSoft, trimDeep);
  foamBox(g, IX0 + 0.24, FY + 0.56, -1.05, 0.4, 0.24, 0.4, -0.04);

  // -------------------------------------------------------------------------
  // Inner door on the left (+Z) interior wall  (visible when orbiting)
  // -------------------------------------------------------------------------
  {
    const dx = -7.75, dz = IZ1 - 0.02, face = -1; // faces -Z
    const doorTex = canvasTexture(256, 512, (ctx, Wd, Hd) => {
      ctx.fillStyle = '#6ea6a2';
      ctx.fillRect(0, 0, Wd, Hd);
      // vertical boards
      ctx.strokeStyle = 'rgba(40,84,92,0.55)';
      ctx.lineWidth = 4;
      for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(i * Wd / 4, 0); ctx.lineTo(i * Wd / 4, Hd); ctx.stroke(); }
      // panels
      ctx.strokeStyle = 'rgba(40,84,92,0.6)';
      ctx.lineWidth = 6;
      ctx.strokeRect(26, 290, Wd / 2 - 36, 86);
      ctx.strokeRect(Wd / 2 + 10, 290, Wd / 2 - 36, 86);
      ctx.strokeRect(26, 396, Wd / 2 - 36, 86);
      ctx.strokeRect(Wd / 2 + 10, 396, Wd / 2 - 36, 86);
      // upper frosted window
      const g2 = ctx.createLinearGradient(0, 30, 0, 250);
      g2.addColorStop(0, '#fff7dc');
      g2.addColorStop(1, '#ffd99c');
      ctx.fillStyle = '#3f7a82';
      ctx.fillRect(40, 34, Wd - 80, 226);
      ctx.fillStyle = g2;
      ctx.fillRect(52, 46, Wd - 104, 202);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.moveTo(70, 46); ctx.lineTo(130, 46); ctx.lineTo(80, 248); ctx.lineTo(52, 248); ctx.lineTo(52, 120); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3f7a82';
      ctx.fillRect(Wd / 2 - 5, 46, 10, 202);
      ctx.fillRect(52, 142, Wd - 104, 8);
      // small plate
      ctx.fillStyle = '#f1ead6';
      ctx.fillRect(78, 6, Wd - 156, 0);
    });
    ebox(g, 0.09, 2.08, 0.06, trimDeep, dx - 0.44, 1.09, dz + 0.02, { edgeOpacity: 0.42 });
    ebox(g, 0.09, 2.08, 0.06, trimDeep, dx + 0.44, 1.09, dz + 0.02, { edgeOpacity: 0.42 });
    ebox(g, 0.97, 0.09, 0.06, trimDeep, dx, 2.09, dz + 0.02, { edgeOpacity: 0.42 });
    ebox(g, 0.8, 1.98, 0.05, toon(0x6ea6a2), dx, 1.04, dz + 0.02, { edgeOpacity: 0.45 });
    plate(g, doorTex, 0.78, 1.96, dx, 1.04, dz - 0.012, PI);
    // handle + kick plate
    esphere(g, 0.04, toon(0xe7b95c), dx + 0.3, 1.02, dz - 0.03, { ws: 12, hs: 8 });
    ebox(g, 0.05, 0.16, 0.025, toon(0xe7b95c), dx + 0.3, 1.0, dz - 0.018, { edgeOpacity: 0.35 });
    ebox(g, 0.76, 0.14, 0.02, toon(0xc2cfd0), dx, 0.17, dz - 0.012, { edgeOpacity: 0.35 });
    // 事務室 plate above
    const tag = canvasTexture(256, 84, (ctx, Wd, Hd) => {
      bgBox(ctx, 2, 2, Wd - 4, Hd - 4, 10, '#f1e9d2', '#2f7780', 7);
      ctx.fillStyle = '#2b666f';
      ctx.font = `800 48px ${FONT_JP}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('事務室', Wd / 2, Hd / 2 + 2);
    });
    plate(g, tag, 0.52, 0.17, dx, 2.24, dz - 0.005, PI);
  }

  // -------------------------------------------------------------------------
  // Chest freezers along the +Z interior wall
  // -------------------------------------------------------------------------
  chestFreezer(g, -9.06, -1.27);
  chestFreezer(g, -10.44, -1.27);

  // -------------------------------------------------------------------------
  // Hero stack just inside the door (left of the aisle, visible from camera)
  // -------------------------------------------------------------------------
  {
    const sx0 = -7.62, sz0 = -3.91;
    foamBox(g, sx0 - 0.01, FY + 0.004, sz0, 0.74, 0.31, 0.56, 0.025);
    foamBox(g, sx0 + 0.01, FY + 0.318, sz0, 0.72, 0.30, 0.54, -0.035);
    foamBox(g, sx0 - 0.005, FY + 0.622, sz0 + 0.01, 0.70, 0.30, 0.53, 0.03);
    // open crate on top with fish + ice
    openCrate(g, sx0, FY + 0.926, sz0 + 0.01, 0.58, 0.26, 0.44, -0.04);
    fish(g, sx0 - 0.12, FY + 1.085, sz0 - 0.06, 0.3, 0.5, 0x7fa9b8);
    fish(g, sx0 + 0.09, FY + 1.07, sz0 + 0.03, 0.27, -0.6, 0x9cc0c4);
    fish(g, sx0 - 0.02, FY + 1.12, sz0 + 0.08, 0.26, 0.15, 0xb7c7c4);
  }
  // a folded tarp and a fish crate lid leaning beside the stack (far side)
  ebox(g, 0.1, 0.62, 0.44, toon(0x62aaa5), -8.16, FY + 0.32, -3.95, { rot: [0, 0, 0.1], edgeOpacity: 0.42 });

  // -------------------------------------------------------------------------
  // Foam boxes / blue crates row along the far (-Z) interior wall
  // -------------------------------------------------------------------------
  {
    const zr = -6.12, y0 = FY + 0.004;
    foamBox(g, -10.58, y0, zr, 0.5, 0.27, 0.46, 0.03);
    blueCrate(g, -10.05, y0, zr, 0.46, 0.27, 0.44, 0.0);
    foamBox(g, -9.55, y0, zr, 0.46, 0.25, 0.44, -0.03);
    blueCrate(g, -9.07, y0, zr, 0.44, 0.26, 0.42, 0.035, tealSoft, trimDeep);
    foamBox(g, -10.58, y0 + 0.274, zr, 0.48, 0.26, 0.46, -0.04, { label: false });
    blueCrate(g, -10.06, y0 + 0.274, zr, 0.44, 0.25, 0.42, 0.05);
    foamBox(g, -9.56, y0 + 0.254, zr, 0.44, 0.24, 0.42, 0.02, { label: false });
    const oc = openCrate(g, -10.07, y0 + 0.53, zr, 0.46, 0.22, 0.42, -0.03);
    fish(g, -10.14, y0 + 0.68, zr + 0.02, 0.24, 0.4, 0x86afbb);
    fish(g, -9.99, y0 + 0.67, zr - 0.04, 0.22, -0.5, 0xa9c6c8);
    ropeCoil(g, -9.52, y0 + 0.5, zr + 0.02, 0.15, toon(0xf08a50));
    // cardboard & bucket at the end of the row
    ecyl(g, 0.12, 0.1, 0.28, toon(0xf4f1e4), -8.72, FY + 0.15, -6.22, { segments: 12, edge: true, edgeOpacity: 0.32, edgeThreshold: 42 });
    ring(g, 0.122, 0.014, trimTeal, -8.72, FY + 0.29, -6.22, [PI / 2, 0, 0], { rs: 6, ts: 14 });
  }

  // -------------------------------------------------------------------------
  // Blue barrels cluster in the -X / +Z corner (behind the left pier)
  // -------------------------------------------------------------------------
  barrel(g, -7.4, FY + 0.004, -5.62);
  barrel(g, -7.4, FY + 0.78, -5.62);
  barrel(g, -7.42, FY + 0.004, -6.14, tealSoft, trimDeep);
  barrel(g, -7.98, FY + 0.004, -5.92);
  // bucket on top of the barrels
  ecyl(g, 0.1, 0.085, 0.2, yellow, -7.42, FY + 1.74, -6.14, { segments: 12, edge: true, edgeOpacity: 0.35, edgeThreshold: 42 });

  // -------------------------------------------------------------------------
  // Props & FX (work table + scale, boots rack, hanging lights, ice, shafts…)
  // -------------------------------------------------------------------------
  buildWarehouseProps(g, { FY, IX0, IX1, IZ0, IZ1, tileMat: mapMat(plankTex('#d8b17c', '#e9cb9c', '#b08458', 8, 14), 2, 1) });
  buildWarehouseFx(g, { FY, IX0, IX1, IZ0, IZ1 });
}
