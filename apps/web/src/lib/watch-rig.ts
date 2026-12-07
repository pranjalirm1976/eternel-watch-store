import { Vector3, type Object3D } from 'three';
import { WATCH_PART_NAMES, readPartExtras, type WatchPartName } from '@/lib/watch-parts';

/**
 * One independently controllable watch component.
 * `base` is where Blender put it (assembled), `offset` is how far it travels
 * when fully exploded. Stage 3 tweens `object.position` between the two.
 */
export interface WatchPart {
  name: WatchPartName;
  label: string;
  object: Object3D;
  base: Vector3;
  offset: Vector3;
  order: number;
}

export type WatchRig = Map<WatchPartName, WatchPart>;

/**
 * Finds every part in the loaded scene by its Blender object name
 * and records its assembled position and exploded offset.
 */
export function buildWatchRig(scene: Object3D): WatchRig {
  const rig: WatchRig = new Map();
  const missing: string[] = [];

  for (const name of WATCH_PART_NAMES) {
    const object = scene.getObjectByName(name);
    const extras = object ? readPartExtras(object) : null;
    if (!object || !extras) {
      missing.push(name);
      continue;
    }
    rig.set(name, {
      name,
      label: extras.part_label,
      object,
      base: object.position.clone(),
      offset: new Vector3(...extras.explode_offset_gltf),
      order: extras.explode_order,
    });
  }

  if (missing.length && process.env.NODE_ENV !== 'production') {
    console.warn(`[ÉTERNEL] Parts missing from GLB: ${missing.join(', ')}`);
  }
  return rig;
}
