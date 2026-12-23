import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { COLORS, CAMERA, LIGHTS, ATMOS } from './core/constants.js';
import { runUpdates, clamp } from './core/utils.js';
import { createPostPipeline } from './core/post.js';
import { optimizeStatic, namedDynamic } from './core/optimize.js';
import { decorateBoats } from './world/extras.js';

const canvas = document.getElementById('stage');

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance',
});
const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.75);
renderer.setPixelRatio(pixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.96;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
// Shadows are refreshed at half rate in the render loop (world is nearly static).
renderer.shadowMap.autoUpdate = false;
renderer.setClearColor(COLORS.skyMid, 1);

const scene = new THREE.Scene();
scene.background = new THREE.Color(COLORS.skyMid);
// Very light aerial haze; the base itself stays crisp.
scene.fog = new THREE.FogExp2(COLORS.fog, 0.0026);

const camera = new THREE.PerspectiveCamera(CAMERA.fov, window.innerWidth / window.innerHeight, CAMERA.near, CAMERA.far);
// Layer 0 = everything that must appear in the water/puddle mirror passes.
// Layer 1 = fine details (ink lines, glass, glows, background fx) seen only by
// the main camera — big win for the two planar-reflection passes.
camera.layers.enable(1);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(...CAMERA.target);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.rotateSpeed = 0.62;
controls.zoomSpeed = 0.85;
controls.panSpeed = 0.7;
controls.screenSpacePanning = false;
controls.minDistance = CAMERA.minDistance;
controls.maxDistance = CAMERA.maxDistance;
controls.minPolarAngle = 0.16;
controls.maxPolarAngle = 1.47;

// On narrow / portrait windows pull the camera back so the whole square base
// stays in frame. Only applied until the visitor starts orbiting themselves.
const fitState = { interacted: false };
function applyCameraFit() {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const factor = clamp(1.5 / Math.max(aspect, 0.34), 1, 2.45);
  const offset = new THREE.Vector3(
    CAMERA.position[0] - CAMERA.target[0],
    CAMERA.position[1] - CAMERA.target[1],
    CAMERA.position[2] - CAMERA.target[2]
  ).multiplyScalar(factor);
  controls.target.set(...CAMERA.target);
  camera.position.set(CAMERA.target[0] + offset.x, CAMERA.target[1] + offset.y, CAMERA.target[2] + offset.z);
  controls.maxDistance = Math.max(CAMERA.maxDistance, offset.length() + 10);
  controls.update();
}
applyCameraFit();

let lastCameraChange = -1e9;
controls.addEventListener('start', () => {
  fitState.interacted = true;
});
controls.addEventListener('change', () => {
  lastCameraChange = performance.now();
});

// ---------------------------------------------------------------------------
// Lighting — bright, high-key, warm sun + cool sea-glass sky fill
// ---------------------------------------------------------------------------
const hemi = new THREE.HemisphereLight(LIGHTS.hemiSky, LIGHTS.hemiGround, LIGHTS.hemiIntensity);
scene.add(hemi);

const sun = new THREE.DirectionalLight(LIGHTS.sunColor, LIGHTS.sunIntensity);
sun.position.set(...LIGHTS.sunPos);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = LIGHTS.shadows.left;
sun.shadow.camera.right = LIGHTS.shadows.right;
sun.shadow.camera.top = LIGHTS.shadows.top;
sun.shadow.camera.bottom = LIGHTS.shadows.bottom;
sun.shadow.camera.near = LIGHTS.shadows.near;
sun.shadow.camera.far = LIGHTS.shadows.far;
sun.shadow.bias = -0.00035;
sun.shadow.normalBias = 0.035;
sun.shadow.radius = 2.5;
scene.add(sun);
scene.add(sun.target);

const fill = new THREE.DirectionalLight(LIGHTS.fillColor, LIGHTS.fillIntensity);
fill.position.set(16, 10, 20);
scene.add(fill);

const rim = new THREE.DirectionalLight(0xfff3dc, 0.22);
rim.position.set(-14, 9, -14);
scene.add(rim);

// ---------------------------------------------------------------------------
// Post-processing
// ---------------------------------------------------------------------------
const post = createPostPipeline(renderer, scene, camera);

// ---------------------------------------------------------------------------
// Build the diorama. Dynamic imports keep each world module independent.
// ---------------------------------------------------------------------------
const LOADERS = [
  ['sky', () => import('./world/sky.js').then((m) => m.createSky())],
  ['foundation', () => import('./world/foundation.js').then((m) => m.createFoundation())],
  ['scenery', () => import('./world/scenery.js').then((m) => m.createScenery())],
  ['water', () => import('./world/water.js').then((m) => m.createWater())],
  ['buildings', () => import('./world/buildings.js').then((m) => m.createBuildings())],
  ['boats', () => import('./world/boats.js').then((m) => m.createBoats())],
  ['props', () => import('./world/props.js').then((m) => m.createProps())],
  ['gulls', () => import('./world/gulls.js').then((m) => m.createGulls())],
  ['fx', () => import('./world/fx.js').then((m) => m.createFx())],
  ['extras', () => import('./world/extras.js').then((m) => m.createExtras())],
];

const nodes = {};
const failedModules = [];
const optStats = {};

// Static-batch configuration per module. Everything not inside these dynamic
// subtrees is opaque & static and gets merged per material to keep draw calls low.
const OPT_CONFIG = {
  foundation: { isDynamic: namedDynamic('seaweed') },
  scenery: {
    isDynamic: namedDynamic('canopy', 'pine-canopy', 'cloth', 'lighthouse-beam', 'lighthouse-halo', 'lighthouse-lens', 'lighthouse-core', 'distant-horizon'),
  },
  buildings: { isDynamic: namedDynamic('wall-fan') },
  props: {
    isDynamic: namedDynamic('draped-net', 'float-garland', 'davit-load', 'windsock-fabric', 'dyn-tailcord', 'pennant', 'nobori-cloth'),
  },
  extras: { isDynamic: () => false },
};

function optimizeModule(name, node) {
  if (name === 'boats') {
    // Each boat root bobs as a rigid body; batch static parts inside each boat.
    const dynBoat = namedDynamic('dyn-');
    for (const child of node.children) {
      if (!child.name || !child.name.startsWith('boat:')) continue;
      try {
        optStats[child.name] = optimizeStatic(child, { name: child.name, isDynamic: dynBoat });
      } catch (err) {
        console.warn(`[潮見港] static batching skipped for "${child.name}":`, err);
      }
    }
    return;
  }
  const cfg = OPT_CONFIG[name];
  if (!cfg) return;
  try {
    optStats[name] = optimizeStatic(node, { name, ...cfg });
  } catch (err) {
    console.warn(`[潮見港] static batching skipped for "${name}":`, err);
  }
}

async function buildWorld() {
  const results = await Promise.allSettled(LOADERS.map(async ([name, load]) => ({ name, node: await load() })));
  for (let i = 0; i < results.length; i++) {
    const [name] = LOADERS[i];
    const res = results[i];
    if (res.status === 'fulfilled' && res.value.node) {
      const node = res.value.node;
      node.name = node.name && node.name !== '' ? node.name : name;
      node.userData.module = name;
      scene.add(node);
      nodes[name] = node;
    } else {
      failedModules.push(name);
      console.error(`[潮見港] module "${name}" failed to build:`, res.reason);
    }
  }
  // Cabin ceiling caustics / window shafts are attached to boat roots before batching.
  decorateBoats(nodes.boats);
  // Batch static opaque geometry AFTER all modules exist (matrices updated).
  scene.updateMatrixWorld(true);
  for (const [name, node] of Object.entries(nodes)) optimizeModule(name, node);
  setupReflectionOptimizations();
  window.__harbor = { scene, camera, renderer, controls, post, sun, hemi, fill, rim, nodes, failedModules, optStats, ATMOS, THREE };
  document.documentElement.dataset.ready = '1';
}

// ---------------------------------------------------------------------------
// Reflection optimizations
//   1. Detail objects (ink lines, glass, glows, underwater life) live on layer 1
//      so the two mirror cameras (layer 0 only) skip them.
//   2. When the camera is idle, the harbor mirror refreshes every 2nd frame and
//      the puddles every 4th; both refresh every frame while orbiting/zooming.
// ---------------------------------------------------------------------------
let frameIndex = 0;

function setupReflectionOptimizations() {
  const water = nodes.water;
  if (!water) return;

  // Water sub-objects only needed by the main camera.
  for (const child of water.children) {
    if (child.isReflector || child.name === 'mooring-buoys') continue;
    child.traverse((o) => {
      if (o.isMesh || o.isSprite || o.isLine || o.isPoints) o.layers.set(1);
    });
  }

  for (const name of ['foundation', 'scenery', 'buildings', 'boats', 'props']) {
    const node = nodes[name];
    if (!node) continue;
    node.traverse((o) => {
      if (o.isReflector) return;
      if (o.isLineSegments || o.isLine || o.isSprite || o.isPoints) {
        o.layers.set(1);
        return;
      }
      if (o.isMesh) {
        const m = o.material;
        if (o.userData.isOutlineHull || (m && (m.transparent || m.depthWrite === false || m.side === THREE.BackSide))) {
          o.layers.set(1);
        }
      }
    });
  }

  const harbor = water.getObjectByName('harbor-water');
  const puddle = water.getObjectByName('puddle-reflector');
  const throttle = (mirror, idlePeriod, phase) => {
    if (!mirror) return;
    const orig = mirror.onBeforeRender;
    mirror.onBeforeRender = function (renderer, scene, camera) {
      const rc = mirror.getReflectionCamera(camera);
      if (rc) rc.layers.set(0);
      const moving = performance.now() - lastCameraChange < 420;
      if (!moving && frameIndex % idlePeriod !== phase) return;
      orig.call(this, renderer, scene, camera);
    };
  };
  throttle(harbor, 2, 0);
  throttle(puddle, 4, 1);
}

// ---------------------------------------------------------------------------
// Animation loop
// ---------------------------------------------------------------------------
let lastFrameTime = performance.now();
let elapsed = 0;

function clampCameraTarget() {
  if (window.__noClamp) return; // test-screenshot escape hatch
  controls.target.x = clamp(controls.target.x, -7.5, 7.5);
  controls.target.y = clamp(controls.target.y, -2.5, 3.0);
  controls.target.z = clamp(controls.target.z, -7.5, 7.5);
  // Never let the orbit drop beneath the model.
  if (camera.position.y < 0.35) camera.position.y = 0.35;
}

function animate(now) {
  requestAnimationFrame(animate);
  const frameNow = typeof now === 'number' ? now : performance.now();
  const dt = Math.min(Math.max((frameNow - lastFrameTime) / 1000, 0), 0.05);
  lastFrameTime = frameNow;
  elapsed += dt;
  ATMOS.time = elapsed;

  runUpdates(elapsed, dt);

  // Cloud veils slightly soften or strengthen the sunlight.
  const cloudMod = clamp(ATMOS.sun ?? 1, 0.72, 1.12);
  sun.intensity = LIGHTS.sunIntensity * cloudMod;
  hemi.intensity = LIGHTS.hemiIntensity * (0.9 + 0.1 * cloudMod);
  fill.intensity = LIGHTS.fillIntensity * (0.92 + 0.08 * cloudMod);
  rim.intensity = 0.22 * (0.9 + 0.1 * cloudMod);

  controls.update();
  clampCameraTarget();

  // Refresh the shadow map every other frame (bobbing boats / drifting gulls stay soft).
  renderer.shadowMap.needsUpdate = frameIndex < 2 || frameIndex % 2 === 0;
  frameIndex++;

  post.grade.uniforms.uTime.value = elapsed;
  post.composer.render();
}

function onResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.setSize(w, h, false);
  post.setSize(w, h);
  if (!fitState.interacted) applyCameraFit();
}

window.addEventListener('resize', onResize);

buildWorld().finally(() => {
  requestAnimationFrame(animate);
});
