// 潮見港 · 太阳雨 — Sky module
// ---------------------------------------------------------------------------
// 1. Inward-facing sky dome: world-direction gradient (pale cyan zenith -> pale
//    aqua -> warm cream horizon), below-horizon "infinite sea haze" wash for the
//    floating diorama, drifting watercolor blotches, thin horizon stratus
//    streaks and a soft pale-gold sun halo/disc aligned with LIGHTS.sunPos.
// 2. Painterly clouds: cel-shaded 3D cumulus clusters (merged puffy blobs with a
//    custom shader), soft watercolor sprite veils, thin wispy streaks, low
//    distant horizon bands and a handful of twinkling glints.
//    - Orbit-layer clouds sway slowly along a wide ring (r 46..95) so every
//      orbit direction has sky dressing and the diorama stays aired.
//    - A small "frame" layer of low puffs, soft veils and diagonal wisps is
//      placed in the backdrop of the default camera framing (upper-left,
//      upper-right, behind the hill / above the roofs), so the opening view
//      has a living watercolor sky instead of flat colour.
//    All motion is a smooth bounded sway driven by ATMOS.wind, and every cloud
//    fades out when the camera gets close, so nothing ever blocks the diorama.
// 3. Atmosphere coupling: this module owns ATMOS.sun (0.82..1.06, cloud veils
//    drifting over the sun) and ATMOS.wind (0.88..1.14). ATMOS.rain and
//    ATMOS.time are owned by other modules and are never touched here.
//
// Export: createSky() -> THREE.Group (not auto-added to the scene).
// ---------------------------------------------------------------------------

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { COLORS, LIGHTS, ATMOS } from '../core/constants.js';
import { onUpdate, canvasTexture, mulberry32, randRange, clamp, smoothstep, TAU } from '../core/utils.js';

const DEG = Math.PI / 180;

// Visual sun direction = direction of the key light, so the glow agrees with the
// shadows the rest of the world casts.
const SUN_DIR = new THREE.Vector3(LIGHTS.sunPos[0], LIGHTS.sunPos[1], LIGHTS.sunPos[2]).normalize();
const SUN_XZ = new THREE.Vector2(SUN_DIR.x, SUN_DIR.z).normalize();

const DOME_RADIUS = 126;

// Direction of the soft cream-gold low wash behind the diorama horizon: it lands
// in the upper-centre/right of the default camera frame (az ~214 deg, el ~-14 deg).
const WARM_AZ = 214 * DEG;
const WARM_EL = -13.9 * DEG;
const WARM_DIR = new THREE.Vector3(
  Math.cos(WARM_EL) * Math.sin(WARM_AZ),
  Math.sin(WARM_EL),
  Math.cos(WARM_EL) * Math.cos(WARM_AZ)
).normalize();
const ATMO_SUN_MIN = 0.82;
const ATMO_SUN_MAX = 1.06;

// ---------------------------------------------------------------------------
// Sky dome shaders
// ---------------------------------------------------------------------------
const DOME_VERT = /* glsl */ `
varying vec3 vDir;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  // True world-space view ray: keeps the gradient horizon-anchored wherever the
  // dome sits (it follows the camera each frame).
  vDir = normalize(wp.xyz - cameraPosition);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const DOME_FRAG = /* glsl */ `
uniform vec3 uZenith;
uniform vec3 uMid;
uniform vec3 uHorizon;
uniform vec3 uCyanTop;
uniform vec3 uSeaSoft;
uniform vec3 uSeaDeep;
uniform vec3 uWashCool;
uniform vec3 uWashWarm;
uniform vec3 uWarmGold;
uniform vec3 uWarmDir;
uniform vec3 uSunWarm;
uniform vec3 uSunCore;
uniform vec3 uSunDir;
uniform vec2 uSunXZ;
uniform float uTime;
uniform float uSunGain;
varying vec3 vDir;

// Low-frequency watercolor blotches; pure trig so there are no hash/precision seams.
float washField(vec3 d, float t) {
  float a = sin(dot(d, vec3(3.1, 2.3, 1.7)) + t * 0.050 + 0.6) * sin(dot(d, vec3(-1.9, 2.9, 3.3)) + 1.3 - t * 0.031);
  float b = sin(dot(d, vec3(6.3, -2.4, 5.1)) + 0.4 + t * 0.042) * sin(dot(d, vec3(3.1, 4.3, -5.9)) + 2.2 + t * 0.024);
  float c = sin(dot(d, vec3(-10.7, 5.9, 8.3)) + 0.9 + t * 0.057);
  return a * 0.52 + b * 0.30 + c * 0.18;
}

