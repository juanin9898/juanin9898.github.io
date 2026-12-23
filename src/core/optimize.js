import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ---------------------------------------------------------------------------
// Static-batch optimizer.
// Collapses many small opaque static meshes and ink edge LineSegments into a
// handful of merged batches per material. Dynamic subtrees (passed via
// `isDynamic(obj, ctx)`) are left untouched. Material animations (opacity,
// color, map offset) continue to work because only geometry is merged.
// ---------------------------------------------------------------------------

function isMergeableMaterial(mat) {
  if (!mat || Array.isArray(mat) || mat.visible === false) return false;
  if (mat.isShaderMaterial) return false;
  if (mat.isRawShaderMaterial) return false;
  // Transparent / glass / additive details are merged too: batches are keyed by
  // material + renderOrder, so blending stays per-material and static glass
  // panes, ice cubes and droplets collapse into a single draw call each.
  return true;
}

function materialSignature(mat) {
  // Canonical value signature so identical materials created separately (new
  // MeshBasicMaterial / glass() / emissive() per object) can share a batch.
  const c = (col) => (col && col.isColor ? `${col.r.toFixed(4)},${col.g.toFixed(4)},${col.b.toFixed(4)}` : '');
  const parts = [
    mat.type,
    c(mat.color),
    c(mat.emissive),
    mat.emissiveIntensity ?? '',
    mat.opacity ?? '',
    mat.transparent ? 1 : 0,
    mat.side ?? '',
    mat.depthWrite ? 1 : 0,
    mat.depthTest ? 1 : 0,
    mat.blending ?? '',
    mat.alphaTest ?? '',
    mat.vertexColors ? 1 : 0,
    mat.toneMapped ? 1 : 0,
    mat.fog ? 1 : 0,
    mat.map ? mat.map.uuid : '',
    mat.alphaMap ? mat.alphaMap.uuid : '',
    mat.gradientMap ? mat.gradientMap.uuid : '',
    mat.roughness ?? '',
    mat.metalness ?? '',
    mat.flatShading ? 1 : 0,
    mat.wireframe ? 1 : 0,
    mat.premultipliedAlpha ? 1 : 0,
    mat.clearcoat ?? '',
    mat.transmission ?? '',
    mat.polygonOffset ? 1 : 0,
    mat.colorWrite === false ? 0 : 1,
  ];
  return parts.join('|');
}

function geometrySignature(geo) {
  const parts = [];
  const attrs = Object.keys(geo.attributes).sort();
  for (const k of attrs) {
    const a = geo.attributes[k];
    parts.push(`${k}:${a.itemSize}:${a.normalized ? 1 : 0}:${a.array.constructor.name}`);
  }
  return `${geo.index ? 'idx' : 'noidx'}|${parts.join(',')}`;
}

/**
 * @param {THREE.Object3D} root  root group to optimize (left in place)
 * @param {Object} opts
 *   - isDynamic: (obj, ctx) => boolean. Return true to keep that object's whole subtree dynamic.
 *   - skipObjects: Set/Object3D[] optional explicit extra roots to keep untouched.
 *   - mergeLines: default true
 *   - mergeMeshes: default true
 *   - keepEmptyGroups: default false (does not prune groups; cheap)
 *   - name: label for debug
 * @returns {{meshesBefore:number, meshesAfter:number, linesBefore:number, linesAfter:number, batches:number}}
 */
