// 潮見港 · props canvas textures (signs, nets, labels, stickers, flags)
import * as THREE from 'three';
import {
  canvasTexture,
  FONT_JP,
  FONT_SERIF,
  FONT_HAND,
  FONT_LATIN,
  mulberry32,
  roundedRect2D,
  TAU,
} from '../core/utils.js';

// ---------------------------------------------------------------------------
// small local helpers
// ---------------------------------------------------------------------------
function speckle(ctx, w, h, rng, n, colors, sMin = 1, sMax = 4, alpha = 0.2, x0 = 0, y0 = 0, rw = w, rh = h) {
  for (let i = 0; i < n; i++) {
    ctx.globalAlpha = alpha * (0.4 + rng() * 0.8);
    ctx.fillStyle = colors[Math.floor(rng() * colors.length) % colors.length];
    const s = sMin + rng() * (sMax - sMin);
    ctx.beginPath();
    ctx.ellipse(x0 + rng() * rw, y0 + rng() * rh, s, s * (0.4 + rng() * 0.8), rng() * 3.14, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function scratches(ctx, w, h, rng, n, color = 'rgba(255,255,255,0.22)', len = 120) {
  ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 0.7 + rng() * 1.8;
    const x = rng() * w;
    const y = rng() * h;
    const a = rng() * TAU;
    const l = 12 + rng() * len;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 0.45);
    ctx.stroke();
  }
}

/** Draw text with manual letter spacing, centred at (cx, cy). */
function spacedText(ctx, text, cx, cy, gap, font, fill, stroke = null, lw = 0) {
  const chars = Array.from(text);
  ctx.save();
  ctx.font = font;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const widths = chars.map((c) => ctx.measureText(c).width);
  const total = widths.reduce((a, b) => a + b, 0) + gap * (chars.length - 1);
  let x = cx - total / 2;
  for (let i = 0; i < chars.length; i++) {
    if (stroke) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = lw;
      ctx.strokeStyle = stroke;
      ctx.strokeText(chars[i], x, cy);
    }
    ctx.fillStyle = fill;
    ctx.fillText(chars[i], x, cy);
    x += widths[i] + gap;
  }
  ctx.restore();
}

function verticalText(ctx, text, cx, y0, y1, font, fill, stroke = null, lw = 0) {
  const chars = Array.from(text);
  const n = chars.length;
  const step = (y1 - y0) / n;
  ctx.save();
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  chars.forEach((ch, i) => {
    const y = y0 + step * (i + 0.5);
    if (stroke) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = lw;
      ctx.strokeStyle = stroke;
      ctx.strokeText(ch, cx, y);
    }
    ctx.fillStyle = fill;
    ctx.fillText(ch, cx, y);
  });
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Fishing net diamond mesh (transparent background, used with alphaTest)
// ---------------------------------------------------------------------------
const _netCache = new Map();
export function netTexture(main, dark, light, seed = 1, opts = {}) {
  const key = `${main}|${seed}|${opts.cell ?? 44}|${opts.miss ?? 0.06}`;
  if (_netCache.has(key)) return _netCache.get(key);
  const S = 512;
  const cell = opts.cell ?? 58;
  const miss = opts.miss ?? 0.07;
  const tex = canvasTexture(S, S, (ctx) => {
    const rng = mulberry32(seed * 7919 + 13);
    ctx.clearRect(0, 0, S, S);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const nodes = [];
    const cols = Math.ceil(S / cell) + 2;
    const rows = Math.ceil(S / cell) + 2;
    for (let j = -1; j < rows; j++) {
      for (let i = -1; i < cols; i++) {
        nodes.push({
          x: i * cell + (rng() - 0.5) * cell * 0.14,
          y: j * cell + (rng() - 0.5) * cell * 0.14,
          i,
          j,
        });
      }
    }
    const idx = (i, j) => (j + 1) * cols + (i + 1);
    const edge = (a, b, layer) => {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const bow = (rng() - 0.5) * len * 0.22; // sagging / irregular twine
      const mx = (a.x + b.x) / 2 + nx * bow;
      const my = (a.y + b.y) / 2 + ny * bow;
      ctx.strokeStyle = layer === 0 ? dark : layer === 1 ? main : light;
      ctx.lineWidth = layer === 0 ? 6.8 : layer === 1 ? 4.1 : 1.5;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(mx, my, b.x, b.y);
      ctx.stroke();
    };
    for (let j = -1; j < rows; j++) {
      for (let i = -1; i < cols; i++) {
        const a = nodes[idx(i, j)];
        // two diagonal families
        for (const [di, dj] of [
          [1, 1],
          [1, -1],
        ]) {
          const b = nodes[idx(i + di, j + dj)];
          if (!b) continue;
          if (rng() < miss) continue; // torn / missing mesh cell
          edge(a, b, 0);
          edge(a, b, 1);
          if (rng() < 0.55) edge(a, b, 2);
        }
      }
    }
    // knots at intersections
    for (const nd of nodes) {
      if (nd.x < -10 || nd.x > S + 10 || nd.y < -10 || nd.y > S + 10) continue;
      if (rng() < 0.08) continue;
      const r = 4.4 + rng() * 1.6;
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.arc(nd.x, nd.y, r, 0, TAU);
      ctx.fill();
      ctx.fillStyle = main;
      ctx.beginPath();
      ctx.arc(nd.x - 0.6, nd.y - 0.6, r * 0.62, 0, TAU);
      ctx.fill();
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.arc(nd.x - 1.4, nd.y - 1.5, r * 0.24, 0, TAU);
      ctx.fill();
    }
    // a few frayed twine ends
    for (let k = 0; k < 18; k++) {
      const nd = nodes[Math.floor(rng() * nodes.length)];
      const a = rng() * TAU;
      const l = 8 + rng() * 20;
      ctx.strokeStyle = main;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(nd.x, nd.y);
      ctx.quadraticCurveTo(nd.x + Math.cos(a) * l * 0.6 + 4, nd.y + Math.sin(a) * l * 0.6, nd.x + Math.cos(a + 0.6) * l, nd.y + Math.sin(a + 0.6) * l);
      ctx.stroke();
    }
  });
  // keep the holes crisp at every distance: no mipmaps, so the mesh never blurs into an opaque sheet
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  _netCache.set(key, tex);
  return tex;
}

