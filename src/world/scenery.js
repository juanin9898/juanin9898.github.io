// 潮見港 · 太阳雨 — scenery module
// Hillside garden with village houses, breakwater lighthouse, and a pale distant horizon breakwater.
// Exports createScenery(): returns a THREE.Group (not auto-added to the scene).

import * as THREE from 'three';
import {
  COLORS, HILL, HOUSES, LIGHTHOUSE, BASE, ATMOS,
} from '../core/constants.js';
import {
  toon, glass, onUpdate, addEdges, outlineHull, canvasTexture, textPlate,
  group, mulberry32, randRange, clamp, lerp, smoothstep, TAU,
} from '../core/utils.js';

// ---------------------------------------------------------------------------
// Small local helpers (shared geometry, mesh placement, ink edges)
// ---------------------------------------------------------------------------
const _geo = new Map();
function cachedGeo(key, build) {
  let g = _geo.get(key);
  if (!g) { g = build(); _geo.set(key, g); }
  return g;
}

function scaleUV(geo, su, sv) {
  const uv = geo.attributes && geo.attributes.uv;
  if (uv) {
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
    uv.needsUpdate = true;
  }
  return geo;
}

function boxG(w, h, d) {
  return cachedGeo(`b|${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}`, () => new THREE.BoxGeometry(w, h, d));
}
function boxUV(w, h, d, su, sv) {
  return cachedGeo(`buv|${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}|${su.toFixed(3)}|${sv.toFixed(3)}`,
    () => scaleUV(new THREE.BoxGeometry(w, h, d), su, sv));
}
function cylG(rTop, rBot, h, seg = 14, open = false) {
  return cachedGeo(`c|${rTop.toFixed(3)}|${rBot.toFixed(3)}|${h.toFixed(3)}|${seg}|${open ? 1 : 0}`,
    () => new THREE.CylinderGeometry(rTop, rBot, h, seg, 1, open));
}
const ICO1 = new THREE.IcosahedronGeometry(1, 1);
const ICO0 = new THREE.IcosahedronGeometry(1, 0);

// Mesh placement helper. opts: {pos:[x,y,z], rot:[x,y,z], scale, cast, receive, name, parent, edge, edgeOpacity}
function mk(geo, mat, opts = {}) {
  const mesh = new THREE.Mesh(geo, mat);
  if (opts.pos) mesh.position.set(opts.pos[0], opts.pos[1], opts.pos[2]);
  if (opts.rot) mesh.rotation.set(opts.rot[0], opts.rot[1], opts.rot[2], opts.order || 'XYZ');
  if (opts.scale != null) {
    if (Array.isArray(opts.scale)) mesh.scale.set(opts.scale[0], opts.scale[1], opts.scale[2]);
    else mesh.scale.setScalar(opts.scale);
  }
  mesh.castShadow = opts.cast === true;
  mesh.receiveShadow = opts.receive !== false;
  if (opts.name) mesh.name = opts.name;
  if (opts.renderOrder != null) mesh.renderOrder = opts.renderOrder;
  if (opts.parent) opts.parent.add(mesh);
  if (opts.edge) addEdges(mesh, { threshold: opts.edgeThreshold ?? 32, opacity: opts.edgeOpacity ?? 0.55, color: opts.edgeColor ?? COLORS.ink });
  return mesh;
}

function bx(parent, w, h, d, mat, x, y, z, opts = {}) {
  return mk(boxG(w, h, d), mat, { parent, pos: [x, y, z], ...opts });
}
function edge(mesh, opacity = 0.5, threshold = 32, color = COLORS.ink) {
  addEdges(mesh, { threshold, opacity, color });
  return mesh;
}

// ---------------------------------------------------------------------------
// Shared plain toon materials (never mutated after creation)
// ---------------------------------------------------------------------------
const MAT = {
  ink: toon(COLORS.ink),
  inkSoft: toon(COLORS.inkSoft),
  wood: toon(COLORS.wood),
  woodLight: toon(COLORS.woodLight),
  woodDark: toon(COLORS.woodDark),
  woodWet: toon(COLORS.woodWet),
  stone: toon(COLORS.stone),
  stoneLight: toon(0xdde5df),
  stoneDark: toon(COLORS.stoneDark),
  stoneWarm: toon(0xd9d3c2),
  concrete: toon(COLORS.concrete),
  concreteLight: toon(COLORS.concreteLight),
  concreteShade: toon(COLORS.concreteShade),
  plaster: toon(0xf8f5ec),
  plasterCream: toon(0xf2ebd9),
  roofTile: toon(COLORS.roofTile),
  roofTileDark: toon(COLORS.roofTileDark),
  roofTileLight: toon(0x8aa9b2),
  roofWarm: toon(COLORS.roofWarm),
  roofWarmDark: toon(0xb9735c),
  red: toon(COLORS.red),
  redDeep: toon(COLORS.redDeep),
  orange: toon(COLORS.orange),
  orangeDeep: toon(COLORS.orangeDeep),
  coral: toon(COLORS.coral),
  brass: toon(COLORS.brass),
  brassLight: toon(COLORS.brassLight),
  gold: toon(COLORS.gold),
  white: toon(COLORS.white),
  cream: toon(COLORS.cream),
  offWhite: toon(COLORS.offWhite),
  silver: toon(COLORS.silverCase),
  silverLight: toon(COLORS.silverLight),
  steel: toon(COLORS.steel),
  iron: toon(COLORS.iron),
  ironSoft: toon(COLORS.ironSoft),
  tealPaint: toon(COLORS.tealPaint),
  tealDeep: toon(COLORS.tealDeep),
  navyPaint: toon(COLORS.navyPaint),
  glassCool: toon(COLORS.glass),
  glassDeep: toon(COLORS.glassDeep),
  soil: toon(0x9b7b62),
  pot: toon(0xd08a68),
  potBlue: toon(0x6fa7b4),
  yellow: toon(COLORS.yellow),
  leafInk: toon(COLORS.leafInk),
};
const LEAF_MATS = [toon(COLORS.leafLight), toon(COLORS.leaf), toon(COLORS.leafMid), toon(COLORS.leafDark)];
const FLOWER_HEX = [0xffffff, 0xfff1a8, 0xffb38a, 0xff9d8f, 0xffe58c, 0xffc4d0, 0xfff7e0];

// ---------------------------------------------------------------------------
// Canvas-painted textures (created lazily, cached)
// ---------------------------------------------------------------------------
const _tex = new Map();
function texOnce(key, build) {
  let t = _tex.get(key);
  if (!t) { t = build(); _tex.set(key, t); }
  return t;
}

function stoneWallTexture() {
  return texOnce('stoneWall', () => canvasTexture(256, 256, (c, W, H) => {
    const rng = mulberry32(7103);
    c.fillStyle = '#7d999c';
    c.fillRect(0, 0, W, H);
    const rows = 4, rh = H / rows;
    const tints = ['#cfdad4', '#c7d4ce', '#d5dfd8', '#c2d0cb', '#dae2da', '#cbd6cf'];
    const drawBlock = (x, y, w, h, fill) => {
      c.fillStyle = fill;
      c.fillRect(x + 2, y + 2, w - 4, h - 4);
      c.fillStyle = 'rgba(255,255,255,0.30)';
      c.fillRect(x + 5, y + 5, w - 10, 4);
      c.fillStyle = 'rgba(58,100,114,0.16)';
      c.fillRect(x + 5, y + h - 10, w - 10, 5);
      c.fillStyle = 'rgba(58,100,114,0.10)';
      c.fillRect(x + 5, y + 8, 3, h - 16);
    };
    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      const widths = r % 2 === 0 ? [104, 76, 76] : [68, 92, 96];
      let x = r % 2 === 0 ? 0 : -26;
      let wi = 0;
      while (x < W) {
        const bw = widths[wi % widths.length];
        const fill = tints[Math.floor(rng() * tints.length) % tints.length];
        drawBlock(x, y, bw, rh, fill);
        if (x + bw > W) drawBlock(x - W, y, bw, rh, fill);
        x += bw; wi++;
      }
    }
    // a few hairline cracks / speckles
    c.strokeStyle = 'rgba(58,100,114,0.28)';
    c.lineWidth = 1.4;
    for (let i = 0; i < 5; i++) {
      const sx = 20 + rng() * (W - 40), sy = 10 + rng() * (H - 30);
      c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + (rng() - 0.5) * 22, sy + 8 + rng() * 16); c.stroke();
    }
  }, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }));
}

function roofTileTexture(kind) {
  const P = kind === 'warm'
    ? { base: '#d89274', light: 'rgba(255,236,214,0.42)', dark: 'rgba(120,62,44,0.34)', seam: 'rgba(110,58,44,0.55)', edge: 'rgba(96,50,40,0.5)' }
    : { base: '#6a8d9a', light: 'rgba(226,244,246,0.38)', dark: 'rgba(26,60,76,0.36)', seam: 'rgba(30,64,80,0.6)', edge: 'rgba(26,56,70,0.55)' };
  return texOnce(`roof:${kind}`, () => canvasTexture(256, 256, (c, W, H) => {
    c.fillStyle = P.base;
    c.fillRect(0, 0, W, H);
    const cols = 16, cw = W / cols, rows = 4, rh = H / rows;
    for (let i = 0; i < cols; i++) {
      const x = i * cw;
      const g = c.createLinearGradient(x, 0, x + cw, 0);
      g.addColorStop(0.0, P.dark);
      g.addColorStop(0.26, P.light);
      g.addColorStop(0.52, 'rgba(255,255,255,0.04)');
      g.addColorStop(0.8, P.dark);
      g.addColorStop(1.0, P.edge);
      c.fillStyle = g;
      c.fillRect(x, 0, cw, H);
      c.fillStyle = P.edge;
      c.fillRect(x + cw - 1.5, 0, 1.5, H);
    }
    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      c.fillStyle = 'rgba(255,255,255,0.16)';
      c.fillRect(0, y + 3, W, 2.5);
      c.fillStyle = P.seam;
      c.fillRect(0, y, W, 3);
      c.fillStyle = P.dark;
      for (let i = 0; i < cols; i++) {
        c.beginPath();
        c.arc(i * cw + cw / 2, y + 4, cw / 2 - 2, 0, Math.PI);
        c.fill();
      }
    }
  }, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }));
}

function plasterTexture(base) {
  return texOnce(`plaster:${base}`, () => canvasTexture(128, 128, (c, W, H) => {
    const rng = mulberry32(311 + base.length * 7);
    c.fillStyle = base;
    c.fillRect(0, 0, W, H);
    for (let i = 0; i < 40; i++) {
      const x = rng() * W, y = rng() * H, r = 6 + rng() * 20;
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      const light = rng() > 0.48;
      g.addColorStop(0, light ? 'rgba(255,255,255,0.20)' : 'rgba(176,186,172,0.10)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    }
    for (let i = 0; i < 110; i++) {
      c.fillStyle = `rgba(110,124,118,${0.03 + rng() * 0.05})`;
      c.fillRect(rng() * W, rng() * H, 1.6, 1.6);
    }
  }, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }));
}

function woodPlankTexture() {
  return texOnce('woodPlank', () => canvasTexture(128, 128, (c, W, H) => {
    const rng = mulberry32(8821);
    c.fillStyle = '#cf9f6e';
    c.fillRect(0, 0, W, H);
    const planks = 4, pw = W / planks;
    for (let i = 0; i < planks; i++) {
      const x = i * pw;
      c.fillStyle = i % 2 ? 'rgba(255,236,200,0.16)' : 'rgba(110,70,44,0.08)';
      c.fillRect(x, 0, pw, H);
      c.fillStyle = 'rgba(96,62,42,0.5)';
      c.fillRect(x, 0, 2, H);
      c.fillStyle = 'rgba(255,240,210,0.28)';
      c.fillRect(x + 2.5, 0, 2, H);
      for (let k = 0; k < 6; k++) {
        c.strokeStyle = `rgba(110,72,46,${0.10 + rng() * 0.10})`;
        c.lineWidth = 1.2;
        const gx = x + 8 + rng() * (pw - 16);
        const gy = rng() * H;
        c.beginPath(); c.moveTo(gx, gy); c.lineTo(gx + (rng() - 0.5) * 3, gy + 12 + rng() * 22); c.stroke();
      }
    }
  }, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }));
}

function towerBandTexture() {
  return texOnce('towerBands', () => canvasTexture(128, 512, (c, W, H) => {
    c.fillStyle = '#fbfbf4';
    c.fillRect(0, 0, W, H);
    // faint painted plaster variation
    const rng = mulberry32(4471);
    for (let i = 0; i < 24; i++) {
      const y = rng() * H;
      c.fillStyle = `rgba(190,204,200,${0.05 + rng() * 0.06})`;
      c.fillRect(0, y, W, 2 + rng() * 5);
    }
    // four faded vermilion bands (v measured from tower bottom; canvas top = tower top)
    const bands = [[0.05, 0.155], [0.3, 0.42], [0.555, 0.675], [0.8, 0.905]];
    for (const [v0, v1] of bands) {
      const y1 = (1 - v0) * H, y0 = (1 - v1) * H;
      c.fillStyle = '#ef8072';
      c.fillRect(0, y0, W, y1 - y0);
      // hand-painted edge shading + highlight
      c.fillStyle = 'rgba(196,70,62,0.35)';
      c.fillRect(0, y0, W, 5);
      c.fillRect(0, y1 - 5, W, 5);
      c.fillStyle = 'rgba(255,222,206,0.45)';
      c.fillRect(0, y0 + 5, W, 5);
      c.fillRect(0, y1 - 9, W, 4);
      // soft vertical highlight variation
      c.fillStyle = 'rgba(255,245,232,0.10)';
      c.fillRect(W * 0.38, y0 + 5, W * 0.1, y1 - y0 - 10);
    }
    // subtle shadow staining at the very bottom
    const bg = c.createLinearGradient(0, H - 30, 0, H);
    bg.addColorStop(0, 'rgba(150,176,176,0)');
    bg.addColorStop(1, 'rgba(130,160,164,0.35)');
    c.fillStyle = bg;
    c.fillRect(0, H - 30, W, 30);
  }, { wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping }));
}

