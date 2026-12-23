// 潮見港 · 渔协仓库 (Fishery Cooperative Warehouse) — shell, roof, exterior.
// Footprint per WAREHOUSE constants. Half-raised roll shutter, clerestory
// windows, roof skylight strip; the interior lives in buildings_warehouse_interior.js.
import { WAREHOUSE, COLORS } from '../core/constants.js';
import { onUpdate } from '../core/utils.js';
import {
  THREE, toon, emissive, glass, ebox, erbox, ecyl, esphere, etorus, plate, decal,
  glowSprite, corrugatedTex, mapMat, cloneTex, panesTex, bgBox, addPaperGrain,
  drawWaves, drawAnchor, streakTex, blobTex, ring,
  canvasTexture, roundedRect2D, lerp, mulberry32, TAU, FONT_JP, FONT_SERIF, FONT_HAND, FONT_LATIN,
} from './buildings_common.js';
import { buildWarehouseInterior } from './buildings_warehouse_interior.js';

export function createWarehouse() {
  const g = new THREE.Group();
  g.name = 'warehouse';

  const W = WAREHOUSE;
  const X0 = W.xMin, X1 = W.xMax, Z0 = W.zMin, Z1 = W.zMax;
  const WH = W.wallH, RH = W.ridgeH, FY = W.floorY;
  const RX = (X0 + X1) / 2; // -9.2 ridge line
  const T = 0.14;
  const F = X1; // exterior front plane x = -6.95
  const zD0 = W.doorZMin, zD1 = W.doorZMax, yTop = W.doorTop, yFull = W.doorFullTop;
  const zC = (zD0 + zD1) / 2; // -3.1
  const doorW = zD1 - zD0; // 2.56
  const PI = Math.PI;

  // -------------------------------------------------------------------------
  // Materials
  // -------------------------------------------------------------------------
  const plasterExt = toon(0xefe9dc);
  const trimTeal = toon(0x4f9c9b);
  const trimDeep = toon(0x2f7780);
  const trimMint = toon(0x86c3bd);
  const woodLt = toon(0xdebb8b);
  const woodDk = toon(0x8f6950);
  const rust = toon(0xb76847);
  const rustDk = toon(0x874b3c);
  const steel = toon(0xb3c3c6);
  const steelDk = toon(0x7f959b);
  const concreteKick = toon(0xd9ddd5);
  const concreteApron = toon(0xe4e0d3);

  const wainscotBase = corrugatedTex('#dde4df', '#f6f8f4', '#b2c4c5', 6, false);
  const wainscotMat = (len) => mapMat(wainscotBase, len / 0.56, 1);
  const roofBase = corrugatedTex('#6f97a1', '#9fc1c5', '#4c7686', 6, true);
  const roofMatFor = (lenU, lenZ) => mapMat(roofBase, lenU / 0.95, lenZ / 0.66);

  // -------------------------------------------------------------------------
  // Roof slope math
  // -------------------------------------------------------------------------
  const lenEave = Math.hypot(X1 - RX, WH - RH); // 2.442
  const UX = (X1 - RX) / lenEave; // 0.9213
  const UY = (WH - RH) / lenEave; // -0.3890
  const ROOF_ANG = Math.atan2(UY, UX); // -0.3996
  const OVH = 0.42;
  const uMax = lenEave + OVH; // 2.862
  const zMinR = Z0 - 0.32; // -7.07
  const zMaxR = Z1 + 0.32; // -0.23
  const RTH = 0.1; // roof slab thickness

  function slopePiece(sign, u0, u1, z0, z1, thick = RTH, lift = 0) {
    const dx = sign * UX, dy = UY;
    const nnx = sign > 0 ? -dy : dy;
    const nny = sign > 0 ? dx : -dx;
    const uc = (u0 + u1) / 2, zc = (z0 + z1) / 2;
    const cx = RX + dx * uc + nnx * (lift + thick / 2);
    const cy = RH + dy * uc + nny * (lift + thick / 2);
    const mat = roofMatFor(u1 - u0, z1 - z0);
    return ebox(g, u1 - u0, thick, z1 - z0, mat, cx, cy, zc, {
      rot: [0, 0, Math.atan2(dy, dx)], edgeOpacity: 0.4, edgeThreshold: 30,
    });
  }
  // Point on the front (+X) slope plane, u measured along slope from the ridge.
  function fSlopePt(u, z, off = 0) {
    return [RX + UX * u + 0.389 * off, RH + UY * u + 0.921 * off, z];
  }

  // -------------------------------------------------------------------------
  // Walls
  // -------------------------------------------------------------------------
  // Back (-X) wall
  ebox(g, T, WH, Z1 - Z0, plasterExt, X0 + T / 2, WH / 2, (Z0 + Z1) / 2, { edgeOpacity: 0.45 });
  // Side profile walls (pentagon, gables at ±Z)
  const profile = new THREE.Shape();
  profile.moveTo(X0, 0);
  profile.lineTo(X1, 0);
  profile.lineTo(X1, WH);
  profile.lineTo(RX, RH);
  profile.lineTo(X0, WH);
  profile.closePath();
  for (const zPos of [Z0, Z1 - T]) {
    const geo = new THREE.ExtrudeGeometry(profile, { depth: T, bevelEnabled: false });
    const m = new THREE.Mesh(geo, plasterExt);
    m.position.z = zPos;
    m.castShadow = false;
    m.receiveShadow = true;
    g.add(m);
    const eg = new THREE.EdgesGeometry(geo, 24);
    const lines = new THREE.LineSegments(eg, new THREE.LineBasicMaterial({ color: COLORS.ink, transparent: true, opacity: 0.46, toneMapped: false }));
    lines.userData.isEdgeLine = true;
    m.add(lines);
  }
  // Front (+X) wall: two piers + header, leaving the full roll-shutter opening
  const pierL = zD0 - Z0; // 2.37
  const pierR = Z1 - zD1; // 1.27
  const headerH = WH - yFull; // 0.63
  const fx = F - T / 2; // -7.02
  ebox(g, T, WH, pierL, plasterExt, fx, WH / 2, (Z0 + zD0) / 2, { edgeOpacity: 0.48 });
  ebox(g, T, WH, pierR, plasterExt, fx, WH / 2, (zD1 + Z1) / 2, { edgeOpacity: 0.48 });
  ebox(g, T, headerH, zD1 - zD0, plasterExt, fx, yFull + headerH / 2, zC, { edgeOpacity: 0.48 });

  // Concrete base kick + threshold
  ebox(g, 0.05, 0.1, pierL + 0.04, concreteKick, F + 0.02, 0.05, (Z0 + zD0) / 2, { edgeOpacity: 0.3 });
  ebox(g, 0.05, 0.1, pierR + 0.04, concreteKick, F + 0.02, 0.05, (zD1 + Z1) / 2, { edgeOpacity: 0.3 });
  ebox(g, 0.1, 0.055, doorW + 0.1, concreteApron, F - 0.04, 0.028, zC, { edgeOpacity: 0.35 });

  // -------------------------------------------------------------------------
  // Exterior wainscot (corrugated metal), trims, corner boards
  // -------------------------------------------------------------------------
  function wainscot(cx, cz, len, alongZ, faceSign) {
    // alongZ: panel runs along z (front / back); otherwise along x (sides)
    const y = 0.56, h = 0.92, th = 0.03;
    const mat = wainscotMat(len);
    if (alongZ) {
      ebox(g, th, h, len, mat, cx, y, cz, { edgeOpacity: 0.4 });
      ebox(g, 0.055, 0.07, len + 0.04, trimTeal, cx + faceSign * 0.012, 1.055, cz, { edgeOpacity: 0.42 });
      ebox(g, 0.045, 0.045, len + 0.04, trimTeal, cx + faceSign * 0.012, 0.11, cz, { edgeOpacity: 0.4 });
    } else {
      ebox(g, len, h, th, mat, cx, y, cz, { edgeOpacity: 0.4 });
      ebox(g, len + 0.04, 0.07, 0.055, trimTeal, cx, 1.055, cz + faceSign * 0.012, { edgeOpacity: 0.42 });
      ebox(g, len + 0.04, 0.045, 0.045, trimTeal, cx, 0.11, cz + faceSign * 0.012, { edgeOpacity: 0.4 });
    }
  }
  wainscot(F + 0.018, (Z0 + zD0) / 2 - 0.02, pierL - 0.06, true, 1);
  wainscot(F + 0.018, (zD1 + Z1) / 2 + 0.02, pierR - 0.06, true, 1);
  wainscot((X0 + X1) / 2, Z1 + 0.018, X1 - X0 - 0.12, false, 1);
  wainscot((X0 + X1) / 2, Z0 - 0.018, X1 - X0 - 0.12, false, -1);
  wainscot(X0 - 0.018, (Z0 + Z1) / 2, Z1 - Z0 - 0.1, true, -1);
  // corner boards on the two visible corners of the +Z gable
  ebox(g, 0.095, WH, 0.095, trimTeal, F - 0.005, WH / 2, Z1 + 0.005, { edgeOpacity: 0.45 });
  ebox(g, 0.095, WH, 0.095, trimTeal, X0 + 0.005, WH / 2, Z1 + 0.005, { edgeOpacity: 0.45 });
  ebox(g, 0.085, WH, 0.085, trimTeal, F - 0.005, WH / 2, Z0 - 0.005, { edgeOpacity: 0.45 });

  // -------------------------------------------------------------------------
  // Roof
  // -------------------------------------------------------------------------
  const uA = 0.95, uB = 2.05, zA = -3.25, zB = -0.85; // skylight hole
  slopePiece(1, 0, uA, zMinR, zMaxR);
  slopePiece(1, uB, uMax, zMinR, zMaxR);
  slopePiece(1, uA, uB, zMinR, zA);
  slopePiece(1, uA, uB, zB, zMaxR);
  slopePiece(-1, 0, uMax, zMinR, zMaxR);

  // ridge cap
  ecyl(g, 0.085, 0.085, zMaxR - zMinR + 0.06, trimDeep, RX, RH + 0.078, (zMinR + zMaxR) / 2, {
    rot: [PI / 2, 0, 0], segments: 10,
  });
  esphere(g, 0.095, trimDeep, RX, RH + 0.078, zMaxR + 0.03, { ws: 10, hs: 8 });
  esphere(g, 0.095, trimDeep, RX, RH + 0.078, zMinR - 0.03, { ws: 10, hs: 8 });

  // bargeboards on both gable ends (+Z visible from the default camera)
  for (const zEnd of [zMaxR + 0.012, zMinR - 0.012]) {
    const uM = uMax / 2;
    const fx = RX + UX * uM, fy = RH + UY * uM;
    ebox(g, uMax + 0.08, 0.15, 0.055, woodLt, fx, fy - 0.125, zEnd, { rot: [0, 0, ROOF_ANG], edgeOpacity: 0.45 });
    ebox(g, uMax + 0.08, 0.15, 0.055, woodLt, RX - UX * uM, fy - 0.125, zEnd, { rot: [0, 0, -PI - ROOF_ANG], edgeOpacity: 0.45 });
  }
  // gable pendant + purlin tails on the +Z overhang
  ebox(g, 0.075, 0.26, 0.07, trimDeep, RX, RH - 0.07, zMaxR + 0.01, { edgeOpacity: 0.45 });
  esphere(g, 0.055, trimTeal, RX, RH - 0.23, zMaxR + 0.01, { ws: 10, hs: 8 });
  for (const xx of [RX + 1.25, RX - 1.25]) {
    const yy = RH - Math.abs(xx - RX) * (0.95 / 2.25) - 0.12;
    ebox(g, 0.1, 0.11, 0.42, woodDk, xx, yy, Z1 + 0.12, { edgeOpacity: 0.4 });
  }

  // exposed rafter tails under the front eave
  for (let z = -6.88; z <= -0.42; z += 0.62) {
    const p = fSlopePt(2.63, z, -0.04);
    ebox(g, 0.68, 0.075, 0.06, woodDk, p[0], p[1], p[2], { rot: [0, 0, ROOF_ANG], edgeOpacity: 0.42 });
  }

  // ---- Skylight strip (real hole in the front slope) ----------------------
  const skyGlass = glass(0xbfe9ee, 0.2, { roughness: 0.05, metalness: 0, clearcoat: 0.9, clearcoatRoughness: 0.06, depthWrite: false });
  const uMid = (uA + uB) / 2;
  const zBars = [zA, -2.77, -2.29, -1.81, -1.33, zB];
  // frames along slope (at uA, uMid, uB)
  for (const uu of [uA, uMid, uB]) {
    const p = fSlopePt(uu, (zA + zB) / 2, 0.115);
    ebox(g, 0.075, 0.06, zB - zA, trimDeep, p[0], p[1], p[2], { rot: [0, 0, ROOF_ANG], edgeOpacity: 0.45 });
  }
  // cross bars
  for (const zz of zBars) {
    const p = fSlopePt(uMid, zz, 0.115);
    ebox(g, uB - uA + 0.06, 0.06, 0.06, trimDeep, p[0], p[1], p[2], { rot: [0, 0, ROOF_ANG], edgeOpacity: 0.45 });
  }
  // glass panels
  const skyPanels = [];
  for (let i = 0; i < zBars.length - 1; i++) {
    const zc = (zBars[i] + zBars[i + 1]) / 2;
    const pw = zBars[i + 1] - zBars[i] - 0.07;
    const p = fSlopePt(uMid, zc, 0.118);
    const m = ebox(g, uB - uA - 0.06, 0.022, pw, skyGlass, p[0], p[1], p[2], {
      rot: [0, 0, ROOF_ANG], edge: false, receive: false,
    });
    m.renderOrder = 6;
    skyPanels.push(m);
  }
  // -------------------------------------------------------------------------
  // Gutters & downpipe
  // -------------------------------------------------------------------------
  const gutMat = toon(0x93a9ac);
  const gutL = zMaxR - zMinR + 0.1;
  ecyl(g, 0.062, 0.062, gutL, gutMat, F + 0.43, 3.0, (zMinR + zMaxR) / 2, { rot: [PI / 2, 0, 0], segments: 10 });
  for (const zz of [-5.9, -2.3, -0.55]) {
    ecyl(g, 0.066, 0.066, 0.42, rust, F + 0.43, 3.0, zz, { rot: [PI / 2, 0, 0], segments: 10 });
  }
  for (const zz of [-6.95, -5.1, -3.25, -1.4, -0.42]) {
    ebox(g, 0.2, 0.03, 0.04, trimDeep, F + 0.335, 3.045, zz, { edgeOpacity: 0.35 });
    ebox(g, 0.045, 0.09, 0.04, trimDeep, F + 0.43, 2.96, zz, { edgeOpacity: 0.35 });
  }
  // rusty downpipe at the +X / +Z corner
  const dpX = F + 0.47, dpZ = Z1 + 0.1;
  ecyl(g, 0.042, 0.042, 0.8, gutMat, dpX, 2.6, dpZ, { segments: 10 });
  ecyl(g, 0.042, 0.042, 2.1, rust, dpX, 1.17, dpZ, { segments: 10 });
  ecyl(g, 0.048, 0.048, 0.06, rustDk, dpX, 2.22, dpZ, { segments: 10 });
  ecyl(g, 0.048, 0.048, 0.06, rustDk, dpX, 1.2, dpZ, { segments: 10 });
  ecyl(g, 0.048, 0.048, 0.06, rustDk, dpX, 0.35, dpZ, { segments: 10 });
  // top elbow into the gutter
  {
    const pts = [[F + 0.46, 2.99, Z1 + 0.0], [dpX, 3.04, Z1 + 0.04], [dpX, 2.96, dpZ]];
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.044, 7, false), gutMat);
    g.add(tube);
  }
  // bottom shoe
  ecyl(g, 0.042, 0.05, 0.24, rust, dpX + 0.07, 0.15, dpZ, { rot: [0, 0, -1.05], segments: 10 });
  for (const yy of [2.4, 1.5, 0.6]) ebox(g, 0.14, 0.03, 0.05, trimDeep, F + 0.42, yy, dpZ - 0.04, { edgeOpacity: 0.35 });

  // -------------------------------------------------------------------------
  // Clerestory strip above the door + high windows on front piers
  // -------------------------------------------------------------------------
  const clereTex = panesTex(10, 1, { glowTop: '#fbfdf4', glowMid: '#e4f6ef', glowBot: '#bfe6e6', frame: '#3d7f82' });
  plate(g, clereTex, 2.34, 0.4, F + 0.01, 2.935, zC, PI / 2);
  const clereIn = panesTex(10, 1, { glowTop: '#ffffff', glowMid: '#f2fbf5', glowBot: '#d7f0ee', frame: '#356d73' });
  plate(g, clereIn, 2.34, 0.4, F - T - 0.008, 2.935, zC, -PI / 2);
  // thin drip cap over the strip
  ebox(g, 0.07, 0.045, 2.46, trimDeep, F + 0.03, 3.155, zC, { edgeOpacity: 0.42 });

  // left pier high window (2 rows x 4 cols)
  const winL = panesTex(4, 2, { glowTop: '#f7fdf6', glowMid: '#dff3ef', glowBot: '#b6dfe4', frame: '#3d7f82' });
  plate(g, winL, 1.42, 0.7, F + 0.01, 2.6, -5.58, PI / 2);
  ebox(g, 0.06, 0.07, 1.56, trimDeep, F + 0.03, 2.98, -5.58, { edgeOpacity: 0.42 });
  ebox(g, 0.11, 0.055, 1.58, trimTeal, F + 0.05, 2.215, -5.58, { edgeOpacity: 0.42 });
  ebox(g, 0.06, 0.76, 0.06, trimDeep, F + 0.03, 2.6, -6.32, { edgeOpacity: 0.42 });
  ebox(g, 0.06, 0.76, 0.06, trimDeep, F + 0.03, 2.6, -4.84, { edgeOpacity: 0.42 });
  ebox(g, 0.06, 0.06, 1.44, trimDeep, F + 0.03, 2.25, -5.58, { edgeOpacity: 0.42 });

  // right pier high window (2 rows x 2 cols)
  const winR = panesTex(2, 2, { glowTop: '#f7fdf6', glowMid: '#dff3ef', glowBot: '#b6dfe4', frame: '#3d7f82' });
  plate(g, winR, 0.74, 0.66, F + 0.01, 2.66, -1.2, PI / 2);
  ebox(g, 0.06, 0.06, 0.86, trimDeep, F + 0.03, 3.02, -1.2, { edgeOpacity: 0.42 });
  ebox(g, 0.1, 0.05, 0.88, trimTeal, F + 0.045, 2.305, -1.2, { edgeOpacity: 0.42 });
  ebox(g, 0.06, 0.72, 0.055, trimDeep, F + 0.03, 2.66, -1.6, { edgeOpacity: 0.42 });
  ebox(g, 0.06, 0.72, 0.055, trimDeep, F + 0.03, 2.66, -0.8, { edgeOpacity: 0.42 });

  // round gable window on the +Z gable (visible under the overhang)
  etorus(g, 0.2, 0.04, trimDeep, RX, 3.5, Z1 + 0.015, { rs: 8, ts: 26 });
  ecyl(g, 0.18, 0.18, 0.035, emissive(0xe2f6ef, 0.98), RX, 3.5, Z1 + 0.005, { rot: [PI / 2, 0, 0], segments: 22, edge: false });
  ebox(g, 0.36, 0.028, 0.024, trimDeep, RX, 3.5, Z1 + 0.03, { edge: false });
  ebox(g, 0.028, 0.36, 0.024, trimDeep, RX, 3.5, Z1 + 0.03, { edge: false });

  // -------------------------------------------------------------------------
  // Signs, notice board, exterior lamp, caution sign
  // -------------------------------------------------------------------------
  // Main weathered gable board 潮見港漁業協同組合
  const signMainTex = canvasTexture(1024, 160, (ctx, Wd, Hd) => {
    const r = mulberry32(17);
    ctx.fillStyle = '#e8dfc8';
    ctx.fillRect(0, 0, Wd, Hd);
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = `rgba(122,150,140,${0.04 + r() * 0.08})`;
      ctx.fillRect(r() * Wd, 0, 3 + r() * 9, Hd * (0.3 + r() * 0.7));
    }
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = `rgba(160,100,70,${0.05 + r() * 0.09})`;
      const x = r() * Wd, y = Hd - r() * 20;
      ctx.fillRect(x, y, 4 + r() * 10, 4 + r() * 16);
    }
    addPaperGrain(ctx, Wd, Hd, r, 0.06);
    ctx.strokeStyle = '#3d7a80';
    ctx.lineWidth = 7;
    roundedRect2D(ctx, 8, 8, Wd - 16, Hd - 16, 14);
    ctx.stroke();
    ctx.fillStyle = '#2b666f';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 88px ${FONT_SERIF}`;
    ctx.fillText('潮見港漁業協同組合', Wd / 2 + 24, Hd / 2 - 8);
    drawWaves(ctx, 52, 96, 96, '#4f9c9b', 6);
  });
  ebox(g, 3.62, 0.54, 0.05, woodDk, -8.95, 2.72, Z1 + 0.025, { edgeOpacity: 0.45 });
  plate(g, signMainTex, 3.54, 0.48, -8.95, 2.72, Z1 + 0.054, 0);
  // mounting cleats
  for (const xx of [-10.55, -7.35]) ebox(g, 0.08, 0.08, 0.08, trimDeep, xx, 2.72, Z1 + 0.02, { edgeOpacity: 0.35 });

  // Front painted board 漁協倉庫
  const signFrontTex = canvasTexture(768, 208, (ctx, Wd, Hd) => {
    const r = mulberry32(23);
    ctx.fillStyle = '#ece4cf';
    ctx.fillRect(0, 0, Wd, Hd);
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = `rgba(110,140,132,${0.05 + r() * 0.08})`;
      ctx.fillRect(r() * Wd, 0, 3 + r() * 8, Hd);
    }
    addPaperGrain(ctx, Wd, Hd, r, 0.06);
    ctx.strokeStyle = '#3d7a80';
    ctx.lineWidth = 8;
    roundedRect2D(ctx, 8, 8, Wd - 16, Hd - 16, 10);
    ctx.stroke();
    drawAnchor(ctx, 92, 104, 46, '#2f7780', 8);
    ctx.fillStyle = '#2b666f';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 92px ${FONT_SERIF}`;
    ctx.fillText('漁協倉庫', 420, 84);
    ctx.font = `700 26px ${FONT_LATIN}`;
    ctx.fillStyle = '#4f8b8c';
    ctx.fillText('SHIOMI FISHERY CO-OP WAREHOUSE', 420, 162);
    drawAnchor(ctx, 690, 104, 42, '#2f7780', 7);
  });
  ebox(g, 0.045, 0.56, 1.86, woodDk, F + 0.035, 1.62, -5.56, { edgeOpacity: 0.45 });
  plate(g, signFrontTex, 1.78, 0.48, F + 0.062, 1.62, -5.56, PI / 2);

  // Notice board on the right pier
  const noticeTex = canvasTexture(512, 384, (ctx, Wd, Hd) => {
    const r = mulberry32(41);
    ctx.fillStyle = '#c99f6b';
    ctx.fillRect(0, 0, Wd, Hd);
    addPaperGrain(ctx, Wd, Hd, r, 0.1, '90,60,30');
    const papers = [
      [26, 26, 150, 190, '#f6f3e6', -0.04],
      [190, 30, 140, 110, '#fdf8e8', 0.03],
      [346, 26, 140, 168, '#e8f3ef', -0.02],
      [196, 156, 210, 160, '#f2e6c8', 0.02],
      [36, 232, 140, 122, '#ffe08a', -0.03],
    ];
    for (const [x, y, w, h, col, rot] of papers) {
      ctx.save();
      ctx.translate(x + w / 2, y + h / 2);
      ctx.rotate(rot);
      ctx.fillStyle = 'rgba(60,50,35,0.22)';
      ctx.fillRect(-w / 2 + 4, -h / 2 + 5, w, h);
      ctx.fillStyle = col;
      ctx.fillRect(-w / 2, -h / 2, w, h);
      // scribbles
      ctx.fillStyle = 'rgba(40,70,80,0.72)';
      ctx.fillRect(-w / 2 + 12, -h / 2 + 14, w * 0.55, 9);
      ctx.fillStyle = 'rgba(40,70,80,0.38)';
      for (let i = 0; i < 5; i++) ctx.fillRect(-w / 2 + 12, -h / 2 + 36 + i * 17, w - 24 - (i % 2) * 26, 5);
      if (col === '#e8f3ef') {
        drawWaves(ctx, -w / 2 + 18, h / 2 - 30, w - 36, '#3d8f98', 4);
      }
      if (col === '#ffe08a') {
        ctx.fillStyle = '#c94b40';
        ctx.font = `800 34px ${FONT_JP}`;
        ctx.textAlign = 'center';
        ctx.fillText('休漁日', 0, 0);
        ctx.font = `700 20px ${FONT_JP}`;
        ctx.fillStyle = '#3e5f68';
        ctx.fillText('8/18(日)', 0, 30);
      }
      // pin
      ctx.fillStyle = '#e0523f';
      ctx.beginPath(); ctx.arc(0, -h / 2 + 8, 5, 0, TAU); ctx.fill();
      ctx.restore();
    }
  });
  ebox(g, 0.045, 0.72, 0.94, woodDk, F + 0.035, 1.6, -1.18, { edgeOpacity: 0.45 });
  plate(g, noticeTex, 0.86, 0.64, F + 0.062, 1.6, -1.18, PI / 2);
  // tiny roof over the notice board
  ebox(g, 0.1, 0.035, 1.02, trimTeal, F + 0.06, 1.99, -1.18, { rot: [0, 0, -0.16], edgeOpacity: 0.4 });

  // gooseneck wall lamp over the door right side
  {
    const pts = [[F + 0.01, 2.28, -1.24], [F + 0.12, 2.42, -1.24], [F + 0.24, 2.4, -1.24], [F + 0.3, 2.3, -1.24]];
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    const arm = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.022, 6, false), trimDeep);
    g.add(arm);
    ecyl(g, 0.075, 0.035, 0.08, trimDeep, F + 0.3, 2.27, -1.24, { segments: 12 });
    esphere(g, 0.055, emissive(0xffe9b6, 1.0), F + 0.3, 2.21, -1.24, { ws: 12, hs: 8 });
    glowSprite(g, F + 0.3, 2.2, -1.24, 0.78, 0.42);
    ebox(g, 0.06, 0.12, 0.1, trimDeep, F + 0.03, 2.26, -1.24, { edgeOpacity: 0.4 });
  }

  // -------------------------------------------------------------------------
  // Roll-up shutter (half raised, bottom edge at yTop) + door frame
  // -------------------------------------------------------------------------
  // painted outer door frame (sits outside the aperture so the opening stays clear)
  ebox(g, 0.2, 2.74, 0.1, trimDeep, F + 0.05, 1.37, zD0 - 0.05, { edgeOpacity: 0.5 });
  ebox(g, 0.2, 2.74, 0.1, trimDeep, F + 0.05, 1.37, zD1 + 0.05, { edgeOpacity: 0.5 });
  ebox(g, 0.2, 0.12, zD1 - zD0 + 0.2, trimDeep, F + 0.05, 2.68, zC, { edgeOpacity: 0.5 });
  // kick plates on the frame posts
  ebox(g, 0.21, 0.3, 0.11, rust, F + 0.052, 0.2, zD0 - 0.05, { edgeOpacity: 0.35 });
  ebox(g, 0.21, 0.3, 0.11, rust, F + 0.052, 0.2, zD1 + 0.05, { edgeOpacity: 0.35 });
  // small header board 漁協倉庫 above the door? keep clean: thin teal lintel trim
  ebox(g, 0.24, 0.06, doorW + 0.3, trimMint, F + 0.05, 2.76, zC, { edgeOpacity: 0.4 });

  // guide rails recessed in the wall thickness, right at the aperture edges
  const railX = F - 0.055;
  for (const rz of [zD0 + 0.035, zD1 - 0.035]) {
    ebox(g, 0.1, 2.62, 0.07, steel, railX, 0.05 + 1.31, rz, { edgeOpacity: 0.45 });
    ebox(g, 0.105, 0.42, 0.075, rust, railX, 0.27, rz, { edgeOpacity: 0.35 });
    ebox(g, 0.11, 0.1, 0.085, steelDk, railX, 2.7, rz, { edgeOpacity: 0.4 });
  }
  // shutter curtain: slats from y=1.84 to y=2.62, bottom bar 1.72..1.84
  const slatMatA = toon(0xa9bfc4);
  const slatMatB = toon(0x8fa9b0);
  const slatMatC = toon(0xc2d3d5);
  const slatZ = zD1 - zD0 - 0.07; // between rails
  const nSlats = 11;
  for (let i = 0; i < nSlats; i++) {
    const y = 1.84 + (i + 0.5) * ((yFull - 1.84) / nSlats);
    const mat = i === nSlats - 1 || i === 0 ? slatMatC : (i % 2 ? slatMatA : slatMatB);
    ebox(g, 0.034, (yFull - 1.84) / nSlats - 0.006, slatZ, mat, railX + (i % 2 ? 0.012 : -0.004), y, zC, { edgeOpacity: 0.42, edgeThreshold: 30 });
  }
  // rusty lower edge / bottom bar
  ebox(g, 0.07, 0.125, zD1 - zD0 - 0.08, rust, railX + 0.006, 1.7825, zC, { edgeOpacity: 0.5 });
  ebox(g, 0.075, 0.04, zD1 - zD0 - 0.1, rustDk, railX + 0.008, 1.735, zC, { edgeOpacity: 0.45 });
  ebox(g, 0.085, 0.03, 0.3, steelDk, railX + 0.012, 1.79, zC, { edgeOpacity: 0.4 });
  // handle
  ebox(g, 0.03, 0.035, 0.2, trimDeep, F - 0.005, 1.752, zC + 0.55, { edgeOpacity: 0.4 });
  // roller housing + hood (inside, above the curtain)
  ebox(g, 0.2, 0.2, doorW + 0.04, steelDk, F - 0.11, 2.72, zC, { edgeOpacity: 0.45 });
  ebox(g, 0.03, 0.26, doorW + 0.12, trimDeep, F - 0.01, 2.75, zC, { edgeOpacity: 0.42 });

  // -------------------------------------------------------------------------
  // Rust / rain streak decals on exterior walls
  // -------------------------------------------------------------------------
  const streakA = streakTex(5, '150,86,58', 7);
  const streakB = streakTex(8, '92,124,124', 6, true);
  const streakC = streakTex(12, '146,82,55', 8);
  decal(g, streakA, 0.5, 1.2, F + 0.014, 2.0, -4.72, PI / 2, { opacity: 0.85 });
  decal(g, streakB, 0.9, 1.6, F + 0.014, 2.1, -6.45, PI / 2, { opacity: 0.8 });
  decal(g, streakB, 0.5, 1.0, F + 0.014, 1.5, -0.72, PI / 2, { opacity: 0.7 });
  decal(g, streakC, 0.6, 1.5, F + 0.03, 1.7, -0.36, PI / 2, { opacity: 0.85 });
  decal(g, streakC, 1.1, 1.9, -7.2, 1.95, Z1 + 0.014, 0, { opacity: 0.85 });
  decal(g, streakB, 0.8, 1.7, -10.9, 1.95, Z1 + 0.014, 0, { opacity: 0.8 });
  decal(g, streakA, 0.7, 1.6, -11.0, 1.9, Z1 + 0.016, 0, { opacity: 0.75 });
  decal(g, streakB, 1.2, 2.2, X0 - 0.014, 1.95, -4.0, -PI / 2, { opacity: 0.7 });
  decal(g, streakA, 0.6, 1.4, X0 - 0.014, 1.7, -6.0, -PI / 2, { opacity: 0.7 });

  // -------------------------------------------------------------------------
  // Concrete apron, drain grate, wet patch, folding caution sign
  // -------------------------------------------------------------------------
  ebox(g, 0.8, 0.05, doorW + 0.5, concreteApron, F + 0.34, 0.025, zC, { edgeOpacity: 0.35 });
  const grateTex = canvasTexture(64, 192, (ctx, Wd, Hd) => {
    ctx.fillStyle = '#a9b9ba';
    ctx.fillRect(0, 0, Wd, Hd);
    ctx.fillStyle = '#3c555d';
    for (let i = 0; i < 10; i++) ctx.fillRect(10, 8 + i * 18, Wd - 20, 8);
  });
  plate(g, grateTex, 0.24, 0.76, F + 0.5, 0.052, zC, 0, { rx: -PI / 2 });
  ebox(g, 0.3, 0.02, 0.82, steelDk, F + 0.5, 0.04, zC, { edgeOpacity: 0.35 });
  // wet apron sheen
  decal(g, blobTex('rgba(232,252,252,0.8)', 'rgba(186,232,238,0.4)', 'rgba(160,220,230,0)'), 0.72, 1.25, F + 0.36, 0.056, zC + 0.3, 0, { rx: -PI / 2, rz: 0.12, opacity: 0.75 });

  // yellow folding caution sign outside, just past the far door edge
  const cautionTex = canvasTexture(192, 256, (ctx, Wd, Hd) => {
    ctx.fillStyle = '#ffd348';
    ctx.fillRect(0, 0, Wd, Hd);
    ctx.strokeStyle = '#2d3f47';
    ctx.lineWidth = 8;
    roundedRect2D(ctx, 6, 6, Wd - 12, Hd - 12, 12);
    ctx.stroke();
    ctx.fillStyle = '#2d3f47';
    ctx.beginPath();
    ctx.moveTo(Wd / 2, 24); ctx.lineTo(Wd / 2 + 58, 122); ctx.lineTo(Wd / 2 - 58, 122); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd348';
    ctx.font = `900 64px ${FONT_LATIN}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('!', Wd / 2, 92);
    ctx.fillStyle = '#2d3f47';
    ctx.font = `800 34px ${FONT_JP}`;
    ctx.fillText('足元注意', Wd / 2, 164);
    ctx.font = `700 18px ${FONT_LATIN}`;
    ctx.fillText('CAUTION · WET', Wd / 2, 206);
  });
  {
    const sx = F + 0.34, sz = zD0 - 0.24;
    ebox(g, 0.045, 0.46, 0.32, toon(0xffd348), sx - 0.09, 0.22, sz, { rot: [0, 0, 0.26], edgeOpacity: 0.45 });
    ebox(g, 0.045, 0.46, 0.32, toon(0xf7c63c), sx + 0.09, 0.22, sz, { rot: [0, 0, -0.26], edgeOpacity: 0.45 });
    plate(g, cautionTex, 0.3, 0.4, sx + 0.13, 0.225, sz, PI / 2, { rz: 0.26 });
  }

  // -------------------------------------------------------------------------
  // Small extras on the +Z gable (hose reel box / pipe)
  // -------------------------------------------------------------------------
  ebox(g, 0.28, 0.34, 0.12, steel, -10.9, 1.5, Z1 + 0.06, { edgeOpacity: 0.42 });
  ebox(g, 0.2, 0.26, 0.02, trimDeep, -10.9, 1.5, Z1 + 0.125, { edgeOpacity: 0.38 });
  // conduit pipe down the +Z wall to a small switch box
  ecyl(g, 0.022, 0.022, 2.7, steelDk, -7.35, 1.6, Z1 + 0.035, { segments: 8 });
  ebox(g, 0.18, 0.24, 0.08, toon(0xd5dad2), -7.35, 1.5, Z1 + 0.05, { edgeOpacity: 0.42 });
  ebox(g, 0.1, 0.12, 0.02, trimDeep, -7.35, 1.52, Z1 + 0.095, { edgeOpacity: 0.35 });

  // -------------------------------------------------------------------------
  // Back (-Z) and left (-X) walls for orbit views: windows, steel back door
  // -------------------------------------------------------------------------
  {
    // -Z wall high window
    const winB = panesTex(3, 2, { glowTop: '#f7fdf6', glowMid: '#dff3ef', glowBot: '#b6dfe4', frame: '#3d7f82' });
    plate(g, winB, 1.1, 0.62, RX, 2.55, Z0 - 0.012, PI);
    ebox(g, 1.24, 0.06, 0.06, trimDeep, RX, 2.89, Z0 - 0.03, { edgeOpacity: 0.42 });
    ebox(g, 1.28, 0.05, 0.1, trimTeal, RX, 2.21, Z0 - 0.045, { edgeOpacity: 0.42 });
    ebox(g, 0.06, 0.66, 0.06, trimDeep, RX - 0.58, 2.55, Z0 - 0.03, { edgeOpacity: 0.42 });
    ebox(g, 0.06, 0.66, 0.06, trimDeep, RX + 0.58, 2.55, Z0 - 0.03, { edgeOpacity: 0.42 });
    // round exhaust vent
    etorus(g, 0.16, 0.035, trimDeep, -7.9, 2.75, Z0 - 0.03, { rs: 8, ts: 22 });
    ecyl(g, 0.14, 0.14, 0.03, toon(0x4f6d74), -7.9, 2.75, Z0 - 0.025, { rot: [PI / 2, 0, 0], segments: 20 });
    for (let k = -2; k <= 2; k++) ebox(g, 0.24, 0.02, 0.02, toon(0x9ab0b2), -7.9, 2.75 + k * 0.045, Z0 - 0.045, { edge: false });
    // streaks
    decal(g, streakTex(31, '92,124,124', 6, true), 1.2, 1.9, -8.4, 1.85, Z0 - 0.014, PI, { opacity: 0.75 });
    decal(g, streakTex(33, '146,82,55', 6), 0.7, 1.6, -10.5, 1.9, Z0 - 0.016, PI, { opacity: 0.75 });
    decal(g, streakA, 0.6, 1.4, -7.1, 1.8, Z0 - 0.016, PI, { opacity: 0.75 });

    // -X wall: steel service door + high window
    const bx = X0 - 0.008;
    const bz = -2.7;
    ebox(g, 0.07, 2.14, 0.08, trimDeep, bx - 0.025, 1.1, bz - 0.5, { edgeOpacity: 0.45 });
    ebox(g, 0.07, 2.14, 0.08, trimDeep, bx - 0.025, 1.1, bz + 0.5, { edgeOpacity: 0.45 });
    ebox(g, 0.07, 0.1, 1.1, trimDeep, bx - 0.025, 2.19, bz, { edgeOpacity: 0.45 });
    ebox(g, 0.045, 2.0, 0.92, toon(0x79a6a4), bx - 0.012, 1.06, bz, { edgeOpacity: 0.45 });
    for (const py of [0.55, 1.5]) {
      ebox(g, 0.02, 0.62, 0.34, toon(0x649290), bx - 0.036, py, bz - 0.2, { edgeOpacity: 0.36 });
      ebox(g, 0.02, 0.62, 0.34, toon(0x649290), bx - 0.036, py, bz + 0.2, { edgeOpacity: 0.36 });
    }
    ebox(g, 0.03, 0.14, 0.12, steelDk, bx - 0.045, 1.06, bz + 0.36, { edgeOpacity: 0.42 });
    ebox(g, 0.04, 0.06, 0.12, steel, bx - 0.055, 1.06, bz + 0.3, { edgeOpacity: 0.4 });
    ebox(g, 0.03, 0.18, 0.9, rust, bx - 0.036, 0.14, bz, { edgeOpacity: 0.35 });
    const exitTex = canvasTexture(256, 96, (c, Wd, Hd) => {
      bgBox(c, 3, 3, Wd - 6, Hd - 6, 12, '#2f7780', '#f1ead6', 6);
      c.fillStyle = '#fbf6e4';
      c.font = `800 46px ${FONT_JP}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('搬 出 口', Wd / 2, Hd / 2 + 3);
    });
    plate(g, exitTex, 0.56, 0.2, bx - 0.042, 2.36, bz, -PI / 2);
    // high window on -X wall
    const winX = panesTex(2, 2, { glowTop: '#f7fdf6', glowMid: '#dff3ef', glowBot: '#b6dfe4', frame: '#3d7f82' });
    plate(g, winX, 0.86, 0.6, bx, 2.6, -5.15, -PI / 2);
    ebox(g, 0.06, 0.06, 1.0, trimDeep, bx - 0.03, 2.93, -5.15, { edgeOpacity: 0.42 });
    ebox(g, 0.1, 0.05, 1.04, trimTeal, bx - 0.045, 2.27, -5.15, { edgeOpacity: 0.42 });
    ebox(g, 0.06, 0.64, 0.06, trimDeep, bx - 0.03, 2.6, -5.6, { edgeOpacity: 0.42 });
    ebox(g, 0.06, 0.64, 0.06, trimDeep, bx - 0.03, 2.6, -4.7, { edgeOpacity: 0.42 });
    decal(g, streakTex(37, '146,82,55', 7), 0.7, 1.7, X0 - 0.016, 1.85, -4.1, -PI / 2, { opacity: 0.75 });
    decal(g, streakC, 0.6, 1.5, X0 - 0.016, 1.8, -5.6, -PI / 2, { opacity: 0.75 });
  }

  // -------------------------------------------------------------------------
  // Interior (separate file)
  // -------------------------------------------------------------------------
  buildWarehouseInterior(g);

  return g;
}
