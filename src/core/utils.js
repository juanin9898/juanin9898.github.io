import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { COLORS } from './constants.js';

// ---------------------------------------------------------------------------
// Animation registry: every module can register per-frame callbacks.
// ---------------------------------------------------------------------------
const updaters = [];

export function onUpdate(fn) {
  updaters.push(fn);
  return fn;
}

export function runUpdates(t, dt) {
  for (let i = 0; i < updaters.length; i++) updaters[i](t, dt);
}

// ---------------------------------------------------------------------------
// Deterministic RNG helpers
// ---------------------------------------------------------------------------
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randRange(rng, a, b) {
  return a + (b - a) * rng();
}

export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

export const TAU = Math.PI * 2;

export function smoothstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// ---------------------------------------------------------------------------
// Toon ramp & material factories
// ---------------------------------------------------------------------------
let _ramp = null;
export function toonRamp() {
  if (_ramp) return _ramp;
  // 4 very gentle value steps -> low-contrast, bright anime cel shading.
  const data = new Uint8Array([150, 196, 228, 255]);
  const tex = new THREE.DataTexture(data, data.length, 1, THREE.RedFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  _ramp = tex;
  return tex;
}

const _toonCache = new Map();
export function toon(color, opts = {}) {
  const cacheable = !opts.map && !opts.alphaMap && !opts.emissiveMap && !opts.gradientMap;
  const key = cacheable ? `${color}|${JSON.stringify(opts)}` : null;
  if (key && _toonCache.has(key)) return _toonCache.get(key);
  const mat = new THREE.MeshToonMaterial({
    color,
    gradientMap: toonRamp(),
    ...opts,
  });
  if (key) _toonCache.set(key, mat);
  return mat;
}

const _flatCache = new Map();
export function flat(color, opts = {}) {
  const cacheable = !opts.map && !opts.alphaMap;
  const key = cacheable ? `${color}|${JSON.stringify(opts)}` : null;
  if (key && _flatCache.has(key)) return _flatCache.get(key);
  const mat = new THREE.MeshBasicMaterial({ color, ...opts });
  if (key) _flatCache.set(key, mat);
  return mat;
}

const _stdCache = new Map();
export function metal(color, opts = {}) {
  const key = `${color}|${JSON.stringify(opts)}`;
  if (_stdCache.has(key)) return _stdCache.get(key);
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.34,
    metalness: 0.62,
    ...opts,
  });
  _stdCache.set(key, mat);
  return mat;
}

export function glass(color = COLORS.glass, opacity = 0.28, opts = {}) {
  return new THREE.MeshPhysicalMaterial({
    color,
    transparent: true,
    opacity,
    roughness: 0.06,
    metalness: 0.0,
    reflectivity: 0.9,
    clearcoat: 0.8,
    clearcoatRoughness: 0.08,
    side: THREE.DoubleSide,
    depthWrite: false,
    ...opts,
  });
}

export function emissive(color, intensity = 1.0, opts = {}) {
  return new THREE.MeshBasicMaterial({
    color: new THREE.Color(color).multiplyScalar(intensity),
    toneMapped: false,
    ...opts,
  });
}

// ---------------------------------------------------------------------------
// Ink / outline helpers
// ---------------------------------------------------------------------------
const _edgeMatCache = new Map();
export function edgeMaterial(color = COLORS.ink, opacity = 0.62) {
  const key = `${color}|${opacity}`;
  if (!_edgeMatCache.has(key)) {
    _edgeMatCache.set(
      key,
      new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity, toneMapped: false })
    );
  }
  return _edgeMatCache.get(key);
}

/**
 * Attach crisp ink edges to a mesh (or every mesh under a group).
 * opts: { threshold=32, color=COLORS.ink, opacity=0.6 }
 * For a Group, returns the group.
 */