// Painted window texture (full window incl. wooden frame).
// o: { lit, shoji, curtain, curtainW, sweep, transom, deco, frame }
function windowTexture(o) {
  const key = 'win:' + JSON.stringify(o);
  return texOnce(key, () => canvasTexture(192, 224, (c, W, H) => {
    const frame = o.frame || '#7e5c48';
    c.fillStyle = frame;
    c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(255,236,208,0.36)';
    c.fillRect(3, 3, W - 6, 5); c.fillRect(3, 3, 5, H - 6);
    c.fillStyle = 'rgba(30,24,20,0.30)';
    c.fillRect(8, H - 8, W - 8, 5); c.fillRect(W - 8, 8, 5, H - 8);
    const ins = 16, gx = ins, gy = ins, gw = W - ins * 2, gh = H - ins * 2;
    const g = c.createLinearGradient(0, gy, 0, gy + gh);
    if (o.lit) {
      g.addColorStop(0, '#fff8e2'); g.addColorStop(0.55, '#ffeab6'); g.addColorStop(1, '#ffdb93');
    } else {
      g.addColorStop(0, '#e2f2f2'); g.addColorStop(0.5, '#c2e0e3'); g.addColorStop(1, '#9fc9d1');
    }
    c.fillStyle = g;
    c.fillRect(gx, gy, gw, gh);
    if (o.lit) {
      const rg = c.createRadialGradient(W * 0.5, gy + gh * 0.42, 4, W * 0.5, gy + gh * 0.46, gw * 0.72);
      rg.addColorStop(0, 'rgba(255,254,244,0.95)');
      rg.addColorStop(0.55, 'rgba(255,246,212,0.35)');
      rg.addColorStop(1, 'rgba(255,240,200,0)');
      c.fillStyle = rg;
      c.fillRect(gx, gy, gw, gh);
    } else {
      c.save();
      c.beginPath(); c.rect(gx, gy, gw, gh); c.clip();
      c.strokeStyle = 'rgba(255,255,255,0.46)'; c.lineWidth = 13;
      c.beginPath(); c.moveTo(gx - 12, gy + gh * 0.56); c.lineTo(gx + gw * 0.56, gy - 12); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.26)'; c.lineWidth = 6;
      c.beginPath(); c.moveTo(gx + gw * 0.28, gy + gh * 0.86); c.lineTo(gx + gw * 0.92, gy + gh * 0.16); c.stroke();
      c.restore();
    }
    if (o.curtain) {
      c.save();
      c.beginPath(); c.rect(gx, gy, gw, gh); c.clip();
      for (const side of [0, 1]) {
        const cw = gw * (o.curtainW ?? 0.25);
        const x0 = side === 0 ? gx : gx + gw - cw;
        c.fillStyle = o.curtain;
        c.beginPath();
        if (side === 0) {
          c.moveTo(x0, gy);
          c.lineTo(x0 + cw * 0.9, gy);
          c.quadraticCurveTo(x0 + cw * 1.22, gy + gh * 0.5, x0 + cw * 0.78, gy + gh);
          c.lineTo(x0, gy + gh);
        } else {
          c.moveTo(x0 + cw, gy);
          c.lineTo(x0 + cw * 0.1, gy);
          c.quadraticCurveTo(x0 - cw * 0.22, gy + gh * 0.5, x0 + cw * 0.22, gy + gh);
          c.lineTo(x0 + cw, gy + gh);
        }
        c.closePath(); c.fill();
        c.strokeStyle = 'rgba(70,48,36,0.18)';
        c.lineWidth = 3;
        for (let k = 1; k <= 2; k++) {
          const fx = side === 0 ? x0 + cw * (k * 0.26) : x0 + cw * (1 - k * 0.26);
          c.beginPath(); c.moveTo(fx, gy); c.lineTo(fx, gy + gh); c.stroke();
        }
      }
      c.restore();
    }
    const bar = o.lit ? '#96715a' : '#83695a';
    if (o.shoji) {
      c.fillStyle = bar;
      const cols = 2, rows = 4;
      c.fillRect(gx, gy, gw, 5);
      c.fillRect(gx, gy + gh - 5, gw, 5);
      for (let i = 1; i < cols; i++) c.fillRect(gx + (gw * i) / cols - 2.5, gy, 5, gh);
      for (let j = 1; j < rows; j++) c.fillRect(gx, gy + (gh * j) / rows - 2.5, gw, 5);
    } else {
      c.fillStyle = bar;
      c.fillRect(gx + gw * 0.5 - 4, gy, 8, gh);
      c.fillRect(gx, gy, gw, 5);
      c.fillRect(gx, gy + gh - 5, gw, 5);
      if (o.transom) c.fillRect(gx, gy + gh * 0.26 - 2.5, gw, 5);
    }
    c.strokeStyle = 'rgba(36,46,48,0.32)';
    c.lineWidth = 3;
    c.strokeRect(gx + 1.5, gy + 1.5, gw - 3, gh - 3);
    if (o.deco === 'plant') {
      const px = W * 0.63, py = gy + gh - 6;
      c.fillStyle = 'rgba(72,104,82,0.88)';
      c.beginPath(); c.ellipse(px, py - 22, 14, 18, 0.2, 0, TAU); c.fill();
      c.beginPath(); c.ellipse(px + 12, py - 15, 9, 13, 0.5, 0, TAU); c.fill();
      c.fillStyle = 'rgba(196,120,90,0.92)';
      c.fillRect(px - 10, py - 9, 20, 13);
    } else if (o.deco === 'cat') {
      const px = W * 0.38, py = gy + gh - 6;
      c.fillStyle = 'rgba(74,58,48,0.82)';
      c.beginPath(); c.ellipse(px, py - 17, 17, 21, 0, 0, TAU); c.fill();
      c.beginPath(); c.arc(px, py - 42, 12, 0, TAU); c.fill();
      c.beginPath(); c.moveTo(px - 11, py - 47); c.lineTo(px - 9, py - 62); c.lineTo(px - 1, py - 52); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(px + 11, py - 47); c.lineTo(px + 9, py - 62); c.lineTo(px + 1, py - 52); c.closePath(); c.fill();
    }
  }));
}

function doorTexture(kind) {
  const key = 'door:' + kind;
  return texOnce(key, () => canvasTexture(160, 256, (c, W, H) => {
    const lit = kind !== 'wood';
    // outer frame
    c.fillStyle = '#7a5946'; c.fillRect(0, 0, W, H);
    c.fillStyle = 'rgba(255,236,208,0.3)'; c.fillRect(4, 4, W - 8, 5);
    const ins = 14, x0 = ins, y0 = ins, w = W - ins * 2, h = H - ins * 2;
    // lower wood planks
    c.fillStyle = kind === 'teal' ? '#5d9aa0' : '#a97c58';
    c.fillRect(x0, y0 + h * 0.46, w, h * 0.54);
    c.fillStyle = 'rgba(50,34,26,0.28)';
    for (let i = 1; i < 4; i++) c.fillRect(x0 + (w * i) / 4 - 1, y0 + h * 0.46, 2, h * 0.54);
    c.fillStyle = 'rgba(255,236,208,0.16)';
    for (let i = 0; i < 4; i++) c.fillRect(x0 + (w * i) / 4 + 3, y0 + h * 0.47, 3, h * 0.52);
    // upper frosted glass
    const gy0 = y0 + 8, gh = h * 0.46 - 12;
    const g = c.createLinearGradient(0, gy0, 0, gy0 + gh);
    if (lit) { g.addColorStop(0, '#fff8e2'); g.addColorStop(1, '#ffd88e'); }
    else { g.addColorStop(0, '#dceff0'); g.addColorStop(1, '#9fc8cf'); }
    c.fillStyle = g;
    c.fillRect(x0 + 8, gy0, w - 16, gh);
    const rg = c.createRadialGradient(W * 0.5, gy0 + gh * 0.5, 3, W * 0.5, gy0 + gh * 0.5, w * 0.55);
    if (lit) { rg.addColorStop(0, 'rgba(255,254,242,0.9)'); rg.addColorStop(1, 'rgba(255,240,200,0)'); }
    else { rg.addColorStop(0, 'rgba(255,255,255,0.45)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); }
    c.fillStyle = rg;
    c.fillRect(x0 + 8, gy0, w - 16, gh);
    // lattice
    c.fillStyle = '#8a6550';
    c.fillRect(x0 + 8, gy0, w - 16, 5);
    for (let i = 1; i < 4; i++) c.fillRect(x0 + 8 + ((w - 16) * i) / 4 - 2, gy0, 4, gh);
    c.fillRect(x0 + 8, gy0 + gh * 0.5 - 2, w - 16, 4);
    // mid rail
    c.fillStyle = '#6f5142';
    c.fillRect(x0, y0 + h * 0.46 - 5, w, 11);
    c.fillStyle = 'rgba(255,236,208,0.22)';
    c.fillRect(x0, y0 + h * 0.46 - 5, w, 3);
    // handle (brass)
    c.fillStyle = '#e7b95c';
    c.beginPath(); c.arc(x0 + w - 20, y0 + h * 0.56, 6, 0, TAU); c.fill();
    c.fillStyle = '#8f6c36';
    c.beginPath(); c.arc(x0 + w - 20, y0 + h * 0.56, 2.4, 0, TAU); c.fill();
    // shadow
    c.strokeStyle = 'rgba(30,24,20,0.3)';
    c.lineWidth = 3;
    c.strokeRect(x0 + 1.5, y0 + 1.5, w - 3, h - 3);
  }));
}

function archDoorTexture() {
  return texOnce('archDoor', () => canvasTexture(144, 224, (c, W, H) => {
    c.clearRect(0, 0, W, H);
    const pad = 8;
    const drawArch = (inset) => {
      const x0 = pad + inset, x1 = W - pad - inset, yb = H - pad, yTop = pad + inset + (x1 - x0) / 2;
      c.beginPath();
      c.moveTo(x0, yb);
      c.lineTo(x0, yTop);
      c.arc(W / 2, yTop, (x1 - x0) / 2, Math.PI, 0, false);
      c.lineTo(x1, yb);
      c.closePath();
    };
    // frame
    c.fillStyle = '#e9dcc6'; drawArch(0); c.fill();
    c.fillStyle = 'rgba(60,50,44,0.35)'; drawArch(7); c.fill();
    // door leaf
    c.fillStyle = '#35606e'; drawArch(11); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.10)';
    for (let i = 1; i < 4; i++) c.fillRect(pad + 11 + ((W - 2 * pad - 22) * i) / 4 - 1.5, pad + 30, 3, H - pad - 30 - pad - 11);
    // small warm porthole
    const cx = W / 2, cy = pad + 62;
    c.fillStyle = '#e7b95c'; c.beginPath(); c.arc(cx, cy, 21, 0, TAU); c.fill();
    const g = c.createRadialGradient(cx, cy - 3, 1, cx, cy, 16);
    g.addColorStop(0, '#fffbe8'); g.addColorStop(1, '#ffd98f');
    c.fillStyle = g; c.beginPath(); c.arc(cx, cy, 15, 0, TAU); c.fill();
    c.strokeStyle = '#a97f40'; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(cx - 15, cy); c.lineTo(cx + 15, cy); c.moveTo(cx, cy - 15); c.lineTo(cx, cy + 15); c.stroke();
    // handle
    c.fillStyle = '#e7b95c'; c.beginPath(); c.arc(cx + 24, pad + 128, 5, 0, TAU); c.fill();
    // steps/planks lines
    c.strokeStyle = 'rgba(16,38,48,0.35)'; c.lineWidth = 2.4;
    for (let i = 1; i < 5; i++) { const y = H - pad - 12 - i * 20; c.beginPath(); c.moveTo(pad + 14, y); c.lineTo(W - pad - 14, y); c.stroke(); }
  }));
}

function norenTexture() {
  return texOnce('noren', () => canvasTexture(192, 96, (c, W, H) => {
    c.clearRect(0, 0, W, H);
    const panels = 3, gap = 5, pw = (W - gap * (panels + 1)) / panels;
    for (let i = 0; i < panels; i++) {
      const x = gap + i * (pw + gap);
      c.fillStyle = i === 1 ? '#2f7f90' : '#3b8fa0';
      c.beginPath();
      c.moveTo(x, 4); c.lineTo(x + pw, 4); c.lineTo(x + pw, H - 14);
      c.quadraticCurveTo(x + pw / 2, H - 2, x, H - 14);
      c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.16)'; c.fillRect(x, 4, pw, 7);
      c.fillStyle = 'rgba(12,40,52,0.20)'; c.fillRect(x, H - 24, pw, 5);
      // white wave motif
      c.strokeStyle = 'rgba(250,252,244,0.92)'; c.lineWidth = 5; c.lineCap = 'round';
      c.beginPath();
      c.arc(x + pw / 2, H - 38, 12, Math.PI * 0.15, Math.PI * 0.95);
      c.stroke();
      c.beginPath();
      c.arc(x + pw / 2, H - 34, 20, Math.PI * 0.2, Math.PI * 0.8);
      c.stroke();
    }
  }));
}

// Radial soft glow (halo / mist)
function glowTexture() {
  return texOnce('glow', () => canvasTexture(128, 128, (c, W, H) => {
    c.clearRect(0, 0, W, H);
    const g = c.createRadialGradient(W / 2, H / 2, 2, W / 2, H / 2, W / 2);
    g.addColorStop(0, 'rgba(255,250,230,1)');
    g.addColorStop(0.22, 'rgba(255,232,170,0.72)');
    g.addColorStop(0.5, 'rgba(255,214,138,0.28)');
    g.addColorStop(0.78, 'rgba(255,206,130,0.07)');
    g.addColorStop(1, 'rgba(255,200,120,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
  }));
}

function mistTexture() {
  return texOnce('mist', () => canvasTexture(128, 64, (c, W, H) => {
    c.clearRect(0, 0, W, H);
    const rng = mulberry32(909);
    for (let i = 0; i < 9; i++) {
      const x = W * (0.18 + rng() * 0.64), y = H * (0.35 + rng() * 0.3), r = H * (0.28 + rng() * 0.24);
      const g = c.createRadialGradient(x, y, 1, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,0.55)');
      g.addColorStop(0.6, 'rgba(240,252,250,0.22)');
      g.addColorStop(1, 'rgba(240,252,250,0)');
      c.fillStyle = g;
      c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    }
  }));
}

// Additive beam texture for the lighthouse cones (apex = canvas top).
function beamTexture() {
  return texOnce('beam', () => canvasTexture(16, 256, (c, W, H) => {
    const img = c.createImageData(W, H);
    for (let y = 0; y < H; y++) {
      const v = 1 - y / (H - 1); // 1 at apex (top), 0 at far base
      const a = Math.pow(v, 1.7) * 0.95 + 0.04 * v;
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        img.data[i] = 255;
        img.data[i + 1] = 226;
        img.data[i + 2] = 164;
        img.data[i + 3] = Math.round(255 * Math.min(1, a));
      }
    }
    c.putImageData(img, 0, 0);
  }));
}

// Translucent pale-aqua sea ribbon behind the diorama (canvas top = far end).
function seaRibbonTexture() {
  return texOnce('seaRibbon', () => {
    const W = 256, H = 512;
    const tex = canvasTexture(W, H, (c) => {
      const rng = mulberry32(5150);
      c.clearRect(0, 0, W, H);
      // base pale aqua wash
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0.0, 'rgba(214,242,238,0.0)');
      g.addColorStop(0.2, 'rgba(190,234,228,0.74)');
      g.addColorStop(0.55, 'rgba(150,220,214,0.82)');
      g.addColorStop(0.86, 'rgba(170,226,220,0.70)');
      g.addColorStop(1.0, 'rgba(200,240,235,0.0)');
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
      // soft horizontal watercolor streaks
      for (let i = 0; i < 70; i++) {
        const y = H * (0.08 + rng() * 0.84);
        const len = 20 + rng() * 110;
        const x = rng() * (W - len);
        const lightStreak = rng() > 0.45;
        c.fillStyle = lightStreak ? `rgba(255,255,255,${0.08 + rng() * 0.16})` : `rgba(96,186,190,${0.05 + rng() * 0.10})`;
        c.beginPath();
        c.ellipse(x + len / 2, y, len / 2, 1.4 + rng() * 2.6, 0, 0, TAU);
        c.fill();
      }
      // fade the lateral edges
      c.globalCompositeOperation = 'destination-in';
      const gx = c.createLinearGradient(0, 0, W, 0);
      gx.addColorStop(0, 'rgba(0,0,0,0)');
      gx.addColorStop(0.14, 'rgba(0,0,0,1)');
      gx.addColorStop(0.86, 'rgba(0,0,0,1)');
      gx.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = gx;
      c.fillRect(0, 0, W, H);
      // fade near + far ends softly
      const gy = c.createLinearGradient(0, 0, 0, H);
      gy.addColorStop(0, 'rgba(0,0,0,0)');
      gy.addColorStop(0.14, 'rgba(0,0,0,1)');
      gy.addColorStop(0.84, 'rgba(0,0,0,1)');
      gy.addColorStop(0.97, 'rgba(0,0,0,0)');
      c.fillStyle = gy;
      c.fillRect(0, 0, W, H);
      c.globalCompositeOperation = 'source-over';
    });
    return tex;
  });
}

let _TM = null;
function texturedMats() {
  if (_TM) return _TM;
  _TM = {
    stoneWall: toon(0xffffff, { map: stoneWallTexture() }),
    roofIndigo: toon(0xffffff, { map: roofTileTexture('indigo') }),
    roofWarm: toon(0xffffff, { map: roofTileTexture('warm') }),
    woodPlank: toon(0xffffff, { map: woodPlankTexture() }),
    tower: toon(0xffffff, { map: towerBandTexture() }),
    plasterWhite: toon(0xffffff, { map: plasterTexture('#f8f5ec') }),
    plasterCream: toon(0xffffff, { map: plasterTexture('#f2ebd9') }),
    plasterWarm: toon(0xffffff, { map: plasterTexture('#f3e8d6') }),
  };
  return _TM;
}

// Painted window/door planes use unlit MeshBasicMaterial so lit panes stay soft-bright in daylight.
const _basicMat = new Map();
function basicTexMat(tex, opts = {}) {
  const key = tex.uuid + JSON.stringify(opts);
  let mat = _basicMat.get(key);
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, ...opts });
    _basicMat.set(key, mat);
  }
  return mat;
}

// ===========================================================================
// 1. HILLSIDE HEIGHTFIELD
// ===========================================================================
const HX0 = HILL.xMin, HX1 = HILL.xMax, HZ0 = HILL.zMin, HZ1 = HILL.zMax;

// House placement (model footprints are tuned to the hill terraces; see buildHouse).
const HOUSE_CFG = [
  { ...HOUSES[0], model: { w: 2.05, d: 1.5, wallH: 1.25, ridgeH: 0.92, plinth: 0.18 } },
  { ...HOUSES[1], model: { w: 1.75, d: 1.35, wallH: 1.2, ridgeH: 0.85, plinth: 0.18 } },
  { ...HOUSES[2], x: HOUSES[2].x - 0.15, z: HOUSES[2].z + 0.22, yaw: 0.24, scale: 0.74, model: { w: 1.62, d: 1.3, wallH: 1.16, ridgeH: 0.84, plinth: 0.2 } },
];
const SHRINE_PAD = { x: -11.0, z: -11.38, r: 0.4 };

