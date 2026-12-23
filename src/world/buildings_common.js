// 潮見港 · buildings_common.js
// Shared helpers for the harbor architecture module (warehouse, waiting room,
// vending machine, lamp posts + wires). Owned by buildings.js.
import * as THREE from 'three';
import { COLORS } from '../core/constants.js';
import {
  toon, emissive, glass, box, rbox, cyl, sphere, torus, cone, lathe, plane,
  canvasTexture, addEdges, outlineHull, tube, lerp, roundedRect2D,
  mulberry32, randRange, pick, TAU, FONT_JP, FONT_SERIF, FONT_HAND, FONT_LATIN,
} from '../core/utils.js';

export { THREE };
export { toon, emissive, glass, box, rbox, cyl, sphere, torus, cone, lathe, plane, canvasTexture, addEdges, outlineHull, tube, lerp, roundedRect2D, mulberry32, randRange, pick, TAU, FONT_JP, FONT_SERIF, FONT_HAND, FONT_LATIN };

const INK = COLORS.ink;

// ---------------------------------------------------------------------------
// Mesh convenience wrappers (absolute local coordinates, edges on by default)
// ---------------------------------------------------------------------------
export function ebox(parent, w, h, d, mat, x, y, z, o = {}) {
  return box(w, h, d, mat, {
    pos: [x, y, z],
    rot: o.rot,
    parent,
    edge: o.edge === false ? false : { color: o.edgeColor ?? INK, opacity: o.edgeOpacity ?? 0.46, threshold: o.edgeThreshold ?? 26 },
    cast: o.cast === true,
    receive: o.receive !== false,
    name: o.name,
  });
}

export function erbox(parent, w, h, d, mat, x, y, z, o = {}) {
  return rbox(w, h, d, mat, {
    pos: [x, y, z],
    rot: o.rot,
    parent,
    radius: o.radius ?? 0.045,
    radiusSegments: o.radiusSegments ?? 2,
    edge: o.edge === false ? false : { color: o.edgeColor ?? INK, opacity: o.edgeOpacity ?? 0.42, threshold: o.edgeThreshold ?? 34 },
    cast: o.cast === true,
    receive: o.receive !== false,
    name: o.name,
  });
}

export function ecyl(parent, rTop, rBot, h, mat, x, y, z, o = {}) {
  return cyl(rTop, rBot, h, mat, {
    pos: [x, y, z],
    rot: o.rot,
    parent,
    segments: o.segments ?? 14,
    heightSegments: o.heightSegments ?? 1,
    openEnded: o.openEnded ?? false,
    edge: o.edge === true ? { color: o.edgeColor ?? INK, opacity: o.edgeOpacity ?? 0.36, threshold: o.edgeThreshold ?? 40 } : false,
    cast: o.cast === true,
    receive: o.receive !== false,
    name: o.name,
  });
}

export function esphere(parent, r, mat, x, y, z, o = {}) {
  return sphere(r, mat, {
    pos: [x, y, z], parent, ws: o.ws ?? 14, hs: o.hs ?? 10,
    scale: o.scale, rot: o.rot, cast: o.cast === true, receive: o.receive !== false, edge: o.edge ?? false,
    name: o.name,
  });
}

export function etorus(parent, R, r, mat, x, y, z, o = {}) {
  return torus(R, r, mat, {
    pos: [x, y, z], rot: o.rot, parent, rs: o.rs ?? 7, ts: o.ts ?? 22, arc: o.arc ?? TAU,
    scale: o.scale, cast: o.cast === true, receive: o.receive !== false, name: o.name,
  });
}

/** Textured sign / poster plate. Faces +Z by default (ry=0), +X with ry=PI/2. */
export function plate(parent, tex, w, h, x, y, z, ry = 0, o = {}) {
  const transparent = o.transparent ?? false;
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent,
    alphaTest: transparent ? (o.alphaTest ?? 0.02) : 0,
    depthWrite: o.depthWrite ?? !transparent,
    toneMapped: o.toneMapped ?? false,
    side: o.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    opacity: o.opacity ?? 1,
    blending: o.blending ?? THREE.NormalBlending,
    color: o.color ?? 0xffffff,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z);
  m.rotation.set(o.rx ?? 0, ry, o.rz ?? 0, 'YXZ');
  if (o.renderOrder != null) m.renderOrder = o.renderOrder;
  if (o.name) m.name = o.name;
  parent.add(m);
  return m;
}