export function optimizeStatic(root, opts = {}) {
  const isDynamic = opts.isDynamic || (() => false);
  const mergeLines = opts.mergeLines !== false;
  const mergeMeshes = opts.mergeMeshes !== false;
  const extraSkip = new Set(opts.skipObjects || []);
  root.updateWorldMatrix(true, true);
  const rootInv = new THREE.Matrix4().copy(root.matrixWorld).invert();

  const meshCandidates = []; // {mesh, dynamic, safe}
  const lineCandidates = []; // {line}
  const stats = { meshesBefore: 0, meshesAfter: 0, linesBefore: 0, linesAfter: 0, batches: 0 };

  // A mesh is safe to remove if every child is either an ink edge line, or a
  // mesh which itself is a static mergeable candidate (recursively).
  function safeToRemove(mesh, dyn) {
    for (const c of mesh.children) {
      if (c.isLineSegments) {
        if (isDynamic(c, { root, parentDynamic: dyn })) return false;
        continue;
      }
      if (c.isMesh && !c.isInstancedMesh && !c.isSkinnedMesh) {
        if (isDynamic(c, { root, parentDynamic: dyn })) return false;
        if (!isMergeableMaterial(c.material) || c.userData.noMerge) return false;
        if (!safeToRemove(c, dyn)) return false;
        continue;
      }
      if (c.isLight || c.isSprite || c.isPoints) return false;
      if (c.isGroup || c.isObject3D) {
        // A child group may hold dynamic items we cannot orphan; keep parent.
        return false;
      }
    }
    return true;
  }

  function visit(obj, dynamic) {
    if (extraSkip.has(obj)) return;
    const dyn = obj !== root && (dynamic || !!isDynamic(obj, { root, parentDynamic: dynamic }));
    if (dyn) {
      // A dynamic *group* (bobbing fender, swaying tree canopy, turning fan, …)
      // keeps its own transform animation, but its static children can still be
      // batched inside that group. Nested dynamic children are handled recursively.
      if (!obj.isMesh && !obj.isLine && !obj.isSprite && !obj.isPoints && !obj.isLight && obj.children && obj.children.length > 0) {
        try {
          optimizeStatic(obj, opts);
        } catch (e) {
          console.warn('[optimize] nested batch failed for', obj.name || '(unnamed)', e && e.message);
        }
      }
      return;
    }

    if (obj !== root) {
      if (obj.isLineSegments) {
        // Only merge camera-independent static ink lines; skip anything ShaderMaterial-based.
        if (obj.material && obj.material.isLineBasicMaterial) {
          lineCandidates.push({ line: obj });
        }
        return; // don't descend into line children
      }
      if (obj.isMesh) {
        const mat = obj.material;
        const ok =
          mergeMeshes &&
          !obj.isInstancedMesh &&
          !obj.isSkinnedMesh &&
          !obj.isBatchedMesh &&
          !obj.isReflector &&
          !obj.userData.noMerge &&
          !obj.userData.isReflector &&
          !(obj.morphTargetInfluences && obj.morphTargetInfluences.length) &&
          !(obj.geometry && obj.geometry.morphAttributes && Object.keys(obj.geometry.morphAttributes).length) &&
          isMergeableMaterial(mat) &&
          obj.visible !== false &&
          obj.geometry &&
          obj.geometry.attributes &&
          obj.geometry.attributes.position &&
          obj.onBeforeRender === THREE.Object3D.prototype.onBeforeRender;
        const safe = ok && safeToRemove(obj, false);
        meshCandidates.push({ mesh: obj, ok: ok && safe });
        // Still descend: static children under an unmerged static mesh can be merged safely.
      }
    }
    for (const c of obj.children.slice()) {
      if (c.isLineSegments && obj === root) {
        // handled by visit
      }
      visit(c, false);
    }
  }
  visit(root, false);

  stats.meshesBefore = meshCandidates.length;
  stats.linesBefore = lineCandidates.length;

  // ---------------- merge opaque static meshes ----------------
  const meshBatches = new Map();
  for (const c of meshCandidates) {
    if (!c.ok) continue;
    const m = c.mesh;
    const geo = m.geometry;
    if (m.matrixWorld.determinant() < 0) continue; // negative scale flips winding; leave as-is
    const sig = geometrySignature(geo);
    const key = [
      materialSignature(m.material),
      sig,
      m.castShadow ? 1 : 0,
      m.receiveShadow ? 1 : 0,
      m.renderOrder || 0,
      m.layers.mask,
    ].join('#');
    let b = meshBatches.get(key);
    if (!b) {
      b = { material: m.material, cast: m.castShadow, receive: m.receiveShadow, renderOrder: m.renderOrder || 0, layers: m.layers.mask, items: [] };
      meshBatches.set(key, b);
    }
    b.items.push(m);
  }

  const delta = new THREE.Matrix4();
  let mergedCount = 0;
  let keptCount = 0;
  for (const [, b] of meshBatches) {
    if (b.items.length < 2) {
      keptCount += b.items.length;
      continue;
    }
    const geos = [];
    for (const m of b.items) {
      delta.multiplyMatrices(rootInv, m.matrixWorld);
      const g = m.geometry.clone();
      // Strip unnecessary attributes only if absent handled by signature; apply transform.
      g.applyMatrix4(delta);
      // Drop groups so single-material merge is clean.
      if (g.clearGroups) g.clearGroups();
      geos.push(g);
    }
    let merged = null;
    try {
      merged = mergeGeometries(geos, false);
    } catch (e) {
      merged = null;
    }
    if (!merged) {
      for (const g of geos) g.dispose();
      keptCount += b.items.length;
      continue;
    }
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    const out = new THREE.Mesh(merged, b.material);
    out.castShadow = b.cast;
    out.receiveShadow = b.receive;
    out.renderOrder = b.renderOrder;
    out.layers.mask = b.layers;
    out.name = `${opts.name || 'opt'}-batch-${stats.batches}`;
    out.matrixAutoUpdate = false;
    out.updateMatrix();
    out.userData.isStaticBatch = true;
    out.raycast = () => {};
    root.add(out);
    stats.batches++;
    mergedCount += b.items.length;
    for (const m of b.items) {
      if (m.parent) m.parent.remove(m);
    }
    // Free clone sources; merged geometry is independent.
    for (const g of geos) g.dispose();
  }
  stats.meshesAfter = keptCount + stats.batches;

  // ---------------- merge static ink lines ----------------
  if (mergeLines) {
    const lineBatches = new Map();
    for (const c of lineCandidates) {
      const l = c.line;
      const geo = l.geometry;
      if (!geo || !geo.attributes || !geo.attributes.position) continue;
      const sig = geometrySignature(geo);
      const key = [materialSignature(l.material), sig, l.renderOrder || 0].join('#');
      let b = lineBatches.get(key);
      if (!b) {
        b = { material: l.material, renderOrder: l.renderOrder || 0, items: [] };
        lineBatches.set(key, b);
      }
      b.items.push(l);
    }
    let lineOut = 0;
    for (const [, b] of lineBatches) {
      if (b.items.length < 2) {
        keptCount += 0;
        lineOut += 1;
        continue;
      }
      const geos = [];
      for (const l of b.items) {
        delta.multiplyMatrices(rootInv, l.matrixWorld);
        const g = l.geometry.clone();
        g.applyMatrix4(delta);
        if (g.clearGroups) g.clearGroups();
        geos.push(g);
      }
      let merged = null;
      try {
        merged = mergeGeometries(geos, false);
      } catch (e) {
        merged = null;
      }
      if (!merged) {
        for (const g of geos) g.dispose();
        continue;
      }
      merged.computeBoundingSphere();
      const out = new THREE.LineSegments(merged, b.material);
      out.renderOrder = b.renderOrder;
      out.name = `${opts.name || 'opt'}-lines-${stats.batches}`;
      out.frustumCulled = true;
      out.raycast = () => {};
      out.userData.isStaticBatch = true;
      root.add(out);
      stats.batches++;
      for (const l of b.items) {
        if (l.parent) l.parent.remove(l);
      }
      for (const g of geos) g.dispose();
    }
    stats.linesAfter = lineOut;
  }

  return stats;
}

/** Convenience: match by exact object name or name prefix. */
export function namedDynamic(...names) {
  return (obj) => {
    const n = obj.name || '';
    for (const want of names) {
      if (n === want || n.startsWith(want)) return true;
    }
    return false;
  };
}