float grain(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  float az = atan(d.x, d.z);
  float n = washField(d, uTime);
  float nb = washField(d * 2.35 + vec3(0.17, 0.31, 0.05), uTime * 1.35 + 11.0);
  float sunSide = 0.5 + 0.5 * dot(d.xz, uSunXZ) / max(length(d.xz), 0.0001);

  // Above the horizon: warm cream -> pale aqua -> luminous pale cyan zenith.
  vec3 upper = mix(uHorizon, uMid, smoothstep(0.0, 0.21, h));
  upper = mix(upper, uZenith, smoothstep(0.17, 0.74, h));

  // Below the horizon: the sunlit sea-haze backdrop the diorama floats in.
  // Cream horizon line -> luminous cyan band (top edge of the default frame) ->
  // soft aqua pool behind the diorama -> gently deeper sea-glass toward the bottom.
  float g = -h;
  vec3 lower = mix(uHorizon, uCyanTop, smoothstep(0.004, 0.085, g));
  lower = mix(lower, uSeaSoft, smoothstep(0.21, 0.42, g));
  lower = mix(lower, uSeaDeep, smoothstep(0.46, 0.95, g));

  vec3 col = mix(lower, upper, smoothstep(-0.006, 0.006, h));

  // Fine watercolor mottling so the big backdrop has soft depth.
  float below = 1.0 - smoothstep(-0.12, 0.03, h);
  col = mix(col, uWashCool, 0.15 * max(nb, 0.0) * below);
  col = mix(col, uWashWarm, 0.13 * max(-nb, 0.0) * below);

  // Soft cream-gold low wash behind the diorama horizon (sits upper-centre/right
  // of the default frame). Only below the horizon line.
  float warmLobe = smoothstep(0.86, 0.99, dot(d, uWarmDir));
  float warmBand = smoothstep(0.15, 0.225, g) * (1.0 - smoothstep(0.34, 0.62, g));
  float warmAmt = clamp(warmLobe * warmBand * (0.8 + 0.2 * nb) * 0.88, 0.0, 0.92);
  vec3 warmCol = mix(uWashWarm, uWarmGold, clamp(0.45 + 0.38 * nb, 0.0, 1.0));
  col = mix(col, warmCol, warmAmt);

  // Warm horizon haze, a little stronger toward the sun azimuth.
  float haze = exp(-(h * h) / 0.0058);
  col = mix(col, uWashWarm, haze * (0.08 + 0.20 * sunSide));

  // Watercolor wash blotches drifting very slowly.
  float washAmt = mix(0.7, 1.0, smoothstep(-0.45, 0.08, h));
  col = mix(col, uWashCool, 0.18 * max(n, 0.0) * washAmt * (1.0 - 0.5 * smoothstep(0.55, 0.9, h)));
  col = mix(col, uWashWarm, 0.20 * max(-n, 0.0) * washAmt * (1.0 - 0.55 * warmAmt));

  // Thin distant stratus streaks hugging the horizon.
  float lowZone = smoothstep(0.022, 0.060, h) * (1.0 - smoothstep(0.115, 0.235, h));
  float wobbleA = 2.1 * sin(az * 2.0 + 0.6 + n * 2.2 - uTime * 0.026) + 0.9 * sin(az * 5.0 - 1.3 - n * 1.6 + uTime * 0.018);
  float streakA = sin(h * 115.0 + wobbleA);
  float gapA = smoothstep(0.18, 0.82, 0.5 + 0.5 * sin(az * 3.0 + 1.4 + n * 2.0 - uTime * 0.02));
  col = mix(col, uWashWarm, 0.38 * smoothstep(0.42, 0.93, streakA) * lowZone * gapA);

  // Fainter, broken high cirrus veil for when the viewer looks up.
  float highZone = smoothstep(0.25, 0.34, h) * (1.0 - smoothstep(0.48, 0.68, h));
  float streakB = sin(h * 88.0 + 2.4 * sin(az * 2.0 - 1.1 + n * 2.4) + n * 3.2);
  float gapB = smoothstep(0.3, 0.86, 0.5 + 0.5 * sin(az * 2.0 + 2.6 + n * 1.6 + uTime * 0.015));
  col = mix(col, uWashWarm, 0.17 * smoothstep(0.66, 0.97, streakB) * highZone * gapB);

  // Sun: wide warm veil, soft inner halo and a pale-gold disc (never harsh).
  float sd = clamp(dot(d, uSunDir), 0.0, 1.0);
  float sd2 = sd * sd;
  float sd4 = sd2 * sd2;
  float sd8 = sd4 * sd4;
  float sd16 = sd8 * sd8;
  float sd32 = sd16 * sd16;
  float sd128 = sd32 * sd32 * sd32 * sd32;
  float haloWide = sd4 * sd;                     // sd^5
  float haloMid = sd16 * sd8 * sd2;              // sd^26
  float haloInner = sd128 * sd16 * sd4 * sd2;    // sd^150
  float disc = smoothstep(0.99925, 0.99968, sd);
  col = mix(col, uSunWarm, clamp(0.34 * haloWide * uSunGain, 0.0, 1.0));
  col = mix(col, uSunCore, clamp(0.50 * haloMid * uSunGain, 0.0, 1.0));
  col = mix(col, uSunCore, clamp(0.62 * haloInner * uSunGain, 0.0, 1.0));
  col = mix(col, uSunCore, 0.94 * disc);

  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
  // Tiny dither after encoding: keeps broad pastel gradients free of banding.
  gl_FragColor.rgb += (grain(gl_FragCoord.xy) - 0.5) * (1.5 / 255.0);
}
`;

// ---------------------------------------------------------------------------
// Cumulus blob shaders (two-tone cel look: white crown, pale aqua belly)
// ---------------------------------------------------------------------------
const PUFF_VERT = /* glsl */ `
attribute float aHeight;
attribute float aBlobY;
varying vec3 vNormal;
varying vec3 vWorld;
varying float vHeight;
varying float vBlobY;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
  vHeight = aHeight;
  vBlobY = aBlobY;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const PUFF_FRAG = /* glsl */ `
uniform vec3 uLit;
uniform vec3 uShade;
uniform vec3 uShadeDeep;
uniform vec3 uWarm;
uniform vec3 uSunDir;
varying vec3 vNormal;
varying vec3 vWorld;
varying float vHeight;
varying float vBlobY;

void main() {
  vec3 n = normalize(vNormal);
  float sun = dot(n, uSunDir);
  float up = n.y;

  // Artistic cel lighting: sky from above + sun + height inside the cluster +
  // height inside its own lobe. Fairly tight smoothsteps give a two-tone
  // paper-cut feel (white crown, pale aqua belly) without hard ink lines.
  float m = 0.54 + 0.22 * up + 0.26 * sun + 0.26 * (vHeight - 0.42) + 0.14 * vBlobY;
  m = clamp(m, 0.0, 1.0);

  vec3 col = mix(uShadeDeep, uShade, smoothstep(0.0, 0.22, m));
  col = mix(col, uLit, smoothstep(0.35, 0.54, m));
  col = mix(col, uWarm, smoothstep(0.8, 0.98, m) * 0.85);

  // Faint paper-white rim on the sunlit silhouette for an airy edge.
  vec3 vdir = normalize(cameraPosition - vWorld);
  float rim = 1.0 - clamp(dot(n, vdir), 0.0, 1.0);
  rim *= rim;
  col = mix(col, uLit, rim * 0.22 * smoothstep(-0.35, 0.45, sun + 0.25));

  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}
`;

const BLOB_BASE = new THREE.SphereGeometry(1, 16, 12);
const _m4 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _tmpVec = new THREE.Vector3();
// Last rendered camera position (updated by the dome's onBeforeRender); used to
// fade clouds out smoothly when the orbiting camera flies right up to them.
const _camPos = new THREE.Vector3(0, 1e6, 0);

// ---------------------------------------------------------------------------
// Canvas painters (soft watercolor clouds, wisps, auras, sparkles)
// ---------------------------------------------------------------------------
/** Elliptical radial-gradient puff. stops = [[offset, cssColor], ...]. */
function drawSoftPuff(ctx, x, y, rx, ry, stops, rot = 0) {
  ctx.save();
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  ctx.scale(rx, ry);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  for (let i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 1, 0, TAU);
  ctx.fill();
  ctx.restore();
}

/**
 * Soft, feathered cumulus silhouette painted as layered radial gradients.
 * Painted in abstract units (y up, width ~1), then fitted into the canvas.
 * White body, aqua underside and a cream crown (both tints clipped to the paint).
 */
