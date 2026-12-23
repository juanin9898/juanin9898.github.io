// 潮見港 · 渔协仓库 interior props: work table + platform scale + fish crate,
// hanging rubber boots rack, bare bulb + fluorescent tube, wall chalkboard,
// banner, extinguisher, posters, hanging ropes/nets.
import { WAREHOUSE, COLORS } from '../core/constants.js';
import {
  THREE, toon, emissive, ebox, erbox, ecyl, esphere, etorus, plate, decal,
  glowSprite, bgBox, drawAnchor, drawWaves, addPaperGrain, ring, canvasTexture,
  lerp, mulberry32, TAU, FONT_JP, FONT_SERIF, FONT_HAND, FONT_LATIN,
} from './buildings_common.js';
import {
  foamBox, blueCrate, openCrate, fish, boot, ropeCoil,
} from './buildings_warehouse_bits.js';

export function buildWarehouseProps(g, ctx) {
  const { FY, IX0, IX1, IZ0, IZ1, tileMat } = ctx;
  const PI = Math.PI;
  const trimTeal = toon(0x4f9c9b);
  const trimDeep = toon(0x2f7780);
  const woodMat = toon(0xca9a69);
  const woodLt = toon(0xdebb8b);
  const woodDk = toon(0x8f6950);
  const steel = toon(0xb9c8cb);
  const steelLt = toon(0xe2eaea);
  const steelDk = toon(0x6c858c);
  const brass = toon(0xe7b95c);
  const rust = toon(0xb76847);
  const orange = toon(0xff7b4d);

  // =========================================================================
  // Work table + old platform scale + fish crate + gloves + knife
  // =========================================================================
  const TX = -7.65, TZ = -4.94, TOP = 0.73;
  for (const lx of [-8.02, -7.28]) for (const lz of [-5.17, -4.71]) {
    ebox(g, 0.055, 0.63, 0.055, woodDk, lx, FY + 0.315, lz, { edgeOpacity: 0.42 });
    ebox(g, 0.04, 0.03, 0.07, rust, lx, FY + 0.02, lz, { edge: false });
  }
  ebox(g, 0.82, 0.055, 0.54, tileMat, TX, TOP - 0.0275, TZ, { edgeOpacity: 0.5 });
  ebox(g, 0.74, 0.05, 0.03, woodDk, TX, TOP - 0.08, -5.18, { edgeOpacity: 0.38 });
  ebox(g, 0.74, 0.05, 0.03, woodDk, TX, TOP - 0.08, -4.70, { edgeOpacity: 0.38 });
  ebox(g, 0.03, 0.05, 0.46, woodDk, -8.01, TOP - 0.08, TZ, { edgeOpacity: 0.38 });
  ebox(g, 0.03, 0.05, 0.46, woodDk, -7.29, TOP - 0.08, TZ, { edgeOpacity: 0.38 });
  // lower shelf with stock
  ebox(g, 0.72, 0.035, 0.44, woodLt, TX, 0.27, TZ, { edgeOpacity: 0.42 });
  foamBox(g, -7.84, 0.29, TZ, 0.34, 0.2, 0.36, 0.02, { label: false });
  blueCrate(g, -7.46, 0.29, TZ, 0.32, 0.22, 0.34, 0);

  // ---- platform scale (dial faces +Z so the default camera reads it) ------
  const SX = -7.88, SZ = -4.96;
  ebox(g, 0.46, 0.06, 0.3, trimDeep, SX, TOP + 0.03, SZ, { edgeOpacity: 0.48 });
  for (const fx of [-0.19, 0.19]) for (const fz of [-0.11, 0.11]) {
    ecyl(g, 0.02, 0.024, 0.022, brass, SX + fx, TOP + 0.011, SZ + fz, { segments: 8 });
  }
  // column + dial
  ebox(g, 0.062, 0.2, 0.062, trimDeep, SX - 0.13, TOP + 0.16, SZ - 0.04, { edgeOpacity: 0.45 });
  ebox(g, 0.078, 0.026, 0.078, brass, SX - 0.13, TOP + 0.262, SZ - 0.04, { edgeOpacity: 0.4 });
  ecyl(g, 0.12, 0.12, 0.08, trimDeep, SX - 0.13, TOP + 0.305, SZ - 0.02, { rot: [PI / 2, 0, 0], segments: 20 });
  etorus(g, 0.122, 0.02, brass, SX - 0.13, TOP + 0.305, SZ + 0.024, { rs: 8, ts: 26 });
  const dialTex = canvasTexture(256, 256, (c, Wd, Hd) => {
    c.clearRect(0, 0, Wd, Hd);
    c.fillStyle = '#f6f1dd';
    c.beginPath(); c.arc(128, 128, 124, 0, TAU); c.fill();
    c.strokeStyle = '#c9bfa2'; c.lineWidth = 5; c.stroke();
    // arc scale from 135deg to 405deg
    const a0 = 0.75 * PI, a1 = 2.25 * PI;
    c.strokeStyle = '#2f4a54'; c.lineCap = 'round';
    for (let i = 0; i <= 30; i++) {
      const a = a0 + (a1 - a0) * (i / 30);
      const major = i % 5 === 0;
      const r1 = 102, r2 = major ? 82 : 92;
      c.lineWidth = major ? 5 : 2.5;
      c.beginPath();
      c.moveTo(128 + Math.cos(a) * r1, 128 + Math.sin(a) * r1);
      c.lineTo(128 + Math.cos(a) * r2, 128 + Math.sin(a) * r2);
      c.stroke();
      if (major) {
        const aM = a + (a1 - a0) * (0.5 / 30);
        c.fillStyle = '#2f4a54';
        c.font = `800 22px ${FONT_LATIN}`;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(String(i / 5), 128 + Math.cos(aM) * 64, 128 + Math.sin(aM) * 64);
      }
    }
    // green safe zone arc
    c.strokeStyle = '#5fb49f'; c.lineWidth = 7;
    c.beginPath(); c.arc(128, 128, 108, a0 + 0.2, a0 + 1.2); c.stroke();
    // labels
    c.fillStyle = '#3a5d68';
    c.font = `800 20px ${FONT_LATIN}`;
    c.fillText('kg', 128, 180);
    c.font = `700 15px ${FONT_JP}`;
    c.fillStyle = '#7a6a55';
    c.fillText('潮見衡器', 128, 204);
    // needle
    const na = a0 + (a1 - a0) * 0.36;
    c.strokeStyle = '#e0523f'; c.lineWidth = 7; c.lineCap = 'round';
    c.beginPath();
    c.moveTo(128 - Math.cos(na) * 16, 128 - Math.sin(na) * 16);
    c.lineTo(128 + Math.cos(na) * 86, 128 + Math.sin(na) * 86);
    c.stroke();
    c.fillStyle = '#e0523f'; c.beginPath(); c.arc(128, 128, 10, 0, TAU); c.fill();
    c.fillStyle = '#2f4a54'; c.beginPath(); c.arc(128, 128, 5, 0, TAU); c.fill();
  });
  plate(g, dialTex, 0.205, 0.205, SX - 0.13, TOP + 0.305, SZ + 0.023, 0, { transparent: true, alphaTest: 0.1, depthWrite: false });
  plate(g, dialTex, 0.205, 0.205, SX - 0.13, TOP + 0.305, SZ - 0.063, PI, { transparent: true, alphaTest: 0.1, depthWrite: false });
  // pan + weighed fish
  ecyl(g, 0.024, 0.034, 0.12, steelDk, SX + 0.06, TOP + 0.12, SZ + 0.02, { segments: 10 });
  ecyl(g, 0.15, 0.125, 0.03, steel, SX + 0.06, TOP + 0.195, SZ + 0.02, { segments: 20, edge: true, edgeOpacity: 0.32, edgeThreshold: 44 });
  ring(g, 0.148, 0.014, steelLt, SX + 0.06, TOP + 0.213, SZ + 0.02, [PI / 2, 0, 0], { rs: 6, ts: 20 });
  fish(g, SX + 0.06, TOP + 0.258, SZ + 0.02, 0.25, 0.95, 0x8fb8c4);

  // ---- fish crate with catch + crushed ice on the table --------------------
  const ocr = openCrate(g, -7.43, TOP, -5.04, 0.31, 0.115, 0.23, 0.1);
  fish(g, -7.47, TOP + 0.125, -5.05, 0.21, 0.35, 0x86afbb);
  fish(g, -7.38, TOP + 0.12, -5.03, 0.2, -0.5, 0xa9c6c8);
  // small ice chunks in the crate
  const iceFill = new THREE.MeshPhysicalMaterial({ color: 0xe4fafc, transparent: true, opacity: 0.62, roughness: 0.1, clearcoat: 0.8, depthWrite: false });
  for (let i = 0; i < 5; i++) {
    erbox(g, 0.055, 0.04, 0.05, iceFill, -7.43 + (i - 2) * 0.045, TOP + 0.105 + (i % 2) * 0.018, -5.0 - (i % 3) * 0.022, {
      radius: 0.012, rot: [0.2 * i, 0.7 * i, 0.3], edgeColor: 0x3f93a0, edgeOpacity: 0.35, edgeThreshold: 22, receive: false,
    }).renderOrder = 3;
  }

  // ---- cutting board, gloves, knife ----------------------------------------
  erbox(g, 0.27, 0.028, 0.2, woodLt, -7.5, TOP + 0.014, -4.83, { radius: 0.02, edgeOpacity: 0.45 });
  const gloveMat = toon(0xcfe4e8);
  const mkGlove = (x, z, yaw) => {
    const grp = new THREE.Group();
    grp.position.set(x, TOP + 0.04, z);
    grp.rotation.y = yaw;
    g.add(grp);
    erbox(grp, 0.085, 0.022, 0.095, gloveMat, 0, 0, 0, { radius: 0.01, edgeOpacity: 0.35 });
    for (let i = 0; i < 4; i++) ebox(grp, 0.018, 0.018, 0.065, gloveMat, -0.03 + i * 0.02, 0, 0.072 - Math.abs(i - 1.5) * 0.008, { edgeOpacity: 0.3, edgeThreshold: 40 });
    ebox(grp, 0.02, 0.018, 0.05, gloveMat, 0.052, 0, 0.012, { rot: [0, 0.6, 0], edgeOpacity: 0.3, edgeThreshold: 40 });
  };
  mkGlove(-7.56, -4.86, 0.35);
  mkGlove(-7.5, -4.8, -0.4);
  // knife
  {
    const grp = new THREE.Group();
    grp.position.set(-7.42, TOP + 0.045, -4.83);
    grp.rotation.y = 0.75;
    g.add(grp);
    ebox(grp, 0.03, 0.007, 0.17, steelLt, 0, 0, 0.045, { edgeOpacity: 0.4 });
    ebox(grp, 0.034, 0.026, 0.1, toon(0x3a4d55), 0, 0.002, -0.085, { edgeOpacity: 0.4 });
    ebox(grp, 0.04, 0.034, 0.018, brass, 0, 0, -0.03, { edgeOpacity: 0.35 });
  }
  // small tray with two fish left of the crate
  erbox(g, 0.24, 0.022, 0.19, steel, -7.64, TOP + 0.011, -4.79, { radius: 0.02, edgeOpacity: 0.38 });
  fish(g, -7.65, TOP + 0.05, -4.79, 0.19, 1.25, 0xb2c8cb);
  // hanging apron hook on the pier? small stool under table for realism
  ecyl(g, 0.14, 0.14, 0.035, woodMat, -7.86, 0.26, -4.62, { segments: 14, edge: true, edgeOpacity: 0.32, edgeThreshold: 42 });

  // =========================================================================
  // Wall-hung rubber rain boots rack (far interior wall, facing +Z)
  // =========================================================================
  const BX0 = -8.68, BX1 = -7.24;
  ebox(g, 1.9, 0.075, 0.055, woodDk, (BX0 + BX1) / 2 + 0.02, 1.97, IZ0 + 0.052, { edgeOpacity: 0.48 });
  for (const bx of [BX0 + 0.08, BX1 - 0.1]) ebox(g, 0.06, 0.06, 0.14, woodDk, bx, 1.97, IZ0 + 0.075, { edgeOpacity: 0.4 });
  const bootCols = [0xffd348, 0x3fa3a0, 0x2c3f47, 0xf5f3e8, 0xff8d6e];
  const bootXs = [BX0, -8.3, -7.92, -7.56, BX1];
  bootXs.forEach((bx, i) => {
    for (const off of [-0.068, 0.068]) {
      const hx = bx + off;
      // hook
      ecyl(g, 0.012, 0.012, 0.075, brass, hx, 1.915, IZ0 + 0.085, { segments: 6 });
      esphere(g, 0.018, brass, hx, 1.955, IZ0 + 0.085, { ws: 8, hs: 6 });
      boot(g, hx, 1.9, IZ0 + 0.095, bootCols[i], off > 0 ? 0.14 : -0.1, 1.0);
    }
  });
  // 長靴 plate above the rail
  const bootPlate = canvasTexture(256, 96, (c, Wd, Hd) => {
    bgBox(c, 3, 3, Wd - 6, Hd - 6, 12, '#efe6cf', '#2f7780', 8);
    c.fillStyle = '#2b666f';
    c.font = `800 52px ${FONT_JP}`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('長靴', Wd / 2, Hd / 2 + 2);
  });
  ebox(g, 0.5, 0.2, 0.035, woodDk, -7.62, 2.22, IZ0 + 0.035, { edgeOpacity: 0.4 });
  plate(g, bootPlate, 0.44, 0.16, -7.62, 2.22, IZ0 + 0.058, 0);

  // =========================================================================
  // Hanging bare bulb + fluorescent tube (visible through skylight)
  // =========================================================================
  ecyl(g, 0.007, 0.007, 1.22, toon(0x2d3d45), -9.85, 3.26, -3.1, { segments: 6 });
  ecyl(g, 0.03, 0.024, 0.085, toon(0x3a4a52), -9.85, 2.68, -3.1, { segments: 10 });
  esphere(g, 0.068, emissive(0xffedb8, 1.08), -9.85, 2.575, -3.1, { ws: 14, hs: 10 });
  glowSprite(g, -9.85, 2.575, -3.1, 1.0, 0.46);

  ebox(g, 0.13, 0.055, 1.7, steel, -9.5, 2.875, -3.5, { edgeOpacity: 0.42 });
  ecyl(g, 0.028, 0.028, 1.5, emissive(0xf2fbff, 1.04), -9.5, 2.815, -3.5, { rot: [PI / 2, 0, 0], segments: 10 });
  for (const zz of [-4.32, -2.68]) ebox(g, 0.115, 0.075, 0.055, steelDk, -9.5, 2.86, zz, { edgeOpacity: 0.38 });
  for (const zz of [-4.12, -2.88]) ecyl(g, 0.008, 0.008, 1.1, steelDk, -9.5, 3.44, zz, { segments: 6 });
  glowSprite(g, -9.5, 2.8, -3.5, 1.05, 0.3);

  // =========================================================================
  // Left (+Z) interior wall: second big chalkboard + safety banner + extinguisher
  // =========================================================================
  const chalkTex2 = canvasTexture(1024, 540, (c, Wd, Hd) => {
    const r = mulberry32(1212);
    c.fillStyle = '#22383c';
    c.fillRect(0, 0, Wd, Hd);
    for (let i = 0; i < 55; i++) {
      const x = r() * Wd, y = r() * Hd, rad = 24 + r() * 90;
      const g2 = c.createRadialGradient(x, y, 0, x, y, rad);
      g2.addColorStop(0, `rgba(190,222,214,${0.03 + r() * 0.05})`);
      g2.addColorStop(1, 'rgba(190,222,214,0)');
      c.fillStyle = g2;
      c.beginPath(); c.arc(x, y, rad, 0, TAU); c.fill();
    }
    c.textBaseline = 'middle';
    c.fillStyle = '#f1f3e2';
    c.font = `800 72px ${FONT_HAND}`;
    c.fillText('本日のせり', 54, 66);
    c.strokeStyle = '#ffe08a'; c.lineWidth = 6; c.lineCap = 'round';
    c.beginPath(); c.moveTo(50, 110); c.quadraticCurveTo(220, 98, 430, 114); c.stroke();
    c.font = `700 34px ${FONT_HAND}`;
    c.fillStyle = '#ffd98a';
    c.fillText('8月17日(土) 晴れ時々 通り雨', 500, 62);
    c.fillStyle = '#bfe8e2';
    c.font = `700 28px ${FONT_HAND}`;
    c.fillText('潮見港漁協 せり場', 730, 108);
    c.strokeStyle = 'rgba(225,238,226,0.5)'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(40, 144); c.lineTo(984, 144); c.stroke();
    c.beginPath(); c.moveTo(512, 154); c.lineTo(512, 505); c.stroke();
    const row = (x, y, name, price, col) => {
      c.fillStyle = '#f1f3e2'; c.font = `800 46px ${FONT_HAND}`; c.fillText(name, x, y);
      c.fillStyle = col; c.font = `800 48px ${FONT_HAND}`; c.fillText(price, x + 178, y);
      c.strokeStyle = 'rgba(241,243,226,0.5)'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(x, y + 32); c.lineTo(x + 404, y + 28); c.stroke();
    };
    [['タイ', '¥2,400', '#ffb59a'], ['ヒラメ', '¥1,800', '#9be3d6'], ['タコ', '¥1,200', '#bfe4ff'], ['アジ', '¥900', '#ffd98a']]
      .forEach((a, i) => row(56, 196 + i * 84, a[0], a[1], a[2]));
    [['イカ', '¥1,500', '#9be3d6'], ['カンパチ', '¥2,100', '#ffd98a'], ['サバ', '¥650', '#ffd98a'], ['カキ', '¥1,000', '#bfe4ff']]
      .forEach((a, i) => row(544, 196 + i * 84, a[0], a[1], a[2]));
    c.fillStyle = '#ffe08a';
    c.font = `700 28px ${FONT_HAND}`;
    c.fillText('★高値 タイ ¥2,800', 600, 512);
    c.strokeStyle = '#ffd98a'; c.lineWidth = 5;
    c.beginPath(); c.ellipse(900, 510, 34, 17, -0.2, 0, TAU); c.stroke();
    c.beginPath(); c.moveTo(930, 505); c.lineTo(960, 492); c.lineTo(956, 528); c.closePath(); c.stroke();
  });
  {
    const cbX = -9.7, cbY = 1.8, zFrame = IZ1 - 0.04, zFace = IZ1 - 0.071;
    ebox(g, 2.54, 1.4, 0.055, woodDk, cbX, cbY, zFrame, { edgeOpacity: 0.48 });
    plate(g, chalkTex2, 2.42, 1.28, cbX, cbY, zFace, PI);
    ebox(g, 2.5, 0.035, 0.1, woodLt, cbX, cbY - 0.735, IZ1 - 0.09, { edgeOpacity: 0.42 });
    ebox(g, 0.15, 0.03, 0.03, toon(0xf6f4e6), cbX + 0.5, cbY - 0.7, IZ1 - 0.115, { edgeOpacity: 0.3 });
    ebox(g, 0.12, 0.03, 0.03, toon(0xffd98a), cbX - 0.3, cbY - 0.7, IZ1 - 0.115, { edgeOpacity: 0.3 });
  }
  // safety banner above the chalkboard
  const bannerTex = canvasTexture(1024, 150, (c, Wd, Hd) => {
    c.fillStyle = '#3d8e92';
    c.fillRect(0, 0, Wd, Hd);
    c.fillStyle = '#ffd348';
    c.fillRect(0, 0, Wd, 14);
    c.fillRect(0, Hd - 14, Wd, 14);
    c.fillStyle = '#fbf6e4';
    c.font = `800 76px ${FONT_JP}`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('安全第一 ・ 海の恵みに感謝', Wd / 2, Hd / 2 + 4);
    for (let i = 0; i < 5; i++) {
      c.fillStyle = 'rgba(255,255,255,0.08)';
      c.fillRect(i * 210 + 30, 14, 60, Hd - 28);
    }
  });
  plate(g, bannerTex, 2.28, 0.3, -9.7, 2.68, IZ1 - 0.075, PI);
  // fire extinguisher near the inner door
  {
    const ex = -8.42, ez = -0.86;
    ecyl(g, 0.075, 0.075, 0.42, toon(0xef6558), ex, FY + 0.23, ez, { segments: 14, edge: true, edgeOpacity: 0.36, edgeThreshold: 42 });
    ecyl(g, 0.04, 0.06, 0.08, toon(0x394a52), ex, FY + 0.48, ez, { segments: 10 });
    ebox(g, 0.03, 0.05, 0.13, toon(0x394a52), ex, FY + 0.525, ez - 0.05, { edgeOpacity: 0.35 });
    ecyl(g, 0.014, 0.014, 0.3, toon(0x394a52), ex + 0.06, FY + 0.42, ez + 0.02, { rot: [0.3, 0, -0.25], segments: 8 });
    ebox(g, 0.16, 0.07, 0.02, toon(0xf4efe0), ex, FY + 0.25, ez - 0.075, { edge: false });
  }

  // =========================================================================
  // Far (+/-) wall decor: hanging ropes, net bundle, poster
  // =========================================================================
  const ropeOr = toon(0xf08a50);
  const ropeTl = toon(0x4da88f);
  for (const [rx, ry, rr, col] of [[-11.02, 1.6, 0.15, ropeOr], [-10.62, 1.8, 0.13, toon(0xf0e2bc)], [-10.26, 1.52, 0.14, ropeOr]]) {
    for (let k = 0; k < 2; k++) etorus(g, rr - k * 0.02, 0.036, col, rx + k * 0.015, ry, IZ0 + 0.07 + k * 0.045, { rs: 6, ts: 20 });
    ecyl(g, 0.014, 0.014, 0.1, brass, rx, ry + rr + 0.04, IZ0 + 0.06, { rot: [PI / 2, 0, 0], segments: 6 });
  }
  // hanging folded net
  erbox(g, 0.42, 0.72, 0.16, ropeTl, -9.78, 1.6, IZ0 + 0.1, { radius: 0.07, edgeOpacity: 0.42 });
  for (const yy of [1.38, 1.58, 1.78]) ebox(g, 0.44, 0.035, 0.18, toon(0xf0e2bc), -9.78, yy, IZ0 + 0.1, { edge: false });
  etorus(g, 0.05, 0.014, brass, -9.78, 2.02, IZ0 + 0.08, { rs: 6, ts: 14 });
  // 安全旗 poster
  const posterTex = canvasTexture(512, 220, (c, Wd, Hd) => {
    const r = mulberry32(77);
    c.fillStyle = '#f4eedb';
    c.fillRect(0, 0, Wd, Hd);
    addPaperGrain(c, Wd, Hd, r, 0.07);
    c.strokeStyle = '#2f7780'; c.lineWidth = 10;
    c.strokeRect(8, 8, Wd - 16, Hd - 16);
    c.fillStyle = '#2b666f';
    c.font = `800 96px ${FONT_JP}`;
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('安全操業', Wd / 2, 92);
    c.font = `700 30px ${FONT_JP}`;
    c.fillStyle = '#4f8b8c';
    c.fillText('潮見港漁業協同組合', Wd / 2, 176);
  });
  ebox(g, 1.06, 0.48, 0.03, woodDk, -9.0, 2.22, IZ0 + 0.03, { edgeOpacity: 0.42 });
  plate(g, posterTex, 1.0, 0.43, -9.0, 2.22, IZ0 + 0.048, 0);

  // Back wall above the rack: a small round clock
  {
    const cx = IX0 + 0.05, cy = 2.78, cz = -2.35;
    ecyl(g, 0.17, 0.17, 0.05, trimDeep, cx, cy, cz, { rot: [0, 0, -PI / 2], segments: 20 });
    ecyl(g, 0.145, 0.145, 0.02, toon(0xfaf6e8), cx + 0.03, cy, cz, { rot: [0, 0, -PI / 2], segments: 20, edge: false });
    ebox(g, 0.012, 0.1, 0.02, toon(0x2b4a55), cx + 0.045, cy + 0.04, cz, { rot: [0.5, 0, 0], edge: false });
    ebox(g, 0.012, 0.13, 0.022, toon(0x2b4a55), cx + 0.048, cy - 0.005, cz + 0.045, { rot: [-1.1, 0, 0], edge: false });
  }
}
