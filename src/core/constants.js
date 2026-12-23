// 潮見港 · 太阳雨中的小渔港堤岸
// Shared world layout, palette and animation contract. All units are meters-ish.

export const COLORS = {
  // sky & atmosphere
  skyTop: 0xaee3f0,
  skyMid: 0xd9f4f3,
  skyHorizon: 0xfff8e9,
  cloud: 0xffffff,
  cloudShade: 0xc9e7ea,
  sun: 0xfff1c2,
  fog: 0xd8f1f0,

  // ink & line
  ink: 0x21495a,
  inkSoft: 0x3a6472,
  inkWarm: 0x6f5148,

  // concrete / stone
  concrete: 0xe1e5df,
  concreteLight: 0xf0f2eb,
  concreteWarm: 0xe7e4d8,
  concreteShade: 0xa8c4c3,
  concreteWet: 0x9bbdbb,
  concreteDeep: 0x6b979b,
  concreteDark: 0x4e7b83,
  stone: 0xc9d2cc,
  stoneDark: 0x8fa8a7,
  plinth: 0xf4f1e6,
  plinthShade: 0xc7d6d4,

  // water
  waterTop: 0x62cfc2,
  waterMint: 0x8fe3d2,
  waterLight: 0xc9f4e8,
  waterMid: 0x32b3b4,
  waterDeep: 0x1a8598,
  waterNavy: 0x1c6484,
  waterInk: 0x124b63,
  waterFoam: 0xf2fffb,
  waterGlass: 0x57c8bf,

  // accents
  yellow: 0xffd348,
  yellowSoft: 0xffe58c,
  black: 0x263b45,
  orange: 0xff6c4b,
  orangeDeep: 0xe85239,
  coral: 0xff8d6e,
  brass: 0xe7b95c,
  brassLight: 0xffe19a,
  gold: 0xffcf6b,
  red: 0xef6558,
  redDeep: 0xcb4d4b,

  // boats & buildings
  white: 0xfbfcf6,
  cream: 0xf3f1e4,
  offWhite: 0xe9eee8,
  cabinWhite: 0xf6f7ef,
  tealPaint: 0x4fa9a6,
  tealDeep: 0x2d7f86,
  navyPaint: 0x315b74,
  blueCrate: 0x3d8fd2,
  blueCrateDeep: 0x2e70b4,
  foamBox: 0xf8faf4,
  foamBoxShade: 0xd7e5e2,
  glass: 0xaedfe6,
  glassDeep: 0x5d9daa,
  warmWindow: 0xffe7ae,
  interiorCream: 0xf5ecd8,

  // materials
  wood: 0xca9a69,
  woodLight: 0xdebb8b,
  woodDark: 0x8f6950,
  woodWet: 0x7a5c49,
  rust: 0xb76847,
  rustDeep: 0x874b3c,
  iron: 0x2d3d45,
  ironSoft: 0x42545b,
  steel: 0xb8c6c9,
  silverCase: 0xc7cfd2,
  silverLight: 0xe8edec,

  // nature
  leafLight: 0x93d49c,
  leaf: 0x69bb90,
  leafMid: 0x4fa78b,
  leafDark: 0x377f79,
  leafInk: 0x285e63,
  grass: 0x86c992,
  roofTile: 0x668996,
  roofTileDark: 0x486d7d,
  roofWarm: 0xd58d70,
  sand: 0xe6d6b2,
  sandShade: 0xc5b798,
  rope: 0xf08a50,
  ropeLight: 0xf8b27a,
  ropeWet: 0xc86942,
  ropeDark: 0x9c5238,
  floatOrange: 0xff7b4d,
  floatCream: 0xffe8b4,
  netTeal: 0x2f8f8a,
  netGreen: 0x4da88f,
  netCream: 0xf0e2bc,
  rubber: 0x33454c,
  barnacle: 0xd8d5c1,
  oyster: 0xb8b3a4,
  seaweed: 0x4e9b75,
  seaweedDark: 0x2f7568,
};

export const BASE = {
  size: 24,
  half: 12,
  topY: 0,
  waterY: -1.15,
  bottomY: -5.25,
  seabedY: -5.02,
  plinthTopY: -5.25,
  plinthBottomY: -5.58,
  plinthOverhang: 0.22,
};

// L-shaped concrete land. Everything else is harbor water.
export const QUAY_LEFT = { xMin: -12, xMax: -1.2, zMin: -12, zMax: 12 };
export const QUAY_BACK = { xMin: -1.2, xMax: 5.0, zMin: -12, zMax: -5.8 };

// Water top surface polygon in (x, z), counter-clockwise seen from above.
export const WATER_POLY = [
  [-1.2, -5.8],
  [5.0, -5.8],
  [5.0, -12],
  [12, -12],
  [12, 12],
  [-1.2, 12],
];

// Water volume boxes for the translucent cutaway faces (xMin,xMax,zMin,zMax).
export const WATER_VOLUMES = [
  { xMin: -1.2, xMax: 12, zMin: -5.8, zMax: 12 },
  { xMin: 5.0, xMax: 12, zMin: -12, zMax: -5.8 },
];