function paintWatercolorCloud(ctx, W, H, rng, opts = {}) {
  const o = {
    puffs: 18,
    span: 0.95,
    crown: 0.28,
    alpha: 0.84,
    core: 0.95,
    shade: 0.6,
    warm: 0.5,
    body: 0.94,
    feather: 0.9,
    ...opts,
  };
  ctx.clearRect(0, 0, W, H);
  const list = [];
  const push = (x, y, rx, ry) => list.push({ x, y, rx, ry });
  const k = Math.sqrt(o.puffs / 18);

  // 1) solid interior fillers so the painted body never opens into a ring
  push(randRange(rng, -0.05, 0.05), 0.06, 0.3 * o.span, 0.17);
  push(randRange(rng, -0.22, -0.14), 0.05, 0.22 * o.span, 0.15);
  push(randRange(rng, 0.14, 0.22), 0.05, 0.22 * o.span, 0.15);
  push(randRange(rng, -0.08, 0.08), 0.18, 0.22 * o.span, 0.17);
  push(randRange(rng, -0.04, 0.04), 0.275, 0.15 * o.span, 0.13);

  // 2) crown: bumpy puffs along a mound arc
  const nTop = Math.round(8 * k) + 1;
  const shift = randRange(rng, -0.07, 0.07);
  for (let i = 0; i < nTop; i++) {
    const u = (i + 0.5) / nTop - 0.5;
    const bulge = Math.pow(Math.max(0, Math.cos((u - shift) * Math.PI * 0.98)), 0.8);
    const r = randRange(rng, 0.1, 0.135) * (0.82 + 0.34 * bulge);
    push(
      (u * 0.86 + shift * 0.5) * o.span * (0.86 + 0.26 * bulge) + randRange(rng, -0.02, 0.02),
      0.125 + bulge * o.crown * randRange(rng, 0.82, 1.03) + randRange(rng, -0.015, 0.02),
      r * randRange(rng, 1.04, 1.22),
      r * randRange(rng, 0.9, 1.04)
    );
  }

  // 3) base row: fat flattened lobes forming the flat(ish) bottom
  const nBase = Math.round(5 * k) + 1;
  for (let i = 0; i < nBase; i++) {
    const u = (i + 0.5) / nBase - 0.5;
    const e = Math.abs(u) * 2;
    const r = randRange(rng, 0.115, 0.155) * (1 - 0.22 * e);
    push(
      u * 0.9 * o.span + randRange(rng, -0.02, 0.02),
      -0.015 + randRange(rng, -0.015, 0.015) - 0.02 * e,
      r * randRange(rng, 1.3, 1.55),
      r * randRange(rng, 0.86, 1.0)
    );
  }

  // 4) shoulder puffs for a wider, cuter silhouette
  for (let i = 0; i < 2; i++) {
    const side = i === 0 ? -1 : 1;
    const r = randRange(rng, 0.085, 0.11);
    push(side * randRange(rng, 0.34, 0.42) * o.span, randRange(rng, 0.02, 0.1), r * 1.25, r);
  }

  // fit abstract cloud into the canvas (including the feathered halo)
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of list) {
    minX = Math.min(minX, p.x - p.rx * 1.36);
    maxX = Math.max(maxX, p.x + p.rx * 1.36);
    minY = Math.min(minY, p.y - p.ry * 1.36);
    maxY = Math.max(maxY, p.y + p.ry * 1.36);
  }
  const s = Math.min((W * 0.97) / (maxX - minX), (H * 0.97) / (maxY - minY));
  const ox = W * 0.5 - (minX + maxX) * 0.5 * s;
  const oy = H * 0.5 + (minY + maxY) * 0.5 * s;
  const X = (x) => ox + x * s;
  const Y = (y) => oy - y * s;

  // 1) airy feathered aura
  for (const p of list) {
    drawSoftPuff(ctx, X(p.x), Y(p.y), p.rx * s * 1.32, p.ry * s * 1.32, [
      [0, `rgba(255,255,255,${0.42 * o.alpha})`],
      [0.58, `rgba(255,255,255,${0.27 * o.alpha})`],
      [0.85, `rgba(255,253,247,${0.08 * o.alpha})`],
      [1, 'rgba(255,253,247,0)'],
    ]);
  }
  // 1b) interior cores: big soft blobs that guarantee a hole-free body where puffs meet
  const cores = [
    [-0.2, 0.08, 0.27, 0.2],
    [0.18, 0.09, 0.27, 0.2],
    [-0.08, 0.22, 0.28, 0.19],
    [0.14, 0.2, 0.24, 0.17],
    [0.0, 0.05, 0.31, 0.16],
  ];
  for (const c of cores) {
    drawSoftPuff(ctx, X(c[0] * o.span), Y(c[1]), c[2] * o.span * s, c[3] * s, [
      [0, `rgba(255,255,255,${0.97 * o.core})`],
      [0.74, `rgba(255,255,255,${0.94 * o.core})`],
      [0.9, `rgba(255,254,249,${0.6 * o.core})`],
      [1, 'rgba(255,253,246,0)'],
    ]);
  }
  // 2) body: dense enough to read as a painted cloud, with a watercolor-soft rim
  const body = o.body;
  const feather = o.feather;
  for (const p of list) {
    drawSoftPuff(ctx, X(p.x), Y(p.y - p.ry * 0.05), p.rx * s * body, p.ry * s * body, [
      [0, `rgba(255,255,255,${0.98 * o.core})`],
      [0.78, `rgba(255,255,255,${0.95 * o.core})`],
      [feather, `rgba(255,254,250,${0.62 * o.core})`],
      [0.97, `rgba(255,253,246,${0.2 * o.core})`],
      [1, 'rgba(255,253,246,0)'],
    ]);
  }
  // 3) cool belly + cream crown, clipped to existing paint so the silhouette stays soft
  ctx.globalCompositeOperation = 'source-atop';
  for (const p of list) {
    if (p.y < 0.1) {
      drawSoftPuff(ctx, X(p.x), Y(p.y - p.ry * 0.62), p.rx * s * 1.28, p.ry * s * 0.8, [
        [0, `rgba(140,196,222,${0.72 * o.shade})`],
        [0.55, `rgba(168,214,232,${0.42 * o.shade})`],
        [1, 'rgba(190,228,240,0)'],
      ]);
    }
  }
  for (const p of list) {
    if (p.y > 0.14) {
      drawSoftPuff(ctx, X(p.x - p.rx * 0.14), Y(p.y + p.ry * 0.34), p.rx * s * 0.82, p.ry * s * 0.62, [
        [0, `rgba(255,247,222,${0.5 * o.warm})`],
        [0.6, `rgba(255,249,230,${0.22 * o.warm})`],
        [1, 'rgba(255,250,235,0)'],
      ]);
    }
  }
  ctx.globalCompositeOperation = 'source-over';
}

