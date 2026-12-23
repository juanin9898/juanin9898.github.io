// 潮見港 · 候船室 (Waiting Room) — coastal station-style shell, tiled gable roof,
// floor-to-ceiling front glass, +Z gable door, raised name board. Interior in
// buildings_waitroom_interior.js.
import { WAITROOM, COLORS } from '../core/constants.js';
import {
  THREE, toon, emissive, glass, ebox, erbox, ecyl, esphere, etorus, plate, decal,
  glowSprite, mapMat, cloneTex, glassGlintTex, panesTex, bgBox, addPaperGrain,
  drawAnchor, drawWaves, streakTex, blobTex, ring,
  canvasTexture, roundedRect2D, lerp, mulberry32, TAU, FONT_JP, FONT_SERIF, FONT_HAND, FONT_LATIN,
} from './buildings_common.js';
import { buildWaitingRoomInterior } from './buildings_waitroom_interior.js';

export function createWaitingRoom() {
  const g = new THREE.Group();
  g.name = 'waitroom';

  const R = WAITROOM;
  const X0 = R.xMin, X1 = R.xMax, Z0 = R.zMin, Z1 = R.zMax;
  const WH = R.wallH, RH = R.ridgeH, FY = R.floorY;
  const RX = (X0 + X1) / 2; // -10.15
  const T = 0.12;
  const F = X1; // exterior front plane -8.75
  const GZ0 = R.glassZMin, GZ1 = R.glassZMax; // 3.62 .. 7.38
  const GY0 = 0.14, GY1 = 2.42;
  const zC = (Z0 + Z1) / 2; // 5.5
  const PI = Math.PI;

  // -------------------------------------------------------------------------
  // Materials & textures
  // -------------------------------------------------------------------------
  const trimTeal = toon(0x4f9c9b);
  const trimDeep = toon(0x2f7780);
  const trimMint = toon(0x8ac8c2);
  const cream = toon(0xf5efdf);
  const woodMat = toon(0xca9a69);
  const woodLt = toon(0xdebb8b);
  const woodDk = toon(0x8f6950);
  const rust = toon(0xb76847);
  const rustDk = toon(0x874b3c);
  const brass = toon(0xe7b95c);
  const steel = toon(0xb9c8cb);
  const concreteKick = toon(0xd7dcd5);
  const concreteStep = toon(0xe6e2d5);
  const gutterMat = toon(0x8ca8aa);
  const pipeTeal = toon(0x6f9d9f);

  const sidingBase = canvasTexture(64, 64, (ctx, W, H) => {
    ctx.fillStyle = '#f3eedf';
    ctx.fillRect(0, 0, W, H);
    const boards = 4, bh = H / boards;
    for (let i = 0; i < boards; i++) {
      const y = i * bh;
      const g2 = ctx.createLinearGradient(0, y, 0, y + bh);
      g2.addColorStop(0, '#fdf9ee');
      g2.addColorStop(0.7, '#f3eedf');
      g2.addColorStop(0.92, '#d2cbb8');
      g2.addColorStop(1, '#c4bda9');
      ctx.fillStyle = g2;
      ctx.fillRect(0, y, W, bh);
    }
  }, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  const sidingRaw = toon(0xffffff, { map: sidingBase });
  const sidingMat = (rx, ry) => mapMat(sidingBase, rx, ry);

  const tileBase = canvasTexture(256, 256, (ctx, W, H) => {
    const r = mulberry32(74);
    ctx.fillStyle = '#7fa4ab';
    ctx.fillRect(0, 0, W, H);
    const cols = 4, rows = 4, tw = W / cols, th = H / rows;
    const pal = ['#7fa4ab', '#8db1b5', '#6f959f', '#9bbab9', '#86aab0', '#a6c3c0', '#79a0a8'];
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const x = i * tw, y = j * th;
        ctx.fillStyle = pal[Math.floor(r() * pal.length)];
        ctx.fillRect(x, y, tw - 1, th - 1);
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(x, y, tw - 2, 5);
        ctx.fillStyle = 'rgba(36,68,82,0.4)';
        ctx.fillRect(x, y + th - 9, tw - 2, 8);
        ctx.fillStyle = 'rgba(36,68,82,0.3)';
        ctx.fillRect(x + tw - 4, y, 3, th - 2);
        ctx.fillStyle = 'rgba(36,68,82,0.26)';
        ctx.beginPath();
        ctx.arc(x + tw / 2, y + th - 8, tw * 0.22, 0, PI);
        ctx.fill();
        if (r() > 0.58) {
          ctx.fillStyle = 'rgba(240,248,240,0.14)';
          ctx.fillRect(x + 4, y + 6, tw - 12, th - 22);
        }
      }
    }
  }, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  const tileMat = (uLen, zLen) => mapMat(tileBase, uLen / 0.9, zLen / 0.9);

  // -------------------------------------------------------------------------
  // Roof geometry helpers
  // -------------------------------------------------------------------------
  const lenEave = Math.hypot(X1 - RX, WH - RH); // 1.579
  const UX = (X1 - RX) / lenEave; // 0.8867
  const UY = (WH - RH) / lenEave; // -0.4624
  const ANG = Math.atan2(UY, UX); // -0.4806
  const OVH_F = 0.40, OVH_B = 0.32, OVH_G = 0.38;
  const uMaxF = lenEave + OVH_F; // 1.979
  const uMaxB = lenEave + OVH_B; // 1.899
  const zMinR = Z0 - OVH_G; // 2.87
  const zMaxR = Z1 + OVH_G; // 8.13
  const TH = 0.08;

  function roofPiece(sign, u0, u1, z0, z1) {
    const dx = sign * UX, dy = UY;
    const nnx = sign > 0 ? -dy : dy;
    const nny = sign > 0 ? dx : -dx;
    const uc = (u0 + u1) / 2, zc = (z0 + z1) / 2;
    const cx = RX + dx * uc + nnx * (TH / 2);
    const cy = RH + dy * uc + nny * (TH / 2);
    return ebox(g, u1 - u0, TH, z1 - z0, tileMat(u1 - u0, z1 - z0), cx, cy, zc, {
      rot: [0, 0, Math.atan2(dy, dx)], edgeOpacity: 0.42, edgeThreshold: 30,
    });
  }
  roofPiece(1, 0, uMaxF, zMinR, zMaxR);
  roofPiece(-1, 0, uMaxB, zMinR, zMaxR);

  // ridge cap
  ecyl(g, 0.072, 0.072, zMaxR - zMinR + 0.04, trimDeep, RX, RH + 0.075, zC, { rot: [PI / 2, 0, 0], segments: 10 });
  esphere(g, 0.082, trimDeep, RX, RH + 0.075, zMaxR + 0.01, { ws: 10, hs: 8 });
  esphere(g, 0.082, trimDeep, RX, RH + 0.075, zMinR - 0.01, { ws: 10, hs: 8 });

  // bargeboards (cream with teal trim) on both gables
  for (const zEnd of [zMaxR - 0.028, zMinR + 0.028]) {
    const uMf = uMaxF / 2, fxf = RX + UX * uMf, fyf = RH + UY * uMf;
    ebox(g, uMaxF + 0.06, 0.14, 0.045, cream, fxf, fyf - 0.1, zEnd, { rot: [0, 0, ANG], edgeOpacity: 0.46 });
    ebox(g, uMaxF + 0.08, 0.035, 0.055, trimTeal, fxf + 0.02, fyf - 0.01, zEnd, { rot: [0, 0, ANG], edgeOpacity: 0.42 });
    const uMb = uMaxB / 2, fxb = RX - UX * uMb, fyb = RH + UY * uMb;
    ebox(g, uMaxB + 0.06, 0.14, 0.045, cream, fxb, fyb - 0.1, zEnd, { rot: [0, 0, -PI - ANG], edgeOpacity: 0.46 });
    ebox(g, uMaxB + 0.08, 0.035, 0.055, trimTeal, fxb - 0.02, fyb - 0.01, zEnd, { rot: [0, 0, -PI - ANG], edgeOpacity: 0.42 });
  }
  // gable pendant + purlin tails on the +Z end
  ebox(g, 0.07, 0.22, 0.06, trimDeep, RX, RH - 0.11, zMaxR - 0.03, { edgeOpacity: 0.45 });
  esphere(g, 0.052, trimTeal, RX, RH - 0.25, zMaxR - 0.03, { ws: 10, hs: 8 });
  for (const xx of [RX + 1.25, RX - 1.25]) {
    const yy = RH - 1.25 * (0.73 / 1.4) - 0.13;
    ebox(g, 0.09, 0.1, 0.38, woodDk, xx, yy, Z1 + 0.1, { edgeOpacity: 0.42 });
  }
  // exposed rafter tails under the front eave
  for (let z = 2.98; z <= 8.06; z += 0.635) {
    const u = 1.78;
    ebox(g, 0.6, 0.065, 0.052, woodDk, RX + UX * u - 0.0185, RH + UY * u - 0.0355, z, { rot: [0, 0, ANG], edgeOpacity: 0.42 });
  }
  // fascia boards under both eaves
  ebox(g, 0.05, 0.11, zMaxR - zMinR + 0.04, cream, F + 0.36, 2.37, zC, { edgeOpacity: 0.42 });
  ebox(g, 0.05, 0.11, zMaxR - zMinR + 0.04, cream, X0 - 0.28, 2.41, zC, { edgeOpacity: 0.42 });

  // -------------------------------------------------------------------------
  // Walls (siding)
  // -------------------------------------------------------------------------
  // back (-X) wall
  ebox(g, T, WH, Z1 - Z0, sidingMat(4.4, 2.65), X0 + T / 2, WH / 2, zC, { edgeOpacity: 0.45 });
  // extruded pentagon gable walls at ±Z
  const profile = new THREE.Shape();
  profile.moveTo(X0, 0);
  profile.lineTo(X1, 0);
  profile.lineTo(X1, WH);
  profile.lineTo(RX, RH);
  profile.lineTo(X0, WH);
  profile.closePath();
  for (const zPos of [Z0, Z1 - T]) {
    const geo = new THREE.ExtrudeGeometry(profile, { depth: T, bevelEnabled: false });
    const m = new THREE.Mesh(geo, sidingRaw);
    m.position.z = zPos;
    m.receiveShadow = true;
    g.add(m);
    const lines = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 24), new THREE.LineBasicMaterial({ color: COLORS.ink, transparent: true, opacity: 0.46, toneMapped: false }));
    lines.userData.isEdgeLine = true;
    m.add(lines);
  }
  // front (+X): corner posts + header, glass fills the middle
  const fx = F - T / 2; // -8.81
  const postL = GZ0 - Z0, postR = Z1 - GZ1; // 0.37
  const headerH = WH - GY1; // 0.23
  ebox(g, T, WH, postL, sidingMat(0.37, 2.65), fx, WH / 2, (Z0 + GZ0) / 2, { edgeOpacity: 0.48 });
  ebox(g, T, WH, postR, sidingMat(0.37, 2.65), fx, WH / 2, (GZ1 + Z1) / 2, { edgeOpacity: 0.48 });
  ebox(g, T, headerH, GZ1 - GZ0, sidingMat(3.76, 0.23), fx, GY1 + headerH / 2, zC, { edgeOpacity: 0.48 });
  // grace cornice + sill under glass
  ebox(g, 0.07, 0.075, GZ1 - GZ0 + 0.14, trimDeep, F + 0.02, 2.585, zC, { edgeOpacity: 0.46 });
  ebox(g, 0.06, 0.03, GZ1 - GZ0 + 0.08, trimMint, F + 0.015, 2.45, zC, { edgeOpacity: 0.4 });
  ebox(g, 0.15, 0.135, GZ1 - GZ0 + 0.04, concreteKick, F - 0.03, 0.07, zC, { edgeOpacity: 0.42 });
  // teal corner boards
  for (const [cx, cz] of [[F, Z1], [X0, Z1], [F, Z0], [X0, Z0]]) {
    ebox(g, 0.085, WH, 0.085, trimTeal, cx === F ? F - 0.005 : X0 + 0.005, WH / 2, cz === Z1 ? Z1 + 0.005 : Z0 - 0.005, { edgeOpacity: 0.45 });
  }
  // concrete base skirt (front posts & +Z wall, split around the door)
  ebox(g, 0.04, 0.17, postL + 0.02, concreteKick, F + 0.02, 0.085, (Z0 + GZ0) / 2, { edgeOpacity: 0.35 });
  ebox(g, 0.04, 0.17, postR + 0.02, concreteKick, F + 0.02, 0.085, (GZ1 + Z1) / 2, { edgeOpacity: 0.35 });
  ebox(g, 1.66, 0.17, 0.04, concreteKick, -10.74, 0.085, Z1 + 0.02, { edgeOpacity: 0.35 });
  ebox(g, 0.92, 0.17, 0.04, concreteKick, -8.30, 0.085, Z1 + 0.02, { edgeOpacity: 0.35 });

  // -------------------------------------------------------------------------
  // Front glazing: 4 tall panes, thin teal mullions, very transparent glass
  // -------------------------------------------------------------------------
  const glassMat = glass(0xb6e6ea, 0.16, {
    roughness: 0.05, metalness: 0, reflectivity: 0.9, clearcoat: 0.95, clearcoatRoughness: 0.05,
    depthWrite: false, side: THREE.DoubleSide,
  });
  const gCz = [4.09, 5.03, 5.97, 6.91];
  for (const zz of gCz) {
    const gm = new THREE.Mesh(new THREE.PlaneGeometry(0.93, GY1 - GY0 - 0.02), glassMat);
    gm.position.set(fx, (GY0 + GY1) / 2, zz);
    gm.rotation.y = PI / 2;
    gm.renderOrder = 12;
    g.add(gm);
  }
  // glint + raindrop overlay just outside the glass
  plate(g, glassGlintTex(11, 30), GZ1 - GZ0 - 0.04, GY1 - GY0 - 0.06, F - 0.032, (GY0 + GY1) / 2, zC, PI / 2, {
    transparent: true, opacity: 0.9, depthWrite: false, renderOrder: 13, alphaTest: 0.001,
  });
  // frame: end posts, mullions, rails
  ebox(g, 0.11, 2.34, 0.085, trimDeep, fx + 0.01, 1.26, GZ0 - 0.02, { edgeOpacity: 0.5 });
  ebox(g, 0.11, 2.34, 0.085, trimDeep, fx + 0.01, 1.26, GZ1 + 0.02, { edgeOpacity: 0.5 });
  for (const zz of [4.56, 5.50, 6.44]) {
    ebox(g, 0.075, 2.24, 0.05, trimTeal, fx, (GY0 + GY1) / 2, zz, { edgeOpacity: 0.48 });
  }
  ebox(g, 0.09, 0.06, GZ1 - GZ0 + 0.04, trimDeep, fx, GY1 - 0.035, zC, { edgeOpacity: 0.46 });
  ebox(g, 0.1, 0.07, GZ1 - GZ0 + 0.04, trimDeep, fx, GY0 + 0.02, zC, { edgeOpacity: 0.46 });
  // kick plates at mullion bottoms
  for (const zz of [4.56, 5.50, 6.44, GZ0 - 0.02, GZ1 + 0.02]) {
    ebox(g, 0.085, 0.2, 0.07, toon(0x9fb9ba), fx + 0.008, 0.25, zz, { edgeOpacity: 0.38 });
  }
  // brass pull handle (door panel at z 5.5..6.44)
  ecyl(g, 0.017, 0.017, 0.5, brass, F - 0.005, 1.16, 5.58, { segments: 8 });
  for (const yy of [0.96, 1.36]) ebox(g, 0.09, 0.026, 0.026, brass, F - 0.04, yy, 5.58, { edgeOpacity: 0.38 });
  // 入口 sticker on the glass
  const entryTex = canvasTexture(256, 108, (c, Wd, Hd) => {
    c.clearRect(0, 0, Wd, Hd);
    bgBox(c, 6, 8, Wd - 12, Hd - 16, 20, 'rgba(47,119,128,0.88)', 'rgba(246,243,228,0.9)', 5);
    c.fillStyle = '#fbf6e4';
    c.font = `800 50px ${FONT_JP}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('入口', 96, Hd / 2 + 2);
    c.font = `800 54px ${FONT_LATIN}`;
    c.fillText('→', 186, Hd / 2);
  });
  plate(g, entryTex, 0.36, 0.152, F - 0.03, 1.5, 5.03, PI / 2, { transparent: true, depthWrite: false, renderOrder: 14 });

  // concrete entrance step / apron in front of the glass
  ebox(g, 0.64, 0.075, 3.92, concreteStep, F + 0.33, 0.0375, zC, { edgeOpacity: 0.38 });
  decal(g, blobTex('rgba(240,255,255,0.85)', 'rgba(196,238,242,0.45)', 'rgba(160,220,230,0)'), 0.6, 1.5, F + 0.34, 0.082, 5.3, 0, { rx: -PI / 2, rz: 0.1, opacity: 0.7 });

  // -------------------------------------------------------------------------
  // Raised name board above the front eave 「潮見港 候船室」
  // -------------------------------------------------------------------------
  const nameTex = canvasTexture(1024, 220, (c, Wd, Hd) => {
    const r = mulberry32(21);
    c.fillStyle = '#f1e8d0';
    c.fillRect(0, 0, Wd, Hd);
    for (let i = 0; i < 22; i++) {
      c.fillStyle = `rgba(120,148,138,${0.04 + r() * 0.07})`;
      c.fillRect(r() * Wd, 0, 3 + r() * 8, Hd);
    }
    addPaperGrain(c, Wd, Hd, r, 0.06);
    c.strokeStyle = '#2f7780';
    c.lineWidth = 8;
    roundedRect2D(c, 8, 8, Wd - 16, Hd - 16, 16);
    c.stroke();
    drawAnchor(c, 92, 104, 52, '#2f7780', 9);
    drawAnchor(c, Wd - 92, 104, 52, '#2f7780', 9);
    c.fillStyle = '#235e69';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `800 104px ${FONT_SERIF}`;
    c.fillText('潮見港 候船室', Wd / 2, 92);
    c.font = `700 24px ${FONT_LATIN}`;
    c.fillStyle = '#4d8a8d';
    c.fillText('SHIOMI PORT  ·  WAITING ROOM', Wd / 2, 178);
    drawWaves(c, Wd / 2 - 62, 198, 124, '#4f9c9b', 4);
  });
  ebox(g, 0.06, 0.56, 2.38, woodDk, -8.62, 3.03, zC, { edgeOpacity: 0.48, edgeColor: COLORS.inkWarm });
  plate(g, nameTex, 2.3, 0.495, -8.585, 3.03, zC, PI / 2);
  plate(g, nameTex, 2.3, 0.495, -8.655, 3.03, zC, -PI / 2);
  for (const zz of [4.52, 6.48]) {
    ebox(g, 0.06, 0.62, 0.06, trimDeep, -8.64, 2.92, zz, { edgeOpacity: 0.45 });
    ebox(g, 0.09, 0.07, 0.1, trimDeep, -8.64, 2.65, zz, { edgeOpacity: 0.42 });
  }

  // -------------------------------------------------------------------------
  // +Z gable face: wooden glass door, plaque, hood, emblem, life ring, window
  // -------------------------------------------------------------------------
  // door frame
  ebox(g, 0.08, 2.08, 0.09, trimDeep, -9.91, 1.12, Z1 + 0.025, { edgeOpacity: 0.5 });
  ebox(g, 0.08, 2.08, 0.09, trimDeep, -8.99, 1.12, Z1 + 0.025, { edgeOpacity: 0.5 });
  ebox(g, 1.0, 0.085, 0.095, trimDeep, -9.45, 2.155, Z1 + 0.025, { edgeOpacity: 0.5 });
  // door slab
  erbox(g, 0.84, 1.97, 0.06, toon(0xcf9d6c), -9.45, 1.095, Z1 + 0.012, { radius: 0.02, edgeOpacity: 0.46 });
  for (const gx of [-9.58, -9.32]) ebox(g, 0.014, 1.86, 0.012, toon(0xa8794f), gx, 1.09, Z1 + 0.045, { edge: false });
  // glass pane with warm interior glow + muntins
  const dgTex = canvasTexture(256, 320, (c, Wd, Hd) => {
    const g2 = c.createLinearGradient(0, 0, 0, Hd);
    g2.addColorStop(0, '#fffbe8');
    g2.addColorStop(0.5, '#ffe9b6');
    g2.addColorStop(1, '#f4cf8f');
    c.fillStyle = g2;
    c.fillRect(0, 0, Wd, Hd);
    c.fillStyle = 'rgba(255,255,255,0.42)';
    c.beginPath(); c.moveTo(30, 0); c.lineTo(120, 0); c.lineTo(40, Hd); c.lineTo(0, Hd); c.lineTo(0, 120); c.closePath(); c.fill();
    c.fillStyle = 'rgba(120,170,180,0.22)';
    c.fillRect(0, Hd - 46, Wd, 46);
    c.fillStyle = '#3a7a82';
    c.fillRect(Wd / 2 - 5, 0, 10, Hd);
    c.fillRect(0, Hd * 0.42, Wd, 9);
  });
  plate(g, dgTex, 0.52, 0.72, -9.45, 1.58, Z1 + 0.045, 0, {});
  // teal frame around pane
  ebox(g, 0.62, 0.05, 0.03, trimDeep, -9.45, 1.955, Z1 + 0.048, { edgeOpacity: 0.4 });
  ebox(g, 0.62, 0.05, 0.03, trimDeep, -9.45, 1.205, Z1 + 0.048, { edgeOpacity: 0.4 });
  ebox(g, 0.05, 0.76, 0.03, trimDeep, -9.745, 1.58, Z1 + 0.048, { edgeOpacity: 0.4 });
  ebox(g, 0.05, 0.76, 0.03, trimDeep, -9.155, 1.58, Z1 + 0.048, { edgeOpacity: 0.4 });
  // recessed lower panels + rail
  ebox(g, 0.74, 0.05, 0.03, toon(0xb9875a), -9.45, 1.13, Z1 + 0.045, { edgeOpacity: 0.4 });
  for (const px of [-9.62, -9.28]) {
    erbox(g, 0.29, 0.72, 0.022, toon(0xc49262), px, 0.73, Z1 + 0.043, { radius: 0.03, edgeOpacity: 0.42 });
    erbox(g, 0.22, 0.6, 0.024, toon(0xb9875a), px, 0.73, Z1 + 0.047, { radius: 0.03, edge: false });
  }
  // brass kick plate + pull handle
  ebox(g, 0.8, 0.16, 0.025, toon(0xd8b165), -9.45, 0.235, Z1 + 0.046, { edgeOpacity: 0.42 });
  ecyl(g, 0.017, 0.017, 0.36, brass, -9.11, 1.08, Z1 + 0.09, { segments: 8 });
  for (const yy of [0.94, 1.22]) ebox(g, 0.03, 0.03, 0.075, brass, -9.11, yy, Z1 + 0.055, { edgeOpacity: 0.38 });
  // plaque 候船室 above the door
  const plqTex = canvasTexture(384, 112, (c, Wd, Hd) => {
    bgBox(c, 3, 3, Wd - 6, Hd - 6, 12, '#f1e8d0', '#2f7780', 8);
    c.fillStyle = '#235e69';
    c.font = `800 62px ${FONT_SERIF}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('候 船 室', Wd / 2, Hd / 2 + 4);
  });
  ebox(g, 0.68, 0.21, 0.035, woodDk, -9.45, 2.31, Z1 + 0.02, { edgeOpacity: 0.45 });
  plate(g, plqTex, 0.62, 0.17, -9.45, 2.31, Z1 + 0.042, 0);
  // little tiled hood over the door
  ebox(g, 1.14, 0.045, 0.36, tileMat(1.1, 0.36), -9.45, 2.47, Z1 + 0.16, { rot: [0.24, 0, 0], edgeOpacity: 0.44 });
  ebox(g, 1.16, 0.045, 0.05, trimDeep, -9.45, 2.42, Z1 + 0.345, { edgeOpacity: 0.42 });
  for (const bx of [-9.95, -8.95]) ebox(g, 0.045, 0.05, 0.3, trimDeep, bx, 2.37, Z1 + 0.14, { edgeOpacity: 0.4 });
  ebox(g, 1.06, 0.1, 0.4, concreteStep, -9.45, 0.05, Z1 + 0.2, { edgeOpacity: 0.4 });
  glowSprite(g, -9.45, 2.34, Z1 + 0.06, 0.5, 0.3);

  // round station emblem (anchor + waves)
  const emblemTex = canvasTexture(256, 256, (c, Wd, Hd) => {
    c.clearRect(0, 0, Wd, Hd);
    c.fillStyle = '#f6efdb';
    c.beginPath(); c.arc(128, 128, 124, 0, TAU); c.fill();
    c.strokeStyle = '#4f9c9b'; c.lineWidth = 12;
    c.beginPath(); c.arc(128, 128, 112, 0, TAU); c.stroke();
    drawAnchor(c, 128, 106, 62, '#2f7780', 10);
    drawWaves(c, 54, 196, 148, '#4f9c9b', 5);
    c.fillStyle = '#2b666f';
    c.font = `800 24px ${FONT_JP}`;
    c.textAlign = 'center';
    c.fillText('潮 見 港', 128, 234);
  });
  ecyl(g, 0.265, 0.265, 0.055, trimDeep, -10.66, 2.02, Z1 + 0.02, { rot: [PI / 2, 0, 0], segments: 26 });
  etorus(g, 0.265, 0.028, trimTeal, -10.66, 2.02, Z1 + 0.055, { rs: 8, ts: 28 });
  plate(g, emblemTex, 0.49, 0.49, -10.66, 2.02, Z1 + 0.054, 0, { transparent: true, alphaTest: 0.2, depthWrite: false });

  // life ring
  {
    const lx = -10.66, ly = 1.27, lz = Z1 + 0.075;
    etorus(g, 0.2, 0.055, toon(0xff7b4d), lx, ly, lz, { rs: 9, ts: 28 });
    for (let k = 0; k < 4; k++) {
      etorus(g, 0.2, 0.058, toon(0xf8f4e8), lx, ly, lz + 0.002, { rs: 8, ts: 10, arc: 0.36, rot: [0, 0, k * PI / 2 + PI / 4 - 0.18] });
    }
    etorus(g, 0.268, 0.013, toon(0xf0e2bc), lx, ly, lz - 0.005, { rs: 6, ts: 26 });
    ebox(g, 0.07, 0.09, 0.1, trimDeep, lx, ly + 0.27, Z1 + 0.045, { edgeOpacity: 0.4 });
  }

  // round gable vent / window at the peak
  etorus(g, 0.135, 0.032, trimDeep, RX, 2.995, Z1 + 0.02, { rs: 8, ts: 24 });
  ecyl(g, 0.115, 0.115, 0.03, emissive(0xfff0c8, 0.98), RX, 2.995, Z1 + 0.012, { rot: [PI / 2, 0, 0], segments: 20 });
  ebox(g, 0.23, 0.022, 0.02, trimDeep, RX, 2.995, Z1 + 0.03, { edge: false });
  ebox(g, 0.022, 0.23, 0.02, trimDeep, RX, 2.995, Z1 + 0.03, { edge: false });

  // gutter + downpipe (front eave, drops at the +Z corner)
  const gutL = zMaxR - zMinR - 0.06;
  ecyl(g, 0.052, 0.052, gutL, gutterMat, -8.355, 2.39, zC, { rot: [PI / 2, 0, 0], segments: 10 });
  for (const zz of [3.4, 6.2, 7.8]) ecyl(g, 0.056, 0.056, 0.34, rust, -8.355, 2.39, zz, { rot: [PI / 2, 0, 0], segments: 10 });
  for (const zz of [3.0, 4.2, 5.5, 6.8, 8.0]) {
    ebox(g, 0.17, 0.028, 0.035, trimDeep, -8.44, 2.43, zz, { edgeOpacity: 0.35 });
    ebox(g, 0.04, 0.08, 0.035, trimDeep, -8.355, 2.345, zz, { edgeOpacity: 0.35 });
  }
  const dpX = -8.84, dpZ = Z1 + 0.075;
  ecyl(g, 0.036, 0.036, 1.15, pipeTeal, dpX, 1.86, dpZ, { segments: 10 });
  ecyl(g, 0.036, 0.036, 1.16, rust, dpX, 0.71, dpZ, { segments: 10 });
  for (const yy of [2.36, 1.3, 0.35]) ecyl(g, 0.042, 0.042, 0.05, yy > 1 ? pipeTeal : rustDk, dpX, yy, dpZ, { segments: 10 });
  {
    const pts = [[-8.36, 2.385, 8.08], [dpX + 0.02, 2.4, dpZ], [dpX, 2.33, dpZ]];
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    const el = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.038, 7, false), pipeTeal);
    g.add(el);
  }
  ecyl(g, 0.036, 0.044, 0.2, rust, dpX + 0.06, 0.12, dpZ, { rot: [0, 0, -1.0], segments: 10 });
  for (const yy of [2.1, 1.2, 0.5]) ebox(g, 0.12, 0.028, 0.045, trimDeep, dpX - 0.05, yy, dpZ - 0.03, { edgeOpacity: 0.35 });

  // exterior rain streak decals
  const stA = streakTex(15, '92,124,124', 6, true);
  const stB = streakTex(19, '146,82,55', 7);
  decal(g, stA, 0.8, 1.5, -8.55, 1.75, Z1 + 0.014, 0, { opacity: 0.7 });
  decal(g, stA, 0.6, 1.3, -11.1, 1.8, Z1 + 0.014, 0, { opacity: 0.7 });
  decal(g, stB, 0.5, 1.2, -8.95, 1.5, Z1 + 0.016, 0, { opacity: 0.7 });
  decal(g, stA, 0.5, 1.2, F + 0.014, 1.9, 3.45, PI / 2, { opacity: 0.65 });
  decal(g, stA, 0.5, 1.2, F + 0.014, 1.9, 7.58, PI / 2, { opacity: 0.65 });
  decal(g, stB, 0.6, 1.4, X0 - 0.014, 1.7, 6.9, -PI / 2, { opacity: 0.65 });
  decal(g, stA, 1.0, 1.8, X0 - 0.014, 1.75, 4.6, -PI / 2, { opacity: 0.6 });

  // back (-X) wall extras for orbit views: small shuttered window
  {
    const wx = X0 - 0.02, wy = 1.5, wz = 5.5;
    plate(g, panesTex(2, 2, { glowTop: '#f7fdf6', glowMid: '#dff3ef', glowBot: '#b6dfe4', frame: '#3d7f82' }), 0.72, 0.72, wx, wy, wz, -PI / 2);
    ebox(g, 0.05, 0.82, 0.06, trimDeep, wx - 0.015, wy, wz - 0.39, { edgeOpacity: 0.42 });
    ebox(g, 0.05, 0.82, 0.06, trimDeep, wx - 0.015, wy, wz + 0.39, { edgeOpacity: 0.42 });
    ebox(g, 0.05, 0.06, 0.84, trimDeep, wx - 0.015, wy + 0.39, wz, { edgeOpacity: 0.42 });
    ebox(g, 0.09, 0.05, 0.9, trimTeal, wx - 0.03, wy - 0.41, wz, { edgeOpacity: 0.42 });
    // teal shutters
    for (const sz of [-0.52, 0.52]) {
      ebox(g, 0.035, 0.74, 0.28, trimTeal, wx - 0.025, wy, wz + sz, { edgeOpacity: 0.42 });
      for (let k = 0; k < 4; k++) ebox(g, 0.012, 0.04, 0.22, trimDeep, wx - 0.046, wy - 0.24 + k * 0.16, wz + sz, { edge: false });
    }
  }

  // -Z gable face (orbit view): small teal-trimmed window + streaks
  {
    const wz = Z0 - 0.012;
    plate(g, panesTex(2, 2, { glowTop: '#f7fdf6', glowMid: '#dff3ef', glowBot: '#b6dfe4', frame: '#3d7f82' }), 0.74, 0.66, RX, 1.55, wz, PI);
    ebox(g, 0.9, 0.06, 0.06, trimDeep, RX, 1.92, Z0 - 0.03, { edgeOpacity: 0.42 });
    ebox(g, 0.96, 0.05, 0.1, trimTeal, RX, 1.2, Z0 - 0.045, { edgeOpacity: 0.42 });
    ebox(g, 0.06, 0.72, 0.06, trimDeep, RX - 0.4, 1.55, Z0 - 0.03, { edgeOpacity: 0.42 });
    ebox(g, 0.06, 0.72, 0.06, trimDeep, RX + 0.4, 1.55, Z0 - 0.03, { edgeOpacity: 0.42 });
    ebox(g, 0.02, 0.62, 0.05, trimDeep, RX, 1.55, Z0 - 0.035, { edgeOpacity: 0.36 });
    decal(g, stA, 0.8, 1.5, RX + 0.62, 1.7, Z0 - 0.014, PI, { opacity: 0.65 });
    decal(g, stA, 0.7, 1.4, RX - 0.6, 1.75, Z0 - 0.014, PI, { opacity: 0.6 });
  }

  // -------------------------------------------------------------------------
  // Interior
  // -------------------------------------------------------------------------
  buildWaitingRoomInterior(g, { FY, IX0: X0 + T, IX1: F - T, IZ0: Z0 + T, IZ1: Z1 - T, FX: fx, GY0, GY1 });

  return g;
}
