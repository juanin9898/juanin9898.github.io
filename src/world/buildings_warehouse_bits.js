// 潮見港 · small reusable prop builders for the warehouse interior.
import { COLORS } from '../core/constants.js';
import {
  THREE, toon, ebox, erbox, ecyl, esphere, etorus, ring, bgBox,
  canvasTexture, mulberry32, randRange, TAU, FONT_JP, FONT_LATIN,
} from './buildings_common.js';

const PI = Math.PI;
const foamMat = toon(0xf9fbf6);
const foamLid = toon(0xedf3ef);
const tapeCream = toon(0xf0e0b8);
const crateBlue = toon(0x3d8fd2);
const crateDeep = toon(0x2e6fb3);
const rngI = mulberry32(5511);

/** Styrofoam fish box. (x, y, z) = bottom centre. */
export function foamBox(g, x, y, z, w = 0.7, h = 0.3, d = 0.46, yaw = 0, o = {}) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.rotation.y = yaw;
  g.add(grp);
  const bodyH = Math.max(0.06, h - 0.065);
  erbox(grp, w, bodyH, d, o.mat ?? foamMat, 0, bodyH / 2, 0, { radius: 0.03, edgeOpacity: 0.4 });
  erbox(grp, w + 0.025, 0.07, d + 0.025, foamLid, 0, h - 0.035, 0, { radius: 0.028, edgeOpacity: 0.46 });
  if (o.tape !== false) ebox(grp, 0.055, h + 0.004, d + 0.04, o.tapeMat ?? tapeCream, 0, h / 2, 0, { edge: false });
  if (o.label !== false) {
    ebox(grp, 0.16, 0.09, 0.012, toon(0x4d9fd8), -w * 0.22, h * 0.45, d / 2 + 0.004, { edge: false });
    ebox(grp, 0.09, 0.058, 0.012, toon(0xff8d6e), w * 0.26, h * 0.5, d / 2 + 0.004, { edge: false });
  }
  return grp;
}

/** Closed blue/teal plastic crate. (x, y, z) = bottom centre. */
export function blueCrate(g, x, y, z, w = 0.6, h = 0.3, d = 0.42, yaw = 0, col = crateBlue, deep = crateDeep) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.rotation.y = yaw;
  g.add(grp);
  erbox(grp, w, h, d, col, 0, h / 2, 0, { radius: 0.028, edgeOpacity: 0.45 });
  ebox(grp, w + 0.035, 0.05, d + 0.035, deep, 0, h - 0.025, 0, { edgeOpacity: 0.42 });
  ebox(grp, w - 0.16, 0.02, d - 0.16, toon(0x255078), 0, h + 0.004, 0, { edge: false });
  for (const sx of [-1, 1]) {
    ebox(grp, 0.022, h * 0.58, d * 0.52, deep, sx * (w / 2 + 0.004), h * 0.42, 0, { edge: false });
  }
  for (const sz of [-1, 1]) {
    ebox(grp, w * 0.34, 0.06, 0.012, toon(0x234a70), 0, h * 0.68, sz * (d / 2 + 0.005), { edge: false });
  }
  return grp;
}

/** Open-top plastic crate (contents visible). (x, y, z) = bottom centre. */
export function openCrate(g, x, y, z, w = 0.56, h = 0.24, d = 0.4, yaw = 0, col = crateBlue, deep = crateDeep) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.rotation.y = yaw;
  g.add(grp);
  const t = 0.034;
  ebox(grp, w, t, d, col, 0, t / 2, 0, { edgeOpacity: 0.4 });
  ebox(grp, w, h, t, col, 0, h / 2, d / 2 - t / 2, { edgeOpacity: 0.42 });
  ebox(grp, w, h, t, col, 0, h / 2, -d / 2 + t / 2, { edgeOpacity: 0.42 });
  ebox(grp, t, h, d, col, -w / 2 + t / 2, h / 2, 0, { edgeOpacity: 0.42 });
  ebox(grp, t, h, d, col, w / 2 - t / 2, h / 2, 0, { edgeOpacity: 0.42 });
  // corner posts / rim
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    ebox(grp, 0.05, h + 0.025, 0.05, deep, sx * (w / 2 - 0.025), (h + 0.025) / 2, sz * (d / 2 - 0.025), { edgeOpacity: 0.38 });
  }
  ebox(grp, w - 0.08, 0.012, 0.02, toon(0x255078), 0, h + 0.006, 0, { edge: false });
  return grp;
}