/** Long feathered brush streaks for high wisps / low horizon cloud bands. */
function paintWisp(ctx, W, H, rng) {
  ctx.clearRect(0, 0, W, H);
  const n = 11;
  // long soft brush veils
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const edge = Math.abs(u - 0.5) * 2;
    const cx = W * (0.5 + randRange(rng, -0.1, 0.1));
    const cy = H * (0.46 + randRange(rng, -0.16, 0.16));
    const len = W * randRange(rng, 0.19, 0.3) * (1 - 0.28 * edge);
    const th = H * randRange(rng, 0.1, 0.17) * (1 - 0.25 * edge);
    drawSoftPuff(
      ctx, cx, cy, len, th,
      [
        [0, 'rgba(255,255,255,0.44)'],
        [0.5, 'rgba(255,255,255,0.28)'],
        [0.82, 'rgba(255,254,250,0.08)'],
        [1, 'rgba(255,254,250,0)'],
      ],
      randRange(rng, -0.05, 0.05)
    );
  }
  // thin bright filaments
  for (let i = 0; i < 8; i++) {
    const cx = W * (0.5 + randRange(rng, -0.12, 0.12));
    const cy = H * (0.46 + randRange(rng, -0.15, 0.15));
    const len = W * randRange(rng, 0.13, 0.25);
    const th = H * randRange(rng, 0.028, 0.055);
    drawSoftPuff(
      ctx, cx, cy, len, th,
      [
        [0, 'rgba(255,255,255,0.72)'],
        [0.5, 'rgba(255,255,255,0.4)'],
        [1, 'rgba(255,255,255,0)'],
      ],
      randRange(rng, -0.06, 0.06)
    );
  }
  // small curled tails
  for (let i = 0; i < 4; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const cx = W * (0.5 + side * randRange(rng, 0.24, 0.33));
    const cy = H * (0.46 + randRange(rng, -0.1, 0.1));
    const len = W * randRange(rng, 0.06, 0.1);
    const th = H * randRange(rng, 0.035, 0.06);
    drawSoftPuff(
      ctx, cx, cy, len, th,
      [
        [0, 'rgba(255,255,255,0.4)'],
        [0.55, 'rgba(255,255,255,0.2)'],
        [1, 'rgba(255,255,255,0)'],
      ],
      side * randRange(rng, 0.35, 0.6)
    );
  }
  // clipped tints: aqua belly, cream crown
  ctx.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 5; i++) {
    const cx = W * (0.5 + randRange(rng, -0.22, 0.22));
    const cy = H * randRange(rng, 0.58, 0.74);
    const len = W * randRange(rng, 0.12, 0.22);
    const th = H * randRange(rng, 0.08, 0.14);
    drawSoftPuff(
      ctx, cx, cy, len, th,
      [
        [0, 'rgba(156,206,228,0.68)'],
        [0.6, 'rgba(176,219,235,0.34)'],
        [1, 'rgba(190,228,240,0)'],
      ],
      randRange(rng, -0.04, 0.04)
    );
  }
  for (let i = 0; i < 4; i++) {
    const cx = W * (0.5 + randRange(rng, -0.2, 0.2));
    const cy = H * randRange(rng, 0.24, 0.38);
    const len = W * randRange(rng, 0.12, 0.2);
    const th = H * randRange(rng, 0.06, 0.11);
    drawSoftPuff(
      ctx, cx, cy, len, th,
      [
        [0, 'rgba(255,248,228,0.55)'],
        [1, 'rgba(255,248,228,0)'],
      ],
      randRange(rng, -0.04, 0.04)
    );
  }
  ctx.globalCompositeOperation = 'source-over';
}

function makeCloudTexture(seed, opts) {
  const rng = mulberry32(seed);
  return canvasTexture(512, 256, (ctx, W, H) => paintWatercolorCloud(ctx, W, H, rng, opts), { anisotropy: 4 });
}

function makeAuraTexture(seed) {
  const rng = mulberry32(seed);
  return canvasTexture(256, 192, (ctx, W, H) => paintWatercolorCloud(ctx, W, H, rng, {
    puffs: 10, span: 0.8, crown: 0.26, alpha: 0.55, core: 0.5, shade: 0.4, warm: 0.3,
    body: 0.9, feather: 0.76,
  }), { anisotropy: 2 });
}

function makeWispTexture(seed) {
  const rng = mulberry32(seed);
  return canvasTexture(1024, 192, (ctx, W, H) => paintWisp(ctx, W, H, rng), { anisotropy: 4 });
}

function makeSparkleTexture() {
  return canvasTexture(128, 128, (ctx, W, H) => {
    ctx.clearRect(0, 0, W, H);
    const cx = W / 2;
    const cy = H / 2;
    const arm = (angle, len, thick, a) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.scale(len, thick);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, `rgba(255,252,236,${a})`);
      g.addColorStop(0.3, `rgba(255,247,220,${a * 0.72})`);
      g.addColorStop(0.68, `rgba(255,242,206,${a * 0.24})`);
      g.addColorStop(1, 'rgba(255,242,206,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 1, 0, TAU);
      ctx.fill();
      ctx.restore();
    };
    arm(0, 60, 8.5, 0.95);
    arm(Math.PI / 2, 60, 8.5, 0.95);
    arm(Math.PI / 4, 34, 5.5, 0.6);
    arm(-Math.PI / 4, 34, 5.5, 0.6);
    drawSoftPuff(ctx, cx, cy, 24, 24, [
      [0, 'rgba(255,255,248,1)'],
      [0.4, 'rgba(255,248,224,0.72)'],
      [1, 'rgba(255,242,206,0)'],
    ]);
  }, { anisotropy: 2 });
}

// ---------------------------------------------------------------------------
// Cumulus blob generation (abstract units, width ~1.25, y up, bottom near 0)
// ---------------------------------------------------------------------------
function generateCumulusBlobs(rng) {
  const blobs = [];
  const add = (x, y, rx, ry, rz) => blobs.push({ x, y, z: randRange(rng, -0.035, 0.035), rx, ry, rz });
  const peak = randRange(rng, -0.07, 0.07);
  const stretch = randRange(rng, 0.92, 1.1);

  // inner core blob (fills gaps between the base lobes without poking out as a saucer)
  add(randRange(rng, -0.02, 0.02), 0.17, 0.3 * stretch, 0.135, 0.19);

  // base row (4 big lobes)
  for (let i = 0; i < 4; i++) {
    const u = i / 3 - 0.5;
    const e = Math.abs(u) * 2;
    const rx = randRange(rng, 0.19, 0.235) * (1 - 0.22 * e);
    const ry = randRange(rng, 0.165, 0.2) * (1 - 0.16 * e);
    add(u * 0.78 * stretch + randRange(rng, -0.025, 0.025), 0.165 + randRange(rng, -0.012, 0.02), rx, ry, rx * randRange(rng, 0.72, 0.86));
  }

  // crown (3-4 puffs along a mound)
  const nTop = 3 + (rng() < 0.6 ? 1 : 0);
  for (let i = 0; i < nTop; i++) {
    const u = i / (nTop - 1) - 0.5;
    const bulge = Math.max(0, 1 - Math.abs(u - peak * 2.2) / 0.5);
    const r = (0.145 + 0.07 * bulge) * randRange(rng, 0.93, 1.07);
    add(
      (u * 0.6 + peak) * stretch + randRange(rng, -0.02, 0.02),
      0.3 + bulge * 0.13 + randRange(rng, -0.012, 0.015),
      r * randRange(rng, 1.04, 1.2),
      r * randRange(rng, 0.9, 1.04),
      r * randRange(rng, 0.8, 0.94)
    );
  }

  // topknot puff, sunk a little into the crown so it reads as one silhouette
  const kr = randRange(rng, 0.08, 0.108);
  add((peak + randRange(rng, -0.07, 0.07)) * stretch, 0.42 + randRange(rng, -0.02, 0.02), kr * 1.12, kr, kr * 0.9);

  // asymmetric shoulder
  if (rng() < 0.8) {
    const side = rng() < 0.5 ? -1 : 1;
    const r = randRange(rng, 0.095, 0.13);
    add(side * randRange(rng, 0.27, 0.34) * stretch, 0.255 + randRange(rng, -0.02, 0.025), r * 1.15, r * 0.95, r * 0.85);
  }
  // occasional small low bump on a flank
  if (rng() < 0.4) {
    const side = rng() < 0.5 ? -1 : 1;
    const r = randRange(rng, 0.09, 0.115);
    add(side * randRange(rng, 0.35, 0.4) * stretch, 0.165 + randRange(rng, -0.01, 0.015), r * 1.15, r * 0.85, r * 0.82);
  }
  return blobs;
}