/** Transparent decal (rust streaks, glass glints, wet sheen). */
export function decal(parent, tex, w, h, x, y, z, ry = 0, o = {}) {
  return plate(parent, tex, w, h, x, y, z, ry, {
    transparent: true,
    depthWrite: false,
    opacity: o.opacity ?? 1,
    rx: o.rx ?? 0,
    rz: o.rz ?? 0,
    renderOrder: o.renderOrder ?? 2,
    doubleSide: o.doubleSide ?? false,
    blending: o.blending ?? THREE.NormalBlending,
    toneMapped: o.toneMapped ?? true,
    name: o.name,
  });
}

// ---------------------------------------------------------------------------
// Procedural textures (canvas)
// ---------------------------------------------------------------------------
export function cloneTex(tex, rx = 1, ry = 1) {
  const t = tex.clone();
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.needsUpdate = true;
  return t;
}

/** Toon material tinted by a repeating canvas texture. */
export function mapMat(tex, rx = 1, ry = 1, opts = {}) {
  return toon(opts.color ?? 0xffffff, { ...opts, color: opts.color ?? 0xffffff, map: cloneTex(tex, rx, ry) });
}

/** Corrugated sheet texture. Ribs run vertically unless horizontal=true. */
export function corrugatedTex(base, light, shade, ribs = 8, horizontal = false) {
  return canvasTexture(128, 128, (ctx, W, H) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, W, H);
    const period = 128 / ribs;
    for (let i = 0; i < ribs; i++) {
      const a = i * period;
      const g = horizontal ? ctx.createLinearGradient(0, a, 0, a + period) : ctx.createLinearGradient(a, 0, a + period, 0);
      g.addColorStop(0, light);
      g.addColorStop(0.3, base);
      g.addColorStop(0.62, shade);
      g.addColorStop(0.84, base);
      g.addColorStop(1, light);
      ctx.fillStyle = g;
      if (horizontal) ctx.fillRect(0, a, W, period + 0.7);
      else ctx.fillRect(a, 0, period + 0.7, H);
    }
  }, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
}

/** Horizontal lap siding texture: `boards` boards per tile (tile is ~1m when UVs are metric). */
export function sidingTex(base, light, shade, boards = 4) {
  return canvasTexture(64, 64, (ctx, W, H) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, W, H);
    const bh = H / boards;
    for (let i = 0; i < boards; i++) {
      const y = i * bh;
      const g = ctx.createLinearGradient(0, y, 0, y + bh);
      g.addColorStop(0, light);
      g.addColorStop(0.72, base);
      g.addColorStop(0.93, shade);
      g.addColorStop(1, shade);
      ctx.fillStyle = g;
      ctx.fillRect(0, y, W, bh);
    }
    // faint vertical weathering
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = 'rgba(120,140,135,0.05)';
      ctx.fillRect((i * 23 + 7) % W, 0, 2, H);
    }
  }, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
}

/** Vertical beadboard / plank texture (teal wainscot). */
export function beadboardTex(base, light, dark, beads = 8) {
  return canvasTexture(128, 64, (ctx, W, H) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, W, H);
    const bw = W / beads;
    for (let i = 0; i < beads; i++) {
      const x = i * bw;
      const g = ctx.createLinearGradient(x, 0, x + bw, 0);
      g.addColorStop(0, dark);
      g.addColorStop(0.14, light);
      g.addColorStop(0.45, base);
      g.addColorStop(0.86, base);
      g.addColorStop(1, dark);
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, bw + 0.5, H);
    }
  }, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
}

/** Wood plank texture (vertical boards along canvas x). */
export function plankTex(base, light, dark, planks = 8, seed = 7) {
  const rng = mulberry32(seed);
  return canvasTexture(128, 128, (ctx, W, H) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, W, H);
    const pw = W / planks;
    for (let i = 0; i < planks; i++) {
      const x = i * pw;
      ctx.fillStyle = rng() > 0.5 ? light : base;
      ctx.globalAlpha = 0.35 + rng() * 0.3;
      ctx.fillRect(x, 0, pw, H);
      ctx.globalAlpha = 1;
      ctx.fillStyle = dark;
      ctx.fillRect(x, 0, 1.5, H);
      ctx.fillStyle = light;
      ctx.fillRect(x + 1.5, 0, 1, H);
      // grain dashes
      ctx.strokeStyle = 'rgba(110,78,52,0.18)';
      ctx.lineWidth = 1;
      for (let k = 0; k < 3; k++) {
        const gx = x + 3 + rng() * (pw - 6);
        const gy = rng() * H;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx + (rng() - 0.5) * 3, gy + 14 + rng() * 26);
        ctx.stroke();
      }
    }
  }, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
}

