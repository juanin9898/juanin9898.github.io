// Wheelhouse interiors: helm console, glowing screens, wheel, chart, raincoat,
// omamori, thermos & mug, catch photos, tide clipboard, ceiling lamp.
import * as THREE from 'three';
import { COLORS } from '../core/constants.js';
import {
  toon, canvasTexture, box, rbox, cyl, sphere, torus, tube, quad, FONT_JP, FONT_HAND, FONT_LATIN, FONT_SERIF, roundedRect2D, clamp, lerp,
} from '../core/utils.js';
import { M, EDGE_SOFT } from './boats_parts.js';

const PI = Math.PI;

// ---------------------------------------------------------------------------
// Canvas textures
// ---------------------------------------------------------------------------
let _tex = null;
function T() {
  if (_tex) return _tex;
  const radar = canvasTexture(256, 200, (ctx, W, H) => {
    ctx.fillStyle = '#052326';
    ctx.fillRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2 + 2, R = 88;
    const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, R);
    g.addColorStop(0, '#12514c');
    g.addColorStop(0.65, '#0a3838');
    g.addColorStop(1, '#052226');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, PI * 2);
    ctx.fill();
    // landmass blobs near the rim
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, PI * 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(120,205,150,0.42)';
    ctx.beginPath();
    ctx.moveTo(cx + R, cy - 40);
    ctx.quadraticCurveTo(cx + 52, cy - 20, cx + 62, cy + 18);
    ctx.quadraticCurveTo(cx + 72, cy + 46, cx + R, cy + 52);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(170,240,190,0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // depth contours
    ctx.strokeStyle = 'rgba(120,235,190,0.28)';
    ctx.lineWidth = 1.5;
    for (let k = 0; k < 2; k++) {
      ctx.beginPath();
      ctx.moveTo(cx - R + 10, cy + 20 + k * 14);
      ctx.bezierCurveTo(cx - 30, cy - 26 + k * 16, cx + 16, cy + 54 - k * 18, cx + 66, cy - 6 + k * 8);
      ctx.stroke();
    }
    // sweep wedge
    const ang = -0.85;
    const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, R);
    grad.addColorStop(0, 'rgba(150,255,205,0.62)');
    grad.addColorStop(1, 'rgba(150,255,205,0.0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, R, ang, ang + 0.85);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    // rings + crosshair
    ctx.strokeStyle = 'rgba(130,250,195,0.6)';
    ctx.lineWidth = 1.8;
    for (const f of [0.36, 0.68, 1.0]) {
      ctx.beginPath();
      ctx.arc(cx, cy, R * f, 0, PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(130,250,195,0.3)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx - R, cy);
    ctx.lineTo(cx + R, cy);
    ctx.moveTo(cx, cy - R);
    ctx.lineTo(cx, cy + R);
    ctx.stroke();
    // bearing ticks
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (R - 5), cy + Math.sin(a) * (R - 5));
      ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R);
      ctx.stroke();
    }
    // blips
    const blips = [[cx + 22, cy - 16, '#d8ffe8', 3.5], [cx - 26, cy - 28, '#d8ffe8', 3], [cx - 8, cy + 34, '#ffd36a', 4], [cx + 38, cy + 24, '#d8ffe8', 3], [cx - 36, cy + 8, '#ffb45e', 3], [cx + 6, cy - 44, '#d8ffe8', 2.6]];
    for (const [bx, by, bc, br] of blips) {
      ctx.fillStyle = bc;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, PI * 2);
      ctx.fill();
      ctx.strokeStyle = bc;
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.arc(bx, by, br * 2.4, 0, PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // readouts
    ctx.fillStyle = '#9dffd0';
    ctx.font = `700 15px ${FONT_LATIN}`;
    ctx.fillText('RADAR', 10, 22);
    ctx.font = `600 13px ${FONT_LATIN}`;
    ctx.fillStyle = '#7fe8c0';
    ctx.fillText('1.5NM  N-UP', 10, H - 10);
    ctx.fillStyle = '#ffd36a';
    ctx.fillText('CPA 0.42', W - 86, H - 10);
  });

  const sweep = canvasTexture(256, 256, (ctx, W, H) => {
    ctx.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2, R = 122;
    const g = ctx.createRadialGradient(cx, cy, 3, cx, cy, R);
    g.addColorStop(0, 'rgba(190,255,225,0.95)');
    g.addColorStop(0.5, 'rgba(130,255,200,0.45)');
    g.addColorStop(1, 'rgba(120,255,195,0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, R, -0.78, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(210,255,235,0.95)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + R, cy);
    ctx.stroke();
  });

  const fish = canvasTexture(220, 190, (ctx, W, H) => {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#2a8fd0');
    g.addColorStop(0.45, '#115a99');
    g.addColorStop(1, '#0a2f60');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // grid
    ctx.strokeStyle = 'rgba(160,220,255,0.28)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(i * (W / 5), 0);
      ctx.lineTo(i * (W /5), H);
      ctx.stroke();
    }
    for (let j = 1; j < 5; j++) {
      ctx.beginPath();
      ctx.moveTo(0, j * (H / 5));
      ctx.lineTo(W, j * (H / 5));
      ctx.stroke();
    }
    // surface clutter
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let x = 0; x < W; x += 4) {
      const h = 4 + 5 * Math.abs(Math.sin(x * 0.31) * Math.cos(x * 0.11));
      ctx.fillRect(x, 0, 3, h);
    }
    // seabed
    ctx.fillStyle = '#ff9d3c';
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, H - 38);
    ctx.bezierCurveTo(W * 0.25, H - 46, W * 0.4, H - 28, W * 0.6, H - 40);
    ctx.bezierCurveTo(W * 0.78, H - 50, W * 0.9, H - 34, W, H - 44);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd35e';
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, H - 16);
    ctx.bezierCurveTo(W * 0.3, H - 22, W * 0.55, H - 10, W * 0.8, H - 20);
    ctx.lineTo(W, H - 14);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
    // fish arches
    const arcs = [[48, 92, 11, '#ffb347'], [78, 118, 15, '#ff7a3c'], [112, 70, 9, '#ffe07a'], [128, 132, 7, '#ff8d4a'], [152, 58, 14, '#ff6a3c'], [168, 108, 18, '#ffcf5e'], [42, 142, 8, '#ff8d4a'], [98, 100, 6, '#ffe07a'], [184, 80, 9, '#ffb347']];
    for (const [ax, ay, ar, ac] of arcs) {
      ctx.strokeStyle = ac;
      ctx.lineWidth = Math.max(3, ar * 0.42);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(ax, ay, ar, PI * 1.12, PI * 1.88);
      ctx.stroke();
    }
    // big echo
    ctx.strokeStyle = '#ff5a3c';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(138, 118, 24, PI * 1.14, PI * 1.86);
    ctx.stroke();
    // depth labels
    ctx.fillStyle = '#eaf7ff';
    ctx.font = `700 13px ${FONT_LATIN}`;
    ctx.fillText('0', 4, 16);
    ctx.fillText('10', 4, H * 0.32 + 6);
    ctx.fillText('20', 4, H * 0.55 + 6);
    ctx.fillText('30m', 4, H * 0.80 + 8);
    ctx.fillStyle = '#ffe27a';
    ctx.font = `800 15px ${FONT_LATIN}`;
    ctx.fillText('FISH 28.4m', W - 110, 22);
    ctx.fillStyle = '#9fd8ff';
    ctx.font = `600 12px ${FONT_LATIN}`;
    ctx.fillText('GAIN AUTO', W - 86, H - 8);
  });

  const chart = canvasTexture(360, 270, (ctx, W, H) => {
    ctx.fillStyle = '#d6eee7';
    ctx.fillRect(0, 0, W, H);
    // shallow tint band
    const g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, 'rgba(150,214,224,0.65)');
    g.addColorStop(0.5, 'rgba(214,238,231,0.0)');
    g.addColorStop(1, 'rgba(122,200,212,0.55)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // land masses
    const land = (pts, fill) => {
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = '#b99264';
      ctx.lineWidth = 3;
      ctx.stroke();
    };
    land([[0, 0], [118, 0], [104, 36], [126, 58], [96, 86], [62, 74], [40, 104], [0, 112]], '#f2e4c2');
    land([[W, 60], [W - 74, 76], [W - 96, 112], [W - 60, 150], [W - 22, 146], [W, 168]], '#f2e4c2');
    land([[92, H], [110, H - 50], [150, H - 64], [188, H - 34], [236, H - 48], [268, H - 14], [276, H]], '#f2e4c2');
    // breakwater dashes
    ctx.strokeStyle = '#5f6f78';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(196, 168);
    ctx.lineTo(282, 158);
    ctx.stroke();
    // depth contours
    ctx.strokeStyle = 'rgba(58,140,166,0.55)';
    ctx.lineWidth = 1.6;
    for (const k of [0, 1, 2]) {
      ctx.beginPath();
      ctx.ellipse(176, 122, 118 - k * 28, 74 - k * 18, -0.25, 0, PI * 2);
      ctx.stroke();
    }
    // soundings
    ctx.fillStyle = '#256486';
    ctx.font = `700 13px ${FONT_LATIN}`;
    const nums = [[150, 110, '12'], [196, 96, '18'], [228, 128, '24'], [160, 150, '7'], [120, 132, '9'], [256, 94, '31'], [182, 66, '14'], [86, 148, '4'], [214, 186, '16']];
    for (const [x, y, s] of nums) ctx.fillText(s, x, y);
    // route
    ctx.strokeStyle = '#ef6558';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(176, 158);
    ctx.quadraticCurveTo(206, 146, 222, 118);
    ctx.quadraticCurveTo(238, 92, 272, 84);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ef6558';
    for (const [px, py] of [[176, 158], [222, 118], [272, 84]]) {
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, PI * 2);
      ctx.fill();
    }
    // boat position mark
    ctx.fillStyle = '#ffd348';
    ctx.strokeStyle = '#21495a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(176, 150);
    ctx.lineTo(185, 166);
    ctx.lineTo(176, 161);
    ctx.lineTo(167, 166);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // compass rose
    const rx = W - 46, ry = 44;
    ctx.strokeStyle = '#21495a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(rx, ry, 22, 0, PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(rx, ry - 26);
    ctx.lineTo(rx + 6, ry);
    ctx.lineTo(rx, ry - 6);
    ctx.lineTo(rx - 6, ry);
    ctx.closePath();
    ctx.fillStyle = '#ef6558';
    ctx.fill();
    ctx.fillStyle = '#21495a';
    ctx.font = `800 13px ${FONT_LATIN}`;
    ctx.fillText('N', rx - 5, ry - 28);
    // title
    ctx.fillStyle = '#21495a';
    ctx.font = `800 17px ${FONT_JP}`;
    ctx.fillText('潮見港 周辺海図', 12, 24);
    ctx.strokeStyle = 'rgba(33,73,90,0.6)';
    ctx.lineWidth = 2;
    ctx.strokeRect(3, 3, W - 6, H - 6);
  });

  const tide = canvasTexture(180, 240, (ctx, W, H) => {
    ctx.clearRect(0, 0, W, H);
    roundedRect2D(ctx, 2, 2, W - 4, H - 4, 10);
    ctx.fillStyle = '#c99c6a';
    ctx.fill();
    ctx.strokeStyle = 'rgba(33,73,90,0.5)';
    ctx.lineWidth = 3;
    ctx.stroke();
    // paper
    ctx.fillStyle = '#fdfbf0';
    ctx.fillRect(16, 26, W - 32, H - 46);
    ctx.fillStyle = '#21495a';
    ctx.font = `800 24px ${FONT_JP}`;
    ctx.textAlign = 'center';
    ctx.fillText('潮 汐 表', W / 2, 58);
    ctx.fillStyle = '#ef6558';
    ctx.fillRect(34, 66, W - 68, 3);
    ctx.font = `700 11px ${FONT_JP}`;
    ctx.fillStyle = '#3a6472';
    ctx.textAlign = 'left';
    ctx.fillText('日付', 24, 84);
    ctx.fillText('満干', 66, 84);
    ctx.fillText('時刻', 104, 84);
    ctx.fillText('潮高', 142, 84);
    ctx.strokeStyle = 'rgba(58,100,114,0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(22, 90);
    ctx.lineTo(W - 22, 90);
    ctx.stroke();
    const rows = [['6/12', '満', '04:18', '1.82'], ['', '干', '10:42', '0.31'], ['', '満', '17:05', '1.94'], ['', '干', '23:20', '0.48'], ['6/13', '満', '05:02', '1.76'], ['', '干', '11:26', '0.36'], ['', '満', '17:51', '1.88'], ['', '干', '23:58', '0.52']];
    ctx.fillStyle = '#21495a';
    rows.forEach((r, i) => {
      const y = 110 + i * 15.5;
      ctx.fillStyle = r[1] === '満' ? '#2d7f86' : '#ef6558';
      ctx.font = `700 11px ${FONT_LATIN}`;
      if (r[1]) ctx.fillText(r[1], 68, y);
      ctx.fillStyle = '#21495a';
      ctx.font = `600 11px ${FONT_LATIN}`;
      ctx.fillText(r[0], 24, y);
      ctx.fillText(r[2], 98, y);
      ctx.fillText(r[3], 142, y);
    });
    // red hanko stamp
    ctx.strokeStyle = '#e0524a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(144, 208, 14, 0, PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#e0524a';
    ctx.font = `800 13px ${FONT_JP}`;
    ctx.textAlign = 'center';
    ctx.fillText('港', 144, 213);
  });

  const omamori = canvasTexture(128, 168, (ctx, W, H) => {
    ctx.clearRect(0, 0, W, H);
    // pouch body
    const g = ctx.createLinearGradient(0, 10, 0, H - 6);
    g.addColorStop(0, '#e0524a');
    g.addColorStop(1, '#b83434');
    roundedRect2D(ctx, 10, 14, W - 20, H - 22, 16);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#f6cc63';
    ctx.lineWidth = 7;
    ctx.stroke();
    // brocade diamonds
    ctx.fillStyle = 'rgba(246,204,99,0.55)';
    for (let y = 34; y < H - 20; y += 26) {
      for (let x = 26; x < W - 16; x += 26) {
        ctx.beginPath();
        ctx.moveTo(x, y - 6);
        ctx.lineTo(x + 6, y);
        ctx.lineTo(x, y + 6);
        ctx.lineTo(x - 6, y);
        ctx.closePath();
        ctx.fill();
      }
    }
    // centre plate
    roundedRect2D(ctx, 32, 40, W - 64, H - 74, 8);
    ctx.fillStyle = 'rgba(255,240,200,0.94)';
    ctx.fill();
    ctx.strokeStyle = '#f6cc63';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#a62b2b';
    ctx.font = `800 34px ${FONT_SERIF}`;
    ctx.textAlign = 'center';
    ctx.fillText('海', W / 2, 84);
    ctx.fillText('守', W / 2, 120);
    // knot at top
    ctx.strokeStyle = '#f6cc63';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(W / 2 - 14, 18);
    ctx.lineTo(W / 2, 4);
    ctx.lineTo(W / 2 + 14, 18);
    ctx.stroke();
  });

  const photo = (variant) => canvasTexture(160, 190, (ctx, W, H) => {
    ctx.clearRect(0, 0, W, H);
    roundedRect2D(ctx, 2, 2, W - 4, H - 4, 6);
    ctx.fillStyle = '#fffdf4';
    ctx.fill();
    // inner photo
    const px = 14, py = 14, pw = W - 28, ph = H - 56;
    const g = ctx.createLinearGradient(0, py, 0, py + ph);
    g.addColorStop(0, '#c7ecf2');
    g.addColorStop(0.55, '#8fded9');
    g.addColorStop(1, '#3fb1b5');
    ctx.fillStyle = g;
    ctx.fillRect(px, py, pw, ph);
    // sun streak & waves
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(px + pw * 0.75, py + 22, 16, 9, -0.3, 0, PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(px + 8 + i * 9, py + ph - 18 - i * 7);
      ctx.quadraticCurveTo(px + pw * 0.5, py + ph - 26 - i * 7, px + pw - 8 - i * 6, py + ph - 16 - i * 7);
      ctx.stroke();
    }
    const bx = px + pw * 0.5, by = py + ph * 0.54;
    if (variant === 0) {
      // big sea bream, coral pink
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(-0.22);
      ctx.fillStyle = '#ff8a62';
      ctx.strokeStyle = '#fff3e0';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 40, 23, 0, 0, PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(33, 0);
      ctx.lineTo(58, -18);
      ctx.lineTo(54, 0);
      ctx.lineTo(58, 18);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-8, -20);
      ctx.lineTo(8, -34);
      ctx.lineTo(16, -18);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff6ea';
      ctx.beginPath();
      ctx.ellipse(-4, 6, 30, 9, 0, 0, PI * 2);
      ctx.fill();
      ctx.fillStyle = '#21495a';
      ctx.beginPath();
      ctx.arc(-24, -4, 3.6, 0, PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e06a4c';
      ctx.lineWidth = 3;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(-8 + i * 12, -18);
        ctx.quadraticCurveTo(-4 + i * 12, 0, -8 + i * 12, 18);
        ctx.stroke();
      }
      ctx.restore();
    } else {
      // smiling fisher with a fish, simple silhouette
      ctx.save();
      ctx.translate(bx, by + 6);
      ctx.fillStyle = '#21495a';
      ctx.beginPath();
      ctx.arc(0, -22, 15, 0, PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-26, 46);
      ctx.quadraticCurveTo(-22, -2, 0, -2);
      ctx.quadraticCurveTo(22, -2, 26, 46);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffd348';
      ctx.beginPath();
      ctx.moveTo(-16, -34);
      ctx.lineTo(16, -34);
      ctx.lineTo(0, -48);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffcf5e';
      ctx.beginPath();
      ctx.ellipse(34, 8, 26, 12, -0.3, 0, PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(56, 2);
      ctx.lineTo(74, -10);
      ctx.lineTo(70, 12);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // caption
    ctx.fillStyle = '#21495a';
    ctx.textAlign = 'center';
    ctx.font = `700 19px ${FONT_HAND}`;
    ctx.fillText(variant === 0 ? '大物! 38cm' : '潮見港の朝', W / 2, H - 18);
  });

  const gauge = canvasTexture(64, 64, (ctx, W, H) => {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#fbfaf2';
    ctx.beginPath();
    ctx.arc(32, 32, 28, 0, PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#21495a';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = '#3a6472';
    ctx.lineWidth = 3;
    for (let i = 0; i < 9; i++) {
      const a = PI * 0.75 + (i / 8) * PI * 1.5;
      ctx.beginPath();
      ctx.moveTo(32 + Math.cos(a) * 19, 32 + Math.sin(a) * 19);
      ctx.lineTo(32 + Math.cos(a) * 24, 32 + Math.sin(a) * 24);
      ctx.stroke();
    }
    ctx.strokeStyle = '#ef6558';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(32, 32);
    ctx.lineTo(32 + 15, 32 - 12);
    ctx.stroke();
    ctx.fillStyle = '#21495a';
    ctx.beginPath();
    ctx.arc(32, 32, 4.5, 0, PI * 2);
    ctx.fill();
  });

  const plateReg = (text) => canvasTexture(320, 96, (ctx, W, H) => {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#21495a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 60px ${FONT_LATIN}`;
    ctx.fillText(text, W / 2, H / 2 + 3);
    ctx.fillStyle = '#ef6558';
    ctx.fillRect(18, H - 14, W - 36, 5);
  });

  _tex = { radar, sweep, fish, chart, tide, omamori, photo0: photo(0), photo1: photo(1), gauge, plateReg };
  return _tex;
}

export function getInteriorTextures() {
  return T();
}

// ---------------------------------------------------------------------------
// Small interior item builders. All built facing +Z (toward viewer) in XY plane.
// ---------------------------------------------------------------------------
function unlitMat(tex, opts = {}) {
  return new THREE.MeshBasicMaterial({ map: tex, transparent: opts.transparent ?? false, alphaTest: opts.alphaTest ?? 0, toneMapped: false, side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide, depthWrite: opts.depthWrite ?? !(opts.transparent ?? false) });
}

function buildWheel(opts = {}) {
  // Returns { outer, spin } — outer faces aft (rotation.y = PI) with tilt.
  const R = opts.R ?? 0.14;
  const outer = new THREE.Group();
  outer.rotation.y = PI;
  const tilt = new THREE.Group();
  tilt.rotation.x = -(opts.tilt ?? 0.42);
  outer.add(tilt);
  const spin = new THREE.Group();
  spin.name = 'dyn-wheel-spin';
  tilt.add(spin);
  const rimMat = opts.rimMat ?? toon(0x7a4b2c);
  const hubMat = opts.hubMat ?? M.brass;
  spin.add(torus(R, 0.021, rimMat, { rs: 6, ts: 16, cast: false }));
  spin.add(torus(R, 0.008, hubMat, { rs: 4, ts: 12, pos: [0, 0, 0.018], cast: false }));
  spin.add(torus(R, 0.008, hubMat, { rs: 4, ts: 12, pos: [0, 0, -0.018], cast: false }));
  const spokes = 5;
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * PI * 2 + 0.3;
    const len = R - 0.015;
    const sp = cyl(0.011, 0.011, len, hubMat, { pos: [Math.cos(a) * len * 0.5, Math.sin(a) * len * 0.5, 0], rot: [0, 0, a - PI / 2], segments: 5 });
    spin.add(sp);
    // wooden grip knobs where spokes meet rim
    spin.add(sphere(0.026, rimMat, { pos: [Math.cos(a) * (R - 0.005), Math.sin(a) * (R - 0.005), 0], ws: 6, hs: 4 }));
  }
  const hub = cyl(0.045, 0.045, 0.075, hubMat, { rot: [PI / 2, 0, 0], segments: 8 });
  spin.add(hub);
  spin.add(sphere(0.032, rimMat, { pos: [0, 0, -0.045], ws: 6, hs: 4 }));
  // column into the dash
  const col = cyl(0.03, 0.036, 0.14, M.screenDark, { pos: [0, 0, 0.085], rot: [PI / 2, 0, 0], segments: 8 });
  tilt.add(col);
  return { outer, tilt, spin };
}