/**
 * Merge the blobs into one BufferGeometry scaled to targetWidth, bottom at y=0.
 * Adds `aBlobY` (-1..1, height inside the blob's own sphere) and `aHeight`
 * (0..1, height inside the whole cluster) for the cel shader.
 */
function buildCumulusGeometry(blobs, targetWidth) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  for (const b of blobs) {
    minX = Math.min(minX, b.x - b.rx);
    maxX = Math.max(maxX, b.x + b.rx);
    minY = Math.min(minY, b.y - b.ry);
  }
  const scale = targetWidth / Math.max(1e-4, maxX - minX);
  const shiftX = -(minX + maxX) * 0.5;
  const basePos = BLOB_BASE.attributes.position;
  const parts = [];

  for (const b of blobs) {
    const g = BLOB_BASE.clone();
    _p.set((b.x + shiftX) * scale, (b.y - minY) * scale, b.z * scale);
    _s.set(b.rx * scale, b.ry * scale, b.rz * scale);
    _m4.compose(_p, _q, _s);
    g.applyMatrix4(_m4);
    const count = g.attributes.position.count;
    const blobY = new Float32Array(count);
    for (let i = 0; i < count; i++) blobY[i] = basePos.getY(i);
    g.setAttribute('aBlobY', new THREE.BufferAttribute(blobY, 1));
    g.setAttribute('aHeight', new THREE.BufferAttribute(new Float32Array(count), 1));
    parts.push(g);
  }

  const merged = mergeGeometries(parts, false);
  for (const g of parts) g.dispose();
  if (!merged) return BLOB_BASE.clone();

  const pos = merged.attributes.position;
  const hAttr = merged.attributes.aHeight;
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < lo) lo = y;
    if (y > hi) hi = y;
  }
  const span = Math.max(1e-4, hi - lo);
  for (let i = 0; i < pos.count; i++) hAttr.setX(i, clamp((pos.getY(i) - lo) / span, 0, 1));
  hAttr.needsUpdate = true;
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

// ---------------------------------------------------------------------------
// Layout tables.  Azimuth is in degrees around +Y, measured from +Z toward +X.
// The default camera sits near az = 42 deg, so the puffy cumulus live mostly on
// the back/side arc (az 150..335) plus two high, far "front" clouds that only
// show up when the viewer orbits around.  Nothing crosses the default view of
// the diorama.
// ---------------------------------------------------------------------------
const CUMULUS = [
  // az: home azimuth, r: ring radius, y: baseline height, w: width (m),
  // sway: drift amplitude along the ring (m), period: seconds for one full sway (s).
  // Back-left / back arc
  { az: 172, r: 47, y: 12.6, w: 12.5, seed: 101, sway: 5.5, period: 185 },
  { az: 193, r: 55, y: 15.0, w: 19.0, seed: 202, sway: 8.5, period: 190 }, // hero behind the harbor
  { az: 215, r: 59, y: 20.0, w: 14.5, seed: 303, sway: 6.5, period: 200 },
  { az: 232, r: 51, y: 11.6, w: 16.0, seed: 404, sway: 8.0, period: 180 },
  { az: 253, r: 57, y: 17.0, w: 20.5, seed: 505, sway: 9.0, period: 195 },
  { az: 274, r: 49.5, y: 11.8, w: 11.0, seed: 606, sway: 5.5, period: 175 },
  // Left flank (-X / +Z)
  { az: 301, r: 52, y: 15.5, w: 17.0, seed: 707, sway: 7.0, period: 185 },
  { az: 327, r: 58, y: 22.0, w: 13.5, seed: 808, sway: 6.0, period: 200 },
  // Right flank (+X / -Z)
  { az: 108, r: 54, y: 16.0, w: 18.0, seed: 909, sway: 8.0, period: 180 },
  { az: 133, r: 49, y: 12.5, w: 13.0, seed: 1010, sway: 6.0, period: 175 },
  { az: 151, r: 61, y: 22.6, w: 15.5, seed: 1111, sway: 7.0, period: 195 },
  // Front arc: directly behind the default camera (az ~45) so it never enters
  // the default frame, plus two high/far clouds on either side of it.
  { az: 45, r: 66, y: 13.5, w: 16.5, seed: 1414, sway: 7.5, period: 190 },
  { az: 14, r: 63, y: 26.0, w: 16.0, seed: 1212, sway: 7.5, period: 190 },
  { az: 68, r: 64, y: 27.0, w: 15.0, seed: 1313, sway: 7.0, period: 195 },
];

// Big soft watercolor sprite clouds (2:1 texture, camera-facing). Placed in the
// azimuth gaps between the crisp 3D clusters so each layer reads on its own.
const SOFT_CLOUDS = [
  { az: 164, r: 66, y: 22.2, w: 32, seed: 21, variant: 0, op: 0.76, sway: 10, period: 195 },
  { az: 243, r: 68, y: 24.0, w: 35, seed: 32, variant: 1, op: 0.7, sway: 11, period: 205 },
  { az: 289, r: 69.5, y: 19.8, w: 28, seed: 43, variant: 2, op: 0.72, sway: 9, period: 180 },
  { az: 117, r: 65, y: 20.0, w: 30, seed: 54, variant: 0, op: 0.68, sway: 10, period: 190 },
];

// Long thin wispy streaks (1024x192 texture)
const WISPS = [
  { az: 186, r: 62, y: 21.8, w: 34, seed: 61, variant: 0, op: 0.62, rot: -0.1, sway: 11, period: 170 },
  { az: 228, r: 56, y: 27.5, w: 40, seed: 72, variant: 1, op: 0.55, rot: 0.07, sway: 14, period: 175 },
  { az: 262, r: 66, y: 24.5, w: 36, seed: 83, variant: 2, op: 0.6, rot: -0.05, sway: 12, period: 160 },
  { az: 314, r: 55, y: 24.0, w: 32, seed: 94, variant: 0, op: 0.52, rot: 0.1, sway: 11, period: 165 },
  { az: 122, r: 57, y: 26.5, w: 34, seed: 105, variant: 1, op: 0.55, rot: -0.08, sway: 12, period: 170 },
  { az: 28, r: 66, y: 27.5, w: 38, seed: 116, variant: 2, op: 0.5, rot: 0.06, sway: 13, period: 170 },
];