const HILL_BLOBS = [
  [-10.9, -11.2, 4.0, 3.4, 2.3, 1.3],
  [-8.0, -12.0, 5.0, 2.8, 1.05, 1.2],
  [-7.0, -11.2, 3.2, 2.0, 0.3, 1.2],
  [-11.5, -9.3, 2.7, 3.6, 0.62, 1.2],
];
// Oriented rectangular flattening pads: house terraces + tiny shrine terrace on the peak.
const HILL_PADS = [
  { ...housePad(HOUSE_CFG[0], 0.6), y: HOUSE_CFG[0].baseY - 0.06 },
  { ...housePad(HOUSE_CFG[1], 0.42), y: HOUSE_CFG[1].baseY - 0.05 },
  { ...housePad(HOUSE_CFG[2], 0.5), y: HOUSE_CFG[2].baseY - 0.05 },
  { x: SHRINE_PAD.x, z: SHRINE_PAD.z, yaw: 0.15, hx: SHRINE_PAD.r, hz: SHRINE_PAD.r - 0.06, margin: 0.42, y: 3.02 },
];
function housePad(h, margin) {
  const s = h.scale;
  return { x: h.x, z: h.z, yaw: h.yaw, hx: h.model.w * 0.5 * s + 0.2, hz: h.model.d * 0.5 * s + 0.26, margin };
}

function blobVal(x, z, cx, cz, rx, rz, amp, p) {
  const dx = (x - cx) / rx, dz = (z - cz) / rz;
  const q = Math.sqrt(dx * dx + dz * dz);
  return q >= 1 ? 0 : amp * Math.pow(1 - q, p);
}
function rawHill(x, z) {
  let h = 0;
  for (const b of HILL_BLOBS) h += blobVal(x, z, b[0], b[1], b[2], b[3], b[4], b[5]);
  return h;
}
const PEAK_RAW = rawHill(HILL.peakX, HILL.peakZ);

function hillHeight(x, z) {
  const u = (x - HX0) / (HX1 - HX0);
  const v = (z - HZ0) / (HZ1 - HZ0);
  const edge = (1 - smoothstep(0.88, 1, u)) * (1 - smoothstep(0.88, 1, v));
  let h = Math.max(0, (rawHill(x, z) * HILL.peakH) / PEAK_RAW * edge);
  for (const p of HILL_PADS) {
    const dx = x - p.x, dz = z - p.z;
    const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
    const lx = dx * c - dz * s, lz = dx * s + dz * c;
    const ox = Math.max(Math.abs(lx) - p.hx, 0), oz = Math.max(Math.abs(lz) - p.hz, 0);
    const d = Math.sqrt(ox * ox + oz * oz);
    const w = 1 - smoothstep(0, p.margin, d);
    h = h * (1 - w) + p.y * w;
  }
  return Math.max(0, h);
}

// Height that matches the rendered terrain mesh (bilinear over the same 68x50 grid),
// so props, trunks and stones sit on the surface the viewer actually sees.
const TERRAIN_NX = 68, TERRAIN_NZ = 50;
let _hGrid = null;
function meshHillHeight(x, z) {
  if (!_hGrid) {
    const gx = TERRAIN_NX + 1, gz = TERRAIN_NZ + 1;
    _hGrid = new Float32Array(gx * gz);
    for (let j = 0; j < gz; j++) {
      const zz = lerp(HZ0, HZ1, j / TERRAIN_NZ);
      for (let i = 0; i < gx; i++) _hGrid[j * gx + i] = hillHeight(lerp(HX0, HX1, i / TERRAIN_NX), zz);
    }
  }
  const gx = TERRAIN_NX + 1;
  const fx = clamp(((x - HX0) / (HX1 - HX0)) * TERRAIN_NX, 0, TERRAIN_NX - 0.0001);
  const fz = clamp(((z - HZ0) / (HZ1 - HZ0)) * TERRAIN_NZ, 0, TERRAIN_NZ - 0.0001);
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  const a = _hGrid[j * gx + i], b = _hGrid[j * gx + i + 1];
  const c = _hGrid[(j + 1) * gx + i], d = _hGrid[(j + 1) * gx + i + 1];
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

// Garden paths (XZ polylines). Used for terrain tint, stepping stones and scatter avoidance.
const HILL_PATHS = [
  // main lane: quay foot -> house 2 -> lane between house 1 & 2 -> up behind houses
  [[-6.12, -7.03], [-6.45, -7.9], [-6.38, -9.05], [-6.9, -9.85], [-7.65, -10.42], [-7.86, -11.05]],
  // terrace walk: branch -> foot of stone stairs to house 1
  [[-6.45, -8.0], [-7.3, -8.35], [-8.1, -8.05], [-8.75, -7.95], [-9.05, -7.72]],
  // mountain trail behind house 1 to the little shrine
  [[-7.86, -11.05], [-8.5, -11.48], [-9.35, -11.5], [-9.95, -11.35], [-10.42, -11.18]],
];
function distToSegment(px, pz, ax, az, bx2, bz2) {
  const dx = bx2 - ax, dz = bz2 - az;
  const l2 = dx * dx + dz * dz || 1e-6;
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / l2, 0, 1);
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}
function pathDistance(x, z) {
  let best = 1e9;
  for (const pl of HILL_PATHS) {
    for (let i = 0; i < pl.length - 1; i++) {
      const d = distToSegment(x, z, pl[i][0], pl[i][1], pl[i + 1][0], pl[i + 1][1]);
      if (d < best) best = d;
    }
  }
  return best;
}

function makeValueNoise(seed) {
  const rng = mulberry32(seed);
  const N = 64, M = 63;
  const tab = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) tab[i] = rng();
  const at = (ix, iy) => tab[(iy & M) * N + (ix & M)];
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
}

// Builds the vertex-coloured grass heightfield.
function buildTerrain(parent) {
  const nx = TERRAIN_NX, nz = TERRAIN_NZ;
  const gx = nx + 1, gz = nz + 1;
  const pos = new Float32Array(gx * gz * 3);
  const col = new Float32Array(gx * gz * 3);
  const idx = [];
  const noise = makeValueNoise(20240612);
  const cLeafLight = new THREE.Color(COLORS.leafLight);
  const cGrass = new THREE.Color(COLORS.grass);
  const cLeaf = new THREE.Color(COLORS.leaf);
  const cLeafMid = new THREE.Color(COLORS.leafMid);
  const cLeafDark = new THREE.Color(COLORS.leafDark);
  const cSand = new THREE.Color(COLORS.sand);
  const cEarth = new THREE.Color(COLORS.sandShade);
  const cStone = new THREE.Color(COLORS.stoneWarm);
  const cGravel = new THREE.Color(0xe8dcc0);
  const tmp = new THREE.Color();
  const tmp2 = new THREE.Color();

  const padInfluence = (x, z) => {
    let best = 1e9, y = 0, wMax = 0;
    for (const p of HILL_PADS) {
      const dx = x - p.x, dz = z - p.z;
      const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
      const lx = dx * c - dz * s, lz = dx * s + dz * c;
      const ox = Math.max(Math.abs(lx) - p.hx, 0), oz = Math.max(Math.abs(lz) - p.hz, 0);
      const d = Math.sqrt(ox * ox + oz * oz);
      if (d < best) { best = d; y = p.y; }
      const w = 1 - smoothstep(0, 0.5, d);
      if (w > wMax) wMax = w;
    }
    return { d: best, y, w: wMax };
  };

  for (let j = 0; j < gz; j++) {
    const z = HZ0 + (j / nz) * (HZ1 - HZ0);
    for (let i = 0; i < gx; i++) {
      const x = HX0 + (i / nx) * (HX1 - HX0);
      const h = hillHeight(x, z);
      const k = (j * gx + i) * 3;
      pos[k] = x; pos[k + 1] = h; pos[k + 2] = z;

      // slope estimate
      const e = 0.12;
      const sx = (hillHeight(x + e, z) - hillHeight(x - e, z)) / (2 * e);
      const sz = (hillHeight(x, z + e) - hillHeight(x, z - e)) / (2 * e);
      const slope = Math.hypot(sx, sz);

      const n1 = noise(x * 1.25 + 13.1, z * 1.25 + 4.7);
      const n2 = noise(x * 3.1 - 7.3, z * 3.1 + 11.9);
      const n3 = noise(x * 7.7 + 2.2, z * 7.7 - 5.1);

      tmp.copy(cLeafLight).lerp(cGrass, smoothstep(0.24, 0.78, n1));
      tmp.lerp(cLeaf, smoothstep(0.52, 0.95, n2) * 0.6);
      tmp.lerp(cLeafMid, smoothstep(0.32, 0.02, n2) * 0.34);
      // higher slopes read sunnier, low hollows slightly deeper
      tmp.lerp(cLeafLight, smoothstep(1.9, 3.1, h) * 0.22);
      tmp.lerp(cLeaf, (1 - smoothstep(0.1, 0.7, h)) * 0.22);
      tmp.lerp(cLeafMid, (n3 - 0.5) * 0.16);

      // exposed sandy/rocky banks where the model gets steep
      const steep = smoothstep(0.62, 1.35, slope);
      if (steep > 0.001) {
        tmp2.copy(cEarth).lerp(cStone, smoothstep(0.35, 0.75, n2));
        tmp.lerp(tmp2, steep * 0.62);
      }

      // steps / patched earth of the paths
      const pd = pathDistance(x, z);
      if (pd < 0.42) {
        const pw = 1 - smoothstep(0.18, 0.4, pd + (n3 - 0.5) * 0.08);
        tmp.lerp(cSand, pw * 0.82);
        tmp.lerp(cGravel, pw * 0.25 * n1);
      }
      // tidy pale gravel yards around the houses
      const pi = padInfluence(x, z);
      if (pi.d < 0.34) {
        const yw = (1 - smoothstep(0.06, 0.34, pi.d)) * 0.38;
        tmp.lerp(cGravel, yw);
      }

      col[k] = tmp.r; col[k + 1] = tmp.g; col[k + 2] = tmp.b;
    }
  }
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * gx + i, b = a + 1, c = a + gx, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();

  const mat = toon(0xffffff, { vertexColors: true });
  const terrain = new THREE.Mesh(geo, mat);
  terrain.name = 'hill-terrain';
  terrain.castShadow = true;
  terrain.receiveShadow = true;
  parent.add(terrain);
  return terrain;
}

// ===========================================================================
// 1b. RETAINING WALLS, CUTAWAY FACES, PATHS & STAIRS
// ===========================================================================
const WARM_GLOW = new THREE.MeshBasicMaterial({ color: 0xffe9b5, toneMapped: false });

function profileWall(parent, pts, mat, uScale = 1.05) {
  const P = [], UV = [], I = [];
  let dist = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (i > 0) dist += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z);
    P.push(p.x, p.top, p.z, p.x, -0.02, p.z);
    UV.push(dist / uScale, p.top / uScale + 0.03, dist / uScale, 0);
    if (i > 0) { const a = (i - 1) * 2, b = a + 1, c = i * 2, d = c + 1; I.push(a, b, c, c, b, d); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  geo.setIndex(I);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  parent.add(mesh);
  return mesh;
}

// Neat cutaway faces on the two outer (-X, -Z) edges plus stepped stone coping caps.
function buildCutaways(parent) {
  const mat = toon(0xffffff, { map: stoneWallTexture(), side: THREE.DoubleSide });
  const back = [], left = [];
  for (let i = 0; i <= 52; i++) {
    const x = lerp(HX0, HX1, i / 52);
    back.push({ x, z: HZ0, top: meshHillHeight(x, HZ0) + 0.015 });
  }
  for (let i = 0; i <= 40; i++) {
    const z = lerp(HZ0, HZ1, i / 40);
    left.push({ x: HX0, z, top: meshHillHeight(HX0, z) + 0.015 });
  }
  profileWall(parent, back, mat, 1.0);
  profileWall(parent, left, mat, 1.0);

  // stepped coping caps
  const nBack = 15;
  for (let i = 0; i < nBack; i++) {
    const x = HX0 + ((i + 0.5) / nBack) * (HX1 - HX0);
    const w = (HX1 - HX0) / nBack + 0.025;
    const top = meshHillHeight(x, HZ0 + 0.06);
    bx(parent, w, 0.1, 0.2, i % 2 ? MAT.stoneLight : MAT.stone, x, top + 0.035, HZ0 + 0.07, { cast: true, edge: true, edgeOpacity: 0.45, receive: true });
  }
  const nLeft = 11;
  for (let i = 0; i < nLeft; i++) {
    const z = HZ0 + ((i + 0.5) / nLeft) * (HZ1 - HZ0);
    const d = (HZ1 - HZ0) / nLeft + 0.025;
    const top = meshHillHeight(HX0 + 0.06, z);
    bx(parent, 0.2, 0.1, d, i % 2 ? MAT.stoneLight : MAT.stone, HX0 + 0.07, top + 0.035, z, { cast: true, edge: true, edgeOpacity: 0.45, receive: true });
  }
  // dark base course
  bx(parent, HX1 - HX0, 0.14, 0.06, MAT.stoneDark, (HX0 + HX1) / 2, 0.07, HZ0 + 0.035, { edge: true, edgeOpacity: 0.45 });
  bx(parent, 0.06, 0.14, HZ1 - HZ0, MAT.stoneDark, HX0 + 0.035, 0.07, (HZ0 + HZ1) / 2, { edge: true, edgeOpacity: 0.45 });
}

// Stone retaining wall segment between two XZ points with a pale cap and ink edges.
function wallRun(parent, a, b, topY, opts = {}) {
  const t = texturedMats();
  const thick = opts.thick ?? 0.2;
  const capMat = opts.capMat ?? (opts.dark ? MAT.stone : MAT.stoneLight);
  const baseY = opts.baseY ?? -0.3;
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const len = Math.hypot(dx, dz);
  const yaw = Math.atan2(-dz, dx);
  const h = topY - baseY;
  const cx = (a[0] + b[0]) / 2, cz = (a[1] + b[1]) / 2;
  const bodyGeo = boxUV(Math.round((len + 0.06) * 50) / 50, h, thick, (len + 0.06) / 0.85, h / 0.85);
  const body = mk(bodyGeo, t.stoneWall, { parent, pos: [cx, baseY + h / 2, cz], rot: [0, yaw, 0], cast: true, edge: true, edgeOpacity: 0.45 });
  const capH = opts.capH ?? 0.075;
  const cap = mk(boxG(len + 0.14, capH, thick + 0.1), capMat, { parent, pos: [cx, topY + capH / 2, cz], rot: [0, yaw, 0], cast: true, edge: true, edgeOpacity: 0.55 });
  return { body, cap, capTop: topY + capH, yaw, len, cx, cz };
}

function buildRetainingWalls(parent) {
  // Front terrace wall below the terracotta-roof house (faces +Z)
  wallRun(parent, [-11.9, -7.82], [-9.4, -7.82], 0.56, { thick: 0.2 });
  // Right flank garden wall stepping up the slope (faces +X)
  wallRun(parent, [-5.36, -9.45], [-5.72, -10.05], 0.54);
  wallRun(parent, [-5.72, -10.05], [-5.92, -10.65], 0.66);
  wallRun(parent, [-5.92, -10.65], [-6.12, -11.15], 0.7);
  wallRun(parent, [-6.12, -11.15], [-6.36, -11.92], 1.04, { thick: 0.22 });
  // House 1 terrace wall (faces +Z), with a gap for the stone stairs
  wallRun(parent, [-10.26, -9.08], [-9.32, -9.03], 1.33, { thick: 0.22 });
  wallRun(parent, [-8.68, -9.05], [-8.24, -9.08], 1.27, { thick: 0.22 });
  // Low garden kerbs along the harbor-facing edges of the hill (gaps at steps & path mouth)
  const kerb = (x1, x2, z, y = 0.14) => bx(parent, x2 - x1, 0.15, 0.12, MAT.stone, (x1 + x2) / 2, y, z, { cast: true, edge: true, edgeOpacity: 0.45 });
  kerb(-11.9, -10.88, -7.03);
  kerb(-10.18, -6.44, -7.03);
  kerb(-5.82, -5.38, -7.03);
  for (let z = -11.85; z < -7.2; z += 1.2) {
    const z2 = Math.min(-7.05, z + 1.2);
    bx(parent, 0.12, 0.14, z2 - z, MAT.stone, -5.24, 0.07, (z + z2) / 2, { cast: true, edge: true, edgeOpacity: 0.42 });
  }
}

