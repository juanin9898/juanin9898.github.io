// 潮見港 · 候船室 interior (core): linings, wood floor, bench, timetable, crooked
// clock, kettle corner, lockers, umbrella stand, wall fan, pendant lamps, light.
// Pothos, radio table and sunbeam/dust live in buildings_waitroom_props.js.
import { WAITROOM, COLORS } from '../core/constants.js';
import { onUpdate } from '../core/utils.js';
import {
  THREE, toon, emissive, ebox, erbox, ecyl, esphere, etorus, plate, decal,
  glowSprite, mapMat, plankTex, beadboardTex, bgBox, addPaperGrain, drawAnchor, drawWaves,
  roundedRect2D, ring, canvasTexture, lerp, mulberry32, TAU, FONT_JP, FONT_SERIF, FONT_HAND, FONT_LATIN,
} from './buildings_common.js';
import { buildWaitingRoomProps } from './buildings_waitroom_props.js';

export function buildWaitingRoomInterior(g, ctx) {
  const { FY, IX0, IX1, IZ0, IZ1 } = ctx;
  // IX0 -11.43, IX1 -8.87, IZ0 3.37, IZ1 7.63
  const xC = (IX0 + IX1) / 2; // -10.15
  const zC = (IZ0 + IZ1) / 2; // 5.5
  const PI = Math.PI;
  const rng = mulberry32(6363);

  const plaster = toon(0xf8f0dc);
  const trimTeal = toon(0x4f9c9b);
  const trimDeep = toon(0x2f7780);
  const trimMint = toon(0x93cfc7);
  const woodMat = toon(0xca9a69);
  const woodLt = toon(0xdebb8b);
  const woodDk = toon(0x8f6950);
  const brass = toon(0xe7b95c);
  const steel = toon(0xb9c8cb);
  const steelDk = toon(0x6c858c);

  // -------------------------------------------------------------------------
  // Linings, wainscot, ceiling
  // -------------------------------------------------------------------------
  ebox(g, 0.02, 2.65, 4.26, plaster, IX0 + 0.01, 1.325, zC, { edge: false });
  ebox(g, 2.56, 2.65, 0.02, plaster, xC, 1.325, IZ0 + 0.01, { edge: false });
  ebox(g, 2.56, 2.65, 0.02, plaster, xC, 1.325, IZ1 - 0.01, { edge: false });
  // inner faces of front posts & header
  ebox(g, 0.02, 2.65, 0.37, plaster, IX1 - 0.01, 1.325, 3.435, { edge: false });
  ebox(g, 0.02, 2.65, 0.37, plaster, IX1 - 0.01, 1.325, 7.565, { edge: false });
  ebox(g, 0.02, 0.23, 3.76, plaster, IX1 - 0.01, 2.535, 5.5, { edge: false });

  const beadTex = beadboardTex('#6fb0aa', '#95cdc5', '#4e8786', 8);
  const WH_S = 0.86, wY = FY + WH_S / 2;
  ebox(g, 0.03, WH_S, 4.2, mapMat(beadTex, 4.8, 1), IX0 + 0.03, wY, zC, { edge: false });
  ebox(g, 2.5, WH_S, 0.03, mapMat(beadTex, 2.9, 1), xC, wY, IZ0 + 0.03, { edge: false });
  ebox(g, 2.5, WH_S, 0.03, mapMat(beadTex, 2.9, 1), xC, wY, IZ1 - 0.03, { edge: false });
  // chair rails + baseboards
  const railY = FY + WH_S + 0.025;
  ebox(g, 0.06, 0.055, 4.24, trimDeep, IX0 + 0.04, railY, zC, { edgeOpacity: 0.42 });
  ebox(g, 2.54, 0.055, 0.06, trimDeep, xC, railY, IZ0 + 0.04, { edgeOpacity: 0.42 });
  ebox(g, 2.54, 0.055, 0.06, trimDeep, xC, railY, IZ1 - 0.04, { edgeOpacity: 0.42 });
  ebox(g, 0.045, 0.09, 4.2, trimDeep, IX0 + 0.04, FY + 0.045, zC, { edgeOpacity: 0.36 });
  ebox(g, 2.5, 0.09, 0.045, trimDeep, xC, FY + 0.045, IZ0 + 0.04, { edgeOpacity: 0.36 });
  ebox(g, 2.5, 0.09, 0.045, trimDeep, xC, FY + 0.045, IZ1 - 0.04, { edgeOpacity: 0.36 });

  // ceiling + beams
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(2.56, 4.26), toon(0xf6efdd));
  ceil.rotation.x = PI / 2;
  ceil.position.set(xC, 2.635, zC);
  g.add(ceil);
  for (const bz of [4.28, 5.5, 6.72]) {
    ebox(g, 2.56, 0.09, 0.085, woodMat, xC, 2.575, bz, { edgeOpacity: 0.46 });
  }
  ebox(g, 0.07, 0.07, 4.26, woodMat, IX0 + 0.05, 2.58, zC, { edgeOpacity: 0.42 });
  ebox(g, 0.07, 0.07, 4.26, woodMat, IX1 - 0.05, 2.58, zC, { edgeOpacity: 0.42 });

  // -------------------------------------------------------------------------
  // Floor: warm wood planks + rug + entry mat
  // -------------------------------------------------------------------------
  const floorTex = plankTex('#dcb27c', '#efd3a2', '#b38454', 10, 21);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(2.56, 4.26), toon(0xffffff, { map: (() => { const t = floorTex.clone(); t.needsUpdate = true; t.repeat.set(2.2, 3.4); return t; })() }));
  fl.rotation.x = -PI / 2;
  fl.position.set(xC, FY + 0.002, zC);
  fl.receiveShadow = true;
  g.add(fl);
  // runner rug with woven stripes
  const rugTex = canvasTexture(256, 512, (c, Wd, Hd) => {
    c.fillStyle = '#efe6cf';
    c.fillRect(0, 0, Wd, Hd);
    c.fillStyle = '#5aa7a1';
    c.fillRect(0, 0, Wd, 34);
    c.fillRect(0, Hd - 34, Wd, 34);
    c.fillStyle = '#ffd07a';
    c.fillRect(0, 34, Wd, 10);
    c.fillRect(0, Hd - 44, Wd, 10);
    c.fillStyle = '#f2c4a6';
    c.fillRect(0, 44, Wd, 12);
    c.fillRect(0, Hd - 56, Wd, 12);
    for (let i = 0; i < 9; i++) {
      c.fillStyle = i % 2 ? 'rgba(90,167,161,0.28)' : 'rgba(202,154,105,0.18)';
      c.fillRect(0, 96 + i * 36, Wd, 14);
    }
    for (let i = 0; i < 500; i++) {
      c.fillStyle = `rgba(110,90,60,${0.03 + rng() * 0.05})`;
      c.fillRect(rng() * Wd, rng() * Hd, 2, 6);
    }
  });
  ebox(g, 0.92, 0.014, 2.05, toon(0xffffff, { map: rugTex }), -10.02, FY + 0.012, 5.45, { edge: false });
  // rubber entry mat by the glass
  ebox(g, 0.5, 0.014, 1.15, toon(0x3f8f92), -9.05, FY + 0.012, 4.95, { edgeOpacity: 0.4, edgeColor: COLORS.inkSoft });
  for (let i = 0; i < 5; i++) ebox(g, 0.38, 0.006, 0.045, toon(0x77bfb6), -9.05, FY + 0.022, 4.52 + i * 0.215, { edge: false });

  // -------------------------------------------------------------------------
  // Long wooden bench along the back wall, facing the glass
  // -------------------------------------------------------------------------
  {
    const bx = -11.19, bzA = 4.78, bzB = 7.06, bzC = (bzA + bzB) / 2, bl = bzB - bzA;
    const seatY = 0.455;
    // seat slats
    for (let i = 0; i < 4; i++) {
      ebox(g, 0.098, 0.036, bl, i % 2 ? toon(0xe6c594) : woodLt, -11.335 + i * 0.105, seatY, bzC, { edgeOpacity: 0.46, edgeColor: COLORS.inkWarm });
    }
    // frame
    for (const fz of [bzA + 0.08, bzC, bzB - 0.08]) {
      ebox(g, 0.055, 0.43, 0.055, woodDk, -10.975, FY + 0.225, fz, { edgeOpacity: 0.45, edgeColor: COLORS.inkWarm });
      ebox(g, 0.055, 0.43, 0.055, woodDk, -11.375, FY + 0.225, fz, { edgeOpacity: 0.45, edgeColor: COLORS.inkWarm });
      ebox(g, 0.43, 0.055, 0.05, woodDk, bx, FY + 0.405, fz, { edgeOpacity: 0.42, edgeColor: COLORS.inkWarm });
    }
    // backrest posts + slats
    for (const fz of [bzA + 0.04, bzB - 0.04]) {
      ebox(g, 0.055, 0.56, 0.055, woodDk, -11.385, FY + 0.42, fz, { edgeOpacity: 0.45, edgeColor: COLORS.inkWarm });
    }
    for (let i = 0; i < 3; i++) {
      ebox(g, 0.034, 0.1, bl - 0.08, i === 1 ? toon(0xe6c594) : woodLt, -11.36, 0.625 + i * 0.15, bzC, { edgeOpacity: 0.46, edgeColor: COLORS.inkWarm });
    }
    // armrests
    for (const az of [bzA - 0.02, bzB + 0.02]) {
      ebox(g, 0.45, 0.045, 0.075, woodMat, bx + 0.02, 0.66, az, { edgeOpacity: 0.46, edgeColor: COLORS.inkWarm });
      ebox(g, 0.055, 0.2, 0.055, woodDk, -10.98, 0.56, az, { edgeOpacity: 0.42, edgeColor: COLORS.inkWarm });
    }
    // straw hat resting on the seat
    ecyl(g, 0.175, 0.175, 0.016, toon(0xf1dfae), -11.13, seatY + 0.01, 5.02, { segments: 18, edge: true, edgeOpacity: 0.35, edgeThreshold: 42 });
    ecyl(g, 0.1, 0.09, 0.085, toon(0xf5e5bc), -11.13, seatY + 0.06, 5.02, { segments: 16, edge: true, edgeOpacity: 0.35, edgeThreshold: 42 });
    ring(g, 0.096, 0.016, toon(0xff8d6e), -11.13, seatY + 0.036, 5.02, [PI / 2, 0, 0], { rs: 6, ts: 18 });
    // folded teal cushion + newspaper
    erbox(g, 0.34, 0.085, 0.4, toon(0x67b1aa), -11.14, seatY + 0.06, 6.6, { radius: 0.035, edgeOpacity: 0.42 });
    ebox(g, 0.36, 0.008, 0.24, toon(0xf6f3e7), -11.1, seatY + 0.024, 5.62, { rot: [0, 0.12, 0], edgeOpacity: 0.35 });
    ebox(g, 0.25, 0.008, 0.12, toon(0x5c8d96), -11.1, seatY + 0.03, 5.6, { rot: [0, 0.12, 0], edge: false });
    // little paper cup on seat
    ecyl(g, 0.035, 0.028, 0.062, toon(0xf3eee0), -11.22, seatY + 0.048, 6.78, { segments: 10, edge: true, edgeOpacity: 0.3, edgeThreshold: 42 });
  }

  // -------------------------------------------------------------------------
  // Timetable board on the far interior wall (facing +Z, visible from camera)
  // -------------------------------------------------------------------------
  const ttTex = canvasTexture(720, 600, (c, Wd, Hd) => {
    const r = mulberry32(303);
    // sun-faded cream paper
    const bg = c.createLinearGradient(0, 0, 0, Hd);
    bg.addColorStop(0, '#f7f1de');
    bg.addColorStop(0.5, '#f0e7d0');
    bg.addColorStop(1, '#e6d9bd');
    c.fillStyle = bg;
    c.fillRect(0, 0, Wd, Hd);
    addPaperGrain(c, Wd, Hd, r, 0.08, '120,100,70');
    // fade patch
    const fade = c.createRadialGradient(Wd * 0.7, Hd * 0.25, 20, Wd * 0.7, Hd * 0.25, 300);
    fade.addColorStop(0, 'rgba(255,252,240,0.42)');
    fade.addColorStop(1, 'rgba(255,252,240,0)');
    c.fillStyle = fade;
    c.fillRect(0, 0, Wd, Hd);
    // header band
    c.fillStyle = '#357f86';
    roundedRect2D(c, 16, 16, Wd - 32, 96, 16);
    c.fill();
    c.fillStyle = '#fbf6e4';
    c.font = `800 56px ${FONT_JP}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('潮見港 発着時刻表', Wd / 2, 58);
    c.font = `700 18px ${FONT_LATIN}`;
    c.fillStyle = '#bfe6e0';
    c.fillText('SHIOMI PORT  ·  DEPARTURES & ARRIVALS', Wd / 2, 96);
    // subtle header wave
    drawWaves(c, 30, 150, 90, '#9fd3cd', 3);
    drawWaves(c, Wd - 120, 150, 90, '#9fd3cd', 3);

    const section = (y, title, sub, color, accent, times) => {
      // panel
      bgBox(c, 28, y, Wd - 56, 196, 18, '#fbf6e8', 'rgba(110,130,125,0.45)', 3);
      // route pill
      bgBox(c, 44, y + 16, 196, 44, 22, color);
      c.fillStyle = '#fbf6e4';
      c.font = `800 30px ${FONT_JP}`;
      c.textAlign = 'left';
      c.fillText(title, 62, y + 39);
      c.fillStyle = '#5c7c82';
      c.font = `700 20px ${FONT_JP}`;
      c.fillText(sub, 256, y + 39);
      // column headers
      c.fillStyle = '#7e918f';
      c.font = `700 18px ${FONT_JP}`;
      c.fillText('便', 60, y + 82);
      c.fillText('発', 230, y + 82);
      c.fillText('着', 390, y + 82);
      c.fillText('備考', 548, y + 82);
      // rows
      times.forEach((t, i) => {
        const tx = 60 + i * 126;
        bgBox(c, tx - 8, y + 104, 112, 52, 12, i % 2 === 0 ? 'rgba(79,156,155,0.14)' : 'rgba(255,208,122,0.2)');
        c.fillStyle = t[1] ? '#d5574b' : accent;
        c.font = `800 34px ${FONT_LATIN}`;
        c.textAlign = 'center';
        c.fillText(t[0], tx + 48, y + 131);
      });
      c.fillStyle = '#6a8588';
      c.font = `700 19px ${FONT_JP}`;
      c.textAlign = 'left';
      c.fillText(times.memo ?? '', 48, y + 178);
    };
    const t1 = [['7:10', false], ['9:40', false], ['12:30', true], ['15:20', false], ['18:05', true]];
    t1.memo = '本土航路（港町・灯台前 経由）   ■ 快速  ■ 欠航注意';
    section(140, '本土航路', '港町 ゆき', '#3d8f9c', '#2d6f8a', t1);
    const t2 = [['8:20', true], ['11:15', false], ['14:40', false], ['17:30', true]];
    t2.memo = '青凪島航路（白砂・入江 経由）   小型船 17名';
    section(356, '青凪島航路', '青凪島 ゆき', '#4f9f8f', '#317f72', t2);
    // footer notes
    c.fillStyle = '#7c8a85';
    c.font = `700 20px ${FONT_JP}`;
    c.textAlign = 'center';
    c.fillText('※ 天候により欠航する場合があります。窓口にてご確認ください。', Wd / 2, 578);
    // masking tape corners
    c.fillStyle = 'rgba(240,224,170,0.85)';
    c.save(); c.translate(34, 22); c.rotate(-0.5); c.fillRect(-34, -12, 68, 24); c.restore();
    c.save(); c.translate(Wd - 34, 22); c.rotate(0.5); c.fillRect(-34, -12, 68, 24); c.restore();
  });
  ebox(g, 0.9, 0.78, 0.035, woodDk, -10.1, 1.02, IZ0 + 0.045, { edgeOpacity: 0.48, edgeColor: COLORS.inkWarm });
  plate(g, ttTex, 0.82, 0.71, -10.1, 1.02, IZ0 + 0.066, 0);
  // tiny pins
  for (const [px, py] of [[-10.47, 1.33], [-9.73, 1.33]]) esphere(g, 0.018, toon(0xe0523f), px, py, IZ0 + 0.075, { ws: 8, hs: 6 });

  // -------------------------------------------------------------------------
  // Crooked wall clock (hung noticeably tilted)
  // -------------------------------------------------------------------------
  {
    const grp = new THREE.Group();
    grp.position.set(-9.18, 1.58, IZ0 + 0.075);
    grp.rotation.z = 0.17;
    g.add(grp);
    etorus(grp, 0.172, 0.03, woodDk, 0, 0, 0.02, { rs: 8, ts: 28 });
    ecyl(grp, 0.158, 0.158, 0.035, trimDeep, 0, 0, 0.0, { rot: [PI / 2, 0, 0], segments: 26 });
    const clockTex = canvasTexture(256, 256, (c, Wd, Hd) => {
      c.clearRect(0, 0, Wd, Hd);
      c.fillStyle = '#fbf7ea';
      c.beginPath(); c.arc(128, 128, 124, 0, TAU); c.fill();
      c.strokeStyle = '#3a5d68';
      c.lineCap = 'round';
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * TAU - PI / 2;
        const major = i % 5 === 0;
        const r1 = 110, r2 = major ? 92 : 102;
        c.lineWidth = major ? 6 : 2;
        c.beginPath();
        c.moveTo(128 + Math.cos(a) * r1, 128 + Math.sin(a) * r1);
        c.lineTo(128 + Math.cos(a) * r2, 128 + Math.sin(a) * r2);
        c.stroke();
      }
      c.fillStyle = '#2f4a54';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `800 34px ${FONT_LATIN}`;
      [[12, 0, -78], [3, 84, 2], [6, 0, 82], [9, -84, 2]].forEach(([n, dx, dy]) => c.fillText(String(n), 128 + dx, 128 + dy));
      c.fillStyle = '#7d9a9c';
      c.font = `700 15px ${FONT_JP}`;
      c.fillText('潮見港', 128, 170);
      // hands at 10:09
      const hand = (ang, len, wd, col, tail = 12) => {
        c.strokeStyle = col;
        c.lineWidth = wd;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(128 - Math.cos(ang) * tail, 128 - Math.sin(ang) * tail);
        c.lineTo(128 + Math.cos(ang) * len, 128 + Math.sin(ang) * len);
        c.stroke();
      };
      hand(-PI / 2 + (10 + 9 / 60) / 12 * TAU, 56, 10, '#26414b');
      hand(-PI / 2 + 9 / 60 * TAU, 86, 7, '#26414b');
      hand(-PI / 2 + 37 / 60 * TAU, 92, 3, '#e0523f', 20);
      c.fillStyle = '#e0523f';
      c.beginPath(); c.arc(128, 128, 8, 0, TAU); c.fill();
      c.fillStyle = '#26414b';
      c.beginPath(); c.arc(128, 128, 4, 0, TAU); c.fill();
    });
    plate(grp, clockTex, 0.3, 0.3, 0, 0, 0.041, 0, { transparent: true, alphaTest: 0.2, depthWrite: false });
    // little nail + hook above
    ecyl(g, 0.012, 0.012, 0.07, steelDk, -9.1, 1.79, IZ0 + 0.06, { rot: [PI / 2, 0, 0], segments: 6 });
    // soft shadow wedge behind the crooked clock
    decal(g, (() => {
      return canvasTexture(64, 64, (c) => {
        c.clearRect(0, 0, 64, 64);
        const g2 = c.createRadialGradient(32, 32, 4, 32, 32, 30);
        g2.addColorStop(0, 'rgba(70,90,95,0.4)');
        g2.addColorStop(1, 'rgba(70,90,95,0)');
        c.fillStyle = g2; c.fillRect(0, 0, 64, 64);
      });
    })(), 0.44, 0.44, -9.17, 1.57, IZ0 + 0.046, 0, { opacity: 0.75 });
  }

  // -------------------------------------------------------------------------
  // Pothos shelf, radio table, sunbeam + dust (sibling file)
  // -------------------------------------------------------------------------
  buildWaitingRoomProps(g, ctx);

  // -------------------------------------------------------------------------
  // Hot-water kettle / thermos dispenser corner (back-left)
  // -------------------------------------------------------------------------
  {
    const kx = -11.11, kz = 3.92, topY = 0.68;
    ebox(g, 0.5, 0.045, 0.64, woodLt, kx, topY - 0.0225, kz, { edgeOpacity: 0.46, edgeColor: COLORS.inkWarm });
    ebox(g, 0.44, 0.06, 0.03, woodDk, kx, topY - 0.075, kz - 0.28, { edgeOpacity: 0.4, edgeColor: COLORS.inkWarm });
    ebox(g, 0.44, 0.06, 0.03, woodDk, kx, topY - 0.075, kz + 0.28, { edgeOpacity: 0.4, edgeColor: COLORS.inkWarm });
    for (const lx of [kx - 0.21, kx + 0.21]) for (const lz of [kz - 0.27, kz + 0.27]) {
      ebox(g, 0.04, topY - 0.045 - FY, 0.04, woodDk, lx, FY + (topY - 0.045 - FY) / 2, lz, { edgeOpacity: 0.42, edgeColor: COLORS.inkWarm });
    }
    ebox(g, 0.42, 0.03, 0.54, woodMat, kx, 0.22, kz, { edgeOpacity: 0.42, edgeColor: COLORS.inkWarm });
    // basket on lower shelf
    erbox(g, 0.3, 0.16, 0.34, toon(0xd8b47c), kx - 0.02, 0.315, kz, { radius: 0.04, edgeOpacity: 0.42 });
    for (let i = 0; i < 3; i++) ebox(g, 0.31, 0.016, 0.35, toon(0xb98f5e), kx - 0.02, 0.27 + i * 0.045, kz, { edge: false });
    // thermos dispenser (cream + steel)
    const tx = -11.17, tz = 3.82;
    ecyl(g, 0.105, 0.11, 0.04, trimDeep, tx, topY + 0.02, tz, { segments: 16 });
    ecyl(g, 0.1, 0.105, 0.19, steel, tx, topY + 0.135, tz, { segments: 16, edge: true, edgeOpacity: 0.32, edgeThreshold: 42 });
    ecyl(g, 0.098, 0.1, 0.2, toon(0xf6efdc), tx, topY + 0.33, tz, { segments: 16, edge: true, edgeOpacity: 0.32, edgeThreshold: 42 });
    ring(g, 0.103, 0.016, trimTeal, tx, topY + 0.245, tz, [PI / 2, 0, 0], { rs: 6, ts: 18 });
    ecyl(g, 0.085, 0.095, 0.045, trimDeep, tx, topY + 0.452, tz, { segments: 16 });
    esphere(g, 0.032, toon(0xf6efdc), tx, topY + 0.49, tz, { ws: 10, hs: 8 });
    etorus(g, 0.09, 0.012, steelDk, tx, topY + 0.47, tz, { rs: 6, ts: 16, arc: PI, rot: [0, 0, 0] });
    // spigot + drip tray + label
    ebox(g, 0.07, 0.045, 0.05, trimDeep, tx + 0.115, topY + 0.1, tz + 0.02, { edgeOpacity: 0.4 });
    ebox(g, 0.035, 0.085, 0.025, toon(0xffd348), tx + 0.15, topY + 0.13, tz + 0.02, { rot: [0, 0, 0.3], edgeOpacity: 0.35 });
    ebox(g, 0.1, 0.018, 0.09, steelDk, tx + 0.14, topY + 0.05, tz + 0.02, { edgeOpacity: 0.35 });
    const lab = canvasTexture(256, 96, (c, Wd, Hd) => {
      bgBox(c, 2, 2, Wd - 4, Hd - 4, 12, '#fff8e6', '#2f7780', 6);
      c.fillStyle = '#2b666f';
      c.font = `800 40px ${FONT_JP}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('お湯', Wd / 2, Hd / 2 + 2);
    });
    plate(g, lab, 0.12, 0.05, tx + 0.058, topY + 0.34, tz + 0.078, 0.66);
    // tray with cups
    erbox(g, 0.3, 0.022, 0.2, trimTeal, -11.02, topY + 0.012, 4.12, { radius: 0.02, edgeOpacity: 0.42 });
    const cups = [[-11.1, 4.1, 0xf6f0e0], [-11.02, 4.06, 0xf6f0e0], [-10.95, 4.14, 0xffd07a], [-11.06, 4.17, 0x9ed3cb]];
    for (const [cx, cz, col] of cups) {
      ecyl(g, 0.036, 0.028, 0.064, toon(col), cx, topY + 0.055, cz, { segments: 10, edge: true, edgeOpacity: 0.32, edgeThreshold: 42 });
      ecyl(g, 0.03, 0.03, 0.006, toon(0x7a5a3d), cx, topY + 0.086, cz, { segments: 10, edge: false });
    }
    // sugar jar + spoon + stacked paper cups
    ecyl(g, 0.045, 0.045, 0.1, toon(0xe9f3f0), -10.9, topY + 0.05, 4.02, { segments: 10, edge: true, edgeOpacity: 0.3, edgeThreshold: 42 });
    ecyl(g, 0.048, 0.048, 0.022, trimDeep, -10.9, topY + 0.11, 4.02, { segments: 10 });
    ecyl(g, 0.032, 0.026, 0.14, toon(0xf6f0e0), -10.88, topY + 0.07, 4.2, { segments: 10 });
  }

  // -------------------------------------------------------------------------
  // Coin lockers + umbrella stand along the +Z interior wall
  // -------------------------------------------------------------------------
  {
    const lx = -10.36, lz = 7.45;
    erbox(g, 0.74, 1.22, 0.3, toon(0x5fa8a4), lx, FY + 0.66, lz + 0.02, { radius: 0.03, edgeOpacity: 0.46 });
    ebox(g, 0.78, 0.05, 0.34, trimDeep, lx, FY + 1.29, lz + 0.02, { edgeOpacity: 0.46 });
    for (const fx of [-0.3, 0.3]) for (const fz of [-0.1, 0.1]) ebox(g, 0.05, 0.07, 0.05, trimDeep, lx + fx, FY + 0.035, lz + 0.02 + fz, { edgeOpacity: 0.38 });
    for (let i = 0; i < 3; i++) {
      const dx = lx + (i - 1) * 0.235, dz = lz - 0.135;
      ebox(g, 0.205, 1.06, 0.022, toon(0x74bab4), dx, FY + 0.68, dz, { edgeOpacity: 0.44 });
      // number plate
      const num = canvasTexture(96, 64, (c, Wd, Hd) => {
        bgBox(c, 2, 2, Wd - 4, Hd - 4, 8, '#fbf6e4', '#2f7780', 5);
        c.fillStyle = '#2b666f';
        c.font = `800 42px ${FONT_LATIN}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(String(i + 1), Wd / 2, Hd / 2 + 2);
      });
      plate(g, num, 0.085, 0.056, dx, FY + 1.08, dz - 0.013, PI);
      // vents, key + coin slot, handle
      for (let k = 0; k < 4; k++) ebox(g, 0.11, 0.012, 0.012, trimDeep, dx, FY + 0.98 - k * 0.03, dz - 0.014, { edge: false });
      ecyl(g, 0.016, 0.016, 0.02, brass, dx + 0.055, FY + 0.58, dz - 0.02, { rot: [PI / 2, 0, 0], segments: 8 });
      ebox(g, 0.014, 0.04, 0.014, toon(0x263b45), dx + 0.005, FY + 0.58, dz - 0.016, { edge: false });
      ebox(g, 0.025, 0.09, 0.025, brass, dx - 0.07, FY + 0.58, dz - 0.022, { edgeOpacity: 0.38 });
    }
    // umbrella stand near the +Z door interior side
    const ux = -9.06, uz = 7.38;
    ebox(g, 0.28, 0.045, 0.28, trimDeep, ux, FY + 0.022, uz, { edgeOpacity: 0.44 });
    for (const ax of [-0.12, 0.12]) for (const az of [-0.12, 0.12]) ebox(g, 0.03, 0.56, 0.03, woodMat, ux + ax, FY + 0.3, uz + az, { edgeOpacity: 0.42, edgeColor: COLORS.inkWarm });
    for (const [ax, az, w, d] of [[0, -0.12, 0.27, 0.03], [0, 0.12, 0.27, 0.03], [-0.12, 0, 0.03, 0.27], [0.12, 0, 0.03, 0.27]]) {
      ebox(g, w, 0.05, d, woodMat, ux + ax, FY + 0.6, uz + az, { edgeOpacity: 0.4, edgeColor: COLORS.inkWarm });
    }
    // three closed umbrellas
    const umb = (ox, oz, lean, leanZ, col, handleCol, hCanopy) => {
      const grp = new THREE.Group();
      grp.position.set(ux + ox, FY + 0.12, uz + oz);
      grp.rotation.set(lean, 0, leanZ);
      g.add(grp);
      ecyl(grp, 0.008, 0.008, 0.86, steelDk, 0, 0.43, 0, { segments: 6 });
      // folded canopy (lathe-like cone stack)
      ecyl(grp, 0.016, 0.062, hCanopy, toon(col), 0, 0.52, 0, { segments: 10, edge: true, edgeOpacity: 0.32, edgeThreshold: 42 });
      ecyl(grp, 0.03, 0.022, 0.07, toon(handleCol), 0, 0.3, 0, { segments: 8 });
      ring(grp, 0.04, 0.012, toon(handleCol), 0, 0.52, 0, [PI / 2, 0, 0], { rs: 6, ts: 12 });
      // J handle
      etorus(grp, 0.045, 0.013, toon(handleCol), 0.04, 0.88, 0, { rs: 6, ts: 12, arc: PI, rot: [0, 0, PI / 2] });
    };
    umb(-0.05, -0.03, 0.1, 0.08, 0xff8d6e, 0x7a5238, 0.5);
    umb(0.04, 0.03, -0.08, -0.12, 0xcfe8ec, 0x2f5c6e, 0.54);
    umb(-0.02, 0.06, 0.12, -0.04, 0x335b74, 0xd9b26b, 0.46);
  }

  // -------------------------------------------------------------------------
  // Wall fan on the back wall (oscillating + spinning)
  // -------------------------------------------------------------------------
  {
    const fg = new THREE.Group();
    fg.name = 'wall-fan';
    fg.position.set(IX0 + 0.17, 2.05, 6.95);
    g.add(fg);
    ebox(fg, 0.05, 0.26, 0.14, trimDeep, -0.13, 0, 0, { edgeOpacity: 0.42 });
    ecyl(fg, 0.022, 0.022, 0.2, steelDk, -0.02, 0, 0, { rot: [0, 0, PI / 2], segments: 8 });
    etorus(fg, 0.2, 0.02, trimTeal, 0.1, 0, 0, { rs: 7, ts: 26, rot: [0, PI / 2, 0] });
    etorus(fg, 0.11, 0.014, trimTeal, 0.1, 0, 0, { rs: 6, ts: 20, rot: [0, PI / 2, 0] });
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI;
      ebox(fg, 0.012, 0.38, 0.012, trimTeal, 0.1, 0, 0, { rot: [a, 0, 0], edge: false });
    }
    ecyl(fg, 0.085, 0.075, 0.14, toon(0xf1ead8), -0.04, 0, 0, { rot: [0, 0, PI / 2], segments: 14 });
    ecyl(fg, 0.05, 0.05, 0.04, trimDeep, 0.085, 0, 0, { rot: [0, 0, PI / 2], segments: 12 });
    const blades = new THREE.Group();
    blades.name = 'wall-fan-blades';
    blades.position.set(0.1, 0, 0);
    fg.add(blades);
    for (let i = 0; i < 3; i++) {
      const holder = new THREE.Group();
      holder.rotation.x = (i / 3) * TAU;
      blades.add(holder);
      const bl = erbox(holder, 0.012, 0.135, 0.075, toon(0x8fd0c9), 0, 0.105, 0, { radius: 0.02, edgeOpacity: 0.3 });
      bl.rotation.x = 0.35;
    }
    onUpdate((t) => {
      fg.rotation.y = Math.sin(t * 0.32) * 0.55;
      blades.rotation.x = t * 4.2;
    });
  }

  // -------------------------------------------------------------------------
  // Pendant ceiling lamps + single warm point light
  // -------------------------------------------------------------------------
  for (const pz of [4.42, 6.58]) {
    ecyl(g, 0.008, 0.008, 0.26, toon(0x3a4d55), -9.88, 2.52, pz, { segments: 6 });
    ecyl(g, 0.045, 0.155, 0.12, trimTeal, -9.88, 2.33, pz, { segments: 18, edge: true, edgeOpacity: 0.34, edgeThreshold: 42 });
    ecyl(g, 0.145, 0.145, 0.018, emissive(0xfff0c4, 1.0), -9.88, 2.262, pz, { segments: 18 });
    esphere(g, 0.055, emissive(0xffeab4, 1.05), -9.88, 2.24, pz, { ws: 12, hs: 8 });
    ecyl(g, 0.04, 0.05, 0.035, brass, -9.88, 2.4, pz, { segments: 10 });
    glowSprite(g, -9.88, 2.25, pz, 0.62, 0.34);
  }
  const light = new THREE.PointLight(0xffd9a4, 4.5, 6.0, 2);
  light.position.set(-9.85, 2.02, 5.5);
  g.add(light);

  // -------------------------------------------------------------------------
  // Posters / notices on the +Z interior wall
  // -------------------------------------------------------------------------
  const lostTex = canvasTexture(320, 420, (c, Wd, Hd) => {
    const r = mulberry32(515);
    c.fillStyle = '#f6f0de';
    c.fillRect(0, 0, Wd, Hd);
    addPaperGrain(c, Wd, Hd, r, 0.07);
    c.fillStyle = '#357f86';
    c.fillRect(0, 0, Wd, 74);
    c.fillStyle = '#fbf6e4';
    c.font = `800 40px ${FONT_JP}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('お忘れ物 掲示板', Wd / 2, 39);
    // drawn umbrella
    c.strokeStyle = '#2f7780';
    c.lineWidth = 7;
    c.lineCap = 'round';
    c.beginPath(); c.arc(84, 148, 46, PI, 0); c.closePath(); c.stroke();
    c.beginPath(); c.moveTo(84, 104); c.lineTo(84, 190); c.quadraticCurveTo(84, 206, 68, 200); c.stroke();
    // drawn hat
    c.beginPath(); c.ellipse(236, 152, 52, 15, 0, 0, TAU); c.stroke();
    c.beginPath(); c.moveTo(206, 148); c.quadraticCurveTo(210, 108, 236, 108); c.quadraticCurveTo(262, 108, 266, 148); c.stroke();
    const lines = ['・折りたたみ傘（水色）  3件', '・麦わら帽子          1件', '・タオル（白）        2件', '・眼鏡（黒ぶち）      1件', '・ビニール袋          4件'];
    c.fillStyle = '#4a6b73';
    c.font = `700 23px ${FONT_JP}`;
    c.textAlign = 'left';
    lines.forEach((ln, i) => c.fillText(ln, 28, 246 + i * 34));
    c.fillStyle = '#d5574b';
    c.font = `700 20px ${FONT_JP}`;
    c.textAlign = 'center';
    c.fillText('お心当たりの方は窓口まで', Wd / 2, 404);
  });
  ebox(g, 0.5, 0.64, 0.025, woodDk, -11.07, 1.55, IZ1 - 0.03, { edgeOpacity: 0.44, edgeColor: COLORS.inkWarm });
  plate(g, lostTex, 0.44, 0.58, -11.07, 1.55, IZ1 - 0.046, PI);

  const opTex = canvasTexture(320, 400, (c, Wd, Hd) => {
    const r = mulberry32(717);
    c.fillStyle = '#22383c';
    c.fillRect(0, 0, Wd, Hd);
    c.strokeStyle = '#8a6a4a';
    c.lineWidth = 16;
    c.strokeRect(8, 8, Wd - 16, Hd - 16);
    c.fillStyle = '#f1f3e2';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `800 44px ${FONT_HAND}`;
    c.fillText('本日の運航', Wd / 2, 66);
    c.strokeStyle = '#ffe08a';
    c.lineWidth = 4;
    c.beginPath(); c.moveTo(56, 98); c.lineTo(Wd - 56, 98); c.stroke();
    c.fillStyle = '#ffd98a';
    c.font = `700 30px ${FONT_HAND}`;
    c.fillText('8月17日(土)', Wd / 2, 134);
    c.fillStyle = '#9be3d6';
    c.font = `800 40px ${FONT_HAND}`;
    c.fillText('本土航路  ○ 通常', Wd / 2, 196);
    c.fillStyle = '#ffb59a';
    c.fillText('青凪島航路 ○ 通常', Wd / 2, 252);
    c.fillStyle = '#f1f3e2';
    c.font = `700 26px ${FONT_HAND}`;
    c.fillText('波 おだやか  風 そよ風', Wd / 2, 322);
    c.fillStyle = '#9fd8d2';
    c.font = `700 22px ${FONT_JP}`;
    c.fillText('潮見港 案内所', Wd / 2, 366);
  });
  ebox(g, 0.46, 0.56, 0.03, woodDk, -9.6, 1.48, IZ1 - 0.035, { edgeOpacity: 0.44, edgeColor: COLORS.inkWarm });
  plate(g, opTex, 0.4, 0.5, -9.6, 1.48, IZ1 - 0.052, PI);

  // Framed photo + calendar on the back wall (orbit view)
  const photoTex = canvasTexture(320, 240, (c, Wd, Hd) => {
    const g2 = c.createLinearGradient(0, 0, 0, Hd);
    g2.addColorStop(0, '#bfe6ee');
    g2.addColorStop(0.55, '#e8f6f0');
    g2.addColorStop(1, '#5fc0c4');
    c.fillStyle = g2;
    c.fillRect(0, 0, Wd, Hd);
    // small ferry silhouette
    c.fillStyle = '#fbfaf2';
    c.beginPath(); c.moveTo(80, 150); c.lineTo(240, 150); c.lineTo(222, 176); c.lineTo(96, 176); c.closePath(); c.fill();
    c.fillStyle = '#ff8d6e'; c.fillRect(96, 172, 126, 7);
    c.fillStyle = '#f6f2e4'; c.fillRect(118, 126, 84, 24);
    c.fillStyle = '#2f7780'; c.fillRect(130, 132, 16, 10); c.fillRect(152, 132, 16, 10); c.fillRect(174, 132, 14, 10);
    c.fillStyle = '#ef6558'; c.fillRect(144, 108, 12, 20);
    c.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(60 + i * 62, 52 + (i % 2) * 16, 30, 12, 0, 0, TAU); c.fill(); }
  });
  ebox(g, 0.56, 0.42, 0.03, woodDk, -11.39, 1.42, 7.36, { rot: [0, PI / 2, 0], edgeOpacity: 0.44, edgeColor: COLORS.inkWarm });
  plate(g, photoTex, 0.48, 0.34, -11.368, 1.42, 7.36, PI / 2);
  const calTex = canvasTexture(256, 340, (c, Wd, Hd) => {
    c.fillStyle = '#fbf6e8';
    c.fillRect(0, 0, Wd, Hd);
    c.fillStyle = '#ef6558';
    c.fillRect(0, 0, Wd, 70);
    c.fillStyle = '#fff';
    c.font = `800 40px ${FONT_JP}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('8月', Wd / 2, 38);
    c.fillStyle = '#4a6b73';
    c.font = `700 24px ${FONT_LATIN}`;
    for (let r2 = 0; r2 < 5; r2++) for (let k = 0; k < 7; k++) c.fillText(String((r2 * 7 + k) % 31 + 1), 26 + k * 34, 104 + r2 * 44);
    c.strokeStyle = '#ef6558'; c.lineWidth = 4;
    c.beginPath(); c.arc(26 + 5 * 34, 104 + 2 * 44, 17, 0, TAU); c.stroke();
    drawAnchor(c, Wd / 2, 304, 26, '#4f9c9b', 4);
  });
  ebox(g, 0.34, 0.44, 0.025, woodDk, -11.385, 1.96, 7.36, { rot: [0, PI / 2, 0], edgeOpacity: 0.44, edgeColor: COLORS.inkWarm });
  // calendar hangs above the framed ferry photo on the back wall's right end
  plate(g, calTex, 0.29, 0.385, -11.366, 1.96, 7.36, PI / 2);

  return { light };
}
