// 潮見港 · 太阳雨 — harbor props module
// Everything story-rich that sits on the quay: cast-iron bollards, wet fish crates & blue baskets,
// the drying-net rack, the hand winch + davit, numbered buoys, landing nets & buckets,
// the two silver instrument cases, the clear vinyl umbrella, faded port signs, windsock & flags.
import * as THREE from 'three';
import { ATMOS } from '../core/constants.js';
import { onUpdate, mulberry32 } from '../core/utils.js';
import { buildBollards, buildBuoys } from './props_bollards.js';
import { buildCrates } from './props_crates.js';
import { buildMisc } from './props_misc.js';
import { buildNetRack } from './props_netrack.js';
import { buildDavit, buildWinch } from './props_davit.js';
import { buildCases } from './props_cases.js';
import { buildUmbrella } from './props_umbrella.js';
import { buildSignboards, buildWindsock, buildFlags } from './props_signs.js';

/**
 * Build the complete props group for the harbor diorama.
 * Returns a THREE.Group positioned in world coordinates (not yet added to any scene).
 */
export function createProps() {
  const root = new THREE.Group();
  root.name = 'props';
  const updaters = [];
  const rng = mulberry32(20260412);

  // 1 · cast-iron mooring bollards (one per BOLLARDS entry)
  buildBollards(root, rng);
  // 5 · numbered quay buoys
  buildBuoys(root);

  // 2 · wet styrofoam fish boxes, blue turnover baskets, pallets, loose lids
  buildCrates(root, rng);

  // 6 · landing nets, buckets, red stool, coiled rope, crab pots
  buildMisc(root);

  // 3 · rusty pipe drying-net rack + wind-blown nets + float garland
  buildNetRack(root, updaters);

  // 4 · davit / jib crane + hand-cranked winch on the back arm quay
  buildDavit(root, updaters);
  buildWinch(root);

  // 7 · two silver-grey instrument hard cases (key story beat)
  buildCases(root);

  // 8 · open transparent vinyl umbrella resting by the steps / lamp L0
  buildUmbrella(root, updaters);

  // 9 · weathered harbor signboard + wall plates
  buildSignboards(root);

  // 10 · windsock + nobori flags + pennant bunting
  buildWindsock(root, updaters);
  buildFlags(root, updaters);

  // one shared per-frame callback drives every animated prop
  let fallbackT = 0;
  onUpdate((t, dt) => {
    let tt = typeof t === 'number' && Number.isFinite(t) ? t : NaN;
    if (!Number.isFinite(tt)) {
      fallbackT += typeof dt === 'number' && Number.isFinite(dt) ? dt : 0.016;
      tt = fallbackT;
    }
    const d = typeof dt === 'number' && Number.isFinite(dt) ? dt : 0.016;
    for (let i = 0; i < updaters.length; i++) updaters[i](tt, d);
  });

  root.userData.propUpdaterCount = updaters.length;
  root.userData.wind = ATMOS.wind;
  return root;
}

export default createProps;