function addStoneSteps(parent, x, zTop, zStep, width, tops, mats) {
  for (let i = 0; i < tops.length; i++) {
    const top = tops[i], z = zTop + zStep * i;
    const h = top + 0.12;
    const mat = mats[i % mats.length];
    bx(parent, width, h, Math.abs(zStep) + 0.03, mat, x, top - h / 2, z, { cast: true, edge: true, edgeOpacity: 0.5 });
    // light worn top strip
    bx(parent, width - 0.06, 0.025, Math.abs(zStep) - 0.04, MAT.stoneLight, x, top + 0.012, z, { receive: true });
  }
}

function buildStairsAndStones(parent, avoidPts) {
  // Stairs down from house 1 terrace (through the wall gap) to the terrace walk
  addStoneSteps(parent, -9.0, -8.86, 0.25, 0.62, [1.38, 1.12, 0.86, 0.6, 0.36, 0.13], [MAT.stone, MAT.stoneLight, MAT.stoneWarm]);
  // Steps from the lower terrace up to the terracotta house door (front of wall W1)
  addStoneSteps(parent, -10.53, -7.56, 0.225, 0.6, [0.46, 0.3, 0.14], [MAT.stoneLight, MAT.stone]);

  // Stepping stones along the garden paths
  const rng = mulberry32(5521);
  const stones = [];
  for (const pl of HILL_PATHS) {
    for (let s = 0; s < pl.length - 1; s++) {
      const [x1, z1] = pl[s], [x2, z2] = pl[s + 1];
      const L = Math.hypot(x2 - x1, z2 - z1);
      const n = Math.max(1, Math.round(L / 0.46));
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n;
        let x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t;
        // small alternating lateral offset
        const px = -(z2 - z1) / L, pz = (x2 - x1) / L;
        const off = (rng() - 0.5) * 0.12;
        x += px * off; z += pz * off;
        // keep the last stops clear of the stair foot & walls
        if (x < -8.6 && z > -7.95) continue; // stair foot
        stones.push({ x, z, r: 0.17 + rng() * 0.055 });
      }
    }
  }
  stones.forEach((st, i) => {
    const y = meshHillHeight(st.x, st.z);
    const mat = i % 3 === 0 ? MAT.stoneLight : i % 3 === 1 ? MAT.stone : MAT.stoneWarm;
    const seg = 7 + (i % 3);
    const geo = cylG(st.r * 0.94, st.r, 0.06, seg);
    const mesh = mk(geo, mat, { parent, pos: [st.x, y + 0.022, st.z], rot: [0, rng() * TAU, 0] });
    mesh.scale.set(1 + (rng() - 0.5) * 0.18, 1, 1 - rng() * 0.14);
    edge(mesh, 0.36, 40);
    avoidPts.push([st.x, st.z, st.r + 0.08]);
  });
}

// ===========================================================================
// 1c. FOLIAGE, TREES, BOULDERS & SHRINE
// ===========================================================================
function addBroadleaf(parent, x, z, height, spread, seed, swayList) {
  const rng = mulberry32(seed);
  const y = meshHillHeight(x, z) - 0.04;
  const g = group('tree', parent);
  g.position.set(x, y, z);
  g.rotation.y = rng() * TAU;

  const trunkH = height * 0.46;
  const lean = (rng() - 0.5) * 0.14;
  const trunk = mk(cylG(0.62, 1, 1, 7), rng() > 0.55 ? MAT.woodDark : MAT.wood, {
    parent: g, pos: [0, trunkH / 2 + 0.05, 0], scale: [spread * 0.15, trunkH + 0.1, spread * 0.15], rot: [lean * 0.5, 0, lean], cast: true,
  });
  edge(trunk, 0.4, 55);
  // two little root flares
  for (const a of [0.6, 3.4]) {
    mk(ICO1, MAT.woodDark, { parent: g, pos: [Math.sin(a) * spread * 0.12, 0.05, Math.cos(a) * spread * 0.12], scale: [spread * 0.17, spread * 0.1, spread * 0.17], rot: [rng(), rng(), rng()], cast: false });
  }

  const canopy = group('canopy', g);
  canopy.position.set(-lean * trunkH * 0.6, trunkH + 0.02, 0);

  const topMat = rng() > 0.4 ? LEAF_MATS[0] : LEAF_MATS[1];
  const midMat = rng() > 0.5 ? LEAF_MATS[1] : LEAF_MATS[2];
  const lowMat = rng() > 0.45 ? LEAF_MATS[2] : LEAF_MATS[3];
  const blob = (px, py, pz, r, mat, sq = 0.92) => {
    const b = mk(ICO1, mat, { parent: canopy, pos: [px, py, pz], scale: [r, r * sq, r], rot: [rng() * TAU, rng() * TAU, rng() * TAU], cast: true });
    outlineHull(b, { scale: 1.065, color: COLORS.leafInk });
    return b;
  };
  // main crown, sunlit top, drooping side clusters
  blob(0, spread * 0.5, 0, spread * 0.98, midMat, 0.9);
  blob(spread * 0.14, spread * 1.02, -spread * 0.06, spread * 0.7, topMat, 0.9);
  const nSide = 3 + (rng() > 0.5 ? 1 : 0);
  const a0 = rng() * TAU;
  for (let i = 0; i < nSide; i++) {
    const a = a0 + (i / nSide) * TAU + (rng() - 0.5) * 0.4;
    const rr = spread * (0.52 + rng() * 0.14);
    const px = Math.sin(a) * spread * 0.62, pz = Math.cos(a) * spread * 0.62;
    const py = spread * (0.2 + rng() * 0.36);
    blob(px, py, pz, rr, py < spread * 0.34 ? lowMat : (i % 2 ? midMat : topMat), 0.86);
  }
  swayList.push({ obj: canopy, phase: rng() * TAU, amp: 0.011 + rng() * 0.012, axis: 'z' });
  return g;
}

function cylBetween(parent, a, b, rA, rB, mat, opts = {}) {
  const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = dir.length();
  const mesh = new THREE.Mesh(cylG(rB, rA, 1, 8), mat);
  mesh.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  mesh.scale.set(1, len, 1);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = opts.cast === true;
  mesh.receiveShadow = true;
  if (opts.parent) opts.parent.add(mesh);
  return mesh;
}

function addPine(parent, x, z, height, spread, seed, swayList) {
  const rng = mulberry32(seed);
  const y = meshHillHeight(x, z) - 0.04;
  const g = group('pine', parent);
  g.position.set(x, y, z);
  g.rotation.y = rng() * TAU;
  const h = height;
  const bark = toon(0x8a6752);
  const p0 = [0, -0.05, 0];
  const p1 = [spread * 0.14, h * 0.34, spread * 0.06];
  const p2 = [-spread * 0.1, h * 0.64, -spread * 0.04];
  const p3 = [spread * 0.05, h * 0.93, spread * 0.03];
  cylBetween(g, p0, p1, spread * 0.17, spread * 0.13, bark, { cast: true });
  cylBetween(g, p1, p2, spread * 0.13, spread * 0.1, bark, { cast: true });
  cylBetween(g, p2, p3, spread * 0.1, spread * 0.065, bark, { cast: true });

  const canopy = group('pine-canopy', g);
  canopy.position.set(0, h * 0.42, 0);
  const off = [0, -h * 0.42, 0];
  // pad positions are in canopy-local space (canopy sits 0.42h above the base)
  const pads = [
    { p: [spread * 0.62, h * 0.1, spread * 0.2], r: spread * 0.62, mats: [LEAF_MATS[2], LEAF_MATS[3]] },
    { p: [-spread * 0.6, h * 0.26, -spread * 0.12], r: spread * 0.56, mats: [LEAF_MATS[1], LEAF_MATS[2]] },
    { p: [spread * 0.42, h * 0.44, -spread * 0.1], r: spread * 0.5, mats: [LEAF_MATS[0], LEAF_MATS[1]] },
    { p: [spread * 0.02, h * 0.58, spread * 0.02], r: spread * 0.42, mats: [LEAF_MATS[1], LEAF_MATS[0]] },
  ];
  const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const srcBase = [
    lerp3(p1, p2, 0.6), lerp3(p2, p3, 0.15), lerp3(p2, p3, 0.76), p3,
  ];
  for (let pi = 0; pi < pads.length; pi++) {
    const pad = pads[pi];
    const sb = srcBase[pi];
    const src = [sb[0], sb[1] + off[1], sb[2]];
    if (pi < 3) cylBetween(canopy, src, [pad.p[0] * 0.78, pad.p[1] - 0.02, pad.p[2] * 0.78], spread * 0.055, spread * 0.035, bark, { cast: true });
    for (let i = 0; i < 2; i++) {
      const r = pad.r * (i === 0 ? 1 : 0.72);
      const b = mk(ICO1, pad.mats[i % 2], {
        parent: canopy,
        pos: [pad.p[0] + (i ? pad.r * 0.35 : -pad.r * 0.12), pad.p[1] + (i ? 0.02 : 0), pad.p[2] + (i ? -pad.r * 0.18 : pad.r * 0.12)],
        scale: [r, r * 0.4, r * 0.86], rot: [rng() * 0.3, rng() * TAU, rng() * 0.3], cast: true,
      });
      outlineHull(b, { scale: 1.06, color: COLORS.leafInk });
    }
  }
  swayList.push({ obj: canopy, phase: rng() * TAU, amp: 0.006, axis: 'z' });
  return g;
}

function inPadRect(x, z, extra = 0) {
  for (const p of HILL_PADS) {
    const dx = x - p.x, dz = z - p.z;
    const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
    const lx = dx * c - dz * s, lz = dx * s + dz * c;
    if (Math.abs(lx) < p.hx + extra && Math.abs(lz) < p.hz + extra) return true;
  }
  return false;
}

function buildTrees(parent, swayList) {
  const TREES = [
    // back / upper silhouette
    [-11.55, -11.68, 2.05, 0.72, 11],
    [-9.95, -11.86, 1.8, 0.7, 12],
    [-8.95, -11.88, 1.55, 0.62, 13],
    [-7.05, -11.9, 1.3, 0.5, 14],
    [-5.86, -11.78, 1.25, 0.42, 15],
    [-11.8, -11.72, 1.3, 0.42, 16],
    [-11.62, -10.45, 2.0, 0.72, 17],
    [-11.45, -8.25, 1.42, 0.56, 18],
    [-11.66, -8.02, 1.28, 0.45, 19],
    [-11.5, -7.46, 0.86, 0.32, 20],
    [-11.15, -10.25, 1.22, 0.46, 21],
    [-8.45, -11.18, 1.42, 0.54, 22],
    // right flank grove around house 2
    [-5.9, -10.1, 1.25, 0.42, 23],
    [-5.9, -7.95, 1.05, 0.38, 24],
    [-5.9, -9.3, 1.08, 0.38, 25],
    // village yard accents
    [-7.3, -9.35, 1.26, 0.44, 26],
    [-6.95, -9.0, 0.96, 0.38, 27],
    [-5.95, -7.6, 0.9, 0.32, 28],
  ];
  const PINES = [
    [-11.38, -9.15, 2.25, 0.62, 41],
    [-6.26, -11.5, 2.1, 0.52, 42],
  ];
  const treePts = [];
  for (const [x, z, h, sp, seed] of TREES) {
    addBroadleaf(parent, x, z, h, sp, seed * 97 + 3, swayList);
    treePts.push([x, z, sp * 0.3]);
  }
  for (const [x, z, h, sp, seed] of PINES) {
    addPine(parent, x, z, h, sp, seed * 89 + 5, swayList);
    treePts.push([x, z, sp * 0.3]);
  }
  return treePts;
}

function buildScatter(parent, avoid, rng) {
  const okSpot = (x, z, clearance = 0.3) => {
    if (x < HX0 + 0.32 || x > HX1 - 0.46 || z < HZ0 + 0.3 || z > HZ1 - 0.44) return false;
    if (inPadRect(x, z, 0.16)) return false;
    if (pathDistance(x, z) < clearance) return false;
    for (const a of avoid) {
      if (Math.hypot(x - a[0], z - a[1]) < a[2] + 0.08) return false;
    }
    return true;
  };

  // --- low bushes (instanced icosahedron blobs) ---
  const bushCount = 44;
  const bushes = new THREE.InstancedMesh(ICO1, toon(0xffffff), bushCount);
  bushes.name = 'hill-bushes';
  bushes.castShadow = true;
  bushes.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const bushCols = [COLORS.leafLight, COLORS.leaf, COLORS.leafMid, COLORS.leaf, COLORS.leafDark, COLORS.leafLight];
  let placed = 0, guard = 0;
  const bushPts = [];
  while (placed < bushCount && guard++ < 1400) {
    // bias scatter toward the sunny low slopes & edges
    const x = lerp(HX0 + 0.3, HX1 - 0.2, rng());
    const z = lerp(HZ0 + 0.3, HZ1 - 0.25, rng());
    if (!okSpot(x, z, 0.34)) continue;
    const h = meshHillHeight(x, z);
    const s = 0.15 + rng() * 0.17;
    dummy.position.set(x, h + s * 0.55, z);
    dummy.scale.set(s * (1 + rng() * 0.4), s * 0.8, s * (1 + rng() * 0.3));
    dummy.rotation.set(rng() * 0.4, rng() * TAU, rng() * 0.4);
    dummy.updateMatrix();
    bushes.setMatrixAt(placed, dummy.matrix);
    col.setHex(bushCols[Math.floor(rng() * bushCols.length) % bushCols.length]);
    col.offsetHSL((rng() - 0.5) * 0.02, 0, (rng() - 0.5) * 0.05);
    bushes.setColorAt(placed, col);
    bushPts.push([x, z, h, s]);
    placed++;
  }
  bushes.count = placed;
  bushes.instanceMatrix.needsUpdate = true;
  if (bushes.instanceColor) bushes.instanceColor.needsUpdate = true;
  if (bushes.computeBoundingSphere) bushes.computeBoundingSphere();
  parent.add(bushes);

  // --- wildflowers: clusters of tiny coloured dots near bushes & paths ---
  const flowerTotal = 168;
  const flowers = new THREE.InstancedMesh(ICO0, toon(0xffffff), flowerTotal);
  flowers.name = 'hill-wildflowers';
  flowers.castShadow = false;
  flowers.receiveShadow = false;
  let fi = 0;
  // seed cluster centres: from bushes plus some path-side spots
  const clusters = [];
  for (let i = 0; i < bushPts.length && clusters.length < 30; i += 2) {
    const b = bushPts[Math.floor(rng() * bushPts.length)];
    clusters.push([b[0] + (rng() - 0.5) * 0.55, b[1] + (rng() - 0.5) * 0.55]);
  }
  let cg = 0;
  while (fi < flowerTotal && cg++ < 600) {
    const c = clusters[cg % clusters.length];
    const x = c[0] + (rng() - 0.5) * 0.8, z = c[1] + (rng() - 0.5) * 0.8;
    if (!okSpot(x, z, 0.12) || inPadRect(x, z, -0.02)) continue;
    const h = meshHillHeight(x, z);
    const s = 0.032 + rng() * 0.024;
    dummy.position.set(x, h + 0.045 + rng() * 0.085, z);
    dummy.scale.set(s, s, s);
    dummy.rotation.set(rng() * TAU, rng() * TAU, 0);
    dummy.updateMatrix();
    flowers.setMatrixAt(fi, dummy.matrix);
    col.setHex(FLOWER_HEX[Math.floor(rng() * FLOWER_HEX.length) % FLOWER_HEX.length]);
    flowers.setColorAt(fi, col);
    fi++;
  }
  flowers.count = fi;
  flowers.instanceMatrix.needsUpdate = true;
  if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
  if (flowers.computeBoundingSphere) flowers.computeBoundingSphere();
  parent.add(flowers);

  // --- garden boulders ---
  const rocks = [
    [-11.72, -8.55, 0.34, 0], [-10.95, -7.42, 0.25, 1], [-6.02, -8.6, 0.22, 0],
    [-5.5, -10.75, 0.27, 2], [-9.9, -10.85, 0.34, 1], [-11.6, -11.0, 0.36, 0],
    [-6.2, -11.62, 0.3, 2], [-7.95, -7.42, 0.24, 1], [-10.85, -10.95, 0.26, 0],
  ];
  const rockMats = [MAT.stone, MAT.stoneDark, MAT.stoneWarm];
  for (const [x, z, r, mi] of rocks) {
    const y = meshHillHeight(x, z);
    const m = mk(ICO1, rockMats[mi], {
      parent, pos: [x, y + r * 0.42, z], scale: [r * (1 + (rng() - 0.5) * 0.3), r * 0.72, r * (1 + (rng() - 0.5) * 0.3)],
      rot: [rng() * 0.5, rng() * TAU, rng() * 0.5], cast: true,
    });
    edge(m, 0.42, 24);
  }
}