function buildRaincoat() {
  // Origin at the hanging hook; body hangs in -Y, flat against wall (thin Z).
  const g = new THREE.Group();
  const hi = toon(0xffdc4f, { emissive: 0xffc400, emissiveIntensity: 0.2 });
  const lo = toon(0xf2b93a, { emissive: 0xd99f00, emissiveIntensity: 0.12 });
  const dark = toon(0xc98f2a);
  g.add(cyl(0.012, 0.012, 0.06, M.brass, { pos: [0, 0.0, 0.02], rot: [PI / 2, 0, 0], segments: 6 }));
  g.add(sphere(0.022, M.brass, { pos: [0, 0.0, 0.055], ws: 6, hs: 5 }));
  // hanger loop
  g.add(torus(0.032, 0.009, dark, { pos: [0, -0.04, 0.035], rs: 5, ts: 10 }));
  // hood
  const hood = sphere(0.078, hi, { pos: [0, -0.105, 0.03], ws: 9, hs: 6 });
  hood.scale.set(1.0, 1.05, 0.52);
  g.add(hood);
  // shoulders / body (flattened tapered cylinder)
  const body = cyl(0.1, 0.155, 0.36, hi, { pos: [0, -0.32, 0.035], segments: 9 });
  body.scale.z = 0.36;
  g.add(body);
  // hem
  const hem = cyl(0.16, 0.165, 0.05, lo, { pos: [0, -0.52, 0.035], segments: 9 });
  hem.scale.z = 0.34;
  g.add(hem);
  // sleeves
  for (const s of [-1, 1]) {
    const sl = cyl(0.05, 0.065, 0.28, lo, { pos: [s * 0.16, -0.31, 0.035], rot: [0, 0, s * 0.42], segments: 6 });
    sl.scale.z = 0.42;
    g.add(sl);
    const cuff = torus(0.05, 0.015, dark, { pos: [s * 0.222, -0.435, 0.04], rot: [PI / 2, 0, -s * 0.42], rs: 4, ts: 8 });
    cuff.scale.set(1, 1, 1);
    g.add(cuff);
  }
  // collar & placket
  const collar = torus(0.072, 0.02, lo, { pos: [0, -0.16, 0.04], rot: [PI / 2, 0, 0], rs: 4, ts: 10 });
  g.add(collar);
  g.add(box(0.022, 0.34, 0.02, lo, { pos: [0, -0.35, 0.095] }));
  for (let i = 0; i < 3; i++) g.add(sphere(0.014, dark, { pos: [0.012, -0.24 - i * 0.09, 0.108], ws: 6, hs: 4 }));
  g.add(box(0.1, 0.055, 0.024, lo, { pos: [0.06, -0.3, 0.09] }));
  return g;
}

