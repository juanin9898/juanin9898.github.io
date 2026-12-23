// Mooring ropes: static helix coils around bollard waists + live catenary spans
// whose geometry is rewritten in place every frame as the boats bob.
import * as THREE from 'three';
import { COLORS, BOLLARD } from '../core/constants.js';
import { toon, toonRamp, clamp, lerp, TAU } from '../core/utils.js';

const _ropePale = new THREE.Color(COLORS.rope);
const _ropeWet = new THREE.Color(COLORS.ropeWet);
const _ropeDark = new THREE.Color(COLORS.ropeDark);

// Shared twisted-rope material (vertex colours carry the strand shading).
let _ropeMat = null;
export function ropeMaterial() {
  if (!_ropeMat) {
    _ropeMat = new THREE.MeshToonMaterial({
      color: 0xffffff,
      vertexColors: true,
      gradientMap: toonRamp(),
    });
  }
  return _ropeMat;
}

// Static coil mesh wrapped around a bollard waist (bollard = {x,y,z}).
const _wrapMat = toon(0xe6804c);
export function makeBollardWrap(bollard, opts = {}) {
  const ropeR = opts.ropeR ?? 0.046;
  const R = BOLLARD.wrapRadius + 0.02;
  const turns = opts.turns ?? 3.25;
  const cy = bollard.y + BOLLARD.wrapY;
  const start = opts.startAngle ?? 0.6;
  const halfH = opts.halfH ?? 0.12;
  const pts = [];
  const N = 44;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const a = start + u * turns * TAU;
    const y = cy - halfH + u * halfH * 2 + 0.008 * Math.sin(u * 9.0);
    const r = R + 0.006 * Math.sin(u * 22.0);
    pts.push(new THREE.Vector3(bollard.x + Math.cos(a) * r, y, bollard.z + Math.sin(a) * r));
  }
  const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);
  const geo = new THREE.TubeGeometry(curve, 36, ropeR, 5, false);
  // bake subtle strand stripes into vertex colours along the tube
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    const s = 0.5 + 0.5 * Math.sin(u * turns * TAU * 3.0 + v * Math.PI * 2.0);
    c.copy(_ropePale).lerp(_ropeWet, 0.35 + 0.45 * s);
    c.multiplyScalar(0.94 + 0.08 * s);
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mesh = new THREE.Mesh(geo, ropeMaterial());
  mesh.position.set(0, 0, 0);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = 'bollard-wrap';
  // a small knot / tucked tail on top of the coil
  const tailGeo = new THREE.TorusGeometry(ropeR * 1.05, ropeR * 0.9, 4, 8);
  const knot = new THREE.Mesh(tailGeo, _wrapMat);
  knot.position.set(bollard.x + Math.cos(start + turns * TAU) * R, cy + halfH + 0.01, bollard.z + Math.sin(start + turns * TAU) * R);
  knot.rotation.x = Math.PI / 2;
  knot.castShadow = true;
  mesh.add(knot);
  knot.position.sub(mesh.position);
  return mesh;
}