/** Soft licence-plate-less lightbox / paper grain noise overlay drawn on a canvas. */
export function addPaperGrain(ctx, W, H, rng, amount = 0.05, tint = '120,100,70') {
  const n = Math.floor((W * H) / 420);
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = `rgba(${tint},${amount * (0.4 + rng())})`;
    ctx.fillRect(rng() * W, rng() * H, 1 + rng() * 2.5, 1 + rng() * 2.5);
  }
}

/** Draw rounded background + optional border, returns nothing. */
export function bgBox(ctx, x, y, w, h, r, fill, stroke = null, lw = 4) {
  roundedRect2D(ctx, x, y, w, h, r);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

// ---------------------------------------------------------------------------
// Glow sprites & particle sprites
// ---------------------------------------------------------------------------
let _glowTex = null;
export function glowTex() {
  if (_glowTex) return _glowTex;
  _glowTex = canvasTexture(128, 128, (ctx, W, H) => {
    const g = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2);
    g.addColorStop(0, 'rgba(255,248,224,1)');
    g.addColorStop(0.22, 'rgba(255,236,184,0.72)');
    g.addColorStop(0.52, 'rgba(255,216,146,0.24)');
    g.addColorStop(1, 'rgba(255,206,130,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  });
  return _glowTex;
}

export function glowSprite(parent, x, y, z, size = 1.0, opacity = 0.42, color = 0xffffff) {
  const mat = new THREE.SpriteMaterial({
    map: glowTex(), color, transparent: true, opacity,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  const s = new THREE.Sprite(mat);
  s.position.set(x, y, z);
  s.scale.set(size, size, 1);
  s.renderOrder = 8;
  parent.add(s);
  return s;
}

let _dotTex = null;
export function dotTex() {
  if (_dotTex) return _dotTex;
  _dotTex = canvasTexture(32, 32, (ctx, W, H) => {
    const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,250,232,1)');
    g.addColorStop(0.4, 'rgba(255,238,196,0.7)');
    g.addColorStop(1, 'rgba(255,230,180,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  });
  return _dotTex;
}

let _sparkTex = null;
export function sparkTex() {
  if (_sparkTex) return _sparkTex;
  _sparkTex = canvasTexture(64, 64, (ctx, W, H) => {
    ctx.clearRect(0, 0, W, H);
    const c = 32;
    const g = ctx.createRadialGradient(c, c, 0, c, c, 22);
    g.addColorStop(0, 'rgba(255,255,250,1)');
    g.addColorStop(0.3, 'rgba(220,250,255,0.7)');
    g.addColorStop(1, 'rgba(200,240,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(c, c, 22, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    // 4-point star
    ctx.beginPath();
    ctx.moveTo(c, 2); ctx.quadraticCurveTo(c + 3, c - 3, 62, c);
    ctx.quadraticCurveTo(c + 3, c + 3, c, 62);
    ctx.quadraticCurveTo(c - 3, c + 3, 2, c);
    ctx.quadraticCurveTo(c - 3, c - 3, c, 2);
    ctx.fill();
  });
  return _sparkTex;
}

/** Additive star sprite (for ice glints / wet sparkles). Caller animates. */
export function sparkSprite(parent, x, y, z, size = 0.2, opacity = 0.9) {
  const mat = new THREE.SpriteMaterial({
    map: sparkTex(), color: 0xffffff, transparent: true, opacity,
    blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  const s = new THREE.Sprite(mat);
  s.position.set(x, y, z);
  s.scale.set(size, size, 1);
  s.renderOrder = 9;
  parent.add(s);
  return s;
}

/** Radial soft blob texture (puddles, wet sheen). */
export function blobTex(inner = 'rgba(232,252,252,0.85)', mid = 'rgba(190,236,240,0.45)', outer = 'rgba(160,220,230,0)') {
  return canvasTexture(256, 256, (ctx, W, H) => {
    ctx.clearRect(0, 0, W, H);
    const rng = mulberry32(991);
    // irregular puddle made from overlapping soft ellipses
    const blobs = [[128, 128, 96, 72], [86, 122, 58, 52], [172, 136, 62, 50], [120, 160, 66, 40], [150, 100, 44, 42]];
    for (const [bx, by, rx, ry] of blobs) {
      ctx.save();
      ctx.translate(bx, by);
      ctx.scale(1, ry / rx);
      const g = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
      g.addColorStop(0, mid);
      g.addColorStop(0.72, mid);
      g.addColorStop(1, outer);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
    // bright core highlight
    ctx.save();
    ctx.translate(112, 116);
    ctx.scale(1, 0.55);
    const g2 = ctx.createRadialGradient(0, 0, 2, 0, 0, 62);
    g2.addColorStop(0, inner);
    g2.addColorStop(0.6, 'rgba(230,250,250,0.28)');
    g2.addColorStop(1, 'rgba(230,250,250,0)');
    ctx.fillStyle = g2;
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, TAU);
    ctx.fill();
    ctx.restore();
    // tiny ripple streaks
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      const y = 110 + i * 14 + rng() * 5;
      ctx.moveTo(72 + i * 8, y);
      ctx.quadraticCurveTo(108, y - 6, 148 - i * 6, y + 2);
      ctx.stroke();
    }
  });
}

/** Rust / grime streak decal texture (transparent, drips from the top). */
export function streakTex(seed = 3, color = '150,86,58', count = 7, watery = false) {
  const rng = mulberry32(seed);
  return canvasTexture(128, 256, (ctx, W, H) => {
    ctx.clearRect(0, 0, W, H);
    for (let i = 0; i < count; i++) {
      const x = 10 + rng() * (W - 20);
      const len = 50 + rng() * 170;
      const wdt = 2 + rng() * 8;
      const a = 0.16 + rng() * 0.26;
      const g = ctx.createLinearGradient(0, 0, 0, len);
      g.addColorStop(0, `rgba(${watery ? '92,128,128' : color},${a})`);
      g.addColorStop(0.55, `rgba(${watery ? '92,128,128' : color},${a * 0.55})`);
      g.addColorStop(1, `rgba(${watery ? '92,128,128' : color},0)`);
      ctx.fillStyle = g;
      const top = watery ? 0 : rng() * 14;
      ctx.fillRect(x, top, wdt, len);
      // drip bead
      ctx.fillStyle = `rgba(${watery ? '92,128,128' : color},${a * 0.8})`;
      ctx.beginPath();
      ctx.arc(x + wdt / 2, top + len, wdt * 0.55, 0, TAU);
      ctx.fill();
    }
    // blotchy top stain
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = `rgba(${watery ? '92,128,128' : color},${0.06 + rng() * 0.08})`;
      ctx.beginPath();
      ctx.ellipse(rng() * W, rng() * 18, 14 + rng() * 22, 5 + rng() * 9, 0, 0, TAU);
      ctx.fill();
    }
  });
}

/** Glass highlight overlay: translucent diagonal bands + raindrop beads. */
export function glassGlintTex(seed = 11, drops = 26) {
  const rng = mulberry32(seed);
  return canvasTexture(512, 320, (ctx, W, H) => {
    ctx.clearRect(0, 0, W, H);
    // soft vertical gradient sheen (lighter at top)
    const gg = ctx.createLinearGradient(0, 0, 0, H);
    gg.addColorStop(0, 'rgba(255,255,255,0.20)');
    gg.addColorStop(0.45, 'rgba(255,255,255,0.03)');
    gg.addColorStop(1, 'rgba(210,245,248,0.10)');
    ctx.fillStyle = gg;
    ctx.fillRect(0, 0, W, H);
    // diagonal highlight bands
    const bands = [[-40, 0.32, 46, 'rgba(255,255,255,0.26)'], [40, 0.14, 20, 'rgba(255,255,255,0.20)'], [250, 0.22, 64, 'rgba(240,255,255,0.16)'], [330, 0.12, 22, 'rgba(255,255,255,0.18)']];
    for (const [x0, w01, wd, col] of bands) {
      const x = x0 < 0 ? x0 + W : x0;
      ctx.save();
      ctx.translate(x, 0);
      ctx.rotate(-0.32);
      ctx.fillStyle = col;
      ctx.fillRect(-W * 0.3, -H * 0.4, wd, H * 2.0);
      ctx.restore();
    }
    // raindrops & tiny trails
    for (let i = 0; i < drops; i++) {
      const x = 16 + rng() * (W - 32);
      const y = 14 + rng() * (H - 60);
      const r = 1.6 + rng() * 3.2;
      ctx.fillStyle = 'rgba(255,255,255,0.42)';
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 1.35, 0, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(120,170,180,0.28)';
      ctx.beginPath();
      ctx.ellipse(x + r * 0.25, y + r * 0.4, r * 0.7, r * 0.8, 0, 0, TAU);
      ctx.fill();
      if (rng() > 0.55) {
        const tl = 8 + rng() * 28;
        const g = ctx.createLinearGradient(0, y - tl, 0, y);
        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(1, 'rgba(255,255,255,0.22)');
        ctx.fillStyle = g;
        ctx.fillRect(x - r * 0.28, y - tl, r * 0.56, tl);
      }
    }
  });
}

/** Window / lightbox pane texture: rows x cols of glass panes with dark frames. */
export function panesTex(cols, rows, opts = {}) {
  const fw = opts.frame ?? '#3d7c82';
  const glowTop = opts.glowTop ?? '#f4fbf2';
  const glowBot = opts.glowBot ?? '#bfe6e8';
  const W = 64 * cols, H = 64 * rows;
  return canvasTexture(W, H, (ctx) => {
    ctx.fillStyle = fw;
    ctx.fillRect(0, 0, W, H);
    const pad = 7;
    const cw = W / cols, ch = H / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * cw + pad, y = r * ch + pad, w = cw - pad * 2, h = ch - pad * 2;
        const g = ctx.createLinearGradient(x, y, x + w * 0.4, y + h);
        g.addColorStop(0, glowTop);
        g.addColorStop(0.55, opts.glowMid ?? '#d8f2ee');
        g.addColorStop(1, glowBot);
        ctx.fillStyle = g;
        ctx.fillRect(x, y, w, h);
        // diagonal highlight
        ctx.fillStyle = 'rgba(255,255,255,0.42)';
        ctx.beginPath();
        ctx.moveTo(x + w * 0.1, y + 2);
        ctx.lineTo(x + w * 0.42, y + 2);
        ctx.lineTo(x + w * 0.16, y + h - 2);
        ctx.lineTo(x + 2, y + h - 2);
        ctx.lineTo(x + 2, y + h * 0.45);
        ctx.closePath();
        ctx.fill();
        // inner shade at bottom
        ctx.fillStyle = 'rgba(70,130,140,0.16)';
        ctx.fillRect(x, y + h - 5, w, 5);
      }
    }
  });
}

/** Simple bar/board drawing of an anchor (used on station signs). */
export function drawAnchor(ctx, cx, cy, s, color = '#2d7f86', lw = 7) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // ring
  ctx.beginPath();
  ctx.arc(cx, cy - s * 0.78, s * 0.2, 0, TAU);
  ctx.stroke();
  // shank
  ctx.beginPath();
  ctx.moveTo(cx, cy - s * 0.58);
  ctx.lineTo(cx, cy + s * 0.82);
  ctx.stroke();
  // stock
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.36, cy - s * 0.38);
  ctx.lineTo(cx + s * 0.36, cy - s * 0.38);
  ctx.stroke();
  // arms
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.62, cy + s * 0.32);
  ctx.quadraticCurveTo(cx - s * 0.5, cy + s * 0.86, cx, cy + s * 0.84);
  ctx.quadraticCurveTo(cx + s * 0.5, cy + s * 0.86, cx + s * 0.62, cy + s * 0.32);
  ctx.stroke();
  // flukes
  ctx.beginPath();
  ctx.moveTo(cx - s * 0.72, cy + s * 0.14);
  ctx.lineTo(cx - s * 0.62, cy + s * 0.36);
  ctx.lineTo(cx - s * 0.42, cy + s * 0.22);
  ctx.moveTo(cx + s * 0.72, cy + s * 0.14);
  ctx.lineTo(cx + s * 0.62, cy + s * 0.36);
  ctx.lineTo(cx + s * 0.42, cy + s * 0.22);
  ctx.stroke();
  ctx.restore();
}

/** Small wave motif (three curls). */
export function drawWaves(ctx, x, y, w, color = '#4fa9a6', lw = 5) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  const n = 3, seg = w / n;
  for (let row = 0; row < 2; row++) {
    const yy = y + row * lw * 2.4;
    ctx.beginPath();
    ctx.moveTo(x, yy);
    for (let i = 0; i < n; i++) {
      const sx = x + i * seg;
      ctx.quadraticCurveTo(sx + seg * 0.25, yy - lw * 2.2, sx + seg * 0.5, yy);
      ctx.quadraticCurveTo(sx + seg * 0.75, yy + lw * 2.2, sx + seg, yy);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/** Thin flat strap (rope / rubber band) mesh helper. */
export function ring(parent, R, r, mat, x, y, z, rot = [Math.PI / 2, 0, 0], o = {}) {
  return etorus(parent, R, r, mat, x, y, z, { rot, ts: o.ts ?? 24, rs: o.rs ?? 7 });
}

export { INK };