function addStoneLantern(parent, x, z, y, yaw = 0) {
  const g = group('stone-lantern', parent);
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  mk(cylG(0.14, 0.2, 0.08, 6), MAT.stone, { parent: g, pos: [0, 0.04, 0], cast: true, edge: true, edgeOpacity: 0.45 });
  mk(cylG(0.06, 0.08, 0.28, 8), MAT.stone, { parent: g, pos: [0, 0.22, 0], cast: true, edge: true, edgeOpacity: 0.4 });
  mk(cylG(0.17, 0.1, 0.07, 6), MAT.stoneLight, { parent: g, pos: [0, 0.39, 0], cast: true, edge: true, edgeOpacity: 0.45 });
  const fire = 0.53;
  bx(g, 0.2, 0.17, 0.2, MAT.stone, 0, fire, 0, { cast: true, edge: true, edgeOpacity: 0.45 });
  // warm little light windows on four faces
  for (const [dx, dz, ry] of [[0, 0.104, 0], [0.104, 0, Math.PI / 2], [0, -0.104, Math.PI], [-0.104, 0, -Math.PI / 2]]) {
    const w = mk(new THREE.PlaneGeometry(0.085, 0.095), WARM_GLOW, { parent: g, pos: [dx, fire, dz], rot: [0, ry, 0], receive: false });
    w.castShadow = false;
  }
  const roof = mk(cylG(0.02, 0.24, 0.15, 6), MAT.stoneLight, { parent: g, pos: [0, fire + 0.155, 0], cast: true, edge: true, edgeOpacity: 0.5 });
  roof.name = 'lantern-roof';
  mk(ICO1, MAT.stone, { parent: g, pos: [0, fire + 0.27, 0], scale: [0.05, 0.055, 0.05], cast: true });
  return g;
}

function buildShrine(parent) {
  // Approach lanterns
  addStoneLantern(parent, -6.86, -7.78, meshHillHeight(-6.86, -7.78), 0.3);
  addStoneLantern(parent, -9.58, -8.28, meshHillHeight(-9.58, -8.28), -0.2);
  addStoneLantern(parent, -10.2, -11.64, meshHillHeight(-10.2, -11.64), 0.3);

  const g = group('hill-shrine', parent);
  g.position.set(SHRINE_PAD.x, 3.02, SHRINE_PAD.z);
  g.rotation.y = 0.85;
  // stone platform (kept clear of the house 1 roof behind-left)
  bx(g, 0.86, 0.24, 0.76, MAT.stone, 0, 0.03, 0.02, { cast: true, edge: true, edgeOpacity: 0.5 });
  bx(g, 0.74, 0.1, 0.64, MAT.stoneLight, 0, 0.14, 0.02, { cast: true, edge: true, edgeOpacity: 0.5 });
  // tiny step
  bx(g, 0.42, 0.08, 0.15, MAT.stoneLight, 0, 0.06, 0.46, { cast: true, edge: true, edgeOpacity: 0.45 });

  // wooden shrine hut
  const hut = group('shrine-hut', g);
  hut.position.set(0, 0.19, -0.15);
  bx(hut, 0.4, 0.36, 0.3, MAT.plaster, 0, 0.18, 0, { cast: true, edge: true, edgeOpacity: 0.5 });
  for (const sx of [-0.19, 0.19]) for (const sz of [-0.14, 0.14]) {
    bx(hut, 0.05, 0.38, 0.05, MAT.woodDark, sx, 0.19, sz, { cast: true, edge: true, edgeOpacity: 0.4 });
  }
  // lattice doors with warm inner glow
  const glow = mk(planeG(0.22, 0.19), WARM_GLOW, { parent: hut, pos: [0, 0.16, 0.156], receive: false });
  glow.castShadow = false;
  for (let i = -2; i <= 2; i++) bx(hut, 0.013, 0.21, 0.012, MAT.woodDark, i * 0.044, 0.16, 0.164);
  bx(hut, 0.26, 0.015, 0.014, MAT.woodDark, 0, 0.16, 0.165);
  // offering box
  bx(hut, 0.18, 0.085, 0.09, MAT.wood, 0, 0.045, 0.22, { cast: true, edge: true, edgeOpacity: 0.45 });
  // gabled roof (indigo-grey) with deep eaves
  toCanopyRoof(hut, 0.46, 0.32, 0.36, 0.18, texturedMats().roofIndigo, MAT.roofTileDark);
  // torii gate on the platform front
  const torii = group('torii', g);
  torii.position.set(0, 0.19, 0.27);
  const vermilion = toon(0xee6a52);
  for (const sx of [-0.15, 0.15]) {
    mk(cylG(0.026, 0.034, 0.5, 8), vermilion, { parent: torii, pos: [sx, 0.25, 0], cast: true });
    mk(cylG(0.046, 0.046, 0.05, 8), MAT.inkSoft, { parent: torii, pos: [sx, 0.025, 0], cast: true });
  }
  bx(torii, 0.48, 0.05, 0.055, vermilion, 0, 0.42, 0, { cast: true, edge: true, edgeOpacity: 0.4 });
  bx(torii, 0.4, 0.04, 0.042, vermilion, 0, 0.52, 0, { cast: true, edge: true, edgeOpacity: 0.4 });
  bx(torii, 0.045, 0.1, 0.038, vermilion, 0, 0.47, 0, { cast: true });
  // curved lintel: center + slightly upturned ends
  bx(torii, 0.38, 0.052, 0.08, vermilion, 0, 0.58, 0, { cast: true, edge: true, edgeOpacity: 0.4 });
  for (const sx of [-1, 1]) {
    bx(torii, 0.15, 0.048, 0.075, vermilion, sx * 0.245, 0.6, 0, { rot: [0, 0, sx * 0.24], cast: true, edge: true, edgeOpacity: 0.4 });
  }
  // tiny rope with paper streamers (shimenawa)
  const rope = mk(cylG(0.018, 0.018, 0.28, 6), toon(0xd9c08c), { parent: torii, pos: [0, 0.38, 0.032], rot: [0, 0, Math.PI / 2], cast: false });
  rope.name = 'shimenawa';
  for (const sx of [-0.075, 0.035]) bx(torii, 0.038, 0.075, 0.008, MAT.white, sx, 0.335, 0.042, { cast: false });
  return g;
}

// Small gable roof helper used by the shrine hut: ridge along local X.
function toCanopyRoof(parent, w, d, wallTop, rise, slabMat, ridgeMat, eave = 0.12) {
  const D = d / 2 + eave;
  const th = Math.atan2(rise, D);
  const S = Math.hypot(D, rise);
  const L = w + eave * 2;
  const yEave = wallTop - 0.02;
  const ridgeY = yEave + rise;
  const su = Math.max(1, Math.round(L / 0.32)), sv = Math.max(1, Math.round(S / 0.3));
  for (const sgn of [1, -1]) {
    const slab = mk(boxUV(L, 0.045, S, su, sv), slabMat, {
      parent, pos: [0, yEave + rise / 2, sgn * D / 2], rot: [sgn * th, 0, 0], cast: true, edge: true, edgeOpacity: 0.45,
    });
    slab.name = 'shrine-roof';
  }
  mk(cylG(0.05, 0.05, L + 0.06, 7), ridgeMat, { parent, pos: [0, ridgeY + 0.03, 0], rot: [0, 0, Math.PI / 2], cast: true });
  for (const sx of [-1, 1]) bx(parent, 0.06, 0.13, 0.1, ridgeMat, sx * (L / 2 + 0.02), ridgeY + 0.05, 0, { cast: true, edge: true, edgeOpacity: 0.4 });
  return { ridgeY, L, D };
}

function buildEntranceSign(parent) {
  const g = group('town-sign', parent);
  g.position.set(-6.7, meshHillHeight(-6.7, -7.14), -7.14);
  g.rotation.y = 0.06;
  bx(g, 0.075, 1.02, 0.075, MAT.woodDark, 0, 0.51, 0, { cast: true, edge: true, edgeOpacity: 0.45 });
  bx(g, 0.36, 0.05, 0.14, MAT.roofTileDark, 0, 1.04, 0, { cast: true, edge: true, edgeOpacity: 0.45 });
  bx(g, 0.09, 0.06, 0.24, MAT.stone, 0, 0.03, 0, { cast: false, edge: true, edgeOpacity: 0.4 });
  const plate = textPlate('潮見町', {
    width: 0.26, height: 0.7, vertical: true, bg: '#eddcb9', color: '#3d2d25', border: '#8f6950', borderWidth: 10,
    radius: 14, texW: 160, texH: 420, fontSize: 118, weight: 800,
  });
  plate.position.set(0, 0.66, 0.044);
  g.add(plate);
  bx(g, 0.3, 0.74, 0.03, MAT.wood, 0, 0.66, 0.02, { cast: true, edge: true, edgeOpacity: 0.45 });
  return g;
}

// ===========================================================================
// 2. VILLAGE HOUSES (瓦顶民家)
// ===========================================================================
function planeG(w, h) {
  return cachedGeo(`p|${w.toFixed(3)}|${h.toFixed(3)}`, () => new THREE.PlaneGeometry(w, h));
}
function halfSphereG(r) {
  return cachedGeo(`hs|${r.toFixed(3)}`, () => new THREE.SphereGeometry(r, 12, 6, 0, TAU, 0, Math.PI / 2));
}

// Position + yaw on one of the four vertical faces of a house block.
// u runs along local +X for F/B, along local +Z for R/L. `out` pushes the plane outward.
function facePos(face, u, y, out, w, d) {
  if (face === 'F') return { pos: [u, y, d / 2 + out], ry: 0 };
  if (face === 'B') return { pos: [-u, y, -d / 2 - out], ry: Math.PI };
  if (face === 'R') return { pos: [w / 2 + out, y, u], ry: Math.PI / 2 };
  return { pos: [-w / 2 - out, y, u], ry: -Math.PI / 2 };
}

function addWindow(g, face, u, y, w, h, texOpts, dims, frameMat = MAT.woodDark) {
  const fp = facePos(face, u, y, 0.036, dims.w, dims.d);
  const mesh = mk(planeG(w, h), basicTexMat(windowTexture(texOpts)), { parent: g, pos: fp.pos, rot: [0, fp.ry, 0], receive: false });
  mesh.castShadow = false;
  const lp = facePos(face, u, y + h / 2 + 0.032, 0.045, dims.w, dims.d);
  const sp = facePos(face, u, y - h / 2 - 0.03, 0.055, dims.w, dims.d);
  bx(g, w + 0.14, 0.055, 0.07, frameMat, lp.pos[0], lp.pos[1], lp.pos[2], { rot: [0, fp.ry, 0], cast: true, edge: true, edgeOpacity: 0.45 });
  bx(g, w + 0.17, 0.05, 0.09, frameMat, sp.pos[0], sp.pos[1], sp.pos[2], { rot: [0, fp.ry, 0], cast: true, edge: true, edgeOpacity: 0.45 });
  return mesh;
}

function addDoor(g, u, w, h, kind, floor, dims, opts = {}) {
  const fp = facePos('F', u, floor + h / 2 + 0.012, 0.04, dims.w, dims.d);
  const mesh = mk(planeG(w, h), basicTexMat(doorTexture(kind)), { parent: g, pos: fp.pos, rot: [0, 0, 0], receive: false });
  mesh.castShadow = false;
  const fm = opts.frameMat ?? MAT.woodDark;
  for (const sx of [-1, 1]) {
    bx(g, 0.055, h + 0.07, 0.075, fm, u + sx * (w / 2 + 0.03), floor + (h + 0.07) / 2, dims.d / 2 + 0.048, { cast: true, edge: true, edgeOpacity: 0.45 });
  }
  bx(g, w + 0.2, 0.06, 0.085, fm, u, floor + h + 0.075, dims.d / 2 + 0.052, { cast: true, edge: true, edgeOpacity: 0.45 });
  if (opts.hood) {
    mk(boxG(w + 0.34, 0.05, 0.3), opts.hoodMat ?? MAT.roofTileDark, { parent: g, pos: [u, floor + h + 0.2, dims.d / 2 + 0.15], rot: [0.42, 0, 0], cast: true, edge: true, edgeOpacity: 0.5 });
    for (const sx of [-1, 1]) {
      bx(g, 0.04, 0.04, 0.27, fm, u + sx * (w / 2 + 0.07), floor + h + 0.125, dims.d / 2 + 0.13, { rot: [0.5, 0, 0], cast: false });
    }
  }
  return mesh;
}

function addFlowerPot(parent, x, y, z, rng, kind = 0) {
  const g = group('flower-pot', parent);
  g.position.set(x, y, z);
  g.rotation.y = rng() * TAU;
  const potMat = kind % 3 === 0 ? MAT.pot : kind % 3 === 1 ? MAT.potBlue : MAT.cream;
  const r = 0.085 + rng() * 0.03;
  mk(cylG(r, r * 0.72, r * 1.35, 10), potMat, { parent: g, pos: [0, r * 0.67, 0], cast: true, edge: true, edgeOpacity: 0.4 });
  mk(cylG(r * 0.86, r * 0.86, 0.02, 10), MAT.soil, { parent: g, pos: [0, r * 1.34, 0] });
  for (let i = 0; i < 3; i++) {
    const a = rng() * TAU, o = r * 0.34 * rng();
    mk(ICO1, LEAF_MATS[1 + Math.floor(rng() * 2)], {
      parent: g, pos: [Math.sin(a) * o, r * 1.56 + rng() * r * 0.5, Math.cos(a) * o],
      scale: [r * 0.72, r * 0.62, r * 0.72], rot: [rng(), rng() * TAU, rng()], cast: true,
    });
  }
  const fmat = toon(FLOWER_HEX[Math.floor(rng() * FLOWER_HEX.length) % FLOWER_HEX.length]);
  for (let i = 0; i < 4; i++) {
    const a = rng() * TAU, o = r * 0.55 * rng();
    mk(ICO0, fmat, { parent: g, pos: [Math.sin(a) * o, r * 1.96 + rng() * r * 0.55, Math.cos(a) * o], scale: 0.028 + rng() * 0.014, rot: [rng(), rng(), 0] });
  }
  return g;
}

function addAC(parent, x, y, z, yaw = 0) {
  const g = group('ac-unit', parent);
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  bx(g, 0.44, 0.3, 0.16, MAT.offWhite, 0, 0.17, 0, { cast: true, edge: true, edgeOpacity: 0.42 });
  bx(g, 0.47, 0.03, 0.2, MAT.silverLight, 0, 0.345, 0, { cast: true, edge: true, edgeOpacity: 0.4 });
  mk(new THREE.TorusGeometry(0.095, 0.017, 6, 18), MAT.silver, { parent: g, pos: [-0.05, 0.17, 0.085], receive: false });
  mk(cylG(0.085, 0.085, 0.016, 14), MAT.inkSoft, { parent: g, pos: [-0.05, 0.17, 0.079], rot: [Math.PI / 2, 0, 0], receive: false });
  for (let i = 0; i < 3; i++) bx(g, 0.15, 0.011, 0.012, MAT.steel, -0.05, 0.125 + i * 0.045, 0.088, { receive: false });
  for (let i = 0; i < 4; i++) bx(g, 0.012, 0.022, 0.11, MAT.silver, 0.222, 0.1 + i * 0.045, 0, { receive: false });
  for (const sx of [-0.16, 0.16]) bx(g, 0.06, 0.05, 0.15, MAT.steel, sx, 0.012, 0, { receive: false });
  return g;
}

function addPropane(parent, x, y, z, yaw = 0) {
  const g = group('propane', parent);
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  for (const [dx, c] of [[-0.115, MAT.silverLight], [0.115, MAT.white]]) {
    mk(cylG(0.098, 0.098, 0.42, 12), c, { parent: g, pos: [dx, 0.21, 0], cast: true, edge: true, edgeOpacity: 0.4 });
    mk(halfSphereG(0.098), c, { parent: g, pos: [dx, 0.42, 0], cast: true });
    mk(cylG(0.042, 0.052, 0.07, 8), MAT.steel, { parent: g, pos: [dx, 0.535, 0], cast: true, edge: true, edgeOpacity: 0.4 });
    mk(cylG(0.1, 0.1, 0.032, 12), MAT.tealPaint, { parent: g, pos: [dx, 0.3, 0] });
  }
  bx(g, 0.42, 0.025, 0.03, MAT.woodDark, 0, 0.25, 0.1, { receive: false });
  return g;
}