// A thick mooring rope span with a live-updated mesh.
// Segments: 15 rings * 7 radial sides -> ~200 tris per rope, rewritten in place.
export class DynamicRope {
  constructor(opts = {}) {
    this.N = opts.segments ?? 15;
    this.R = opts.radial ?? 7;
    this.radius = opts.radius ?? 0.05;
    this.twist = opts.twist ?? 1.3;
    const rings = this.N + 1;
    const row = this.R + 1;
    const verts = rings * row;
    this.pos = new Float32Array(verts * 3);
    this.nrm = new Float32Array(verts * 3);
    this.col = new Float32Array(verts * 3);
    this._posAttr = new THREE.BufferAttribute(this.pos, 3);
    this._nrmAttr = new THREE.BufferAttribute(this.nrm, 3);
    this._posAttr.setUsage(THREE.DynamicDrawUsage);
    this._nrmAttr.setUsage(THREE.DynamicDrawUsage);
    // strand colours (static)
    const c = new THREE.Color();
    for (let i = 0; i < rings; i++) {
      for (let j = 0; j <= this.R; j++) {
        const a = (j / this.R) * TAU;
        const ph = 2 * a + i * this.twist + 0.7;
        const s = 0.5 + 0.5 * Math.sin(ph);
        c.copy(_ropePale).lerp(_ropeWet, 0.3 + 0.55 * s);
        if (s < 0.22) c.lerp(_ropeDark, 0.3);
        c.multiplyScalar(0.9 + 0.14 * s);
        const k = (i * row + j) * 3;
        this.col[k] = c.r;
        this.col[k + 1] = c.g;
        this.col[k + 2] = c.b;
      }
    }
    const idx = [];
    for (let i = 0; i < this.N; i++) {
      for (let j = 0; j < this.R; j++) {
        const a = i * row + j;
        const b = (i + 1) * row + j;
        const d = i * row + j + 1;
        const cc = (i + 1) * row + j + 1;
        idx.push(a, d, b, b, d, cc);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', this._posAttr);
    geo.setAttribute('normal', this._nrmAttr);
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    geo.setIndex(idx);
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 15);
    this.geometry = geo;
    this.mesh = new THREE.Mesh(geo, ropeMaterial());
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.name = opts.name ?? 'mooring-rope';
    this.pts = [];
    for (let i = 0; i < rings; i++) this.pts.push(new THREE.Vector3());
    this._T = new THREE.Vector3();
    this._B = new THREE.Vector3();
    this._Nn = new THREE.Vector3();
    this._up = new THREE.Vector3(0, 1, 0);
    this._alt = new THREE.Vector3(1, 0, 0);
    this._tmp = new THREE.Vector3();
  }

  // Fill centerline points from A to B with parabolic sag (+ slight lateral belly).
  setSpan(A, B, sag, belly = 0, endLift = 0) {
    const N = this.N;
    const dx = B.x - A.x;
    const dz = B.z - A.z;
    const hl = Math.hypot(dx, dz) || 1;
    const nx = -dz / hl;
    const nz = dx / hl;
    for (let i = 0; i <= N; i++) {
      const u = i / N;
      const p = this.pts[i];
      const k = 4 * u * (1 - u);
      p.x = lerp(A.x, B.x, u) + nx * belly * k;
      p.z = lerp(A.z, B.z, u) + nz * belly * k;
      p.y = lerp(A.y, B.y, u) - sag * k + endLift * k * k;
    }
    this._write();
  }

  setPoints(pts) {
    const N = this.N;
    for (let i = 0; i <= N; i++) {
      const src = pts[Math.min(i, pts.length - 1)];
      this.pts[i].copy(src);
    }
    this._write();
  }

  _write() {
    const { N, R, radius, pts, pos, nrm, _T: T, _B: Bv, _Nn: Nn, _up: up, _alt: alt } = this;
    const row = R + 1;
    for (let i = 0; i <= N; i++) {
      const p = pts[i];
      const p0 = pts[Math.max(0, i - 1)];
      const p1 = pts[Math.min(N, i + 1)];
      T.subVectors(p1, p0);
      if (T.lengthSq() < 1e-9) T.set(0, 0, 1);
      T.normalize();
      const ref = Math.abs(T.y) > 0.93 ? alt : up;
      Bv.crossVectors(T, ref);
      if (Bv.lengthSq() < 1e-6) Bv.set(1, 0, 0);
      Bv.normalize();
      Nn.crossVectors(Bv, T).normalize();
      for (let j = 0; j <= R; j++) {
        const a = (j / R) * TAU;
        const cs = Math.cos(a);
        const sn = Math.sin(a);
        const nx = Nn.x * cs + Bv.x * sn;
        const ny = Nn.y * cs + Bv.y * sn;
        const nz = Nn.z * cs + Bv.z * sn;
        const rad = radius * (1 + 0.1 * Math.cos(2 * a + i * this.twist));
        const k = (i * row + j) * 3;
        pos[k] = p.x + nx * rad;
        pos[k + 1] = p.y + ny * rad;
        pos[k + 2] = p.z + nz * rad;
        nrm[k] = nx;
        nrm[k + 1] = ny;
        nrm[k + 2] = nz;
      }
    }
    this._posAttr.needsUpdate = true;
    this._nrmAttr.needsUpdate = true;
  }
}

// World-space anchor on a bollard waist facing a target point.
export function bollardRopePoint(bollard, toward, out = new THREE.Vector3()) {
  const dx = toward.x - bollard.x;
  const dz = toward.z - bollard.z;
  const l = Math.hypot(dx, dz) || 1;
  const r = BOLLARD.wrapRadius + 0.085;
  return out.set(bollard.x + (dx / l) * r, bollard.y + BOLLARD.wrapY, bollard.z + (dz / l) * r);
}

// A loose, slowly swaying rope end draped from a spare bollard over the quay edge into the water.
export class LooseRope {
  constructor(bollard, edgeX, opts = {}) {
    this.N = opts.segments ?? 28;
    this.rope = new DynamicRope({ segments: this.N, radial: 7, radius: opts.radius ?? 0.044, twist: 1.1, name: 'loose-rope' });
    this.bollard = bollard;
    this.edgeX = edgeX; // world x of the quay wall face (water is toward +X)
    this.base = [];
    this._buildBase();
  }
  _buildBase() {
    const b = this.bollard;
    const cy = b.y + BOLLARD.wrapY;
    const ex = this.edgeX;
    const z0 = b.z;
    // start at the coil on the boat-facing side, loop across the quay top, over the edge and down the wall
    const raw = [
      [b.x + 0.2, cy, z0 + 0.02],
      [b.x + 0.3, b.y + 0.08, z0 + 0.06],
      [b.x + 0.46, b.y + 0.035, z0 + 0.12],
      [ex - 0.12, b.y + 0.035, z0 + 0.2],
      [ex - 0.02, b.y + 0.03, z0 + 0.24],
      [ex + 0.04, b.y - 0.08, z0 + 0.26],
      [ex + 0.05, b.y - 0.32, z0 + 0.3],
      [ex + 0.04, b.y - 0.62, z0 + 0.36],
      [ex + 0.06, b.y - 0.92, z0 + 0.44],
      [ex + 0.12, -1.02, z0 + 0.52],
      [ex + 0.26, -1.12, z0 + 0.6],
      [ex + 0.4, -1.2, z0 + 0.66],
    ];
    // resample to N+1 points with Catmull-Rom
    const curve = new THREE.CatmullRomCurve3(raw.map((p) => new THREE.Vector3(p[0], p[1], p[2])), false, 'catmullrom', 0.5);
    this.base = curve.getSpacedPoints(this.N);
    this.droopY = Math.min(...this.base.map((p) => p.y));
  }
  update(t) {
    const pts = this.rope.pts;
    for (let i = 0; i <= this.N; i++) {
      const b = this.base[i];
      const u = i / this.N;
      // the underwater tail drifts and bobs with the harbor swell; upper part stays on the quay
      const w = Math.pow(clamp((u - 0.45) / 0.55, 0, 1), 1.6);
      const swayZ = Math.sin(t * 0.85 + u * 2.4) * 0.075 * w;
      const lift = Math.sin(t * 1.25 + u * 1.5) * 0.045 * w;
      const driftX = Math.sin(t * 0.62 + 0.8) * 0.05 * w;
      pts[i].set(b.x + driftX, b.y + lift + Math.sin(t * 0.45 + u * 5.0) * 0.01 * w, b.z + swayZ);
    }
    this.rope._write();
  }
}
