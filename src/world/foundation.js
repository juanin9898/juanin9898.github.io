// 潮見港 · 太阳雨 — Foundation module
// Plinth, L-shaped concrete quay, hazard curbs, cutaway specimen face,
// harbor quay walls (relief blocks, barnacles, rings, ladders, pipes,
// animated seaweed), steps + boarding platform, slipway, breakwater mole,
// and tetrapod armor units.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  COLORS, BASE, QUAY_LEFT, QUAY_BACK, QUAY_WALLS, STEPS, SLIPWAY, BREAKWATER,
  TETRA_CLUSTERS, PUDDLES,
} from '../core/constants.js';
import {
  toon, box, rbox, cyl, sphere, torus, canvasTexture, addEdges,
  outlineHull, onUpdate, edgeMaterial, mulberry32, randRange, pick, clamp, lerp,
  smoothstep, TAU, FONT_LATIN, FONT_SERIF,
} from '../core/utils.js';

// ---------------------------------------------------------------------------
// Small local helpers
// ---------------------------------------------------------------------------
const TOP_Y = BASE.topY;                 // 0
const BOT_Y = BASE.bottomY;              // -5.25
const SEABED_Y = BASE.seabedY;           // -5.02
const WATER_Y = BASE.waterY;             // -1.15
const WALL_H = TOP_Y - BOT_Y;            // 5.25
const EDGE = COLORS.ink;
const PLAT = STEPS.platform;

const hex2 = (n) => n.toString(16).padStart(2, '0');
const css = (hex) => `#${hex2((hex >> 16) & 255)}${hex2((hex >> 8) & 255)}${hex2(hex & 255)}`;
const rgba = (hex, a) => `rgba(${(hex >> 16) & 255},${(hex >> 8) & 255},${hex & 255},${a})`;
function mixHex(a, b, t) {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return (Math.round(lerp(ar, br, t)) << 16) | (Math.round(lerp(ag, bg, t)) << 8) | Math.round(lerp(ab, bb, t));
}

