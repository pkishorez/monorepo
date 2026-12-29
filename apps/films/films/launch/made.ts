import type { Hex } from '@kestack/film-toolkit';
import * as THREE from 'three';
import type { Shop } from './kit.ts';

/** A model from Blender, as `scripts/blender/toybox.py` saves it. */
export type Made = readonly {
  readonly part: string;
  readonly colour: string;
  readonly position: string;
  readonly normal: string;
  readonly index: string;
}[];

const bytes = (text: string) => {
  const letters = atob(text);
  const out = new Uint8Array(letters.length);
  for (let i = 0; i < out.length; i += 1) out[i] = letters.charCodeAt(i);
  return out.buffer;
};

/** The shape of one piece of a model. */
export const shapeOf = ({ position, normal, index }: Made[number]) => {
  const shape = new THREE.BufferGeometry();
  shape.setAttribute(
    'position',
    new THREE.BufferAttribute(new Float32Array(bytes(position)), 3),
  );
  shape.setAttribute(
    'normal',
    new THREE.BufferAttribute(new Int16Array(bytes(normal)), 3, true),
  );
  shape.setIndex(new THREE.BufferAttribute(new Uint32Array(bytes(index)), 1));
  return shape;
};

/**
 * Puts a model from Blender in a group, and gives back a group for each of its
 * parts, by name, so a film can move a door or light a window.
 */
export const made = (
  shop: Shop,
  into: THREE.Object3D,
  model: Made,
  {
    rough = 0.7,
    glow = {},
    paint = {},
  }: {
    readonly rough?: number;
    /** How much a part shines, by its name. */
    readonly glow?: Readonly<Record<string, (t: number) => number>>;
    /** Another colour for one the model has. */
    readonly paint?: Readonly<Record<string, Hex>>;
  } = {},
) => {
  const parts = new Map<string, THREE.Group>();
  for (const piece of model) {
    const { part, colour } = piece;
    const shape = shapeOf(piece);
    const shines = glow[part];
    const group = parts.get(part) ?? new THREE.Group();
    parts.set(part, group);
    into.add(group);
    group.add(
      shop.solid(shape, {
        colour: paint[colour] ?? (colour as Hex),
        rough,
        ...(shines && { glow: shines }),
      }),
    );
  }
  return (name: string) => {
    const group = parts.get(name);
    if (!group) throw new Error(`The model has no part called "${name}"`);
    return group;
  };
};