function buildThermos() {
  // Origin at bottom centre. Cream body, brass cap + cup.
  const g = new THREE.Group();
  const cream = toon(0xf6efdc, { emissive: 0xfff0d0, emissiveIntensity: 0.18 });
  const body = cyl(0.062, 0.066, 0.26, cream, { pos: [0, 0.13, 0], segments: 10, cast: false });
  g.add(body);
  g.add(cyl(0.068, 0.068, 0.03, M.orange, { pos: [0, 0.05, 0], segments: 10 }));
  g.add(cyl(0.064, 0.058, 0.05, M.brass, { pos: [0, 0.285, 0], segments: 10 }));
  g.add(sphere(0.045, M.brass, { pos: [0, 0.315, 0], ws: 8, hs: 5 }));
  // handle
  const handle = torus(0.058, 0.014, M.brass, { pos: [0.085, 0.17, 0], rs: 4, ts: 8, arc: PI, rot: [0, 0, -PI / 2] });
  g.add(handle);
  g.add(box(0.05, 0.018, 0.018, M.brass, { pos: [0.064, 0.228, 0] }));
  g.add(box(0.05, 0.018, 0.018, M.brass, { pos: [0.064, 0.112, 0] }));
  return g;
}

function buildMug() {
  const g = new THREE.Group();
  const enamel = toon(0xfdfcf6, { emissive: 0xfff6e0, emissiveIntensity: 0.15 });
  g.add(cyl(0.052, 0.046, 0.085, enamel, { pos: [0, 0.043, 0], segments: 9 }));
  g.add(torus(0.051, 0.009, M.blue, { pos: [0, 0.085, 0], rot: [PI / 2, 0, 0], rs: 4, ts: 10 }));
  g.add(cyl(0.044, 0.044, 0.008, toon(0x8a5a3c), { pos: [0, 0.076, 0], segments: 9 }));
  const h = torus(0.03, 0.009, enamel, { pos: [0.062, 0.046, 0], rs: 4, ts: 7, arc: PI, rot: [0, 0, -PI / 2] });
  g.add(h);
  return g;
}