function addMailbox(parent, x, y, z, yaw = 0) {
  const g = group('mailbox', parent);
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  bx(g, 0.05, 0.52, 0.05, MAT.woodDark, 0, 0.26, 0, { cast: true, edge: true, edgeOpacity: 0.45 });
  bx(g, 0.2, 0.15, 0.28, MAT.red, 0, 0.58, 0.03, { cast: true, edge: true, edgeOpacity: 0.5 });
  bx(g, 0.21, 0.03, 0.29, MAT.redDeep, 0, 0.665, 0.03, { cast: true });
  bx(g, 0.06, 0.015, 0.12, MAT.inkSoft, 0, 0.61, 0.172, { receive: false });
  bx(g, 0.012, 0.075, 0.04, MAT.yellow, 0.108, 0.6, 0.08, { receive: false });
  return g;
}

function addLaundry(parent, x, y, z, yaw, swayList, seed) {
  const rng = mulberry32(seed);
  const g = group('laundry', parent);
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  for (const sx of [-0.42, 0.42]) {
    mk(cylG(0.022, 0.03, 1.06, 8), MAT.steel, { parent: g, pos: [sx, 0.53, 0], cast: true, edge: true, edgeOpacity: 0.4 });
    mk(cylG(0.06, 0.07, 0.04, 8), MAT.concrete, { parent: g, pos: [sx, 0.02, 0], cast: false });
  }
  mk(cylG(0.017, 0.017, 1.02, 8), MAT.steel, { parent: g, pos: [0, 0.99, 0], rot: [0, 0, Math.PI / 2], cast: true });
  const cloths = [
    { x: -0.29, w: 0.25, h: 0.36, c: 0xfdfcf5 }, { x: 0.0, w: 0.2, h: 0.27, c: COLORS.coral }, { x: 0.27, w: 0.16, h: 0.34, c: 0x8fd0d0 },
  ];
  for (let i = 0; i < cloths.length; i++) {
    const cl = cloths[i];
    const pivot = group('cloth', g);
    pivot.position.set(cl.x, 0.985, 0);
    const mesh = bx(pivot, cl.w, cl.h, 0.014, toon(cl.c), 0, -cl.h / 2 - 0.012, 0, { cast: true, receive: false });
    edge(mesh, 0.32, 30);
    swayList.push({ obj: pivot, phase: i * 1.7 + rng() * 0.6, amp: 0.17, axis: 'x', cloth: true });
  }
  return g;
}

function addAntenna(parent, x, y, z, yaw = 0) {
  const g = group('tv-antenna', parent);
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  mk(cylG(0.016, 0.024, 0.95, 6), MAT.steel, { parent: g, pos: [0, 0.475, 0], cast: true });
  mk(cylG(0.014, 0.014, 0.74, 6), MAT.steel, { parent: g, pos: [0.18, 0.86, 0], rot: [0, 0, Math.PI / 2], cast: true });
  const bars = [[-0.02, 0.3], [0.12, 0.4], [0.26, 0.36], [0.4, 0.26]];
  for (const [xx, ll] of bars) {
    mk(cylG(0.01, 0.01, ll, 5), MAT.steel, { parent: g, pos: [xx + 0.04, 0.86, 0], rot: [Math.PI / 2, 0, 0], cast: false });
  }
  mk(cylG(0.01, 0.01, 0.3, 5), MAT.steel, { parent: g, pos: [0.18, 0.98, 0], cast: false });
  return g;
}

// Indigo / warm tiled gable roof with ridge, end caps, fascia, rafters and gable infill.
function addGableRoof(g, w, d, wallTop, ridgeH, o) {
  const eave = o.eave ?? 0.3;
  const drop = o.drop ?? 0.05;
  const D = d / 2 + eave;
  const th = Math.atan2(ridgeH, D);
  const S = Math.hypot(D, ridgeH);
  const L = w + eave * 2;
  const yEave = wallTop - drop;
  const ridgeY = yEave + ridgeH;
  const slabH = 0.07;
  const su = Math.max(1, Math.round(L / 0.72));
  const sv = Math.max(1, Math.round(S / 0.6));
  for (const sgn of [1, -1]) {
    const slab = mk(boxUV(L, slabH, S, su, sv), o.slabMat, {
      parent: g, pos: [0, yEave + ridgeH / 2, sgn * D / 2], rot: [sgn * th, 0, 0], cast: true, edge: true, edgeOpacity: 0.55,
    });
    slab.name = 'roof-slab';
    // eave fascia + bargeboard-ish trim
    bx(g, L + 0.02, 0.075, 0.055, o.trimMat, 0, yEave + 0.005, sgn * (D + 0.004), { cast: true, edge: true, edgeOpacity: 0.5 });
  }
  // gable infill (pentagon follows the roof underside)
  const kneeRise = (ridgeH * eave) / D - drop;
  const apexRise = ridgeH - drop - 0.03;
  const shape = new THREE.Shape();
  shape.moveTo(-d / 2, 0);
  shape.lineTo(d / 2, 0);
  shape.lineTo(d / 2, kneeRise);
  shape.lineTo(0, apexRise);
  shape.lineTo(-d / 2, kneeRise);
  shape.closePath();
  const gGeo = cachedGeo(`gable|${d.toFixed(3)}|${kneeRise.toFixed(3)}|${apexRise.toFixed(3)}`, () => new THREE.ShapeGeometry(shape));
  for (const sx of [1, -1]) {
    const gm = mk(gGeo, o.gableMat, { parent: g, pos: [sx * (w / 2 + 0.012), wallTop, 0], rot: [0, (sx * Math.PI) / 2, 0], cast: false });
    edge(gm, 0.5, 20);
    // gable tie beam + king post
    bx(g, 0.055, 0.065, d * 0.84, o.trimMat, sx * (w / 2 + 0.03), wallTop + 0.075, 0, { cast: false, edge: true, edgeOpacity: 0.4 });
    bx(g, 0.055, Math.max(0.12, apexRise - 0.16), 0.06, o.trimMat, sx * (w / 2 + 0.03), wallTop + apexRise * 0.5 + 0.02, 0, { cast: false });
  }
  // ridge beam with decorative bands + onigawara end caps
  const ridge = mk(cylG(0.072, 0.072, L + 0.06, 10), o.ridgeMat, { parent: g, pos: [0, ridgeY + 0.05, 0], rot: [0, 0, Math.PI / 2], cast: true });
  edge(ridge, 0.42, 40);
  for (const rx of [-L * 0.34, 0, L * 0.34]) {
    mk(cylG(0.086, 0.086, 0.055, 10), o.ridgeMat, { parent: g, pos: [rx, ridgeY + 0.05, 0], rot: [0, 0, Math.PI / 2], cast: true });
  }
  for (const sx of [1, -1]) {
    bx(g, 0.1, 0.2, 0.17, o.ridgeMat, sx * (L / 2 + 0.07), ridgeY + 0.1, 0, { cast: true, edge: true, edgeOpacity: 0.55 });
    bx(g, 0.06, 0.075, 0.22, o.ridgeMat, sx * (L / 2 + 0.1), ridgeY + 0.2, 0, { rot: [0, 0, -sx * 0.35], cast: true, edge: true, edgeOpacity: 0.5 });
  }
  // rafter tails under both eaves
  const nR = Math.max(4, Math.round(w / 0.31));
  for (let i = 0; i < nR; i++) {
    const rx = lerp(-(w / 2 + eave * 0.5), w / 2 + eave * 0.5, i / (nR - 1));
    for (const sgn of [1, -1]) {
      const rz = sgn * (d / 2 + eave * 0.52);
      const ry = ridgeY - (ridgeH * (d / 2 + eave * 0.52)) / D - 0.065;
      bx(g, 0.045, 0.05, eave * 0.92, o.trimMat, rx, ry, rz, { rot: [sgn * th, 0, 0], receive: false });
    }
  }
  return { ridgeY, L, D, th, S, yEave };
}

function addVeranda(g, dims, floor, wallTop, vw, depth = 0.32, cx = 0) {
  const t = texturedMats();
  const zc = dims.d / 2 + depth / 2;
  const deck = mk(boxUV(vw, 0.06, depth, Math.max(1, Math.round(vw / 0.5)), Math.max(1, Math.round(depth / 0.35))), t.woodPlank, {
    parent: g, pos: [cx, floor - 0.03, zc], cast: true, edge: true, edgeOpacity: 0.5,
  });
  deck.name = 'veranda';
  // rim wood trim
  bx(g, vw + 0.04, 0.05, 0.045, MAT.woodDark, cx, floor - 0.02, dims.d / 2 + depth + 0.01, { cast: true, edge: true, edgeOpacity: 0.45 });
  // posts (extend below the deck so they land on the terrace / wall cap) + eave beam
  const pz = dims.d / 2 + depth - 0.045;
  const postH = wallTop - floor + 0.3;
  for (const sx of [-1, 1]) {
    bx(g, 0.06, postH, 0.06, MAT.woodDark, cx + sx * (vw / 2 - 0.05), (floor + wallTop) / 2 - 0.15, pz, { cast: true, edge: true, edgeOpacity: 0.45 });
  }
  bx(g, vw + 0.08, 0.06, 0.065, MAT.woodDark, cx, wallTop - 0.15, pz, { cast: true, edge: true, edgeOpacity: 0.45 });
  // a low side rail on the left end
  bx(g, 0.045, 0.045, depth - 0.05, MAT.wood, cx - vw / 2 + 0.03, floor + 0.34, zc, { cast: true, edge: true, edgeOpacity: 0.4 });
  bx(g, 0.04, 0.3, 0.04, MAT.woodDark, cx - vw / 2 + 0.03, floor + 0.18, dims.d / 2 + depth - 0.08, { cast: true });
}

