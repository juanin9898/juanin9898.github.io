// 潮見港 · 太阳雨 — architecture module.
// Exports createBuildings(): a THREE.Group (not auto-added to the scene) holding
//   A. 渔协仓库 Fishery Cooperative Warehouse   (buildings_warehouse*.js)
//   B. 候船室 Waiting Room                      (buildings_waitroom*.js)
//   C. 自动贩卖机 Vending machine + rain canopy (buildings_vending.js)
//   D. 5 ring-shade harbor lamp posts           (buildings_lamps.js)
//   E. Overhead electric wires + service drops  (buildings_lamps.js)
import * as THREE from 'three';
import { createWarehouse } from './buildings_warehouse.js';
import { createWaitingRoom } from './buildings_waitroom.js';
import { createVending } from './buildings_vending.js';
import { createLampPosts, createWires } from './buildings_lamps.js';

export function createBuildings() {
  const root = new THREE.Group();
  root.name = 'buildings';

  root.add(createWarehouse());
  root.add(createWaitingRoom());
  root.add(createVending());

  const { group: lampGroup, anchors } = createLampPosts();
  root.add(lampGroup);
  root.add(createWires(anchors));

  return root;
}
