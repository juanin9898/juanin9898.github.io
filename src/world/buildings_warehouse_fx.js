// 潮見港 · 渔协仓库 atmosphere: puddles, 28 translucent ice cubes + sparkles,
// leaning auction slate, additive light shafts, drifting dust motes, animated
// caustic shimmer overlays and the warm interior point light.
import { WAREHOUSE, COLORS } from '../core/constants.js';
import { onUpdate } from '../core/utils.js';
import {
  THREE, toon, ebox, erbox, ecyl, plate, glowSprite, sparkSprite, blobTex, dotTex,
  bgBox, drawWaves, canvasTexture,
  lerp, mulberry32, randRange, TAU, FONT_JP, FONT_HAND, FONT_LATIN,
} from './buildings_common.js';
import { iceCube } from './buildings_warehouse_bits.js';

export function buildWarehouseFx(g, ctx) {
  const { FY, IX0, IX1, IZ0, IZ1 } = ctx;
  const PI = Math.PI;
  const rng = mulberry32(30517);
  const clampN = (v, a, b) => Math.min(b, Math.max(a, v));

  // -------------------------------------------------------------------------
  // Warm interior light (the single warehouse point light)
  // -------------------------------------------------------------------------
  const light = new THREE.PointLight(0xffe0ae, 6.0, 7.0, 2);
  light.position.set(-8.15, 2.25, -3.55);
  g.add(light);

  // -------------------------------------------------------------------------
  // Leaning auction slate propped against the foam-box stack (sees the door)
  // -------------------------------------------------------------------------
  const slateTex = canvasTexture(384, 512, (c, Wd, Hd) => {
    const r = mulberry32(606);
    // wooden frame
    c.fillStyle = '#94653f';
    c.fillRect(0, 0, Wd, Hd);
    c.fillStyle = '#b07f52';
    c.fillRect(0, 0, Wd, 8);
    c.fillStyle = '#6f4a33';
    c.fillRect(0, Hd - 10, Wd, 10);
    c.fillRect(Wd - 10, 0, 10, Hd);
    // slate
    c.fillStyle = '#203739';
    c.fillRect(24, 24, Wd - 48, Hd - 48);
    for (let i = 0; i < 26; i++) {
      const x = 30 + r() * (Wd - 60), y = 30 + r() * (Hd - 60), rad = 16 + r() * 50;
      const g2 = c.createRadialGradient(x, y, 0, x, y, rad);
      g2.addColorStop(0, `rgba(190,222,212,${0.03 + r() * 0.05})`);
      g2.addColorStop(1, 'rgba(190,222,212,0)');
      c.fillStyle = g2;
      c.beginPath(); c.arc(x, y, rad, 0, TAU); c.fill();
    }
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#f3f4e4';
    c.font = `800 58px ${FONT_HAND}`;
    c.fillText('本日のせり', Wd / 2, 82);
    c.strokeStyle = '#ffe08a';
    c.lineWidth = 6;
    c.lineCap = 'round';
    c.beginPath(); c.moveTo(64, 120); c.quadraticCurveTo(Wd / 2, 110, Wd - 64, 124); c.stroke();
    c.fillStyle = '#ffd98a';
    c.font = `700 28px ${FONT_HAND}`;
    c.fillText('8月17日(土) 大潮', Wd / 2, 152);
    const rows = [['ヒラメ', '¥1,800', '#9be3d6'], ['アジ', '¥900', '#ffd98a'], ['タイ', '¥2,400', '#ffb59a'], ['タコ', '¥1,200', '#bfe4ff']];
    rows.forEach(([name, price, col], i) => {
      const y = 214 + i * 68;
      c.textAlign = 'left';
      c.fillStyle = '#f3f4e4';
      c.font = `800 42px ${FONT_HAND}`;
      c.fillText(name, 58, y);
      c.textAlign = 'right';
      c.fillStyle = col;
      c.font = `800 44px ${FONT_HAND}`;
      c.fillText(price, Wd - 54, y);
      c.strokeStyle = 'rgba(241,243,226,0.45)';
      c.lineWidth = 3;
      c.beginPath(); c.moveTo(56, y + 30); c.lineTo(Wd - 52, y + 27); c.stroke();
    });
    // footer waves
    c.textAlign = 'center';
    c.fillStyle = '#9fd8d2';
    c.font = `700 24px ${FONT_JP}`;
    c.fillText('― 潮見港漁協 ―', Wd / 2, Hd - 58);
  });
  {
    const grp = new THREE.Group();
    grp.position.set(-7.2, 0.47, -3.84);
    grp.rotation.y = PI / 2;
    g.add(grp);
    // back board + face
    const back = ebox(grp, 0.58, 0.78, 0.035, toon(0x8f6950), 0, 0, -0.012, { rot: [-0.12, 0, 0], edgeOpacity: 0.45 });
    plate(grp, slateTex, 0.54, 0.74, 0, -0.004, 0.012, 0, { rx: -0.12 });
    // small easel foot on the floor
    ebox(g, 0.14, 0.035, 0.09, toon(0x8f6950), -7.1, 0.07, -3.84, { edgeOpacity: 0.42 });
  }

  // -------------------------------------------------------------------------
  // Puddles & wet sheen near the opening
  // -------------------------------------------------------------------------
  const puddleMap = blobTex('rgba(240,255,255,0.9)', 'rgba(196,238,242,0.52)', 'rgba(160,220,230,0)');
  const puddles = [];
  function addPuddle(x, z, w, d, spin, op) {
    const mat = new THREE.MeshBasicMaterial({ map: puddleMap, transparent: true, opacity: op, depthWrite: false, toneMapped: false });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    m.rotation.set(-PI / 2, 0, spin, 'YXZ');
    m.position.set(x, FY + 0.007, z);
    m.renderOrder = 2;
    g.add(m);
    puddles.push({ mat, op });
    return m;
  }
  addPuddle(-7.72, -3.02, 1.95, 1.2, 0.32, 0.74);
  addPuddle(-8.28, -4.06, 1.05, 0.7, -0.2, 0.62);
  addPuddle(-7.28, -3.95, 0.62, 0.44, 0.1, 0.56);
  // glossy wet film (physical sheen)
  const film = new THREE.Mesh(
    new THREE.PlaneGeometry(1.55, 0.95),
    new THREE.MeshPhysicalMaterial({ color: 0xcdeeee, transparent: true, opacity: 0.2, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, depthWrite: false })
  );
  film.rotation.set(-PI / 2, 0, 0.28, 'YXZ');
  film.position.set(-7.58, FY + 0.005, -3.25);
  film.renderOrder = 2;
  g.add(film);

  // -------------------------------------------------------------------------
  // Scattered translucent ice cubes + twinkling sparkles
  // -------------------------------------------------------------------------
  const iceMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6fbfc, transparent: true, opacity: 0.6, roughness: 0.06, metalness: 0,
    clearcoat: 1, clearcoatRoughness: 0.05, emissive: 0x2b6b78, emissiveIntensity: 0.3, depthWrite: false,
  });
  const clusters = [
    [-7.42, -3.5, 5, 0.26], [-7.98, -2.98, 6, 0.3], [-7.3, -2.56, 4, 0.2],
    [-8.3, -3.66, 5, 0.28], [-7.72, -2.32, 4, 0.22], [-7.12, -3.2, 3, 0.14],
  ];
  const sparkSpots = [];
  let iceN = 0;
  for (const [cx, cz, n, sp] of clusters) {
    for (let i = 0; i < n; i++) {
      const x = clampN(cx + randRange(rng, -sp, sp), -8.55, -7.16);
      const z = clampN(cz + randRange(rng, -sp, sp), -4.28, -2.1);
      const s = randRange(rng, 0.07, 0.115);
      iceCube(g, x, FY + 0.002, z, s, rng() * TAU, iceMat);
      iceN++;
      if (i === 0) sparkSpots.push([x, FY + s * 0.9 + 0.03, z, 0.16 + rng() * 0.1]);
    }
  }
  // a few cubes & sparkles on the open fish crate and on the work table
  iceCube(g, -7.66, FY + 1.075, -3.86, 0.075, 0.6, iceMat);
  iceCube(g, -7.53, FY + 1.09, -3.97, 0.07, 1.4, iceMat);
  iceCube(g, -7.72, 0.735, -4.78, 0.075, 0.4, iceMat);
  iceCube(g, -7.58, 0.735, -4.72, 0.07, 1.1, iceMat);
  sparkSpots.push([-7.62, FY + 1.2, -3.9, 0.22], [-7.7, 0.87, -4.77, 0.18], [-7.36, FY + 0.16, -2.62, 0.18], [-8.02, FY + 0.15, -2.92, 0.2], [-7.44, FY + 0.16, -3.44, 0.16]);
  const sparkles = sparkSpots.map(([x, y, z, s]) => {
    const sp = sparkSprite(g, x, y, z, s, 0.85);
    sp.userData = { s, ph: rng() * TAU, sp: 1.6 + rng() * 1.6 };
    return sp;
  });

  // -------------------------------------------------------------------------
  // Pale-gold light shafts (additive quads with gradient texture)
  // -------------------------------------------------------------------------
  const beamTex = canvasTexture(64, 256, (c, Wd, Hd) => {
    const g2 = c.createLinearGradient(0, 0, 0, Hd);
    g2.addColorStop(0.0, 'rgba(255,244,206,0.0)');
    g2.addColorStop(0.08, 'rgba(255,242,200,0.9)');
    g2.addColorStop(0.55, 'rgba(255,232,175,0.44)');
    g2.addColorStop(1.0, 'rgba(255,228,165,0.0)');
    c.fillStyle = g2;
    c.fillRect(0, 0, Wd, Hd);
    c.globalCompositeOperation = 'destination-in';
    const gh = c.createLinearGradient(0, 0, Wd, 0);
    gh.addColorStop(0, 'rgba(0,0,0,0)');
    gh.addColorStop(0.24, 'rgba(0,0,0,0.95)');
    gh.addColorStop(0.76, 'rgba(0,0,0,0.95)');
    gh.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = gh;
    c.fillRect(0, 0, Wd, Hd);
  });
  const beamSkyMat = new THREE.MeshBasicMaterial({ map: beamTex, color: 0xffe7b4, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
  const beamClereMat = beamSkyMat.clone();
  beamClereMat.opacity = 0.19;
  function beamQuad(tl, tr, br, bl, mat) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([...tl, ...tr, ...br, ...bl]), 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 1, 1, 1, 1, 0, 0, 0]), 2));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    const m = new THREE.Mesh(geo, mat);
    m.renderOrder = 5;
    m.frustumCulled = false;
    g.add(m);
    return m;
  }
  // three shafts dropping from the roof skylight into the aisle
  for (const zc of [-2.85, -2.15, -1.35]) {
    beamQuad(
      [-7.96, 3.5, zc - 0.2], [-7.68, 3.5, zc + 0.2],
      [-7.98, 0.07, zc - 1.3], [-8.34, 0.07, zc - 1.88], beamSkyMat
    );
  }
  // one shaft from the clerestory strip above the door
  beamQuad(
    [-6.98, 2.78, -3.95], [-6.98, 2.78, -3.35],
    [-8.05, 0.08, -3.68], [-8.16, 0.08, -4.34], beamClereMat
  );

  // -------------------------------------------------------------------------
  // Drifting dust motes inside the shafts
  // -------------------------------------------------------------------------
  const N_DUST = 84;
  const dustBase = new Float32Array(N_DUST * 3);
  const dustPh = new Float32Array(N_DUST);
  const dustPos = new Float32Array(N_DUST * 3);
  for (let i = 0; i < N_DUST; i++) {
    const inUpper = i % 3 === 0;
    const x = inUpper ? randRange(rng, -9.2, -8.1) : randRange(rng, -8.45, -7.2);
    const y = inUpper ? randRange(rng, 1.3, 3.3) : randRange(rng, 0.25, 2.9);
    const z = inUpper ? randRange(rng, -4.0, -1.2) : randRange(rng, -4.45, -1.75);
    dustBase[i * 3] = x; dustBase[i * 3 + 1] = y; dustBase[i * 3 + 2] = z;
    dustPh[i] = rng() * TAU;
    dustPos[i * 3] = x; dustPos[i * 3 + 1] = y; dustPos[i * 3 + 2] = z;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    map: dotTex(), color: 0xfff0c6, size: 0.046, transparent: true, opacity: 0.8,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, toneMapped: false,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.frustumCulled = false;
  dust.renderOrder = 6;
  g.add(dust);

  // -------------------------------------------------------------------------
  // Caustic / water-reflection shimmer on upper back & side walls
  // -------------------------------------------------------------------------
  function makeCausticTex(seed) {
    return canvasTexture(256, 256, (c, Wd, Hd) => {
      const r = mulberry32(seed);
      c.clearRect(0, 0, Wd, Hd);
      c.lineCap = 'round';
      const strokes = [];
      for (let i = 0; i < 15; i++) {
        strokes.push({ y0: r() * Hd, amp: 9 + r() * 20, ph: r() * TAU, k: 1 + Math.floor(r() * 2), w: 3 + r() * 7, a: 0.1 + r() * 0.22 });
      }
      for (const off of [-Wd, 0, Wd]) {
        for (const s of strokes) {
          c.strokeStyle = `rgba(214,250,246,${s.a})`;
          c.lineWidth = s.w;
          c.beginPath();
          for (let x = 0; x <= Wd; x += 8) {
            const t = (x / Wd) * TAU * s.k + s.ph;
            const y = s.y0 + Math.sin(t) * s.amp + Math.sin(t * 2.3 + 1) * s.amp * 0.35;
            if (x === 0) c.moveTo(off + x, y); else c.lineTo(off + x, y);
          }
          c.stroke();
        }
        // short vertical cross ripples for a caustic net feel
        for (let i = 0; i < 12; i++) {
          const x0 = r() * Wd, y0 = r() * Hd, len = 26 + r() * 44;
          c.strokeStyle = `rgba(190,244,240,${0.08 + r() * 0.14})`;
          c.lineWidth = 2.5 + r() * 3.5;
          c.beginPath();
          c.moveTo(off + x0, y0);
          c.quadraticCurveTo(off + x0 + 10, y0 + len * 0.5, off + x0 - 4, y0 + len);
          c.stroke();
        }
      }
    }, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  }
  const cTex1 = makeCausticTex(31);
  cTex1.repeat.set(2.4, 0.9);
  const cTex2 = makeCausticTex(47);
  cTex2.repeat.set(1.9, 0.6);
  const cMat1 = new THREE.MeshBasicMaterial({ map: cTex1, color: 0xcdf4ee, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const cMat2 = new THREE.MeshBasicMaterial({ map: cTex2, color: 0xcdf4ee, transparent: true, opacity: 0.19, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
  const mkCaustic = (w, h, x, y, z, ry, mat) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.renderOrder = 4;
    g.add(m);
    return m;
  };
  mkCaustic(5.5, 1.7, IX0 + 0.085, 2.4, -3.65, PI / 2, cMat1);   // upper back wall
  mkCaustic(3.9, 1.15, -10.05, 2.58, IZ0 + 0.05, 0, cMat2);     // far wall upper band
  mkCaustic(3.6, 0.72, -9.7, 2.98, IZ1 - 0.085, PI, cMat2);     // near wall above chalkboard

  // -------------------------------------------------------------------------
  // Per-frame animation
  // -------------------------------------------------------------------------
  onUpdate((t) => {
    beamSkyMat.opacity = 0.22 + 0.055 * Math.sin(t * 0.55);
    beamClereMat.opacity = 0.17 + 0.045 * Math.sin(t * 0.47 + 1.3);
    // dust drift
    const arr = dustGeo.attributes.position.array;
    for (let i = 0; i < N_DUST; i++) {
      const ph = dustPh[i];
      arr[i * 3] = dustBase[i * 3] + Math.sin(t * 0.24 + ph * 1.7) * 0.13;
      arr[i * 3 + 1] = dustBase[i * 3 + 1] + Math.sin(t * 0.33 + ph) * 0.2;
      arr[i * 3 + 2] = dustBase[i * 3 + 2] + Math.cos(t * 0.21 + ph) * 0.14;
    }
    dustGeo.attributes.position.needsUpdate = true;
    dustMat.opacity = 0.66 + 0.14 * Math.sin(t * 0.6);
    // caustic shimmer
    cTex1.offset.set(t * 0.026, Math.sin(t * 0.35) * 0.05 + t * 0.008);
    cTex2.offset.set(-t * 0.022, Math.cos(t * 0.3) * 0.05);
    cMat1.opacity = 0.2 + 0.07 * Math.sin(t * 0.7);
    cMat2.opacity = 0.15 + 0.055 * Math.sin(t * 0.6 + 1.1);
    // puddle breathing
    for (const p of puddles) p.mat.opacity = p.op * (0.93 + 0.07 * Math.sin(t * 0.9 + p.op * 10));
    film.material.opacity = 0.17 + 0.05 * Math.sin(t * 0.8 + 0.4);
    // ice glints
    for (const sp of sparkles) {
      const u = sp.userData;
      const k = Math.abs(Math.sin(t * u.sp + u.ph));
      sp.material.opacity = 0.12 + 0.85 * k * k;
      const sc = u.s * (0.65 + 0.55 * k);
      sp.scale.set(sc, sc, 1);
    }
  });

  return { light, iceN };
}