function buildOmamori(tex, scale = 1) {
  // Origin at the hanging hook; pouch hangs below with cord + tassel.
  const g = new THREE.Group();
  g.add(sphere(0.012, M.brass, { pos: [0, 0, 0.02], ws: 6, hs: 4 }));
  g.add(cyl(0.006, 0.006, 0.07 * scale, M.redDeep, { pos: [0, -0.035 * scale, 0.02], segments: 5 }));
  const pw = 0.092 * scale, ph = 0.12 * scale;
  const pouch = rbox(pw * 0.94, ph * 0.94, 0.018, toon(0xc53c3a, { emissive: 0x6a1414, emissiveIntensity: 0.35 }), { radius: 0.018, radiusSegments: 1, pos: [0, -0.085 * scale - ph * 0.5, 0.022], rot: [0, 0, 0.04], cast: false });
  g.add(pouch);
  const face = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), unlitMat(tex, { transparent: true, alphaTest: 0.05, doubleSide: true }));
  face.position.set(0.001, -0.085 * scale - ph * 0.5, 0.034);
  face.rotation.z = 0.04;
  face.userData.noEdge = true;
  face.userData.noShadow = true;
  g.add(face);
  // gold tassel
  const ty = -0.085 * scale - ph - 0.012;
  g.add(cyl(0.008, 0.01, 0.045 * scale, M.brass, { pos: [0.006, ty - 0.024 * scale, 0.02], segments: 6 }));
  g.add(sphere(0.02, M.brass, { pos: [0.006, ty - 0.052 * scale, 0.02], ws: 6, hs: 4 }));
  for (const dx of [-0.018, 0, 0.018]) {
    const strand = cyl(0.006, 0.003, 0.055 * scale, M.brass, { pos: [0.006 + dx * 0.6, ty - 0.092 * scale, 0.02], rot: [0, 0, dx * 6], segments: 5 });
    g.add(strand);
  }
  return g;
}

