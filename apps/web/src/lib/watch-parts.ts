import type { Object3D } from 'three';

/** Path of the web-optimised model (see `npm run optimize:model`). */
export const WATCH_MODEL_URL =
  process.env.NEXT_PUBLIC_WATCH_MODEL_URL ?? '/models/eternel-chronograph-x.glb';

/** A still of the same model, for devices without 3D and while it loads. */
export const WATCH_STILL_URL = '/models/eternel-chronograph-x.webp';

/** Name of the root empty exported from Blender. */
export const WATCH_ROOT_NAME = 'ETERNEL_ChronographX';

/**
 * Every independently movable component, exactly as named in Blender
 * (scripts 02–05). These are the direct children of the root empty.
 * Sub-assemblies (GearTrain, Escapement, BalanceWheel, LeatherStrap_Upper)
 * keep their own children, so they move as one unit.
 */
export const WATCH_PART_NAMES = [
  'WatchCase',
  'WatchDial',
  'HourMarkers',
  'HourHand',
  'MinuteHand',
  'SecondHand',
  'SapphireCrystal',
  'TitaniumBezel',
  'Crown',
  'MainMovementPlate',
  'GearTrain',
  'Escapement',
  'BalanceWheel',
  'BalanceCock',
  'AutomaticRotor',
  'RearSapphireGlass',
  'ExhibitionCaseback',
  'LeatherStrap_Upper',
  'LeatherStrap_Lower',
] as const;

export type WatchPartName = (typeof WATCH_PART_NAMES)[number];

/**
 * Custom properties written by Blender script 07 into glTF "extras".
 * three.js puts glTF extras on `object.userData`.
 */
export interface WatchPartExtras {
  part_label: string;
  /** Exploded offset in glTF space (metres, Y-up: +Y = towards the viewer of the dial). */
  explode_offset_gltf: [number, number, number];
  /** Larger = travels further / later. Used to stagger the motion. */
  explode_order: number;
  hand_angle_at_rest_deg?: number;
}

export function readPartExtras(object: Object3D): WatchPartExtras | null {
  const d = object.userData as Partial<WatchPartExtras>;
  if (!d || !Array.isArray(d.explode_offset_gltf) || typeof d.part_label !== 'string') {
    return null;
  }
  return {
    part_label: d.part_label,
    explode_offset_gltf: d.explode_offset_gltf as [number, number, number],
    explode_order: d.explode_order ?? 0,
    hand_angle_at_rest_deg: d.hand_angle_at_rest_deg,
  };
}