/** Blue plastic drum. (x, y, z) = bottom centre. */
export function barrel(g, x, y, z, col = crateBlue, deep = crateDeep) {
  ecyl(g, 0.235, 0.235, 0.76, col, x, y + 0.38, z, { segments: 16 });
  ring(g, 0.238, 0.018, deep, x, y + 0.22, z, [PI / 2, 0, 0], { rs: 6, ts: 18 });
  ring(g, 0.238, 0.018, deep, x, y + 0.56, z, [PI / 2, 0, 0], { rs: 6, ts: 18 });
  ecyl(g, 0.24, 0.24, 0.05, deep, x, y + 0.745, z, { segments: 16 });
  ecyl(g, 0.2, 0.2, 0.022, toon(0x5aa6e2), x, y + 0.775, z, { segments: 16 });
  ecyl(g, 0.045, 0.045, 0.035, toon(0xeef2ea), x + 0.11, y + 0.795, z + 0.05, { segments: 8 });
  // pale label stripe
  ring(g, 0.237, 0.012, toon(0xe9efe9), x, y + 0.42, z, [PI / 2, 0, 0], { rs: 6, ts: 18 });
}

/** Coiled rope lying flat. (x, y, z) = bottom centre. */
export function ropeCoil(g, x, y, z, R = 0.14, col = toon(0xf08a50)) {
  for (let i = 0; i < 3; i++) {
    ring(g, R - i * 0.018, 0.032, col, x + (i % 2 ? 0.012 : -0.008), y + 0.032 + i * 0.052, z + (i % 2 ? -0.01 : 0.008), [PI / 2, 0, 0], { rs: 6, ts: 18 });
  }
}

/** Cardboard carton. (x, y, z) = bottom centre. */
export function cardboard(g, x, y, z, w = 0.4, h = 0.28, d = 0.38, yaw = 0) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.rotation.y = yaw;
  g.add(grp);
  erbox(grp, w, h, d, toon(0xd9b384), 0, h / 2, 0, { radius: 0.02, edgeOpacity: 0.42 });
  ebox(grp, w + 0.006, 0.045, d + 0.006, toon(0xeed7ae), 0, h - 0.02, 0, { edge: false });
  ebox(grp, 0.06, h + 0.005, d + 0.01, toon(0xc9a06d), 0, h / 2, 0, { edge: false });
  ebox(grp, w * 0.3, h * 0.32, 0.008, toon(0xf4efe0), w * 0.18, h * 0.45, d / 2 + 0.005, { edge: false });
  return grp;
}

/** Small fish (ellipsoid + tail + eyes), centred at (x, y, z), nose toward +Z. */
export function fish(g, x, y, z, len = 0.24, yaw = 0, col = 0x8fb8c4) {
  const grp = new THREE.Group();
  grp.position.set(x, y, z);
  grp.rotation.y = yaw;
  g.add(grp);
  const body = toon(col);
  const dark = toon(new THREE.Color(col).multiplyScalar(0.66).getHex());
  esphere(grp, 0.5, body, 0, 0, 0, { ws: 12, hs: 9, scale: [0.3 * len, 0.56 * len, 1.0 * len] });
  esphere(grp, 0.5, toon(0xf4f6ee), 0, -0.09 * len, 0.02 * len, { ws: 10, hs: 8, scale: [0.25 * len, 0.34 * len, 0.76 * len] });
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.2 * len, 0.34 * len, 4), dark);
  tail.scale.set(1, 1, 0.28);
  tail.rotation.x = -PI / 2;
  tail.rotation.z = PI / 4;
  tail.position.set(0, 0, -0.64 * len);
  grp.add(tail);
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.11 * len, 0.24 * len, 3), dark);
  fin.scale.set(1, 1, 0.3);
  fin.rotation.x = 0.55;
  fin.position.set(0, 0.28 * len, -0.04 * len);
  grp.add(fin);
  esphere(grp, 0.05 * len + 0.006, toon(0x1f353d), 0.125 * len, 0.07 * len, 0.36 * len, { ws: 8, hs: 6 });
  esphere(grp, 0.05 * len + 0.006, toon(0x1f353d), -0.125 * len, 0.07 * len, 0.36 * len, { ws: 8, hs: 6 });
  return grp;
}