export function addEdges(object, opts = {}) {
  const { threshold = 32, color = COLORS.ink, opacity = 0.6 } = typeof opts === 'number' ? { opacity: opts } : opts;
  const visit = (obj) => {
    if (obj.isMesh && !obj.userData.noEdge && !(obj instanceof THREE.LineSegments)) {
      if (!obj.userData._hasEdge) {
        const eg = new THREE.EdgesGeometry(obj.geometry, threshold);
        if (eg.attributes.position && eg.attributes.position.count > 0) {
          const lines = new THREE.LineSegments(eg, edgeMaterial(color, opacity));
          lines.userData.isEdgeLine = true;
          lines.raycast = () => {};
          lines.renderOrder = (obj.renderOrder || 0) + 1;
          obj.add(lines);
          obj.userData._hasEdge = true;
        }
      }
    } else if (obj.children && !obj.isMesh) {
      for (const c of obj.children) visit(c);
    }
    return obj;
  };
  if (object.isMesh) {
    visit(object);
    return object;
  }
  for (const c of object.children.slice()) {
    if (!c.isMesh) visit(c);
    else visit(c);
  }
  return object;
}

/**
 * Inverted-hull silhouette outline for smooth curved objects (hulls, tubes, spheres).
 * Adds a back-face dark shell as a child, slightly inflated.
 */
const _hullMatCache = new Map();
export function outlineHull(mesh, opts = {}) {
  const { scale = 1.028, color = COLORS.ink, thickness = null, opacity = 1 } = opts;
  const key = `${color}|${opacity}`;
  if (!_hullMatCache.has(key)) {
    _hullMatCache.set(
      key,
      new THREE.MeshBasicMaterial({ color, side: THREE.BackSide, transparent: opacity < 1, opacity, toneMapped: false })
    );
  }
  const shell = new THREE.Mesh(mesh.geometry, _hullMatCache.get(key));
  shell.name = 'ink-hull';
  shell.raycast = () => {};
  shell.userData.isOutlineHull = true;
  shell.castShadow = false;
  shell.receiveShadow = false;
  if (thickness != null && mesh.geometry && mesh.geometry.boundingSphere) {
    const r = mesh.geometry.boundingSphere.radius || 1;
    const s = 1 + thickness / r;
    shell.scale.setScalar(s);
  } else {
    shell.scale.setScalar(scale);
  }
  mesh.add(shell);
  return mesh;
}

export function setShadows(obj, cast = true, receive = true) {
  obj.traverse((o) => {
    if (o.isMesh && !o.userData.isOutlineHull) {
      if (o.userData.noShadow !== true) {
        if (cast) o.castShadow = true;
        if (receive) o.receiveShadow = true;
      }
    }
  });
  return obj;
}

// ---------------------------------------------------------------------------
// Mesh primitives. All accept opts: { pos:[x,y,z], rot:[x,y,z], scale, parent, edge, edgeColor, edgeOpacity, edgeThreshold, cast, receive, name }
// ---------------------------------------------------------------------------
function applyOpts(mesh, opts = {}) {
  if (opts.pos) mesh.position.set(opts.pos[0], opts.pos[1], opts.pos[2]);
  else if (opts.position) mesh.position.copy(opts.position);
  if (opts.rot) mesh.rotation.set(opts.rot[0], opts.rot[1], opts.rot[2], opts.order || 'XYZ');
  if (opts.rotation) mesh.rotation.copy(opts.rotation);
  if (opts.scale != null) {
    if (Array.isArray(opts.scale)) mesh.scale.set(opts.scale[0], opts.scale[1], opts.scale[2]);
    else mesh.scale.setScalar(opts.scale);
  }
  if (opts.name) mesh.name = opts.name;
  mesh.castShadow = opts.cast === true;
  mesh.receiveShadow = opts.receive !== false;
  if (opts.parent) opts.parent.add(mesh);
  if (opts.edge) {
    const e = typeof opts.edge === 'object' ? opts.edge : {};
    addEdges(mesh, {
      threshold: opts.edgeThreshold ?? e.threshold ?? 32,
      color: opts.edgeColor ?? e.color ?? COLORS.ink,
      opacity: opts.edgeOpacity ?? e.opacity ?? 0.58,
    });
  }
  return mesh;
}