export const QUAY_WALLS = {
  leftEdgeX: -1.2, // faces +X, z from -5.8 to 12
  backEdgeZ: -5.8, // faces +Z, x from -1.2 to 5
  outerFrontZ: 12, // cutaway face from x=-12 to -1.2
  outerLeftX: -12,
  outerBackZ: -12,
};

export const STEPS = {
  zMin: 8.45,
  zMax: 9.95,
  xStart: -1.2,
  tread: 0.34,
  count: 3,
  topY: -0.16,
  drop: 0.21,
  platform: { xMin: -0.18, xMax: 1.22, zMin: 8.55, zMax: 9.85, topY: -0.68 },
};

export const SLIPWAY = {
  xMin: -1.95,
  xMax: 0.45,
  zMin: 10.3,
  zMax: 11.85,
  topYAtStart: 0.02,
  topYAtEnd: -1.02,
};

export const WAREHOUSE = {
  xMin: -11.45,
  xMax: -6.95,
  zMin: -6.75,
  zMax: -0.55,
  wallH: 3.25,
  ridgeH: 4.2,
  floorY: 0.045,
  frontX: -6.95,
  doorZMin: -4.38,
  doorZMax: -1.82,
  doorTop: 1.72, // roll shutter sits above this, half raised
  doorFullTop: 2.62,
};

export const WAITROOM = {
  xMin: -11.55,
  xMax: -8.75,
  zMin: 3.25,
  zMax: 7.75,
  wallH: 2.65,
  ridgeH: 3.38,
  floorY: 0.08,
  frontX: -8.75,
  glassZMin: 3.62,
  glassZMax: 7.38,
};

export const VENDING = {
  x: -10.78,
  z: 8.98,
  yaw: Math.PI / 2,
  width: 0.98,
  depth: 0.72,
  height: 1.84,
};

export const HILL = {
  xMin: -12,
  xMax: -5.15,
  zMin: -12,
  zMax: -7.0,
  peakX: -10.6,
  peakZ: -11.2,
  peakH: 3.25,
};

export const HOUSES = [
  { x: -9.25, z: -10.05, baseY: 1.45, yaw: 0.1, scale: 1.0 },
  { x: -6.75, z: -10.5, baseY: 0.62, yaw: -0.16, scale: 0.86 },
  { x: -10.45, z: -8.55, baseY: 0.55, yaw: 0.38, scale: 0.78 },
];

export const BREAKWATER = {
  xMin: 4.72,
  xMax: 10.72,
  zCenter: -9.3,
  width: 1.85,
  topY: 0.14,
  rootZMin: -10.25,
  rootZMax: -8.38,
};

export const LIGHTHOUSE = {
  x: 9.92,
  z: -9.3,
  baseY: 0.14,
  radius: 0.58,
  height: 4.2,
};

// Grey-white tetrapods: main cluster at the front-right corner of the diorama,
// smaller groups around the breakwater. `y` is the group anchor height.
export const TETRA_CLUSTERS = [
  { name: 'corner', x: 9.85, z: 9.7, y: -1.55, count: 6, spread: 1.35, size: 1.72 },
  { name: 'breakwaterSouth', x: 6.25, z: -8.05, y: -2.15, count: 3, spread: 0.95, size: 1.3 },
  { name: 'breakwaterNorth', x: 8.65, z: -10.42, y: -2.35, count: 3, spread: 1.0, size: 1.3 },
  { name: 'cornerBay', x: 11.05, z: -10.95, y: -2.5, count: 2, spread: 0.6, size: 1.25 },
];

// Berth layout. Boat local forward = +Z, right = +X, up = +Y.
// yaw rotates local +Z to (sin(yaw), cos(yaw)); heading +X => +PI/2.
export const BOATS = [
  {
    id: 'shio',
    name: '第七 潮風丸',
    type: 'fishing',
    x: 0.64,
    z: 1.0,
    yaw: Math.PI,
    length: 5.5,
    beam: 1.95,
    draft: 0.46,
    hullColor: 0xfbfcf6,
    stripeColor: 0x4fa9a6,
    accentColor: 0xff6c4b,
    bollards: [1, 3],
  },
  {
    id: 'sakae',
    name: '栄丸',
    type: 'fishing',
    x: 0.6,
    z: 5.78,
    yaw: 0,
    length: 4.65,
    beam: 1.85,
    draft: 0.42,
    hullColor: 0xf9fbf5,
    stripeColor: 0xefa95c,
    accentColor: 0x3d8fd2,
    bollards: [4, 5],
  },
  {
    id: 'umikaze',
    name: 'UMIKAZE',
    type: 'sport',
    x: 2.62,
    z: -4.35,
    yaw: -Math.PI / 2,
    length: 5.35,
    beam: 2.15,
    draft: 0.5,
    hullColor: 0xfbfcf6,
    stripeColor: 0x2d7f86,
    accentColor: 0xffd348,
    bollards: [6, 8],
  },
  {
    id: 'minato',
    name: '港丸',
    type: 'fishing',
    x: 6.9,
    z: -4.08,
    yaw: Math.PI / 2,
    length: 4.15,
    beam: 1.78,
    draft: 0.4,
    hullColor: 0xf7faf4,
    stripeColor: 0xef6558,
    accentColor: 0xffd348,
    bollards: [9, 11],
  },
];