function buildPolaroid(tex, w = 0.135) {
  const h = w * (190 / 160);
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), unlitMat(tex, { transparent: true, alphaTest: 0.1, doubleSide: true }));
  m.userData.noEdge = true;
  m.userData.noShadow = true;
  g.add(m);
  // little clip + string
  g.add(box(w * 0.26, 0.022, 0.016, M.brass, { pos: [0, h * 0.5 - 0.006, 0.012] }));
  g.add(cyl(0.004, 0.004, 0.05, M.brassSoft, { pos: [0, h * 0.5 + 0.022, 0.01], segments: 5 }));
  return g;
}

export { buildWheel, buildRaincoat, buildThermos, buildMug, buildOmamori, buildPolaroid };

// ---------------------------------------------------------------------------
// Main interior builder
// cfg: { W, H, L, zBack, zFront, floorY, wallT, camSide, hero, accentMat, soleMat,
//        consoleW?, windowPanes:[{z0,z1}], sill, winTop, doorHeader:{x,y,z}, bench?, benchTop?, flip?, seed?, curtainMat? }
// flip=false: helm console against the front wall facing aft, door in the back wall.
// flip=true:  helm console against the back wall facing forward, door in the front wall.
// ---------------------------------------------------------------------------
export function buildInterior(cfg) {
  const tex = T();
  const g = new THREE.Group();
  g.name = 'interior';
  const { W, H, zBack, zFront, floorY, wallT, camSide } = cfg;
  const farSide = -camSide;
  const flip = !!cfg.flip;
  const dir = flip ? 1 : -1; // the console & screens face this local z direction (+1 bow, -1 stern)
  const xIn = W / 2 - wallT - 0.004;
  const z0 = zBack + wallT + 0.004;
  const z1 = zFront - wallT - 0.004;
  const Li = z1 - z0;
  const zc = (z0 + z1) / 2;
  const floorTop = floorY + 0.05;
  const ceilY = floorY + H - 0.045;
  const sill = cfg.sill;
  const winTop = cfg.winTop;
  const hero = !!cfg.hero;
  const accentMat = cfg.accentMat ?? M.teal;

  // --- shell: sole, ceiling, far-wall liner, trims ---
  g.add(box(xIn * 2 + 0.02, 0.032, Li + 0.02, cfg.soleMat ?? M.floor, { pos: [0, floorTop - 0.016, zc] }));
  g.add(box(xIn * 2 + 0.02, 0.022, Li + 0.02, M.ceiling, { pos: [0, ceilY + 0.011, zc] }));
  g.add(box(0.016, sill - floorTop + 0.02, Li, M.interiorWall, { pos: [farSide * (xIn - 0.006), (floorTop + sill) / 2, zc] }));
  g.add(box(0.022, 0.035, Li, accentMat, { pos: [farSide * (xIn - 0.012), floorTop + 0.03, zc] }));
  g.add(box(0.022, 0.035, Li, accentMat, { pos: [camSide * (xIn - 0.012), floorTop + 0.03, zc] }));
  g.add(box(Math.min(0.46, xIn * 1.2), 0.012, Math.min(0.3, Li * 0.4), cfg.matMat ?? M.floorTeal, { pos: [0, floorTop + 0.006, zc + dir * 0.04] }));

  // --- helm console ---
  const tune = cfg.tune ?? {};
  const cw = cfg.consoleW ?? Math.min(xIn * 2 - 0.16, 0.9);
  const cd = Math.min(tune.cd ?? 0.32, Li * (tune.cdF ?? 0.33));
  const cz = flip ? z0 + 0.05 + cd / 2 : z1 - 0.075 - cd / 2;
  const baseY = floorTop;
  const topY = baseY + 0.36;
  const zs = (off) => cz + dir * off; // off > 0 is toward the helmsman side (away from the wall)
  const faceZ = zs(cd / 2);
  const wheelX = camSide * cw * (tune.wheelXf ?? 0.29);
  const radarX = camSide * cw * (tune.radarXf ?? (flip ? 0.22 : 0.29));
  const fishX = camSide * cw * (tune.fishXf ?? (flip ? 0.02 : 0.0));
  const fishOff = tune.fishOff ?? (flip ? 0.085 : 0.03);
  const thermosOff = tune.thermosOff ?? (flip ? 0.055 : 0.145);
  const mugOff = tune.mugOff ?? (flip ? -0.075 : -0.05);
  const thermosX = camSide * cw * (tune.thermosXf ?? 0.46);
  const mugX = camSide * cw * (tune.mugXf ?? 0.462);
  const scrRotY = flip ? 0 : PI;

  const consoleBody = rbox(cw, 0.36, cd, M.cabin, { radius: 0.03, radiusSegments: 1, pos: [0, baseY + 0.18, cz], cast: false, ...EDGE_SOFT });
  g.add(consoleBody);
  g.add(box(cw * 0.86, 0.09, 0.02, accentMat, { pos: [0, baseY + 0.06, faceZ + dir * 0.006] }));
  g.add(rbox(cw + 0.05, 0.05, cd + 0.05, M.teak, { radius: 0.02, radiusSegments: 1, pos: [0, topY + 0.025, zs(0.01)], cast: false, ...EDGE_SOFT }));
  // helm pod behind the wheel
  g.add(rbox(cw * 0.44, 0.15, 0.07, M.cabin, { radius: 0.03, radiusSegments: 1, pos: [wheelX, baseY + 0.3, zs(cd / 2 + 0.02)] }));
  // cabinet knobs
  for (const s of [-1, 1]) g.add(sphere(0.022, M.brass, { pos: [s * cw * 0.3 - camSide * cw * 0.02, baseY + 0.2, faceZ + dir * 0.01], ws: 6, hs: 4 }));

  const sweepMatBase = () => new THREE.MeshBasicMaterial({ map: tex.sweep, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  function addScreen(x, y, z, w, h, map, opts = {}) {
    const outer = new THREE.Group();
    outer.position.set(x, y, z);
    outer.rotation.y = scrRotY;
    const inner = new THREE.Group();
    inner.rotation.x = -(opts.tilt ?? 0.62);
    outer.add(inner);
    inner.add(rbox(w + 0.05, h + 0.05, 0.045, M.screenDark, { radius: 0.022, radiusSegments: 1, cast: false, ...EDGE_SOFT }));
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, toneMapped: false }));
    scr.position.z = 0.0245;
    scr.userData.noEdge = true;
    inner.add(scr);
    inner.add(box(w * 0.3, 0.012, 0.012, M.brassSoft, { pos: [0, -(h / 2 + 0.017), 0.026] }));
    let sweep = null;
    if (opts.sweep) {
      const size = h * 0.93;
      sweep = new THREE.Mesh(new THREE.PlaneGeometry(size, size), sweepMatBase());
      sweep.name = 'dyn-radar-sweep';
      sweep.position.set(-w * 0.012, -h * 0.01, 0.028);
      sweep.renderOrder = 6;
      sweep.userData.noEdge = true;
      inner.add(sweep);
    }
    g.add(outer);
    return { outer, inner, sweep };
  }

  const rTilt = 0.7, fTilt = 1.06;
  const rSize = tune.radarSize ?? (hero ? [0.178, 0.148] : [0.158, 0.132]);
  const fSize = tune.fishSize ?? (hero ? [0.13, 0.105] : [0.116, 0.096]);
  const scrTop = topY + 0.05;
  const radar = addScreen(radarX, scrTop + (rSize[1] / 2) * Math.cos(rTilt) + 0.016, zs(0.0), rSize[0], rSize[1], tex.radar, { tilt: rTilt, sweep: true });
  const fish = addScreen(fishX, scrTop + (fSize[1] / 2) * Math.cos(fTilt) + 0.016, zs(fishOff), fSize[0], fSize[1], tex.fish, { tilt: fTilt });

  // steering wheel
  const wheel = buildWheel({ R: hero ? 0.142 : 0.126, tilt: 0.34 });
  wheel.outer.rotation.y = scrRotY;
  radar.outer.name = 'int:radar'; fish.outer.name = 'int:fish'; wheel.outer.name = 'int:wheel';
  wheel.outer.position.set(wheelX, baseY + 0.335, zs(cd / 2 + 0.075));
  g.add(wheel.outer);

  // gauges on the console face (beside the helm pod)
  for (let i = 0; i < 2; i++) {
    const gx = -camSide * cw * (0.1 + i * 0.125);
    const gm = new THREE.Mesh(new THREE.PlaneGeometry(0.064, 0.064), new THREE.MeshBasicMaterial({ map: tex.gauge, transparent: true, alphaTest: 0.05, toneMapped: false }));
    gm.position.set(gx, baseY + 0.265, faceZ + dir * 0.015);
    gm.rotation.y = scrRotY;
    gm.userData.noEdge = true;
    g.add(gm);
    g.add(cyl(0.035, 0.035, 0.014, M.steelSoft, { pos: [gx, baseY + 0.265, faceZ + dir * 0.008], rot: [PI / 2, 0, 0], segments: 8 }));
  }

  // compass
  const comp = new THREE.Group();
  comp.position.set(-camSide * cw * 0.19, topY + 0.05, zs(-0.06));
  comp.add(cyl(0.05, 0.058, 0.035, M.brass, { pos: [0, 0.017, 0], segments: 10 }));
  const dome = sphere(0.045, toon(0x203b4a), { pos: [0, 0.038, 0], ws: 10, hs: 7 });
  dome.scale.y = 0.72;
  comp.add(dome);
  comp.add(box(0.014, 0.008, 0.06, M.orange, { pos: [0, 0.07, 0] }));
  g.add(comp);

  // throttle levers (far side of the dash)
  const thr = new THREE.Group();
  thr.position.set(-camSide * cw * 0.23, topY + 0.05, zs(0.04));
  thr.rotation.y = flip ? PI : 0;
  thr.add(rbox(0.11, 0.05, 0.085, M.screenDark, { radius: 0.018, radiusSegments: 1, pos: [0, 0.025, 0] }));
  for (const s of [-1, 1]) {
    thr.add(cyl(0.011, 0.013, 0.16, M.steel, { pos: [s * 0.028, 0.095, 0.03], rot: [-0.5, 0, 0], segments: 6 }));
    thr.add(sphere(0.026, s < 0 ? M.red : M.rubberDark, { pos: [s * 0.028, 0.16, 0.07], ws: 6, hs: 4 }));
  }
  g.add(thr);

  // thermos + enamel mug (camera-side aft corner of the console top)
  const thermos = buildThermos();
  thermos.name = 'int:thermos';
  thermos.position.set(thermosX, topY + 0.05, zs(thermosOff));
  thermos.scale.setScalar(hero ? 0.84 : 0.8);
  g.add(thermos);
  const mug = buildMug();
  mug.name = 'int:mug';
  mug.position.set(mugX, topY + 0.05, zs(mugOff));
  mug.rotation.y = -0.7 * camSide;
  mug.scale.setScalar(hero ? 0.95 : 0.88);
  g.add(mug);

  // --- chart board propped between console top and wall, facing the helmsman ---
  const chartX = camSide * cw * 0.4;
  const chartY = topY + 0.05 + 0.14;
  const chartWallZ = flip ? z0 + 0.05 : z1 - 0.05;
  const chart = new THREE.Group();
  chart.name = 'int:chart';
  chart.position.set(chartX, chartY, chartWallZ);
  chart.rotation.set(flip ? -0.24 : 0.24, flip ? 0 : PI, 0);
  chart.add(box(0.31, 0.235, 0.026, M.wood, { cast: false, ...EDGE_SOFT }));
  const chartFace = new THREE.Mesh(new THREE.PlaneGeometry(0.268, 0.194), new THREE.MeshBasicMaterial({ map: tex.chart, toneMapped: false }));
  chartFace.position.z = 0.015;
  chartFace.userData.noEdge = true;
  chart.add(chartFace);
  for (const s of [-1, 1]) chart.add(box(0.05, 0.032, 0.028, M.brass, { pos: [s * 0.11, 0.098, 0.018] }));
  chart.add(cyl(0.008, 0.008, 0.11, M.coral, { pos: [0.145, 0.02, 0.02], rot: [0, 0, 0.25], segments: 6 }));
  g.add(chart);

  // --- items hung just inside the camera-side windows (readable from the default view) ---
  const nearYaw = camSide > 0 ? PI / 2 : -PI / 2;
  const panes = cfg.windowPanes ?? [];
  const p0 = panes[0] ?? { z0: z0 + 0.04, z1: zc - 0.05 };
  const p1 = panes[1] ?? { z0: zc + 0.05, z1: z1 - 0.04 };
  const s0 = p0.z1 - p0.z0;
  const s1 = p1.z1 - p1.z0;

  // yellow raincoat hanging low at the aft corner of the rear pane (rays to the upper window pass over it)
  const zCoat = p0.z0 + 0.035;
  const hookY = floorTop + 0.765;
  const coat = buildRaincoat();
  coat.name = 'int:coat';
  coat.position.set(camSide * (xIn - 0.075), hookY, zCoat);
  coat.rotation.y = nearYaw;
  coat.scale.setScalar(hero ? 0.92 : 0.84);
  g.add(coat);

  // omamori #1: hanging in the upper band near the bow end of the rear pane
  const zOma1 = tune.omamori === 'aft' ? p0.z1 - 0.085 : p1.z0 + 0.045;
  const oma1 = buildOmamori(tex.omamori, hero ? 1.12 : 1.0);
  oma1.name = 'int:omamori1';
  oma1.position.set(camSide * (xIn - 0.06), floorTop + 0.95, zOma1);
  oma1.rotation.y = nearYaw;
  g.add(oma1);

  // tide table clipboard stuck inside the forward pane (upper band)
  const tideH = 0.185;
  const zTide = p1.z0 + s1 * (tune.tideZf ?? 0.2);
  const tide = new THREE.Group();
  tide.name = 'int:tide';
  tide.position.set(camSide * (xIn - 0.048), floorTop + 0.815, zTide);
  tide.rotation.y = nearYaw;
  tide.add(box(0.124, tideH, 0.02, M.wood, { cast: false, ...EDGE_SOFT }));
  const tideFace = new THREE.Mesh(new THREE.PlaneGeometry(0.118, tideH - 0.008), unlitMat(tex.tide, { transparent: true, alphaTest: 0.05 }));
  tideFace.position.z = 0.013;
  tideFace.userData.noEdge = true;
  tide.add(tideFace);
  tide.add(box(0.06, 0.022, 0.03, M.steel, { pos: [0, tideH / 2 - 0.004, 0.012] }));
  // suction cup / hook pin
  tide.add(cyl(0.018, 0.018, 0.03, M.orange, { pos: [0, tideH / 2 + 0.01, -0.012], rot: [PI / 2, 0, 0], segments: 8 }));
  g.add(tide);

  // two catch photos on a cord across the top of the forward pane
  const cordY = floorTop + 0.945;
  const cordX = camSide * (xIn - 0.05);
  g.add(cyl(0.004, 0.004, s1 * 0.52, M.brassSoft, { pos: [cordX, cordY, p1.z0 + s1 * 0.72], rot: [PI / 2, 0, 0], segments: 5 }));
  const ph1 = buildPolaroid(tex.photo0, hero ? 0.15 : 0.128);
  ph1.name = 'int:photo1';
  ph1.position.set(camSide * (xIn - 0.055), cordY - 0.088, p1.z0 + s1 * 0.62);
  ph1.rotation.set(0, nearYaw, 0.06 * camSide);
  g.add(ph1);
  const ph2 = buildPolaroid(tex.photo1, hero ? 0.118 : 0.102);
  ph2.name = 'int:photo2';
  ph2.position.set(camSide * (xIn - 0.055), cordY - 0.074, p1.z0 + s1 * 0.84);
  ph2.rotation.set(0, nearYaw, -0.08 * camSide);
  g.add(ph2);

  // omamori #2: hanging inside above the doorway, visible from outside
  if (cfg.doorHeader) {
    const dh = cfg.doorHeader;
    const drop = cfg.omamoriDrop ?? 0.16;
    const oma2 = buildOmamori(tex.omamori, hero ? 1.35 : 1.15);
    oma2.name = 'int:omamori2';
    oma2.position.set(dh.x, dh.y - drop, dh.z + (flip ? -0.035 : 0.035));
    oma2.scale.z = 0.8;
    g.add(oma2);
    g.add(cyl(0.006, 0.006, drop, M.redDeep, { pos: [dh.x, dh.y - drop / 2, dh.z + (flip ? -0.028 : 0.028)], segments: 5 }));
    g.add(sphere(0.016, M.brass, { pos: [dh.x, dh.y - 0.01, dh.z + (flip ? -0.025 : 0.025)], ws: 6, hs: 4 }));
  }

  // curtains at the far-wall pane edges
  const curtainMat = cfg.curtainMat ?? toon(COLORS.orange, { emissive: 0x8a3000, emissiveIntensity: 0.15 });
  for (let p = 0; p < panes.length; p++) {
    const pn = panes[p];
    for (const e of [-1, 1]) {
      const zz = e < 0 ? pn.z0 + 0.032 : pn.z1 - 0.032;
      const ch = winTop - sill + 0.02;
      g.add(box(0.046, ch, 0.028, curtainMat, { pos: [farSide * (xIn - 0.032), (sill + winTop) / 2, zz], cast: false, ...EDGE_SOFT }));
    }
  }

  // low far-side bench / berth for the sportfisher
  if (cfg.bench) {
    const bl = Li * 0.56;
    const bz = z0 + Li * 0.46;
    const seat = rbox(0.28, 0.15, bl, M.cream, { radius: 0.045, radiusSegments: 1, pos: [farSide * (xIn - 0.16), floorTop + 0.1, bz], cast: false, ...EDGE_SOFT });
    g.add(seat);
    g.add(box(0.29, 0.03, bl + 0.01, accentMat, { pos: [farSide * (xIn - 0.16), floorTop + 0.125, bz] }));
    for (let i = 0; i < 2; i++) {
      const cz2 = bz - bl * 0.22 + i * bl * 0.44;
      g.add(rbox(0.075, 0.21, bl * 0.4, cfg.curtainMat ?? M.cream, { radius: 0.03, radiusSegments: 1, pos: [farSide * (xIn - 0.085), floorTop + 0.31, cz2], rot: [0, 0, farSide * -0.16], cast: false, ...EDGE_SOFT }));
    }
  }

  // fire extinguisher near the door side corner
  const ext = new THREE.Group();
  ext.position.set(farSide * (xIn - 0.1), floorTop, flip ? z1 - Li * 0.08 : z0 + Li * 0.05);
  ext.add(cyl(0.048, 0.05, 0.2, M.red, { pos: [0, 0.1, 0], segments: 9 }));
  ext.add(cyl(0.022, 0.03, 0.05, M.brass, { pos: [0, 0.225, 0], segments: 7 }));
  ext.add(box(0.05, 0.03, 0.07, M.screenDark, { pos: [0.03, 0.246, 0] }));
  g.add(ext);

  // ceiling lamp + warm point light
  const lamp = new THREE.Group();
  lamp.position.set(camSide * 0.1, ceilY, zc);
  lamp.add(cyl(0.075, 0.085, 0.026, M.brass, { pos: [0, -0.013, 0], segments: 10 }));
  const bulbMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe6b4).multiplyScalar(1.12), toneMapped: false });
  const bulb = sphere(0.07, bulbMat, { pos: [0, -0.055, 0], ws: 9, hs: 6 });
  bulb.scale.y = 0.62;
  bulb.userData.noEdge = true;
  lamp.add(bulb);
  lamp.add(torus(0.068, 0.012, M.brass, { pos: [0, -0.038, 0], rot: [PI / 2, 0, 0], rs: 4, ts: 10 }));
  // a small exposed warm strip along the ceiling toward the camera-side windows adds a glow band
  g.add(box(0.05, 0.02, Math.min(0.5, Li * 0.42), bulbMat, { pos: [camSide * (xIn - 0.12), ceilY - 0.012, zc], cast: false }));
  g.add(lamp);

  const light = new THREE.PointLight(0xffd6a0, hero ? 1.35 : 0.95, 3.4, 2.0);
  light.position.set(camSide * 0.05, ceilY - 0.16, zc);
  light.castShadow = false;
  g.add(light);

  // mark everything inside as non-casting so the cabin stays bright and glass stays clean
  g.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = false;
      o.receiveShadow = true;
      o.userData.noCast = true;
    } else if (o.isLineSegments) {
      o.castShadow = false;
      o.receiveShadow = false;
    }
  });

  return {
    group: g,
    light,
    sweeps: [{ mesh: radar.sweep, speed: 1.35 }].filter((s) => s.mesh),
    wheels: [{ spin: wheel.spin, phase: cfg.seed ?? 0 }],
  };
}