/** Beveled translucent ice cube; (x, y, z) = bottom centre. */
export function iceCube(g, x, y, z, s = 0.1, yaw = 0, iceMat) {
  const m = erbox(g, s, s * 0.82, s, iceMat, x, y + s * 0.41, z, {
    radius: s * 0.2,
    radiusSegments: 2,
    rot: [randRange(rngI, -0.22, 0.22), yaw, randRange(rngI, -0.22, 0.22)],
    edgeColor: 0x3f93a0,
    edgeOpacity: 0.36,
    edgeThreshold: 22,
    receive: false,
  });
  m.renderOrder = 3;
  return m;
}

/** Rubber rain boot hanging from its loop at (x, topY, z); foot points +Z. */
export function boot(g, x, topY, z, colorHex, rotY = 0, scale = 1) {
  const grp = new THREE.Group();
  grp.position.set(x, topY, z);
  grp.rotation.y = rotY;
  grp.scale.setScalar(scale);
  g.add(grp);
  const mat = toon(colorHex);
  const dark = toon(new THREE.Color(colorHex).multiplyScalar(0.66).getHex());
  const light = toon(new THREE.Color(colorHex).lerp(new THREE.Color(0xffffff), 0.3).getHex());
  // shaft (hangs down from the hook)
  ecyl(grp, 0.07, 0.083, 0.36, mat, 0, -0.2, 0, { segments: 12, edge: true, edgeOpacity: 0.32, edgeThreshold: 42 });
  ring(grp, 0.076, 0.02, dark, 0, -0.03, 0, [PI / 2, 0, 0], { rs: 6, ts: 16 });
  ring(grp, 0.082, 0.012, light, 0, -0.165, 0, [PI / 2, 0, 0], { rs: 6, ts: 16 });
  // hanging loop
  etorus(grp, 0.036, 0.011, dark, 0, 0.035, 0, { rot: [0, PI / 2, 0], rs: 6, ts: 14 });
  // foot
  erbox(grp, 0.155, 0.105, 0.25, mat, 0, -0.385, 0.085, { radius: 0.046, edgeOpacity: 0.36 });
  esphere(grp, 0.08, mat, 0, -0.39, 0.2, { ws: 12, hs: 8, scale: [0.95, 0.72, 1.0] });
  // sole
  ebox(grp, 0.168, 0.028, 0.31, dark, 0, -0.445, 0.09, { edgeOpacity: 0.32, edgeThreshold: 42 });
  return grp;
}