// ---------------------------------------------------------------------------
// Main weathered harbor sign 「潮見港」 + warning panel 「注意 落水」
// ---------------------------------------------------------------------------
export function signMainTexture() {
  const W = 1024;
  const H = 686;
  return canvasTexture(W, H, (ctx) => {
    const rng = mulberry32(8801);
    // --- aged cream painted metal ---
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#f6f0de');
    g.addColorStop(0.5, '#efe8d3');
    g.addColorStop(1, '#e2d7bd');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // soft horizontal sun-fade bands
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = rng() < 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(160,140,105,0.06)';
      ctx.fillRect(0, rng() * H, W, 4 + rng() * 26);
    }

    // --- frame: teal band, ink keyline, faded vermilion pinstripe ---
    ctx.strokeStyle = '#3e8089';
    ctx.lineWidth = 34;
    ctx.strokeRect(17, 17, W - 34, H - 34);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, W - 48, H - 48);
    ctx.strokeStyle = '#1f4554';
    ctx.lineWidth = 6;
    ctx.strokeRect(36, 36, W - 72, H - 72);
    ctx.strokeStyle = 'rgba(210,88,62,0.78)';
    ctx.lineWidth = 6;
    ctx.strokeRect(52, 52, W - 104, H - 104);

    // --- corner bolts ---
    const bolts = [
      [70, 70],
      [W - 70, 70],
      [70, H - 70],
      [W - 70, H - 70],
      [W / 2, 62],
    ];
    for (const [bx, by] of bolts) {
      ctx.fillStyle = 'rgba(120,82,54,0.35)';
      ctx.beginPath();
      ctx.arc(bx + 2, by + 3, 13, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#6c7f86';
      ctx.beginPath();
      ctx.arc(bx, by, 10, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#c7d2d2';
      ctx.beginPath();
      ctx.arc(bx - 3, by - 3, 4, 0, TAU);
      ctx.fill();
    }

    // --- big faded vermilion title 潮見港 ---
    const titleFont = `900 204px ${FONT_SERIF}`;
    ctx.save();
    ctx.globalAlpha = 0.95;
    // soft off-register ghost pass (old repaint)
    spacedText(ctx, '潮見港', W / 2 + 5, 228 + 6, 26, titleFont, 'rgba(233,150,92,0.22)');
    spacedText(ctx, '潮見港', W / 2, 228, 26, titleFont, '#d2553c');
    ctx.restore();
    // sun-bleach / chipped paint over the characters
    for (let i = 0; i < 190; i++) {
      ctx.globalAlpha = 0.35 + rng() * 0.45;
      ctx.fillStyle = rng() < 0.7 ? '#efe8d3' : '#e2d7bd';
      const x = 130 + rng() * (W - 260);
      const y = 118 + rng() * 220;
      const s = 1 + rng() * 5.5;
      ctx.beginPath();
      ctx.ellipse(x, y, s * (0.8 + rng()), s * 0.6, rng() * 3, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // title underline + SHIOMI PORT
    ctx.strokeStyle = 'rgba(45,102,114,0.85)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(170, 356);
    ctx.lineTo(392, 356);
    ctx.moveTo(632, 356);
    ctx.lineTo(854, 356);
    ctx.stroke();
    spacedText(ctx, 'SHIOMI PORT', W / 2, 370, 14, `800 52px ${FONT_LATIN}`, '#326a76');

    // --- warning panel ---
    const px = 86;
    const py = 414;
    const pw = W - 172;
    const ph = 226;
    ctx.save();
    roundedRect2D(ctx, px, py, pw, ph, 20);
    ctx.fillStyle = '#fbf4e2';
    ctx.fill();
    ctx.save();
    roundedRect2D(ctx, px, py, pw, ph, 20);
    ctx.clip();
    // hazard diagonal stripes, soft and faded
    ctx.globalAlpha = 0.85;
    for (let k = -ph; k < pw + ph; k += 92) {
      ctx.fillStyle = '#ffd348';
      ctx.beginPath();
      ctx.moveTo(px + k, py);
      ctx.lineTo(px + k + 34, py);
      ctx.lineTo(px + k + 34 - 58, py + 30);
      ctx.lineTo(px + k - 58, py + 30);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(px + k + 58, py + ph - 30);
      ctx.lineTo(px + k + 92, py + ph - 30);
      ctx.lineTo(px + k + 92 - 58, py + ph);
      ctx.lineTo(px + k - 58, py + ph);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ef6558';
      ctx.beginPath();
      ctx.moveTo(px + k + 42, py);
      ctx.lineTo(px + k + 58, py);
      ctx.lineTo(px + k + 58 - 58, py + 30);
      ctx.lineTo(px + k + 42 - 58, py + 30);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(px + k + 100, py + ph - 30);
      ctx.lineTo(px + k + 116, py + ph - 30);
      ctx.lineTo(px + k + 116 - 58, py + ph);
      ctx.lineTo(px + k + 100 - 58, py + ph);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fbf4e2';
    ctx.fillRect(px + 14, py + 34, pw - 28, ph - 68);
    ctx.restore();
    // panel border
    roundedRect2D(ctx, px + 7, py + 7, pw - 14, ph - 14, 16);
    ctx.strokeStyle = '#cb4d3d';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.restore();

    // warning triangle icon
    const tx = 196;
    const ty = py + ph / 2 + 4;
    ctx.fillStyle = '#fff4d8';
    ctx.strokeStyle = '#dc4a34';
    ctx.lineWidth = 13;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(tx, ty - 66);
    ctx.lineTo(tx + 68, ty + 52);
    ctx.lineTo(tx - 68, ty + 52);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#dc4a34';
    ctx.font = `900 82px ${FONT_LATIN}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', tx, ty + 8);

    // 注意 落水
    ctx.save();
    ctx.globalAlpha = 0.95;
    spacedText(ctx, '注意 落水', 640, py + 86, 8, `900 116px ${FONT_JP}`, '#d94430', '#fffaf0', 12);
    ctx.restore();
    // chips in warning characters
    for (let i = 0; i < 60; i++) {
      ctx.globalAlpha = 0.3 + rng() * 0.3;
      ctx.fillStyle = '#fbf4e2';
      ctx.beginPath();
      ctx.ellipse(370 + rng() * 540, py + 44 + rng() * 90, 1 + rng() * 3.5, 1 + rng() * 2.2, rng() * 3, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    spacedText(ctx, '足元注意', 492, py + 166, 6, `800 46px ${FONT_JP}`, '#2c5b68');
    ctx.fillStyle = '#c9503c';
    ctx.font = `800 34px ${FONT_LATIN}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('DANGER', 840, py + 160);
    ctx.font = `700 19px ${FONT_LATIN}`;
    ctx.fillStyle = '#6d4638';
    ctx.fillText('SLIPPERY EDGE · FALL HAZARD', 760, py + 194);

    // --- rust streaks & weather ---
    const drip = (x, y, len, w) => {
      const dg = ctx.createLinearGradient(0, y, 0, y + len);
      dg.addColorStop(0, 'rgba(150,84,48,0.55)');
      dg.addColorStop(0.35, 'rgba(176,104,64,0.26)');
      dg.addColorStop(1, 'rgba(176,104,64,0)');
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.moveTo(x - w / 2, y);
      ctx.lineTo(x + w / 2, y);
      ctx.lineTo(x + w * 0.2, y + len);
      ctx.lineTo(x - w * 0.25, y + len * 0.92);
      ctx.closePath();
      ctx.fill();
    };
    drip(70, 82, 210, 26);
    drip(W - 74, 80, 260, 30);
    drip(W / 2 + 6, 72, 120, 16);
    drip(W - 420, 88, 140, 12);
    drip(952, H - 92, -150, 22);
    drip(64, H - 88, -120, 18);
    // rust blotches near bolts
    for (const [bx, by] of [
      [70, 70],
      [W - 70, 70],
      [70, H - 70],
    ]) {
      ctx.fillStyle = 'rgba(160,92,54,0.32)';
      ctx.beginPath();
      ctx.ellipse(bx + 8, by + 14, 30 + rng() * 12, 18 + rng() * 8, rng(), 0, TAU);
      ctx.fill();
    }
    // peeling corners (raw metal + rust lip)
    const peel = (x, y, r, a0, a1) => {
      ctx.fillStyle = '#b3a58a';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.arc(x, y, r, a0, a1);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(150,84,48,0.7)';
      ctx.lineWidth = 6;
      ctx.stroke();
    };
    peel(34, 34, 78, 0.08, Math.PI * 0.42);
    peel(W - 34, H - 34, 64, Math.PI + 0.08, Math.PI * 1.42);
    peel(34, H - 34, 46, -Math.PI * 0.42, -0.06);

    // speckles & scratches
    speckle(ctx, W, H, rng, 520, ['#b3895f', '#8b6a4f', '#ffffff', '#c8b791'], 0.8, 3.2, 0.2);
    scratches(ctx, W, H, rng, 46, 'rgba(255,255,255,0.20)', 130);
    scratches(ctx, W, H, rng, 22, 'rgba(90,70,52,0.16)', 90);
  });
}

// ---------------------------------------------------------------------------
// small plates: 津波避難場所 / 立入禁止
// ---------------------------------------------------------------------------
export function evacPlateTexture() {
  const W = 512;
  const H = 320;
  return canvasTexture(W, H, (ctx) => {
    const rng = mulberry32(2207);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#edf2e8');
    g.addColorStop(1, '#d8e2da');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // teal header
    ctx.fillStyle = '#2f8089';
    ctx.fillRect(10, 10, W - 20, 86);
    ctx.fillStyle = '#fff6df';
    ctx.font = `900 58px ${FONT_JP}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('津波避難場所', W / 2, 55);
    // body
    ctx.fillStyle = '#21495a';
    ctx.font = `800 34px ${FONT_LATIN}`;
    ctx.fillText('TSUNAMI EVACUATION AREA', W / 2, 132);
    // up arrow icon in badge
    ctx.fillStyle = '#ffd348';
    roundedRect2D(ctx, 34, 166, 100, 118, 14);
    ctx.fill();
    ctx.fillStyle = '#21495a';
    ctx.beginPath();
    ctx.moveTo(84, 180);
    ctx.lineTo(118, 224);
    ctx.lineTo(98, 224);
    ctx.lineTo(98, 272);
    ctx.lineTo(70, 272);
    ctx.lineTo(70, 224);
    ctx.lineTo(50, 224);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#25525f';
    ctx.font = `900 44px ${FONT_JP}`;
    ctx.fillText('高台へ にげよう', 318, 206);
    ctx.font = `700 26px ${FONT_JP}`;
    ctx.fillStyle = '#4a6c72';
    ctx.fillText('避難路を ふさがないこと', 318, 252);
    // border + rust
    ctx.strokeStyle = '#1f4554';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, W - 12, H - 12);
    const drip = (x, y, len, w) => {
      const dg = ctx.createLinearGradient(0, y, 0, y + len);
      dg.addColorStop(0, 'rgba(154,86,50,0.55)');
      dg.addColorStop(1, 'rgba(154,86,50,0)');
      ctx.fillStyle = dg;
      ctx.fillRect(x - w / 2, y, w, len);
    };
    drip(30, 20, 150, 16);
    drip(W - 32, 20, 110, 20);
    drip(W - 120, 20, 70, 10);
    for (const [bx, by] of [
      [26, 26],
      [W - 26, 26],
      [26, H - 26],
      [W - 26, H - 26],
    ]) {
      ctx.fillStyle = '#8b5a3e';
      ctx.beginPath();
      ctx.arc(bx, by, 9, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(170,98,58,0.4)';
      ctx.beginPath();
      ctx.ellipse(bx + 10, by + 12, 24, 13, 0.5, 0, TAU);
      ctx.fill();
    }
    peelCorner(ctx, 6, 6, 44, 0, Math.PI / 2, '#a89b80');
    peelCorner(ctx, W - 6, H - 6, 34, Math.PI, Math.PI * 1.5, '#a89b80');
    speckle(ctx, W, H, rng, 220, ['#a57f5a', '#ffffff', '#7d6a55'], 0.8, 2.6, 0.2);
    scratches(ctx, W, H, rng, 22, 'rgba(255,255,255,0.22)', 70);
  });
}

export function noEntryTexture() {
  const W = 384;
  const H = 240;
  return canvasTexture(W, H, (ctx) => {
    const rng = mulberry32(3311);
    ctx.fillStyle = '#f6f1e2';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#d2402f';
    ctx.lineWidth = 16;
    ctx.strokeRect(14, 14, W - 28, H - 28);
    ctx.fillStyle = '#d2402f';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 86px ${FONT_JP}`;
    ctx.fillText('立入禁止', W / 2, 98);
    ctx.fillStyle = '#21495a';
    ctx.font = `800 30px ${FONT_LATIN}`;
    ctx.fillText('KEEP OUT  ·  NO ENTRY', W / 2, 178);
    ctx.font = `700 20px ${FONT_JP}`;
    ctx.fillStyle = '#5d6f73';
    ctx.fillText('関係者以外 立入禁止', W / 2, 208);
    const drip = (x, y, len, w) => {
      const dg = ctx.createLinearGradient(0, y, 0, y + len);
      dg.addColorStop(0, 'rgba(154,86,50,0.5)');
      dg.addColorStop(1, 'rgba(154,86,50,0)');
      ctx.fillStyle = dg;
      ctx.fillRect(x - w / 2, y, w, len);
    };
    drip(28, 24, 110, 14);
    drip(W - 30, 24, 90, 12);
    ctx.fillStyle = '#8b5a3e';
    for (const [bx, by] of [
      [26, 26],
      [W - 26, 26],
      [26, H - 26],
      [W - 26, H - 26],
    ]) {
      ctx.beginPath();
      ctx.arc(bx, by, 7, 0, TAU);
      ctx.fill();
    }
    peelCorner(ctx, W - 6, H - 6, 34, Math.PI, Math.PI * 1.5, '#a89b80');
    speckle(ctx, W, H, rng, 200, ['#a57f5a', '#ffffff', '#7d6a55'], 0.8, 2.6, 0.22);
    scratches(ctx, W, H, rng, 18, 'rgba(255,255,255,0.22)', 60);
  });
}

function peelCorner(ctx, x, y, r, a0, a1, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.arc(x, y, r, a0, a1);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(150,84,48,0.7)';
  ctx.lineWidth = 4;
  ctx.stroke();
}

// ---------------------------------------------------------------------------
// Instrument hard-case top graphic (brushed silver lid, panel seams, stickers)
// Texture maps the silhouette bounding box: left = tail/lower bout, right = neck/headstock.
// ---------------------------------------------------------------------------
export function caseTopTexture(kind = 'guitar') {
  const W = 1024;
  const H = 512;
  return canvasTexture(W, H, (ctx) => {
    const bass = kind === 'bass';
    const rng = mulberry32(bass ? 9311 : 7321);
    // --- brushed silver gradient ---
    const g = ctx.createLinearGradient(0, 80, W, H - 40);
    g.addColorStop(0, '#c3ccd1');
    g.addColorStop(0.18, '#e7edee');
    g.addColorStop(0.36, '#cfd8db');
    g.addColorStop(0.55, '#edf2f2');
    g.addColorStop(0.74, '#c6d0d5');
    g.addColorStop(0.9, '#e2e8ea');
    g.addColorStop(1, '#b9c4ca');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // soft top sheen
    const sg = ctx.createRadialGradient(W * 0.42, H * 0.36, 20, W * 0.42, H * 0.4, W * 0.5);
    sg.addColorStop(0, 'rgba(255,255,255,0.42)');
    sg.addColorStop(0.5, 'rgba(255,255,255,0.08)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, W, H);
    // brushed streaks
    for (let i = 0; i < 380; i++) {
      const y = rng() * H;
      const x0 = rng() * W;
      const l = 40 + rng() * 300;
      ctx.strokeStyle = rng() < 0.55 ? `rgba(255,255,255,${0.05 + rng() * 0.1})` : `rgba(88,110,122,${0.03 + rng() * 0.07})`;
      ctx.lineWidth = 0.6 + rng() * 1.5;
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 + l, y + (rng() - 0.5) * 3);
      ctx.stroke();
    }
    // darker rim shadow (reads as bevelled edge)
    ctx.save();
    ctx.strokeStyle = 'rgba(70,98,110,0.42)';
    ctx.lineWidth = 26;
    ctx.strokeRect(13, 13, W - 26, H - 26);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 5;
    ctx.strokeRect(31, 31, W - 62, H - 62);
    ctx.restore();

    // --- lid panel seams ---
    ctx.lineJoin = 'round';
    const seam = (draw, w = 3.2) => {
      ctx.strokeStyle = 'rgba(44,78,92,0.62)';
      ctx.lineWidth = w;
      draw();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 1.6;
      ctx.save();
      ctx.translate(1.5, 2.2);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      draw();
      ctx.stroke();
      ctx.restore();
    };
    seam(() => {
      roundedRect2D(ctx, 58, 44, W - 116, H - 88, 56);
    }, 3.6);
    // waist seam + lower bout panel line
    seam(() => {
      const sx = bass ? 492 : 452;
      ctx.beginPath();
      ctx.moveTo(sx, 44);
      ctx.quadraticCurveTo(sx + 20, H / 2, sx, H - 44);
    }, 2.6);
    seam(() => {
      ctx.beginPath();
      ctx.moveTo(58, H * 0.3);
      ctx.quadraticCurveTo(W * 0.22, H * 0.12, bass ? 400 : 360, 44);
    }, 2.2);
    // secondary small panel around neck
    seam(() => {
      roundedRect2D(ctx, 742, 74, 208, H - 148, 34);
    }, 2.2);

    // --- stickers ---
    // 1) round brass-ringed band emblem
    const ex = bass ? 312 : 300;
    const ey = 206;
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(-0.08);
    ctx.fillStyle = 'rgba(40,70,80,0.25)';
    ctx.beginPath();
    ctx.arc(4, 6, 66, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#fff8e6';
    ctx.beginPath();
    ctx.arc(0, 0, 62, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#21495a';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#2f8089';
    ctx.beginPath();
    ctx.arc(0, 0, 50, 0, TAU);
    ctx.fill();
    // little wave + sun + note motif
    ctx.fillStyle = '#ffd348';
    ctx.beginPath();
    ctx.arc(-14, -10, 16, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = '#e9fbf8';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    for (let k = 0; k < 2; k++) {
      ctx.beginPath();
      ctx.moveTo(-34, 10 + k * 14);
      ctx.quadraticCurveTo(-18, 0 + k * 14, 0, 10 + k * 14);
      ctx.quadraticCurveTo(18, 20 + k * 14, 36, 10 + k * 14);
      ctx.stroke();
    }
    ctx.fillStyle = '#ff8d6e';
    ctx.beginPath();
    ctx.ellipse(24, -20, 8, 6, -0.4, 0, TAU);
    ctx.fill();
    ctx.fillRect(30, -42, 3.5, 24);
    ctx.font = `900 17px ${FONT_JP}`;
    ctx.fillStyle = '#fff3d6';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('軽音部', 0, 42);
    ctx.restore();

    // 2) long white label: SHIOMI HIGH MUSIC CLUB
    ctx.save();
    ctx.translate(bass ? 250 : 232, 356);
    ctx.rotate(bass ? 0.035 : -0.045);
    ctx.fillStyle = 'rgba(40,70,80,0.22)';
    roundedRect2D(ctx, -168 + 4, -27 + 5, 336, 54, 9);
    ctx.fill();
    ctx.fillStyle = '#fbf7ec';
    roundedRect2D(ctx, -168, -27, 336, 54, 9);
    ctx.fill();
    ctx.strokeStyle = '#21495a';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#25525f';
    ctx.font = `800 23px ${FONT_LATIN}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SHIOMI HIGH MUSIC CLUB', 0, -3);
    ctx.fillStyle = '#d2553c';
    ctx.font = `800 17px ${FONT_JP}`;
    ctx.fillText('潮見高等学校 軽音楽部', 0, 15);
    ctx.restore();

    // 3) coral music note sticker
    ctx.save();
    ctx.translate(bass ? 560 : 548, 138);
    ctx.rotate(0.14);
    ctx.fillStyle = '#ff8d6e';
    drawNote(ctx, 0, 0, 1.15);
    ctx.strokeStyle = '#21495a';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
    // small teal note
    ctx.save();
    ctx.translate(bass ? 590 : 610, 372);
    ctx.rotate(-0.16);
    ctx.fillStyle = '#4fa9a6';
    drawNote(ctx, 0, 0, 0.72);
    ctx.strokeStyle = '#21495a';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();

    // 4) yellow star sticker
    ctx.save();
    ctx.translate(132, 168);
    ctx.rotate(-0.22);
    starPath(ctx, 0, 0, 34, 15, 5);
    ctx.fillStyle = '#ffd348';
    ctx.fill();
    ctx.strokeStyle = '#21495a';
    ctx.lineWidth = 3;
    ctx.stroke();
    starPath(ctx, -6, -7, 8, 3.5, 5);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fill();
    ctx.restore();

    if (!bass) {
      // headstock name tag 「軽音部」
      ctx.save();
      ctx.translate(884, 256);
      ctx.rotate(0.03);
      ctx.fillStyle = '#fbf7ec';
      roundedRect2D(ctx, -50, -34, 100, 68, 10);
      ctx.fill();
      ctx.strokeStyle = '#21495a';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#d2553c';
      ctx.font = `900 30px ${FONT_JP}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('軽音部', 0, 3);
      ctx.restore();
      // small wave stamp
      ctx.save();
      ctx.translate(452, 300);
      ctx.fillStyle = '#4fa9a6';
      roundedRect2D(ctx, -40, -22, 80, 44, 8);
      ctx.fill();
      ctx.strokeStyle = '#21495a';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.strokeStyle = '#fff8e6';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-26, 4);
      ctx.quadraticCurveTo(-12, -10, 0, 2);
      ctx.quadraticCurveTo(12, 14, 26, 0);
      ctx.stroke();
      ctx.restore();
    } else {
      // bass: lightning "SEA BREEZE" band sticker
      ctx.save();
      ctx.translate(876, 256);
      ctx.rotate(-0.04);
      ctx.fillStyle = '#21495a';
      roundedRect2D(ctx, -54, -58, 108, 116, 12);
      ctx.fill();
      ctx.fillStyle = '#ffd348';
      ctx.beginPath();
      ctx.moveTo(8, -44);
      ctx.lineTo(-20, 2);
      ctx.lineTo(-2, 2);
      ctx.lineTo(-12, 42);
      ctx.lineTo(24, -8);
      ctx.lineTo(4, -8);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff3d6';
      ctx.font = `900 17px ${FONT_LATIN}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SEA BREEZE', 0, 46);
      ctx.restore();
      // offset teal chevron sticker
      ctx.save();
      ctx.translate(500, 292);
      ctx.rotate(0.2);
      ctx.strokeStyle = '#2f8089';
      ctx.lineWidth = 10;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-26, -16);
      ctx.lineTo(0, 12);
      ctx.lineTo(26, -16);
      ctx.moveTo(-26, 6);
      ctx.lineTo(0, 34);
      ctx.lineTo(26, 6);
      ctx.stroke();
      ctx.restore();
      // coral strip sticker near tail
      ctx.save();
      ctx.translate(118, 310);
      ctx.rotate(-0.3);
      ctx.fillStyle = '#ff8d6e';
      roundedRect2D(ctx, -46, -14, 92, 28, 6);
      ctx.fill();
      ctx.strokeStyle = '#21495a';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.fillStyle = '#fff8e6';
      ctx.font = `800 15px ${FONT_LATIN}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('UMIKAZE', 0, 1);
      ctx.restore();
    }

    // --- wear: scuffs, scuffs through the lid, water rings ---
    ctx.lineCap = 'round';
    for (let i = 0; i < 26; i++) {
      ctx.strokeStyle = `rgba(255,255,255,${0.10 + rng() * 0.22})`;
      ctx.lineWidth = 1 + rng() * 2;
      const x = 60 + rng() * (W - 120);
      const y = 50 + rng() * (H - 100);
      const a = (rng() - 0.5) * 1.2;
      const l = 14 + rng() * 60;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 0.4);
      ctx.stroke();
    }
    for (let i = 0; i < 14; i++) {
      ctx.strokeStyle = `rgba(60,92,104,${0.08 + rng() * 0.12})`;
      ctx.lineWidth = 1 + rng() * 2.4;
      const x = 70 + rng() * (W - 140);
      const y = 60 + rng() * (H - 120);
      ctx.beginPath();
      ctx.arc(x, y, 9 + rng() * 16, rng() * TAU, rng() * TAU + 0.8);
      ctx.stroke();
    }
    // tiny dried raindrop rings
    for (let i = 0; i < 34; i++) {
      const x = 80 + rng() * (W - 160);
      const y = 70 + rng() * (H - 140);
      const r = 3 + rng() * 7;
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 0.7, rng(), 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(70,100,112,0.25)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  });
}

function drawNote(ctx, x, y, s) {
  ctx.beginPath();
  ctx.ellipse(x - 12 * s, y + 16 * s, 13 * s, 9.5 * s, -0.4, 0, TAU);
  ctx.ellipse(x + 16 * s, y + 9 * s, 13 * s, 9.5 * s, -0.4, 0, TAU);
  ctx.rect(x - 2 * s, y - 28 * s, 4.5 * s, 46 * s);
  ctx.rect(x + 26 * s, y - 35 * s, 4.5 * s, 46 * s);
  ctx.moveTo(x - 2 * s, y - 28 * s);
  ctx.lineTo(x + 30.5 * s, y - 38 * s);
  ctx.lineTo(x + 30.5 * s, y - 26 * s);
  ctx.lineTo(x - 2 * s, y - 16 * s);
  ctx.closePath();
}

function starPath(ctx, cx, cy, R, r, n) {
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / n;
    const rad = i % 2 === 0 ? R : r;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

// ---------------------------------------------------------------------------
// Clear vinyl umbrella film (u = around, panels; v = apex(0) -> rim(1))
// ---------------------------------------------------------------------------
export function umbrellaFilmTexture() {
  return canvasTexture(
    512,
    512,
    (ctx) => {
      const S = 512;
      const rng = mulberry32(5150);
      const g = ctx.createLinearGradient(0, 0, 0, S);
      g.addColorStop(0, '#f6fdfd');
      g.addColorStop(0.45, '#e2f4f6');
      g.addColorStop(0.8, '#d2ecf0');
      g.addColorStop(0.9, '#b4d9e0');
      g.addColorStop(0.97, '#95c3cd');
      g.addColorStop(1, '#82b3c0');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, S, S);
      // panel boundary lines (u = k/8)
      for (let k = 0; k <= 8; k++) {
        const x = (k / 8) * S;
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        ctx.fillRect(x - 3, 0, 3, S);
        ctx.fillStyle = 'rgba(120,164,176,0.22)';
        ctx.fillRect(x, 0, 1.6, S);
        // soft sheen next to each fold
        const sg = ctx.createLinearGradient(x + 2, 0, x + 46, 0);
        sg.addColorStop(0, 'rgba(255,255,255,0.62)');
        sg.addColorStop(0.5, 'rgba(255,255,255,0.18)');
        sg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = sg;
        ctx.fillRect(x + 2, 0, 44, S);
      }
      // radial water streaks
      for (let i = 0; i < 80; i++) {
        const x = rng() * S;
        const y0 = 20 + rng() * S * 0.62;
        const l = 18 + rng() * 110;
        ctx.strokeStyle = rng() < 0.6 ? `rgba(255,255,255,${0.14 + rng() * 0.22})` : `rgba(112,160,172,${0.06 + rng() * 0.1})`;
        ctx.lineWidth = 0.8 + rng() * 2.2;
        ctx.beginPath();
        ctx.moveTo(x, y0);
        ctx.lineTo(x + (rng() - 0.5) * 5, y0 + l);
        ctx.stroke();
      }
      // dark wet rim band
      const rg = ctx.createLinearGradient(0, S * 0.88, 0, S);
      rg.addColorStop(0, 'rgba(96,148,160,0)');
      rg.addColorStop(1, 'rgba(84,136,150,0.55)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, S * 0.88, S, S * 0.12);
      // apex wet hub
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(0, 0, S, 10);
    },
    { wrapS: THREE.RepeatWrapping }
  );
}

// ---------------------------------------------------------------------------
// Nobori flags (vertical banner cloth)
// ---------------------------------------------------------------------------
export function noboriTexture(kind = 'tairyo') {
  const W = 192;
  const H = 640;
  return canvasTexture(W, H, (ctx) => {
    const rng = mulberry32(kind === 'tairyo' ? 1201 : 1202);
    const yellow = kind === 'tairyo';
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    if (yellow) {
      bg.addColorStop(0, '#ffdb5a');
      bg.addColorStop(0.6, '#ffd24a');
      bg.addColorStop(1, '#f6b93f');
    } else {
      bg.addColorStop(0, '#3a9a96');
      bg.addColorStop(0.6, '#2f8b8a');
      bg.addColorStop(1, '#23737c');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    // sleeve strip along the pole edge
    ctx.fillStyle = yellow ? '#fff3d2' : '#f4ecd6';
    ctx.fillRect(0, 0, 16, H);
    ctx.fillStyle = 'rgba(33,73,90,0.65)';
    ctx.fillRect(16, 0, 3, H);
    // top band
    ctx.fillStyle = yellow ? '#ff6c4b' : '#fff1d0';
    ctx.fillRect(0, 0, W, 34);
    ctx.fillStyle = yellow ? '#fff1d0' : '#ef6558';
    ctx.fillRect(0, 34, W, 8);
    // decorative waves at bottom
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (let k = 0; k < 4; k++) {
      ctx.strokeStyle = yellow ? 'rgba(47,143,138,0.85)' : 'rgba(255,232,180,0.85)';
      ctx.beginPath();
      for (let x = 16; x <= W; x += 8) {
        const y = H - 96 + k * 20 + Math.sin((x / 22) + k * 1.1) * 7;
        if (x === 16) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // main text
    if (yellow) {
      verticalText(ctx, '大漁', 104, 70, 490, `900 150px ${FONT_SERIF}`, '#d8462f', '#fff6dc', 16);
    } else {
      verticalText(ctx, '安全航海', 104, 62, 512, `900 108px ${FONT_JP}`, '#fff2d2', '#1c5863', 12);
    }
    // small latin
    ctx.save();
    ctx.translate(W - 22, H - 30);
    ctx.rotate(-Math.PI / 2);
    ctx.font = `800 18px ${FONT_LATIN}`;
    ctx.fillStyle = yellow ? 'rgba(33,73,90,0.75)' : 'rgba(255,240,210,0.8)';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(yellow ? 'TAIRYO · SHIOMI PORT' : 'SAFE VOYAGE · SHIOMI', 0, 0);
    ctx.restore();
    // weather
    speckle(ctx, W, H, rng, 240, ['#ffffff', '#21495a', '#b76847'], 0.8, 2.8, 0.13);
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    for (let i = 0; i < 14; i++) {
      ctx.lineWidth = 1 + rng() * 2;
      const x = rng() * W;
      ctx.beginPath();
      ctx.moveTo(x, 40 + rng() * 200);
      ctx.lineTo(x + (rng() - 0.5) * 10, 300 + rng() * 300);
      ctx.stroke();
    }
  });
}

// ---------------------------------------------------------------------------
// Buoy painted number decal (transparent, distressed)
// ---------------------------------------------------------------------------
export function buoyDecalTexture(num = '17', ink = '#1f4c5c') {
  return canvasTexture(256, 256, (ctx) => {
    const rng = mulberry32(parseInt(num, 10) * 37 + 5);
    ctx.clearRect(0, 0, 256, 256);
    // painted cream patch, roughly brushed circle
    ctx.save();
    ctx.translate(128, 128);
    ctx.fillStyle = 'rgba(248,244,228,0.9)';
    ctx.beginPath();
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * TAU;
      const r = 104 + Math.sin(a * 7 + 1.3) * 6 + (rng() - 0.5) * 5;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // number
    ctx.font = `900 148px ${FONT_LATIN}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = ink;
    ctx.fillText(num, 128, 136);
    // faded top highlight pass
    ctx.fillStyle = 'rgba(248,241,220,0.45)';
    ctx.fillText(num, 124, 130);
    // distress: paint chips knocked out
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 260; i++) {
      const x = rng() * 256;
      const y = rng() * 256;
      const r = 1 + rng() * 7;
      ctx.globalAlpha = 0.35 + rng() * 0.6;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * (0.4 + rng() * 0.7), rng() * 3, 0, TAU);
      ctx.fill();
    }
    // worn edges
    ctx.globalAlpha = 0.8;
    for (let i = 0; i < 26; i++) {
      const a = rng() * TAU;
      ctx.beginPath();
      ctx.arc(128 + Math.cos(a) * 100, 128 + Math.sin(a) * 100, 8 + rng() * 16, 0, TAU);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  });
}

// ---------------------------------------------------------------------------
// Small foam-box labels / tags
// ---------------------------------------------------------------------------
const _labelCache = new Map();
export function foamLabelTexture(variant = 0) {
  if (_labelCache.has(variant)) return _labelCache.get(variant);
  const v = variant % 5;
  const tex = canvasTexture(160, 110, (ctx) => {
    const rng = mulberry32(500 + v * 17);
    ctx.clearRect(0, 0, 160, 110);
    if (v === 0) {
      ctx.fillStyle = '#fdfbf2';
      roundedRect2D(ctx, 4, 4, 152, 102, 10);
      ctx.fill();
      ctx.strokeStyle = '#21495a';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#ff6c4b';
      ctx.fillRect(12, 12, 136, 36);
      ctx.fillStyle = '#fff8e6';
      ctx.font = `900 28px ${FONT_JP}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('鮮魚', 80, 31);
      ctx.fillStyle = '#21495a';
      ctx.font = `800 26px ${FONT_JP}`;
      ctx.fillText('潮見港 朝獲れ', 80, 74);
      ctx.font = `700 14px ${FONT_LATIN}`;
      ctx.fillStyle = '#4f6a72';
      ctx.fillText('SHIOMI · No.3  17kg', 80, 95);
    } else if (v === 1) {
      ctx.fillStyle = '#ffe9a6';
      roundedRect2D(ctx, 4, 4, 152, 102, 10);
      ctx.fill();
      ctx.strokeStyle = '#21495a';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#2f8089';
      ctx.font = `900 44px ${FONT_JP}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('活〆', 80, 44);
      ctx.fillStyle = '#c9503c';
      ctx.font = `800 20px ${FONT_JP}`;
      ctx.fillText('氷締め · 新鮮', 80, 82);
      ctx.strokeStyle = '#2f8089';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(28, 84, 11, 0.2, Math.PI * 1.7);
      ctx.stroke();
    } else if (v === 2) {
      ctx.fillStyle = '#2f8b8a';
      roundedRect2D(ctx, 4, 4, 152, 102, 12);
      ctx.fill();
      ctx.strokeStyle = '#f6f1e2';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#fff6df';
      ctx.font = `900 36px ${FONT_JP}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('朝獲れ', 80, 42);
      ctx.font = `700 18px ${FONT_LATIN}`;
      ctx.fillText('SHIOMI FISH MARKET', 80, 80);
    } else if (v === 3) {
      ctx.fillStyle = '#fdfbf2';
      roundedRect2D(ctx, 4, 4, 152, 102, 8);
      ctx.fill();
      ctx.fillStyle = '#e9e2cf';
      ctx.fillRect(12, 64, 136, 32);
      ctx.fillStyle = '#21495a';
      ctx.font = `900 52px ${FONT_HAND}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('17', 80, 42);
      ctx.font = `700 20px ${FONT_HAND}`;
      ctx.fillStyle = '#4a646c';
      ctx.fillText('第七 潮風丸', 80, 82);
    } else {
      ctx.fillStyle = 'rgba(255,211,72,0.95)';
      ctx.beginPath();
      ctx.moveTo(20, 10);
      ctx.lineTo(150, 20);
      ctx.lineTo(142, 96);
      ctx.lineTo(12, 88);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#21495a';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#21495a';
      ctx.font = `900 30px ${FONT_JP}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('取扱注意', 80, 54);
    }
    speckle(ctx, 160, 110, rng, 50, ['#c7b99b', '#ffffff'], 0.8, 2.2, 0.25);
  });
  _labelCache.set(variant, tex);
  return tex;
}

// ---------------------------------------------------------------------------
// Generic wet/rust decal helper texture: small round rust blotch (alpha)
// ---------------------------------------------------------------------------
export function rustBlotchTexture(seed = 3) {
  return canvasTexture(128, 128, (ctx) => {
    const rng = mulberry32(seed * 97 + 3);
    ctx.clearRect(0, 0, 128, 128);
    for (let i = 0; i < 46; i++) {
      const a = rng() * TAU;
      const r = rng() * 38;
      ctx.globalAlpha = 0.25 + rng() * 0.45;
      ctx.fillStyle = rng() < 0.5 ? '#9a5636' : rng() < 0.6 ? '#b76847' : '#d18a5a';
      ctx.beginPath();
      ctx.ellipse(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 5 + rng() * 15, 4 + rng() * 11, rng() * 3, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  });
}

// ---------------------------------------------------------------------------
// Chalk / notice board (small, leaning near waiting room)
// ---------------------------------------------------------------------------
export function chalkboardTexture() {
  const W = 384;
  const H = 256;
  return canvasTexture(W, H, (ctx) => {
    const rng = mulberry32(606);
    ctx.fillStyle = '#2f555f';
    ctx.fillRect(0, 0, W, H);
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, 'rgba(255,255,255,0.10)');
    g.addColorStop(1, 'rgba(0,0,0,0.12)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff8e8';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `900 46px ${FONT_HAND}`;
    ctx.fillText('本日の水揚げ', W / 2, 46);
    ctx.strokeStyle = 'rgba(255,248,232,0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(48, 76);
    ctx.quadraticCurveTo(W / 2, 84, W - 48, 74);
    ctx.stroke();
    ctx.font = `700 32px ${FONT_HAND}`;
    ctx.fillStyle = '#ffe58c';
    ctx.textAlign = 'left';
    ctx.fillText('アジ    ○○ kg', 42, 118);
    ctx.fillStyle = '#ffb59e';
    ctx.fillText('タイ    ○○ kg', 42, 160);
    ctx.fillStyle = '#bdeee6';
    ctx.fillText('サバ    ○○ kg', 42, 202);
    ctx.fillStyle = 'rgba(255,248,232,0.75)';
    ctx.font = `700 22px ${FONT_HAND}`;
    ctx.textAlign = 'right';
    ctx.fillText('潮見港 漁協', W - 34, 228);
    speckle(ctx, W, H, rng, 120, ['#e9eef0', '#a9c4c8'], 0.8, 2.4, 0.14);
  });
}