// Mutable weather/atmosphere state shared across modules.
// sun/rain are multipliers around 1. Sky/harbor-fx modules animate them.
export const ATMOS = {
  sun: 1, // 0.75..1.08 sunlight strength (cloud passing)
  rain: 1, // 0.3..1.15 rain density (brief lulls trigger rainbow)
  wind: 1, // 0.8..1.25 wind strength for flags / nets
  time: 0,
};

export const BOLLARD = {
  height: 0.68, // above local quay top
  wrapY: 0.33, // height of rope-wrapped waist above local quay top
  wrapRadius: 0.165,
  capRadius: 0.21,
};

// Cast-iron bollards. Mostly on quay top (y=0), the last two on the breakwater.
export const BOLLARDS = [
  { x: -1.62, z: -5.0, y: 0 },
  { x: -1.62, z: -2.5, y: 0 },
  { x: -1.62, z: 0.4, y: 0 },
  { x: -1.62, z: 3.2, y: 0 },
  { x: -1.62, z: 4.6, y: 0 },
  { x: -1.62, z: 7.3, y: 0 },
  { x: 0.2, z: -6.22, y: 0 },
  { x: 2.0, z: -6.22, y: 0 },
  { x: 3.8, z: -6.22, y: 0 },
  { x: 4.65, z: -6.22, y: 0 },
  { x: 6.25, z: -8.32, y: 0.14 },
  { x: 8.65, z: -8.32, y: 0.14 },
];

// Ring-shade harbor lamp posts + overhead wires between them.
export const LAMP_POSTS = [
  { id: 'L0', x: -1.88, z: 8.38, h: 5.6, style: 'ring' },
  { id: 'L1', x: -1.86, z: -0.35, h: 5.95, style: 'ring' },
  { id: 'L2', x: -1.9, z: -5.45, h: 5.75, style: 'ring' },
  { id: 'L3', x: 4.55, z: -6.5, h: 5.3, style: 'ring' },
  { id: 'L4', x: -8.2, z: 8.0, h: 4.65, style: 'ring' },
];

export const WIRES = [
  ['L0', 'L1'],
  ['L1', 'L2'],
  ['L2', 'L3'],
  ['L4', 'L0'],
  ['L1', 'L4'],
];

export const PUDDLES = [
  { x: -5.15, z: 10.7, rx: 2.35, rz: 0.95, rot: 0.05 },
  { x: -3.15, z: 4.55, rx: 1.35, rz: 0.72, rot: -0.18 },
  { x: -5.7, z: -2.65, rx: 1.3, rz: 0.7, rot: 0.1 },
  { x: -8.95, z: 11.05, rx: 1.5, rz: 0.62, rot: 0.07 },
  { x: 1.65, z: -6.72, rx: 1.05, rz: 0.42, rot: -0.05 },
  { x: -7.15, z: 2.25, rx: 0.95, rz: 0.45, rot: 0.22 },
];

export const DAVIT = {
  x: 4.2,
  z: -6.95,
  baseY: 0.0,
  armReach: 2.3,
};

export const NET_RACK = {
  xMin: -6.15,
  xMax: -2.85,
  z: 0.92,
  height: 2.15,
};

export const CASES = [
  { x: -4.65, z: 10.02, yaw: 0.12, w: 1.28, h: 0.34, d: 0.48, kind: 'guitar' },
  { x: -3.32, z: 9.98, yaw: -0.08, w: 1.36, h: 0.38, d: 0.52, kind: 'bass' },
];

export const UMBRELLA = { x: -1.5, z: 8.22, yaw: 0.55, lean: 0.2 };

export const WINDSOCK = { x: 4.5, z: -11.3, h: 4.7, y: 0 };

export const LIGHTS = {
  sunPos: [-9, 17, 10],
  sunColor: 0xfff2d6,
  sunIntensity: 1.55,
  hemiSky: 0xdff7ff,
  hemiGround: 0x7fb9b1,
  hemiIntensity: 1.03,
  fillColor: 0xbfe9f2,
  fillIntensity: 0.34,
  shadows: { left: -17, right: 17, top: 17, bottom: -17, near: 2, far: 55 },
};

export const CAMERA = {
  fov: 33,
  near: 0.1,
  far: 180,
  position: [31.2, 21.2, 34.5],
  target: [0.5, -1.62, 0.72],
  minDistance: 12,
  maxDistance: 68,
  minPolarAngle: 0.22,
  maxPolarAngle: Math.PI * 0.495,
  minAzimuthAngle: -Infinity,
  maxAzimuthAngle: Infinity,
};