export function box(w, h, d, mat, opts = {}) {
  const geo = new THREE.BoxGeometry(w, h, d);
  return applyOpts(new THREE.Mesh(geo, mat), opts);
}

/** Rounded box: w,h,d + opts.radius (default 0.06), opts.segments (default 3). */
export function rbox(w, h, d, mat, opts = {}) {
  const r = Math.min(opts.radius ?? 0.06, w / 2.001, h / 2.001, d / 2.001);
  const geo = new RoundedBoxGeometry(w, h, d, opts.radiusSegments ?? 3, r);
  return applyOpts(new THREE.Mesh(geo, mat), opts);
}

export function cyl(rTop, rBot, h, mat, opts = {}) {
  const seg = opts.segments ?? 16;
  const geo = new THREE.CylinderGeometry(rTop, rBot, h, seg, opts.heightSegments ?? 1, opts.openEnded ?? false);
  const m = applyOpts(new THREE.Mesh(geo, mat), opts);
  if (opts.edge === true) {
    // EdgesGeometry on cylinder yields many side lines; use mild threshold unless requested.
    const lines = m.children.find((c) => c.userData && c.userData.isEdgeLine);
    if (lines) lines.visible = opts.edgeSides !== false;
  }
  return m;
}

export function sphere(r, mat, opts = {}) {
  const geo = new THREE.SphereGeometry(r, opts.ws ?? 18, opts.hs ?? 12);
  return applyOpts(new THREE.Mesh(geo, mat), opts);
}

export function ico(r, mat, opts = {}) {
  const geo = new THREE.IcosahedronGeometry(r, opts.detail ?? 1);
  return applyOpts(new THREE.Mesh(geo, mat), opts);
}

export function torus(R, r, mat, opts = {}) {
  const geo = new THREE.TorusGeometry(R, r, opts.rs ?? 8, opts.ts ?? 24, opts.arc ?? TAU);
  return applyOpts(new THREE.Mesh(geo, mat), opts);
}

export function plane(w, h, mat, opts = {}) {
  const geo = new THREE.PlaneGeometry(w, h, opts.wSeg ?? 1, opts.hSeg ?? 1);
  const m = applyOpts(new THREE.Mesh(geo, mat), opts);
  m.castShadow = false;
  return m;
}

export function cone(r, h, mat, opts = {}) {
  const geo = new THREE.ConeGeometry(r, h, opts.segments ?? 16, 1, opts.openEnded ?? false);
  return applyOpts(new THREE.Mesh(geo, mat), opts);
}

export function lathe(profilePts, mat, opts = {}) {
  const pts = profilePts.map((p) => new THREE.Vector2(p[0], p[1]));
  const geo = new THREE.LatheGeometry(pts, opts.segments ?? 18);
  return applyOpts(new THREE.Mesh(geo, mat), opts);
}

export function extrude(shape, depth, mat, opts = {}) {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: opts.bevel !== false,
    bevelThickness: opts.bevelThickness ?? 0.03,
    bevelSize: opts.bevelSize ?? 0.03,
    bevelSegments: opts.bevelSegments ?? 2,
    curveSegments: opts.curveSegments ?? 10,
  });
  return applyOpts(new THREE.Mesh(geo, mat), opts);
}

// ---------------------------------------------------------------------------
// Shape helpers
// ---------------------------------------------------------------------------
export function roundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  r = Math.min(r, w / 2, h / 2);
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