/** Chest freezer on the warehouse floor. Front (stickers) faces -Z. */
export function chestFreezer(g, x, z, w = 1.1) {
  const d = 0.66;
  const y0 = 0.045;
  const bodyMat = toon(0xf3f6f1);
  const lidMat = toon(0xfbfcf7);
  erbox(g, w, 0.78, d, bodyMat, x, y0 + 0.4, z, { radius: 0.05, edgeOpacity: 0.46 });
  erbox(g, w + 0.035, 0.08, d + 0.035, lidMat, x, y0 + 0.83, z, { radius: 0.03, edgeOpacity: 0.48 });
  ebox(g, w - 0.06, 0.022, d - 0.06, toon(0x6e8990), x, y0 + 0.785, z, { edge: false });
  // handle bar (front, -Z)
  ecyl(g, 0.018, 0.018, 0.5, steelLtSafe(), x, y0 + 0.75, z - d / 2 - 0.035, { rot: [0, 0, PI / 2], segments: 8 });
  for (const sx of [-0.2, 0.2]) ebox(g, 0.035, 0.05, 0.05, toon(0x8ea4a8), x + sx, y0 + 0.75, z - d / 2 - 0.015, { edge: false });
  // hinges
  for (const sx of [-0.36, 0.36]) ebox(g, 0.09, 0.05, 0.05, toon(0x8ea4a8), x + sx, y0 + 0.8, z + d / 2 + 0.02, { edgeOpacity: 0.35 });
  // sticker sheet (front)
  const sheet = canvasTexture(384, 256, (ctx, Wd, Hd) => {
    ctx.clearRect(0, 0, Wd, Hd);
    // brand plate
    bgBox(ctx, 14, 22, 220, 86, 12, '#2f7780', '#1d5961', 5);
    ctx.fillStyle = '#f6f3e4';
    ctx.font = `800 38px ${FONT_JP}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('潮見冷凍', 124, 54);
    ctx.font = `700 15px ${FONT_LATIN}`;
    ctx.fillStyle = '#bfe6e0';
    ctx.fillText('SHIOMI FREEZER · -25°C', 124, 87);
    // snowflake round badge
    ctx.save();
    ctx.translate(300, 62);
    ctx.fillStyle = '#8fd0d8'; ctx.beginPath(); ctx.arc(0, 0, 42, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath(); ctx.moveTo(-28, 0); ctx.lineTo(28, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(24, -8); ctx.moveTo(16, 0); ctx.lineTo(24, 8);
      ctx.moveTo(-16, 0); ctx.lineTo(-24, -8); ctx.moveTo(-16, 0); ctx.lineTo(-24, 8); ctx.stroke();
    }
    ctx.restore();
    // colourful promo stickers
    const stickers = [[28, 132, 120, 96, '#ffd348', '鮮度保持', '#3b4c52'], [166, 128, 92, 92, '#ff8d6e', '国産', '#fff8ea'], [274, 122, 96, 60, '#4fa9a6', '省エネ', '#f4fbf6'], [274, 192, 96, 42, '#f2efe2', '保冷', '#2f7780']];
    for (const [sx, sy, sw, sh, col, txt, tc] of stickers) {
      bgBox(ctx, sx, sy, sw, sh, 14, col, 'rgba(40,70,80,0.45)', 4);
      ctx.fillStyle = tc;
      ctx.font = `800 ${Math.min(30, sw / (txt.length + 0.5))}px ${FONT_JP}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(txt, sx + sw / 2, sy + sh / 2 + 2);
    }
  });
  // texture front faces -Z: draw right-reading by placing plane with ry=PI at z - d/2 - 0.008
  const mat = new THREE.MeshBasicMaterial({ map: sheet, transparent: true, depthWrite: false, toneMapped: false });
  const plateM = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.574), mat);
  plateM.position.set(x, y0 + 0.44, z - d / 2 - 0.008);
  plateM.rotation.y = PI;
  plateM.renderOrder = 2;
  g.add(plateM);
  // compressor vents (lower front right)
  for (let i = 0; i < 4; i++) ebox(g, 0.3, 0.018, 0.014, toon(0x6e8990), x + 0.28, y0 + 0.11 + i * 0.036, z - d / 2 - 0.006, { edge: false });
  // rubber feet
  for (const sx of [-0.42, 0.42]) for (const sz of [-0.24, 0.24]) ecyl(g, 0.035, 0.04, 0.05, toon(0x4a6169), x + sx, y0 + 0.01, z + sz, { segments: 8 });
}

let _steelLt = null;
function steelLtSafe() {
  if (!_steelLt) _steelLt = toon(0xe2eaea);
  return _steelLt;
}