function buildHouse(parent, cfg, idx, swayList) {
  const { w, d, wallH, ridgeH, plinth: floor } = cfg.model;
  const tm = texturedMats();
  const dims = { w, d };
  const g = group(`house-${idx}`, parent);
  g.position.set(cfg.x, cfg.baseY, cfg.z);
  g.rotation.y = cfg.yaw;
  g.scale.setScalar(cfg.scale);
  const rng = mulberry32(9001 + idx * 131);
  const wallTop = floor + wallH;
  // terrain height under a house-local (x, z) point, expressed in house-local units
  const groundL = (lx, lz) => {
    const c = Math.cos(cfg.yaw), sn = Math.sin(cfg.yaw);
    const wx = cfg.x + cfg.scale * (lx * c + lz * sn);
    const wz = cfg.z + cfg.scale * (-lx * sn + lz * c);
    return (meshHillHeight(wx, wz) - cfg.baseY) / cfg.scale;
  };
  const variants = [
    { wall: tm.plasterWhite, roof: tm.roofIndigo, ridge: MAT.roofTileDark, gable: MAT.plaster, trim: MAT.woodDark, frame: MAT.woodDark, eave: 0.33 },
    { wall: tm.plasterCream, roof: tm.roofIndigo, ridge: MAT.roofTileDark, gable: MAT.plasterCream, trim: MAT.woodDark, frame: MAT.woodDark, eave: 0.3 },
    { wall: tm.plasterWarm, roof: tm.roofWarm, ridge: MAT.roofWarmDark, gable: MAT.plasterCream, trim: MAT.woodDark, frame: MAT.woodWet, eave: 0.29 },
  ];
  const V = variants[idx];

  // --- stone footing / plinth (extends below baseY into the terrain) ---
  const footGeo = boxUV(Math.round((w + 0.18) * 50) / 50, 0.52, Math.round((d + 0.18) * 50) / 50, (w + 0.18) / 0.72, 0.52 / 0.72);
  const foot = mk(footGeo, tm.stoneWall, { parent: g, pos: [0, floor - 0.26, 0], cast: true, edge: true, edgeOpacity: 0.5 });
  foot.name = 'stone-footing';
  // plinth lip
  bx(g, w + 0.24, 0.05, d + 0.24, MAT.stoneLight, 0, floor - 0.025, 0, { cast: true, edge: true, edgeOpacity: 0.45 });

  // --- plaster walls ---
  const walls = mk(boxUV(w, wallH, d, Math.max(1, Math.round(w / 1.1)), Math.max(1, Math.round(wallH / 1.1))), V.wall, {
    parent: g, pos: [0, floor + wallH / 2, 0], cast: true, edge: true, edgeOpacity: 0.5,
  });
  walls.name = 'house-walls';

  // --- wooden wainscot band on all four sides ---
  const wh = 0.4, wy = floor + 0.07 + wh / 2;
  const band = (len, side) => {
    const geo = boxUV(len, wh, 0.024, Math.max(1, Math.round(len / 0.5)), 1);
    if (side === 'F') mk(geo, tm.woodPlank, { parent: g, pos: [0, wy, d / 2 + 0.012], cast: false });
    else if (side === 'B') mk(geo, tm.woodPlank, { parent: g, pos: [0, wy, -d / 2 - 0.012], rot: [0, Math.PI, 0], cast: false });
    else if (side === 'R') mk(boxUV(d, wh, 0.024, Math.max(1, Math.round(d / 0.5)), 1), tm.woodPlank, { parent: g, pos: [w / 2 + 0.012, wy, 0], rot: [0, Math.PI / 2, 0], cast: false });
    else mk(boxUV(d, wh, 0.024, Math.max(1, Math.round(d / 0.5)), 1), tm.woodPlank, { parent: g, pos: [-w / 2 - 0.012, wy, 0], rot: [0, -Math.PI / 2, 0], cast: false });
  };
  band(w - 0.06, 'F'); band(w - 0.06, 'B'); band(d - 0.06, 'R'); band(d - 0.06, 'L');

  // --- exposed timber frame ---
  const post = 0.075;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    bx(g, post, wallH + 0.02, post, V.trim, sx * (w / 2 - 0.004), floor + wallH / 2, sz * (d / 2 - 0.004), { cast: true, edge: true, edgeOpacity: 0.45 });
  }
  // top plates
  bx(g, w + 0.1, 0.075, 0.05, V.trim, 0, wallTop - 0.04, d / 2 + 0.02, { cast: true, edge: true, edgeOpacity: 0.45 });
  bx(g, w + 0.1, 0.075, 0.05, V.trim, 0, wallTop - 0.04, -d / 2 - 0.02, { cast: true, edge: true, edgeOpacity: 0.45 });
  bx(g, 0.05, 0.075, d + 0.1, V.trim, w / 2 + 0.02, wallTop - 0.04, 0, { cast: true, edge: true, edgeOpacity: 0.45 });
  bx(g, 0.05, 0.075, d + 0.1, V.trim, -w / 2 - 0.02, wallTop - 0.04, 0, { cast: true, edge: true, edgeOpacity: 0.45 });
  // mid rails just above wainscot
  const railY = floor + 0.49;
  bx(g, w + 0.03, 0.045, 0.04, V.trim, 0, railY, d / 2 + 0.018, { cast: false, edge: true, edgeOpacity: 0.4 });
  bx(g, 0.04, 0.045, d + 0.03, V.trim, w / 2 + 0.018, railY, 0, { cast: false, edge: true, edgeOpacity: 0.4 });
  bx(g, 0.04, 0.045, d + 0.03, V.trim, -w / 2 - 0.018, railY, 0, { cast: false, edge: true, edgeOpacity: 0.4 });
  bx(g, w + 0.03, 0.045, 0.04, V.trim, 0, railY, -d / 2 - 0.018, { cast: false, edge: true, edgeOpacity: 0.4 });

  // --- roof ---
  const roof = addGableRoof(g, w, d, wallTop, ridgeH, {
    eave: V.eave, slabMat: V.roof, ridgeMat: V.ridge, trimMat: V.trim, gableMat: V.gable,
  });

  const yBase = floor + 0.7; // typical window centre line

  if (idx === 0) {
    // ===== House 1: main indigo-roofed minka with veranda =====
    addDoor(g, 0.14, 0.64, 0.98, 'glass', floor, dims, { frameMat: V.frame });
    addWindow(g, 'F', -0.62, floor + 0.7, 0.6, 0.68, { lit: true, shoji: true, deco: 'cat' }, dims, V.frame);
    addWindow(g, 'F', 0.77, floor + 0.72, 0.4, 0.56, { lit: true, shoji: false, curtain: '#ffc7a6', curtainW: 0.24, deco: 'plant' }, dims, V.frame);
    addWindow(g, 'R', 0.02, floor + 0.74, 0.5, 0.58, { lit: false, shoji: false, curtain: '#e6f0ec', curtainW: 0.2 }, dims, V.frame);
    addWindow(g, 'L', 0.1, yBase + 0.04, 0.46, 0.52, { lit: false, shoji: true }, dims, V.frame);
    addWindow(g, 'B', 0.28, yBase + 0.06, 0.48, 0.52, { lit: true, shoji: false, curtain: '#ffe1b8', curtainW: 0.22 }, dims, V.frame);
    addVeranda(g, dims, floor, wallTop, w * 0.9, 0.32, 0.0);

    // ground-standing utilities placed on the actual terrain height around the right wall
    const acX = w / 2 + 0.17, acZ = -0.1;
    const gAC = groundL(acX, acZ) - 0.02;
    bx(g, 0.3, 0.08, 0.52, MAT.concrete, acX, gAC + 0.01, acZ, { cast: true, edge: true, edgeOpacity: 0.4 });
    addAC(g, acX, gAC + 0.045, acZ, Math.PI / 2);
    const prX = w / 2 + 0.14, prZ = -0.64;
    addPropane(g, prX, groundL(prX, prZ) - 0.03, prZ, Math.PI / 2);
    const mbX = w / 2 + 0.24, mbZ = d / 2 + 0.22;
    addMailbox(g, mbX, groundL(mbX, mbZ) - 0.03, mbZ, -0.35);
    addFlowerPot(g, -0.8, floor - 0.005, d / 2 + 0.24, rng, 0);
    addFlowerPot(g, 0.86, floor - 0.005, d / 2 + 0.22, rng, 1);
    addFlowerPot(g, -0.96, floor - 0.005, d / 2 + 0.16, rng, 2);
    const gp1x = w / 2 + 0.28, gp1z = 0.5;
    addFlowerPot(g, gp1x, groundL(gp1x, gp1z) - 0.02, gp1z, rng, 1);
    const gp2x = w / 2 + 0.34, gp2z = 0.86;
    addFlowerPot(g, gp2x, groundL(gp2x, gp2z) - 0.02, gp2z, rng, 0);
    // Yagi TV antenna on the ridge
    addAntenna(g, 0.55, roof.ridgeY + 0.08, 0, 0.45);
    // small wooden nameplate on the right gable wall
    const plate = textPlate('潮見荘', {
      width: 0.36, height: 0.13, bg: '#f1e6cc', color: '#3b2c25', border: '#8f6950', borderWidth: 8, radius: 10,
      fontSize: 86, weight: 800, texW: 420, texH: 150,
    });
    plate.position.set(w / 2 + 0.048, floor + 0.88, 0.58);
    plate.rotation.y = Math.PI / 2;
    g.add(plate);
    bx(g, 0.035, 0.17, 0.42, MAT.woodDark, w / 2 + 0.026, floor + 0.88, 0.58, { cast: false, edge: true, edgeOpacity: 0.4 });
  } else if (idx === 1) {
    // ===== House 2: cream shop-front house with noren =====
    addDoor(g, -0.28, 0.58, 0.92, 'teal', floor, dims, { frameMat: V.frame });
    addWindow(g, 'F', 0.45, floor + 0.71, 0.52, 0.6, { lit: true, shoji: true, deco: 'plant' }, dims, V.frame);
    addWindow(g, 'R', 0.08, yBase + 0.03, 0.46, 0.5, { lit: false, shoji: false, curtain: '#f1ede0', curtainW: 0.2 }, dims, V.frame);
    addWindow(g, 'L', -0.06, yBase + 0.1, 0.4, 0.44, { lit: false, shoji: true }, dims, V.frame);
    addWindow(g, 'B', 0.22, yBase + 0.08, 0.44, 0.46, { lit: true, shoji: false, curtain: '#ffe1b8', curtainW: 0.22 }, dims, V.frame);
    addVeranda(g, dims, floor, wallTop, w * 0.88, 0.27, 0.0);
    // noren curtain over the door
    mk(planeG(0.58, 0.27), basicTexMat(norenTexture(), { transparent: true, alphaTest: 0.04, side: THREE.DoubleSide }), {
      parent: g, pos: [-0.28, floor + 0.8, d / 2 + 0.095], receive: false, name: 'noren',
    });
    mk(cylG(0.014, 0.014, 0.7, 6), MAT.woodDark, { parent: g, pos: [-0.28, floor + 0.945, d / 2 + 0.092], rot: [0, 0, Math.PI / 2], cast: false });
    // shop sign above the noren
    const sign = textPlate('潮見商店', {
      width: 0.46, height: 0.125, bg: '#f3e8cf', color: '#3b2c25', border: '#8f6950', borderWidth: 8, radius: 10,
      fontSize: 92, weight: 800, texW: 460, texH: 140,
    });
    sign.position.set(-0.28, floor + 1.095, d / 2 + 0.06);
    g.add(sign);
    // stone stoop in front of the door
    bx(g, 0.68, 0.3, 0.26, MAT.stoneLight, -0.28, -0.05, d / 2 + 0.4, { cast: true, edge: true, edgeOpacity: 0.5 });
    bx(g, 0.58, 0.03, 0.2, MAT.stoneWarm, -0.28, 0.115, d / 2 + 0.4, { receive: true });

    const gAC2 = groundL(w / 2 + 0.16, -0.3) - 0.02;
    bx(g, 0.32, 0.08, 0.5, MAT.concrete, w / 2 + 0.16, gAC2 + 0.01, -0.3, { cast: true, edge: true, edgeOpacity: 0.4 });
    addAC(g, w / 2 + 0.16, gAC2 + 0.045, -0.3, Math.PI / 2);
    const pr2x = w / 2 + 0.13, pr2z = -0.68;
    addPropane(g, pr2x, groundL(pr2x, pr2z) - 0.03, pr2z, Math.PI / 2);
    const lx2 = 0.62, lz2 = d / 2 + 0.52;
    addLaundry(g, lx2, groundL(lx2, lz2) - 0.03, lz2, 0.32, swayList, 771 + idx);
    const mb2x = w / 2 + 0.3, mb2z = d / 2 + 0.1;
    addMailbox(g, mb2x, groundL(mb2x, mb2z) - 0.04, mb2z, -0.4);
    addFlowerPot(g, 0.66, floor - 0.005, d / 2 + 0.15, rng, 1);
    addFlowerPot(g, 0.12, floor - 0.005, d / 2 + 0.17, rng, 0);
    addFlowerPot(g, 0.78, floor - 0.005, d / 2 + 0.13, rng, 2);
    const gp3x = w / 2 + 0.26, gp3z = 0.5;
    addFlowerPot(g, gp3x, groundL(gp3x, gp3z) - 0.02, gp3z, rng, 2);
  } else {
    // ===== House 3: small terracotta-roofed house on the lower terrace =====
    addDoor(g, -0.22, 0.54, 0.88, 'wood', floor, dims, { frameMat: V.frame, hood: true, hoodMat: MAT.roofWarmDark });
    addWindow(g, 'F', 0.42, floor + 0.66, 0.44, 0.5, { lit: true, shoji: false, curtain: '#ffcdb0', curtainW: 0.2, deco: 'plant' }, dims, V.frame);
    addWindow(g, 'R', 0.04, yBase - 0.04, 0.42, 0.46, { lit: false, shoji: false, curtain: '#eef3ee', curtainW: 0.2 }, dims, V.frame);
    addWindow(g, 'L', -0.04, yBase - 0.02, 0.34, 0.4, { lit: false, shoji: true }, dims, V.frame);
    addWindow(g, 'B', -0.1, yBase, 0.36, 0.4, { lit: true, shoji: true }, dims, V.frame);
    // threshold slab on the terrace landing
    bx(g, 0.6, 0.05, 0.16, MAT.stoneWarm, -0.22, 0.085, d / 2 + 0.19, { cast: true, edge: true, edgeOpacity: 0.45 });
    // little crate bench and pots on the landing
    const crate = mk(boxUV(0.24, 0.16, 0.18, 1, 1), tm.woodPlank, { parent: g, pos: [-0.6, 0.165, d / 2 + 0.2], rot: [0, 0.18, 0], cast: true, edge: true, edgeOpacity: 0.45 });
    crate.name = 'crate-bench';
    addFlowerPot(g, 0.1, 0.12, d / 2 + 0.24, rng, 0);
    addFlowerPot(g, 0.3, 0.12, d / 2 + 0.2, rng, 1);
    addPropane(g, -w / 2 - 0.16, groundL(-w / 2 - 0.16, -0.32) - 0.03, -0.32, Math.PI / 2);
    addMailbox(g, 0.66, 0.11, d / 2 + 0.2, -0.3);
  }
  return g;
}

function buildVillage(parent, swayList) {
  const village = group('village', parent);
  HOUSE_CFG.forEach((h, i) => buildHouse(village, h, i, swayList));
  // chimney / vent pipe on house 1 roof + a tiny hanging wind chime under the veranda eave
  const h1 = village.children[0];
  const pipe = mk(cylG(0.045, 0.05, 0.42, 8), MAT.silver, { parent: h1, pos: [-0.72, 2.3, -0.22], cast: true, edge: true, edgeOpacity: 0.4 });
  pipe.name = 'vent-pipe';
  mk(cylG(0.085, 0.06, 0.05, 8), MAT.steel, { parent: h1, pos: [-0.72, 2.52, -0.22], cast: true });
  // small 4th lean-to shed beside house 2 (firewood & buckets)
  const shed = group('tiny-shed', village);
  const sx = -5.86, sz = -11.28;
  shed.position.set(sx, meshHillHeight(sx, sz) - 0.04, sz);
  shed.rotation.y = 0.14;
  const tm = texturedMats();
  bx(shed, 0.8, 0.08, 0.66, MAT.stone, 0, 0.04, 0, { cast: true, edge: true, edgeOpacity: 0.45 });
  for (const [px, pz] of [[-0.33, -0.25], [0.33, -0.25], [-0.33, 0.25], [0.33, 0.25]]) {
    bx(shed, 0.055, 0.95, 0.055, MAT.woodDark, px, 0.52, pz, { cast: true, edge: true, edgeOpacity: 0.42 });
  }
  // back + side plank walls
  mk(boxUV(0.7, 0.8, 0.035, 2, 2), tm.woodPlank, { parent: shed, pos: [0, 0.5, -0.29], cast: true, edge: true, edgeOpacity: 0.45 });
  mk(boxUV(0.035, 0.8, 0.58, 2, 2), tm.woodPlank, { parent: shed, pos: [-0.37, 0.5, 0], cast: true, edge: true, edgeOpacity: 0.45 });
  // sloped tin roof
  mk(boxUV(0.96, 0.045, 0.82, 3, 3), toon(0x9fb9bb), { parent: shed, pos: [0, 1.08, 0.02], rot: [0.24, 0, 0], cast: true, edge: true, edgeOpacity: 0.5 });
  // firewood stack
  for (let i = 0; i < 5; i++) {
    const r = 0.04 + (i % 2) * 0.008;
    mk(cylG(r, r, 0.3, 7), MAT.wood, { parent: shed, pos: [0.02 + i * 0.085, 0.1 + (i % 2) * 0.075, 0.02], rot: [Math.PI / 2, 0, 0], cast: true, edge: true, edgeOpacity: 0.35 });
  }
  mk(cylG(0.1, 0.085, 0.2, 10), MAT.tealPaint, { parent: shed, pos: [0.22, 0.18, 0.22], cast: true, edge: true, edgeOpacity: 0.4 });
  return village;
}

