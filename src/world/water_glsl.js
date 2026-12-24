// 潮見港 · 太阳雨 — Water module GLSL shaders.
// Harbour top-water Reflector shader, puddle Reflector shader, translucent
// cutaway glass faces and tetrapod foam-ring creasts.
// Written in classic three ShaderMaterial style (varying / texture2D /
// gl_FragColor); three r188 rewrites these to GLSL ES 3.00 automatically.

import * as THREE from 'three';

// ---------------------------------------------------------------------------
// Shared helpers (hashes, value noise, expanding rain ripples, sparkles)
// ---------------------------------------------------------------------------
export const GLSL_COMMON = /* glsl */ `
#define TAU 6.28318530718

float hash11(float p) {
  p = fract(p * 0.1031);
  p *= p + 33.33;
  p *= p + p;
  return fract(p);
}

float hash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

// Expanding concentric rain-drop rings on a jittered grid. Each cell re-rolls
// its drop position / existence every cycle. Evaluated over a 3x3 cell
// neighbourhood so rings can cross cell borders seamlessly.
float rippleField(vec2 p, float t, float rain, float cs, float maxR, float seed) {
  vec2 base = floor(p / cs);
  float acc = 0.0;
  float dens = clamp(rain, 0.0, 1.35) * 0.44;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 cid = base + vec2(float(i), float(j)) + vec2(seed * 17.0, seed * 11.0);
      float h0 = hash21(cid + 9.7);
      float per = 1.7 + 1.3 * hash21(cid + 5.1);
      float cycle = t / per + h0 * 5.0;
      float ph = fract(cycle);
      float cyc = floor(cycle);
      float hOn = hash21(cid * 1.7 + cyc * 3.11 + 2.3);
      float on = step(1.0 - dens, hOn);
      vec2 center = (cid + 0.2 + 0.6 * hash22(cid + cyc * 1.37)) * cs;
      float d = length(p - center);
      float R = maxR * ph;
      // Ring half-width from the smooth screen-space footprint of p. Never use
      // fwidth(d = length(p - center)): the derivative cusp at each ring centre
      // spills wide squares into neighbouring pixels and reads as a faint grid.
      float px = 0.5 * (fwidth(p.x) + fwidth(p.y));
      float w = max(0.022, px * 0.8 + 0.014 * ph);
      float w2 = max(0.016, px * 0.55 + 0.008 * ph);
      float ring1 = 1.0 - smoothstep(0.0, w, abs(d - R));
      float ring2 = (1.0 - smoothstep(0.0, w2, abs(d - R * 0.56))) * 0.5 * smoothstep(0.15, 0.30, ph);
      float splash = (1.0 - smoothstep(0.0, 0.05, d)) * (1.0 - smoothstep(0.0, 0.14, ph));
      float fade = (1.0 - ph) * (1.0 - ph) * smoothstep(0.0, 0.07, ph);
      acc += ((ring1 + ring2) * fade + splash * 0.9) * on;
    }
  }
  return acc;
}

// Diamond + 4-point cross sparkle inside jittered grid cells. Each cell has
// its own twinkle phase and speed; "density" culls cells below the threshold.
float sparkle(vec2 p, float t, float scale, float salt, float density) {
  vec2 q = p * scale + vec2(salt * 3.7, salt * 1.9);
  vec2 id = floor(q);
  vec2 f = fract(q) - 0.5;
  float h = hash21(id + salt * 5.3);
  if (h < density) return 0.0;
  float h2 = hash21(id + 7.31 + salt);
  float h3 = hash21(id + 3.17 - salt);
  vec2 c = (vec2(h2, h3) - 0.5) * 0.42;
  vec2 d = f - c;
  vec2 dr = vec2(d.x + d.y, d.x - d.y) * 0.7071;
  float tw = sin(t * (1.5 + 2.6 * h) + h * 43.0);
  float env = smoothstep(0.76, 0.99, tw);
  float dia = abs(dr.x) + abs(dr.y);
  float core = smoothstep(0.115, 0.05, dia);
  float cx = smoothstep(0.034, 0.008, abs(dr.x)) * smoothstep(0.27, 0.03, abs(dr.y));
  float cy = smoothstep(0.034, 0.008, abs(dr.y)) * smoothstep(0.27, 0.03, abs(dr.x));
  return env * max(core, max(cx, cy) * 0.92);
}
`;

