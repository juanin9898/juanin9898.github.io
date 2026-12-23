// 潮見港 · 太阳雨 — Quay rain puddles.
// One merged Shape-like fan geometry for every PUDDLES ellipse, rendered by a
// second Reflector at y = 0.016 with a transparent, posterized, rippling shader.

import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { PUDDLES } from '../core/constants.js';
import { PUDDLE_SHADER } from './water_glsl.js';

const C = (hex) => new THREE.Color(hex);

// Geometry extends to 1.34 ellipse units; the shader's irregular edge fades to
// alpha 0 well before that boundary, so the polygon outline is never visible.
const GEO_SCALE = 1.34;
const SEG = 64;

export function buildPuddleGeometry() {
  const pos = [];
  const loc = [];
  const seed = [];
  const idx = [];
  let vOff = 0;

  PUDDLES.forEach((pd, pi) => {
    const cr = Math.cos(pd.rot);
    const sr = Math.sin(pd.rot);
    const s0 = 0.37 + pi * 1.913;

    // centre vertex (shape space: x -> world x, y -> world -z)
    pos.push(pd.x, -pd.z, 0);
    loc.push(0, 0);
    seed.push(s0);

    for (let j = 0; j < SEG; j++) {
      // clockwise in world XZ -> counter-clockwise in shape XY -> +Z normal
      const a = -(j / SEG) * Math.PI * 2;
      const ex = Math.cos(a) * pd.rx * GEO_SCALE;
      const ez = Math.sin(a) * pd.rz * GEO_SCALE;
      const wx = pd.x + cr * ex - sr * ez;
      const wz = pd.z + sr * ex + cr * ez;
      pos.push(wx, -wz, 0);
      loc.push(Math.cos(a) * GEO_SCALE, Math.sin(a) * GEO_SCALE);
      seed.push(s0);
    }

    for (let j = 0; j < SEG; j++) {
      const r0 = vOff + 1 + j;
      const r1 = vOff + 1 + ((j + 1) % SEG);
      idx.push(vOff, r0, r1);
    }
    vOff += SEG + 1;
  });

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('aLocal', new THREE.Float32BufferAttribute(loc, 2));
  geo.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  return geo;
}

export function createPuddles() {
  const geo = buildPuddleGeometry();
  const reflector = new Reflector(geo, {
    clipBias: 0.003,
    textureWidth: 512,
    textureHeight: 512,
    color: 0xffffff,
    shader: PUDDLE_SHADER,
    multisample: 0,
  });

  reflector.name = 'puddle-reflector';
  reflector.rotation.x = -Math.PI / 2;
  reflector.position.y = 0.016;
  reflector.castShadow = false;
  reflector.receiveShadow = false;
  reflector.renderOrder = 5;

  const mat = reflector.material;
  mat.transparent = true;
  mat.depthWrite = false;
  mat.depthTest = true;
  mat.toneMapped = false;
  mat.side = THREE.FrontSide;
  mat.blending = THREE.NormalBlending;

  const u = mat.uniforms;
  u.uColSky0.value = C(0xf0faf6);
  u.uColSky1.value = C(0xc2e8ea);
  u.uColPale.value = C(0xdcf4f2);
  u.uColMid.value = C(0x7bc9cf);
  u.uColDeepBlue.value = C(0x3a8ea4);
  u.uColSil.value = C(0x2b6e88);
  u.uColWet.value = C(0x86abac);
  u.uColShadow.value = C(0x4d7c86);
  u.uColRipple.value = C(0xf6fffc);
  u.uColWarm.value = C(0xffe9c2);
  u.uColWarm2.value = C(0xf3b792);

  return { reflector, uniforms: u };
}
