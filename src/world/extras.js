// 潮見港 · 太阳雨 — final hand-authored story pieces that tie the set together:
//   1. The overturned wooden skiff (小木舢板) resting half-hauled on the slipway,
//      with oar, bow rope and coiled line.
//   2. Shimmering water-caustic light on each boat's cabin ceiling and a soft
//      golden shaft through the hero boats' side windows, plus a faint ceiling
//      caustic inside the fishery warehouse.
// Export: createExtras() -> THREE.Group ; decorateBoats(boatsRoot) -> void

import * as THREE from 'three';
import { COLORS, SLIPWAY, WAREHOUSE, BASE } from '../core/constants.js';
import {
  toon, metal, glass, rbox, box, cyl, sphere, torus, tube, canvasTexture, texPlane,
  addEdges, outlineHull, onUpdate, mulberry32, randRange, TAU, clamp, smoothstep,
} from '../core/utils.js';
import { HULL_SPECS, LAYOUTS } from './boats.js';
import { deckYAtZ } from './boats_hull.js';

// ---------------------------------------------------------------------------
// Shared animated textures
// ---------------------------------------------------------------------------
function makeCausticTexture(seed = 1) {
  const rng = mulberry32(seed);
  const tex = canvasTexture(256, 256, (ctx, W, H) => {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    // Two mirrored families of wavy caustic threads, wrapped seamlessly-ish by
    // drawing beyond the edges. Soft blur + bright cores = sunlit water net.
    for (let pass = 0; pass < 2; pass++) {
      const color = pass === 0 ? '150,238,232' : '255,229,172';
      const lines = pass === 0 ? 9 : 6;
      for (let i = 0; i < lines; i++) {
        ctx.beginPath();
        const baseY = ((i + 0.5) / lines) * H;
        const amp = 10 + rng() * 14;
        const f1 = (1.2 + rng() * 0.9) * ((rng() < 0.5 ? -1 : 1) * TAU) / W;
        const ph = rng() * TAU;
        for (let x = -8; x <= W + 8; x += 6) {
          const y = baseY + Math.sin(x * f1 + ph) * amp + Math.sin(x * f1 * 2.3 + ph * 1.7) * amp * 0.35;
          if (x === -8) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = `rgba(${color},${0.26 + rng() * 0.22})`;
        ctx.lineWidth = 1.4 + rng() * 1.8;
        ctx.shadowColor = `rgba(${color},0.85)`;
        ctx.shadowBlur = 7;
        ctx.stroke();
      }
    }
    // bright focal flecks like reflected sun diamonds
    for (let i = 0; i < 26; i++) {
      const x = rng() * W;
      const y = rng() * H;
      const r = 1.5 + rng() * 3.2;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3.2);
      g.addColorStop(0, 'rgba(255,250,232,0.9)');
      g.addColorStop(0.4, 'rgba(180,244,236,0.4)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r * 3.2, 0, TAU);
      ctx.fill();
    }
  });
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function makeBeamTexture(seed = 3) {
  const rng = mulberry32(seed);
  const tex = canvasTexture(128, 256, (ctx, W, H) => {
    ctx.clearRect(0, 0, W, H);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0.0, 'rgba(255,228,168,0.0)');
    g.addColorStop(0.12, 'rgba(255,231,178,0.72)');
    g.addColorStop(0.55, 'rgba(255,240,206,0.36)');
    g.addColorStop(1.0, 'rgba(255,243,214,0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // soft horizontal falloff so the edges of the plane never show
    ctx.globalCompositeOperation = 'destination-in';
    const gh = ctx.createLinearGradient(0, 0, W, 0);
    gh.addColorStop(0, 'rgba(0,0,0,0)');
    gh.addColorStop(0.25, 'rgba(0,0,0,0.85)');
    gh.addColorStop(0.75, 'rgba(0,0,0,0.85)');
    gh.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gh;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
    // fine rays
    for (let i = 0; i < 9; i++) {
      const x = 14 + rng() * (W - 28);
      const lw = 1 + rng() * 2.5;
      const gr = ctx.createLinearGradient(0, H * 0.06, 0, H * 0.9);
      gr.addColorStop(0, 'rgba(255,246,220,0.0)');
      gr.addColorStop(0.25, 'rgba(255,246,220,0.34)');
      gr.addColorStop(1, 'rgba(255,246,220,0.0)');
      ctx.fillStyle = gr;
      ctx.fillRect(x, H * 0.04, lw, H * 0.9);
    }
  });
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

// ---------------------------------------------------------------------------
// 1. Overturned wooden skiff on the slipway
// ---------------------------------------------------------------------------
const SK = {
  x0: -0.96,
  x1: 0.99,
  len: 1.95,
  z: 11.03,
  cx: -0.42,
};

function halfBeam(t) {
  if (t <= 0.42) return 0.265 + 0.135 * Math.sin((t / 0.42) * Math.PI * 0.5);
  const u = (t - 0.42) / 0.58;
  return 0.4 * Math.pow(Math.max(0, 1 - u * u), 0.62) + 0.012 * (1 - u);
}

function keelDepth(t) {
  return 0.335 + 0.1 * Math.sin(Math.PI * clamp(t, 0, 1)) + 0.1 * Math.pow(t, 4) + 0.05 * Math.pow(1 - t, 4);
}

// Hull surface point. phi: 0 = gunwale rim, PI/2 = keel ridge. side = ±1.
function hullPoint(t, phi, side, out = 0) {
  const x = SK.x0 + SK.len * t;
  const hb = halfBeam(t);
  const h = keelDepth(t);
  const c = Math.pow(Math.max(0, Math.cos(phi)), 0.82);
  const s = Math.pow(Math.max(0, Math.sin(phi)), 0.92);
  const nz = side * Math.cos(phi) * 0.55;
  const ny = Math.sin(phi) + 0.2;
  const l = Math.hypot(ny, nz) || 1;
  return [x, h * s + (ny / l) * out, side * hb * c + (nz / l) * out];
}

function makeWoodTexture() {
  const rng = mulberry32(4477);
  return canvasTexture(
    512,
    96,
    (ctx, W, H) => {
      ctx.fillStyle = '#f2e6d2';
      ctx.fillRect(0, 0, W, H);
      // long plank grain
      for (let i = 0; i < 46; i++) {
        const y = rng() * H;
        const a = 0.05 + rng() * 0.13;
        ctx.strokeStyle = rng() < 0.55 ? `rgba(118,76,44,${a})` : `rgba(255,247,230,${a + 0.08})`;
        ctx.lineWidth = 0.6 + rng() * 1.8;
        ctx.beginPath();
        const ph = rng() * TAU;
        const amp = 1 + rng() * 3.5;
        const f = (1 + rng() * 2.2) * TAU / W;
        for (let x = -6; x <= W + 6; x += 10) {
          const yy = y + Math.sin(x * f + ph) * amp;
          if (x === -6) ctx.moveTo(x, yy);
          else ctx.lineTo(x, yy);
        }
        ctx.stroke();
      }
      // a couple of knots
      for (let k = 0; k < 3; k++) {
        const kx = 70 + rng() * (W - 140);
        const ky = 18 + rng() * (H - 36);
        for (let r = 9; r > 1; r -= 2.4) {
          ctx.strokeStyle = `rgba(104,66,38,${0.12 + (9 - r) * 0.025})`;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.ellipse(kx, ky, r * 1.7, r * 0.55, 0.1, 0, TAU);
          ctx.stroke();
        }
      }
    },
    { wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping }
  );
}

function buildPlankStrip(t0, t1, phi0, phi1, side, mat, out = 0, nx = 18, nphi = 3) {
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= nx; i++) {
    const t = t0 + ((t1 - t0) * i) / nx;
    for (let j = 0; j <= nphi; j++) {
      const f = j / nphi;
      const phi = phi0 + (phi1 - phi0) * f;
      const p = hullPoint(t, phi, side, out);
      pos.push(p[0], p[1], p[2]);
      uv.push((p[0] + 1) * 0.9, f);
    }
  }
  const row = nphi + 1;
  for (let i = 0; i < nx; i++) {
    for (let j = 0; j < nphi; j++) {
      const a = i * row + j;
      const b = (i + 1) * row + j;
      const c = a + 1;
      const d = b + 1;
      if (side > 0) idx.push(a, b, c, b, d, c);
      else idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

function makeNameDecal() {
  const tex = canvasTexture(512, 128, (ctx, W, H) => {
    ctx.clearRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 78px "Hiragino Mincho ProN", "Yu Mincho", "Songti SC", serif';
    // faded cream painted characters with slightly chipped edges
    ctx.fillStyle = 'rgba(247,239,218,0.92)';
    ctx.fillText('浜風丸', W / 2, H * 0.47);
    ctx.strokeStyle = 'rgba(33,73,90,0.55)';
    ctx.lineWidth = 2.2;
    ctx.strokeText('浜風丸', W / 2, H * 0.47);
    ctx.font = '700 22px "Avenir Next", "Helvetica Neue", sans-serif';
    ctx.fillStyle = 'rgba(247,239,218,0.78)';
    ctx.fillText('H A M A K A Z E   ·   S M - 0 6', W / 2, H * 0.86);
    // chipped paint flecks
    ctx.globalCompositeOperation = 'destination-out';
    const rng = mulberry32(91);
    for (let i = 0; i < 130; i++) {
      ctx.fillStyle = `rgba(0,0,0,${0.25 + rng() * 0.5})`;
      ctx.beginPath();
      ctx.ellipse(rng() * W, rng() * H, 1 + rng() * 4, 0.6 + rng() * 1.6, rng() * 3, 0, TAU);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  });
  return tex;
}

function buildSkiff() {
  const g = new THREE.Group();
  g.name = 'skiff';
  const rng = mulberry32(0x5c1ff);
  const woodTex = makeWoodTexture();
  const mat = (color, extra = {}) => toon(color, { map: woodTex, side: THREE.DoubleSide, ...extra });
  const edgeOpts = { threshold: 28, color: COLORS.inkWarm, opacity: 0.5 };

  // dark inner backing shell visible through the plank seams
  for (const s of [-1, 1]) {
    const back = buildPlankStrip(0.015, 0.998, 0.0, Math.PI / 2, s, toon(0x4f3b31, { side: THREE.DoubleSide }), -0.024, 16, 4);
    back.name = 'skiff-backing';
    g.add(back);
  }

  // lapstrake plank bands from gunwale to keel
  const bands = [
    { a: 0.0, b: 0.155, color: 0x7fb9b1 }, // faded sea-glass painted sheer plank
    { a: 0.175, b: 0.365, color: 0xd9b688 },
    { a: 0.385, b: 0.585, color: 0xc99c6c },
    { a: 0.605, b: 0.79, color: 0xdbb98b },
    { a: 0.81, b: 1.075, color: 0xb98e63 },
    { a: 1.095, b: Math.PI / 2, color: 0xd6c7a6 }, // pale chipped garboard near the keel
  ];
  for (const s of [-1, 1]) {
    bands.forEach((b, bi) => {
      // Taper the plank ends with the hull: stop short near the stem so all
      // strakes converge neatly at the bow.
      const tEnd = bi === 5 ? 0.994 : 0.988 - bi * 0.004;
      const strip = buildPlankStrip(0.005, tEnd, b.a, b.b, s, mat(b.color), 0.004 + (bi % 2) * 0.002, 20, 2);
      strip.name = `skiff-plank-${s}-${bi}`;
      strip.castShadow = true;
      strip.receiveShadow = true;
      g.add(strip);
      addEdges(strip, edgeOpts);
    });
  }

  // keel beam along the ridge (now on top because the boat is overturned)
  const keelPts = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18;
    const p = hullPoint(t, Math.PI / 2, 1, 0.026);
    keelPts.push(new THREE.Vector3(p[0], p[1] + 0.012, 0));
  }
  const keel = tube(keelPts, 0.044, mat(0x7d5840), { segments: 40, radialSegments: 4, cast: true });
  keel.name = 'skiff-keel';
  g.add(keel);
  addEdges(keel, { threshold: 26, color: COLORS.inkWarm, opacity: 0.55 });
  outlineHull(keel, { thickness: 0.014, color: COLORS.inkWarm });

  // brass stem band at the bow
  const stemPts = [];
  for (let i = 0; i <= 8; i++) {
    const t = 0.9 + (i / 8) * 0.105;
    const p = hullPoint(Math.min(1, t), Math.PI / 2, 1, 0.04);
    stemPts.push(new THREE.Vector3(p[0] + (i / 8) * 0.03, p[1] + 0.03 + (i / 8) * 0.075, 0));
  }
  const stemBand = tube(stemPts, 0.03, metal(COLORS.brass, { roughness: 0.42, metalness: 0.7 }), { segments: 14, radialSegments: 5, cast: true });
  g.add(stemBand);
  outlineHull(stemBand, { thickness: 0.01, color: COLORS.inkWarm });

  // stem post
  const stem = tube(
    [
      new THREE.Vector3(SK.x1 - 0.015, 0.02, 0),
      new THREE.Vector3(SK.x1 + 0.045, 0.2, 0),
      new THREE.Vector3(SK.x1 + 0.062, 0.44, 0),
      new THREE.Vector3(SK.x1 + 0.04, 0.64, 0),
    ],
    0.042,
    mat(0x8d6549),
    { segments: 16, radialSegments: 5, cast: true }
  );
  g.add(stem);
  addEdges(stem, { threshold: 28, color: COLORS.inkWarm, opacity: 0.55 });
  outlineHull(stem, { thickness: 0.015, color: COLORS.inkWarm });
  g.add(sphere(0.055, metal(COLORS.brassLight, { roughness: 0.35, metalness: 0.7 }), { pos: [SK.x1 + 0.04, 0.67, 0], ws: 10, hs: 8, cast: true }));

  // gunwale rub rails along both rims (the boat rests on these + the transom)
  for (const s of [-1, 1]) {
    const pts = [];
    for (let i = 0; i <= 18; i++) {
      const t = i / 18;
      const p = hullPoint(Math.min(0.999, t), 0.045, s, 0.022);
      pts.push(new THREE.Vector3(p[0], p[1] - 0.004, p[2]));
    }
    pts.push(new THREE.Vector3(SK.x1 + 0.03, 0.05, 0));
    const rail = tube(pts, 0.036, mat(s > 0 ? 0x9a714f : 0x8f6849), { segments: 42, radialSegments: 5, cast: true });
    rail.name = `skiff-gunwale-${s}`;
    g.add(rail);
    addEdges(rail, { threshold: 28, color: COLORS.inkWarm, opacity: 0.52 });
    outlineHull(rail, { thickness: 0.015, color: COLORS.inkWarm });
  }

  // transom (stern board) built from three stacked planks
  {
    const hb = halfBeam(0.015);
    const hs = [0.075, 0.19, 0.305];
    const cs = [0xd3ad7e, 0xc49564, 0xdcb98d];
    hs.forEach((y, i) => {
      const w = hb * 2 * (1 - i * 0.07);
      const board = rbox(0.048, 0.112, w, mat(cs[i]), { radius: 0.018, radiusSegments: 2, pos: [SK.x0 - 0.012 - i * 0.004, y, 0], cast: true });
      g.add(board);
      addEdges(board, { threshold: 30, color: COLORS.inkWarm, opacity: 0.5 });
    });
    // faded painted stripe on the transom
    const stripe = box(0.012, 0.035, hb * 1.9, toon(0x7fb9b1), { pos: [SK.x0 - 0.041, 0.245, 0] });
    g.add(stripe);
    // small brass stern ring
    g.add(torus(0.045, 0.014, metal(COLORS.brass, { roughness: 0.4, metalness: 0.75 }), { pos: [SK.x0 - 0.045, 0.13, 0], rot: [0, Math.PI / 2, 0], rs: 6, ts: 14 }));
  }

  // faded painted name on the camera-facing side, sitting on the upper strake
  {
    const t = 0.42;
    const phi = 0.27;
    const p = hullPoint(t, phi, 1, 0.02);
    const hb = halfBeam(t);
    const zSurf = hb * Math.pow(Math.cos(phi), 0.82);
    const decal = texPlane(makeNameDecal(), 0.66, 0.165, {
      transparent: true,
      doubleSide: false,
      depthWrite: false,
      pos: [p[0] + 0.05, p[1] + 0.003, p[2] + 0.028],
      rot: [-0.62, 0.1, -0.2],
      name: 'skiff-name',
    });
    decal.renderOrder = 3;
    decal.material.opacity = 0.94;
    g.add(decal);
    void zSurf;
  }

  // a weathered repair patch + nail heads on the +Z flank
  {
    const t = 0.7;
    const phi = 0.5;
    const p = hullPoint(t, phi, 1, 0.018);
    const patch = rbox(0.36, 0.018, 0.135, mat(0xcaa377), { radius: 0.012, radiusSegments: 2, pos: [p[0], p[1] + 0.004, p[2] + 0.008], rot: [-0.86, 0.16, -0.32], cast: false });
    g.add(patch);
    addEdges(patch, { threshold: 35, color: COLORS.inkWarm, opacity: 0.42 });
    for (const dx of [-0.12, 0.12]) {
      for (const dz of [-0.04, 0.04]) {
        const nail = sphere(0.011, metal(0x6f6a60, { roughness: 0.6, metalness: 0.5 }), { pos: [p[0] + dx, p[1] + 0.016 + dz * 0.5, p[2] + 0.012 + dz], ws: 6, hs: 4 });
        g.add(nail);
      }
    }
  }

  // rain beads clinging to the wet planking and keel
  {
    const beadMat = glass(0xd9f5f3, 0.72, { roughness: 0.04, clearcoat: 1, depthWrite: false, side: THREE.FrontSide });
    const beads = [];
    for (let i = 0; i < 22; i++) {
      const s = rng() < 0.68 ? 1 : -1;
      const t = 0.08 + rng() * 0.82;
      const phi = 0.2 + rng() * 1.15;
      const p = hullPoint(t, phi, s, 0.014);
      const r = 0.011 + rng() * 0.01;
      const b = sphere(r, beadMat, { pos: [p[0], p[1] + 0.006, p[2]], ws: 8, hs: 6 });
      b.scale.set(1.25, 0.68, 1.25);
      b.renderOrder = 4;
      g.add(b);
      beads.push(b);
    }
    // glossy cool highlight streaks along the keel top
    for (let i = 0; i < 4; i++) {
      const t = 0.16 + i * 0.19;
      const p = hullPoint(t, Math.PI / 2, 1, 0.068);
      const hl = box(0.2 + rng() * 0.12, 0.008, 0.018, new THREE.MeshBasicMaterial({ color: 0xf6fffc, transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false }), {
        pos: [p[0], p[1] + 0.028, 0.012],
        rot: [0, 0.06, -0.15 + i * 0.05],
      });
      hl.renderOrder = 5;
      g.add(hl);
    }
  }

  // bow eye + rope trailing down to a coil on the ramp
  {
    const bowEye = torus(0.05, 0.015, metal(0x5f6668, { roughness: 0.45, metalness: 0.6 }), { pos: [SK.x1 + 0.075, 0.43, 0], rot: [0, 0, 0.3], rs: 6, ts: 14 });
    g.add(bowEye);
    const ropeMat = toon(COLORS.ropeLight);
    const ropeMatWet = toon(COLORS.rope);
    const pts = [
      new THREE.Vector3(SK.x1 + 0.075, 0.41, 0.0),
      new THREE.Vector3(SK.x1 - 0.08, 0.34, 0.22),
      new THREE.Vector3(SK.x1 - 0.34, 0.12, 0.44),
      new THREE.Vector3(0.36, 0.028, 0.56),
      new THREE.Vector3(0.02, 0.034, 0.58),
      new THREE.Vector3(-0.3, 0.04, 0.55),
    ];
    const bowRope = tube(pts, 0.026, ropeMat, { segments: 36, radialSegments: 6, cast: true });
    g.add(bowRope);
    addEdges(bowRope, { threshold: 40, color: COLORS.inkWarm, opacity: 0.35 });
    // coil on the ramp
    const coil = new THREE.Group();
    coil.position.set(-0.42, 0.045, 0.57);
    const radii = [0.155, 0.13, 0.105, 0.085, 0.065];
    radii.forEach((R, i) => {
      const ring = torus(R, 0.026, i % 2 ? ropeMat : ropeMatWet, { pos: [(rng() - 0.5) * 0.02, 0.012 + i * 0.032, (rng() - 0.5) * 0.02], rot: [Math.PI / 2 + (rng() - 0.5) * 0.12, 0, (rng() - 0.5) * 0.18], rs: 6, ts: 20, cast: true });
      coil.add(ring);
      addEdges(ring, { threshold: 42, color: COLORS.inkWarm, opacity: 0.32 });
    });
    g.add(coil);
    // orange-red whipped wrap on the rope near the bow eye for a warm accent
    g.add(torus(0.034, 0.016, toon(COLORS.orange), { pos: [SK.x1 - 0.02, 0.355, 0.145], rot: [0.5, 0.4, 1.1], rs: 6, ts: 12 }));
  }

  // wooden oar lying on the ramp beside the hull (inside the tilted skiff frame)
  {
    const oar = new THREE.Group();
    oar.name = 'skiff-oar';
    oar.position.set(0.05, 0.04, 0.64);
    oar.rotation.y = 0.035;
    const shaft = cyl(0.023, 0.026, 1.26, mat(0xe0c091), { rot: [0, 0, Math.PI / 2], pos: [0, 0, 0], segments: 8, cast: true });
    oar.add(shaft);
    addEdges(shaft, { threshold: 35, color: COLORS.inkWarm, opacity: 0.5 });
    const blade = rbox(0.38, 0.026, 0.145, mat(0xd9b381), { radius: 0.012, radiusSegments: 2, pos: [0.78, 0.0, 0], cast: true });
    oar.add(blade);
    addEdges(blade, { threshold: 32, color: COLORS.inkWarm, opacity: 0.55 });
    const grip = cyl(0.027, 0.024, 0.15, mat(0x8e674b), { rot: [0, 0, Math.PI / 2], pos: [-0.68, 0, 0], segments: 8, cast: true });
    oar.add(grip);
    // painted coral band on the blade
    oar.add(box(0.05, 0.03, 0.148, toon(COLORS.orange), { pos: [0.64, 0, 0] }));
    g.add(oar);
  }

  // seat thwart showing under the upturned hull? (not visible when flipped) — skip.
  // small faded paint tin + brush on the ramp as a finishing story detail
  {
    const tin = cyl(0.085, 0.085, 0.13, toon(0xbfd7d2), { pos: [-0.78, 0.065, 0.56], segments: 14, cast: true });
    g.add(tin);
    addEdges(tin, { threshold: 36, color: COLORS.inkSoft, opacity: 0.48 });
    g.add(cyl(0.088, 0.088, 0.025, toon(COLORS.tealPaint), { pos: [-0.78, 0.14, 0.56], segments: 14, cast: true }));
    g.add(torus(0.05, 0.008, metal(0x5b6668), { pos: [-0.78, 0.165, 0.56], rot: [Math.PI / 2, 0, 0], rs: 5, ts: 12 }));
  }

  return g;
}

export function createExtras() {
  const root = new THREE.Group();
  root.name = 'extras';

  // place skiff along the slipway slope
  const skiff = buildSkiff();
  const rampDy = SLIPWAY.topYAtEnd - SLIPWAY.topYAtStart;
  const rampDx = SLIPWAY.xMax - SLIPWAY.xMin;
  const slopeAng = Math.atan2(rampDy, rampDx); // negative: descends toward +X
  const rampY = (x) => SLIPWAY.topYAtStart + (rampDy / rampDx) * (x - SLIPWAY.xMin);
  skiff.position.set(SK.cx, rampY(SK.cx) + 0.055, SK.z);
  skiff.rotation.order = 'YXZ';
  skiff.rotation.y = 0.045;
  skiff.rotation.z = slopeAng;
  root.add(skiff);

  // ---------------------------------------------------------------
  // Faint animated caustic on the warehouse ceiling (under the roof)
  // ---------------------------------------------------------------
  const whCausticTex = makeCausticTexture(41);
  whCausticTex.repeat.set(2.2, 3.0);
  const whCausticMat = new THREE.MeshBasicMaterial({
    map: whCausticTex,
    color: 0xfff6de,
    transparent: true,
    opacity: 0.15,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const whW = 4.05;
  const whL = 5.35;
  const whPlane = new THREE.Mesh(new THREE.PlaneGeometry(whW, whL), whCausticMat);
  whPlane.name = 'warehouse-ceiling-caustic';
  whPlane.rotation.x = Math.PI / 2;
  whPlane.position.set((WAREHOUSE.xMin + WAREHOUSE.xMax) / 2 + 0.08, WAREHOUSE.wallH - 0.09, (WAREHOUSE.zMin + WAREHOUSE.zMax) / 2);
  whPlane.renderOrder = 3;
  root.add(whPlane);

  // roof beams under the caustic to sell "ceiling"
  const beamMat = toon(0x8e6c52);
  for (const z of [-5.7, -4.1, -2.5, -0.95]) {
    const beam = box(whW + 0.1, 0.11, 0.12, beamMat, { pos: [whPlane.position.x, WAREHOUSE.wallH - 0.055, z], cast: false });
    root.add(beam);
    addEdges(beam, { threshold: 35, color: COLORS.inkWarm, opacity: 0.35 });
  }

  onUpdate((t) => {
    whCausticTex.offset.set(t * 0.022, Math.sin(t * 0.31) * 0.06 + t * 0.007);
    whCausticMat.opacity = 0.125 + 0.04 * Math.sin(t * 0.62 + 0.7);
  });

  return root;
}

// ---------------------------------------------------------------------------
// 2. Cabin ceiling caustics + golden window shafts on the boats
// ---------------------------------------------------------------------------
export function decorateBoats(boatsRoot) {
  if (!boatsRoot) return;
  const texHero = makeCausticTexture(7);
  const texOther = makeCausticTexture(19);
  const beamTex = makeBeamTexture(5);
  let heroIdx = 0;
  let otherIdx = 0;

  for (const spec of Object.values(LAYOUTS)) {
    void spec;
  }
  const boatStates = boatsRoot.userData?.boats || [];
  for (const st of boatStates) {
    const id = st.id;
    const root = st.root;
    const cfg = HULL_SPECS[id];
    const L = LAYOUTS[id];
    if (!cfg || !L) continue;
    const cabin = root.getObjectByName('cabin');
    if (!cabin) continue;
    const c = L.cabin;
    const zc = (c.zBack + c.zFront) / 2;
    const floorY = deckYAtZ(cfg, zc) - 0.012;
    const ceilY = floorY + c.H - 0.06;
    const hero = id === 'shio' || id === 'umikaze';
    const tex = (hero ? texHero : texOther).clone();
    tex.needsUpdate = true;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(hero ? 1.45 : 1.15, 1.15);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      color: 0xfff4d8,
      transparent: true,
      opacity: hero ? 0.32 : 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const w = c.W - c.t * 2 - 0.12;
    const l = c.zFront - c.zBack - c.t * 2 - 0.16;
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, l), mat);
    plane.name = `cabin-caustic:${id}`;
    plane.rotation.x = Math.PI / 2;
    plane.position.set(0, ceilY, zc);
    plane.renderOrder = 14;
    plane.userData.noMerge = true;
    cabin.add(plane);
    heroIdx++;
    otherIdx++;

    const phase = id === 'shio' ? 0.2 : id === 'sakae' ? 1.7 : id === 'minato' ? 3.1 : 4.4;
    const baseOp = mat.opacity;
    onUpdate((t) => {
      tex.offset.set(t * 0.026 + phase * 0.1, Math.sin(t * 0.34 + phase) * 0.045 + t * 0.008);
      mat.opacity = baseOp * (0.84 + 0.16 * Math.sin(t * 0.72 + phase));
    });

    // Hero boats: soft pale-gold window shafts cutting across the wheelhouse.
    if (hero) {
      const camSide = cfg.camSide;
      const hw = c.W / 2;
      const winZ0 = c.zBack + 0.14;
      const winZ1 = c.zFront - 0.14;
      const topY = floorY + Math.max(...L.sideWindows.map((o) => o.y1)) - 0.02;
      const xWin = camSide * (hw - c.t - 0.035);
      const xFloor = camSide * 0.02;
      const zW = winZ1 - winZ0;
      const geo = new THREE.BufferGeometry();
      const zA = zc - zW * 0.42;
      const zB = zc + zW * 0.42;
      const pos = new Float32Array([
        xWin, topY, zA,
        xWin, topY, zB,
        xFloor, floorY + 0.09, zc + zW * 0.32,
        xWin, topY, zA,
        xFloor, floorY + 0.09, zc + zW * 0.32,
        xFloor, floorY + 0.09, zc - zW * 0.28,
      ]);
      const uv = new Float32Array([0, 1, 1, 1, 1, 0, 0, 1, 1, 0, 0, 0]);
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      geo.computeVertexNormals();
      const bMat = new THREE.MeshBasicMaterial({
        map: beamTex,
        color: 0xffe9b8,
        transparent: true,
        opacity: 0.17,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        toneMapped: false,
      });
      const shaft = new THREE.Mesh(geo, bMat);
      shaft.name = `cabin-sunshaft:${id}`;
      shaft.renderOrder = 15;
      shaft.userData.noMerge = true;
      cabin.add(shaft);
      onUpdate((t) => {
        bMat.opacity = 0.15 + 0.05 * Math.sin(t * 0.55 + phase);
      });
    }
  }
  void heroIdx;
  void otherIdx;
}