export function roundedRect2D(ctx, x, y, w, h, r) {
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

export function shapeFromXZ(points) {
  const s = new THREE.Shape();
  points.forEach((p, i) => {
    // Shape lives in XY, then rotateX(-PI/2) maps shape Y -> world -Z.
    if (i === 0) s.moveTo(p[0], -p[1]);
    else s.lineTo(p[0], -p[1]);
  });
  s.closePath();
  return s;
}

// ---------------------------------------------------------------------------
// Canvas textures & text
// ---------------------------------------------------------------------------
export const FONT_JP = '"Hiragino Maru Gothic ProN", "Hiragino Sans", "Yu Gothic", "Noto Sans JP", "PingFang SC", "Microsoft YaHei", sans-serif';
export const FONT_SERIF = '"Hiragino Mincho ProN", "Yu Mincho", "Songti SC", "SimSun", serif';
export const FONT_HAND = '"Klee", "Hiragino Maru Gothic ProN", "Bradley Hand", "Comic Sans MS", cursive';
export const FONT_LATIN = '"Avenir Next", "Futura", "Helvetica Neue", Arial, sans-serif';

export function canvasTexture(width, height, draw, opts = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  draw(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = opts.anisotropy ?? 8;
  tex.wrapS = opts.wrapS ?? THREE.ClampToEdgeWrapping;
  tex.wrapT = opts.wrapT ?? THREE.ClampToEdgeWrapping;
  if (opts.repeat) tex.repeat.set(opts.repeat[0], opts.repeat[1]);
  if (opts.offset) tex.offset.set(opts.offset[0], opts.offset[1]);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Quick text plate. All text drawn onto a canvas and shown on a plane.
 * opts: { width, height, bg, color, fontSize, font, weight, border, borderWidth, radius, pad, sub, subSize, subColor, transparent, align, lineHeight, vertical, textureOnly }
 */
export function textPlate(text, opts = {}) {
  const W = opts.texW ?? 768;
  const H = opts.texH ?? 256;
  const bg = opts.bg ?? '#f6f4e8';
  const color = opts.color ?? '#21495a';
  const fontSize = opts.fontSize ?? Math.floor(H * 0.46);
  const font = opts.font ?? FONT_JP;
  const weight = opts.weight ?? 800;
  const sub = opts.sub ?? null;
  const subSize = opts.subSize ?? Math.floor(fontSize * 0.36);
  const radius = opts.radius ?? 22;
  const border = opts.border ?? null;
  const borderWidth = opts.borderWidth ?? 10;
  const transparent = opts.transparent ?? false;

  const tex = canvasTexture(W, H, (ctx) => {
    ctx.clearRect(0, 0, W, H);
    if (!transparent || bg) {
      roundedRect2D(ctx, 2, 2, W - 4, H - 4, radius);
      ctx.fillStyle = bg;
      ctx.fill();
    }
    if (border) {
      roundedRect2D(ctx, borderWidth / 2 + 2, borderWidth / 2 + 2, W - borderWidth - 4, H - borderWidth - 4, Math.max(2, radius - borderWidth / 2));
      ctx.strokeStyle = border;
      ctx.lineWidth = borderWidth;
      ctx.stroke();
    }
    ctx.textAlign = opts.align ?? 'center';
    ctx.textBaseline = 'middle';
    const cx = ctx.textAlign === 'left' ? (opts.padX ?? W * 0.08) : ctx.textAlign === 'right' ? W - (opts.padX ?? W * 0.08) : W / 2;
    if (opts.vertical) {
      const chars = Array.from(text);
      const step = H / (chars.length + (sub ? 0.6 : 0.25));
      const fs = Math.min(fontSize, step * 0.86);
      ctx.font = `${weight} ${fs}px ${font}`;
      ctx.fillStyle = color;
      chars.forEach((ch, i) => ctx.fillText(ch, W / 2, step * (i + 0.6)));
      if (sub) {
        ctx.font = `600 ${subSize}px ${font}`;
        ctx.fillStyle = opts.subColor ?? color;
        ctx.fillText(sub, W * 0.22, H * 0.8);
      }
    } else if (sub) {
      ctx.font = `${weight} ${fontSize}px ${font}`;
      ctx.fillStyle = color;
      ctx.fillText(text, cx, H * 0.4);
      ctx.font = `${opts.subWeight ?? 700} ${subSize}px ${font}`;
      ctx.fillStyle = opts.subColor ?? color;
      ctx.fillText(sub, cx, H * 0.74);
    } else {
      ctx.font = `${weight} ${fontSize}px ${font}`;
      ctx.fillStyle = color;
      ctx.fillText(text, cx, H * 0.52);
    }
  });
  if (opts.textureOnly) return tex;

  const width = opts.width ?? 1;
  const height = opts.height ?? width * (H / W);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    alphaTest: transparent ? 0.02 : 0,
    toneMapped: false,
    side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    depthWrite: !transparent,
    ...(opts.matProps || {}),
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
  if (opts.pos) mesh.position.set(opts.pos[0], opts.pos[1], opts.pos[2]);
  if (opts.rot) mesh.rotation.set(opts.rot[0], opts.rot[1], opts.rot[2]);
  mesh.name = opts.name ?? `plate:${text}`;
  if (opts.parent) opts.parent.add(mesh);
  return mesh;
}

/** Utility: create a horizontal plane lying on the ground (rotated -PI/2 around X). */
export function groundPlane(w, d, mat, opts = {}) {
  const geo = new THREE.PlaneGeometry(w, d, opts.wSeg ?? 1, opts.hSeg ?? 1);
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = -Math.PI / 2;
  if (opts.pos) m.position.set(opts.pos[0], opts.pos[1], opts.pos[2]);
  if (opts.rotY) m.rotation.z = opts.rotY;
  m.receiveShadow = opts.receive !== false;
  m.castShadow = false;
  if (opts.name) m.name = opts.name;
  if (opts.parent) opts.parent.add(m);
  return m;
}

/** Textured plane helper. Side can be FrontSide default. */
export function texPlane(tex, w, h, opts = {}) {
  const mat =
    opts.mat ||
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: opts.transparent ?? true,
      alphaTest: opts.alphaTest ?? 0.01,
      side: opts.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
      toneMapped: opts.toneMapped ?? false,
      depthWrite: opts.depthWrite ?? !(opts.transparent ?? true),
      ...(opts.matProps || {}),
    });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  if (opts.pos) m.position.set(opts.pos[0], opts.pos[1], opts.pos[2]);
  if (opts.rot) m.rotation.set(opts.rot[0], opts.rot[1], opts.rot[2]);
  if (opts.name) m.name = opts.name;
  if (opts.parent) opts.parent.add(m);
  return m;
}

/** Group helper */
export function group(name = 'group', parent = null) {
  const g = new THREE.Group();
  g.name = name;
  if (parent) parent.add(g);
  return g;
}

/** Place a group at [x,y,z] and optionally rotate y. */
export function place(g, x, y, z, yaw = 0) {
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  return g;
}

// ---------------------------------------------------------------------------
// Misc geometry utilities
// ---------------------------------------------------------------------------
export function tube(points, radius, mat, opts = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => (p.isVector3 ? p : new THREE.Vector3(p[0], p[1], p[2]))));
  const geo = new THREE.TubeGeometry(curve, opts.segments ?? 24, radius, opts.radialSegments ?? 6, opts.closed ?? false);
  const m = new THREE.Mesh(geo, mat);
  if (opts.parent) opts.parent.add(m);
  m.castShadow = opts.cast ?? false;
  m.receiveShadow = opts.receive ?? false;
  if (opts.name) m.name = opts.name;
  return m;
}

export function quad(points, mat, opts = {}) {
  const geo = new THREE.BufferGeometry();
  const arr = new Float32Array(12);
  points.slice(0, 4).forEach((p, i) => {
    arr[i * 3] = p[0];
    arr[i * 3 + 1] = p[1];
    arr[i * 3 + 2] = p[2];
  });
  geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat);
  if (opts.parent) opts.parent.add(m);
  if (opts.name) m.name = opts.name;
  return m;
}

export function weldNormals(mesh) {
  if (mesh.geometry) mesh.geometry.computeVertexNormals();
  return mesh;
}

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;

/** Smooth damped sine helper for gentle motion. */
export function wobble(t, speed = 1, phase = 0) {
  return Math.sin(t * speed + phase);
}