/** Soft radial watercolour blob. color must be '#rrggbb'. */
function softBlob(ctx, x, y, rx, ry, color, alpha, rot = 0, core = 0.6) {
  if (rx <= 0.5 || ry <= 0.5) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
  g.addColorStop(0, color);
  g.addColorStop(core, color);
  g.addColorStop(core + (1 - core) * 0.55, color + '99');
  g.addColorStop(1, color + '00');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, rx, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/** Irregular ellipse blob (hand-drawn look). color '#rrggbb'. */
function roughBlob(ctx, x, y, rx, ry, rng, color, alpha, rot = 0, irregular = 0.22, n = 10) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const k = 1 + (rng() - 0.5) * 2 * irregular;
    const px = Math.cos(a) * rx * k;
    const py = Math.sin(a) * ry * k;
    if (i === 0) ctx.moveTo(px, py);
    else {
      const pa = ((i - 1) / n) * TAU;
      const pk = 1 + (rng() - 0.5) * 2 * irregular;
      const qx = Math.cos(pa) * rx * pk, qy = Math.sin(pa) * ry * pk;
      ctx.quadraticCurveTo((px + qx) / 2 + (rng() - 0.5) * rx * 0.25, (py + qy) / 2 + (rng() - 0.5) * ry * 0.25, px, py);
    }
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Fine speckle grain. */
function speckle(ctx, W, H, rng, count, colors, aMin, aMax, sMin, sMax) {
  ctx.save();
  for (let i = 0; i < count; i++) {
    const c = pick(rng, colors);
    ctx.globalAlpha = randRange(rng, aMin, aMax);
    ctx.fillStyle = c;
    const s = randRange(rng, sMin, sMax);
    ctx.fillRect(rng() * W, rng() * H, s, s * randRange(rng, 0.6, 1.6));
  }
  ctx.restore();
}

/** Short wobbly stroke with round caps. */
function wobblyLine(ctx, x0, y0, x1, y1, rng, wobble = 2, segs = 12) {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  const dx = x1 - x0, dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  for (let i = 1; i <= segs; i++) {
    const t = i / segs;
    const w = Math.sin(t * Math.PI) * (rng() - 0.5) * 2 * wobble;
    ctx.lineTo(x0 + dx * t + nx * w, y0 + dy * t + ny * w);
  }
}

/** Random-walk crack with small branches. */
function drawCrack(ctx, rng, x, y, len, angle, color = 'rgba(44,82,94,0.5)', width = 1.5) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  let px = x, py = y, a = angle;
  const steps = Math.max(4, Math.floor(len / 15));
  const step = len / steps;
  ctx.beginPath();
  ctx.moveTo(px, py);
  for (let i = 0; i < steps; i++) {
    a += (rng() - 0.5) * 0.9;
    a = lerp(a, angle, 0.22);
    px += Math.cos(a) * step;
    py += Math.sin(a) * step;
    ctx.lineTo(px, py);
    if (rng() < 0.1) {
      const ba = a + (rng() < 0.5 ? 1 : -1) * (0.55 + rng() * 0.5);
      ctx.lineTo(px + Math.cos(ba) * step * 1.6, py + Math.sin(ba) * step * 1.6);
      ctx.moveTo(px, py);
    }
  }
  ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Merged block batches: many bevelled blocks with per-block vertex colours
// and one merged ink-edge LineSegments. Keeps draw calls tiny.
// ---------------------------------------------------------------------------
const _unitBox = new THREE.BoxGeometry(1, 1, 1);
const _unitSoft = new RoundedBoxGeometry(1, 1, 1, 1, 0.07);
const _edgeGeoCache = new Map();
const _m4 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v3 = new THREE.Vector3();
const _s3 = new THREE.Vector3();
const _col = new THREE.Color();

function unitEdges(geo, threshold) {
  const key = `${geo.uuid}|${threshold}`;
  if (!_edgeGeoCache.has(key)) _edgeGeoCache.set(key, new THREE.EdgesGeometry(geo, threshold));
  return _edgeGeoCache.get(key);
}

/**
 * list item: { x,y,z, w,h,d, rx?,ry?,rz?, color, shade?, edge? }
 */
function batchBlocks(list, opts = {}) {
  const {
    geo = _unitSoft, threshold = 40, matColor = 0xffffff, edges = true,
    edgeColor = COLORS.ink, edgeOpacity = 0.5, name = 'blocks', cast = true, receive = true,
  } = opts;
  const geos = [], egs = [];
  const unitEdge = edges ? unitEdges(geo, threshold) : null;
  for (const b of list) {
    _e.set(b.rx || 0, b.ry || 0, b.rz || 0);
    _q.setFromEuler(_e);
    _v3.set(b.x, b.y, b.z);
    _s3.set(b.w, b.h, b.d);
    _m4.compose(_v3, _q, _s3);
    const g = geo.clone().applyMatrix4(_m4);
    _col.setHex(b.color ?? COLORS.concrete);
    const shade = b.shade ?? 1;
    const n = g.attributes.position.count;
    const arr = new Float32Array(n * 3);
    const cr = _col.r * shade, cg = _col.g * shade, cb = _col.b * shade;
    for (let i = 0; i < n; i++) { arr[i * 3] = cr; arr[i * 3 + 1] = cg; arr[i * 3 + 2] = cb; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    geos.push(g);
    if (unitEdge && b.edge !== false) {
      const eg = unitEdge.clone();
      eg.applyMatrix4(_m4);
      egs.push(eg);
    }
  }
  const grp = new THREE.Group();
  grp.name = name;
  if (geos.length) {
    const merged = mergeGeometries(geos, false);
    const mesh = new THREE.Mesh(merged, toon(matColor, { vertexColors: true }));
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    mesh.name = `${name}-mesh`;
    grp.add(mesh);
  }
  if (egs.length) {
    const lines = new THREE.LineSegments(mergeGeometries(egs, false), edgeMaterial(edgeColor, edgeOpacity));
    lines.userData.isEdgeLine = true;
    lines.raycast = () => {};
    lines.renderOrder = 1;
    lines.name = `${name}-edges`;
    grp.add(lines);
  }
  return grp;
}

// ---------------------------------------------------------------------------
// 1. Collectible plinth + brass nameplate
// ---------------------------------------------------------------------------
function makePlaqueTexture() {
  return canvasTexture(2048, 128, (ctx, W, H) => {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#f8dc93');
    grad.addColorStop(0.26, '#eec96f');
    grad.addColorStop(0.6, '#dcae54');
    grad.addColorStop(1, '#c5943f');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    // soft sheen bands
    ctx.save();
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = '#fff7dd';
    for (const [a, b] of [[0.05, 0.18], [0.245, 0.275], [0.7, 0.8], [0.855, 0.875]]) {
      ctx.beginPath();
      ctx.moveTo(W * a, 0); ctx.lineTo(W * b, 0); ctx.lineTo(W * (b - 0.045), H); ctx.lineTo(W * (a - 0.045), H);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // brushed grain
    ctx.save();
    ctx.globalAlpha = 0.07;
    ctx.strokeStyle = '#6b4c1f';
    ctx.lineWidth = 1;
    for (let i = 0; i < 26; i++) {
      const y = (i + 0.5) * (H / 26);
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y + Math.sin(i * 1.7) * 1.5); ctx.stroke();
    }
    ctx.restore();
    // engraved border
    ctx.strokeStyle = 'rgba(74,52,22,0.6)'; ctx.lineWidth = 5; ctx.strokeRect(9, 9, W - 18, H - 18);
    ctx.strokeStyle = 'rgba(255,243,206,0.55)'; ctx.lineWidth = 2; ctx.strokeRect(16, 16, W - 32, H - 32);

    // lockup: 潮見港 | SHIOMI HARBOR / SUNSHOWER DIORAMA
    const kanji = '潮見港';
    const en = 'SHIOMI HARBOR';
    const sub = 'SUNSHOWER DIORAMA  ·  NO. 02';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.font = `800 104px ${FONT_SERIF}`;
    const w1 = ctx.measureText(kanji).width;
    ctx.font = `800 66px ${FONT_LATIN}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '4px';
    const w2 = ctx.measureText(en).width;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    const gap = 46, divW = 5;
    const total = w1 + gap + divW + gap + w2;
    const x0 = (W - total) / 2;
    const inkC = '#3b2a12', hiC = 'rgba(255,244,212,0.55)';
    // kanji (engraved: light below-right, dark on top)
    ctx.fillStyle = hiC;
    ctx.font = `800 104px ${FONT_SERIF}`;
    ctx.fillText(kanji, x0 + 2, H * 0.5 + 6);
    ctx.fillStyle = inkC;
    ctx.fillText(kanji, x0, H * 0.5 + 4);
    // divider
    const dx = x0 + w1 + gap;
    ctx.fillStyle = 'rgba(74,52,22,0.65)'; ctx.fillRect(dx, 24, divW, H - 48);
    ctx.fillStyle = 'rgba(255,243,206,0.5)'; ctx.fillRect(dx + divW, 24, 2, H - 48);
    // english
    const tx = dx + divW + gap;
    ctx.fillStyle = hiC;
    ctx.font = `800 66px ${FONT_LATIN}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '4px';
    ctx.fillText(en, tx + 2, 45 + 2);
    ctx.fillStyle = inkC;
    ctx.fillText(en, tx, 45);
    ctx.font = `700 25px ${FONT_LATIN}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '5px';
    ctx.fillStyle = 'rgba(59,42,18,0.86)';
    ctx.fillText(sub, tx + 2, 93);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    // screws
    for (const sx of [46, W - 46]) {
      ctx.fillStyle = 'rgba(70,48,20,0.5)';
      ctx.beginPath(); ctx.arc(sx + 1.5, H / 2 + 1.5, 10, 0, TAU); ctx.fill();
      ctx.fillStyle = '#c79a48';
      ctx.beginPath(); ctx.arc(sx, H / 2, 9.5, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(70,48,20,0.7)';
      ctx.beginPath(); ctx.arc(sx, H / 2, 6.5, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#e6c174'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(sx - 5, H / 2 + 3); ctx.lineTo(sx + 5, H / 2 - 3); ctx.stroke();
    }
  }, { anisotropy: 8 });
}

function buildPlinth() {
  const g = new THREE.Group();
  g.name = 'plinth';
  const over = BASE.plinthOverhang;
  const full = BASE.size + over * 2;       // 24.44
  const top = BASE.plinthTopY;             // -5.25
  const bot = BASE.plinthBottomY;          // -5.58
  const upperH = 0.25;

  // upper slab (rounded bevel)
  const slab = rbox(full, upperH, full, toon(COLORS.plinth), {
    radius: 0.085, radiusSegments: 4, pos: [0, top - upperH / 2, 0],
    cast: true, receive: true, name: 'plinth-slab',
  });
  addEdges(slab, { threshold: 12, color: EDGE, opacity: 0.42 });
  g.add(slab);

  // recessed darker foot
  const baseH = (top - bot) - upperH + 0.02;
  const base = rbox(full - 0.2, baseH, full - 0.2, toon(0xd2dcd6), {
    radius: 0.05, radiusSegments: 3, pos: [0, bot + baseH / 2, 0],
    receive: true, name: 'plinth-foot',
  });
  addEdges(base, { threshold: 14, color: EDGE, opacity: 0.34 });
  g.add(base);

  // subtle pale stone banding on the slab sides (thin decal frames)
  const bandMat = new THREE.MeshBasicMaterial({ color: COLORS.plinthShade, transparent: true, opacity: 0.34, depthWrite: false });
  const bandY = top - upperH + 0.035;
  const bH = 0.014;
  for (const dir of [1, -1]) {
    const bz = new THREE.Mesh(new THREE.PlaneGeometry(full - 0.36, bH), bandMat);
    bz.position.set(0, bandY, dir * (full / 2 + 0.004));
    if (dir < 0) bz.rotation.y = Math.PI;
    g.add(bz);
    const bx = new THREE.Mesh(new THREE.PlaneGeometry(full - 0.36, bH), bandMat);
    bx.position.set(dir * (full / 2 + 0.004), bandY, 0);
    bx.rotation.y = dir * Math.PI / 2;
    g.add(bx);
  }

  // brass nameplate on the front (+Z) face
  const plateW = 3.5, plateH = plateW * (128 / 2048);
  const plateY = top - upperH / 2 + 0.004;
  const faceZ = full / 2;
  const backing = rbox(plateW + 0.09, plateH + 0.045, 0.03, toon(0x9a7439), {
    radius: 0.012, radiusSegments: 2, pos: [0, plateY, faceZ + 0.008],
    cast: false, receive: false, name: 'plaque-backing',
  });
  addEdges(backing, { threshold: 20, color: EDGE, opacity: 0.55 });
  g.add(backing);
  const plateMat = new THREE.MeshBasicMaterial({ map: makePlaqueTexture(), toneMapped: false });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(plateW, plateH), plateMat);
  plate.position.set(0, plateY, faceZ + 0.0245);
  plate.name = 'plaque-潮見港';
  g.add(plate);
  // tiny brass corner rivets around the plate
  const rivetMat = toon(COLORS.brassLight);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const rv = sphere(0.018, rivetMat, { ws: 8, hs: 6, pos: [sx * (plateW / 2 + 0.03), plateY + sy * (plateH / 2 + 0.008), faceZ + 0.026] });
      g.add(rv);
    }
  }
  return g;
}

// ---------------------------------------------------------------------------
// 2. Concrete land top: world-space painted concrete texture + wet roughness
// ---------------------------------------------------------------------------
const DRAINS = [
  { kind: 'trench', x: -2.45, z: 7.0, len: 0.96, w: 0.34 },
  { kind: 'round', x: -4.5, z: -1.3, r: 0.32 },
  { kind: 'round', x: -7.45, z: 9.25, r: 0.27 },
  { kind: 'square', x: 1.05, z: -8.55, s: 0.56 },
];

const TOP_JOINTS_X = [-12, -9.3, -6.6, -4.0, -1.2, 1.9, 5.0];
const TOP_JOINTS_Z = [-12, -9.25, -6.0, -2.7, 0.65, 4.05, 7.5, 12.0];
const SLAB_TONES = [0xf3f4ee, 0xe9ece6, 0xf0ede2, 0xdde6e2, 0xece8dc, 0xe2eae8, 0xf4f2e8];
const WEAR_COLS = ['#e4e8e2', '#eef0e9', '#dae3df', '#e8e6dc'];

function paintLine(ctx, m, x0, z0, x1, z1, widthM, alpha, rng, color = '#ffd348') {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'butt';
  ctx.lineWidth = widthM * m.ppm;
  const len = Math.hypot((x1 - x0) * m.ppm, (z1 - z0) * m.ppm);
  wobblyLine(ctx, m.X(x0), m.Z(z0), m.X(x1), m.Z(z1), rng, 0.9 * (m.ppm / 85), Math.max(3, Math.ceil(len / 45)));
  ctx.stroke();
  ctx.restore();
}

function wearAlong(ctx, m, x0, z0, x1, z1, widthM, rng, density = 1.2, colors = WEAR_COLS) {
  const lenM = Math.hypot(x1 - x0, z1 - z0);
  const n = Math.floor(lenM * density * 5);
  const k = m.ppm / 85;
  ctx.save();
  for (let i = 0; i < n; i++) {
    const t = rng();
    const px = m.X(lerp(x0, x1, t)) + (rng() - 0.5) * 2.2 * widthM * m.ppm;
    const py = m.Z(lerp(z0, z1, t)) + (rng() - 0.5) * 2.2 * widthM * m.ppm;
    ctx.globalAlpha = randRange(rng, 0.35, 0.85);
    ctx.fillStyle = pick(rng, colors);
    ctx.fillRect(px - 3 * k, py - 2 * k, randRange(rng, 2, 8) * k, randRange(rng, 2, 5) * k);
  }
  ctx.restore();
}

function wearRect(ctx, m, x0, z0, x1, z1, rng, density = 26, colors = WEAR_COLS) {
  const area = Math.max(0.05, (x1 - x0) * (z1 - z0));
  const n = Math.floor(area * density);
  const k = m.ppm / 85;
  ctx.save();
  for (let i = 0; i < n; i++) {
    const px = m.X(randRange(rng, x0, x1));
    const py = m.Z(randRange(rng, z0, z1));
    ctx.globalAlpha = randRange(rng, 0.3, 0.8);
    ctx.fillStyle = pick(rng, colors);
    ctx.fillRect(px - 3 * k, py - 2 * k, randRange(rng, 2, 10) * k, randRange(rng, 2, 6) * k);
  }
  ctx.restore();
}

function paintStencilText(ctx, m, text, wx, wz, sizeM, rng, alpha = 0.68, rot = 0, font = FONT_LATIN, weight = 900, color = '#ffd348') {
  const k = m.ppm / 85;
  ctx.save();
  ctx.translate(m.X(wx), m.Z(wz));
  ctx.rotate(rot);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `${weight} ${Math.round(sizeM * m.ppm)}px ${font}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${Math.round(sizeM * m.ppm * 0.06)}px`;
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  ctx.fillText(text, 0, 0);
  ctx.restore();
  // worn paint: erase-ish dabs back to concrete colour
  const wM = sizeM * 0.85 * text.length * 0.62, hM = sizeM * 1.05;
  const c = Math.cos(rot), s = Math.sin(rot);
  ctx.save();
  for (let i = 0; i < Math.floor(14 + text.length * 6); i++) {
    const lx = randRange(rng, -wM / 2, wM / 2), lz = randRange(rng, -hM / 2, hM / 2);
    const px = m.X(wx + lx * c - lz * s), py = m.Z(wz + lx * s + lz * c);
    ctx.globalAlpha = randRange(rng, 0.3, 0.85);
    ctx.fillStyle = pick(rng, WEAR_COLS);
    ctx.fillRect(px, py, randRange(rng, 2, 9) * k, randRange(rng, 2, 5) * k);
  }
  ctx.restore();
}

function paintHatchBox(ctx, m, x0, z0, x1, z1, rng, alpha = 0.5, border = 0.075, spacing = 0.3, color = '#ffd348') {
  const k = m.ppm / 85;
  ctx.save();
  ctx.beginPath();
  ctx.rect(m.X(x0), m.Z(z0), (x1 - x0) * m.ppm, (z1 - z0) * m.ppm);
  ctx.clip();
  // diagonals
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha * 0.82;
  ctx.lineWidth = 0.06 * m.ppm;
  const diag = (z1 - z0), total = (x1 - x0) + diag;
  for (let t = -diag; t < total + diag; t += spacing) {
    ctx.beginPath();
    ctx.moveTo(m.X(x0 + t), m.Z(z0));
    ctx.lineTo(m.X(x0 + t - diag), m.Z(z1));
    ctx.stroke();
  }
  // border
  ctx.globalAlpha = alpha;
  ctx.lineWidth = border * m.ppm;
  ctx.strokeStyle = color;
  ctx.strokeRect(m.X(x0) + border * m.ppm * 0.5, m.Z(z0) + border * m.ppm * 0.5, (x1 - x0) * m.ppm - border * m.ppm, (z1 - z0) * m.ppm - border * m.ppm);
  // add a few scratches
  ctx.lineCap = 'butt';
  for (let i = 0; i < 10; i++) {
    const sx = m.X(randRange(rng, x0, x1)), sy = m.Z(randRange(rng, z0, z1));
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + randRange(rng, 0.2, 0.5) * m.ppm, sy + randRange(rng, -0.1, 0.1) * m.ppm);
    ctx.stroke();
  }
  ctx.restore();
  wearRect(ctx, m, x0, z0, x1, z1, rng, 34);
}

function drawTireArc(ctx, rctx, m, rng, P0, P1, P2, alpha = 0.13) {
  // quadratic bezier road arc, drawn as two parallel dashed rubber tracks
  const steps = 46;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = (1 - t) * (1 - t) * P0[0] + 2 * (1 - t) * t * P1[0] + t * t * P2[0];
    const z = (1 - t) * (1 - t) * P0[1] + 2 * (1 - t) * t * P1[1] + t * t * P2[1];
    pts.push([x, z]);
  }
  const halfTrack = 0.41;
  ctx.save();
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    for (let i = 0; i < steps; i++) {
      const a = pts[i], b = pts[i + 1];
      const dx = b[0] - a[0], dz = b[1] - a[1];
      const l = Math.hypot(dx, dz) || 1;
      const nx = -dz / l, ny = dx / l;
      const ax = a[0] + nx * side * halfTrack, az = a[1] + ny * side * halfTrack;
      const bx = b[0] + nx * side * halfTrack, bz = b[1] + ny * side * halfTrack;
      const fade = Math.sin(Math.min(1, i / steps) * Math.PI) ** 0.5;
      const a1 = alpha * fade * randRange(rng, 0.55, 1.15);
      ctx.strokeStyle = '#45666f';
      ctx.globalAlpha = a1;
      ctx.lineWidth = 0.13 * m.ppm;
      ctx.beginPath();
      ctx.moveTo(m.X(ax), m.Z(az));
      ctx.lineTo(m.X(bx), m.Z(bz));
      ctx.stroke();
      // tread ticks
      ctx.globalAlpha = a1 * 0.7;
      ctx.lineWidth = 0.035 * m.ppm;
      for (let k = 0; k < 3; k++) {
        const t2 = k / 3;
        const qx = lerp(ax, bx, t2), qz = lerp(az, bz, t2);
        ctx.beginPath();
        ctx.moveTo(m.X(qx - nx * 0.06), m.Z(qz - ny * 0.06));
        ctx.lineTo(m.X(qx + nx * 0.06), m.Z(qz + ny * 0.06));
        ctx.stroke();
      }
      // glazed (smoother) roughness track
      if (rctx) {
        rctx.save();
        rctx.strokeStyle = '#8c8c8c';
        rctx.globalAlpha = 0.5 * fade;
        rctx.lineWidth = 0.15 * m.ppm;
        rctx.beginPath();
        rctx.moveTo(m.X(ax), m.Z(az));
        rctx.lineTo(m.X(bx), m.Z(bz));
        rctx.stroke();
        rctx.restore();
      }
    }
  }
  ctx.restore();
}

function drawTopCanvas(ctx, rctx, rect, seed, kind) {
  const { xMin, xMax, zMin, zMax, ppm } = rect;
  const W = ctx.canvas.width, H = ctx.canvas.height;
  const X = (x) => (x - xMin) * ppm;
  const Z = (z) => (z - zMin) * ppm;
  const m = { X, Z, ppm };
  const k = ppm / 85;
  const rng = mulberry32(seed);

  // --- base wash -----------------------------------------------------------
  ctx.fillStyle = css(COLORS.concrete);
  ctx.fillRect(0, 0, W, H);
  rctx.fillStyle = '#d8d8d8';
  rctx.fillRect(0, 0, W, H);

  // large watercolour pools
  const pools = [COLORS.concreteLight, COLORS.concreteWarm, 0xe9eeea, 0xd7e1dd, 0xeef0e6, 0xdde8e6];
  for (let i = 0; i < 24; i++) {
    softBlob(ctx, rng() * W, rng() * H, randRange(rng, 0.1, 0.3) * W, randRange(rng, 0.06, 0.2) * H, css(pick(rng, pools)), randRange(rng, 0.25, 0.5), rng() * TAU, 0.35);
  }

  // --- slabs ---------------------------------------------------------------
  for (let i = 0; i < TOP_JOINTS_X.length - 1; i++) {
    for (let j = 0; j < TOP_JOINTS_Z.length - 1; j++) {
      const x0 = Math.max(TOP_JOINTS_X[i], xMin), x1 = Math.min(TOP_JOINTS_X[i + 1], xMax);
      const z0 = Math.max(TOP_JOINTS_Z[j], zMin), z1 = Math.min(TOP_JOINTS_Z[j + 1], zMax);
      if (x1 - x0 < 0.02 || z1 - z0 < 0.02) continue;
      const px0 = X(x0), py0 = Z(z0), pw = (x1 - x0) * ppm, ph = (z1 - z0) * ppm;
      ctx.save();
      ctx.beginPath(); ctx.rect(px0, py0, pw, ph); ctx.clip();
      ctx.globalAlpha = randRange(rng, 0.2, 0.42);
      ctx.fillStyle = css(pick(rng, SLAB_TONES));
      ctx.fillRect(px0, py0, pw, ph);
      ctx.globalAlpha = 1;
      const diag = rng() < 0.5;
      const g = diag ? ctx.createLinearGradient(px0, py0, px0 + pw, py0 + ph) : ctx.createLinearGradient(px0 + pw, py0, px0, py0 + ph);
      g.addColorStop(0, 'rgba(255,255,248,0.22)');
      g.addColorStop(0.55, 'rgba(255,255,248,0)');
      g.addColorStop(1, 'rgba(112,150,156,0.18)');
      ctx.fillStyle = g;
      ctx.fillRect(px0, py0, pw, ph);
      for (let q = 0; q < 3; q++) {
        softBlob(ctx, px0 + rng() * pw, py0 + rng() * ph, randRange(rng, 0.22, 0.55) * pw, randRange(rng, 0.22, 0.55) * ph, css(pick(rng, SLAB_TONES)), randRange(rng, 0.2, 0.4), rng() * TAU, 0.3);
      }
      // subtle worn corner
      if (rng() < 0.6) {
        const cx = rng() < 0.5 ? px0 : px0 + pw, cy = rng() < 0.5 ? py0 : py0 + ph;
        softBlob(ctx, cx, cy, 0.35 * ppm, 0.35 * ppm, '#c2d2cf', 0.35, 0, 0.2);
      }
      ctx.restore();
      rctx.save();
      rctx.beginPath(); rctx.rect(px0, py0, pw, ph); rctx.clip();
      rctx.globalAlpha = randRange(rng, 0.15, 0.35);
      rctx.fillStyle = rng() < 0.5 ? '#e6e6e6' : '#bcbcbc';
      rctx.fillRect(px0, py0, pw, ph);
      rctx.restore();
    }
  }

  // --- expansion joints ----------------------------------------------------
  const jointPass = (x0, y0, x1, y1) => {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const segs = Math.max(4, Math.ceil(len / 36));
    const passes = [
      ['rgba(70,112,124,0.11)', 8.5 * k],
      ['rgba(48,86,100,0.56)', 2.1 * k],
      ['rgba(255,255,250,0.42)', 1.6 * k],
    ];
    for (let p = 0; p < passes.length; p++) {
      const [col, lw] = passes[p];
      ctx.save();
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';
      const r2 = mulberry32(seed + Math.round(x0 * 13 + y0 * 7 + p * 97));
      const bw = (p === 2 ? 2.4 : 1.1) * k;
      ctx.save();
      if (p === 2) ctx.translate(1.6 * k, 1.6 * k);
      wobblyLine(ctx, x0, y0, x1, y1, r2, bw, segs);
      ctx.stroke();
      ctx.restore();
      ctx.restore();
    }
    // sealant darkening on roughness
    rctx.save();
    rctx.strokeStyle = '#6a6a6a'; rctx.globalAlpha = 0.7; rctx.lineWidth = 2.2 * k;
    const r3 = mulberry32(seed + Math.round(x0 * 11 + y0 * 5));
    wobblyLine(rctx, x0, y0, x1, y1, r3, 1.0 * k, segs); rctx.stroke();
    rctx.restore();
  };
  for (const xj of TOP_JOINTS_X) {
    if (xj > xMin + 0.01 && xj < xMax - 0.01) jointPass(X(xj), 0, X(xj), H);
  }
  for (const zj of TOP_JOINTS_Z) {
    if (zj > zMin + 0.01 && zj < zMax - 0.01) jointPass(0, Z(zj), W, Z(zj));
  }
  // chipped joint intersections
  for (const xj of TOP_JOINTS_X) {
    for (const zj of TOP_JOINTS_Z) {
      if (xj <= xMin + 0.05 || xj >= xMax - 0.05 || zj <= zMin + 0.05 || zj >= zMax - 0.05) continue;
      if (rng() < 0.45) {
        roughBlob(ctx, X(xj) + randRange(rng, -6, 6) * k, Z(zj) + randRange(rng, -6, 6) * k, randRange(rng, 0.05, 0.13) * ppm, randRange(rng, 0.04, 0.09) * ppm, rng, rng() < 0.5 ? '#b9cdca' : '#f4f5ee', 0.6, rng() * TAU);
      }
    }
  }

  // --- wet watercolour blotches -------------------------------------------
  for (let i = 0; i < 14; i++) {
    softBlob(ctx, rng() * W, rng() * H, randRange(rng, 0.5, 1.3) * ppm, randRange(rng, 0.3, 0.75) * ppm, css(pick(rng, [0x8eb5b5, 0xa5c5c3, 0x7fa9ad])), randRange(rng, 0.14, 0.26), rng() * 0.6 - 0.3, 0.3);
  }

  // --- damp zones around puddles ------------------------------------------
  for (const p of PUDDLES) {
    if (p.x < xMin - p.rx - 1.5 || p.x > xMax + p.rx + 1.5 || p.z < zMin - p.rz - 1.5 || p.z > zMax + p.rz + 1.5) continue;
    const cx = X(p.x), cy = Z(p.z);
    const rx = p.rx * ppm, ry = p.rz * ppm;
    // irregular outer damp halo
    softBlob(ctx, cx, cy, rx * 1.52, ry * 1.62, '#86aeae', 0.44, p.rot, 0.45);
    softBlob(ctx, cx + rx * 0.4, cy - ry * 0.25, rx * 0.85, ry * 1.1, '#93b8b7', 0.3, p.rot + 0.4, 0.3);
    softBlob(ctx, cx - rx * 0.55, cy + ry * 0.3, rx * 0.7, ry * 0.9, '#9fc1be', 0.3, p.rot - 0.3, 0.3);
    softBlob(ctx, cx, cy, rx * 0.95, ry * 0.98, '#a9c8c4', 0.34, p.rot, 0.55); // slightly paler damp core
    roughBlob(ctx, cx, cy, rx * 0.72, ry * 0.7, rng, '#7ea8a9', 0.3, p.rot, 0.12, 12);
    // roughness: smooth wet halo, glossy core
    softBlob(rctx, cx, cy, rx * 1.5, ry * 1.6, '#8c8c8c', 0.9, p.rot, 0.45);
    softBlob(rctx, cx, cy, rx * 0.82, ry * 0.86, '#5c5c5c', 0.92, p.rot, 0.5);
    // faint damp rim line
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(p.rot); ctx.scale(1, ry / rx);
    ctx.strokeStyle = 'rgba(72,120,128,0.34)'; ctx.lineWidth = 1.6 * k;
    ctx.beginPath(); ctx.arc(0, 0, rx * 1.38, 0.4, 2.6); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, rx * 1.4, 3.5, 5.6); ctx.stroke();
    ctx.restore();
  }

  // --- damp bands along water-facing edges ---------------------------------
  if (kind === 'left') {
    ctx.save();
    ctx.beginPath(); ctx.rect(0, Math.max(0, Z(-5.9)), W, H - Math.max(0, Z(-5.9))); ctx.clip();
    let g = ctx.createLinearGradient(X(-2.35), 0, X(-1.2), 0);
    g.addColorStop(0, 'rgba(120,166,168,0)'); g.addColorStop(0.55, 'rgba(120,166,168,0.28)'); g.addColorStop(1, 'rgba(108,156,160,0.5)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    g = ctx.createLinearGradient(X(-1.72), 0, X(-1.2), 0);
    g.addColorStop(0, 'rgba(96,146,152,0)'); g.addColorStop(1, 'rgba(90,140,148,0.36)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.restore();
    rctx.save();
    rctx.beginPath(); rctx.rect(0, Math.max(0, Z(-5.9)), W, H - Math.max(0, Z(-5.9))); rctx.clip();
    g = rctx.createLinearGradient(X(-2.35), 0, X(-1.2), 0);
    g.addColorStop(0, 'rgba(120,120,120,0)'); g.addColorStop(1, 'rgba(88,88,88,0.85)');
    rctx.fillStyle = g; rctx.fillRect(0, 0, W, H);
    rctx.restore();
    // damp near the back-arm seam (inner corner)
    softBlob(ctx, X(-1.45), Z(-6.25), 0.95 * ppm, 0.8 * ppm, '#8db3b3', 0.34, 0.6, 0.4);
    // slope toward the slipway foot
    softBlob(ctx, X(-2.6), Z(11.1), 1.25 * ppm, 1.0 * ppm, '#8ab1b2', 0.3, 0.2, 0.35);
  }
  if (kind === 'back') {
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, Z(-5.8)); ctx.clip();
    let g = ctx.createLinearGradient(0, Z(-6.75), 0, Z(-5.8));
    g.addColorStop(0, 'rgba(120,166,168,0)'); g.addColorStop(0.55, 'rgba(120,166,168,0.26)'); g.addColorStop(1, 'rgba(108,156,160,0.48)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.restore();
    // damp along east edge (toward breakwater & corner)
    ctx.save();
    let g2 = ctx.createLinearGradient(X(3.9), 0, X(5.0), 0);
    g2.addColorStop(0, 'rgba(120,166,168,0)'); g2.addColorStop(1, 'rgba(104,152,158,0.42)');
    ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);
    ctx.restore();
    softBlob(ctx, X(4.55), Z(-8.4), 0.75 * ppm, 1.2 * ppm, '#8ab1b3', 0.32, 0, 0.35);
    softBlob(ctx, X(4.6), Z(-6.35), 0.8 * ppm, 0.8 * ppm, '#8ab1b2', 0.3, 0.5, 0.35);
    rctx.save();
    let g3 = rctx.createLinearGradient(0, Z(-6.75), 0, Z(-5.8));
    g3.addColorStop(0, 'rgba(120,120,120,0)'); g3.addColorStop(1, 'rgba(88,88,88,0.85)');
    rctx.fillStyle = g3; rctx.fillRect(0, 0, W, H);
    let g4 = rctx.createLinearGradient(X(3.9), 0, X(5.0), 0);
    g4.addColorStop(0, 'rgba(120,120,120,0)'); g4.addColorStop(1, 'rgba(92,92,92,0.82)');
    rctx.fillStyle = g4; rctx.fillRect(0, 0, W, H);
    rctx.restore();
  }

  // --- fine cracks ---------------------------------------------------------
  const cracks = kind === 'left'
    ? [[-8.7, 6.15, 3.3, 0.35], [-4.55, -3.85, 2.5, 2.25], [-6.25, 1.9, 2.1, -0.5], [-2.95, 10.95, 1.7, 2.75], [-10.3, 2.4, 2.6, 1.15], [-3.75, 3.05, 1.55, 0.85], [-1.95, 4.15, 1.25, 1.85], [-9.2, 9.6, 1.9, -0.35], [-4.2, 6.7, 1.9, 2.6]]
    : [[2.55, -8.9, 2.3, 0.25], [0.45, -7.25, 1.7, 1.35], [4.25, -6.55, 1.3, 2.4], [3.3, -10.9, 1.6, 0.6]];
  for (const [cx, cz, len, ang] of cracks) {
    drawCrack(ctx, rng, X(cx), Z(cz), len * ppm, ang, 'rgba(44,84,98,0.48)', 1.6 * k);
    drawCrack(rctx, mulberry32(seed + 3), X(cx), Z(cz), len * ppm, ang, 'rgba(60,60,60,0.7)', 1.8 * k);
  }

  // --- tires, oil, stains --------------------------------------------------
  if (kind === 'left') {
    drawTireArc(ctx, rctx, m, rng, [-10.4, 8.2], [-6.2, 7.7], [-2.3, 2.6], 0.14);
    drawTireArc(ctx, rctx, m, rng, [-8.6, 11.55], [-4.8, 11.2], [-2.35, 6.2], 0.11);
    drawTireArc(ctx, rctx, m, rng, [-9.7, -1.6], [-6.0, -2.3], [-2.4, -1.1], 0.08);
  } else {
    drawTireArc(ctx, rctx, m, rng, [0.6, -6.95], [2.4, -7.55], [4.65, -6.8], 0.12);
    drawTireArc(ctx, rctx, m, rng, [3.2, -11.4], [4.4, -9.6], [4.5, -7.1], 0.08);
  }
  const oils = kind === 'left'
    ? [[-6.7, 5.1, 0.55], [-3.4, 6.3, 0.4], [-2.7, 2.9, 0.36], [-9.1, 4.4, 0.5], [-7.9, 0.4, 0.42], [-4.35, 8.9, 0.32]]
    : [[1.9, -7.9, 0.42], [3.6, -9.4, 0.36], [0.2, -9.2, 0.4]];
  for (const [ox, oz, orad] of oils) {
    softBlob(ctx, X(ox), Z(oz), orad * ppm, orad * 0.7 * ppm, '#5e858c', 0.22, rng() * TAU, 0.35);
    softBlob(rctx, X(ox), Z(oz), orad * 0.8 * ppm, orad * 0.55 * ppm, '#686868', 0.6, 0, 0.4);
  }

  // --- painted markings ----------------------------------------------------
  if (kind === 'left') {
    // faded yellow edge line along the quay
    for (const [z0, z1] of [[-5.65, 0.9], [1.35, 4.15], [4.5, 8.35]]) {
      paintLine(ctx, m, -1.6, z0, -1.6, z1, 0.085, 0.6, rng);
      wearAlong(ctx, m, -1.6, z0, -1.6, z1, 0.085, rng, 1.1);
    }
    paintLine(ctx, m, -1.6, 10.42, -1.6, 10.9, 0.085, 0.55, rng);
    wearAlong(ctx, m, -1.6, 10.42, -1.6, 10.9, 0.085, rng, 1.1);
    // berth stencils
    paintStencilText(ctx, m, '01', -2.2, 1.85, 0.86, rng, 0.66);
    paintStencilText(ctx, m, '02', -2.2, 5.6, 0.86, rng, 0.62);
    // keep-clear hatch in front of the steps
    paintHatchBox(ctx, m, -2.92, 8.58, -1.58, 9.82, rng, 0.5, 0.07, 0.3);
    // lane arrow to the quay
    ctx.save();
    ctx.strokeStyle = '#ffd348'; ctx.fillStyle = '#ffd348'; ctx.globalAlpha = 0.5;
    ctx.lineWidth = 0.11 * ppm; ctx.lineCap = 'butt';
    ctx.beginPath(); ctx.moveTo(X(-7.6), Z(6.55)); ctx.lineTo(X(-5.4), Z(6.55)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X(-5.55), Z(6.2)); ctx.lineTo(X(-4.85), Z(6.55)); ctx.lineTo(X(-5.55), Z(6.9)); ctx.closePath(); ctx.fill();
    ctx.restore();
    wearRect(ctx, m, -7.7, 6.1, -4.8, 7.0, rng, 16);
    // small stencilled utility note near manhole
    paintStencilText(ctx, m, 'D-2', -3.85, -2.0, 0.34, rng, 0.45, 0, FONT_LATIN, 800, '#476e7c');
  } else {
    // yellow edge line along back quay
    for (const [x0, x1] of [[-1.35, 0.95], [1.4, 3.05], [3.45, 4.82]]) {
      paintLine(ctx, m, x0, -6.17, x1, -6.17, 0.085, 0.6, rng);
      wearAlong(ctx, m, x0, -6.17, x1, -6.17, 0.085, rng, 1.1);
    }
    paintStencilText(ctx, m, '03', 3.0, -6.92, 0.86, rng, 0.62);
    paintHatchBox(ctx, m, 3.85, -8.35, 4.72, -7.05, rng, 0.42, 0.06, 0.28);
  }

  // --- grain and salt flecks ----------------------------------------------
  const areaK = (W * H) / (900 * 900);
  speckle(ctx, W, H, rng, Math.floor(5200 * areaK), ['#ffffff', '#c4d1ce', '#9cb6b6', '#f2f3ea', '#d3dcd6'], 0.05, 0.2, 1.0 * k, 2.8 * k);
  speckle(ctx, W, H, rng, Math.floor(700 * areaK), ['#6f989e', '#7da5a8'], 0.12, 0.3, 1.0 * k, 3.2 * k);

  // --- damp halos under drains --------------------------------------------
  for (const d of DRAINS) {
    if (d.x < xMin - 1.2 || d.x > xMax + 1.2 || d.z < zMin - 1.2 || d.z > zMax + 1.2) continue;
    if (d.kind === 'trench') {
      softBlob(ctx, X(d.x), Z(d.z), 0.5 * ppm, (d.len * 0.72) * ppm, '#86acae', 0.44, 0, 0.5);
      softBlob(rctx, X(d.x), Z(d.z), 0.55 * ppm, (d.len * 0.75) * ppm, '#6e6e6e', 0.8, 0, 0.5);
    } else {
      const rr = (d.r ?? d.s * 0.62) * ppm;
      softBlob(ctx, X(d.x), Z(d.z), rr * 2.1, rr * 2.1, '#86acae', 0.44, 0, 0.5);
      softBlob(rctx, X(d.x), Z(d.z), rr * 2.1, rr * 2.1, '#6e6e6e', 0.8, 0, 0.5);
    }
  }
}

function makeTopTextures(rect, seed, kind) {
  const dx = rect.xMax - rect.xMin, dz = rect.zMax - rect.zMin;
  const W = Math.round(dx * rect.ppm), H = Math.round(dz * rect.ppm);
  const cMap = document.createElement('canvas'); cMap.width = W; cMap.height = H;
  const cRough = document.createElement('canvas'); cRough.width = W; cRough.height = H;
  drawTopCanvas(cMap.getContext('2d'), cRough.getContext('2d'), rect, seed, kind);
  const map = new THREE.CanvasTexture(cMap);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  map.anisotropy = 8;
  map.needsUpdate = true;
  const roughnessMap = new THREE.CanvasTexture(cRough);
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
  roughnessMap.anisotropy = 4;
  roughnessMap.needsUpdate = true;
  return { map, roughnessMap };
}

function buildTopSurfaces() {
  const g = new THREE.Group();
  g.name = 'quay-top';
  const mk = (rect, seed, kind, name) => {
    const { map, roughnessMap } = makeTopTextures(rect, seed, kind);
    const mat = new THREE.MeshStandardMaterial({
      map, roughnessMap, roughness: 1.0, metalness: 0.0, envMapIntensity: 0.5,
    });
    const w = rect.xMax - rect.xMin, d = rect.zMax - rect.zMin;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set((rect.xMin + rect.xMax) / 2, TOP_Y, (rect.zMin + rect.zMax) / 2);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    mesh.name = name;
    g.add(mesh);
  };
  mk({ xMin: QUAY_LEFT.xMin, xMax: QUAY_LEFT.xMax, zMin: QUAY_LEFT.zMin, zMax: QUAY_LEFT.zMax, ppm: 85 }, 20261, 'left', 'top-left');
  mk({ xMin: QUAY_BACK.xMin, xMax: QUAY_BACK.xMax, zMin: QUAY_BACK.zMin, zMax: QUAY_BACK.zMax, ppm: 128 }, 20262, 'back', 'top-back');
  return g;
}

// --- drain grates & access covers ------------------------------------------
function makeRoundCoverTexture() {
  return canvasTexture(256, 256, (ctx, W, H) => {
    const c = W / 2;
    ctx.fillStyle = '#5f747a';
    ctx.beginPath(); ctx.arc(c, c, c, 0, TAU); ctx.fill();
    const g = ctx.createRadialGradient(c * 0.7, c * 0.65, 8, c, c, c);
    g.addColorStop(0, 'rgba(255,255,255,0.28)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(14,40,50,0.4)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c, c, c, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#33474f'; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(c, c, c - 7, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#8ea3a7'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(c, c, c - 22, 0, TAU); ctx.stroke();
    ctx.strokeStyle = '#3a4f57'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(c, c, c - 44, 0, TAU); ctx.stroke();
    // radial ribs
    ctx.strokeStyle = '#33474f'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(a) * 36, c + Math.sin(a) * 36);
      ctx.lineTo(c + Math.cos(a) * (c - 48), c + Math.sin(a) * (c - 48));
      ctx.stroke();
    }
    ctx.strokeStyle = '#7d9499'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + 0.08;
      ctx.beginPath();
      ctx.moveTo(c + Math.cos(a) * 38, c + Math.sin(a) * 38);
      ctx.lineTo(c + Math.cos(a) * (c - 50), c + Math.sin(a) * (c - 50));
      ctx.stroke();
    }
    // hub
    ctx.fillStyle = '#42575e'; ctx.beginPath(); ctx.arc(c, c, 30, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#93a7ab'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(c, c, 30, 0, TAU); ctx.stroke();
    ctx.fillStyle = '#263b45';
    ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3; const px = c + Math.cos(a) * 15, py = c + Math.sin(a) * 15; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
    ctx.closePath(); ctx.fill();
    // rust hint
    ctx.globalAlpha = 0.25; ctx.fillStyle = '#b76847';
    ctx.beginPath(); ctx.arc(c * 1.2, c * 1.35, 34, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
  }, { anisotropy: 8 });
}

function makeSquareCoverTexture() {
  return canvasTexture(256, 256, (ctx, W, H) => {
    ctx.fillStyle = '#93a8ab'; ctx.fillRect(0, 0, W, H);
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, 'rgba(255,255,255,0.3)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(20,50,60,0.28)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#4a626a'; ctx.lineWidth = 9; ctx.strokeRect(6, 6, W - 12, H - 12);
    ctx.strokeStyle = '#6d858b'; ctx.lineWidth = 3; ctx.strokeRect(22, 22, W - 44, H - 44);
    // diamond tread pattern
    ctx.save();
    ctx.beginPath(); ctx.rect(30, 30, W - 60, H - 60); ctx.clip();
    ctx.strokeStyle = 'rgba(58,82,90,0.75)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (let i = -8; i < 16; i++) {
      for (let j = -8; j < 16; j++) {
        const px = i * 24 + (j % 2) * 12, py = j * 22;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + 11, py - 8); ctx.stroke();
      }
    }
    ctx.restore();
    // corner bolts
    ctx.fillStyle = '#3e555d';
    for (const [bx, by] of [[40, 40], [W - 40, 40], [40, H - 40], [W - 40, H - 40]]) {
      ctx.beginPath(); ctx.arc(bx, by, 8, 0, TAU); ctx.fill();
      ctx.fillStyle = '#b7c8ca'; ctx.beginPath(); ctx.arc(bx - 2, by - 2, 3, 0, TAU); ctx.fill();
      ctx.fillStyle = '#3e555d';
    }
  }, { anisotropy: 8 });
}

function buildDrains() {
  const g = new THREE.Group();
  g.name = 'drains';
  const blocks = [];
  const C_IRON = 0x4b6068, C_IRON_D = 0x263c46, C_IRON_L = 0x62787e, C_DARK = 0x14292f, C_STEEL = 0xa9b9bb;
  const roundCoverMat = toon(0xffffff, { map: makeRoundCoverTexture() });
  const roundCoverGeo = new THREE.CylinderGeometry(1, 1, 1, 28);
  const sqCoverMat = toon(0xffffff, { map: makeSquareCoverTexture() });

  for (const d of DRAINS) {
    if (d.kind === 'trench') {
      const L = d.len, Wd = d.w, y0 = 0.0;
      // frame
      blocks.push({ x: d.x - Wd / 2 + 0.035, y: y0 + 0.018, z: d.z, w: 0.07, h: 0.036, d: L, color: C_IRON, ry: 0 });
      blocks.push({ x: d.x + Wd / 2 - 0.035, y: y0 + 0.018, z: d.z, w: 0.07, h: 0.036, d: L, color: C_IRON });
      blocks.push({ x: d.x, y: y0 + 0.018, z: d.z - L / 2 + 0.035, w: Wd, h: 0.036, d: 0.07, color: C_IRON });
      blocks.push({ x: d.x, y: y0 + 0.018, z: d.z + L / 2 - 0.035, w: Wd, h: 0.036, d: 0.07, color: C_IRON });
      // dark pit + slats
      blocks.push({ x: d.x, y: y0 + 0.010, z: d.z, w: Wd - 0.1, h: 0.012, d: L - 0.1, color: C_DARK, edge: false });
      const n = 8;
      for (let i = 0; i < n; i++) {
        const z = d.z - L / 2 + 0.12 + (i / (n - 1)) * (L - 0.24);
        blocks.push({ x: d.x, y: y0 + 0.024, z, w: Wd - 0.13, h: 0.018, d: 0.048, color: i % 2 ? C_IRON_L : C_IRON, edge: false });
      }
    } else if (d.kind === 'round') {
      const r = d.r;
      // outer collar
      blocks.push({ x: d.x, y: 0.008, z: d.z, w: r * 2 + 0.13, h: 0.016, d: r * 2 + 0.13, color: C_IRON, edge: true });
      const cover = new THREE.Mesh(roundCoverGeo, [toon(C_IRON_D), roundCoverMat, toon(C_IRON_D)]);
      cover.scale.set(r, 0.024, r);
      cover.position.set(d.x, 0.026, d.z);
      cover.name = 'round-cover';
      g.add(cover);
      // rim ring torus
      const rim = torus(r + 0.02, 0.02, toon(C_IRON_L), { rs: 6, ts: 28, rot: [Math.PI / 2, 0, 0], pos: [d.x, 0.03, d.z], cast: false });
      g.add(rim);
    } else if (d.kind === 'square') {
      const s = d.s;
      blocks.push({ x: d.x, y: 0.008, z: d.z, w: s + 0.13, h: 0.016, d: s + 0.13, color: C_IRON, edge: true });
      const cover = new THREE.Mesh(new THREE.BoxGeometry(s, 0.024, s), [toon(C_IRON_D), toon(C_IRON_D), sqCoverMat, toon(C_IRON_D), toon(C_IRON_D), toon(C_IRON_D)]);
      cover.position.set(d.x, 0.026, d.z);
      cover.receiveShadow = true;
      cover.name = 'square-cover';
      g.add(cover);
    }
  }
  if (blocks.length) {
    g.add(batchBlocks(blocks, { geo: _unitBox, threshold: 45, edgeOpacity: 0.42, name: 'drain-bits', cast: false }));
  }
  return g;
}

// ---------------------------------------------------------------------------
// 3. Hazard-striped curb along the water-facing quay edges
// ---------------------------------------------------------------------------
function makeHazardTexture() {
  return canvasTexture(512, 512, (ctx, W, H) => {
    const rng = mulberry32(7719);
    // Diagonal yellow / ink-black bands: f(u+v)*2, tile = 1 world unit.
    for (let k = 0; k < 8; k++) {
      const a = k / 4, b = a + 0.25;
      const line = (c) => (c <= 1 ? [[c * W, 0], [0, c * H]] : [[W, (c - 1) * H], [(c - 1) * W, H]]);
      const [a1, a2] = line(a);
      const [b1, b2] = line(b);
      ctx.fillStyle = k % 2 === 0 ? css(COLORS.yellow) : css(COLORS.black);
      ctx.beginPath();
      ctx.moveTo(a1[0], a1[1]); ctx.lineTo(b1[0], b1[1]); ctx.lineTo(b2[0], b2[1]); ctx.lineTo(a2[0], a2[1]);
      ctx.closePath(); ctx.fill();
    }
    // wrapped soft tone variation
    const wrapBlob = (x, y, rx, ry, color, alpha, rot) => {
      for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) {
        if (x + ox < -rx || x + ox > W + rx || y + oy < -ry || y + oy > H + ry) continue;
        softBlob(ctx, x + ox, y + oy, rx, ry, color, alpha, rot, 0.3);
      }
    };
    for (let i = 0; i < 10; i++) {
      wrapBlob(rng() * W, rng() * H, randRange(rng, 50, 110), randRange(rng, 36, 80), i % 2 ? '#fff0b0' : '#12262e', randRange(rng, 0.07, 0.15), rng() * TAU);
    }
    // worn-through pale concrete chips (wrapped so the tile repeats cleanly)
    const chipCols = ['#dfe4de', '#cfd9d5', '#e9ece6', '#bccbc8', '#d7ded8'];
    const chip = (x, y, r, col, alpha, rot) => {
      for (const ox of [-W, 0, W]) for (const oy of [-H, 0, H]) {
        if (x + ox < -r * 1.6 || x + ox > W + r * 1.6 || y + oy < -r * 1.6 || y + oy > H + r * 1.6) continue;
        ctx.save();
        ctx.translate(x + ox, y + oy);
        ctx.rotate(rot);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = col;
        ctx.beginPath();
        const n = 7;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU;
          const rr = r * (0.55 + rng() * 0.6);
          const px = Math.cos(a) * rr, py = Math.sin(a) * rr * 0.68;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
    };
    // chipped edges: small chips hugging diagonal band borders + random ones
    for (let i = 0; i < 14; i++) chip(rng() * W, rng() * H, randRange(rng, 4, 11), pick(rng, chipCols), randRange(rng, 0.55, 0.92), rng() * TAU);
    for (let i = 0; i < 5; i++) {
      const x = rng() * W, y = rng() * H, rot = rng() * TAU;
      for (let q = 0; q < 5; q++) chip(x + randRange(rng, -24, 24), y + randRange(rng, -14, 14), randRange(rng, 7, 15), pick(rng, chipCols), randRange(rng, 0.5, 0.85), rot);
    }
    // scuffs and scratches
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const x = rng() * W, y = rng() * H, a = rng() * TAU, l = randRange(rng, 10, 38);
      ctx.globalAlpha = randRange(rng, 0.2, 0.45);
      ctx.strokeStyle = i % 3 ? '#1d3540' : '#f7e9b6';
      ctx.lineWidth = randRange(rng, 1, 2.6);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); ctx.stroke();
    }
    ctx.restore();
    speckle(ctx, W, H, rng, 1300, ['#ffffff', '#1c323b', '#f6e6b0', '#c9d3d0', '#e9d17e'], 0.05, 0.2, 1, 2.6);
  }, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8 });
}

/**
 * Box with world-unit UVs so the hazard stripes continue along the run.
 * mode 'z': length along Z, outer face = +X.  mode 'x': length along X, outer face = +Z.
 */
function makeCurbMesh(mode, length, width, height, cx, cz, mats) {
  const w = mode === 'z' ? width : length;
  const d = mode === 'z' ? length : width;
  const geo = new THREE.BoxGeometry(w, height, d);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const vOff = width - height; // aligns stripe phase over the top/outer edge
  const setFace = (face, fn) => {
    for (let i = 0; i < 4; i++) {
      const vi = face * 4 + i;
      const [u, v] = fn(pos.getX(vi), pos.getY(vi), pos.getZ(vi));
      uv.setXY(vi, u, v);
    }
  };
  if (mode === 'z') {
    setFace(0, (x, y, z) => [cz + z, y + height / 2 + vOff]); // outer +X
    setFace(2, (x, y, z) => [cz + z, x + width / 2]);          // top
  } else {
    setFace(4, (x, y, z) => [cx + x, y + height / 2 + vOff]); // outer +Z
    setFace(2, (x, y, z) => [cx + x, z + width / 2]);          // top
  }
  uv.needsUpdate = true;
  const mesh = new THREE.Mesh(geo, mats);
  mesh.position.set(cx, height / 2 - 0.01, cz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function buildCurbs() {
  const g = new THREE.Group();
  g.name = 'hazard-curbs';
  const hazardTex = makeHazardTexture();
  const matHaz = toon(0xffffff, { map: hazardTex });
  const matConc = toon(COLORS.concreteLight);
  const matConcD = toon(0xd2dad4);
  const H_CURB = 0.15, W_CURB = 0.24;

  // --- along x = QUAY_LEFT.xMax, outer face flush with the quay wall ------
  const xOuter = QUAY_LEFT.xMax;             // -1.2
  const cxLeft = xOuter - W_CURB / 2;        // -1.32
  const leftSegs = [
    [QUAY_BACK.zMax, STEPS.zMin],            // -5.8 .. 8.45 (water edge starts at the back arm)
    [STEPS.zMax, SLIPWAY.zMin],              // 9.95 .. 10.3
    [SLIPWAY.zMax, QUAY_LEFT.zMax],          // 11.85 .. 12.0
  ];
  for (const [z0, z1] of leftSegs) {
    const L = z1 - z0;
    if (L < 0.02) continue;
    const mats = [matHaz, matConc, matHaz, matConcD, matConc, matConc];
    const m = makeCurbMesh('z', L, W_CURB, H_CURB, cxLeft, (z0 + z1) / 2, mats);
    addEdges(m, { threshold: 30, color: EDGE, opacity: 0.62 });
    m.name = `curb-left-${z0.toFixed(2)}`;
    g.add(m);
  }

  // --- along z = QUAY_BACK.zMax, outer face flush; owns the inner corner ---
  const zOuter = QUAY_BACK.zMax;             // -5.8
  const czBack = zOuter - W_CURB / 2;        // -5.92
  const x0Back = QUAY_LEFT.xMax - W_CURB;    // -1.44 (closes the corner)
  const x1Back = QUAY_BACK.xMax;             // 5.0
  const LBack = x1Back - x0Back;
  const matsBack = [matConc, matConc, matHaz, matConcD, matHaz, matConc];
  const mBack = makeCurbMesh('x', LBack, W_CURB, H_CURB, (x0Back + x1Back) / 2, czBack, matsBack);
  addEdges(mBack, { threshold: 30, color: EDGE, opacity: 0.62 });
  mBack.name = 'curb-back';
  g.add(mBack);

  // small rubber/steel end caps on the two stub ends flanking the gaps
  const capMat = toon(0x8fa4a6);
  for (const [z, sgn] of [[STEPS.zMin, -1], [STEPS.zMax, 1], [SLIPWAY.zMin, -1], [SLIPWAY.zMax, 1]]) {
    const cap = box(W_CURB + 0.02, H_CURB + 0.006, 0.035, capMat, {
      pos: [cxLeft, H_CURB / 2 - 0.01, z + sgn * 0.012], cast: false, receive: true,
    });
    addEdges(cap, { threshold: 30, color: EDGE, opacity: 0.4 });
    g.add(cap);
  }
  return g;
}

// ---------------------------------------------------------------------------
// 4. Quay walls: course layouts, painted harbor wall textures, relief blocks
// ---------------------------------------------------------------------------
const WALL_COURSES = [0, -0.32, -1.28, -2.34, -3.46, -4.42, -5.25];
const WALL_TONES = [COLORS.concrete, COLORS.concreteLight, COLORS.concreteWarm, 0xd8e0db, 0xdfe7e2, 0xebece4, 0xd0dbd8];
const WALL_RELIEF_P = [1, 0.45, 0.58, 0.52, 0.46, 0.36];

function layoutWall(length, seed) {
  const rng = mulberry32(seed + 17);
  const rows = [];
  for (let r = 0; r < WALL_COURSES.length - 1; r++) {
    const yTop = WALL_COURSES[r], yBot = WALL_COURSES[r + 1];
    const isCope = r === 0;
    const lo = isCope ? 1.25 : 0.72, hi = isCope ? 1.95 : 1.42;
    const minTail = isCope ? 0.75 : 0.52;
    const blocks = [];
    let u = 0;
    while (u < length - 1e-4) {
      let w = randRange(rng, lo, hi);
      if (length - (u + w) < minTail) w = length - u;
      const b = { u0: u, u1: u + w, tone: pick(rng, WALL_TONES), relief: false, protr: 0 };
      if (isCope) {
        b.relief = true; b.protr = 0.075;
      } else if (rng() < WALL_RELIEF_P[r] && w > 0.6) {
        b.relief = true; b.protr = randRange(rng, 0.022, 0.052);
      }
      blocks.push(b);
      u += w;
    }
    rows.push({ yTop, yBot, blocks, isCope });
  }
  return rows;
}

/** Front-face protrusion of the wall surface at (u, y). */
function reliefAt(rows, u, y) {
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    if (y <= row.yTop + 0.02 && y >= row.yBot - 0.02) {
      for (const b of row.blocks) {
        if (u >= b.u0 && u <= b.u1) return b.relief ? b.protr : 0.004;
      }
    }
  }
  return 0.004;
}

/** Concrete tone shifted toward damp / wet / deep teal according to height. */
function wallBlockColor(tone, y) {
  if (y > -0.62) return tone;
  const damp = smoothstep(-0.62, -1.22, y);
  let c = mixHex(tone, 0xa9c6c3, damp * 0.72);
  const wet = smoothstep(-1.1, -2.0, y);
  c = mixHex(c, 0x7ea9aa, wet * 0.8);
  const deep = smoothstep(-2.3, -4.9, y);
  c = mixHex(c, 0x578692, deep * 0.72);
  return c;
}

/** Draw horizontal wavy tide line at world y across [u0,u1]. */
function tideLine(ctx, X, Y, u0, u1, y, rng, color, width, ampPx = 3.5, stepPx = 34) {
  const x0 = X(u0), x1 = X(u1);
  const n = Math.max(4, Math.ceil((x1 - x0) / stepPx));
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const ph = rng() * TAU, f = 1.3 + rng() * 0.9;
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const px = lerp(x0, x1, t);
    const py = Y(y) + Math.sin(t * Math.PI * 2 * f + ph) * ampPx + Math.sin(t * Math.PI * 2 * f * 2.7 + ph * 1.7) * ampPx * 0.45;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.restore();
}

function drawHarborWall(ctx, W, H, spec, rows, opts = {}) {
  const length = spec.length;
  const X = (u) => (u / length) * W;
  const Y = (y) => (-y / WALL_H) * H;
  const sx = W / length, sy = H / WALL_H;
  const k = (sx + sy) / 230;                 // 1.0 at ~115 px/m
  const rng = mulberry32(spec.seed + 101);

  // base pale concrete wash
  ctx.fillStyle = css(COLORS.concrete);
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 30; i++) {
    softBlob(ctx, rng() * W, rng() * H * 0.55, randRange(rng, 0.07, 0.24) * W, randRange(rng, 0.07, 0.22) * H,
      css(pick(rng, [COLORS.concreteLight, COLORS.concreteWarm, 0xe9eeea, 0xdbe5e1, 0xeef0e6])), randRange(rng, 0.2, 0.45), rng() * TAU, 0.3);
  }

  // --- blocks --------------------------------------------------------------
  const gapPx = 0.035 * sx;
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    const yT = Y(row.yTop), yB = Y(row.yBot);
    for (const b of row.blocks) {
      const x0 = X(b.u0), x1 = X(b.u1);
      const px = x0 + gapPx * 0.5, py = yT + gapPx * 0.35, pw = (x1 - x0) - gapPx, ph = (yB - yT) - gapPx * 0.7;
      const midY = (row.yTop + row.yBot) / 2;
      const base = wallBlockColor(b.tone, midY);
      ctx.fillStyle = css(base);
      ctx.fillRect(px, py, pw, ph);
      ctx.save();
      ctx.beginPath(); ctx.rect(px, py, pw, ph); ctx.clip();
      // soft diagonal sheen
      const g = ctx.createLinearGradient(px, py, px + pw * 0.4, py + ph);
      g.addColorStop(0, 'rgba(255,255,248,0.28)');
      g.addColorStop(0.48, 'rgba(255,255,248,0)');
      g.addColorStop(1, 'rgba(18,58,74,0.24)');
      ctx.fillStyle = g;
      ctx.fillRect(px, py, pw, ph);
      // watercolour cloud
      for (let q = 0; q < 2; q++) {
        const cloudCol = rng() < 0.5 ? mixHex(base, 0xffffff, 0.32) : mixHex(base, midY < -1.0 ? 0x4f8f96 : 0x7fa6a8, 0.32);
        softBlob(ctx, px + rng() * pw, py + rng() * ph, randRange(rng, 0.25, 0.6) * pw, randRange(rng, 0.3, 0.75) * ph, css(cloudCol), randRange(rng, 0.22, 0.42), rng() * TAU, 0.3);
      }
      if (!row.isCope) {
        // bevel light (top/left) & shade (bottom/right)
        ctx.globalAlpha = 0.42; ctx.fillStyle = '#ffffff';
        ctx.fillRect(px, py, pw, 2.2 * k); ctx.fillRect(px, py, 2.0 * k, ph);
        ctx.globalAlpha = 0.3; ctx.fillStyle = '#1b4a59';
        ctx.fillRect(px, py + ph - 2.8 * k, pw, 2.8 * k); ctx.fillRect(px + pw - 2.2 * k, py, 2.2 * k, ph);
      } else {
        ctx.globalAlpha = 0.4; ctx.fillStyle = '#ffffff'; ctx.fillRect(px, py, pw, 2.6 * k);
        ctx.globalAlpha = 0.34; ctx.fillStyle = '#1b4a59'; ctx.fillRect(px, py + ph - 4 * k, pw, 4 * k);
      }
      ctx.restore();
    }
  }

  // --- mortar seams --------------------------------------------------------
  ctx.save();
  ctx.lineCap = 'round';
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    // horizontal course seams (top & bottom of each row; skip top of row 0)
    for (const yy of r === 0 ? [row.yBot] : [row.yTop, row.yBot]) {
      const py = Y(yy);
      ctx.strokeStyle = 'rgba(255,255,250,0.30)'; ctx.lineWidth = 1.8 * k;
      wobblyLine(ctx, 0, py + 3.4 * k, W, py + 3.4 * k, mulberry32(spec.seed + r * 7 + 1), 1.2 * k, Math.ceil(W / 44));
      ctx.stroke();
      ctx.strokeStyle = 'rgba(34,78,94,0.66)'; ctx.lineWidth = 3.2 * k;
      wobblyLine(ctx, 0, py, W, py, mulberry32(spec.seed + r * 7 + 2), 1.2 * k, Math.ceil(W / 44));
      ctx.stroke();
    }
    // vertical block joints
    const yT = Y(row.yTop), yB = Y(row.yBot);
    for (let i = 1; i < row.blocks.length; i++) {
      const px = X(row.blocks[i].u0);
      ctx.strokeStyle = 'rgba(255,255,250,0.28)'; ctx.lineWidth = 1.6 * k;
      wobblyLine(ctx, px + 3 * k, yT, px + 3 * k, yB, mulberry32(spec.seed + r * 31 + i), 1.0 * k, 6);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(34,78,94,0.62)'; ctx.lineWidth = 2.8 * k;
      wobblyLine(ctx, px, yT, px, yB, mulberry32(spec.seed + r * 31 + i + 500), 1.0 * k, 6);
      ctx.stroke();
    }
  }
  ctx.restore();
  // shadow cast under the protruding coping beam
  let gsh = ctx.createLinearGradient(0, Y(-0.30), 0, Y(-0.56));
  gsh.addColorStop(0, 'rgba(20,62,78,0.42)');
  gsh.addColorStop(0.45, 'rgba(20,62,78,0.16)');
  gsh.addColorStop(1, 'rgba(20,62,78,0)');
  ctx.fillStyle = gsh;
  ctx.fillRect(0, Y(-0.30), W, Y(-0.56) - Y(-0.30));
  // coping face: slightly lighter & cleaner
  ctx.fillStyle = 'rgba(250,250,244,0.2)';
  ctx.fillRect(0, 0, W, Y(-0.30));

  // --- damp band above the waterline --------------------------------------
  const gDamp = ctx.createLinearGradient(0, Y(-0.42), 0, Y(-1.15));
  gDamp.addColorStop(0, 'rgba(116,162,164,0)');
  gDamp.addColorStop(0.6, 'rgba(116,162,164,0.22)');
  gDamp.addColorStop(1, 'rgba(98,150,156,0.44)');
  ctx.fillStyle = gDamp;
  ctx.fillRect(0, Y(-0.42), W, Y(-1.15) - Y(-0.42));
  for (let i = 0; i < 10; i++) {
    const u = rng() * length, y = randRange(rng, -1.05, -0.62);
    const blobCol = css(pick(rng, [0x8fb6b5, 0x7fa8ab, 0xa6c6c2]));
    softBlob(ctx, X(u), Y(y), randRange(rng, 0.25, 0.7) * sx, randRange(rng, 0.13, 0.3) * sy, blobCol, randRange(rng, 0.22, 0.36), rng() * 0.3, 0.35);
  }

  // --- wet zone below the waterline ---------------------------------------
  const gWet = ctx.createLinearGradient(0, Y(-1.08), 0, H);
  gWet.addColorStop(0, 'rgba(47,115,131,0)');
  gWet.addColorStop(0.035, 'rgba(47,115,131,0.5)');
  gWet.addColorStop(0.22, 'rgba(47,115,131,0.5)');
  gWet.addColorStop(0.55, 'rgba(40,106,124,0.56)');
  gWet.addColorStop(1, 'rgba(26,84,108,0.68)');
  ctx.fillStyle = gWet;
  ctx.fillRect(0, Y(-1.08), W, H - Y(-1.08));

  // algae blooms: bright band at/under the tide line + deep patches
  for (let i = 0; i < 34; i++) {
    const u = rng() * length;
    const band = rng();
    const y = band < 0.55 ? randRange(rng, -1.18, -2.25) : band < 0.82 ? randRange(rng, -2.3, -3.7) : randRange(rng, -3.7, -5.0);
    const col = pick(rng, [0x5ba382, 0x43907e, 0x2f7a6d, 0x6bb28d, 0x3a8886]);
    roughBlob(ctx, X(u), Y(y), randRange(rng, 0.25, 0.75) * sx, randRange(rng, 0.08, 0.22) * sy, rng, css(col), randRange(rng, 0.22, 0.4), (rng() - 0.5) * 0.4, 0.3, 11);
  }
  // hanging algae drips from the waterline
  for (let i = 0; i < 20; i++) {
    const u = rng() * length, len = randRange(rng, 0.35, 1.3);
    const x = X(u), y0 = Y(-1.12), y1 = Y(-1.12 - len), w = randRange(rng, 4, 11) * k;
    const g = ctx.createLinearGradient(x, y0, x, y1);
    g.addColorStop(0, 'rgba(58,134,116,0.5)');
    g.addColorStop(0.6, 'rgba(47,117,104,0.3)');
    g.addColorStop(1, 'rgba(47,117,104,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - w, y0); ctx.lineTo(x + w, y0);
    ctx.quadraticCurveTo(x + w * 0.6, (y0 + y1) / 2, x + w * 0.15, y1);
    ctx.lineTo(x - w * 0.15, y1);
    ctx.quadraticCurveTo(x - w * 0.6, (y0 + y1) / 2, x - w, y0);
    ctx.closePath(); ctx.fill();
  }
  // deep bottom tint
  const gDeep = ctx.createLinearGradient(0, Y(-4.1), 0, H);
  gDeep.addColorStop(0, 'rgba(18,72,96,0)');
  gDeep.addColorStop(1, 'rgba(18,72,96,0.42)');
  ctx.fillStyle = gDeep;
  ctx.fillRect(0, Y(-4.1), W, H - Y(-4.1));

  // --- wavy tide lines -----------------------------------------------------
  tideLine(ctx, X, Y, 0, length, -0.86, rng, 'rgba(40,92,104,0.22)', 2.2 * k, 2.6 * sy / 115, 44);
  tideLine(ctx, X, Y, 0, length, -1.07, rng, 'rgba(255,255,250,0.42)', 2.4 * k, 3.2 * sy / 115, 38);
  tideLine(ctx, X, Y, 0, length, -1.12, rng, 'rgba(20,68,86,0.66)', 3.6 * k, 3.4 * sy / 115, 36);
  tideLine(ctx, X, Y, 0, length, -1.25, rng, 'rgba(22,74,90,0.34)', 2.2 * k, 3.8 * sy / 115, 40);
  tideLine(ctx, X, Y, 0, length, -1.72, rng, 'rgba(24,80,92,0.26)', 2.0 * k, 4.2 * sy / 115, 46);
  tideLine(ctx, X, Y, 0, length, -2.65, rng, 'rgba(20,70,88,0.22)', 2.2 * k, 4.6 * sy / 115, 50);

  // --- vertical weather streaks on the dry upper wall ----------------------
  for (let i = 0; i < 16; i++) {
    const u = rng() * length, yTop = randRange(rng, -0.34, -0.62), len = randRange(rng, 0.25, 0.62), w = randRange(rng, 4, 10) * k;
    const dark = rng() < 0.55;
    const col = dark ? '96,134,142' : '255,255,248';
    const a = dark ? 0.2 : 0.28;
    const x = X(u), y0 = Y(yTop), y1 = Y(yTop - len);
    const g = ctx.createLinearGradient(x, y0, x, y1);
    g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - w, y0); ctx.lineTo(x + w, y0); ctx.lineTo(x + w * 0.35, y1); ctx.lineTo(x - w * 0.35, y1);
    ctx.closePath(); ctx.fill();
  }

  // --- rust streaks under rings / pipes / ladder ---------------------------
  const rustPts = opts.rustPts || [];
  for (const rp of rustPts) {
    const len = rp.len ?? 0.8, wM = rp.w ?? 0.075, a = rp.a ?? 0.5;
    const x = X(rp.u), y0 = Y(rp.y), y1 = Y(rp.y - len), w = wM * sx;
    const g = ctx.createLinearGradient(x, y0, x, y1);
    g.addColorStop(0, rgba(0xb76546, a));
    g.addColorStop(0.35, rgba(0xb76546, a * 0.62));
    g.addColorStop(0.75, rgba(0xb06f48, a * 0.3));
    g.addColorStop(1, rgba(0xb06f48, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x - w * 0.45, y0); ctx.lineTo(x + w * 0.45, y0);
    ctx.quadraticCurveTo(x + w * 0.5, (y0 + y1) / 2, x + w * 0.1, y1);
    ctx.lineTo(x - w * 0.2, y1);
    ctx.quadraticCurveTo(x - w * 0.55, (y0 + y1) / 2, x - w * 0.45, y0);
    ctx.closePath(); ctx.fill();
    // warm core
    ctx.strokeStyle = rgba(0x9c543c, a * 0.7); ctx.lineWidth = 2.2 * k; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - 1.5 * k, y0); ctx.quadraticCurveTo(x + 3 * k, (y0 + y1) / 2, x + 1 * k, lerp(y0, y1, 0.72)); ctx.stroke();
  }

  // --- cracks --------------------------------------------------------------
  for (let i = 0; i < 5; i++) {
    const u = randRange(rng, 0.5, length - 0.5), y = randRange(rng, -0.5, -1.6);
    drawCrack(ctx, rng, X(u), Y(y), randRange(rng, 0.55, 1.2) * sy, Math.PI / 2 + randRange(rng, -0.7, 0.7), 'rgba(22,62,78,0.46)', 1.5 * k);
  }

  // --- painted marks (stencil berth numbers, depth ticks) ------------------
  if (opts.marks) opts.marks(ctx, { X, Y, sx, sy, k, rng });

  // --- grain ---------------------------------------------------------------
  const areaK = (W * H) / (1100 * 700);
  speckle(ctx, W, H, rng, Math.floor(3800 * areaK), ['#ffffff', '#c2d0ce', '#9db7b7', '#f2f3ea', '#2a687a', '#4f9088'], 0.05, 0.2, 1.0 * k, 2.8 * k);
}

const HARBOR_WALLS = [
  {
    key: 'left', name: 'quay-wall-left', length: QUAY_LEFT.zMax - QUAY_BACK.zMax, seed: 4101,
    plane: 'x', at: QUAY_LEFT.xMax, uRef: QUAY_LEFT.zMax, uSign: -1,
    normal: [1, 0, 0], rotY: Math.PI / 2, center: [QUAY_LEFT.xMax, -WALL_H / 2, (QUAY_LEFT.zMax + QUAY_BACK.zMax) / 2],
    texW: 2048, texH: 604,
  },
  {
    key: 'back', name: 'quay-wall-back', length: QUAY_BACK.xMax - QUAY_BACK.xMin, seed: 4202,
    plane: 'z', at: QUAY_BACK.zMax, uRef: QUAY_BACK.xMin, uSign: 1,
    normal: [0, 0, 1], rotY: 0, center: [(QUAY_BACK.xMin + QUAY_BACK.xMax) / 2, -WALL_H / 2, QUAY_BACK.zMax],
    texW: 1024, texH: 868,
  },
  {
    key: 'east', name: 'quay-wall-east', length: QUAY_BACK.zMax - QUAY_BACK.zMin, seed: 4303,
    plane: 'x', at: QUAY_BACK.xMax, uRef: QUAY_BACK.zMax, uSign: -1,
    normal: [1, 0, 0], rotY: Math.PI / 2, center: [QUAY_BACK.xMax, -WALL_H / 2, (QUAY_BACK.zMax + QUAY_BACK.zMin) / 2],
    texW: 1024, texH: 868,
  },
];

/** World point on a wall surface at (u, y) with optional outward offset. */
function wallPoint(spec, u, y, offset = 0) {
  if (spec.plane === 'x') return [spec.at + offset, y, spec.uRef + spec.uSign * u];
  return [spec.uRef + spec.uSign * u, y, spec.at + offset];
}

// ---------------------------------------------------------------------------
// 4a. Outer +Z specimen cutaway (z = +12, x -12..-1.2)
// ---------------------------------------------------------------------------
const CUT_COURSES = [0, -0.5, -1.25, -2.2, -3.2, -4.25, -5.25];
const CUT_MAX_PROT = 0.072;

function cutawayBlockColor(tone, y) {
  const damp = smoothstep(-0.8, -5.25, y);
  return mixHex(tone, 0xb4ccc8, damp * 0.5);
}

function makeCutawayOverlay(length) {
  const W = 2048, H = 1024;
  return canvasTexture(W, H, (ctx) => {
    const rng = mulberry32(5521);
    const X = (u) => (u / length) * W;
    const Y = (y) => (-y / WALL_H) * H;
    const ks = W / length / 190;             // px per meter scale (~190 px/m)
    ctx.clearRect(0, 0, W, H);

    // soft dry chalky clouds on the upper (above-water) part
    for (let i = 0; i < 16; i++) {
      const u = rng() * length, y = randRange(rng, -0.05, -1.05);
      softBlob(ctx, X(u), Y(y), randRange(rng, 0.5, 1.4) * ks * 190, randRange(rng, 0.22, 0.5) * ks * 190,
        css(pick(rng, [0xffffff, 0xd9e6e3, 0xc7dbd8])), randRange(rng, 0.12, 0.26), rng() * 0.4 - 0.2, 0.3);
    }

    // wavy strata helper: returns a sampled wave curve across the face
    const waveY = (yBase, amp, f, ph) => (u) => yBase + Math.sin((u / length) * Math.PI * 2 * f + ph) * amp + Math.sin((u / length) * Math.PI * 2 * f * 2.3 + ph * 1.7) * amp * 0.4;
    const levels = [
      { y: -1.14, amp: 0.055, f: 1.6, ph: 0.4 },
      { y: -1.62, amp: 0.07, f: 1.3, ph: 2.1 },
      { y: -2.32, amp: 0.085, f: 1.1, ph: 4.0 },
      { y: -3.12, amp: 0.095, f: 1.45, ph: 1.2 },
      { y: -3.92, amp: 0.09, f: 1.05, ph: 3.1 },
      { y: -4.66, amp: 0.07, f: 1.7, ph: 5.2 },
      { y: -5.3, amp: 0.0, f: 1.0, ph: 0.0 },
    ];
    const waves = levels.map((l) => waveY(l.y, l.amp, l.f, l.ph));
    const N = 64;
    const fillBand = (topFn, botFn, colorCss, alpha, yMinPx = 0, yMaxPx = H) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = colorCss;
      ctx.beginPath();
      for (let i = 0; i <= N; i++) {
        const u = (i / N) * length;
        const px = X(u), py = Math.min(yMaxPx, Math.max(yMinPx, Y(topFn(u))));
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      for (let i = N; i >= 0; i--) {
        const u = (i / N) * length;
        const px = X(u), py = Math.min(yMaxPx, Math.max(yMinPx, Y(botFn(u))));
        ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    // damp gradient starting just above the waterline
    const dryLine = () => -0.72;
    fillBand(dryLine, waves[0], '#8cb7b6', 0.2);
    fillBand(() => -0.94, waves[0], '#6fa3a8', 0.26);

    // layered algae strata between wavy tide lines
    fillBand(waves[0], waves[1], '#3f8b8a', 0.34);
    fillBand(waves[1], waves[2], '#4a9a7f', 0.26);
    fillBand(waves[2], waves[3], '#2f7e8c', 0.34);
    fillBand(waves[3], waves[4], '#3a8f7f', 0.28);
    fillBand(waves[4], waves[5], '#2a7388', 0.38);
    fillBand(waves[5], waves[6], '#1d5f7b', 0.46);

    // saturated gradient wash
    const gw = ctx.createLinearGradient(0, Y(-0.9), 0, H);
    gw.addColorStop(0, 'rgba(40,108,124,0)');
    gw.addColorStop(0.1, 'rgba(44,112,128,0.34)');
    gw.addColorStop(0.4, 'rgba(34,98,118,0.4)');
    gw.addColorStop(1, 'rgba(20,74,100,0.58)');
    ctx.fillStyle = gw;
    ctx.fillRect(0, Y(-0.9), W, H - Y(-0.9));

    // algae clouds & deep teal blooms
    for (let i = 0; i < 46; i++) {
      const u = rng() * length;
      const y = randRange(rng, -1.2, -5.05);
      const col = y > -2.4 ? pick(rng, [0x63ad8c, 0x4a9a82, 0x3a8a78]) : pick(rng, [0x2e7d78, 0x2a7084, 0x3b8f8a, 0x59a58a]);
      roughBlob(ctx, X(u), Y(y), randRange(rng, 0.2, 0.62) * ks * 190, randRange(rng, 0.07, 0.2) * ks * 190, rng, css(col), randRange(rng, 0.2, 0.36), (rng() - 0.5) * 0.35, 0.3, 12);
    }
    // hanging weed smudges under the main tide line
    for (let i = 0; i < 30; i++) {
      const u = rng() * length, len = randRange(rng, 0.3, 1.2);
      const yy = waves[0](u) - 0.04;
      const x = X(u), y0 = Y(yy), y1 = Y(yy - len), w = randRange(rng, 5, 13) * ks;
      const g = ctx.createLinearGradient(x, y0, x, y1);
      g.addColorStop(0, 'rgba(56,132,116,0.55)');
      g.addColorStop(0.55, 'rgba(44,112,104,0.32)');
      g.addColorStop(1, 'rgba(44,112,104,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x - w, y0); ctx.lineTo(x + w, y0);
      ctx.quadraticCurveTo(x + w * 0.5, (y0 + y1) / 2, x + w * 0.12, y1);
      ctx.lineTo(x - w * 0.12, y1);
      ctx.quadraticCurveTo(x - w * 0.5, (y0 + y1) / 2, x - w, y0);
      ctx.closePath(); ctx.fill();
    }

    // crisp wavy tide lines
    const strokeWave = (fn, color, width, dy = 0) => {
      ctx.save();
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i <= 96; i++) {
        const u = (i / 96) * length;
        const px = X(u), py = Y(fn(u)) + dy;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke(); ctx.restore();
    };
    strokeWave(waves[0], 'rgba(255,255,250,0.6)', 3.2 * ks, -7 * ks);       // salt foam rim
    strokeWave(waves[0], 'rgba(16,62,84,0.78)', 5.2 * ks);                    // main tide line
    strokeWave(waves[0], 'rgba(90,170,165,0.5)', 2.0 * ks, 9 * ks);
    strokeWave(waves[1], 'rgba(18,66,86,0.46)', 3.2 * ks);
    strokeWave(waves[2], 'rgba(18,66,86,0.4)', 3.0 * ks);
    strokeWave(waves[3], 'rgba(14,58,80,0.42)', 3.0 * ks);
    strokeWave(waves[4], 'rgba(12,54,78,0.4)', 2.8 * ks);
    strokeWave(waves[5], 'rgba(10,48,72,0.4)', 2.6 * ks);
    // dashed older high-water mark above the main line
    ctx.save();
    ctx.setLineDash([16 * ks, 16 * ks]);
    strokeWave(waveY(-0.92, 0.03, 2.1, 2.4), 'rgba(40,96,108,0.34)', 2.4 * ks);
    ctx.restore();

    // salt crust streaks (pale vertical) & damp runs in the dry zone
    for (let i = 0; i < 22; i++) {
      const u = rng() * length, yTop = randRange(rng, -0.06, -0.55), len = randRange(rng, 0.3, 0.9), w = randRange(rng, 5, 14) * ks;
      const salt = rng() < 0.6;
      const col = salt ? '255,255,250' : '90,136,142';
      const a = salt ? 0.42 : 0.2;
      const x = X(u), y0 = Y(yTop), y1 = Y(yTop - len);
      const g = ctx.createLinearGradient(x, y0, x, y1);
      g.addColorStop(0, `rgba(${col},${a})`);
      g.addColorStop(0.7, `rgba(${col},${a * 0.4})`);
      g.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x - w, y0); ctx.lineTo(x + w, y0); ctx.lineTo(x + w * 0.3, y1); ctx.lineTo(x - w * 0.3, y1);
      ctx.closePath(); ctx.fill();
    }
    // salt crust streaks inside the wet zone
    for (let i = 0; i < 16; i++) {
      const u = rng() * length, yTop = randRange(rng, -1.3, -4.2), len = randRange(rng, 0.25, 0.7), w = randRange(rng, 4, 9) * ks;
      const x = X(u), y0 = Y(yTop), y1 = Y(yTop - len);
      const g = ctx.createLinearGradient(x, y0, x, y1);
      g.addColorStop(0, 'rgba(236,248,244,0.42)'); g.addColorStop(0.6, 'rgba(236,248,244,0.18)'); g.addColorStop(1, 'rgba(236,248,244,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x - w, y0); ctx.lineTo(x + w, y0); ctx.lineTo(x + w * 0.25, y1); ctx.lineTo(x - w * 0.25, y1);
      ctx.closePath(); ctx.fill();
    }

    // form-tie holes with rust/teal runs
    const ties = [];
    for (let row = 0; row < 4; row++) {
      const y = [-0.86, -1.9, -2.95, -4.0][row];
      const off = row % 2 ? 0.5 : 0.0;
      for (let x = -11.25 + off; x < -1.4; x += 1.95) ties.push([x, y]);
    }
    for (const [tx, ty] of ties) {
      const u = tx + 12;
      const cx = X(u), cy = Y(ty);
      const wet = ty < -1.15;
      // run
      const runLen = randRange(rng, 0.35, 0.9) * ks * 190;
      const g = ctx.createLinearGradient(0, cy, 0, cy + runLen);
      g.addColorStop(0, wet ? 'rgba(178,104,72,0.55)' : 'rgba(183,105,71,0.6)');
      g.addColorStop(0.5, wet ? 'rgba(150,96,76,0.3)' : 'rgba(183,105,71,0.3)');
      g.addColorStop(1, 'rgba(183,105,71,0)');
      ctx.fillStyle = g;
      ctx.fillRect(cx - 8 * ks, cy, 16 * ks, runLen);
      // hole
      ctx.fillStyle = 'rgba(22,58,70,0.78)';
      ctx.beginPath(); ctx.arc(cx, cy, 9.5 * ks, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(190,112,74,0.75)'; ctx.lineWidth = 2.6 * ks;
      ctx.beginPath(); ctx.arc(cx, cy, 11 * ks, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,250,0.55)'; ctx.lineWidth = 1.6 * ks;
      ctx.beginPath(); ctx.arc(cx, cy, 12.6 * ks, 3.4, 5.4); ctx.stroke();
    }

    // ladder rust run (x = -2.6 => u = 9.4)
    const lx = X(9.4), ly0 = Y(-0.12), ly1 = Y(-2.5);
    const gl = ctx.createLinearGradient(lx, ly0, lx, ly1);
    gl.addColorStop(0, 'rgba(170,96,64,0.44)'); gl.addColorStop(0.6, 'rgba(150,94,70,0.24)'); gl.addColorStop(1, 'rgba(150,94,70,0)');
    ctx.fillStyle = gl;
    ctx.fillRect(lx - 0.34 * ks * 190, ly0, 0.68 * ks * 190, ly1 - ly0);

    // grain
    speckle(ctx, W, H, rng, 2400, ['#ffffff', '#bfe0da', '#1f617c', '#4a9a88', '#0f4a66'], 0.05, 0.16, 1.5, 4);
    // keep purely within the face
    ctx.clearRect(0, 0, 2, H);
    ctx.clearRect(W - 2, 0, 2, H);
  }, { anisotropy: 8 });
}

function buildCutaway() {
  const g = new THREE.Group();
  g.name = 'cutaway-front';
  const length = QUAY_LEFT.xMax - QUAY_LEFT.xMin;   // 10.8
  const rng = mulberry32(8801);
  const gap = 0.045, thick = 0.15;
  const blocks = [];
  // cap course + 5 rough coursed rows
  const lo = [1.35, 1.0, 0.95, 1.0, 0.95, 0.95], hi = [2.05, 1.75, 1.7, 1.75, 1.65, 1.6];
  for (let r = 0; r < CUT_COURSES.length - 1; r++) {
    const yTop = CUT_COURSES[r], yBot = CUT_COURSES[r + 1];
    const minTail = 0.7;
    let u = 0;
    while (u < length - 1e-4) {
      let w = randRange(rng, lo[r], hi[r]);
      if (length - (u + w) < minTail) w = length - u;
      const isCap = r === 0;
      const prot = isCap ? randRange(rng, 0.042, 0.068) : (rng() < 0.3 ? randRange(rng, -0.014, 0.006) : randRange(rng, 0.012, 0.05));
      const tone = pick(rng, [COLORS.concrete, COLORS.concreteLight, COLORS.concreteWarm, 0xdfe6e1, 0xe9e9e0, 0xd3dcd8, 0xeeeee6]);
      const yc = (yTop + yBot) / 2 - 0.004 * (rng() - 0.5);
      const h = (yTop - yBot) - gap * 0.62;
      const u0 = u + gap * 0.5, u1 = u + w - gap * 0.5;
      blocks.push({
        x: -12 + (u0 + u1) / 2, y: yc, z: QUAY_LEFT.zMax + prot - thick / 2,
        w: u1 - u0, h, d: thick,
        color: cutawayBlockColor(tone, yc),
        shade: randRange(rng, 0.97, 1.02),
      });
      u += w;
    }
  }
  g.add(batchBlocks(blocks, { name: 'cutaway-blocks', threshold: 40, edgeOpacity: 0.56, cast: true, receive: true }));

  // transparent tide / damp / algae overlay in front of the blocks
  const overlay = makeCutawayOverlay(length);
  const ovMat = new THREE.MeshBasicMaterial({ map: overlay, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const ov = new THREE.Mesh(new THREE.PlaneGeometry(length, WALL_H), ovMat);
  ov.position.set((QUAY_LEFT.xMin + QUAY_LEFT.xMax) / 2, -WALL_H / 2, QUAY_LEFT.zMax + CUT_MAX_PROT + 0.016);
  ov.renderOrder = 2;
  ov.name = 'cutaway-tide-overlay';
  g.add(ov);

  // a few protruding "specimen chips": tiny broken corner wedges for hand-made feel
  const chips = [];
  for (let i = 0; i < 12; i++) {
    const u = randRange(rng, 0.3, length - 0.3);
    const y = pick(rng, [-0.5, -1.25, -2.2, -3.2, -4.25]) + randRange(rng, -0.06, 0.06);
    chips.push({
      x: -12 + u, y, z: QUAY_LEFT.zMax + 0.036, w: randRange(rng, 0.16, 0.34), h: randRange(rng, 0.05, 0.09), d: 0.06,
      rz: randRange(rng, -0.12, 0.12), edge: false,
      color: pick(rng, [0xc7d6d2, 0x5d8892, 0xb8cbc7]),
    });
  }
  g.add(batchBlocks(chips, { name: 'cutaway-seam-chips', threshold: 40, edges: false, cast: false }));
  return g;
}

// ---------------------------------------------------------------------------
// 4b. Harbor walls: textured plane + merged relief blocks
// ---------------------------------------------------------------------------
function buildWallRelief(spec, rows) {
  const blocks = [];
  const thick = 0.085;
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    for (const b of row.blocks) {
      if (!b.relief) continue;
      // leave the steps & slipway openings clear on the left wall
      if (spec.key === 'left' && ((b.u1 > 2.02 && b.u0 < 3.58) || (b.u1 > 0.12 && b.u0 < 1.73))) continue;
      let prot = b.protr, t = thick, yTop = row.yTop, yBot = row.yBot;
      if (row.isCope) { prot = 0.075; t = 0.17; yTop = 0.006; yBot = -0.302; }
      const gap = row.isCope ? 0.005 : 0.03;
      const u0 = b.u0 + gap * 0.5, u1 = b.u1 - gap * 0.5;
      const yc = (yTop + yBot) / 2 - (row.isCope ? 0 : 0.003);
      const h = (yTop - yBot) - (row.isCope ? 0.0 : gap * 0.55);
      const len = u1 - u0, uc = (u0 + u1) / 2;
      const depthC = prot - t / 2;
      const midY = (row.yTop + row.yBot) / 2;
      const item = spec.plane === 'x'
        ? { x: spec.at + depthC, y: yc, z: spec.uRef + spec.uSign * uc, w: t, h, d: len }
        : { x: spec.uRef + spec.uSign * uc, y: yc, z: spec.at + depthC, w: len, h, d: t };
      item.color = wallBlockColor(b.tone, midY);
      item.shade = midY > -0.62 ? 0.86 : 0.93;
      blocks.push(item);
    }
  }
  return batchBlocks(blocks, { name: `${spec.name}-relief`, threshold: 40, edgeOpacity: 0.5, cast: true, receive: true });
}

// --- rusted mooring ring (plate + eyelet + torus) ---------------------------
const _ringGeo = new THREE.TorusGeometry(0.135, 0.034, 8, 22);
const _eyeGeo = new THREE.CylinderGeometry(0.042, 0.05, 0.085, 10);
const _boltGeo = new THREE.SphereGeometry(0.021, 8, 6);

function buildMooringRing(px, py, pz, rotY, rng) {
  const g = new THREE.Group();
  g.name = 'mooring-ring';
  g.position.set(px, py, pz);
  g.rotation.y = rotY;
  const plateMat = toon(0x54676c);
  const plate = rbox(0.25, 0.29, 0.05, plateMat, { radius: 0.018, radiusSegments: 2, pos: [0, -0.03, 0.098], cast: true, receive: true });
  addEdges(plate, { threshold: 20, color: EDGE, opacity: 0.55 });
  g.add(plate);
  // subtle painted number band plate accent
  const eye = new THREE.Mesh(_eyeGeo, toon(COLORS.iron));
  eye.rotation.x = Math.PI / 2;
  eye.position.set(0, -0.025, 0.155);
  eye.castShadow = true;
  g.add(eye);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const bolt = new THREE.Mesh(_boltGeo, toon(COLORS.steel));
      bolt.position.set(sx * 0.082, -0.03 + sy * 0.105, 0.124);
      g.add(bolt);
    }
  }
  const ringMat = toon(COLORS.rust);
  const ring = new THREE.Mesh(_ringGeo, ringMat);
  ring.position.set(0, -0.18, 0.17);
  ring.rotation.set(0.12, randRange(rng, -0.32, 0.32), randRange(rng, -0.15, 0.15));
  ring.castShadow = true;
  ring.receiveShadow = true;
  outlineHull(ring, { scale: 1.075, color: COLORS.inkWarm, opacity: 0.85 });
  g.add(ring);
  // rust wash on the lower part of the plate
  const wash = box(0.2, 0.08, 0.012, toon(COLORS.rustDeep), { pos: [0, -0.115, 0.125], cast: false, receive: false });
  wash.material = new THREE.MeshBasicMaterial({ color: COLORS.rustDeep, transparent: true, opacity: 0.55, depthWrite: false });
  g.add(wash);
  return g;
}

// --- rusty drain outlet pipe ------------------------------------------------
function buildWallPipe(px, py, pz, rotY) {
  const g = new THREE.Group();
  g.name = 'wall-pipe';
  g.position.set(px, py, pz);
  g.rotation.y = rotY;
  const flange = rbox(0.31, 0.31, 0.055, toon(0x40565c), { radius: 0.02, radiusSegments: 2, pos: [0, 0, 0.085], cast: true, receive: true });
  addEdges(flange, { threshold: 20, color: EDGE, opacity: 0.55 });
  g.add(flange);
  // bolts on flange corners
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const b = new THREE.Mesh(_boltGeo, toon(COLORS.steel));
    b.position.set(sx * 0.115, sy * 0.115, 0.118);
    g.add(b);
  }
  const pipeGeo = new THREE.CylinderGeometry(0.085, 0.095, 0.46, 14);
  const pipe = new THREE.Mesh(pipeGeo, toon(COLORS.rust));
  pipe.rotation.x = Math.PI / 2;
  pipe.position.set(0, 0, 0.33);
  pipe.castShadow = true;
  outlineHull(pipe, { scale: 1.06, color: COLORS.inkWarm, opacity: 0.9 });
  g.add(pipe);
  const lip = torus(0.088, 0.024, toon(COLORS.rustDeep), { rs: 7, ts: 16, pos: [0, 0, 0.555], cast: true });
  g.add(lip);
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.078, 14), new THREE.MeshBasicMaterial({ color: 0x16313b }));
  hole.position.set(0, 0, 0.561);
  g.add(hole);
  // small collar near the flange
  const collar = torus(0.1, 0.024, toon(0x7c8f92), { rs: 6, ts: 16, pos: [0, 0, 0.15], cast: false });
  g.add(collar);
  return g;
}

// --- rusted iron ladder ------------------------------------------------------
function buildLadder(px, pz, rotY, topY = 0.22, botY = -2.45) {
  const g = new THREE.Group();
  g.name = 'wall-ladder';
  g.position.set(px, 0, pz);
  g.rotation.y = rotY;
  const off = 0.108, halfW = 0.21;
  const railH = topY - botY;
  const parts = [];
  for (const sx of [-1, 1]) {
    parts.push({ x: sx * halfW, y: (topY + botY) / 2, z: off, w: 0.046, h: railH, d: 0.046, color: COLORS.rustDeep });
    // top hook arm back over the quay edge
    parts.push({ x: sx * halfW, y: topY - 0.02, z: off / 2 - 0.045, w: 0.048, h: 0.048, d: off + 0.12, color: COLORS.rustDeep });
    // stand-off bracket arms + wall plates
    for (const by of [-0.3, -1.02]) {
      parts.push({ x: sx * halfW, y: by, z: off / 2 - 0.005, w: 0.045, h: 0.05, d: off + 0.02, color: COLORS.ironSoft });
      parts.push({ x: sx * halfW, y: by, z: 0.074, w: 0.13, h: 0.12, d: 0.032, color: COLORS.iron, edge: true });
    }
  }
  g.add(batchBlocks(parts, { geo: _unitBox, threshold: 45, edgeOpacity: 0.5, name: 'ladder-frame', cast: true }));
  // rungs
  const rungGeos = [];
  const rungUnit = new THREE.CylinderGeometry(0.022, 0.022, halfW * 2 + 0.02, 9);
  rungUnit.rotateZ(Math.PI / 2);
  for (let y = topY - 0.34; y > botY + 0.08; y -= 0.265) {
    rungGeos.push(rungUnit.clone().translate(0, y, off));
  }
  const rungs = new THREE.Mesh(mergeGeometries(rungGeos, false), toon(COLORS.rust));
  rungs.castShadow = true;
  rungs.name = 'ladder-rungs';
  g.add(rungs);
  return g;
}

// ---------------------------------------------------------------------------
// 4c. Barnacles & oyster shells (instanced) on the lower harbor walls
// ---------------------------------------------------------------------------
const BARNACLE_CLUSTERS = {
  left: [
    [4.4, -1.75, 9], [5.5, -2.3, 7], [6.6, -1.5, 8], [7.55, -2.9, 7], [8.45, -1.9, 9], [9.3, -3.55, 6],
    [10.15, -2.2, 8], [10.75, -1.45, 7], [11.4, -3.1, 6], [12.3, -1.7, 9], [13.1, -2.5, 7], [14.0, -1.35, 8],
    [14.8, -3.4, 6], [15.6, -2.0, 9], [16.4, -1.55, 8], [17.2, -2.75, 7], [4.05, -3.9, 6], [12.8, -4.25, 5],
    [6.2, -4.35, 5], [16.9, -4.05, 5], [8.9, -4.5, 5], [4.95, -1.35, 6],
  ],
  back: [
    [0.5, -1.6, 8], [1.2, -2.4, 7], [2.05, -1.8, 9], [2.8, -3.1, 6], [3.5, -1.5, 8], [4.2, -2.3, 8],
    [5.0, -1.75, 7], [5.6, -2.9, 6], [1.6, -4.15, 5], [4.6, -4.25, 5], [0.35, -3.3, 6], [3.1, -4.3, 5],
  ],
  east: [
    [0.45, -1.7, 8], [1.0, -2.6, 7], [4.6, -1.6, 8], [5.2, -2.5, 7], [5.75, -1.9, 7], [0.8, -4.05, 5],
    [5.3, -3.95, 5], [0.3, -3.2, 6],
  ],
};

function buildBarnacles() {
  const g = new THREE.Group();
  g.name = 'barnacles';
  const bList = [], oList = [];
  const bCols = [0xcdc9b4, 0xbdb9a4, 0xd8d3bf, 0xa9b9a9, 0xc0c6b3, 0xc9cdb9, 0xb2b6a2];
  const oCols = [0xa9a595, 0x98a595, 0xbab4a2, 0x9aa89a, 0xb1ab99];
  const qX = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -Math.PI / 2);
  const qZ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
  const qBase = new THREE.Quaternion(), qTmp = new THREE.Quaternion(), qYaw = new THREE.Quaternion();
  const pos = new THREE.Vector3(), scl = new THREE.Vector3(), mat4 = new THREE.Matrix4();
  const Y_AXIS = new THREE.Vector3(0, 1, 0);

  for (const spec of HARBOR_WALLS) {
    const list = BARNACLE_CLUSTERS[spec.key] || [];
    qBase.copy(spec.normal[0] > 0.5 ? qX : qZ);
    for (const [cu, cy, cn] of list) {
      const rng = mulberry32(spec.seed + Math.round(cu * 97) + Math.round(-cy * 131));
      for (let i = 0; i < cn; i++) {
        const u = clamp(cu + (rng() + rng() - 1) * 0.36, 0.06, spec.length - 0.06);
        const y = clamp(cy + (rng() + rng() - 1) * 0.32, -4.95, -1.32);
        const rel = reliefAt(spec.rows, u, y);
        const s = randRange(rng, 0.55, 1.45);
        const p = wallPoint(spec, u, y, rel + 0.006);
        pos.set(p[0], p[1], p[2]);
        qTmp.setFromEuler(_e.set((rng() - 0.5) * 0.5, 0, (rng() - 0.5) * 0.5));
        qYaw.setFromAxisAngle(Y_AXIS, rng() * TAU);
        qBase.multiply(qTmp).multiply(qYaw); // qBase now holds full orientation
        scl.set(s, s * randRange(rng, 0.8, 1.3), s);
        mat4.compose(pos, qBase, scl);
        bList.push({ m: new Float32Array(mat4.elements), c: pick(rng, bCols) });
        qBase.copy(spec.normal[0] > 0.5 ? qX : qZ);
      }
      // a few oyster shells tucked around the cluster
      const on = rng() < 0.62 ? 1 + Math.floor(rng() * 2) : 0;
      for (let i = 0; i < on; i++) {
        const u = clamp(cu + (rng() - 0.5) * 0.55, 0.08, spec.length - 0.08);
        const y = clamp(cy + (rng() - 0.5) * 0.45, -4.9, -1.4);
        const rel = reliefAt(spec.rows, u, y);
        const s = randRange(rng, 0.75, 1.4);
        const p = wallPoint(spec, u, y, rel + 0.016);
        pos.set(p[0], p[1], p[2]);
        qTmp.setFromEuler(_e.set((rng() - 0.5) * 0.7, 0, (rng() - 0.5) * 0.7));
        qYaw.setFromAxisAngle(Y_AXIS, rng() * TAU);
        qBase.copy(spec.normal[0] > 0.5 ? qX : qZ).multiply(qTmp).multiply(qYaw);
        scl.set(s, s * randRange(rng, 0.34, 0.46), s * randRange(rng, 0.72, 0.95));
        mat4.compose(pos, qBase, scl);
        oList.push({ m: new Float32Array(mat4.elements), c: pick(rng, oCols) });
      }
    }
  }

  const col = new THREE.Color();
  const makeInst = (geo, mat, list, name) => {
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    im.name = name;
    im.castShadow = false;
    im.receiveShadow = false;
    for (let i = 0; i < list.length; i++) {
      im.setMatrixAt(i, new THREE.Matrix4().fromArray(list[i].m));
      col.setHex(list[i].c);
      im.setColorAt(i, col);
    }
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
    return im;
  };

  let bGeo = new THREE.CylinderGeometry(0.02, 0.064, 0.06, 7, 1, true);
  bGeo.translate(0, 0.03, 0);
  if (bGeo.index) bGeo = bGeo.toNonIndexed();
  bGeo.computeVertexNormals();               // faceted, ribbed barnacle cones
  const bMat = toon(0xffffff, { side: THREE.DoubleSide });
  g.add(makeInst(bGeo, bMat, bList, 'barnacle-cones'));
  let oGeo = new THREE.IcosahedronGeometry(0.105, 0);
  if (oGeo.index) oGeo = oGeo.toNonIndexed();
  oGeo.computeVertexNormals();
  const oMat = toon(0xffffff);
  g.add(makeInst(oGeo, oMat, oList, 'oyster-shells'));
  return g;
}

// ---------------------------------------------------------------------------
// 4d. Assemble harbor walls with rings, pipes, ladders
// ---------------------------------------------------------------------------
function wallStencil(ctx, m, txt, u, y, sizeM, alpha = 0.85, color = '#ffe58c', weight = 900) {
  const px = sizeM * m.sy;
  const cx = m.X(u), cy = m.Y(y);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.font = `${weight} ${Math.round(px)}px ${FONT_LATIN}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${Math.round(px * 0.08)}px`;
  ctx.fillStyle = color;
  ctx.globalAlpha = alpha;
  ctx.fillText(txt, 0, 0);
  ctx.restore();
  // worn dabs
  const w = px * 0.75 * txt.length, h = px * 1.05;
  ctx.save();
  for (let i = 0; i < 18 + txt.length * 5; i++) {
    ctx.globalAlpha = randRange(m.rng, 0.3, 0.8);
    ctx.fillStyle = pick(m.rng, ['#dfe6e1', '#eef0e9', '#cbd8d5', '#cfdedb']);
    ctx.fillRect(cx - w / 2 + m.rng() * w, cy - h / 2 + m.rng() * h, randRange(m.rng, 2, 8) * m.k, randRange(m.rng, 2, 6) * m.k);
  }
  ctx.restore();
}

const WALL_EXTRAS = {
  left: {
    rings: [7.05, 4.55, 3.15, 0.35, -2.6, -4.95],   // world z
    pipes: [{ c: 1.95, y: -0.42 }],
    ladder: { c: -3.8, topY: 0.22, botY: -2.5 },
    extraRust: [[5.45, -0.55, 0.85, 1.0], [13.3, -0.62, 0.7, 0.9], [2.75, -0.45, 0.5, 0.8], [16.55, -0.6, 0.6, 0.8]],
    marks(ctx, m) {
      // berth stencils: 01 = 潮風丸 side, 02 = 栄丸 side
      wallStencil(ctx, m, '02', 6.22, -0.58, 0.36, 0.86);
      wallStencil(ctx, m, '01', 11.0, -0.58, 0.36, 0.86);
      // small survey tick strip
      ctx.save();
      ctx.strokeStyle = 'rgba(33,73,90,0.55)'; ctx.lineWidth = 1.8 * m.k;
      const u0 = 9.55;
      ctx.beginPath(); ctx.moveTo(m.X(u0), m.Y(-0.42)); ctx.lineTo(m.X(u0), m.Y(-1.06)); ctx.stroke();
      for (let i = 0; i <= 6; i++) {
        const yy = -0.42 - i * 0.105;
        ctx.beginPath(); ctx.moveTo(m.X(u0), m.Y(yy)); ctx.lineTo(m.X(u0 + (i % 2 ? 0.08 : 0.14)), m.Y(yy)); ctx.stroke();
      }
      ctx.restore();
    },
  },
  back: {
    rings: [0.45, 2.15, 4.15],
    pipes: [{ c: 3.05, y: -0.42 }],
    ladder: null,
    extraRust: [[-0.85, -0.62, 0.6, 0.9], [4.75, -0.5, 0.7, 1.0], [1.35, -0.45, 0.5, 0.8]],
    marks(ctx, m) {
      wallStencil(ctx, m, '03', 2.0, -0.58, 0.36, 0.86);
    },
  },
  east: {
    rings: [-7.0, -11.15],                          // world z
    pipes: [],
    ladder: null,
    extraRust: [[1.35, -0.5, 0.8, 1.0], [5.15, -0.55, 0.65, 0.9]],
    marks(ctx, m) {
      wallStencil(ctx, m, '04', 0.62, -0.58, 0.32, 0.8);
    },
  },
};

function buildHarborWalls() {
  const g = new THREE.Group();
  g.name = 'harbor-walls';
  for (const spec of HARBOR_WALLS) {
    const rows = layoutWall(spec.length, spec.seed);
    spec.rows = rows;
    const ex = WALL_EXTRAS[spec.key];
    const uOf = (c) => (c - spec.uRef) * spec.uSign;

    // collect rust drips
    const rustPts = [];
    for (const c of ex.rings) rustPts.push({ u: uOf(c), y: -0.5, len: 0.85, w: 0.08, a: 0.5 });
    for (const p of ex.pipes) rustPts.push({ u: uOf(p.c), y: p.y - 0.06, len: 1.4, w: 0.125, a: 0.64 });
    if (ex.ladder) rustPts.push({ u: uOf(ex.ladder.c), y: -0.22, len: 1.3, w: 0.16, a: 0.32 });
    for (const [c, y, len, w] of ex.extraRust) rustPts.push({ u: uOf(c), y, len, w: 0.08 * w, a: 0.32 });

    const tex = canvasTexture(spec.texW, spec.texH, (ctx, W, H) => {
      drawHarborWall(ctx, W, H, spec, rows, {
        rustPts,
        marks: (c, m) => { m.rng = mulberry32(spec.seed + 909); ex.marks(c, m); },
      });
    }, { anisotropy: 8 });
    const planeMesh = new THREE.Mesh(new THREE.PlaneGeometry(spec.length, WALL_H), toon(0xffffff, { map: tex }));
    planeMesh.position.set(...spec.center);
    planeMesh.rotation.y = spec.rotY;
    planeMesh.receiveShadow = true;
    planeMesh.name = `${spec.name}-painted`;
    g.add(planeMesh);

    g.add(buildWallRelief(spec, rows));

    const rng = mulberry32(spec.seed + 55);
    for (const c of ex.rings) {
      const [px, py, pz] = wallPoint(spec, uOf(c), -0.35, 0);
      g.add(buildMooringRing(px, py, pz, spec.rotY, rng));
    }
    for (const p of ex.pipes) {
      const [px, py, pz] = wallPoint(spec, uOf(p.c), p.y, 0);
      g.add(buildWallPipe(px, py, pz, spec.rotY));
    }
    if (ex.ladder) {
      const [px, , pz] = wallPoint(spec, uOf(ex.ladder.c), 0, 0);
      g.add(buildLadder(px, pz, spec.rotY, ex.ladder.topY, ex.ladder.botY));
    }
  }
  return g;
}

// ---------------------------------------------------------------------------
// 4e. Outer -X / -Z faces (finished layered stone retaining walls) + dark core
// ---------------------------------------------------------------------------
function drawStoneFace(ctx, W, H, length, seed, palette) {
  const rng = mulberry32(seed);
  const X = (u) => (u / length) * W;
  const Y = (y) => (-y / WALL_H) * H;
  const sx = W / length, sy = H / WALL_H;
  const k = (sx + sy) / 130;
  const courses = [0, -0.34, -1.15, -2.1, -3.1, -4.15, -5.25];
  // dark mortar base
  ctx.fillStyle = '#38646f';
  ctx.fillRect(0, 0, W, H);
  for (let r = 0; r < courses.length - 1; r++) {
    const yT = courses[r], yB = courses[r + 1];
    const lo = r === 0 ? 1.7 : 1.05, hi = r === 0 ? 2.7 : 2.3;
    let u = 0;
    while (u < length - 1e-4) {
      let w = randRange(rng, lo, hi);
      if (length - (u + w) < 0.85) w = length - u;
      const x0 = X(u), x1 = X(u + w);
      const y0 = Y(yT), y1 = Y(yB);
      const tone = r === 0 ? pick(rng, [COLORS.concreteLight, COLORS.concrete, COLORS.concreteWarm, 0xe6e7de]) : pick(rng, palette);
      const mid = (yT + yB) / 2;
      const wet = smoothstep(-1.5, -5.25, mid);
      const col = mixHex(tone, 0x84abac, wet * 0.5);
      ctx.fillStyle = css(col);
      ctx.fillRect(x0 + 2.2 * k, y0 + 2.2 * k, (x1 - x0) - 4.4 * k, (y1 - y0) - 4.4 * k);
      ctx.save();
      ctx.beginPath(); ctx.rect(x0 + 2.2 * k, y0 + 2.2 * k, (x1 - x0) - 4.4 * k, (y1 - y0) - 4.4 * k); ctx.clip();
      const g = ctx.createLinearGradient(x0, y0, x0 + (x1 - x0) * 0.5, y1);
      g.addColorStop(0, 'rgba(255,255,248,0.3)'); g.addColorStop(0.5, 'rgba(255,255,248,0)'); g.addColorStop(1, 'rgba(18,56,72,0.3)');
      ctx.fillStyle = g; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      softBlob(ctx, x0 + rng() * (x1 - x0), y0 + rng() * (y1 - y0), (x1 - x0) * 0.45, (y1 - y0) * 0.7, css(mixHex(tone, rng() < 0.5 ? 0xffffff : 0x6f999d, 0.3)), 0.4, rng() * TAU, 0.3);
      ctx.restore();
      // chipped corners
      if (rng() < 0.4) roughBlob(ctx, rng() < 0.5 ? x0 + 6 * k : x1 - 6 * k, rng() < 0.5 ? y0 + 6 * k : y1 - 6 * k, 9 * k, 7 * k, rng, '#3a6772', 0.5, rng() * TAU);
      u += w;
    }
  }
  // damp / wet tint below waterline
  const g = ctx.createLinearGradient(0, Y(-0.95), 0, H);
  g.addColorStop(0, 'rgba(44,112,126,0)');
  g.addColorStop(0.12, 'rgba(44,112,126,0.3)');
  g.addColorStop(1, 'rgba(28,88,110,0.52)');
  ctx.fillStyle = g;
  ctx.fillRect(0, Y(-0.95), W, H - Y(-0.95));
  for (let i = 0; i < 22; i++) {
    roughBlob(ctx, rng() * W, Y(randRange(rng, -1.3, -4.95)), randRange(rng, 0.2, 0.6) * sx, randRange(rng, 0.08, 0.2) * sy, rng, css(pick(rng, [0x5ba382, 0x3f8b7c, 0x2f7a76])), randRange(rng, 0.18, 0.3), (rng() - 0.5) * 0.3, 0.3, 10);
  }
  tideLine(ctx, X, Y, 0, length, -1.11, rng, 'rgba(22,72,88,0.5)', 2.8 * k, 2.4 * sy / 60, 60);
  tideLine(ctx, X, Y, 0, length, -0.9, rng, 'rgba(40,92,104,0.22)', 2.0 * k, 2.0 * sy / 60, 70);
  tideLine(ctx, X, Y, 0, length, -1.75, rng, 'rgba(22,72,88,0.26)', 2.0 * k, 2.8 * sy / 60, 72);
  speckle(ctx, W, H, rng, Math.floor((W * H) / 1500), ['#ffffff', '#b9cac6', '#8fb0ae', '#e9ece3'], 0.06, 0.2, 1.5, 4.5);
}

function buildOuterFaces() {
  const g = new THREE.Group();
  g.name = 'outer-faces';
  const stonePal = [COLORS.stone, 0xbfcac6, 0xd6dcd4, 0xb3c4c0, 0xd0d3c6, 0xc4d0cb, 0xdde0d6];

  // -X face: 24 m long (z -12..12)
  const texX = canvasTexture(1536, 340, (ctx, W, H) => drawStoneFace(ctx, W, H, 24, 6101, stonePal), { anisotropy: 8 });
  const mX = new THREE.Mesh(new THREE.PlaneGeometry(24, WALL_H), toon(0xffffff, { map: texX }));
  mX.position.set(QUAY_WALLS.outerLeftX, -WALL_H / 2, 0);
  mX.rotation.y = -Math.PI / 2;
  mX.receiveShadow = true;
  mX.name = 'outer-left';
  g.add(mX);

  // -Z face: 17 m long (x -12..5)
  const lenZ = QUAY_BACK.xMax - QUAY_WALLS.outerLeftX;
  const texZ = canvasTexture(1160, 360, (ctx, W, H) => drawStoneFace(ctx, W, H, lenZ, 6102, stonePal), { anisotropy: 8 });
  const mZ = new THREE.Mesh(new THREE.PlaneGeometry(lenZ, WALL_H), toon(0xffffff, { map: texZ }));
  mZ.position.set((QUAY_WALLS.outerLeftX + QUAY_BACK.xMax) / 2, -WALL_H / 2, QUAY_WALLS.outerBackZ);
  mZ.rotation.y = Math.PI;
  mZ.receiveShadow = true;
  mZ.name = 'outer-back';
  g.add(mZ);

  // stone pilasters + base band + coping lips for real relief
  const blocks = [];
  const P_WET = 0x8fb2b0, P_DRY = 0xccd5cf, P_DRY2 = 0xc2cec8;
  // -X face pilasters (protrude 0.1)
  for (const z of [-9.4, -5.2, -0.4, 4.2, 8.4]) {
    blocks.push({ x: -12.02, y: -1.28, z, w: 0.17, h: 1.86, d: 0.52, color: P_DRY });
    blocks.push({ x: -12.035, y: -3.15, z, w: 0.2, h: 1.9, d: 0.56, color: P_WET });
  }
  // -Z face pilasters
  for (const x of [-9.6, -5.4, -1.3, 2.9]) {
    blocks.push({ x, y: -1.28, z: -12.02, w: 0.52, h: 1.86, d: 0.17, color: P_DRY2 });
    blocks.push({ x, y: -3.15, z: -12.035, w: 0.56, h: 1.9, d: 0.2, color: P_WET });
  }
  // coping lips (top y = +0.004) & plinth skirt bands
  blocks.push({ x: -12.0, y: 0.004 - 0.085, z: -0.02, w: 0.17, h: 0.17, d: 23.9, color: COLORS.concreteLight });
  blocks.push({ x: -3.46, y: 0.004 - 0.085, z: -12.0, w: 17.05, h: 0.17, d: 0.17, color: COLORS.concreteLight });
  blocks.push({ x: -12.0, y: -5.05, z: -0.02, w: 0.11, h: 0.4, d: 23.95, color: 0x9dbcb9 });
  blocks.push({ x: -3.46, y: -5.05, z: -12.0, w: 17.08, h: 0.4, d: 0.11, color: 0x9dbcb9 });
  g.add(batchBlocks(blocks, { name: 'outer-relief', threshold: 38, edgeOpacity: 0.45, cast: true, receive: true }));
  return g;
}

function buildCore() {
  const g = new THREE.Group();
  g.name = 'quay-core';
  const CORE = 0x2f5b68;
  const list = [
    { x: (-11.93 - 1.25) / 2, y: (-5.24 - 0.03) / 2, z: 0, w: -1.25 - (-11.93), h: 5.21, d: 23.88, color: CORE },
    { x: (-1.15 + 4.95) / 2, y: (-5.24 - 0.03) / 2, z: (-11.93 - 5.87) / 2, w: 4.95 + 1.15, h: 5.21, d: -5.87 + 11.93, color: CORE },
  ];
  g.add(batchBlocks(list, { geo: _unitBox, edges: false, name: 'core-body', cast: false, receive: false }));
  return g;
}

// ---------------------------------------------------------------------------
// 5. Steps + lower boarding platform (+ substructure textures)
// ---------------------------------------------------------------------------
function makeSubstructureTexture(lengthM, yTop, yBot, seed) {
  const W = 512, H = 640;
  return canvasTexture(W, H, (ctx) => {
    const rng = mulberry32(seed);
    const X = (u) => (u / lengthM) * W;
    const Y = (y) => ((yTop - y) / (yTop - yBot)) * H;
    const k = (H / (yTop - yBot)) / 118;
    ctx.fillStyle = css(COLORS.concrete);
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 22; i++) {
      softBlob(ctx, rng() * W, rng() * H * 0.5, randRange(rng, 0.15, 0.6) * W, randRange(rng, 0.08, 0.25) * H,
        css(pick(rng, [COLORS.concreteLight, COLORS.concreteWarm, 0xe9eeea, 0xd9e3df])), randRange(rng, 0.25, 0.45), rng() * TAU, 0.3);
    }
    // construction seams (horizontal lifts)
    const seams = [-1.34, -2.44, -3.54, -4.44].filter((y) => y < yTop - 0.25 && y > yBot + 0.15);
    for (const sy of seams) {
      const py = Y(sy);
      ctx.strokeStyle = 'rgba(255,255,250,0.34)'; ctx.lineWidth = 2.2 * k;
      wobblyLine(ctx, 0, py + 4 * k, W, py + 4 * k, mulberry32(seed + Math.round(sy * 10)), 1.6 * k, 10); ctx.stroke();
      ctx.strokeStyle = 'rgba(32,76,92,0.6)'; ctx.lineWidth = 3.6 * k;
      wobblyLine(ctx, 0, py, W, py, mulberry32(seed + Math.round(sy * 10) + 1), 1.6 * k, 10); ctx.stroke();
    }
    // vertical pour joints
    for (const uu of [lengthM * 0.34, lengthM * 0.68]) {
      const px = X(uu);
      ctx.strokeStyle = 'rgba(32,76,92,0.42)'; ctx.lineWidth = 2.6 * k;
      wobblyLine(ctx, px, 0, px, H, mulberry32(seed + Math.round(uu * 100)), 1.4 * k, 12); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,250,0.24)'; ctx.lineWidth = 1.8 * k;
      wobblyLine(ctx, px + 3 * k, 0, px + 3 * k, H, mulberry32(seed + Math.round(uu * 100) + 3), 1.4 * k, 12); ctx.stroke();
    }
    // weathered top edge + drips
    for (let i = 0; i < 12; i++) {
      const x = rng() * W, len = randRange(rng, 0.2, 0.55), w = randRange(rng, 4, 10) * k;
      const y0 = 0, y1 = Y(yTop - len);
      const g = ctx.createLinearGradient(x, y0, x, y1);
      const dark = rng() < 0.6;
      g.addColorStop(0, dark ? 'rgba(84,126,134,0.4)' : 'rgba(255,255,250,0.45)');
      g.addColorStop(1, dark ? 'rgba(84,126,134,0)' : 'rgba(255,255,250,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(x - w, y0); ctx.lineTo(x + w, y0); ctx.lineTo(x + w * 0.3, y1); ctx.lineTo(x - w * 0.3, y1); ctx.closePath(); ctx.fill();
    }
    // damp band + wet zone
    const gd = ctx.createLinearGradient(0, Y(-0.72), 0, Y(-1.15));
    gd.addColorStop(0, 'rgba(116,162,164,0)'); gd.addColorStop(1, 'rgba(98,150,156,0.45)');
    ctx.fillStyle = gd; ctx.fillRect(0, Y(-0.72), W, Y(-1.15) - Y(-0.72));
    const gw = ctx.createLinearGradient(0, Y(-1.06), 0, H);
    gw.addColorStop(0, 'rgba(47,115,131,0)');
    gw.addColorStop(0.05, 'rgba(47,115,131,0.5)');
    gw.addColorStop(0.45, 'rgba(40,106,124,0.56)');
    gw.addColorStop(1, 'rgba(24,82,106,0.7)');
    ctx.fillStyle = gw; ctx.fillRect(0, Y(-1.06), W, H - Y(-1.06));
    // algae strata & blotches
    for (let i = 0; i < 26; i++) {
      const x = rng() * W, y = Y(randRange(rng, -1.2, yBot + 0.2));
      roughBlob(ctx, x, y, randRange(rng, 0.12, 0.45) * W, randRange(rng, 0.08, 0.2) * H, rng,
        css(pick(rng, [0x5ba382, 0x43907e, 0x2f7a6d, 0x6bb28d, 0x2f7e8c])), randRange(rng, 0.2, 0.36), (rng() - 0.5) * 0.3, 0.3, 11);
    }
    for (let i = 0; i < 12; i++) {
      const x = rng() * W, len = randRange(rng, 0.25, 0.9), w = randRange(rng, 4, 10) * k;
      const y0 = Y(-1.14), y1 = Y(-1.14 - len);
      const g = ctx.createLinearGradient(x, y0, x, y1);
      g.addColorStop(0, 'rgba(58,134,116,0.5)'); g.addColorStop(0.6, 'rgba(47,117,104,0.28)'); g.addColorStop(1, 'rgba(47,117,104,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(x - w, y0); ctx.lineTo(x + w, y0); ctx.lineTo(x + w * 0.2, y1); ctx.lineTo(x - w * 0.2, y1); ctx.closePath(); ctx.fill();
    }
    const gb = ctx.createLinearGradient(0, Y(-4.0), 0, H);
    gb.addColorStop(0, 'rgba(16,68,94,0)'); gb.addColorStop(1, 'rgba(16,68,94,0.42)');
    ctx.fillStyle = gb; ctx.fillRect(0, Y(-4.0), W, H - Y(-4.0));
    // tide lines
    tideLine(ctx, X, Y, 0, lengthM, -1.07, rng, 'rgba(255,255,250,0.42)', 2.6 * k, 3.2, 26);
    tideLine(ctx, X, Y, 0, lengthM, -1.12, rng, 'rgba(20,68,86,0.68)', 3.8 * k, 3.4, 24);
    tideLine(ctx, X, Y, 0, lengthM, -1.3, rng, 'rgba(22,74,90,0.34)', 2.4 * k, 4.0, 28);
    tideLine(ctx, X, Y, 0, lengthM, -2.15, rng, 'rgba(20,70,88,0.24)', 2.4 * k, 5.0, 32);
    tideLine(ctx, X, Y, 0, lengthM, -3.2, rng, 'rgba(16,62,82,0.24)', 2.4 * k, 5.5, 36);
    // tie holes with rust
    for (const uu of [lengthM * 0.24, lengthM * 0.76]) {
      for (const yy of [-0.62, -1.85, -3.05, -4.2].filter((y) => y > yBot + 0.3)) {
        const cx = X(uu), cy = Y(yy);
        const run = randRange(rng, 40, 90) * k;
        const g = ctx.createLinearGradient(0, cy, 0, cy + run);
        g.addColorStop(0, 'rgba(183,105,71,0.55)'); g.addColorStop(0.5, 'rgba(176,108,74,0.28)'); g.addColorStop(1, 'rgba(176,108,74,0)');
        ctx.fillStyle = g; ctx.fillRect(cx - 7 * k, cy, 14 * k, run);
        ctx.fillStyle = 'rgba(22,58,70,0.76)'; ctx.beginPath(); ctx.arc(cx, cy, 8 * k, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(190,112,74,0.7)'; ctx.lineWidth = 2.2 * k; ctx.beginPath(); ctx.arc(cx, cy, 9.4 * k, 0, TAU); ctx.stroke();
      }
    }
    speckle(ctx, W, H, rng, 1500, ['#ffffff', '#bfe0da', '#1f617c', '#4a9a88', '#c4d1ce'], 0.05, 0.18, 1.5, 3.8);
  }, { anisotropy: 8 });
}

function makeEdgePaintTexture(baseHex, seed) {
  return canvasTexture(256, 32, (ctx, W, H) => {
    const rng = mulberry32(seed);
    ctx.fillStyle = css(baseHex);
    ctx.fillRect(0, 0, W, H);
    // slanted lighter sheen
    const g = ctx.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, 'rgba(255,255,255,0.22)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(60,90,92,0.18)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // worn chips
    for (let i = 0; i < 34; i++) {
      ctx.globalAlpha = randRange(rng, 0.45, 0.9);
      ctx.fillStyle = pick(rng, ['#dfe4de', '#eef0e9', '#cfd9d5', '#d7dfd9']);
      const w = randRange(rng, 3, 15), h = randRange(rng, 2, 9);
      ctx.fillRect(rng() * W - w / 2, rng() * H - h / 2, w, h);
    }
    ctx.globalAlpha = 1;
    // edge nicks
    ctx.fillStyle = 'rgba(210,218,212,0.85)';
    for (let i = 0; i < 8; i++) ctx.fillRect(rng() * W, rng() < 0.5 ? 0 : H - 3, randRange(rng, 4, 14), 3);
    speckle(ctx, W, H, rng, 150, ['#ffffff', '#b8c6c2', '#f7f1d8'], 0.1, 0.3, 1, 2.5);
  }, { anisotropy: 4 });
}

function makeDeckTexture() {
  const xMin = PLAT.xMin, xMax = PLAT.xMax, zMin = PLAT.zMin, zMax = PLAT.zMax;
  const W = 512, H = 512;
  return canvasTexture(W, H, (ctx) => {
    const rng = mulberry32(6611);
    const X = (x) => ((x - xMin) / (xMax - xMin)) * W;
    const Z = (z) => ((z - zMin) / (zMax - zMin)) * H;   // top of canvas = zMin
    const k = W / (xMax - xMin) / 300;
    ctx.fillStyle = '#e2e7e1';
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 16; i++) softBlob(ctx, rng() * W, rng() * H, randRange(rng, 0.15, 0.45) * W, randRange(rng, 0.15, 0.45) * H, css(pick(rng, [COLORS.concreteLight, COLORS.concreteWarm, 0xeef0e9, 0xd5e1dd])), randRange(rng, 0.25, 0.45), rng() * TAU, 0.3);
    // slab joints: 2 transverse seams + 1 longitudinal
    const joints = [
      [X(xMin) + 6, Z(9.2), X(xMax) - 6, Z(9.2)],
      [X(0.52), Z(zMin) + 4, X(0.52), Z(zMax) - 4],
      [X(0.04), Z(zMin) + 4, X(0.04), Z(zMax) - 4],
      [X(0.98), Z(zMin) + 4, X(0.98), Z(zMax) - 4],
    ];
    for (const [a, b, c, d] of joints) {
      ctx.strokeStyle = 'rgba(36,80,94,0.55)'; ctx.lineWidth = 2.6; wobblyLine(ctx, a, b, c, d, rng, 1.2, 8); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,250,0.4)'; ctx.lineWidth = 1.8; wobblyLine(ctx, a + 2, b + 2, c + 2, d + 2, rng, 1.2, 8); ctx.stroke();
    }
    // subtle tile tone blocks
    for (const [xa, xb] of [[xMin + 0.03, 0.04], [0.04, 0.52], [0.52, 0.98], [0.98, xMax - 0.03]]) {
      for (const [za, zb] of [[zMin + 0.02, 9.2], [9.2, zMax - 0.02]]) {
        ctx.save(); ctx.beginPath(); ctx.rect(X(xa), Z(za), X(xb) - X(xa), Z(zb) - Z(za)); ctx.clip();
        ctx.globalAlpha = randRange(rng, 0.15, 0.34); ctx.fillStyle = css(pick(rng, SLAB_TONES)); ctx.fillRect(X(xa), Z(za), X(xb) - X(xa), Z(zb) - Z(za));
        ctx.restore();
      }
    }
    // foot-traffic wear band toward the fender (+X side) & damp sea-spray edges
    softBlob(ctx, X(0.95), Z(9.2), 0.42 * W, 0.5 * H, '#8fb4b4', 0.4, 0, 0.4);
    softBlob(ctx, X(0.4), Z(9.2), 0.3 * W, 0.6 * H, '#b9cdc9', 0.3, 0, 0.3);
    let g = ctx.createLinearGradient(X(1.08), 0, X(xMax), 0);
    g.addColorStop(0, 'rgba(110,160,164,0)'); g.addColorStop(1, 'rgba(92,144,152,0.5)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    g = ctx.createLinearGradient(0, Z(zMax - 0.22), 0, Z(zMax));
    g.addColorStop(0, 'rgba(110,160,164,0)'); g.addColorStop(1, 'rgba(92,144,152,0.44)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // faded yellow safety edge line (set in from +X and +Z edges)
    ctx.save();
    ctx.strokeStyle = '#ffd348'; ctx.globalAlpha = 0.66; ctx.lineWidth = 0.055 * (W / (xMax - xMin));
    ctx.setLineDash([34, 10, 16, 8]);
    ctx.beginPath(); ctx.moveTo(X(0.06), Z(zMax - 0.13)); ctx.lineTo(X(1.10), Z(zMax - 0.13)); ctx.lineTo(X(1.10), Z(zMin + 0.12)); ctx.stroke();
    ctx.restore();
    // wear dabs over the line
    for (let i = 0; i < 70; i++) {
      ctx.globalAlpha = randRange(rng, 0.35, 0.8); ctx.fillStyle = pick(rng, WEAR_COLS);
      const t = rng();
      const lx = t < 0.5 ? lerp(0.06, 1.1, rng() * 2 % 1) : 1.1, lz = t < 0.5 ? zMax - 0.13 : lerp(zMin + 0.12, zMax - 0.13, rng());
      ctx.fillRect(X(lx) + (rng() - 0.5) * 16, Z(lz) + (rng() - 0.5) * 10, randRange(rng, 3, 10), randRange(rng, 2, 6));
    }
    // small scuffs / wet footprints near the steps (xMin side)
    for (let i = 0; i < 14; i++) softBlob(ctx, X(randRange(rng, 0.05, 0.45)), Z(randRange(rng, 8.75, 9.65)), randRange(rng, 12, 26), randRange(rng, 8, 15), '#7da6a8', 0.26, rng() * TAU, 0.3);
    speckle(ctx, W, H, rng, 900, ['#ffffff', '#c2d0cd', '#9fb8b7', '#f2f3ea'], 0.06, 0.22, 1, 3);
  }, { anisotropy: 8 });
}

function buildStepsAndPlatform() {
  const g = new THREE.Group();
  g.name = 'steps-platform';
  const z0 = STEPS.zMin, z1 = STEPS.zMax;
  const seatTop = SEABED_Y - 0.02;
  const yPaint = [-0.16, -0.37, -0.58];
  const paintTex = [makeEdgePaintTexture(COLORS.yellow, 31), makeEdgePaintTexture(0xf1f1e6, 32), makeEdgePaintTexture(COLORS.yellow, 33)];
  const stepBlocks = [];
  const skinTop = yPaint[0] - 0.055;

  // substructure blocks descending to the seabed
  for (let i = 0; i < STEPS.count; i++) {
    const x0 = STEPS.xStart + i * STEPS.tread, x1 = x0 + STEPS.tread;
    stepBlocks.push({ x: (x0 + x1) / 2, y: (yPaint[i] - 0.06 + seatTop) / 2, z: (z0 + z1) / 2, w: STEPS.tread, h: (yPaint[i] - 0.06) - seatTop, d: z1 - z0, color: 0xcfdad6 });
  }
  g.add(batchBlocks(stepBlocks, { geo: _unitBox, threshold: 45, edgeOpacity: 0.4, name: 'step-blocks', cast: true, receive: true }));

  // side skins with world-y aligned wet concrete texture
  const skinTex = makeSubstructureTexture(1.02, skinTop, seatTop, 5331);
  const skinMat = toon(0xffffff, { map: skinTex });
  const skinW = 1.02, skinH = skinTop - seatTop, skinCx = -1.2 + 0.51, skinCy = (skinTop + seatTop) / 2;
  const skinF = new THREE.Mesh(new THREE.PlaneGeometry(skinW, skinH), skinMat);
  skinF.position.set(skinCx, skinCy, z1 + 0.008);
  skinF.receiveShadow = true;
  skinF.name = 'steps-front-skin';
  g.add(skinF);
  const skinB = new THREE.Mesh(new THREE.PlaneGeometry(skinW, skinH), skinMat);
  skinB.position.set(skinCx, skinCy, z0 - 0.008);
  skinB.rotation.y = Math.PI;
  skinB.receiveShadow = true;
  g.add(skinB);

  // tread slabs with slight nosing overhang + worn painted edge strips
  for (let i = 0; i < STEPS.count; i++) {
    const x0 = STEPS.xStart + i * STEPS.tread, x1 = x0 + STEPS.tread;
    const top = yPaint[i];
    const w = STEPS.tread + 0.04, cx = x0 + w / 2 + 0.012;
    const slab = rbox(w, 0.064, z1 - z0 + 0.045, toon(COLORS.concreteLight), {
      radius: 0.018, radiusSegments: 2, pos: [cx, top - 0.032, (z0 + z1) / 2], cast: true, receive: true,
    });
    addEdges(slab, { threshold: 20, color: EDGE, opacity: 0.52 });
    slab.name = `step-slab-${i}`;
    g.add(slab);
    // worn painted strip along the nosing
    const stripMat = toon(0xffffff, { map: paintTex[i] });
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.085, 1.43), stripMat);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(x1 - 0.035, top + 0.0035, (z0 + z1) / 2);
    strip.renderOrder = 1;
    strip.name = `step-nosing-paint-${i}`;
    g.add(strip);
    // darker non-slip inset strip behind the paint (subtle)
    const inset = new THREE.Mesh(new THREE.PlaneGeometry(0.016, 1.38), toon(0xa9bfbf));
    inset.rotation.x = -Math.PI / 2;
    inset.position.set(x1 - 0.1, top + 0.003, (z0 + z1) / 2);
    g.add(inset);
  }

  // ----- lower boarding platform -------------------------------------------
  const px0 = PLAT.xMin, px1 = PLAT.xMax, pz0 = PLAT.zMin, pz1 = PLAT.zMax, pTop = PLAT.topY; // -0.68
  const slabX0 = px0 - 0.02, slabX1 = px1 + 0.02, slabZ0 = pz0 - 0.02, slabZ1 = pz1 + 0.02;
  const slab = rbox(slabX1 - slabX0, 0.14, slabZ1 - slabZ0, toon(COLORS.concreteLight), {
    radius: 0.032, radiusSegments: 2, pos: [(slabX0 + slabX1) / 2, pTop - 0.07, (slabZ0 + slabZ1) / 2], cast: true, receive: true,
  });
  addEdges(slab, { threshold: 20, color: EDGE, opacity: 0.55 });
  slab.name = 'platform-slab';
  g.add(slab);
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(px1 - px0, pz1 - pz0), toon(0xffffff, { map: makeDeckTexture() }));
  deck.rotation.x = -Math.PI / 2;
  deck.position.set((px0 + px1) / 2, pTop + 0.001, (pz0 + pz1) / 2);
  deck.receiveShadow = true;
  deck.name = 'platform-deck';
  g.add(deck);

  // fascia skirt, cross beams, piers (dry upper + wet lower)
  const under = [];
  const C_DRY = 0xc7d4d0, C_BEAM = 0xb3c6c4, C_WET = 0x7da6a7, C_WET2 = 0x5d8c95, C_ALGAE = 0x5a9a84;
  under.push({ x: (slabX0 + slabX1) / 2, y: pTop - 0.155, z: slabZ1 - 0.035, w: slabX1 - slabX0 - 0.05, h: 0.1, d: 0.06, color: C_DRY });
  under.push({ x: slabX1 - 0.035, y: pTop - 0.155, z: (slabZ0 + slabZ1) / 2, w: 0.06, h: 0.1, d: slabZ1 - slabZ0 - 0.05, color: C_DRY });
  under.push({ x: (slabX0 + slabX1) / 2, y: pTop - 0.155, z: slabZ0 + 0.035, w: slabX1 - slabX0 - 0.05, h: 0.1, d: 0.06, color: C_DRY });
  // bearers
  for (const bx of [0.1, 0.94]) under.push({ x: bx, y: -0.86, z: 9.2, w: 0.15, h: 0.15, d: 1.24, color: C_BEAM });
  under.push({ x: 0.52, y: -0.9, z: 9.2, w: 1.18, h: 0.12, d: 0.15, color: C_BEAM });
  // piers
  for (const bx of [0.1, 0.94]) {
    for (const bz of [8.69, 9.71]) {
      under.push({ x: bx, y: (-0.92 - 1.1) / 2, z: bz, w: 0.24, h: 1.1 - 0.92, d: 0.24, color: C_DRY });
      under.push({ x: bx, y: (-1.06 + seatTop) / 2, z: bz, w: 0.3, h: (-1.06) - seatTop, d: 0.3, color: C_WET });
      under.push({ x: bx, y: -1.2, z: bz, w: 0.325, h: 0.2, d: 0.325, color: C_ALGAE });
      under.push({ x: bx, y: -3.2, z: bz, w: 0.315, h: 1.9, d: 0.315, color: C_WET2, edge: false });
      under.push({ x: bx, y: -4.75, z: bz, w: 0.34, h: 0.6, d: 0.34, color: 0x46727f, edge: false });
    }
  }
  g.add(batchBlocks(under, { geo: _unitBox, threshold: 46, edgeOpacity: 0.46, name: 'platform-under', cast: true, receive: true }));

  // wooden bumper fender along the outer (+X) edge
  const fender = rbox(0.115, 0.125, 1.38, toon(COLORS.wood), {
    radius: 0.03, radiusSegments: 2, pos: [slabX1 + 0.045, pTop + 0.052, (slabZ0 + slabZ1) / 2], cast: true, receive: true,
  });
  addEdges(fender, { threshold: 20, color: EDGE, opacity: 0.6 });
  fender.name = 'platform-fender';
  g.add(fender);
  // iron straps on the fender
  for (const bz of [8.74, 9.2, 9.66]) {
    const strap = box(0.125, 0.132, 0.045, toon(COLORS.ironSoft), { pos: [slabX1 + 0.045, pTop + 0.052, bz], cast: false });
    addEdges(strap, { threshold: 40, color: EDGE, opacity: 0.45 });
    g.add(strap);
  }
  // low dark bumper strip along the +Z edge
  const bumper = rbox(slabX1 - slabX0 - 0.1, 0.075, 0.075, toon(COLORS.woodDark), {
    radius: 0.022, radiusSegments: 2, pos: [(slabX0 + slabX1) / 2, pTop + 0.036, slabZ1 - 0.02], cast: true, receive: true,
  });
  addEdges(bumper, { threshold: 20, color: EDGE, opacity: 0.55 });
  g.add(bumper);
  // small wooden corner post where the two bumpers meet
  const post = rbox(0.14, 0.17, 0.14, toon(COLORS.woodDark), {
    radius: 0.03, radiusSegments: 2, pos: [slabX1 - 0.015, pTop + 0.078, slabZ1 - 0.02], cast: true, receive: true,
  });
  addEdges(post, { threshold: 20, color: EDGE, opacity: 0.6 });
  g.add(post);

  // rusty little cleat on the deck
  const cleat = new THREE.Group();
  cleat.name = 'platform-cleat';
  cleat.position.set(1.0, pTop, 9.2);
  const rustMat = toon(COLORS.rustDeep), rustL = toon(COLORS.rust);
  const cBase = rbox(0.085, 0.028, 0.22, rustMat, { radius: 0.01, radiusSegments: 2, pos: [0, 0.014, 0], cast: true, receive: true });
  addEdges(cBase, { threshold: 20, color: COLORS.inkWarm, opacity: 0.6 });
  cleat.add(cBase);
  for (const cz of [-0.068, 0.068]) {
    const leg = cyl(0.03, 0.035, 0.055, rustMat, { segments: 10, pos: [0, 0.048, cz], cast: true });
    cleat.add(leg);
  }
  const horn = cyl(0.03, 0.03, 0.27, rustL, { segments: 12, rot: [Math.PI / 2, 0, 0], pos: [0, 0.074, 0], cast: true });
  outlineHull(horn, { scale: 1.12, color: COLORS.inkWarm, opacity: 0.85 });
  cleat.add(horn);
  for (const cz of [-0.135, 0.135]) {
    const cap = sphere(0.037, rustL, { ws: 10, hs: 8, pos: [0, 0.074, cz], cast: false });
    cleat.add(cap);
  }
  g.add(cleat);
  return g;
}

// ---------------------------------------------------------------------------
// 6. Slipway: inclined grooved ramp, kerbs, solid wedge abutment
// ---------------------------------------------------------------------------
function makeConcreteTileTexture() {
  return canvasTexture(256, 256, (ctx, W, H) => {
    const rng = mulberry32(9102);
    ctx.fillStyle = '#c9d6d3';
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 26; i++) {
      softBlob(ctx, rng() * W, rng() * H, randRange(rng, 20, 70), randRange(rng, 20, 70),
        css(pick(rng, [0xd8e1dd, 0xbdcecd, 0xd2dcd8, 0xc2d2cf])), 0.42, rng() * TAU, 0.3);
    }
    speckle(ctx, W, H, rng, 520, ['#ffffff', '#adc2c2', '#9db7b9', '#e6ebe6'], 0.06, 0.2, 1, 3);
  }, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8 });
}

function makeRampTexture() {
  const W = 1024, H = 512;
  return canvasTexture(W, H, (ctx) => {
    const rng = mulberry32(7331);
    ctx.fillStyle = '#dfe4de';
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 28; i++) {
      softBlob(ctx, rng() * W, rng() * H, randRange(rng, 0.08, 0.24) * W, randRange(rng, 0.12, 0.42) * H,
        css(pick(rng, [COLORS.concreteLight, COLORS.concreteWarm, 0xeceee8, 0xd6e0dc, 0xe6ebe6])), randRange(rng, 0.25, 0.45), rng() * TAU, 0.3);
    }
    // faded yellow edge lines running down both sides
    for (const yC of [0.075 * H, 0.925 * H]) {
      ctx.fillStyle = 'rgba(255,211,72,0.78)';
      ctx.fillRect(0, yC - 0.034 * H, W, 0.068 * H);
      ctx.fillStyle = 'rgba(255,246,214,0.4)';
      ctx.fillRect(0, yC - 0.034 * H, W, 3);
      for (let i = 0; i < 110; i++) {
        ctx.globalAlpha = randRange(rng, 0.35, 0.88);
        ctx.fillStyle = pick(rng, WEAR_COLS);
        ctx.fillRect(rng() * W, yC - 0.04 * H + rng() * 0.08 * H, randRange(rng, 4, 20), randRange(rng, 3, 9));
      }
      ctx.globalAlpha = 1;
    }
    // central wear / slime band
    softBlob(ctx, W * 0.6, H * 0.5, W * 0.44, H * 0.2, '#8db2b2', 0.42, 0, 0.55);
    softBlob(ctx, W * 0.22, H * 0.5, W * 0.2, H * 0.16, '#c3d4d0', 0.4, 0, 0.3);
    // traction grooves across the ramp (vertical lines in this canvas mapping)
    const grooveN = 12;
    for (let i = 0; i < grooveN; i++) {
      const gx = ((i + 0.75) / (grooveN + 0.5)) * W;
      ctx.fillStyle = 'rgba(16,50,66,0.25)'; ctx.fillRect(gx - 10, H * 0.15, 5, H * 0.7);
      ctx.fillStyle = 'rgba(34,76,92,0.62)'; ctx.fillRect(gx - 3.2, H * 0.15, 6.4, H * 0.7);
      ctx.fillStyle = 'rgba(255,255,250,0.56)'; ctx.fillRect(gx + 3.2, H * 0.15, 3.4, H * 0.7);
    }
    // chipped / worn groove gaps
    for (let i = 0; i < 30; i++) {
      ctx.globalAlpha = randRange(rng, 0.55, 0.92);
      ctx.fillStyle = pick(rng, ['#dfe4de', '#e9ede7', '#cfd9d5', '#d6e0dc']);
      const gx = ((Math.floor(rng() * grooveN) + 0.75) / (grooveN + 0.5)) * W;
      ctx.fillRect(gx - 6, H * (0.155 + rng() * 0.6), 12, randRange(rng, 8, 28));
    }
    ctx.globalAlpha = 1;
    // transverse construction joints
    for (const u of [0.37, 0.7]) {
      const x = u * W;
      ctx.strokeStyle = 'rgba(34,78,94,0.55)'; ctx.lineWidth = 3.4; wobblyLine(ctx, x, 0, x, H, mulberry32(seedU(u)), 5, 14); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,250,0.35)'; ctx.lineWidth = 2.2; wobblyLine(ctx, x + 3.5, 0, x + 3.5, H, mulberry32(seedU(u) + 5), 5, 14); ctx.stroke();
    }
    // wet + algae gradient toward the low end (right side)
    const g = ctx.createLinearGradient(W * 0.46, 0, W, 0);
    g.addColorStop(0, 'rgba(74,140,140,0)');
    g.addColorStop(0.4, 'rgba(64,132,136,0.34)');
    g.addColorStop(0.78, 'rgba(52,120,128,0.56)');
    g.addColorStop(1, 'rgba(40,106,122,0.74)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // algae blotches toward the low end & along edges
    for (let i = 0; i < 44; i++) {
      const u = 0.38 + 0.63 * Math.pow(rng(), 0.72);
      const x = Math.min(W - 8, u * W), y = rng() * H;
      const edgeBias = Math.min(y, H - y) / (H * 0.5);
      roughBlob(ctx, x, y, randRange(rng, 0.028, 0.1) * W, randRange(rng, 0.045, 0.14) * H, rng,
        css(pick(rng, [0x5aa382, 0x3f8f80, 0x2f7a70, 0x6bb28d, 0x35868a])), randRange(rng, 0.22, 0.42) * (0.6 + 0.4 * (1 - edgeBias)), rng() * TAU, 0.34, 11);
    }
    // tide lines sweeping across the ramp near the low end
    for (const [u, a] of [[0.72, 0.4], [0.84, 0.46], [0.94, 0.54]]) {
      const x = u * W;
      ctx.strokeStyle = `rgba(18,66,86,${a})`; ctx.lineWidth = 3.2;
      wobblyLine(ctx, x, 4, x, H - 4, rng, 7, 14); ctx.stroke();
      ctx.strokeStyle = 'rgba(240,252,248,0.4)'; ctx.lineWidth = 2.2;
      wobblyLine(ctx, x - 4, 4, x - 4, H - 4, rng, 6, 14); ctx.stroke();
    }
    // scuffs, salt, grain
    for (let i = 0; i < 8; i++) {
      softBlob(ctx, rng() * W * 0.55, rng() * H, 30 + rng() * 50, 18 + rng() * 26, i % 2 ? '#ffffff' : '#6f9ba0', randRange(rng, 0.14, 0.26), rng() * TAU, 0.3);
    }
    speckle(ctx, W, H, rng, 2600, ['#ffffff', '#c3d0cd', '#9fb8b7', '#2f7482', '#4a9a88'], 0.05, 0.2, 1.2, 3.4);
  }, { anisotropy: 8 });
}
function seedU(u) { return 7000 + Math.round(u * 1000); }

function makeSlipwayWedgeOverlay() {
  const xMin = QUAY_WALLS.leftEdgeX, xMax = SLIPWAY.xMax; // -1.2 .. 0.45
  const W = 512, H = 1024;
  return canvasTexture(W, H, (ctx) => {
    const rng = mulberry32(7447);
    const X = (x) => ((x - xMin) / (xMax - xMin)) * W;
    const Y = (y) => (-y / 5.04) * H;
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    // clip to wedge trapezoid (top line x=-1.2,y=-0.44 -> x=0.45,y=-1.155; bottom y=-5.04)
    ctx.beginPath();
    ctx.moveTo(X(xMin), Y(-0.44)); ctx.lineTo(X(xMax), Y(-1.155)); ctx.lineTo(X(xMax), Y(-5.04)); ctx.lineTo(X(xMin), Y(-5.04));
    ctx.closePath(); ctx.clip();
    // damp + wet
    const g0 = ctx.createLinearGradient(0, Y(-0.4), 0, Y(-1.25));
    g0.addColorStop(0, 'rgba(116,162,164,0)'); g0.addColorStop(0.6, 'rgba(104,156,160,0.34)'); g0.addColorStop(1, 'rgba(60,126,138,0.56)');
    ctx.fillStyle = g0; ctx.fillRect(0, 0, W, H);
    const g1 = ctx.createLinearGradient(0, Y(-1.08), 0, H);
    g1.addColorStop(0, 'rgba(47,115,131,0)');
    g1.addColorStop(0.03, 'rgba(47,115,131,0.5)');
    g1.addColorStop(0.35, 'rgba(40,106,124,0.56)');
    g1.addColorStop(1, 'rgba(22,80,104,0.72)');
    ctx.fillStyle = g1; ctx.fillRect(0, Y(-1.08), W, H - Y(-1.08));
    // wavy strata
    for (let i = 0; i < 26; i++) {
      const x = rng() * W, y = Y(randRange(rng, -1.2, -5.0));
      roughBlob(ctx, x, y, randRange(rng, 0.08, 0.26) * W, randRange(rng, 0.05, 0.13) * H, rng,
        css(pick(rng, [0x5ba382, 0x43907e, 0x2f7a6d, 0x6bb28d, 0x2f7e8c])), randRange(rng, 0.2, 0.36), (rng() - 0.5) * 0.4, 0.3, 11);
    }
    // wavy tide lines
    for (const [yy, col, w] of [[-1.1, 'rgba(255,255,250,0.5)', 3], [-1.15, 'rgba(18,64,84,0.7)', 5], [-1.36, 'rgba(18,64,84,0.4)', 3.2], [-2.15, 'rgba(16,60,82,0.32)', 3], [-3.1, 'rgba(14,56,80,0.3)', 3], [-4.05, 'rgba(12,52,78,0.3)', 3]]) {
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      const ph = rng() * TAU;
      ctx.beginPath();
      for (let i = 0; i <= 30; i++) {
        const t = i / 30, px = t * W, py = Y(yy) + Math.sin(t * TAU * 1.6 + ph) * 7 + Math.sin(t * TAU * 4 + ph * 2) * 3;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
    // damp run-off streaks from the ramp lip
    for (let i = 0; i < 12; i++) {
      const x = rng() * W, y0 = Y(-0.9), len = randRange(rng, 0.3, 0.9), w = randRange(rng, 8, 22);
      const g = ctx.createLinearGradient(0, y0, 0, y0 + len * H / 5);
      g.addColorStop(0, 'rgba(200,236,232,0.36)'); g.addColorStop(1, 'rgba(200,236,232,0)');
      ctx.fillStyle = g; ctx.fillRect(x - w / 2, y0, w, len * H / 5);
    }
    speckle(ctx, W, H, rng, 900, ['#ffffff', '#bfe0da', '#1f617c', '#4a9a88'], 0.05, 0.18, 1.5, 4);
    ctx.restore();
  }, { anisotropy: 8 });
}

function buildSlipway() {
  const g = new THREE.Group();
  g.name = 'slipway';
  const zMin = SLIPWAY.zMin, zMax = SLIPWAY.zMax, width = zMax - zMin, cz = (zMin + zMax) / 2;
  const dx = SLIPWAY.xMax - SLIPWAY.xMin, dy = SLIPWAY.topYAtStart - SLIPWAY.topYAtEnd;
  const theta = Math.atan2(dy, dx);
  const L = Math.hypot(dx, dy);
  const cx = (SLIPWAY.xMin + SLIPWAY.xMax) / 2, cy = (SLIPWAY.topYAtStart + SLIPWAY.topYAtEnd) / 2;

  // --- inclined slab + kerbs in a tilted group ----------------------------
  const ramp = new THREE.Group();
  ramp.name = 'slipway-ramp';
  ramp.position.set(cx, cy, cz);
  ramp.rotation.z = -theta;
  const slabMatSide = toon(0xc5d3d0);
  const rampMat = toon(0xffffff, { map: makeRampTexture() });
  const slabGeo = new THREE.BoxGeometry(L, 0.14, width);
  {
    const pos = slabGeo.attributes.position, uv = slabGeo.attributes.uv;
    for (let i = 0; i < 4; i++) {
      const vi = 2 * 4 + i;
      uv.setXY(vi, (pos.getX(vi) + L / 2) / L, (pos.getZ(vi) + width / 2) / width);
    }
    uv.needsUpdate = true;
  }
  const slab = new THREE.Mesh(slabGeo, [slabMatSide, slabMatSide, rampMat, slabMatSide, slabMatSide, slabMatSide]);
  slab.position.y = -0.07;
  slab.castShadow = true;
  slab.receiveShadow = true;
  slab.name = 'slipway-slab';
  addEdges(slab, { threshold: 30, color: EDGE, opacity: 0.6 });
  ramp.add(slab);

  const kerbPaintTex = makeEdgePaintTexture(COLORS.yellow, 77);
  const kerbPaintMat = toon(0xffffff, { map: kerbPaintTex });
  for (const sz of [-1, 1]) {
    const kz = sz * (width / 2 - 0.07);
    const kerb = rbox(L + 0.05, 0.21, 0.14, toon(COLORS.concreteLight), {
      radius: 0.026, radiusSegments: 2, pos: [0, 0.035, kz], cast: true, receive: true,
    });
    addEdges(kerb, { threshold: 20, color: EDGE, opacity: 0.58 });
    kerb.name = 'slipway-kerb';
    ramp.add(kerb);
    // faded yellow paint on the kerb top near the low end
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.09), kerbPaintMat);
    strip.rotation.x = -Math.PI / 2;
    strip.position.set(L / 2 - 0.52, 0.142, kz);
    ramp.add(strip);
    // slim yellow line on kerb top near the top
    const strip2 = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.075), kerbPaintMat);
    strip2.rotation.x = -Math.PI / 2;
    strip2.position.set(-L / 2 + 0.5, 0.142, kz);
    ramp.add(strip2);
  }
  g.add(ramp);

  // threshold lip at the quay end
  const lip = rbox(0.16, 0.09, width + 0.02, toon(COLORS.concreteLight), {
    radius: 0.025, radiusSegments: 2, pos: [SLIPWAY.xMin - 0.045, -0.012, cz], cast: true, receive: true,
  });
  addEdges(lip, { threshold: 20, color: EDGE, opacity: 0.5 });
  lip.name = 'slipway-threshold';
  g.add(lip);

  // --- solid wedge abutment underneath (visible on the +Z cutaway) --------
  const shape = new THREE.Shape();
  shape.moveTo(QUAY_WALLS.leftEdgeX, -0.44);
  shape.lineTo(SLIPWAY.xMax, -1.155);
  shape.lineTo(SLIPWAY.xMax, -5.04);
  shape.lineTo(QUAY_WALLS.leftEdgeX, -5.04);
  shape.closePath();
  const wedgeGeo = new THREE.ExtrudeGeometry(shape, { depth: width, bevelEnabled: false, curveSegments: 1 });
  const tileTex = makeConcreteTileTexture();
  const wedge = new THREE.Mesh(wedgeGeo, toon(0xffffff, { map: tileTex }));
  wedge.position.set(0, 0, zMin);
  wedge.castShadow = true;
  wedge.receiveShadow = true;
  wedge.name = 'slipway-wedge';
  g.add(wedge);
  addEdges(wedge, { threshold: 28, color: EDGE, opacity: 0.5 });

  // wet / algae overlay on the wedge's +Z face
  const ovTex = makeSlipwayWedgeOverlay();
  const ov = new THREE.Mesh(
    new THREE.PlaneGeometry(SLIPWAY.xMax - QUAY_WALLS.leftEdgeX, 5.04),
    new THREE.MeshBasicMaterial({ map: ovTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
  );
  ov.position.set((QUAY_WALLS.leftEdgeX + SLIPWAY.xMax) / 2, -2.52, zMax + 0.008);
  ov.renderOrder = 2;
  ov.name = 'slipway-wedge-tide';
  g.add(ov);

  // a few footing stones at the water-worn foot of the ramp
  const rng = mulberry32(7788);
  const stones = [];
  for (const [sx, sy, sz, s] of [[0.56, -1.24, 10.62, 0.34], [0.5, -1.3, 11.42, 0.3], [0.66, -1.34, 11.05, 0.26], [0.3, -1.17, 10.42, 0.22]]) {
    stones.push({ x: sx, y: sy, z: sz, w: s, h: s * 0.72, d: s * 1.15, ry: randRange(rng, -0.5, 0.5), rz: randRange(rng, -0.15, 0.15), color: mixHex(0xd5ded9, 0x7fa8a8, 0.5) });
  }
  g.add(batchBlocks(stones, { name: 'slipway-foot-stones', threshold: 40, edgeOpacity: 0.45, cast: true, receive: true }));
  return g;
}

// ---------------------------------------------------------------------------
// 7. Breakwater mole (root flush to QUAY_BACK, lighthouse pad left empty)
// ---------------------------------------------------------------------------
const BW = {
  xMin: BREAKWATER.xMin,           // 4.72
  xMax: BREAKWATER.xMax,           // 10.72
  topY: BREAKWATER.topY,           // 0.14
  capZMin: -10.30, capZMax: -8.02, // cap slab (south edge widened to hold bollards)
  bodyZMin: -10.22, bodyZMax: -8.10,
  bodyXMax: 10.66,
  bodyTop: 0.045,
  bodyBottom: SEABED_Y - 0.02,
};

function roundRectPath(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function makeRubbleTexture() {
  const W = 512, H = 512;
  return canvasTexture(W, H, (ctx) => {
    const rng = mulberry32(9201);
    const yTop = BW.bodyTop, yBot = BW.bodyBottom, Hm = yTop - yBot;
    const Y = (y) => ((yTop - y) / Hm) * H;
    ctx.fillStyle = '#33606c';
    ctx.fillRect(0, 0, W, H);
    const rows = [[yTop, -0.5], [-0.5, -1.3], [-1.3, -2.25], [-2.25, -3.25], [-3.25, -4.2], [-4.2, yBot]];
    for (let r = 0; r < rows.length; r++) {
      const [yt, yb] = rows[r];
      const py0 = Y(yt), py1 = Y(yb), ph = py1 - py0;
      const yMid = (yt + yb) / 2;
      const wet = smoothstep(-0.8, -4.6, yMid);
      const deep = smoothstep(-2.6, -5.0, yMid);
      let x = -randRange(rng, 0, 70);
      const stones = [];
      while (x < W) {
        const sw = randRange(rng, 58, 112);
        let tone = pick(rng, [COLORS.concreteLight, COLORS.concrete, 0xd8e0db, COLORS.concreteWarm, 0xc9d4d0, 0xe4e7df, 0xcbd7d3]);
        tone = mixHex(tone, 0x93b7b4, wet * 0.5);
        tone = mixHex(tone, 0x4a828c, deep * 0.58);
        stones.push({ x, sw, tone });
        x += sw;
      }
      for (const st of stones) {
        for (const ox of [-W, 0, W]) {
          const sx = st.x + ox;
          if (sx + st.sw < 0 || sx > W) continue;
          const px = sx + 2.5, py = py0 + 3, pw = st.sw - 5, phh = ph - 6;
          const rr = Math.min(pw, phh) * 0.3;
          ctx.fillStyle = css(st.tone);
          roundRectPath(ctx, px, py, pw, phh, rr); ctx.fill();
          const g = ctx.createLinearGradient(px, py, px + pw * 0.4, py + phh);
          g.addColorStop(0, 'rgba(255,255,248,0.36)');
          g.addColorStop(0.5, 'rgba(255,255,248,0)');
          g.addColorStop(1, 'rgba(12,46,64,0.36)');
          ctx.fillStyle = g;
          roundRectPath(ctx, px, py, pw, phh, rr); ctx.fill();
          ctx.save();
          roundRectPath(ctx, px, py, pw, phh, rr); ctx.clip();
          softBlob(ctx, px + rng() * pw, py + rng() * phh, pw * 0.5, phh * 0.7, css(mixHex(st.tone, rng() < 0.5 ? 0xffffff : 0x5d8f94, 0.35)), 0.45, rng() * TAU, 0.3);
          ctx.restore();
          ctx.strokeStyle = 'rgba(255,255,250,0.36)'; ctx.lineWidth = 2.2;
          ctx.beginPath(); ctx.moveTo(px + rr, py + 2.8); ctx.lineTo(px + pw - rr, py + 2.8); ctx.stroke();
        }
      }
    }
    // wet gradient (seamless horizontally)
    const gA = ctx.createLinearGradient(0, 0, 0, H);
    gA.addColorStop(0, 'rgba(47,115,131,0)');
    gA.addColorStop(0.13, 'rgba(47,115,131,0)');
    gA.addColorStop(0.23, 'rgba(47,115,131,0.42)');
    gA.addColorStop(0.45, 'rgba(40,106,124,0.5)');
    gA.addColorStop(0.75, 'rgba(30,92,112,0.6)');
    gA.addColorStop(1, 'rgba(18,74,100,0.74)');
    ctx.fillStyle = gA;
    ctx.fillRect(0, 0, W, H);
    // algae clouds (kept away from tile edges so repeats stay clean)
    for (let i = 0; i < 22; i++) {
      const x = randRange(rng, 60, W - 60), y = Y(randRange(rng, -1.25, yBot + 0.25));
      roughBlob(ctx, x, y, randRange(rng, 30, 70), randRange(rng, 12, 26), rng,
        css(pick(rng, [0x5ba382, 0x43907e, 0x2f7a6d, 0x6bb28d, 0x2f7e8c])), randRange(rng, 0.2, 0.36), (rng() - 0.5) * 0.3, 0.3, 11);
    }
    // periodic wavy tide lines
    for (const [yy, col, w, a1, a2] of [[-1.12, 'rgba(18,64,84,0.62)', 4, 5, 2.4], [-0.93, 'rgba(240,252,248,0.4)', 2.4, 4, 2], [-1.75, 'rgba(18,64,84,0.3)', 3, 5.5, 2.6]]) {
      for (const dy of [0, -H, H]) {
        ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineJoin = 'round';
        ctx.beginPath();
        for (let i = 0; i <= 64; i++) {
          const t = i / 64, px = t * W;
          const py = Y(yy) + dy + Math.sin(t * TAU * 2 + yy) * a1 + Math.sin(t * TAU * 5 + yy * 2) * a2;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    }
    speckle(ctx, W, H, rng, 1500, ['#ffffff', '#bfe0da', '#1f617c', '#4a9a88', '#c4d1ce'], 0.05, 0.18, 1.5, 3.8);
  }, { wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping, anisotropy: 8 });
}

function makeCapTexture() {
  const xMin = BW.xMin, xMax = BW.xMax, zMin = BW.capZMin, zMax = BW.capZMax;
  const W = 1024, H = 384;
  return canvasTexture(W, H, (ctx) => {
    const rng = mulberry32(9303);
    const X = (x) => ((x - xMin) / (xMax - xMin)) * W;
    const Z = (z) => ((z - zMin) / (zMax - zMin)) * H;  // canvas top = zMin (north)
    const k = W / (xMax - xMin) / 170;
    ctx.fillStyle = '#e2e6df';
    ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 26; i++) {
      softBlob(ctx, rng() * W, rng() * H, randRange(rng, 0.08, 0.28) * W, randRange(rng, 0.12, 0.4) * H,
        css(pick(rng, [COLORS.concreteLight, COLORS.concreteWarm, 0xeceee8, 0xd8e2de, 0xe8ece6])), randRange(rng, 0.25, 0.45), rng() * TAU, 0.3);
    }
    // slab cells
    const xJ = [xMin, 5.98, 7.28, 8.58, 9.78, xMax];
    const zJ = [zMin, -9.16, zMax];
    for (let i = 0; i < xJ.length - 1; i++) {
      for (let j = 0; j < zJ.length - 1; j++) {
        ctx.save();
        ctx.beginPath(); ctx.rect(X(xJ[i]), Z(zJ[j]), X(xJ[i + 1]) - X(xJ[i]), Z(zJ[j + 1]) - Z(zJ[j])); ctx.clip();
        ctx.globalAlpha = randRange(rng, 0.18, 0.4); ctx.fillStyle = css(pick(rng, SLAB_TONES)); ctx.fillRect(X(xJ[i]), Z(zJ[j]), X(xJ[i + 1]) - X(xJ[i]), Z(zJ[j + 1]) - Z(zJ[j]));
        ctx.globalAlpha = 1;
        const g = ctx.createLinearGradient(X(xJ[i]), Z(zJ[j]), X(xJ[i + 1]), Z(zJ[j + 1]));
        g.addColorStop(0, 'rgba(255,255,248,0.2)'); g.addColorStop(0.55, 'rgba(255,255,248,0)'); g.addColorStop(1, 'rgba(100,146,150,0.2)');
        ctx.fillStyle = g; ctx.fillRect(X(xJ[i]), Z(zJ[j]), X(xJ[i + 1]) - X(xJ[i]), Z(zJ[j + 1]) - Z(zJ[j]));
        for (let q = 0; q < 2; q++) softBlob(ctx, X(randRange(rng, xJ[i], xJ[i + 1])), Z(randRange(rng, zJ[j], zJ[j + 1])), randRange(rng, 0.2, 0.5) * (X(xJ[i + 1]) - X(xJ[i])), randRange(rng, 0.3, 0.6) * (Z(zJ[j + 1]) - Z(zJ[j])), css(pick(rng, SLAB_TONES)), randRange(rng, 0.22, 0.4), rng() * TAU, 0.3);
        ctx.restore();
      }
    }
    // seams
    for (let i = 1; i < xJ.length - 1; i++) {
      const px = X(xJ[i]);
      ctx.strokeStyle = 'rgba(36,80,94,0.58)'; ctx.lineWidth = 3 * k; wobblyLine(ctx, px, 0, px, H, rng, 2.4 * k, 12); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,250,0.4)'; ctx.lineWidth = 2 * k; wobblyLine(ctx, px + 4 * k, 0, px + 4 * k, H, rng, 2.4 * k, 12); ctx.stroke();
    }
    {
      const py = Z(zJ[1]);
      ctx.strokeStyle = 'rgba(36,80,94,0.52)'; ctx.lineWidth = 2.8 * k; wobblyLine(ctx, 0, py, W, py, rng, 2.4 * k, 22); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,250,0.36)'; ctx.lineWidth = 1.8 * k; wobblyLine(ctx, 0, py + 4 * k, W, py + 4 * k, rng, 2.4 * k, 22); ctx.stroke();
    }
    // weathered / chipped long edges (north & south rims)
    for (let i = 0; i < 46; i++) {
      const edge = i % 2;
      const x = rng() * W, y = edge ? H - randRange(rng, 1, 15) * k : randRange(rng, 1, 15) * k;
      roughBlob(ctx, x, y, randRange(rng, 8, 30) * k, randRange(rng, 3, 9) * k, rng, rng() < 0.55 ? '#f3f5ee' : '#a9c2c0', 0.55, rng() * 0.4, 0.4, 8);
    }
    // salt / damp blotches, heavier at the west root & near edges
    softBlob(ctx, X(5.15), Z(-9.0), 0.9 * k * 170, 1.0 * k * 170, '#8fb5b5', 0.34, 0, 0.4);
    for (let i = 0; i < 12; i++) softBlob(ctx, rng() * W, rng() < 0.5 ? randRange(rng, 0, 30) * k : H - randRange(rng, 0, 30) * k, randRange(rng, 30, 80) * k, randRange(rng, 14, 30) * k, '#8ab1b2', randRange(rng, 0.2, 0.34), rng() * TAU, 0.35);
    // faded yellow edge lines
    ctx.save();
    ctx.strokeStyle = '#ffd348'; ctx.lineWidth = 0.07 * (W / (xMax - xMin)); ctx.globalAlpha = 0.52; ctx.setLineDash([52, 12, 30, 10]);
    ctx.beginPath(); ctx.moveTo(X(5.3), Z(zMax - 0.26)); ctx.lineTo(X(10.5), Z(zMax - 0.26)); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(X(5.3), Z(zMin + 0.22)); ctx.lineTo(X(10.42), Z(zMin + 0.22)); ctx.stroke();
    ctx.restore();
    for (let i = 0; i < 80; i++) {
      ctx.globalAlpha = randRange(rng, 0.35, 0.8); ctx.fillStyle = pick(rng, WEAR_COLS);
      const top = rng() < 0.5;
      ctx.fillRect(rng() * W, top ? Z(zMin + 0.22) + (rng() - 0.5) * 14 : Z(zMax - 0.26) + (rng() - 0.5) * 14, randRange(rng, 3, 11), randRange(rng, 2, 7));
    }
    ctx.globalAlpha = 1;
    // stencil T-2
    paintStencilText(ctx, { X, Z, ppm: W / (xMax - xMin) }, 'T-2', 6.25, -9.58, 0.44, rng, 0.62);
    // cracks + grain
    drawCrack(ctx, rng, X(7.75), Z(-8.35), 1.15 * k * 170, 2.2, 'rgba(38,80,94,0.46)', 1.8 * k);
    drawCrack(ctx, rng, X(6.35), Z(-9.1), 0.85 * k * 170, 0.6, 'rgba(38,80,94,0.42)', 1.6 * k);
    speckle(ctx, W, H, rng, 2400, ['#ffffff', '#c2d0cd', '#9fb8b7', '#f2f3ea', '#6f989e'], 0.05, 0.2, 1.2 * k, 3.6 * k);
  }, { anisotropy: 8 });
}

function buildBreakwater() {
  const g = new THREE.Group();
  g.name = 'breakwater';
  const rng = mulberry32(9404);

  // --- rubble body (sides textured, down to the seabed) --------------------
  const bw = BW.bodyXMax - BW.xMin, bh = BW.bodyTop - BW.bodyBottom, bd = BW.bodyZMax - BW.bodyZMin;
  const rubbleTex = makeRubbleTexture();
  const mkSide = (rep) => {
    const t = rubbleTex.clone();
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping;
    t.repeat.set(rep, 1); t.needsUpdate = true;
    return toon(0xffffff, { map: t });
  };
  const sideLong = mkSide(3.85), sideEnd = mkSide(1.42);
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(bw, bh, bd),
    [sideEnd, sideEnd, toon(COLORS.concreteShade), toon(0x28505e), sideLong, sideLong]
  );
  body.position.set((BW.xMin + BW.bodyXMax) / 2, (BW.bodyTop + BW.bodyBottom) / 2, (BW.bodyZMin + BW.bodyZMax) / 2);
  body.receiveShadow = true;
  body.name = 'breakwater-body';
  g.add(body);

  // --- pale concrete cap slab -------------------------------------------------
  const capW = BW.xMax - BW.xMin, capD = BW.capZMax - BW.capZMin;
  const capCx = (BW.xMin + BW.xMax) / 2, capCz = (BW.capZMin + BW.capZMax) / 2;
  const cap = rbox(capW, 0.12, capD, toon(COLORS.concreteLight), {
    radius: 0.04, radiusSegments: 3, pos: [capCx, BW.topY - 0.062, capCz], cast: true, receive: true,
  });
  addEdges(cap, { threshold: 14, color: EDGE, opacity: 0.5 });
  cap.name = 'breakwater-cap';
  g.add(cap);
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(capW - 0.01, capD - 0.01), toon(0xffffff, { map: makeCapTexture() }));
  deck.rotation.x = -Math.PI / 2;
  deck.position.set(capCx, BW.topY + 0.0012, capCz);
  deck.receiveShadow = true;
  deck.name = 'breakwater-deck';
  g.add(deck);

  // --- rough armor blocks along both flanks + around the head --------------
  const blocks = [];
  const DRY = [COLORS.concrete, COLORS.concreteLight, COLORS.concreteWarm, 0xd9e0db, 0xe6e8e0, 0xcfdad6];
  const MID = [0xa9c5c2, 0x93b8b6, 0xb6cec9, 0x86aeae, 0xc2d4cf];
  const WETS = [0x6f9ea4, 0x5d8e98, 0x7ba8a9, 0x4f838f];
  for (const side of [1, -1]) {
    for (let row = 0; row < 2; row++) {
      let x = 5.18;
      while (x < 10.86) {
        const w = randRange(rng, 0.48, 0.82);
        const h = row === 0 ? randRange(rng, 0.26, 0.38) : randRange(rng, 0.3, 0.42);
        const d = row === 0 ? randRange(rng, 0.34, 0.44) : randRange(rng, 0.36, 0.48);
        const zc = side > 0
          ? (row === 0 ? BW.capZMax + 0.19 : BW.capZMax + 0.36)
          : (row === 0 ? BW.capZMin - 0.19 : BW.capZMin - 0.36);
        const yc = row === 0 ? randRange(rng, -0.17, -0.1) : randRange(rng, -0.47, -0.31);
        const color = row === 0 ? pick(rng, rng() < 0.7 ? DRY : MID) : pick(rng, rng() < 0.4 ? MID : WETS);
        blocks.push({
          x: x + w / 2, y: yc, z: zc + randRange(rng, -0.02, 0.02),
          w, h, d, color,
          ry: (rng() - 0.5) * 0.26, rz: (rng() - 0.5) * 0.14, rx: (rng() - 0.5) * 0.1,
        });
        x += w * randRange(rng, 0.8, 0.92);
      }
    }
  }
  // head blocks wrapping the far end (outside the lighthouse footprint)
  const head = [
    [10.86, -0.05, -10.36, 0.48, 0.38, 0.56, COLORS.concrete],
    [10.88, 0.0, -9.98, 0.42, 0.34, 0.44, COLORS.concreteLight],
    [10.84, 0.02, -9.25, 0.44, 0.36, 0.48, 0xdfe5df],
    [10.86, -0.02, -8.86, 0.46, 0.38, 0.48, COLORS.concreteWarm],
    [10.84, -0.07, -8.4, 0.48, 0.4, 0.5, COLORS.stone],
    [10.88, -0.38, -9.62, 0.5, 0.4, 0.5, 0x9bbcb9],
    [10.9, -0.42, -9.05, 0.5, 0.4, 0.52, 0x7ba8a9],
    [10.9, -0.44, -10.1, 0.48, 0.4, 0.5, 0x88afae],
  ];
  for (const [x, y, z, w, h, d, color] of head) {
    blocks.push({ x, y, z, w, h, d, color, ry: (rng() - 0.5) * 0.3, rz: (rng() - 0.5) * 0.14, rx: (rng() - 0.5) * 0.12 });
  }
  g.add(batchBlocks(blocks, { name: 'breakwater-armor', threshold: 40, edgeOpacity: 0.5, cast: true, receive: true }));
  return g;
}

// ---------------------------------------------------------------------------
// 8. Tetrapods (4-legged concrete armor units)
// ---------------------------------------------------------------------------
let _tetraAssets = null;
function getTetrapodAssets() {
  if (_tetraAssets) return _tetraAssets;
  const dirs = [
    new THREE.Vector3(1, 1, 1), new THREE.Vector3(1, -1, -1),
    new THREE.Vector3(-1, 1, -1), new THREE.Vector3(-1, -1, 1),
  ].map((v) => v.normalize());
  const paint = (geo, fn) => {
    const pos = geo.attributes.position;
    const arr = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const s = clamp(fn(pos.getX(i), pos.getY(i), pos.getZ(i)), 0.7, 1.05);
      arr[i * 3] = s; arr[i * 3 + 1] = s; arr[i * 3 + 2] = s;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    return geo;
  };
  const parts = [];
  // central hub
  const hub = new THREE.SphereGeometry(0.4, 12, 8);
  paint(hub, (x, y) => 0.86 + 0.08 * (y / 0.8 + 0.5));
  parts.push(hub);
  const UP = new THREE.Vector3(0, 1, 0);
  for (const dir of dirs) {
    const q = new THREE.Quaternion().setFromUnitVectors(UP, dir);
    // tapered arm (open-ended; hub & tip caps are handled by neighbours)
    const arm = new THREE.CylinderGeometry(0.2, 0.3, 0.82, 12, 1, true);
    arm.translate(0, 0.51, 0);                // spans y 0.10 .. 0.92
    paint(arm, (x, y) => lerp(0.82, 0.99, clamp((y - 0.1) / 0.82, 0, 1)) * (0.92 + 0.1 * smoothstep(-0.4, 1.0, y)));
    arm.applyQuaternion(q);
    parts.push(arm);
    // bevelled flat foot / tip
    const tip = new THREE.CylinderGeometry(0.135, 0.2, 0.08, 12, 1, false);
    tip.translate(0, 0.96, 0);                // spans 0.92 .. 1.0
    paint(tip, () => 1.0);
    tip.applyQuaternion(q);
    parts.push(tip);
  }
  const geo = mergeGeometries(parts, false);
  geo.computeBoundingSphere();
  const edges = new THREE.EdgesGeometry(geo, 40);
  const dryMat = toon(0xeceee6, { vertexColors: true });
  const wetMat = toon(0x9dbdb7, { vertexColors: true });
  _tetraAssets = { geo, edges, dryMat, wetMat };
  return _tetraAssets;
}

function makeTetrapod(x, y, z, scale, yaw, rx, rz, dry) {
  const A = getTetrapodAssets();
  const g = new THREE.Group();
  g.name = 'tetrapod';
  const mesh = new THREE.Mesh(A.geo, dry ? A.dryMat : A.wetMat);
  mesh.castShadow = dry;
  mesh.receiveShadow = true;
  mesh.scale.setScalar(scale);
  mesh.rotation.set(rx, yaw, rz, 'YXZ');
  const lines = new THREE.LineSegments(A.edges, edgeMaterial(COLORS.ink, 0.66));
  lines.userData.isEdgeLine = true;
  lines.raycast = () => {};
  lines.renderOrder = 1;
  mesh.add(lines);
  outlineHull(mesh, { scale: 1.018, color: COLORS.ink });
  g.add(mesh);
  g.position.set(x, y, z);
  return g;
}

// Per-cluster member layout relative to the cluster anchor (dx, dy, dz, yaw, rx, rz, scale, dry).
// The anchor y in TETRA_CLUSTERS is the mid-pile height: roots reach the seabed, top arms break the surface.
const TETRA_LAYOUT = {
  corner: [
    [-0.12, 0.62, -0.12, 0.6, 0.22, -0.18, 1.0, true],
    [-0.78, 0.0, -0.42, 2.4, -0.2, 0.25, 0.95, true],
    [0.42, -0.06, -0.55, 4.1, 0.3, 0.2, 0.95, true],
    [-0.48, -0.62, 0.3, 1.1, 0.15, -0.3, 0.94, true],
    [0.36, -1.08, 0.3, 3.3, -0.2, 0.15, 0.98, false],
    [-0.85, -1.95, -0.15, 5.0, 0.25, 0.2, 1.08, false],
  ],
  breakwaterSouth: [
    [-0.12, 0.62, 0.12, 0.5, 0.2, -0.15, 1.0, true],
    [0.52, -0.1, 0.22, 2.6, -0.25, 0.2, 1.0, false],
    [-0.28, -0.95, 0.14, 4.3, 0.15, 0.2, 1.0, false],
  ],
  breakwaterNorth: [
    [-0.1, 0.64, 0.0, 1.3, 0.22, 0.12, 1.0, true],
    [0.52, -0.12, -0.06, 3.0, -0.2, 0.25, 1.0, false],
    [-0.58, -0.8, 0.04, 5.1, 0.18, -0.2, 1.08, false],
  ],
  cornerBay: [
    [-0.1, 0.74, 0.03, 0.9, 0.2, -0.2, 1.0, true],
    [0.02, -0.35, -0.07, 3.4, -0.2, 0.15, 0.98, false],
    [-0.25, -1.7, 0.1, 2.2, 0.1, 0.15, 0.95, false],
  ],
};

function buildTetrapods() {
  const g = new THREE.Group();
  g.name = 'tetrapods';
  for (const cl of TETRA_CLUSTERS) {
    const members = TETRA_LAYOUT[cl.name];
    if (!members) continue;
    const R = cl.size * 0.70;                 // base geometry tip radius is 1.0
    for (const [dx, dy, dz, yaw, rx, rz, s, dry] of members) {
      g.add(makeTetrapod(cl.x + dx, cl.y + dy, cl.z + dz, R * s, yaw, rx, rz, dry));
    }
  }
  // extra armor framing the breakwater head
  const HR = 1.28 * 0.70;
  g.add(makeTetrapod(10.95, -1.58, -8.52, HR, 1.7, 0.25, 0.1, true));
  g.add(makeTetrapod(11.02, -2.35, -10.02, HR, 4.4, -0.2, 0.2, false));
  g.add(makeTetrapod(10.86, -3.0, -8.55, HR * 1.05, 2.9, 0.15, -0.1, false));
  return g;
}

// ---------------------------------------------------------------------------
// 9. Animated seaweed ribbons on the harbor walls, breakwater & platform
// ---------------------------------------------------------------------------
const WALL_WEEDS = {
  left: [
    [7.9, -0.8, 0.62], [5.95, -0.86, 0.5], [2.35, -0.8, 0.62], [0.95, -0.9, 0.45], [-1.35, -0.84, 0.55], [-4.1, -0.82, 0.5],
    [8.1, -1.45, 0.95], [7.25, -1.7, 1.1], [6.55, -1.35, 0.8], [5.15, -1.55, 1.2], [4.3, -2.0, 0.9], [3.75, -1.38, 0.85],
    [2.9, -1.6, 1.15], [1.55, -1.42, 0.9], [0.6, -1.8, 1.0], [-0.45, -1.5, 1.2], [-1.95, -1.36, 0.85], [-2.75, -1.72, 1.1],
    [-3.2, -1.4, 0.8], [-4.45, -1.55, 1.15], [-5.15, -1.4, 0.95], [-5.55, -2.1, 0.8],
    [6.9, -2.42, 0.75], [4.72, -1.48, 0.78], [1.9, -2.2, 0.82], [-0.95, -2.32, 0.78], [-3.55, -2.05, 0.86], [-5.35, -1.82, 0.72],
  ],
  back: [
    [-0.55, -0.82, 0.55], [1.05, -0.86, 0.5], [2.75, -0.82, 0.62], [3.68, -0.88, 0.5], [4.55, -0.8, 0.58],
    [-0.7, -1.45, 0.9], [0.15, -1.65, 1.05], [0.85, -1.36, 0.8], [1.75, -1.55, 1.15], [2.55, -1.85, 0.95],
    [3.45, -1.4, 1.1], [4.05, -1.6, 0.9], [4.8, -1.42, 1.0],
    [2.2, -1.38, 0.72], [-0.25, -2.2, 0.78], [3.9, -2.2, 0.72],
  ],
  east: [
    [-6.25, -0.84, 0.55], [-11.45, -0.82, 0.5], [-11.78, -0.9, 0.45],
    [-6.05, -1.5, 0.95], [-6.65, -1.8, 1.0], [-7.35, -1.4, 0.8], [-10.75, -1.4, 0.95], [-11.25, -1.7, 1.1], [-11.8, -1.45, 0.85],
  ],
};

function buildSeaweed() {
  const g = new THREE.Group();
  g.name = 'seaweed';
  const strips = [];
  const matCache = new Map();
  const getMat = (color) => {
    if (!matCache.has(color)) matCache.set(color, toon(color, { side: THREE.DoubleSide }));
    return matCache.get(color);
  };
  const rng = mulberry32(9901);
  const ABOVE_COLS = [0x5fae84, COLORS.seaweed, 0x4f9f7c, 0x68b58d];
  const BELOW_COLS = [COLORS.seaweed, COLORS.seaweedDark, 0x3f8a70, 0x357f74, 0x59a17e, 0x2f7568];

  const addStrip = (x, y, z, rotY, len, w, color) => {
    const seg = 6;
    const geo = new THREE.PlaneGeometry(w, len, 1, seg);
    geo.translate(0, -len / 2, 0);
    const mesh = new THREE.Mesh(geo, getMat(color));
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.name = 'weed-strip';
    g.add(mesh);
    strips.push({
      geo, len, base: Float32Array.from(geo.attributes.position.array),
      phase: rng() * TAU, speed: randRange(rng, 0.85, 1.5), amp: len * randRange(rng, 0.15, 0.24),
    });
  };

  // harbor walls
  for (const spec of HARBOR_WALLS) {
    const list = WALL_WEEDS[spec.key] || [];
    for (const [c, y, len] of list) {
      const u = (c - spec.uRef) * spec.uSign;
      const rel = reliefAt(spec.rows, u, y);
      const [px, py, pz] = wallPoint(spec, u, y, rel + 0.03);
      const above = y > -1.05;
      const color = pick(rng, above ? ABOVE_COLS : BELOW_COLS);
      addStrip(px, py, pz, spec.rotY, len, randRange(rng, 0.085, 0.14), color);
    }
  }
  // breakwater flanks & head (emerge from beneath the armor blocks)
  const free = [
    // south flank (+Z facing)
    [5.75, -1.36, -7.73, 0, 0.8], [7.05, -1.5, -7.72, 0, 0.95], [8.5, -1.38, -7.74, 0, 0.8], [9.95, -1.52, -7.73, 0, 0.9], [10.38, -1.34, -7.74, 0, 0.7],
    // north flank (-Z facing)
    [6.6, -1.42, -10.31, Math.PI, 0.85], [7.9, -1.55, -10.3, Math.PI, 0.9], [9.55, -1.4, -10.32, Math.PI, 0.8], [10.4, -1.5, -10.31, Math.PI, 0.85],
    // head (+X facing)
    [10.99, -1.45, -8.72, Math.PI / 2, 0.8], [11.0, -1.56, -9.7, Math.PI / 2, 0.9], [10.99, -1.42, -10.28, Math.PI / 2, 0.75],
    // platform piers
    [1.1, -1.48, 8.69, Math.PI / 2, 0.65], [1.1, -1.5, 9.71, Math.PI / 2, 0.7], [0.26, -1.46, 8.845, 0, 0.6],
    // steps side skirt (+Z facing)
    [-0.95, -1.36, 9.975, 0, 0.6], [-0.48, -1.42, 9.975, 0, 0.55],
  ];
  for (const [x, y, z, rotY, len] of free) {
    addStrip(x, y, z, rotY, len, randRange(rng, 0.08, 0.135), pick(rng, rng() < 0.25 ? ABOVE_COLS : BELOW_COLS));
  }

  // gentle ribbon sway
  onUpdate((t) => {
    for (let s = 0; s < strips.length; s++) {
      const st = strips[s];
      const arr = st.geo.attributes.position.array, base = st.base;
      const L = st.len, amp = st.amp, ph = st.phase, sp = st.speed;
      for (let i = 0; i < arr.length; i += 3) {
        const bx = base[i], by = base[i + 1];
        const k = clamp(-by / L, 0, 1);       // 0 at the attached top, 1 at the tip
        const bend = k * k;
        const w1 = Math.sin(t * sp + ph + k * 2.3);
        const w2 = Math.sin(t * sp * 0.57 + ph * 1.6 + k * 4.4);
        const sway = Math.max(0.015 * k, (w1 * 0.62 + w2 * 0.25 + 0.36) * amp * bend + 0.03 * k);
        const taper = (0.38 + 0.62 * Math.sin(Math.min(1, k * 4.0) * Math.PI * 0.5)) * (1 - 0.9 * Math.pow(k, 1.15));
        arr[i] = bx * taper + Math.sin(k * 3.3 + ph) * 0.065 * k + Math.sin(t * sp * 0.7 + ph + k * 3.0) * 0.028 * bend;
        arr[i + 1] = by + sway * 0.1;
        arr[i + 2] = sway;
      }
      st.geo.attributes.position.needsUpdate = true;
    }
  });
  return g;
}

// ---------------------------------------------------------------------------
// Public factory
// ---------------------------------------------------------------------------
export function createFoundation() {
  const root = new THREE.Group();
  root.name = 'foundation';

  root.add(buildCore());
  root.add(buildPlinth());
  root.add(buildTopSurfaces());
  root.add(buildDrains());
  root.add(buildCurbs());
  root.add(buildCutaway());
  root.add(buildLadder(-2.6, QUAY_LEFT.zMax, 0, 0.24, -2.55)); // cutaway-face ladder
  root.add(buildHarborWalls());
  root.add(buildBarnacles());
  root.add(buildOuterFaces());
  root.add(buildStepsAndPlatform());
  root.add(buildSlipway());
  root.add(buildBreakwater());
  root.add(buildTetrapods());
  root.add(buildSeaweed());
  return root;
}