// Low, far, very flat cloud banks hugging the horizon
const HORIZON_BANDS = [
  { az: 196, r: 94, y: 6.8, w: 58, seed: 201, variant: 1, op: 0.5, rot: -0.03, sway: 7, period: 280 },
  { az: 232, r: 94, y: 6.8, w: 64, seed: 212, variant: 2, op: 0.42, rot: 0.04, sway: 8, period: 320 },
  { az: 292, r: 95, y: 6.0, w: 52, seed: 223, variant: 0, op: 0.46, rot: -0.04, sway: 6, period: 300 },
  { az: 308, r: 92, y: 5.8, w: 56, seed: 234, variant: 1, op: 0.42, rot: 0.03, sway: 7, period: 290 },
  { az: 150, r: 92, y: 5.6, w: 54, seed: 245, variant: 0, op: 0.4, rot: 0.02, sway: 7, period: 300 },
];

// Tiny twinkling glints on the far sky (world-fixed, radius ~95). Positions were
// solved from open-sky gaps of the main low-orbit views and all sit above (or
// far outside) the default camera frame.
const GLINTS = [
  { az: 193.8, el: 11.9, r: 95, size: 4.0, speed: 0.62, phase: 0.4, base: 0.9 },
  { az: 229.0, el: 6.7, r: 95, size: 3.4, speed: 0.85, phase: 2.1, base: 0.82 },
  { az: 241.3, el: 6.2, r: 95, size: 3.0, speed: 0.5, phase: 4.0, base: 0.8 },
  { az: 251.4, el: 13.3, r: 95, size: 4.4, speed: 0.74, phase: 1.2, base: 0.92 },
  { az: 292.2, el: 9.2, r: 95, size: 4.0, speed: 0.58, phase: 3.1, base: 0.88 },
  { az: 127.0, el: 11.3, r: 95, size: 4.0, speed: 0.66, phase: 5.0, base: 0.88 },
  { az: 97.9, el: 10.4, r: 95, size: 3.4, speed: 0.9, phase: 1.8, base: 0.8 },
];

// ---------------------------------------------------------------------------
// "Frame" clouds: low, small and soft, placed in the backdrop of the default
// camera framing (position ~30.8, 21, 34 looking down at the diorama).  Because
// the camera looks down, the visible sky sits below its horizon, so these hover
// low (y 0.6..3.5) on the back / left / right arc at r 31..42.  They sway only a
// metre or two and fade out whenever the camera comes close (see FADE_*).
// Screen boxes (1440x900 default view): UL ~[138-436, 31-231], UR ~[1023-1341,
// 24-235], all kept clear of the diorama silhouette.
// ---------------------------------------------------------------------------
const FRAME_CUMULUS = [
  { az: 262.0, r: 31.5, y: 0.65, w: 10.2, seed: 2101, sway: 1.5, period: 120 }, // upper-left
  { az: 181.5, r: 31.5, y: 0.85, w: 10.6, seed: 2102, sway: 1.6, period: 126 }, // upper-right
];
const FRAME_SOFT = [
  { az: 238, r: 37.0, y: 2.4, w: 16, seed: 2201, variant: 0, op: 0.92, sway: 2.0, period: 130 }, // above the warehouse roof
  { az: 222, r: 37.5, y: 2.5, w: 15, seed: 2202, variant: 1, op: 0.86, sway: 1.6, period: 140 }, // peeking over the hill trees
  { az: 176, r: 38.0, y: 2.0, w: 16, seed: 2203, variant: 2, op: 0.9, sway: 2.0, period: 135 }, // right edge, under the right cumulus
  { az: 271, r: 34.5, y: 1.7, w: 14, seed: 2204, variant: 1, op: 0.84, sway: 1.8, period: 128 }, // left edge bank
];
const FRAME_WISPS = [
  { az: 252, r: 40.0, y: 2.0, w: 30, seed: 2301, variant: 0, op: 0.86, rot: -0.157, sway: 2.2, period: 125 }, // diagonal, upper-left
  { az: 190, r: 40.0, y: 2.4, w: 30, seed: 2302, variant: 1, op: 0.86, rot: 0.157, sway: 2.2, period: 132 }, // diagonal, upper-right
  { az: 219, r: 42.0, y: 2.9, w: 26, seed: 2303, variant: 2, op: 0.8, rot: -0.05, sway: 2.0, period: 118 }, // thin, top-centre
];

const FADE_NEAR = 20; // m: clouds are fully dissolved inside this camera distance
const FADE_FAR = 38; // m: fully visible beyond this camera distance

// ---------------------------------------------------------------------------
// Drift helpers
// ---------------------------------------------------------------------------
function placeDrifter(d, t, windPhase) {
  // Bounded sway along the ring: az(t) = az0 + swing * sin(omega * windPhase + phase).
  // Smooth, wind-driven and periodic; peak tangential speed = def.sway * omega (m/s).
  const az = d.az0 + d.swing * Math.sin(d.omega * windPhase + d.phase);
  const bob = d.bob ? Math.sin(t * d.bobSpeed + d.bobPhase) * d.bob : 0;
  const px = Math.sin(az) * d.r;
  const pz = Math.cos(az) * d.r;
  const py = d.y + bob;
  d.obj.position.set(px, py, pz);
  if (d.align) d.obj.rotation.y = az + d.yaw0;

  // Camera-proximity fade: dissolve a cloud that the orbiting camera flies into.
  if (d.fade) {
    const dx = px - _camPos.x;
    const dy = py - _camPos.y;
    const dz = pz - _camPos.z;
    const f = smoothstep(d.fadeNear, d.fadeFar, Math.sqrt(dx * dx + dy * dy + dz * dz));
    if (f < 0.012) {
      d.obj.visible = false;
    } else {
      d.obj.visible = true;
      if (d.sprite) {
        d.obj.material.opacity = d.baseOpacity * f;
        const k = 0.82 + 0.18 * f;
        d.obj.scale.set(d.baseW * k, d.baseH * k, 1);
      } else {
        d.obj.scale.setScalar(f);
      }
    }
  }
}

/**
 * Atmosphere coupling: ATMOS.sun (cloud veils passing over the sun) and
 * ATMOS.wind (slow breeze swell). ATMOS.rain and ATMOS.time are left alone.
 */
function sampleAtmosphere(t) {
  const veil =
    0.56 * Math.sin((t * TAU) / 25.0 + 0.7) +
    0.3 * Math.sin((t * TAU) / 18.0 + 2.1) +
    0.14 * Math.sin((t * TAU) / 34.0 + 4.2);
  ATMOS.sun = clamp(0.94 + 0.13 * veil, ATMO_SUN_MIN, ATMO_SUN_MAX);

  const gust =
    0.62 * Math.sin((t * TAU) / 23.0 + 1.1) +
    0.38 * Math.sin((t * TAU) / 35.0 + 3.4);
  ATMOS.wind = clamp(1.01 + 0.14 * gust, 0.88, 1.14);
}