// ---------------------------------------------------------------------------
// 1. Harbour top-water Reflector shader
//    Uniforms "tDiffuse", "color" and "textureMatrix" are filled in by
//    Reflector; everything else is driven from water.js each frame.
// ---------------------------------------------------------------------------
export const HARBOR_SHADER = {
  name: 'HarborWaterReflector',

  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    uTime: { value: 0 },
    uRain: { value: 1 },
    uSunGain: { value: 1 },
    uColShallow: { value: new THREE.Color(0x9fe9dc) },
    uColMid: { value: new THREE.Color(0x56cdc3) },
    uColDeep: { value: new THREE.Color(0x28a5ad) },
    uColNavy: { value: new THREE.Color(0x1e7c98) },
    uColInk: { value: new THREE.Color(0x15516e) },
    uColR0: { value: new THREE.Color(0x134b68) },
    uColR1: { value: new THREE.Color(0x1b7490) },
    uColR2: { value: new THREE.Color(0x26a1ac) },
    uColR3: { value: new THREE.Color(0x63d2c8) },
    uColR4: { value: new THREE.Color(0xecfaf4) },
    uColWarm: { value: new THREE.Color(0xffe6ba) },
    uColWarm2: { value: new THREE.Color(0xefab85) },
    uColFoam: { value: new THREE.Color(0xf4fffb) },
    uColGlint: { value: new THREE.Color(0xf4fffc) },
    uColGold: { value: new THREE.Color(0xffd98a) },
    uBoats: { value: [new THREE.Vector4(999, 999, 0.5, 0.5), new THREE.Vector4(999, 999, 0.5, 0.5), new THREE.Vector4(999, 999, 0.5, 0.5), new THREE.Vector4(999, 999, 0.5, 0.5)] },
    uBoatRot: { value: [new THREE.Vector4(0, 1, 0, 0), new THREE.Vector4(0, 1, 0, 1), new THREE.Vector4(0, 1, 0, 2), new THREE.Vector4(0, 1, 0, 3)] },
    uTetras: { value: [new THREE.Vector4(999, 999, 0.5, 0), new THREE.Vector4(999, -999, 0.5, 1), new THREE.Vector4(-999, 999, 0.5, 2), new THREE.Vector4(-999, -999, 0.5, 3)] },
    uBuoys: { value: [new THREE.Vector4(999, 999, 0, 0), new THREE.Vector4(999, -999, 0, 0), new THREE.Vector4(-999, 999, 0, 0)] },
  },

  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vProj;
    varying vec3 vWorld;

    void main() {
      vProj = textureMatrix * vec4(position, 1.0);
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorld = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,

  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec3 color;
    uniform float uTime;
    uniform float uRain;
    uniform float uSunGain;
    uniform vec3 uColShallow;
    uniform vec3 uColMid;
    uniform vec3 uColDeep;
    uniform vec3 uColNavy;
    uniform vec3 uColInk;
    uniform vec3 uColR0;
    uniform vec3 uColR1;
    uniform vec3 uColR2;
    uniform vec3 uColR3;
    uniform vec3 uColR4;
    uniform vec3 uColWarm;
    uniform vec3 uColWarm2;
    uniform vec3 uColFoam;
    uniform vec3 uColGlint;
    uniform vec3 uColGold;
    uniform vec4 uBoats[4];
    uniform vec4 uBoatRot[4];
    uniform vec4 uTetras[4];
    uniform vec4 uBuoys[3];
    varying vec4 vProj;
    varying vec3 vWorld;

    ${GLSL_COMMON}

    // Layered slow sines -> reflection distortion vector (metres-ish).
    vec2 waveOffset(vec2 p, float t) {
      vec2 o = vec2(0.0);
      o += vec2(0.060, 0.028) * sin(p.y * 0.74 + p.x * 0.20 + t * 0.42);
      o += vec2(-0.042, 0.052) * sin(p.x * 0.92 - p.y * 0.30 - t * 0.36 + 1.7);
      o += vec2(0.030, -0.024) * sin((p.x + p.y) * 1.62 + t * 0.62 + 0.6);
      o += vec2(-0.018, 0.022) * sin((p.x - p.y) * 2.15 - t * 0.78 + 2.1);
      o += vec2(0.010, 0.009) * sin(p.x * 4.1 + p.y * 2.4 + t * 1.05);
      return o;
    }

    void main() {
      vec2 p = vWorld.xz;
      float t = uTime;
      float rain = uRain;

      // ---- quay wall distances -------------------------------------------
      float dLeftWall = p.x + 1.2;
      float dBackWall = p.y + 5.8;
      float leftZone = smoothstep(-5.8, -5.1, p.y);
      float backZone = 1.0 - smoothstep(4.5, 5.05, p.x);

      // steps platform + slipway footprints (rounded boxes in XZ)
      vec2 qs = abs(p - vec2(0.52, 9.2)) - vec2(0.72, 0.67);
      float sdSteps = length(max(qs, 0.0)) + min(max(qs.x, qs.y), 0.0);
      vec2 qy = abs(p - vec2(-0.375, 11.075)) - vec2(0.825, 0.775);
      float sdSlip = length(max(qy, 0.0)) + min(max(qy.x, qy.y), 0.0);

      // ---- base gradient: posterized sea-glass bands ----------------------
      float backT = 1.0 - smoothstep(-11.0, 11.0, p.y);
      float rightT = smoothstep(-1.2, 12.0, p.x);
      float g = 0.10 + 0.50 * backT + 0.30 * rightT;
      g += 0.045 * sin(p.x * 0.55 + p.y * 0.36 + t * 0.22 + 1.2 * sin(p.y * 0.30 - t * 0.15));
      g += 0.030 * sin(p.x * 1.10 - p.y * 0.80 + t * 0.30 + 0.8);
      vec3 base = uColShallow;
      base = mix(base, uColMid, smoothstep(0.225, 0.255, g));
      base = mix(base, uColDeep, smoothstep(0.475, 0.505, g));
      base = mix(base, uColNavy, smoothstep(0.760, 0.790, g));
      float shallowPool = 1.0 - smoothstep(0.15, 1.35, min(sdSteps, sdSlip + 0.25));
      base = mix(base, uColShallow, shallowPool * 0.8);

      // ---- quay wall shadow (wavy cut-paper dark band) --------------------
      float wavL = 0.10 * sin(p.y * 5.2 + t * 0.55) + 0.05 * sin(p.y * 11.0 - t * 0.8);
      float wavB = 0.10 * sin(p.x * 5.6 - t * 0.50 + 1.0) + 0.05 * sin(p.x * 12.0 + t * 0.75);
      float wL = 0.56 + 0.18 * sin(p.y * 1.35 + t * 0.42) + 0.09 * sin(p.y * 3.1 - t * 0.63 + 1.3) + wavL;
      float wB = 0.60 + 0.18 * sin(p.x * 1.55 + t * 0.38 + 2.0) + 0.09 * sin(p.x * 3.4 - t * 0.55) + wavB;
      float wallShadow = max((1.0 - smoothstep(wL - 0.06, wL + 0.05, dLeftWall)) * leftZone,
                             (1.0 - smoothstep(wB - 0.06, wB + 0.05, dBackWall)) * backZone);

      // ---- boats: berth shadows, halos, waterline foam --------------------
      float boatSh = 0.0;
      float boatHalo = 0.0;
      float boatFoam = 0.0;
      for (int i = 0; i < 4; i++) {
        vec4 b = uBoats[i];
        vec4 r = uBoatRot[i];
        vec2 d = p - b.xy;
        float lx = d.x * r.y - d.y * r.x;
        float lz = d.x * r.x + d.y * r.y;
        vec2 e = vec2(lx / b.z, lz / b.w);
        float ed = length(e);
        float ang = atan(lz, lx);
        float wob = 0.055 * sin(ang * 5.0 + t * 0.62 + r.w) + 0.035 * sin(p.x * 4.3 + p.y * 3.1 - t * 0.5 + r.w * 2.0);
        float inside = 1.0 - smoothstep(0.93, 0.99, ed + wob);
        float halo = 1.0 - smoothstep(1.02, 1.42, ed + wob * 0.6);
        float grad = length(vec2(lx / (b.z * b.z), lz / (b.w * b.w)));
        float distE = (ed - 1.0) / max(grad, 0.001);
        float fw = 0.045 * sin(ang * 9.0 + t * 1.1 + r.w * 3.0) + 0.03 * sin(p.x * 5.0 + p.y * 4.5 - t * 0.7);
        float fLine = 1.0 - smoothstep(0.0, 0.075, abs(distE + 0.03 + fw));
        float fDash = smoothstep(-0.35, 0.25, sin(ang * 3.0 + t * 0.55 + r.w * 5.0) + 0.4 * sin(ang * 7.0 - t * 0.8));
        boatSh = max(boatSh, inside);
        boatHalo = max(boatHalo, halo);
        boatFoam = max(boatFoam, fLine * (0.25 + 0.55 * fDash));
      }

      // ---- tetrapod clusters: churned footprint shadow + foam rings -------
      float tetraSh = 0.0;
      float tetraFoam = 0.0;
      for (int i = 0; i < 4; i++) {
        vec4 tc = uTetras[i];
        vec2 d = p - tc.xy;
        float rr = length(d);
        if (rr < tc.z + 1.7) {
          float ang = atan(d.y, d.x);
          float rad = tc.z + 0.17 * sin(ang * 4.0 + t * 0.5 + tc.w) + 0.09 * sin(ang * 7.0 - t * 0.8 + tc.w * 2.1);
          tetraSh = max(tetraSh, 1.0 - smoothstep(rad - 0.18, rad + 0.02, rr));
          float f1 = 1.0 - smoothstep(0.0, 0.11, abs(rr - rad));
          float rad2 = rad + 0.27 + 0.08 * sin(ang * 6.0 - t * 0.9 + tc.w * 3.0);
          float seg = 0.5 + 0.5 * sin(ang * 5.0 + t * 0.7 + tc.w * 1.7);
          float f2 = (1.0 - smoothstep(0.0, 0.075, abs(rr - rad2))) * smoothstep(0.3, 0.7, seg);
          float rad3 = rad - 0.22 - 0.05 * sin(ang * 3.0 + t * 0.6 + tc.w);
          float seg3 = 0.5 + 0.5 * sin(ang * 4.0 - t * 0.5 + tc.w * 2.3);
          float f3 = (1.0 - smoothstep(0.0, 0.06, abs(rr - rad3))) * smoothstep(0.4, 0.8, seg3);
          tetraFoam = max(tetraFoam, max(f1 * 0.95, max(f2 * 0.8, f3 * 0.65)));
        }
      }

      // ---- mooring buoy collars ------------------------------------------
      float buoyFoam = 0.0;
      for (int i = 0; i < 3; i++) {
        vec4 bu = uBuoys[i];
        if (bu.z > 0.001) {
          vec2 d = p - bu.xy;
          float rr = length(d);
          float ang = atan(d.y, d.x);
          float rad = bu.z + 0.035 * sin(ang * 3.0 + t * 1.1 + bu.w) + 0.02 * sin(ang * 5.0 - t * 1.4);
          float ring = 1.0 - smoothstep(0.02, 0.085, abs(rr - rad));
          float seg = 0.5 + 0.5 * sin(ang * 3.0 + t * 0.8 + bu.w * 2.0);
          buoyFoam = max(buoyFoam, ring * (0.35 + 0.65 * smoothstep(0.25, 0.65, seg)));
        }
      }

      // ---- steps platform + slipway foam ---------------------------------
      float stepFoam = 0.0;
      {
        float angS = atan(p.y - 9.2, p.x - 0.52);
        float ringS = 1.0 - smoothstep(0.0, 0.085, abs(sdSteps - 0.05 - 0.03 * sin(angS * 9.0 + t * 1.2)));
        float dashS = smoothstep(-0.3, 0.3, sin(angS * 5.0 - t * 0.6) + 0.4 * sin(angS * 11.0 + t * 0.9));
        float outerS = 1.0 - smoothstep(0.0, 0.05, abs(sdSteps - 0.24 - 0.05 * sin(angS * 6.0 + t * 0.7)));
        stepFoam = max(stepFoam, ringS * (0.45 + 0.55 * dashS));
        stepFoam = max(stepFoam, outerS * dashS * 0.7);
        float angY = atan(p.y - 11.075, p.x + 0.375);
        float ringY = 1.0 - smoothstep(0.0, 0.075, abs(sdSlip - 0.04 - 0.025 * sin(angY * 7.0 + t * 1.0)));
        float dashY = smoothstep(-0.4, 0.2, sin(angY * 4.0 + t * 0.9) + 0.4 * sin(angY * 9.0 - t * 0.7));
        stepFoam = max(stepFoam, ringY * (0.4 + 0.6 * dashY));
      }

      // ---- planar reflection -> posterized cut-paper colour blocks --------
      vec2 ruv = vProj.xy / vProj.w;
      vec2 wob = waveOffset(p, t);
      vec2 ruvW = ruv + wob * 0.075;
      vec3 reflRaw = texture2D(tDiffuse, clamp(ruvW, vec2(0.0025), vec2(0.9975))).rgb;
      reflRaw = max(reflRaw, vec3(0.0));
      vec3 rc = 1.0 - exp(-reflRaw * 1.8);
      float rl = dot(rc, vec3(0.27, 0.56, 0.17));

      float drift = 0.050 * sin(p.x * 1.05 + p.y * 0.62 - t * 0.33 + 1.4 * sin(p.y * 0.5 + t * 0.21))
                  + 0.038 * sin(p.y * 1.45 - p.x * 0.82 + t * 0.27 + 0.7 * sin(p.x * 0.7 - t * 0.18));

      // Slow, continuous facet field that breaks the posterized reflection into
      // organic shards. Three warped value-noise octaves drift at different
      // speeds, so color blocks split, glide and re-form without the hard
      // square grid seams a floor()-cell facet field would leave behind.
      vec2 fq = vec2(p.x + p.y, p.x - p.y) * 0.86;
      vec2 fwarp = 0.45 * vec2(
        sin(p.y * 0.55 + p.x * 0.21 + t * 0.17),
        cos(p.x * 0.48 - p.y * 0.19 - t * 0.14)
      );
      float fa = vnoise(fq * 0.85 + fwarp + vec2(t * 0.045, -t * 0.038));
      float fb = vnoise(fq * 1.90 - fwarp * 0.70 + vec2(13.7 - t * 0.032, 5.1 + t * 0.027));
      float fc = vnoise(fq * 3.40 + fwarp * 0.40 + vec2(3.3, 9.2 + t * 0.020));
      float facet = ((fa - 0.5) * 0.62 + (fb - 0.5) * 0.28 + (fc - 0.5) * 0.10) * 0.12;

      float rlv = clamp(rl * 0.76 + drift * 0.9 + facet * 1.1, 0.0, 1.0);
      float e = 0.011;
      float s1 = smoothstep(0.21 - e, 0.21 + e, rlv);
      float s2 = smoothstep(0.42 - e, 0.42 + e, rlv);
      float s3 = smoothstep(0.63 - e, 0.63 + e, rlv);
      float s4 = smoothstep(0.85 - e, 0.85 + e, rlv);
      vec3 rcBand = mix(uColR0, uColR1, s1);
      rcBand = mix(rcBand, uColR2, s2);
      rcBand = mix(rcBand, uColR3, s3);
      rcBand = mix(rcBand, uColR4, s4);
      // saturated warm reflections (orange hulls, buoys, wood) -> salmon / cream blocks
      float warm = clamp(((rc.r - rc.b) - 0.08) * 3.2, 0.0, 1.0) * smoothstep(0.12, 0.42, rlv);
      vec3 warmCol = mix(uColWarm2, uColWarm, smoothstep(0.28, 0.70, rlv));
      rcBand = mix(rcBand, warmCol, warm * 0.92);

      // ---- composite base + reflection ------------------------------------
      float deepMask = smoothstep(0.58, 0.92, g);
      float reflW = (0.55 + 0.17 * s3 + 0.12 * s4) * (1.0 - 0.36 * deepMask);
      reflW *= 1.0 - 0.30 * shallowPool;
      vec3 col = mix(base, rcBand, clamp(reflW, 0.0, 0.92));

      // dark cut-paper overlays (hull / tetrapod footprint shadows + walls)
      col = mix(col, uColNavy * 0.72, clamp(tetraSh * 0.50 + boatSh * 0.46 + boatHalo * 0.22, 0.0, 0.85));
      col = mix(col, uColInk, wallShadow * 0.70);
      float wallEdge = max((1.0 - smoothstep(0.0, 0.07, abs(dLeftWall - wL - 0.02))) * leftZone,
                           (1.0 - smoothstep(0.0, 0.07, abs(dBackWall - wB - 0.02))) * backZone);
      col = mix(col, uColR2, wallEdge * 0.35);

      // ---- drifting cut-paper wave crest strokes --------------------------
      float cr1 = sin(p.y * 1.85 + 0.9 * sin(p.x * 0.72 + t * 0.21) + t * 0.42 + 0.35 * sin(p.x * 2.3 - t * 0.33));
      float seg1 = smoothstep(0.30, 0.72, sin(p.x * 0.82 - t * 0.24 + p.y * 0.42 + 2.0 * sin(p.y * 0.55 + t * 0.12)));
      float crest1 = smoothstep(0.972, 0.995, cr1) * seg1;
      float cr2 = sin(p.y * 3.15 - p.x * 0.55 + 1.4 * sin(p.x * 1.15 - t * 0.3) - t * 0.55);
      float seg2 = smoothstep(0.50, 0.84, sin(p.x * 1.55 + p.y * 0.85 + t * 0.3 + 1.5 * sin(p.y * 1.05 - t * 0.2)));
      float crest2 = smoothstep(0.972, 0.995, cr2) * seg2;
      float crestFade = smoothstep(0.02, 0.2, dLeftWall) * (1.0 - 0.5 * deepMask);
      col = mix(col, uColFoam, crest1 * crestFade * 0.58);
      col = mix(col, uColR3, crest2 * crestFade * 0.42);

      // subtle swell troughs
      float swell = sin(p.x * 0.62 + p.y * 0.86 + t * 0.35 + 1.3 * sin(p.x * 0.4 - p.y * 0.3 + t * 0.2));
      col = mix(col, uColDeep, smoothstep(0.52, 0.80, swell) * 0.13);

      // ---- foam ------------------------------------------------------------
      float slL = 0.075 + 0.032 * sin(p.y * 5.5 + t * 0.9) + 0.018 * sin(p.y * 13.0 - t * 1.4);
      float foamL = (1.0 - smoothstep(slL - 0.022, slL + 0.012, dLeftWall)) * leftZone;
      float dashL = smoothstep(0.05, 0.42, 0.5 + 0.5 * sin(p.y * 2.1 + t * 0.5 + sin(p.y * 4.2 + t * 0.3)));
      foamL *= 0.55 + 0.45 * dashL;
      float lineL = (1.0 - smoothstep(0.0, 0.038, abs(dLeftWall - (0.19 + 0.05 * sin(p.y * 3.3 - t * 0.7) + 0.025 * sin(p.y * 8.0 + t * 1.1))))) * dashL;

      float slB = 0.085 + 0.032 * sin(p.x * 5.9 - t * 0.85 + 1.0) + 0.018 * sin(p.x * 12.0 + t * 1.3);
      float foamB = (1.0 - smoothstep(slB - 0.022, slB + 0.012, dBackWall)) * backZone;
      float dashB = smoothstep(0.05, 0.42, 0.5 + 0.5 * sin(p.x * 2.3 - t * 0.5 + 1.0 + sin(p.x * 4.6 - t * 0.35)));
      foamB *= 0.55 + 0.45 * dashB;
      float lineB = (1.0 - smoothstep(0.0, 0.038, abs(dBackWall - (0.20 + 0.05 * sin(p.x * 3.1 + t * 0.65 + 2.0) + 0.025 * sin(p.x * 7.5 - t * 1.0))))) * dashB;

      float foam = max(max(foamL, foamB), max(max(lineL, lineB) * 0.85, max(stepFoam, boatFoam)));
      foam = max(foam, max(tetraFoam, buoyFoam));
      foam = clamp(foam, 0.0, 1.0);
      vec3 foamCol = mix(uColFoam, uColR3, clamp(1.0 - foam * 1.6, 0.0, 0.45));
      col = mix(col, foamCol, foam * 0.93);
      col += uColFoam * foam * 0.05;

      // ---- rain ripples ---------------------------------------------------
      float rip = rippleField(p, t, rain, 1.42, 0.60, 0.0);
      col = mix(col, uColFoam, clamp(rip, 0.0, 1.0) * 0.46);

      // ---- diamond glints & warm gold sparkles ---------------------------
      vec2 woffA = waveOffset(p * 1.7 + 3.1, t * 1.25) * 0.18;
      float gl1 = sparkle(p + woffA, t, 2.25, 1.0, 0.56);
      float gl2 = sparkle(p + woffA * 0.6, t * 1.17, 3.80, 2.0, 0.70);
      float gl3 = sparkle(p - woffA * 0.8, t * 0.93, 1.75, 3.0, 0.78);
      float goldZone = clamp(0.35 + 0.65 * (1.0 - backT) + 0.35 * shallowPool, 0.0, 1.0);
      float gg = gl3 * goldZone * uSunGain * (1.0 - 0.65 * wallShadow) * (1.0 - 0.6 * boatSh);
      float g1 = clamp(gl1 * 0.9 * uSunGain, 0.0, 1.0);
      float g2 = clamp(gl2 * 0.75 * uSunGain, 0.0, 1.0);
      float g3 = clamp(gg * 0.95, 0.0, 1.0);
      col = mix(col, uColGlint, max(g1, g2));
      col = mix(col, uColGold, g3);
      col += uColGlint * (g2 * 0.40) + uColGold * (g3 * 0.55);

      // Aperiodic soft gold flecks (warped value noise). The previous version
      // multiplied two plane waves and raised the product to a high power,
      // which left a regular dotted lattice across the whole harbour.
      float shN = vnoise(p * 1.55 + vec2(t * 0.09, -t * 0.06) + 0.6 * vec2(sin(p.y * 0.71 + t * 0.21), cos(p.x * 0.63 - t * 0.17)));
      float shimmer = smoothstep(0.72, 0.88, shN);
      col += uColGold * shimmer * 0.07 * goldZone * uSunGain;

      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
};

// ---------------------------------------------------------------------------
// 2. Puddle Reflector shader (round two: quay rain puddles, merged mesh)
// ---------------------------------------------------------------------------
export const PUDDLE_SHADER = {
  name: 'PuddleReflector',

  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    uTime: { value: 0 },
    uRain: { value: 1 },
    uColSky0: { value: new THREE.Color(0xf0faf6) },
    uColSky1: { value: new THREE.Color(0xc2e8ea) },
    uColPale: { value: new THREE.Color(0xdcf4f2) },
    uColMid: { value: new THREE.Color(0x7bc9cf) },
    uColDeepBlue: { value: new THREE.Color(0x3a8ea4) },
    uColSil: { value: new THREE.Color(0x2b6e88) },
    uColWet: { value: new THREE.Color(0x86abac) },
    uColShadow: { value: new THREE.Color(0x4d7c86) },
    uColRipple: { value: new THREE.Color(0xf6fffc) },
    uColWarm: { value: new THREE.Color(0xffe9c2) },
    uColWarm2: { value: new THREE.Color(0xf3b792) },
  },

  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    attribute vec2 aLocal;
    attribute float aSeed;
    varying vec4 vProj;
    varying vec3 vWorld;
    varying vec2 vLocal;
    varying float vSeed;

    void main() {
      vLocal = aLocal;
      vSeed = aSeed;
      vProj = textureMatrix * vec4(position, 1.0);
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorld = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,

  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec3 color;
    uniform float uTime;
    uniform float uRain;
    uniform vec3 uColSky0;
    uniform vec3 uColSky1;
    uniform vec3 uColPale;
    uniform vec3 uColMid;
    uniform vec3 uColDeepBlue;
    uniform vec3 uColSil;
    uniform vec3 uColWet;
    uniform vec3 uColShadow;
    uniform vec3 uColRipple;
    uniform vec3 uColWarm;
    uniform vec3 uColWarm2;
    varying vec4 vProj;
    varying vec3 vWorld;
    varying vec2 vLocal;
    varying float vSeed;

    ${GLSL_COMMON}

    void main() {
      vec2 p = vWorld.xz;
      float t = uTime;
      float rr = length(vLocal);
      float ang = atan(vLocal.y, vLocal.x);
      // irregular noisy boundary (geometry extends to rr = 1.34 so alpha is 0 there)
      float edge = rr + 0.050 * sin(ang * 5.0 + vSeed * 9.1)
                      + 0.032 * sin(ang * 9.0 - t * 0.22 + vSeed * 3.7)
                      + 0.020 * sin(ang * 14.0 + vSeed * 5.3 + t * 0.15);
      float core = 1.0 - smoothstep(0.76, 0.905, edge);
      float damp = 1.0 - smoothstep(0.905, 1.06, edge);
      if (damp <= 0.002) discard;

      // ---- planar reflection -> pale posterized bands ---------------------
      vec2 ruv = vProj.xy / vProj.w;
      vec2 dist = vec2(sin(p.y * 5.1 + t * 1.05), cos(p.x * 4.7 - t * 0.85)) * 0.0042
                + vec2(sin((p.x + p.y) * 9.3 + t * 1.6), cos((p.x - p.y) * 8.1 - t * 1.25)) * 0.0022;
      vec3 reflRaw = texture2D(tDiffuse, clamp(ruv + dist, vec2(0.0025), vec2(0.9975))).rgb;
      vec3 rc = 1.0 - exp(-max(reflRaw, vec3(0.0)) * 1.7);
      float rl = dot(rc, vec3(0.27, 0.56, 0.17));
      float drift = 0.048 * sin(p.x * 2.3 + p.y * 1.7 + t * 0.5 + vSeed * 4.0)
                  + 0.030 * sin(p.y * 4.1 - p.x * 2.9 - t * 0.7);
      float rlv = clamp(rl + drift, 0.0, 1.0);
      float e = 0.014;
      float s1 = smoothstep(0.25 - e, 0.25 + e, rlv);
      float s2 = smoothstep(0.50 - e, 0.50 + e, rlv);
      float s3 = smoothstep(0.71 - e, 0.71 + e, rlv);
      float s4 = smoothstep(0.86 - e, 0.86 + e, rlv);
      vec3 rcB = mix(uColSil, uColDeepBlue, s1);
      rcB = mix(rcB, uColMid, s2);
      rcB = mix(rcB, uColSky1, s3);
      rcB = mix(rcB, uColSky0, s4);
      float warm = clamp(((rc.r - rc.b) - 0.08) * 3.0, 0.0, 1.0) * smoothstep(0.16, 0.50, rlv);
      vec3 warmCol = mix(uColWarm2, uColWarm, smoothstep(0.32, 0.72, rlv));
      rcB = mix(rcB, warmCol, warm * 0.9);

      vec3 col = mix(uColMid, rcB, 0.74);
      col = mix(col, uColPale, (1.0 - smoothstep(0.0, 0.55, core)) * 0.25);

      // view sheen + diagonal pale bands
      vec3 vdir = normalize(cameraPosition - vWorld);
      float fres = pow(1.0 - clamp(vdir.y, 0.0, 1.0), 2.2);
      col = mix(col, uColSky0, fres * 0.5);
      float sheen = sin(p.x * 2.1 + p.y * 3.6 + 0.7 * sin(p.y * 5.0 + t * 0.3) - t * 0.22 + vSeed * 2.0);
      float sheenB = smoothstep(0.80, 0.96, sheen) * 0.30;
      col = mix(col, uColPale, sheenB);

      // ---- rain ripples (bright ring + offset dark echo) ------------------
      float ripMask = smoothstep(0.15, 0.5, core);
      float rip = rippleField(p, t, uRain * 1.15, 0.66, 0.27, vSeed + 0.37);
      float ripS = rippleField(p + vec2(0.018, -0.022), t, uRain * 1.15, 0.66, 0.27, vSeed + 0.37);
      float ripHi = clamp(rip, 0.0, 1.0) * ripMask;
      float ripLo = clamp(ripS, 0.0, 1.0) * ripMask;
      col = mix(col, uColShadow, ripLo * 0.22 * (1.0 - ripHi));
      col = mix(col, uColRipple, ripHi * 0.66);
      col += uColRipple * ripHi * 0.04;

      // sparkle glints
      float gl = sparkle(p, t, 3.3, 4.0 + vSeed, 0.62);
      col = mix(col, uColRipple, gl * 0.8);

      // ---- wet dark rim + bright lip --------------------------------------
      float lip = 1.0 - smoothstep(0.0, 0.035, abs(edge - 0.915));
      vec3 wetCol = uColWet * (0.86 + 0.14 * smoothstep(0.88, 1.0, edge));
      wetCol = mix(wetCol, uColPale, lip * 0.42);
      vec3 outCol = mix(wetCol, col, smoothstep(0.45, 0.95, core));
      float alpha = core * (0.80 + 0.06 * fres) + (1.0 - core) * damp * 0.50;
      alpha *= smoothstep(1.06, 0.99, edge + 0.02);

      gl_FragColor = vec4(outCol, clamp(alpha, 0.0, 0.88));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
};

// ---------------------------------------------------------------------------
// 3. Translucent cutaway glass faces (+X face at x=12.01, +Z face at z=12.01)
// ---------------------------------------------------------------------------
export const CUTAWAY_VERT = /* glsl */ `
  varying vec3 vWorld;

  void main() {
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const CUTAWAY_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uRain;
  uniform float uAxis;       // 1.0 -> along Z (+X face), 0.0 -> along X (+Z face)
  uniform float uSeed;
  uniform float uAlphaScale; // 1.0 for the two cutaway windows, >1 for the back closure
  uniform vec2 uRange;       // along-face world range (min, max)
  uniform float uTopY;
  uniform float uBotY;
  uniform vec3 uColTop;
  uniform vec3 uColMid;
  uniform vec3 uColDeep;
  uniform vec3 uColRim;
  uniform vec3 uColSun;
  uniform vec3 uColCaustic;
  uniform vec3 uColBubble;
  uniform vec3 uColMeniscus;
  varying vec3 vWorld;

  ${GLSL_COMMON}

  float bubbleLayer(vec2 p, float t, float seed) {
    vec2 g = vec2(0.55, 0.86);
    vec2 q = p / g;
    q.x += seed * 13.7;
    vec2 id = floor(q);
    vec2 f = fract(q) - 0.5;
    float h = hash21(id + seed * 3.1 + 1.7);
    if (h < 0.42) return 0.0;
    float h2 = hash21(id + 4.7 + seed * 2.0);
    float spd = 0.045 + 0.06 * h2;
    float cyc = fract(h * 7.0 + t * spd + seed);
    float drift = (cyc - 0.5) * (1.0 + 0.18 * h);
    float xoff = (h2 - 0.5) * 0.5 + 0.10 * sin(t * (1.1 + h) + h * 30.0);
    vec2 dv = vec2(f.x - xoff, f.y - drift) * g;
    float rad = 0.018 + 0.026 * h2;
    float dd = length(dv);
    float disc = 1.0 - smoothstep(rad * 0.72, rad, dd);
    float ring = smoothstep(rad * 0.42, rad * 0.82, dd) * disc;
    float wrapF = smoothstep(0.0, 0.14, cyc) * (1.0 - smoothstep(0.86, 1.0, cyc));
    return (disc * 0.32 + ring * 0.9) * wrapF;
  }

  void main() {
    float t = uTime;
    float s = mix(vWorld.x, vWorld.z, uAxis);
    float H = uTopY - uBotY;
    float d = clamp((uTopY - vWorld.y) / H, 0.0, 1.0);   // 0 top .. 1 bottom
    float a = clamp((s - uRange.x) / (uRange.y - uRange.x), 0.0, 1.0);

    // ---- sea-glass gradient (posterized bands over smooth depth) ---------
    vec3 col = mix(uColTop, uColMid, smoothstep(0.16, 0.40, d + 0.045 * sin(s * 0.9 + t * 0.30 + uSeed)));
    col = mix(col, uColDeep, smoothstep(0.58, 0.86, d + 0.055 * sin(s * 1.25 - t * 0.25 + 1.0 + uSeed)));
    float baseA = mix(0.19, 0.38, smoothstep(0.0, 1.0, d));

    // ---- slanted pale sun shafts descending slowly ----------------------
    float bcoord = s * 0.92 - (1.0 - d) * 2.6 + 0.30 * sin(s * 0.7 + d * 2.4 + t * 0.16 + uSeed * 2.0);
    float f1 = fract(bcoord * 0.55 + 0.42 + 0.10 * sin(t * 0.07 + s * 0.25 + uSeed * 3.0));
    float shaft1 = smoothstep(0.50, 0.68, f1) * (1.0 - smoothstep(0.80, 0.93, f1));
    float f2 = fract(bcoord * 1.08 + 0.31 + 0.14 * sin(t * 0.09 + d * 2.0 + uSeed));
    float shaft2 = smoothstep(0.74, 0.86, f2) * (1.0 - smoothstep(0.90, 0.975, f2));
    float vfade = smoothstep(0.0, 0.06, d) * (1.0 - 0.70 * smoothstep(0.12, 0.95, d));
    float pulse = 0.82 + 0.18 * sin(t * 0.36 + s * 0.32 + uSeed * 5.0);
    float shaftI = (shaft1 * 0.62 + shaft2 * 0.34) * vfade * pulse * (0.7 + 0.3 * uRain);
    col = mix(col, uColSun, clamp(shaftI * 0.62, 0.0, 0.8));
    baseA += shaftI * 0.12;

    // ---- faint caustic web near the top ----------------------------------
    vec2 cq = vec2(s * 0.62 + uSeed * 1.9, vWorld.y * 0.62);
    vec2 w = cq + 0.36 * vec2(sin(cq.y * 1.7 + t * 0.55), cos(cq.x * 1.3 - t * 0.45));
    float cw1 = abs(sin(w.x * 1.15 + w.y * 0.55 + 0.40 * sin(w.y * 2.1 + t * 0.3)));
    float cw2 = abs(sin(w.y * 1.25 - w.x * 0.45 + 1.3 + 0.40 * sin(w.x * 1.9 - t * 0.25)));
    float web = 1.0 - smoothstep(0.0, 0.16, min(cw1, cw2));
    float topMask = smoothstep(0.42, 0.04, d) * (1.0 - smoothstep(0.86, 1.0, a) * 0.5);
    float caust = web * topMask;
    col = mix(col, uColCaustic, caust * 0.52);
    baseA += caust * 0.09;

    // ---- horizontal wave refraction bands -------------------------------
    float bandPos = d * 9.5 + 0.28 * sin(s * 0.9 + t * 0.35 + uSeed) + 0.14 * sin(s * 2.1 - t * 0.5 + 1.0);
    float rib = smoothstep(0.975, 0.998, abs(sin(bandPos * 2.6)));
    float ribBreak = 0.55 + 0.45 * sin(s * 1.3 + d * 7.0 + t * 0.3 + uSeed * 2.0);
    float ribs = rib * smoothstep(0.1, 0.6, ribBreak);
    col = mix(col, uColRim, ribs * 0.30);
    baseA += ribs * 0.045;

    // ---- drifting bubbles / specks --------------------------------------
    vec2 bp = vec2(s, vWorld.y);
    float bub = bubbleLayer(bp, t, 0.0 + uSeed) + bubbleLayer(bp + vec2(0.27, 0.4), t * 0.9, 1.0 + uSeed);
    bub = clamp(bub, 0.0, 1.0);
    col = mix(col, uColBubble, bub * 0.8);
    baseA += bub * 0.14;

    // ---- glassy bright rim: sides, top meniscus, bottom edge -------------
    float dTop = uTopY - vWorld.y;
    float sideD = min(s - uRange.x, uRange.y - s);
    float sideEdge = 1.0 - smoothstep(0.0, 0.12, sideD);
    float sideTight = 1.0 - smoothstep(0.0, 0.032, sideD);
    float meniscus = 1.0 - smoothstep(0.03, 0.11, dTop);
    float menLine = 1.0 - smoothstep(0.006, 0.030, dTop);
    float botEdge = 1.0 - smoothstep(0.0, 0.08, vWorld.y - uBotY);

    float rimMix = clamp(sideEdge * 0.5 + meniscus * 0.42 + botEdge * 0.22, 0.0, 1.0);
    col = mix(col, uColRim, rimMix);
    float tightMix = clamp(sideTight * 0.72 + menLine * 0.92, 0.0, 1.0);
    col = mix(col, uColMeniscus, tightMix);

    float alpha = baseA * uAlphaScale;
    alpha = max(alpha, sideEdge * 0.60 * min(uAlphaScale, 1.15));
    alpha = max(alpha, meniscus * 0.55 * min(uAlphaScale, 1.15));
    alpha = max(alpha, sideTight * 0.82);
    alpha = max(alpha, menLine * 0.90);
    alpha = max(alpha, botEdge * 0.46 * min(uAlphaScale, 1.1));
    alpha = clamp(alpha, 0.0, 0.93);

    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

// ---------------------------------------------------------------------------
// 4. Foam ring / crest mesh around tetrapod clusters
// ---------------------------------------------------------------------------
export const FOAM_RING_VERT = /* glsl */ `
  varying vec3 vWorld;
  varying vec2 vLocal;

  void main() {
    vLocal = position.xz;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorld = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

export const FOAM_RING_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uSeed;
  uniform float uR;
  uniform float uHeight;
  uniform float uPulse;
  uniform vec3 uColFoam;
  uniform vec3 uColShade;
  varying vec3 vWorld;
  varying vec2 vLocal;

  ${GLSL_COMMON}

  void main() {
    vec2 p = vWorld.xz;
    // stay inside the water footprint
    if (p.x < -1.19 || p.x > 11.93 || p.y > 11.93 || p.y < -11.93 || (p.y < -5.79 && p.x < 5.01)) discard;

    float t = uTime;
    float ang = atan(vLocal.y, vLocal.x);
    float r = length(vLocal);

    float rad = uR + 0.14 * sin(ang * 4.0 + t * 0.5 + uSeed) + 0.07 * sin(ang * 7.0 - t * 0.8 + uSeed * 2.0);
    float crest = 1.0 - smoothstep(0.0, 0.085, abs(r - rad));
    float breakup = smoothstep(-0.35, 0.25, sin(ang * 6.0 + t * 0.9 + uSeed * 3.0) + 0.5 * sin(ang * 11.0 - t * 1.3));
    float rad2 = rad + 0.24 + 0.07 * sin(ang * 5.0 - t * 1.0 + uSeed * 1.3);
    float crest2 = 1.0 - smoothstep(0.0, 0.055, abs(r - rad2));
    float rad3 = rad - 0.20 - 0.05 * sin(ang * 3.0 + t * 0.7 + uSeed);
    float crest3 = 1.0 - smoothstep(0.0, 0.05, abs(r - rad3));

    float foam = max(crest * (0.42 + 0.58 * breakup), max(crest2 * breakup * 0.85, crest3 * (1.0 - breakup) * 0.6));

    // churning foam speckles between the rings
    float ch = vnoise(vec2(ang * 5.5 + uSeed * 4.0, r * 7.0 - t * 0.65));
    float band = 1.0 - smoothstep(0.05, 0.36, abs(r - rad - 0.05));
    foam += smoothstep(0.60, 0.80, ch) * band * 0.6 * (0.6 + 0.4 * uPulse);
    foam *= 0.85 + 0.15 * uPulse;
    foam = clamp(foam, 0.0, 1.0);
    if (foam < 0.01) discard;

    vec3 col = mix(uColShade, uColFoam, smoothstep(0.25, 0.78, foam));
    float alpha = foam * 0.90;
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
