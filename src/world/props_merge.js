// 潮見港 · tiny geometry merge helper (batches many small prop parts into one mesh per material)
import * as THREE from 'three';
import { addEdges } from '../core/utils.js';

/**
 * Merge parts into a single non-indexed BufferGeometry with position / normal / uv.
 * parts: [{ geo, pos?:[x,y,z], rot?:[x,y,z], scale?:[x,y,z]|number }]
 */
export function mergeParts(parts) {
  const prepared = [];
  let total = 0;
  for (const p of parts) {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    if (p.pos || p.rot || p.scale) {
      const sc = p.scale == null ? new THREE.Vector3(1, 1, 1) : Array.isArray(p.scale) ? new THREE.Vector3(p.scale[0], p.scale[1], p.scale[2]) : new THREE.Vector3(p.scale, p.scale, p.scale);
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(...(p.pos || [0, 0, 0])),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...(p.rot || [0, 0, 0]))),
        sc
      );
      g.applyMatrix4(m);
    }
    prepared.push(g);
    total += g.attributes.position.count;
  }
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const uv = new Float32Array(total * 2);
  let o = 0;
  for (const g of prepared) {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array, o * 3);
    if (g.attributes.normal) nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    o += n;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

/** Collects parts under material keys and emits one batched THREE.Mesh per key. */
export class PartBatch {
  constructor() {
    this.groups = new Map();
  }
  add(key, geo, pos, rot, scale) {
    let arr = this.groups.get(key);
    if (!arr) {
      arr = [];
      this.groups.set(key, arr);
    }
    arr.push({ geo, pos, rot, scale });
    return this;
  }
  /**
   * @param {Object} mats  key -> Material
   * @param {Object} opts  { edges: { key: edgeOpts | false, default: edgeOpts | false } }
   */
  build(mats, opts = {}) {
    const meshes = [];
    for (const [key, parts] of this.groups) {
      if (!mats[key]) continue;
      const geo = mergeParts(parts);
      const mesh = new THREE.Mesh(geo, mats[key]);
      mesh.name = opts.name ? `${opts.name}-${key}` : key;
      mesh.castShadow = opts.cast !== false;
      mesh.receiveShadow = opts.receive !== false;
      const e = opts.edges ? (key in opts.edges ? opts.edges[key] : opts.edges.default) : null;
      if (e) addEdges(mesh, e);
      meshes.push(mesh);
    }
    return meshes;
  }
}