// ---------------------------------------------------------------------------
// createSky
// ---------------------------------------------------------------------------
export function createSky() {
  const group = new THREE.Group();
  group.name = 'sky';

  // ---------------- sky dome ----------------
  const domeMat = new THREE.ShaderMaterial({
    uniforms: {
      uZenith: { value: new THREE.Color(COLORS.skyTop) }, // #aee3f0
      uMid: { value: new THREE.Color(COLORS.skyMid) }, // #d9f4f3
      uHorizon: { value: new THREE.Color(COLORS.skyHorizon) }, // #fff8e9
      uCyanTop: { value: new THREE.Color(0xafe3f1) }, // luminous cyan just under the horizon line
      uSeaSoft: { value: new THREE.Color(0xc8ecf3) }, // soft aqua pool behind the diorama
      uSeaDeep: { value: new THREE.Color(0xaadcea) }, // gentle depth toward the bottom of the backdrop
      uWashCool: { value: new THREE.Color(0x9ed9ec) },
      uWashWarm: { value: new THREE.Color(0xfffcf3) },
      uWarmGold: { value: new THREE.Color(0xffe5b8) }, // cream-gold low wash
      uWarmDir: { value: WARM_DIR.clone() },
      uSunWarm: { value: new THREE.Color(COLORS.sun) }, // #fff1c2
      uSunCore: { value: new THREE.Color(0xfffbe8) },
      uSunDir: { value: SUN_DIR.clone() },
      uSunXZ: { value: SUN_XZ.clone() },
      uTime: { value: 0 },
      uSunGain: { value: 1 },
    },
    vertexShader: DOME_VERT,
    fragmentShader: DOME_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
    toneMapped: false, // exact palette colors regardless of the scene's tone mapping
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(DOME_RADIUS, 48, 32), domeMat);
  dome.name = 'sky-dome';
  dome.renderOrder = -100;
  dome.frustumCulled = false;
  dome.castShadow = false;
  dome.receiveShadow = false;
  // Keep the dome centred on whichever camera is rendering it, then let the
  // shader use the world-space view ray so the gradient stays horizon-anchored.
  // (Renderer calls onBeforeRender right before recomputing modelViewMatrix.)
  dome.onBeforeRender = function (_renderer, _scene, camera) {
    _camPos.copy(camera.position);
    const parent = dome.parent;
    if (parent) {
      parent.updateWorldMatrix(true, false);
      _tmpVec.copy(camera.position);
      parent.worldToLocal(_tmpVec);
      dome.position.copy(_tmpVec);
    } else {
      dome.position.copy(camera.position);
    }
    dome.updateMatrixWorld(true);
  };
  group.add(dome);

  const cloudGroup = new THREE.Group();
  cloudGroup.name = 'sky-cumulus';
  group.add(cloudGroup);
  const softGroup = new THREE.Group();
  softGroup.name = 'sky-soft-clouds';
  group.add(softGroup);
  const glintGroup = new THREE.Group();
  glintGroup.name = 'sky-glints';
  group.add(glintGroup);

  const drifters = [];
  function addDrifter(obj, def, extra = {}) {
    const omega = TAU / (def.period ?? 180);
    const isSprite = obj.isSprite === true;
    const d = {
      obj,
      az0: def.az * DEG,
      r: def.r,
      y: def.y,
      swing: (def.sway ?? 6) / def.r, // azimuth half-amplitude (rad) for `sway` metres
      omega, // sway angular frequency (rad/s) at ATMOS.wind = 1
      phase: extra.phase ?? 0,
      bob: extra.bob ?? 0,
      bobSpeed: extra.bobSpeed ?? 0.24,
      bobPhase: extra.bobPhase ?? 0,
      align: extra.align ?? false,
      yaw0: extra.yaw0 ?? 0,
      fade: extra.fade ?? true,
      fadeNear: extra.fadeNear ?? FADE_NEAR,
      fadeFar: extra.fadeFar ?? FADE_FAR,
      sprite: isSprite,
      baseOpacity: extra.baseOpacity ?? (isSprite ? obj.material.opacity : 1),
      baseW: obj.scale.x,
      baseH: obj.scale.y,
    };
    drifters.push(d);
    placeDrifter(d, 0, 0);
    return d;
  }

  function makeSprite(tex, w, h, opacity, rotation = 0) {
    const mat = new THREE.SpriteMaterial({
      map: tex,
      color: 0xffffff,
      transparent: true,
      opacity,
      depthWrite: false,
      depthTest: true,
      fog: false,
      toneMapped: false,
    });
    mat.rotation = rotation;
    const sp = new THREE.Sprite(mat);
    sp.scale.set(w, h, 1);
    sp.frustumCulled = false;
    return sp;
  }

  // ---------------- 3D cel-shaded cumulus ----------------
  const puffMat = new THREE.ShaderMaterial({
    uniforms: {
      uLit: { value: new THREE.Color(0xffffff) },
      // Pale-aqua cel tones, a touch deeper than COLORS.cloudShade so the two-tone
      // read survives the scene's bloom + watercolor grade.
      uShade: { value: new THREE.Color(0xaad5e3) },
      uShadeDeep: { value: new THREE.Color(0x92c7dc) },
      uWarm: { value: new THREE.Color(0xfff3d3) },
      uSunDir: { value: SUN_DIR.clone() },
    },
    vertexShader: PUFF_VERT,
    fragmentShader: PUFF_FRAG,
    side: THREE.FrontSide,
    depthWrite: true,
    depthTest: true,
    fog: false,
    toneMapped: false,
  });

  const auraMats = [makeAuraTexture(701), makeAuraTexture(702)].map((tex, i) => new THREE.SpriteMaterial({
    map: tex,
    color: 0xffffff,
    transparent: true,
    opacity: i === 0 ? 0.36 : 0.32,
    depthWrite: false,
    depthTest: true,
    fog: false,
    toneMapped: false,
  }));

  for (const def of CUMULUS) {
    const rng = mulberry32(def.seed * 7919 + 17);
    const geo = buildCumulusGeometry(generateCumulusBlobs(rng), def.w);
    const height = geo.boundingBox.max.y;

    const mesh = new THREE.Mesh(geo, puffMat);
    mesh.name = `cumulus-mesh-${def.az}`;
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = false;

    const g = new THREE.Group();
    g.name = `cumulus-${def.az}`;
    g.add(mesh);

    // soft watercolor bleed / vapor aura around the crisp cel cloud
    const aura = new THREE.Sprite(auraMats[rng() < 0.5 ? 0 : 1]);
    aura.name = 'cumulus-aura';
    aura.scale.set(def.w * 1.62, def.w * 1.22, 1);
    aura.position.set(0, height * 0.5, 0);
    aura.frustumCulled = false;
    g.add(aura);

    cloudGroup.add(g);
    addDrifter(g, def, {
      phase: randRange(rng, 0, TAU),
      align: true,
      yaw0: randRange(rng, -0.16, 0.16),
      bob: randRange(rng, 0.12, 0.26),
      bobSpeed: randRange(rng, 0.16, 0.26),
      bobPhase: randRange(rng, 0, TAU),
    });
  }

  // ---------------- soft watercolor sprite clouds ----------------
  const softTextures = [
    makeCloudTexture(501, { puffs: 18, alpha: 0.86, core: 0.97, shade: 0.85, warm: 0.55 }),
    makeCloudTexture(502, { puffs: 16, crown: 0.36, alpha: 0.86, core: 0.97, shade: 0.85, warm: 0.55 }),
    makeCloudTexture(503, { puffs: 20, crown: 0.27, alpha: 0.86, core: 0.97, shade: 0.85, warm: 0.55 }),
  ];
  for (const def of SOFT_CLOUDS) {
    const tex = softTextures[def.variant % softTextures.length];
    const sp = makeSprite(tex, def.w, def.w * 0.5, def.op);
    sp.name = `soft-cloud-${def.az}`;
    softGroup.add(sp);
    addDrifter(sp, def, { phase: def.seed * 0.7, bob: 0.2, bobSpeed: 0.13, bobPhase: def.seed });
  }

  // ---------------- wisps & distant horizon bands ----------------
  const wispTextures = [makeWispTexture(601), makeWispTexture(602), makeWispTexture(603)];
  const wispAspect = 192 / 1024;
  for (const def of WISPS) {
    const tex = wispTextures[def.variant % wispTextures.length];
    const sp = makeSprite(tex, def.w, def.w * wispAspect, def.op, def.rot);
    sp.name = `wisp-${def.az}`;
    softGroup.add(sp);
    addDrifter(sp, def, { phase: def.seed * 0.5, bob: 0.15, bobSpeed: 0.12, bobPhase: def.seed * 0.7 });
  }
  for (const def of HORIZON_BANDS) {
    const tex = wispTextures[def.variant % wispTextures.length];
    const sp = makeSprite(tex, def.w, def.w * wispAspect * 0.95, def.op, def.rot);
    sp.name = `horizon-band-${def.az}`;
    softGroup.add(sp);
    addDrifter(sp, def, { phase: def.seed * 0.3 });
  }

  // ---------------- default-framing ("frame") clouds ----------------
  for (const def of FRAME_CUMULUS) {
    const rng = mulberry32(def.seed * 7919 + 17);
    const geo = buildCumulusGeometry(generateCumulusBlobs(rng), def.w);
    const height = geo.boundingBox.max.y;

    const mesh = new THREE.Mesh(geo, puffMat);
    mesh.name = `frame-cumulus-mesh-${def.az}`;
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = false;

    const g = new THREE.Group();
    g.name = `frame-cumulus-${def.az}`;
    g.add(mesh);

    const aura = new THREE.Sprite(auraMats[rng() < 0.5 ? 0 : 1]);
    aura.name = 'cumulus-aura';
    aura.scale.set(def.w * 1.62, def.w * 1.22, 1);
    aura.position.set(0, height * 0.5, 0);
    aura.frustumCulled = false;
    g.add(aura);

    cloudGroup.add(g);
    addDrifter(g, def, {
      phase: randRange(rng, 0, TAU),
      align: true,
      yaw0: randRange(rng, -0.14, 0.14),
      bob: randRange(rng, 0.06, 0.12),
      bobSpeed: randRange(rng, 0.2, 0.28),
      bobPhase: randRange(rng, 0, TAU),
    });
  }
  for (const def of FRAME_SOFT) {
    const tex = softTextures[def.variant % softTextures.length];
    const sp = makeSprite(tex, def.w, def.w * 0.5, def.op);
    sp.name = `frame-soft-cloud-${def.az}`;
    softGroup.add(sp);
    addDrifter(sp, def, { phase: def.seed * 0.5, bob: 0.08, bobSpeed: 0.15, bobPhase: def.seed });
  }
  for (const def of FRAME_WISPS) {
    const tex = wispTextures[def.variant % wispTextures.length];
    const sp = makeSprite(tex, def.w, def.w * wispAspect, def.op, def.rot);
    sp.name = `frame-wisp-${def.az}`;
    softGroup.add(sp);
    addDrifter(sp, def, { phase: def.seed * 0.4, bob: 0.07, bobSpeed: 0.14, bobPhase: def.seed * 0.6 });
  }

  // ---------------- twinkling glints ----------------
  const sparkleTex = makeSparkleTexture();
  const glints = [];
  for (const def of GLINTS) {
    const mat = new THREE.SpriteMaterial({
      map: sparkleTex,
      color: 0xfff6dc,
      transparent: true,
      opacity: def.base,
      blending: THREE.AdditiveBlending, // sunlit glint: brightens the pastel sky toward warm white
      depthWrite: false,
      depthTest: true,
      fog: false,
      toneMapped: false,
    });
    const sp = new THREE.Sprite(mat);
    const az = def.az * DEG;
    const el = def.el * DEG;
    sp.position.set(
      Math.cos(el) * Math.sin(az) * def.r,
      Math.sin(el) * def.r,
      Math.cos(el) * Math.cos(az) * def.r
    );
    sp.scale.set(def.size, def.size, 1);
    sp.frustumCulled = false;
    sp.name = `glint-${def.az}`;
    glintGroup.add(sp);
    glints.push({ mat, sprite: sp, size: def.size, speed: def.speed, phase: def.phase, base: def.base });
  }

  // ---------------- per-frame update ----------------
  let windPhase = 0;
  const timeU = domeMat.uniforms.uTime;
  const sunU = domeMat.uniforms.uSunGain;

  function sunGainNow() {
    return clamp((ATMOS.sun - ATMO_SUN_MIN) / (ATMO_SUN_MAX - ATMO_SUN_MIN), 0, 1);
  }

  function tick(t) {
    sampleAtmosphere(t);
    timeU.value = t;
    // the dome's warm halo breathes a little in sync with the sun strength
    sunU.value = 0.84 + 0.28 * sunGainNow();
  }

  function applyDrifters(t, dt) {
    const step = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
    // Clouds sway with the (slowly varying) wind; integrate so speed changes stay smooth.
    windPhase += step * ATMOS.wind;
    for (let i = 0; i < drifters.length; i++) placeDrifter(drifters[i], t, windPhase);
    const gain = sunGainNow();
    for (let i = 0; i < glints.length; i++) {
      const g = glints[i];
      const tw = 0.5 + 0.5 * Math.sin(t * g.speed + g.phase);
      const tw2 = tw * tw;
      g.mat.opacity = clamp(g.base * (0.3 + 0.7 * tw2) * (0.8 + 0.2 * gain), 0, 1);
      const sc = g.size * (0.8 + 0.28 * tw2);
      g.sprite.scale.set(sc, sc, 1);
    }
  }

  // consistent initial state (t = 0) before the first update tick
  tick(0);
  applyDrifters(0, 0);

  onUpdate((t, dt) => {
    tick(t);
    applyDrifters(t, dt);
  });

  return group;
}