// ===========================================================================
// 3. BREAKWATER LIGHTHOUSE (red & white banded) + rare daytime light event
// ===========================================================================
function buildLighthouse(parent) {
  const LH = LIGHTHOUSE;
  const tm = texturedMats();
  const g = group('lighthouse', parent);
  g.position.set(LH.x, LH.baseY, LH.z);
  g.rotation.y = 0.42; // doorway faces the default camera

  // --- stepped base skirt so it sits solidly on the breakwater deck ---
  mk(cylG(0.9, 0.95, 0.17, 26), MAT.stone, { parent: g, pos: [0, 0.06, 0], cast: true, edge: true, edgeOpacity: 0.5 });
  mk(cylG(0.79, 0.83, 0.12, 26), MAT.concrete, { parent: g, pos: [0, 0.185, 0], cast: true, edge: true, edgeOpacity: 0.5 });
  mk(cylG(0.67, 0.71, 0.11, 26), MAT.concreteLight, { parent: g, pos: [0, 0.29, 0], cast: true, edge: true, edgeOpacity: 0.5 });

  // --- tapered tower with painted red/white bands ---
  const H = LH.height * 0.743; // 3.12 -> top of shaft at y = 3.42
  const yT0 = 0.3, yT1 = yT0 + H;
  const rAt = (y) => {
    const t = clamp((y - yT0) / H, 0, 1);
    return lerp(0.54, 0.355, t) + 0.024 * Math.sin(t * Math.PI);
  };
  const prof = [];
  const NS = 28;
  for (let i = 0; i <= NS; i++) {
    const t = i / NS;
    prof.push(new THREE.Vector2(lerp(0.54, 0.355, t) + 0.024 * Math.sin(t * Math.PI), t * H));
  }
  const towerGeo = new THREE.LatheGeometry(prof, 34);
  const tower = new THREE.Mesh(towerGeo, tm.tower);
  tower.name = 'lighthouse-tower';
  tower.position.y = yT0;
  tower.castShadow = true;
  tower.receiveShadow = true;
  g.add(tower);
  outlineHull(tower, { scale: 1.026, color: COLORS.ink });

  // --- threshold stones, arched door, tiny brass lamp, name plaque ---
  bx(g, 0.5, 0.09, 0.22, MAT.stoneLight, 0, 0.375, 0.57, { cast: true, edge: true, edgeOpacity: 0.5 });
  bx(g, 0.42, 0.07, 0.16, MAT.stone, 0, 0.46, 0.52, { cast: true, edge: true, edgeOpacity: 0.5 });
  const door = mk(planeG(0.35, 0.5), basicTexMat(archDoorTexture(), { transparent: true, alphaTest: 0.45 }), {
    parent: g, pos: [0, 0.68, 0.552], receive: false, name: 'arched-door',
  });
  door.castShadow = false;
  // little door lamp
  bx(g, 0.035, 0.035, 0.08, MAT.ironSoft, 0.27, 0.95, 0.5, { cast: false });
  mk(new THREE.SphereGeometry(0.045, 10, 8), WARM_GLOW, { parent: g, pos: [0.27, 0.915, 0.545], receive: false });
  mk(cylG(0.062, 0.04, 0.045, 8), MAT.brass, { parent: g, pos: [0.27, 0.965, 0.545], cast: false });
  // brass plaque on the second skirt step
  bx(g, 0.64, 0.2, 0.05, MAT.cream, 0, 0.19, 0.795, { cast: false, edge: true, edgeOpacity: 0.45 });
  const plaque = textPlate('潮見埼灯台', {
    width: 0.6, height: 0.165, bg: '#f6f1e0', color: '#274a58', border: '#6d8f98', borderWidth: 8, radius: 8,
    fontSize: 82, weight: 800, texW: 560, texH: 160,
  });
  plaque.position.set(0, 0.19, 0.823);
  g.add(plaque);

  // --- porthole windows (warm pale glow) ---
  const porthole = (angle, y) => {
    const r = rAt(y);
    const pg = group('porthole', g);
    pg.position.set(Math.sin(angle) * r, y, Math.cos(angle) * r);
    pg.rotation.y = angle;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.026, 7, 18), MAT.brass);
    ring.position.z = 0.012;
    ring.castShadow = false;
    pg.add(ring);
    const disc = new THREE.Mesh(planeG(0.15, 0.15), WARM_GLOW);
    disc.position.z = 0.006;
    disc.receiveShadow = false;
    pg.add(disc);
    mk(boxG(0.012, 0.15, 0.01), MAT.brass, { parent: pg, pos: [0, 0, 0.022], receive: false });
    mk(boxG(0.15, 0.012, 0.01), MAT.brass, { parent: pg, pos: [0, 0, 0.022], receive: false });
    return pg;
  };
  porthole(-0.72, 1.72);
  porthole(0.62, 2.58);
  porthole(Math.PI - 0.25, 2.05);
  porthole(-Math.PI + 0.4, 1.45);

  // --- gallery deck, corbel, railing ---
  mk(cylG(0.65, 0.45, 0.15, 26), MAT.white, { parent: g, pos: [0, yT1 - 0.015, 0], cast: true, edge: true, edgeOpacity: 0.5 });
  mk(cylG(0.69, 0.69, 0.075, 30), MAT.roofTileDark, { parent: g, pos: [0, yT1 + 0.095, 0], cast: true, edge: true, edgeOpacity: 0.55 });
  const deckTop = yT1 + 0.095 + 0.0375; // 3.5525
  const railR = 0.63, railH = 0.3;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU + 0.16;
    mk(cylG(0.017, 0.017, railH, 6), MAT.redDeep, { parent: g, pos: [Math.sin(a) * railR, deckTop + railH / 2, Math.cos(a) * railR], cast: true });
  }
  const topRail = mk(new THREE.TorusGeometry(railR, 0.025, 7, 40), MAT.redDeep, { parent: g, pos: [0, deckTop + railH, 0], rot: [Math.PI / 2, 0, 0], cast: true });
  edge(topRail, 0.4, 40);
  mk(new THREE.TorusGeometry(railR, 0.014, 6, 36), MAT.redDeep, { parent: g, pos: [0, deckTop + railH * 0.52, 0], rot: [Math.PI / 2, 0, 0] });

  // --- lantern room: pedestal, brass lens, glass drum, mullions, cornice ---
  mk(cylG(0.37, 0.4, 0.2, 22), MAT.white, { parent: g, pos: [0, deckTop + 0.1, 0], cast: true, edge: true, edgeOpacity: 0.5 });
  mk(cylG(0.395, 0.395, 0.05, 22), MAT.red, { parent: g, pos: [0, deckTop + 0.05, 0] });
  const yLens = deckTop + 0.2; // 3.7525
  mk(cylG(0.215, 0.25, 0.09, 20), MAT.brass, { parent: g, pos: [0, yLens + 0.045, 0], cast: true, edge: true, edgeOpacity: 0.45 });

  const lensMat = new THREE.MeshBasicMaterial({ color: 0xb28d4a, toneMapped: false });
  const lensProf = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    lensProf.push(new THREE.Vector2(0.1 + 0.09 * Math.pow(Math.sin(Math.PI * t), 0.7), t * 0.38));
  }
  const lens = new THREE.Mesh(new THREE.LatheGeometry(lensProf, 22), lensMat);
  lens.position.y = yLens + 0.085;
  lens.name = 'lighthouse-lens';
  g.add(lens);
  for (const yy of [0.11, 0.26]) {
    mk(new THREE.TorusGeometry(0.2, 0.014, 6, 26), MAT.brass, { parent: g, pos: [0, yLens + 0.085 + yy, 0], rot: [Math.PI / 2, 0, 0] });
  }
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xc9a45c, toneMapped: false });
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), coreMat);
  core.position.y = yLens + 0.46;
  core.name = 'lighthouse-core';
  g.add(core);

  const glassH = 0.52;
  const glassDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.315, 0.315, glassH, 26, 1, true), glass(COLORS.glass, 0.22));
  glassDrum.position.y = yLens + glassH / 2;
  glassDrum.renderOrder = 4;
  glassDrum.castShadow = false;
  glassDrum.receiveShadow = false;
  g.add(glassDrum);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + Math.PI / 8;
    bx(g, 0.026, glassH, 0.026, MAT.redDeep, Math.sin(a) * 0.318, yLens + glassH / 2, Math.cos(a) * 0.318, { rot: [0, a, 0], cast: false });
  }
  mk(new THREE.TorusGeometry(0.32, 0.027, 7, 32), MAT.redDeep, { parent: g, pos: [0, yLens + 0.025, 0], rot: [Math.PI / 2, 0, 0], cast: true });
  mk(new THREE.TorusGeometry(0.32, 0.027, 7, 32), MAT.redDeep, { parent: g, pos: [0, yLens + glassH - 0.015, 0], rot: [Math.PI / 2, 0, 0], cast: true });

  const yGlassTop = yLens + glassH; // 4.2725
  mk(cylG(0.36, 0.43, 0.09, 26), MAT.red, { parent: g, pos: [0, yGlassTop + 0.025, 0], cast: true, edge: true, edgeOpacity: 0.5 });
  mk(cylG(0.365, 0.365, 0.04, 26), MAT.white, { parent: g, pos: [0, yGlassTop + 0.085, 0], cast: true, edge: true, edgeOpacity: 0.45 });

  // --- red dome + brass finial / lightning rod ---
  const domeBase = yGlassTop + 0.105;
  const domeProf = [];
  for (let i = 0; i <= 12; i++) {
    const t = i / 12;
    domeProf.push(new THREE.Vector2(Math.max(0.003, 0.365 * Math.cos(t * Math.PI * 0.5)), 0.3 * Math.sin(t * Math.PI * 0.5)));
  }
  const dome = new THREE.Mesh(new THREE.LatheGeometry(domeProf, 26), MAT.red);
  dome.name = 'lighthouse-dome';
  dome.position.y = domeBase;
  dome.castShadow = true;
  dome.receiveShadow = true;
  g.add(dome);
  outlineHull(dome, { scale: 1.035, color: COLORS.ink });
  const domeTop = domeBase + 0.3;
  mk(new THREE.SphereGeometry(0.055, 12, 9), MAT.brass, { parent: g, pos: [0, domeTop + 0.01, 0], cast: true });
  mk(cylG(0.016, 0.024, 0.24, 7), MAT.brass, { parent: g, pos: [0, domeTop + 0.15, 0], cast: true });
  mk(new THREE.SphereGeometry(0.032, 10, 8), MAT.brassLight, { parent: g, pos: [0, domeTop + 0.285, 0], cast: true });

  // --- rare daytime light event ---
  const yLamp = yLens + 0.28;
  const haloMat = new THREE.SpriteMaterial({
    map: glowTexture(), color: 0xffe2a2, transparent: true, opacity: 0, depthWrite: false,
    blending: THREE.AdditiveBlending, toneMapped: false, fog: false,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.position.set(0, yLamp, 0);
  halo.scale.set(1.2, 1.2, 1);
  halo.renderOrder = 20;
  halo.visible = false;
  g.add(halo);

  const beamGroup = group('lighthouse-beam', g);
  beamGroup.position.set(0, yLamp, 0);
  beamGroup.visible = false;
  const beamOuterMat = new THREE.MeshBasicMaterial({
    map: beamTexture(), color: 0xffd07c, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
    depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false,
  });
  const beamInnerMat = beamOuterMat.clone();
  const beamLen = 5.4;
  for (const sgn of [1, -1]) {
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.82, beamLen, 24, 1, true), beamOuterMat);
    outer.rotation.z = (-sgn * Math.PI) / 2;
    outer.position.x = (sgn * beamLen) / 2;
    outer.renderOrder = 19;
    beamGroup.add(outer);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.36, beamLen * 0.98, 18, 1, true), beamInnerMat);
    inner.rotation.z = (-sgn * Math.PI) / 2;
    inner.position.x = (sgn * beamLen * 0.98) / 2;
    inner.renderOrder = 19;
    beamGroup.add(inner);
  }
  const lampLight = new THREE.PointLight(0xffd58a, 0, 9, 2);
  lampLight.position.set(0, yLamp, 0);
  g.add(lampLight);

  // Own timers: off by default, brief (~4.6 s) event every 38-70 s.
  const rng = mulberry32(0x11747);
  const devMode = (() => {
    try { return typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('lighthouse') === '1'; } catch (e) { return false; }
  })();
  const DUR = 4.6;
  let nextStart = devMode ? 3.0 : randRange(rng, 26, 34);
  let activeStart = -1;
  const cOffLens = new THREE.Color(0xb28d4a), cOnLens = new THREE.Color(0xffd56a);
  const cOffCore = new THREE.Color(0xc9a45c), cOnCore = new THREE.Color(0xfff4c4);
  const tmpC = new THREE.Color();

  function update(t) {
    if (activeStart < 0 && t >= nextStart) activeStart = t;
    let k = 0;
    if (activeStart >= 0) {
      const tt = t - activeStart;
      if (tt >= DUR) {
        activeStart = -1;
        nextStart = t + randRange(rng, 38, 70);
      } else {
        const env = smoothstep(0, 0.55, tt) * (1 - smoothstep(DUR - 1.15, DUR, tt));
        k = env * (0.93 + 0.07 * Math.sin(t * 9.0));
      }
    }
    const active = k > 0.002;
    halo.visible = active;
    beamGroup.visible = active;
    if (active) {
      lensMat.color.copy(cOffLens).lerp(cOnLens, k);
      coreMat.color.copy(cOffCore).lerp(cOnCore, k);
      haloMat.opacity = k * 0.72;
      const hs = lerp(1.25, 2.55, k);
      halo.scale.set(hs, hs, 1);
      beamOuterMat.opacity = k * 0.22;
      beamInnerMat.opacity = k * 0.34;
      beamGroup.rotation.y = t * 0.55;
      lampLight.intensity = k * 6.0;
    } else {
      lensMat.color.copy(cOffLens);
      coreMat.color.copy(cOffCore);
      haloMat.opacity = 0;
      beamOuterMat.opacity = 0;
      beamInnerMat.opacity = 0;
      beamGroup.rotation.y = 0;
      lampLight.intensity = 0;
    }
  }
  update(0);
  return { group: g, update };
}

// ===========================================================================
// 4. DISTANT HORIZON DRESSING (pale, low-contrast, beyond the base toward -Z)
// ===========================================================================
function buildDistant(parent) {
  const g = group('distant-horizon', parent);
  const yW = BASE.waterY; // -1.15

  // --- soft translucent pale-aqua sea ribbon from the base's waterline out to the haze ---
  const ribbonMat = new THREE.MeshBasicMaterial({ map: seaRibbonTexture(), transparent: true, opacity: 0.92, depthWrite: false, fog: true });
  const ribbon = new THREE.Mesh(new THREE.PlaneGeometry(18.4, 12.4), ribbonMat);
  ribbon.rotation.x = -Math.PI / 2;
  ribbon.position.set(9.35, yW - 0.035, -18.35); // z from -12.15 to -24.55 (canvas top = far)
  ribbon.renderOrder = 1;
  g.add(ribbon);

  // hazy unlit materials (no ink edges, no shadows)
  const hz = (hex, op) => new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: op, depthWrite: false, fog: true });
  const mBody = hz(0xa6c6cb, 0.82);
  const mDark = hz(0x8db2b9, 0.72);
  const mTop = hz(0xd2e6e4, 0.86);
  const mCream = hz(0xfff7e6, 0.92);
  const mRed = hz(0xee8d82, 0.9);
  const mWarm = hz(0xffe0a0, 0.95);
  const dm = (geo, mat, x, y, z, ro) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.renderOrder = ro;
    m.castShadow = false;
    m.receiveShadow = false;
    g.add(m);
    return m;
  };

  // --- long faint breakwater silhouette (z ~ -17.6, x 2.05 .. 11.5) ---
  const z0 = -17.6, ro = 4;
  dm(boxG(9.5, 0.82, 0.62), mBody, 6.78, -0.83, z0, ro);
  dm(boxG(9.6, 0.1, 0.7), mDark, 6.78, -1.04, z0, ro);
  dm(boxG(9.62, 0.075, 0.5), mTop, 6.78, -0.39, z0, ro + 1);
  // faint expansion joints / sluice marks on the face toward the viewer
  for (const jx of [3.2, 5.0, 6.8, 8.6, 10.2]) {
    dm(boxG(0.16, 0.3, 0.02), mDark, jx, -0.78, z0 + 0.325, ro + 1);
  }
  // left head block + tiny beacon
  dm(boxG(0.56, 0.98, 0.98), mBody, 2.05, -0.76, z0, ro);
  dm(boxG(0.6, 0.07, 1.0), mTop, 2.05, -0.26, z0, ro + 1);
  dm(cylG(0.055, 0.075, 0.42, 8), mCream, 2.05, -0.02, z0, ro + 2);
  dm(new THREE.SphereGeometry(0.07, 10, 8), mRed, 2.05, 0.23, z0, ro + 2);
  // pale tetrapod mounds at the waterline
  for (const [tx, tz, ts] of [[2.7, z0 + 0.5, 0.34], [3.25, z0 + 0.62, 0.27], [10.9, z0 + 0.55, 0.3], [10.35, z0 + 0.64, 0.25]]) {
    const t = dm(ICO1, mDark, tx, yW + ts * 0.35, tz, ro + 2);
    t.scale.set(ts * 1.2, ts * 0.85, ts);
    t.rotation.set(0.4, tx, 0.2);
  }

  // --- tiny white lighthouse / tofu tower at the right end ---
  const tx = 11.78, tr = ro + 3;
  dm(boxG(0.68, 0.32, 0.68), mTop, tx, -1.07, z0, tr);
  dm(cylG(0.2, 0.228, 0.42, 16), mCream, tx, -0.72, z0, tr + 1);
  dm(cylG(0.178, 0.2, 0.24, 16), mRed, tx, -0.39, z0, tr + 1);
  dm(cylG(0.152, 0.178, 0.3, 16), mCream, tx, -0.12, z0, tr + 1);
  dm(cylG(0.235, 0.235, 0.045, 18), mTop, tx, 0.05, z0, tr + 2);
  dm(cylG(0.125, 0.125, 0.15, 14), mWarm, tx, 0.1475, z0, tr + 2);
  dm(cylG(0.2, 0.205, 0.035, 14), mRed, tx, 0.24, z0, tr + 2);
  dm(new THREE.ConeGeometry(0.2, 0.18, 16, 1), mRed, tx, 0.3475, z0, tr + 2);
  dm(cylG(0.012, 0.018, 0.1, 6), mCream, tx, 0.47, z0, tr + 2);
  dm(new THREE.SphereGeometry(0.034, 8, 6), mRed, tx, 0.535, z0, tr + 2);

  // --- very faint low islets far right for depth (kept inside the ribbon's lateral span) ---
  const isle1 = dm(ICO1, hz(0xc0dcdd, 0.46), 13.6, yW + 0.3, -22.3, 2);
  isle1.scale.set(3.6, 0.66, 1.15);
  isle1.rotation.y = 0.3;
  const isle2 = dm(ICO1, hz(0xcbe4e4, 0.36), 16.5, yW + 0.24, -23.05, 2);
  isle2.scale.set(2.2, 0.5, 0.85);
  isle2.rotation.y = -0.2;

  // --- slow low mist wisps drifting around the far breakwater ---
  const wisps = [];
  const wispDefs = [
    [3.4, yW + 0.62, -16.9, 4.6, 1.05, 0.2, 0.085, 0.22],
    [9.4, yW + 0.58, -19.3, 5.4, 1.2, 1.9, 0.07, 0.2],
    [5.6, yW + 1.0, -21.3, 6.2, 1.25, 3.4, 0.055, 0.17],
  ];
  for (const [x, y, z, sx, sy, ph, sp, op] of wispDefs) {
    const mat = new THREE.SpriteMaterial({ map: mistTexture(), color: 0xffffff, transparent: true, opacity: op, depthWrite: false, fog: true });
    const s = new THREE.Sprite(mat);
    s.position.set(x, y, z);
    s.scale.set(sx, sy, 1);
    s.renderOrder = 8;
    g.add(s);
    wisps.push({ s, x, y, ph, sp, op });
  }

  function update(t) {
    for (const w of wisps) {
      w.s.position.x = w.x + Math.sin(t * w.sp + w.ph) * 0.85;
      w.s.position.y = w.y + Math.sin(t * w.sp * 1.7 + w.ph * 2.0) * 0.06;
      w.s.material.opacity = w.op * (0.86 + 0.14 * Math.sin(t * 0.33 + w.ph));
    }
  }
  update(0);
  return { group: g, update };
}

// ===========================================================================
// 5. PUBLIC FACTORY
// ===========================================================================
export function createScenery() {
  const root = group('scenery');
  const swayList = [];
  const avoid = [];
  const rng = mulberry32(0x5ce7e);

  // --- hillside ---
  const hill = group('hill', root);
  buildTerrain(hill);
  buildCutaways(hill);
  buildRetainingWalls(hill);
  buildStairsAndStones(hill, avoid);
  buildShrine(hill);
  buildEntranceSign(hill);
  const treePts = buildTrees(hill, swayList);
  // keep small scatter away from lanterns, sign and tree trunks
  avoid.push([-6.86, -7.78, 0.3], [-9.58, -8.28, 0.3], [-10.2, -11.64, 0.3], [-6.7, -7.14, 0.26], [SHRINE_PAD.x, SHRINE_PAD.z, 0.85]);
  buildScatter(hill, avoid.concat(treePts), rng);

  // --- village, lighthouse, distant horizon ---
  buildVillage(root, swayList);
  const lighthouse = buildLighthouse(root);
  const distant = buildDistant(root);

  // --- per-frame updates: gentle canopy sway, cloth & lighthouse & wisps ---
  onUpdate((t) => {
    const wind = 0.72 + 0.28 * (ATMOS.wind ?? 1);
    for (let i = 0; i < swayList.length; i++) {
      const s = swayList[i];
      if (s.cloth) {
        s.obj.rotation.x = Math.sin(t * 1.9 + s.phase) * s.amp * wind + Math.sin(t * 3.1 + s.phase * 1.7) * s.amp * 0.3 * wind;
      } else {
        s.obj.rotation.z = (Math.sin(t * 0.62 + s.phase) + 0.35 * Math.sin(t * 1.31 + s.phase * 1.7)) * s.amp * wind;
        s.obj.rotation.x = Math.cos(t * 0.5 + s.phase * 0.7) * s.amp * 0.55 * wind;
      }
    }
    lighthouse.update(t);
    distant.update(t);
  });

  return root;
}

