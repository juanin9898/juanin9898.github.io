// 潮見港 · 太阳雨 — Weather / FX layer (rain, ripples, drips, sunbeams, rare rainbow).
//
// Export: createFx() -> THREE.Group (NOT auto-added; main.js adds it to the scene).
// All animation is internal via onUpdate(t, dt) registered by createFx().
//
// Weather ownership:
//   - fx owns ATMOS.rain: 1 at rest; during a rare ~8 s lull it eases 1 -> 0.32 -> 1.
//   - sky.js owns ATMOS.sun (0.82..1.06) and ATMOS.wind (0.88..1.14); fx only reads them.
//   - First rainbow lull at ~20.5-25.5 s, then every 48-85 s. `?rainbow=1` triggers
//     the first lull at ~2.6 s. No UI, no external assets/network.

import * as THREE from 'three';
import { ATMOS } from '../core/constants.js';
import { onUpdate, clamp } from '../core/utils.js';
import { createRain } from './fx_rain.js';
import { createRipples } from './fx_ripples.js';
import { createDrips } from './fx_drips.js';
import { createBeams } from './fx_beams.js';
import { createRainbow } from './fx_rainbow.js';

export function createFx() {
  const group = new THREE.Group();
  group.name = 'fx';

  const rainbow = createRainbow();
  const beams = createBeams();
  const rain = createRain();
  const ripples = createRipples();
  const drips = createDrips({ spawnRing: ripples.spawnRing });

  // Add order does not matter for depth-tested transparents (renderOrder does).
  group.add(rainbow.group, beams.group, rain.group, ripples.group, drips.group);
  group.userData.rainbow = rainbow.state;

  onUpdate((t, dt) => {
    // Clamp dt for stability (main already clamps, keep it safe for standalone use).
    const d = Math.min(Math.max(Number.isFinite(dt) ? dt : 0.016, 0), 0.05);
    const time = Number.isFinite(t) ? t : Number.isFinite(ATMOS.time) ? ATMOS.time : 0;

    // 1. Rainbow lull scheduler owns ATMOS.rain (1 at rest, 0.32 mid-lull).
    rainbow.update(d, time);
    ATMOS.rain = rainbow.state.rainFactor;
    const rbState = rainbow.state;

    // 2. Shared weather readouts. sunK: 0 at dimmest cloud veil, 1 at full sun.
    const rainK = clamp(ATMOS.rain, 0, 1.2);
    const sun = Number.isFinite(ATMOS.sun) ? ATMOS.sun : 1;
    const sunK = clamp((sun - 0.78) / 0.28, 0, 1);
    const wind = Number.isFinite(ATMOS.wind) ? ATMOS.wind : 1;

    // 3. Update every sub-layer.
    rain.update(time, d, { rainK, sunK, wind });
    ripples.update(time, d, { rainK, sunK });
    drips.update(time, d, { rainK, sunK, spawnRing: ripples.spawnRing });
    beams.update(time, d, { sunK, rainbow: rbState.rainbow });
  });

  return group;
}
